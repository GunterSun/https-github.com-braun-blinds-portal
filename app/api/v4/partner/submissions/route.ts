import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { orderFactoryDispatches, orderShipments } from "@/db/order-logistics-schema";
import { orders } from "@/db/order-schema";
import { dispatchBotNotification } from "@/lib/bot-engine";
import { normalizeUnifiedOrderNumber } from "@/lib/order-access";
import { userHasPermission } from "@/lib/permissions";
import { getCurrentAppUser, writeAuditLog } from "@/lib/v4-auth";

const clean = (v: unknown, max = 200) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function GET() {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

  const isOwner = user.role === "owner";
  const isFactory = user.role === "factory" || userHasPermission(user, "factory.update");
  const isLogistics = user.role === "logistics" || userHasPermission(user, "shipping.manage");

  if (!isOwner && !isFactory && !isLogistics) {
    return NextResponse.json({ error: "无权访问合作方填报中心" }, { status: 403 });
  }

  const db = await getDb();
  const [dispatches, shipments] = await Promise.all([
    isOwner
      ? db.select().from(orderFactoryDispatches).orderBy(desc(orderFactoryDispatches.id)).limit(100)
      : isFactory
        ? db
            .select()
            .from(orderFactoryDispatches)
            .where(eq(orderFactoryDispatches.createdBy, user.id))
            .orderBy(desc(orderFactoryDispatches.id))
            .limit(100)
        : Promise.resolve([]),
    isOwner
      ? db.select().from(orderShipments).orderBy(desc(orderShipments.id)).limit(100)
      : isLogistics
        ? db
            .select()
            .from(orderShipments)
            .where(eq(orderShipments.createdBy, user.id))
            .orderBy(desc(orderShipments.id))
            .limit(100)
        : Promise.resolve([]),
  ]);

  return NextResponse.json({
    user: {
      id: user.id,
      displayName: user.displayName,
      role: user.role,
    },
    dispatches,
    shipments,
  });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
  }

  const kind = clean(body.kind, 20);
  const rawOrderNo = clean(body.orderNumber, 40);
  const normalized = normalizeUnifiedOrderNumber(rawOrderNo) || rawOrderNo.toUpperCase();
  if (!normalized) {
    return NextResponse.json({ error: "请填写有效的订单号" }, { status: 400 });
  }

  const db = await getDb();
  const orderRow = await db
    .select({ id: orders.id, orderNumber: orders.orderNumber })
    .from(orders)
    .where(eq(orders.orderNumber, normalized))
    .limit(1);
  const orderId = orderRow[0]?.id || 0;
  const finalOrderNumber = orderRow[0]?.orderNumber || normalized;
  const now = new Date().toISOString();

  if (kind === "logistics") {
    if (user.role !== "owner" && user.role !== "logistics" && !userHasPermission(user, "shipping.manage")) {
      return NextResponse.json({ error: "当前账号无物流填报权限" }, { status: 403 });
    }
    const trackingNumber = clean(body.trackingNumber, 120);
    const carrier = clean(body.carrier, 120) || user.displayName;
    const freightCost = Math.max(0, Number(body.freightCost) || 0);
    const currency = clean(body.currency, 10) || "USD";
    const shippingMode = clean(body.shippingMode, 40) || "air";
    const boxCount = Math.max(1, Number.parseInt(String(body.boxCount || "1"), 10) || 1);
    const notes = clean(body.notes, 500);

    if (!trackingNumber) {
      return NextResponse.json({ error: "请填写物流单号 / Tracking Number" }, { status: 400 });
    }

    const created = await db
      .insert(orderShipments)
      .values({
        orderId,
        orderNumber: finalOrderNumber,
        carrier,
        trackingNumber,
        shippingMode,
        boxCount,
        freightCost,
        currency,
        status: clean(body.status, 40) || "in_transit",
        notes,
        createdBy: user.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    await writeAuditLog({
      userId: user.id,
      action: "logistics_shipment_submitted",
      entityType: "order_shipment",
      entityId: String(created[0].id),
      details: { orderNumber: finalOrderNumber, trackingNumber, freightCost, currency },
    });
    await dispatchBotNotification("shipment_updated", `物流上传运单: ${finalOrderNumber}`, [
      `物流公司: ${carrier} | 运单号: ${trackingNumber}`,
      `运费金额: ${freightCost.toFixed(2)} ${currency} | 方式: ${shippingMode}`,
    ]);

    return NextResponse.json({ ok: true, shipment: created[0] }, { status: 201 });
  }

  if (kind === "factory") {
    if (user.role !== "owner" && user.role !== "factory" && !userHasPermission(user, "factory.update")) {
      return NextResponse.json({ error: "当前账号无工厂填报权限" }, { status: 403 });
    }
    const factoryOrderNumber = clean(body.factoryOrderNumber, 120);
    const factorySku = clean(body.factorySku, 120);
    const productScope = clean(body.productScope, 500);
    const factoryCostAmount = Math.max(0, Number(body.factoryCostAmount) || 0);
    const factoryCostCurrency = clean(body.factoryCostCurrency, 10) || "CNY";
    const shippingMethod = clean(body.shippingMethod, 120);
    const shippingAmount = Math.max(0, Number(body.shippingAmount) || 0);
    const notes = clean(body.notes, 500);

    if (!factoryOrderNumber || !productScope) {
      return NextResponse.json({ error: "请填写工厂单号和产品信息" }, { status: 400 });
    }

    const created = await db
      .insert(orderFactoryDispatches)
      .values({
        orderId,
        orderNumber: finalOrderNumber,
        factoryName: clean(body.factoryName, 120) || user.displayName,
        factoryOrderNumber,
        factorySku,
        productScope,
        status: clean(body.status, 40) || "in_production",
        factoryCostAmount,
        factoryCostCurrency,
        shippingMethod,
        shippingAmount,
        notes,
        createdBy: user.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    await writeAuditLog({
      userId: user.id,
      action: "factory_dispatch_submitted",
      entityType: "order_factory_dispatch",
      entityId: String(created[0].id),
      details: { orderNumber: finalOrderNumber, factoryOrderNumber, factorySku, factoryCostAmount, shippingMethod, shippingAmount },
    });
    await dispatchBotNotification("shipment_updated", `工厂填报进度: ${finalOrderNumber}`, [
      `工厂: ${created[0].factoryName} | 工厂单号: ${factoryOrderNumber} | 货号: ${factorySku || "—"}`,
      `产品: ${productScope} | 金额: ${factoryCostAmount.toFixed(2)} ${factoryCostCurrency}`,
      `货运方式: ${shippingMethod || "—"} | 运费: ${shippingAmount.toFixed(2)}`,
    ]);

    return NextResponse.json({ ok: true, dispatch: created[0] }, { status: 201 });
  }

  return NextResponse.json({ error: "未知提交类型" }, { status: 400 });
}
