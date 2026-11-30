import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { customers } from "@/db/schema";
import { orderItems, orders, unifiedOrderAssignments } from "@/db/order-schema";
import { orderFactoryDispatches, orderShipments } from "@/db/order-logistics-schema";
import { getCurrentAppUser, writeAuditLog, type AppRole } from "@/lib/v4-auth";
import { isInstallerAssignedToOrder, money, normalizeUnifiedOrderNumber } from "@/lib/order-access";
import { userHasPermission, type Permission } from "@/lib/permissions";
import { dispatchBotNotification } from "@/lib/bot-engine";

const ORDER_STATUSES = new Set([
  "draft", "quoted", "confirmed", "in_production", "ready_to_ship", "shipped",
  "installation_scheduled", "installed", "completed", "cancelled", "on_hold",
]);
const SALES_TRANSITIONS: Record<string, readonly string[]> = {
  draft: ["quoted", "cancelled", "on_hold"],
  quoted: ["confirmed", "cancelled", "on_hold"],
  confirmed: ["in_production", "on_hold"],
  in_production: ["ready_to_ship", "on_hold"],
  ready_to_ship: ["shipped", "on_hold"],
  shipped: ["installation_scheduled", "on_hold"],
  installation_scheduled: ["installed", "on_hold"],
  installed: ["completed", "on_hold"],
  on_hold: ["draft", "quoted", "confirmed", "in_production", "ready_to_ship", "shipped", "installation_scheduled"],
  completed: [],
  cancelled: [],
};

export async function GET(_request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  const orderNumber = normalizeOrderNumber((await context.params).orderNumber);
  if (!orderNumber) return NextResponse.json({ error: "订单号无效 / Invalid order number" }, { status: 400 });

  const db = await getDb();
  const result = await db.select({ order: orders, customer: {
    id: customers.id,
    companyName: customers.companyName,
    contactName: customers.contactName,
    email: customers.email,
    phone: customers.phone,
  } }).from(orders).innerJoin(customers, eq(orders.customerId, customers.id))
    .where(eq(orders.orderNumber, orderNumber)).limit(1);
  if (!result[0] || !(await canAccess(result[0].order.id, result[0].order.customerId, user))) {
    return NextResponse.json({ error: "未找到订单 / Order not found" }, { status: 404 });
  }

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, result[0].order.id))
    .orderBy(asc(orderItems.sortOrder), asc(orderItems.id));
  const includeSalesAmounts =
    userHasPermission(user, "pricing.view.wholesale") || userHasPermission(user, "finance.view");
  const order = includeSalesAmounts ? result[0].order : omit(result[0].order, [
    "subtotal", "discountAmount", "taxAmount", "installationFee", "shippingCharge",
    "grandTotal", "amountPaid", "balanceDue", "paymentStatus",
  ]);
  const includeCost = userHasPermission(user, "finance.view");
  const visibleItems = items.map((item) => {
    if (includeCost) return item;
    const withoutCost = omit(item, ["costEstimateUsd"]);
    return includeSalesAmounts
      ? withoutCost
      : omit(withoutCost, ["unitPrice", "lineTotal"]);
  });

  return NextResponse.json({ order, customer: result[0].customer, items: visibleItems });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (!userHasPermission(user, "orders.edit")) {
    return NextResponse.json({ error: "老板未授予「编辑订单」权限 / Permission denied" }, { status: 403 });
  }
  const orderNumber = normalizeOrderNumber((await context.params).orderNumber);
  if (!orderNumber) return NextResponse.json({ error: "订单号无效 / Invalid order number" }, { status: 400 });

  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "请求格式无效 / Invalid request" }, { status: 400 }); }

  const db = await getDb();
  const existing = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
  if (!existing[0] || !(await canAccess(existing[0].id, existing[0].customerId, user))) {
    return NextResponse.json({ error: "未找到订单 / Order not found" }, { status: 404 });
  }
  if (existing[0].archivedAt) return NextResponse.json({ error: "已归档订单不能直接修改" }, { status: 409 });

  const patch: Partial<typeof orders.$inferInsert> = {};
  if (body.projectName !== undefined) patch.projectName = cleanText(body.projectName, 200);
  if (body.projectAddress !== undefined) patch.projectAddress = cleanText(body.projectAddress, 500);
  if (body.status !== undefined) {
    const nextStatus = cleanText(body.status, 40);
    if (!ORDER_STATUSES.has(nextStatus)) return NextResponse.json({ error: "订单状态无效" }, { status: 400 });
    if (user.role !== "owner" && nextStatus !== existing[0].status && !SALES_TRANSITIONS[existing[0].status]?.includes(nextStatus)) {
      return NextResponse.json({ error: "不允许的订单状态转换" }, { status: 409 });
    }
    patch.status = nextStatus;
    if (nextStatus === "confirmed" && !existing[0].confirmedAt) patch.confirmedAt = new Date().toISOString();
    if (nextStatus === "completed" && !existing[0].completedAt) patch.completedAt = new Date().toISOString();
  }
  if (user.role === "owner" && body.externalPrefix !== undefined) {
    const prefix = cleanText(body.externalPrefix, 12).toUpperCase();
    if (prefix && !/^[A-Z0-9-]{1,12}$/.test(prefix)) return NextResponse.json({ error: "外部编号前缀无效" }, { status: 400 });
    patch.externalPrefix = prefix;
  }

  // Financial adjustments & direct payment recording gated by Owner-granted permissions
  const canEditCharges =
    user.role === "owner" ||
    userHasPermission(user, "finance.view") ||
    userHasPermission(user, "pricing.view.wholesale");
  const canRecordPayment = userHasPermission(user, "payments.manage");
  let financialsChanged = false;
  const nextDiscount =
    canEditCharges && body.discountAmount !== undefined ? parseMoney(body.discountAmount) : existing[0].discountAmount;
  const nextTax =
    canEditCharges && body.taxAmount !== undefined ? parseMoney(body.taxAmount) : existing[0].taxAmount;
  const nextInstall =
    canEditCharges && body.installationFee !== undefined ? parseMoney(body.installationFee) : existing[0].installationFee;
  const nextShipping =
    canEditCharges && body.shippingCharge !== undefined ? parseMoney(body.shippingCharge) : existing[0].shippingCharge;
  let nextPaid = existing[0].amountPaid;

  if (
    canEditCharges &&
    (body.discountAmount !== undefined ||
      body.taxAmount !== undefined ||
      body.installationFee !== undefined ||
      body.shippingCharge !== undefined)
  ) {
    if (nextDiscount === null || nextTax === null || nextInstall === null || nextShipping === null) {
      return NextResponse.json({ error: "折扣、税费、安装费或运费金额无效" }, { status: 400 });
    }
    patch.discountAmount = nextDiscount;
    patch.taxAmount = nextTax;
    patch.installationFee = nextInstall;
    patch.shippingCharge = nextShipping;
    financialsChanged = true;
  }

  if (canRecordPayment && body.addPayment !== undefined && body.addPayment !== "") {
    const delta = parseMoney(body.addPayment);
    if (delta === null || delta <= 0) {
      return NextResponse.json({ error: "收款金额必须大于 0" }, { status: 400 });
    }
    nextPaid = money(existing[0].amountPaid + delta);
    patch.amountPaid = nextPaid;
    financialsChanged = true;
  }

  if (financialsChanged && nextDiscount !== null && nextTax !== null && nextInstall !== null && nextShipping !== null) {
    const grandTotal = Math.max(
      0,
      money(existing[0].subtotal - nextDiscount + nextTax + nextInstall + nextShipping),
    );
    const balanceDue = Math.max(0, money(grandTotal - nextPaid));
    patch.grandTotal = grandTotal;
    patch.balanceDue = balanceDue;
    patch.paymentStatus =
      grandTotal > 0 && balanceDue <= 0.01 ? "paid" : nextPaid > 0.01 ? "partial" : "unpaid";
  }

  if (!Object.keys(patch).length) return NextResponse.json({ error: "没有可更新字段" }, { status: 400 });
  patch.updatedAt = new Date().toISOString();

  const updated = await db.update(orders).set(patch).where(eq(orders.id, existing[0].id)).returning();
  await writeAuditLog({
    userId: user.id,
    action: "order_updated",
    entityType: "order",
    entityId: orderNumber,
    details: { before: auditFields(existing[0]), after: auditFields(updated[0]) },
  });
  if (body.addPayment !== undefined && body.addPayment !== "") {
    await dispatchBotNotification("payment_received", `订单收款登记: ${orderNumber}`, [
      `本次收款: $${Number(body.addPayment).toFixed(2)} | 累计已收: $${Number(updated[0].amountPaid || 0).toFixed(2)}`,
      `待收尾款: $${Number(updated[0].balanceDue || 0).toFixed(2)} | 操作人: ${user.displayName || user.email}`,
    ]);
  }
  return NextResponse.json({ order: updated[0] });
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "仅老板账号可删除订单 / Owner role required" }, { status: 403 });
  }
  const orderNumber = normalizeOrderNumber((await context.params).orderNumber);
  if (!orderNumber) return NextResponse.json({ error: "订单号无效 / Invalid order number" }, { status: 400 });

  const db = await getDb();
  const existing = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
  if (!existing[0]) {
    return NextResponse.json({ error: "未找到订单 / Order not found" }, { status: 404 });
  }
  if (!["draft", "quoted", "cancelled"].includes(existing[0].status)) {
    return NextResponse.json(
      { error: "仅草稿、已报价或已取消状态的订单允许删除（已进入生产的订单请先改为已取消）" },
      { status: 409 },
    );
  }
  if (Number(existing[0].amountPaid || 0) > 0.01) {
    return NextResponse.json(
      { error: "该订单已有收款记录，为保障财务对账安全不允许直接删除" },
      { status: 409 },
    );
  }

  try {
    await db.delete(orderShipments).where(eq(orderShipments.orderId, existing[0].id));
    await db.delete(orderFactoryDispatches).where(eq(orderFactoryDispatches.orderId, existing[0].id));
    await db.delete(orderItems).where(eq(orderItems.orderId, existing[0].id));
    await db.delete(unifiedOrderAssignments).where(eq(unifiedOrderAssignments.orderId, existing[0].id));
    await db.delete(orders).where(eq(orders.id, existing[0].id));
  } catch {
    return NextResponse.json(
      { error: "该订单已关联账单/工单或安装记录，无法直接删除，请先将状态改为已取消" },
      { status: 409 },
    );
  }

  await writeAuditLog({
    userId: user.id,
    action: "order_deleted",
    entityType: "order",
    entityId: orderNumber,
    details: { before: auditFields(existing[0]) },
  });
  return NextResponse.json({ ok: true, deletedOrderNumber: orderNumber });
}

async function canAccess(
  orderId: number,
  customerId: number,
  user: { id: number; role: AppRole; customerId: number | null; permissions?: readonly Permission[] },
) {
  if (userHasPermission(user, "orders.view.all")) return true;
  if (user.role === "customer") return user.customerId === customerId;
  const db = await getDb();
  const assignment = await db.select({ id: unifiedOrderAssignments.id }).from(unifiedOrderAssignments)
    .where(and(eq(unifiedOrderAssignments.orderId, orderId), eq(unifiedOrderAssignments.userId, user.id))).limit(1);
  if (assignment[0]) return true;
  if (user.role === "installer") return isInstallerAssignedToOrder(orderId, user.id);
  return false;
}

function normalizeOrderNumber(value: unknown) {
  return normalizeUnifiedOrderNumber(value);
}

function cleanText(value: unknown, maxLength: number) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function parseMoney(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) return null;
  return money(n);
}

function omit<T extends Record<string, unknown>, K extends keyof T>(value: T, keys: readonly K[]): Omit<T, K> {
  const copy = { ...value };
  for (const key of keys) delete copy[key];
  return copy;
}

function auditFields(order: typeof orders.$inferSelect) {
  return {
    projectName: order.projectName,
    projectAddress: order.projectAddress,
    externalPrefix: order.externalPrefix,
    status: order.status,
    confirmedAt: order.confirmedAt,
    completedAt: order.completedAt,
  };
}
