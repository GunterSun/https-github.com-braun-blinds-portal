import { and, asc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { orderFactoryDispatches, orderShipments } from "@/db/order-logistics-schema";
import { findAccessibleOrder, money } from "@/lib/order-access";
import { userHasPermission } from "@/lib/permissions";
import { getCurrentAppUser, writeAuditLog } from "@/lib/v4-auth";

const FACTORY_STATUSES = new Set([
  "queued",
  "in_production",
  "qc",
  "completed",
  "shipped",
  "received",
  "cancelled",
]);

const SHIPMENT_STATUSES = new Set([
  "planned",
  "shipped",
  "in_transit",
  "customs",
  "arrived_warehouse",
  "delivered",
  "exception",
]);

const SHIPPING_MODES = new Set(["air", "ocean", "local"]);
const CURRENCIES = new Set(["USD", "CNY"]);

function clean(value: unknown, max = 300) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function parseNonNegNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) return fallback;
  return money(n);
}

export async function GET(_request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  const { orderNumber } = await context.params;
  const order = await findAccessibleOrder(orderNumber, user);
  if (!order) return NextResponse.json({ error: "未找到订单 / Order not found" }, { status: 404 });

  const db = await getDb();
  const [dispatchesRaw, shipmentsRaw] = await Promise.all([
    db
      .select()
      .from(orderFactoryDispatches)
      .where(eq(orderFactoryDispatches.orderId, order.id))
      .orderBy(asc(orderFactoryDispatches.id)),
    db
      .select()
      .from(orderShipments)
      .where(eq(orderShipments.orderId, order.id))
      .orderBy(asc(orderShipments.id)),
  ]);

  const showCosts = userHasPermission(user, "finance.view");
  const isFactoryScoped =
    user.role === "factory" && !userHasPermission(user, "orders.view.all") && !showCosts;
  const isLogisticsScoped =
    user.role === "logistics" && !userHasPermission(user, "orders.view.all") && !showCosts;

  const isOwnFactoryDispatch = (d: (typeof dispatchesRaw)[number]) =>
    d.createdBy === user.id ||
    (Boolean(user.username) && d.factoryCode.toLowerCase() === String(user.username).toLowerCase());

  const visibleDispatchesRaw = isFactoryScoped
    ? dispatchesRaw.filter(isOwnFactoryDispatch)
    : dispatchesRaw;
  const visibleDispatchIds = new Set(visibleDispatchesRaw.map((d) => d.id));

  const visibleShipmentsRaw = isFactoryScoped
    ? shipmentsRaw.filter((s) => s.createdBy === user.id || (s.dispatchId !== null && visibleDispatchIds.has(s.dispatchId)))
    : isLogisticsScoped
      ? shipmentsRaw.filter((s) => s.createdBy === user.id)
      : shipmentsRaw;

  const canSeeDispatchCost = (d: (typeof dispatchesRaw)[number]) =>
    showCosts || (user.role === "factory" && isOwnFactoryDispatch(d));
  const canSeeShipmentCost = (s: (typeof shipmentsRaw)[number]) =>
    showCosts ||
    (user.role === "logistics" && s.createdBy === user.id) ||
    (user.role === "factory" && (s.createdBy === user.id || (s.dispatchId !== null && visibleDispatchIds.has(s.dispatchId))));

  const dispatches = visibleDispatchesRaw.map((d) =>
    canSeeDispatchCost(d) ? d : { ...d, factoryCostAmount: 0 },
  );
  const shipments = visibleShipmentsRaw.map((s) =>
    canSeeShipmentCost(s) ? s : { ...s, freightCost: 0, dutyCost: 0 },
  );

  const summary = {
    factoryCount: dispatches.length,
    completedFactories: dispatches.filter((d) => ["completed", "shipped", "received"].includes(d.status)).length,
    shipmentCount: shipments.length,
    arrivedShipments: shipments.filter((s) => ["arrived_warehouse", "delivered"].includes(s.status)).length,
    totalBoxes: shipments.reduce((sum, s) => sum + Math.max(0, Number(s.boxCount || 0)), 0),
    factoryCostUsd: money(
      dispatches
        .filter((d) => d.factoryCostCurrency === "USD")
        .reduce((sum, d) => sum + Number(d.factoryCostAmount || 0), 0),
    ),
    factoryCostCny: money(
      dispatches
        .filter((d) => d.factoryCostCurrency === "CNY")
        .reduce((sum, d) => sum + Number(d.factoryCostAmount || 0), 0),
    ),
    freightDutyUsd: money(
      shipments
        .filter((s) => s.currency === "USD")
        .reduce((sum, s) => sum + Number(s.freightCost || 0) + Number(s.dutyCost || 0), 0),
    ),
    freightDutyCny: money(
      shipments
        .filter((s) => s.currency === "CNY")
        .reduce((sum, s) => sum + Number(s.freightCost || 0) + Number(s.dutyCost || 0), 0),
    ),
  };

  return NextResponse.json({ dispatches, shipments, summary });
}

export async function POST(request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (!userHasPermission(user, "factory.update") && !userHasPermission(user, "shipping.manage")) {
    return NextResponse.json({ error: "老板未授予工厂或物流管理权限 / Permission denied" }, { status: 403 });
  }
  const { orderNumber } = await context.params;
  const order = await findAccessibleOrder(orderNumber, user);
  if (!order) return NextResponse.json({ error: "未找到订单 / Order not found" }, { status: 404 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效 / Invalid JSON" }, { status: 400 });
  }

  const db = await getDb();
  const type = clean(body.type, 20);

  if (type === "factory") {
    const factoryName = clean(body.factoryName, 160);
    if (!factoryName) {
      return NextResponse.json({ error: "请填写工厂名称 / Factory name required" }, { status: 400 });
    }
    const status = clean(body.status, 40) || "queued";
    if (!FACTORY_STATUSES.has(status)) {
      return NextResponse.json({ error: "工厂生产状态无效" }, { status: 400 });
    }
    const currency = clean(body.factoryCostCurrency, 10).toUpperCase() || "USD";
    const costCurrency = CURRENCIES.has(currency) ? currency : "USD";
    const canSubmitFactoryCost = user.role === "owner" || user.role === "factory" || userHasPermission(user, "finance.view");
    const costAmount = canSubmitFactoryCost ? parseNonNegNumber(body.factoryCostAmount, 0) : 0;

    const created = (
      await db
        .insert(orderFactoryDispatches)
        .values({
          orderId: order.id,
          orderNumber: order.orderNumber,
          factoryName,
          factoryCode: clean(body.factoryCode, 60),
          factoryOrderNumber: clean(body.factoryOrderNumber, 120),
          productScope: clean(body.productScope, 400),
          status,
          leadTime: clean(body.leadTime, 120),
          expectedCompletionAt: clean(body.expectedCompletionAt, 40) || null,
          factoryCostAmount: costAmount,
          factoryCostCurrency: costCurrency,
          notes: clean(body.notes, 1000),
          createdBy: user.id,
        })
        .returning()
    )[0];

    await writeAuditLog({
      userId: user.id,
      action: "order_factory_dispatch_added",
      entityType: "order",
      entityId: order.orderNumber,
      details: { dispatchId: created.id, factoryName, productScope: created.productScope },
    });
    return NextResponse.json({ dispatch: created }, { status: 201 });
  }

  if (type === "shipment") {
    const carrier = clean(body.carrier, 120) || "DHL Express";
    const trackingNumber = clean(body.trackingNumber, 180);
    const status = clean(body.status, 40) || "in_transit";
    if (!SHIPMENT_STATUSES.has(status)) {
      return NextResponse.json({ error: "物流状态无效" }, { status: 400 });
    }
    const rawMode = clean(body.shippingMode, 20).toLowerCase() || "air";
    const shippingMode = SHIPPING_MODES.has(rawMode) ? rawMode : "air";
    const rawCurrency = clean(body.currency, 10).toUpperCase() || "USD";
    const currency = CURRENCIES.has(rawCurrency) ? rawCurrency : "USD";
    const boxCount = Math.max(1, Math.min(999, Math.round(Number(body.boxCount) || 1)));

    let dispatchId: number | null = null;
    let factoryName = clean(body.factoryName, 160);
    if (body.dispatchId) {
      const candidateId = Number(body.dispatchId);
      if (Number.isInteger(candidateId) && candidateId > 0) {
        const matched = (
          await db
            .select()
            .from(orderFactoryDispatches)
            .where(and(eq(orderFactoryDispatches.id, candidateId), eq(orderFactoryDispatches.orderId, order.id)))
            .limit(1)
        )[0];
        if (matched) {
          dispatchId = matched.id;
          if (!factoryName) factoryName = matched.factoryName;
        }
      }
    }

    const now = new Date().toISOString();
    const created = (
      await db
        .insert(orderShipments)
        .values({
          orderId: order.id,
          orderNumber: order.orderNumber,
          dispatchId,
          factoryName,
          carrier,
          trackingNumber,
          shippingMode,
          boxCount,
          packageContents: clean(body.packageContents, 400),
          freightCost:
            user.role === "owner" || user.role === "logistics" || user.role === "factory" || userHasPermission(user, "finance.view")
              ? parseNonNegNumber(body.freightCost, 0)
              : 0,
          dutyCost:
            user.role === "owner" || user.role === "logistics" || user.role === "factory" || userHasPermission(user, "finance.view")
              ? parseNonNegNumber(body.dutyCost, 0)
              : 0,
          currency,
          status,
          shippedAt: clean(body.shippedAt, 40) || (status !== "planned" ? now.slice(0, 10) : null),
          eta: clean(body.eta, 40) || null,
          receivedAt: ["arrived_warehouse", "delivered"].includes(status) ? now : null,
          notes: clean(body.notes, 1000),
          createdBy: user.id,
        })
        .returning()
    )[0];

    await writeAuditLog({
      userId: user.id,
      action: "order_shipment_added",
      entityType: "order",
      entityId: order.orderNumber,
      details: { shipmentId: created.id, dispatchId, carrier, trackingNumber },
    });
    return NextResponse.json({ shipment: created }, { status: 201 });
  }

  return NextResponse.json({ error: "未知类型，type 必须为 factory 或 shipment" }, { status: 400 });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (!userHasPermission(user, "factory.update") && !userHasPermission(user, "shipping.manage")) {
    return NextResponse.json({ error: "老板未授予工厂或物流修改权限 / Permission denied" }, { status: 403 });
  }
  const { orderNumber } = await context.params;
  const order = await findAccessibleOrder(orderNumber, user);
  if (!order) return NextResponse.json({ error: "未找到订单 / Order not found" }, { status: 404 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
  }

  const db = await getDb();
  const type = clean(body.type, 20);
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "记录 ID 无效" }, { status: 400 });
  }
  const now = new Date().toISOString();

  if (type === "factory") {
    const existing = (
      await db
        .select()
        .from(orderFactoryDispatches)
        .where(and(eq(orderFactoryDispatches.id, id), eq(orderFactoryDispatches.orderId, order.id)))
        .limit(1)
    )[0];
    if (!existing) return NextResponse.json({ error: "未找到工厂拆单记录" }, { status: 404 });
    const canManageThisDispatch =
      user.role === "owner" ||
      userHasPermission(user, "orders.view.all") ||
      existing.createdBy === user.id ||
      (Boolean(user.username) && existing.factoryCode.toLowerCase() === String(user.username).toLowerCase());
    if (!canManageThisDispatch) {
      return NextResponse.json({ error: "无权修改其他工厂的拆单记录" }, { status: 403 });
    }

    const patch: Partial<typeof orderFactoryDispatches.$inferInsert> = { updatedAt: now };
    if (body.factoryName !== undefined) patch.factoryName = clean(body.factoryName, 160) || existing.factoryName;
    if (body.factoryCode !== undefined) patch.factoryCode = clean(body.factoryCode, 60);
    if (body.factoryOrderNumber !== undefined) patch.factoryOrderNumber = clean(body.factoryOrderNumber, 120);
    if (body.productScope !== undefined) patch.productScope = clean(body.productScope, 400);
    if (body.leadTime !== undefined) patch.leadTime = clean(body.leadTime, 120);
    if (body.expectedCompletionAt !== undefined) patch.expectedCompletionAt = clean(body.expectedCompletionAt, 40) || null;
    if (body.notes !== undefined) patch.notes = clean(body.notes, 1000);
    if (body.status !== undefined) {
      const nextStatus = clean(body.status, 40);
      if (!FACTORY_STATUSES.has(nextStatus)) return NextResponse.json({ error: "工厂状态无效" }, { status: 400 });
      patch.status = nextStatus;
    }
    const canEditFactoryCost = user.role === "owner" || user.role === "factory" || userHasPermission(user, "finance.view");
    if (canEditFactoryCost && body.factoryCostAmount !== undefined) {
      patch.factoryCostAmount = parseNonNegNumber(body.factoryCostAmount, existing.factoryCostAmount);
    }
    if (canEditFactoryCost && body.factoryCostCurrency !== undefined) {
      const c = clean(body.factoryCostCurrency, 10).toUpperCase();
      if (CURRENCIES.has(c)) patch.factoryCostCurrency = c;
    }

    const updated = (
      await db
        .update(orderFactoryDispatches)
        .set(patch)
        .where(eq(orderFactoryDispatches.id, existing.id))
        .returning()
    )[0];
    await writeAuditLog({
      userId: user.id,
      action: "order_factory_dispatch_updated",
      entityType: "order",
      entityId: order.orderNumber,
      details: { dispatchId: id, status: updated.status },
    });
    return NextResponse.json({ dispatch: updated });
  }

  if (type === "shipment") {
    const existing = (
      await db
        .select()
        .from(orderShipments)
        .where(and(eq(orderShipments.id, id), eq(orderShipments.orderId, order.id)))
        .limit(1)
    )[0];
    if (!existing) return NextResponse.json({ error: "未找到物流包裹记录" }, { status: 404 });
    const canManageThisShipment =
      user.role === "owner" ||
      userHasPermission(user, "orders.view.all") ||
      existing.createdBy === user.id;
    if (!canManageThisShipment) {
      return NextResponse.json({ error: "无权修改其他账号的物流记录" }, { status: 403 });
    }

    const patch: Partial<typeof orderShipments.$inferInsert> = { updatedAt: now };
    if (body.carrier !== undefined) patch.carrier = clean(body.carrier, 120) || existing.carrier;
    if (body.trackingNumber !== undefined) patch.trackingNumber = clean(body.trackingNumber, 180);
    if (body.packageContents !== undefined) patch.packageContents = clean(body.packageContents, 400);
    if (body.factoryName !== undefined) patch.factoryName = clean(body.factoryName, 160);
    if (body.boxCount !== undefined) patch.boxCount = Math.max(1, Math.min(999, Math.round(Number(body.boxCount) || 1)));
    if (body.eta !== undefined) patch.eta = clean(body.eta, 40) || null;
    if (body.notes !== undefined) patch.notes = clean(body.notes, 1000);
    if (body.shippingMode !== undefined) {
      const m = clean(body.shippingMode, 20).toLowerCase();
      if (SHIPPING_MODES.has(m)) patch.shippingMode = m;
    }
    if (body.status !== undefined) {
      const nextStatus = clean(body.status, 40);
      if (!SHIPMENT_STATUSES.has(nextStatus)) return NextResponse.json({ error: "物流状态无效" }, { status: 400 });
      patch.status = nextStatus;
      if (["arrived_warehouse", "delivered"].includes(nextStatus) && !existing.receivedAt) {
        patch.receivedAt = now;
      }
    }
    const canEditShipmentCost =
      user.role === "owner" || user.role === "logistics" || user.role === "factory" || userHasPermission(user, "finance.view");
    if (canEditShipmentCost && body.freightCost !== undefined) {
      patch.freightCost = parseNonNegNumber(body.freightCost, existing.freightCost);
    }
    if (canEditShipmentCost && body.dutyCost !== undefined) {
      patch.dutyCost = parseNonNegNumber(body.dutyCost, existing.dutyCost);
    }
    if (canEditShipmentCost && body.currency !== undefined) {
      const c = clean(body.currency, 10).toUpperCase();
      if (CURRENCIES.has(c)) patch.currency = c;
    }

    const updated = (
      await db
        .update(orderShipments)
        .set(patch)
        .where(eq(orderShipments.id, existing.id))
        .returning()
    )[0];
    await writeAuditLog({
      userId: user.id,
      action: "order_shipment_updated",
      entityType: "order",
      entityId: order.orderNumber,
      details: { shipmentId: id, status: updated.status },
    });
    return NextResponse.json({ shipment: updated });
  }

  return NextResponse.json({ error: "未知类型" }, { status: 400 });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (!userHasPermission(user, "factory.update") && !userHasPermission(user, "shipping.manage")) {
    return NextResponse.json({ error: "老板未授予删除权限 / Permission denied" }, { status: 403 });
  }
  const { orderNumber } = await context.params;
  const order = await findAccessibleOrder(orderNumber, user);
  if (!order) return NextResponse.json({ error: "未找到订单 / Order not found" }, { status: 404 });

  const url = new URL(request.url);
  const type = clean(url.searchParams.get("type"), 20);
  const id = Number(url.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "记录 ID 无效" }, { status: 400 });
  }

  const db = await getDb();
  if (type === "factory") {
    const existing = (
      await db
        .select()
        .from(orderFactoryDispatches)
        .where(and(eq(orderFactoryDispatches.id, id), eq(orderFactoryDispatches.orderId, order.id)))
        .limit(1)
    )[0];
    if (!existing) return NextResponse.json({ error: "未找到工厂拆单记录" }, { status: 404 });
    const canDelete =
      user.role === "owner" ||
      userHasPermission(user, "orders.view.all") ||
      existing.createdBy === user.id ||
      (Boolean(user.username) && existing.factoryCode.toLowerCase() === String(user.username).toLowerCase());
    if (!canDelete) return NextResponse.json({ error: "无权删除其他工厂的拆单记录" }, { status: 403 });

    await db
      .delete(orderFactoryDispatches)
      .where(and(eq(orderFactoryDispatches.id, id), eq(orderFactoryDispatches.orderId, order.id)));
    await writeAuditLog({
      userId: user.id,
      action: "order_factory_dispatch_deleted",
      entityType: "order",
      entityId: order.orderNumber,
      details: { dispatchId: id },
    });
    return NextResponse.json({ ok: true });
  }

  if (type === "shipment") {
    const existing = (
      await db
        .select()
        .from(orderShipments)
        .where(and(eq(orderShipments.id, id), eq(orderShipments.orderId, order.id)))
        .limit(1)
    )[0];
    if (!existing) return NextResponse.json({ error: "未找到物流包裹记录" }, { status: 404 });
    const canDelete =
      user.role === "owner" || userHasPermission(user, "orders.view.all") || existing.createdBy === user.id;
    if (!canDelete) return NextResponse.json({ error: "无权删除其他账号的物流记录" }, { status: 403 });

    await db
      .delete(orderShipments)
      .where(and(eq(orderShipments.id, id), eq(orderShipments.orderId, order.id)));
    await writeAuditLog({
      userId: user.id,
      action: "order_shipment_deleted",
      entityType: "order",
      entityId: order.orderNumber,
      details: { shipmentId: id },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "未知类型" }, { status: 400 });
}

