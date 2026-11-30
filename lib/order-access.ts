import { and, eq, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { installationAssignments, installationJobs } from "@/db/installation-schema";
import { orderItems, orders, unifiedOrderAssignments } from "@/db/order-schema";
import { measureProperties } from "@/db/schema";
import { userHasPermission, type Permission } from "@/lib/permissions";
import type { AppRole } from "@/lib/v4-auth";

export type OrderAccessUser = {
  id: number;
  role: AppRole;
  customerId: number | null;
  permissions?: readonly Permission[];
};

export function normalizeUnifiedOrderNumber(value: unknown) {
  const match = decodeURIComponent(String(value ?? ""))
    .trim()
    .toUpperCase()
    .match(/^(?:[A-Z]{1,6}[-\s]*)?(\d{5})$/);
  return match?.[1] || "";
}

export async function findAccessibleOrder(rawOrderNumber: unknown, user: OrderAccessUser) {
  const orderNumber = normalizeUnifiedOrderNumber(rawOrderNumber);
  if (!orderNumber) return null;
  const db = await getDb();
  const rows = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
  const order = rows[0];
  if (!order) return null;
  if (user.role === "customer") return user.customerId === order.customerId ? order : null;
  if (userHasPermission(user, "orders.view.all")) return order;
  if (order.salesUserId === user.id) return order;
  const assignment = await db.select({ id: unifiedOrderAssignments.id }).from(unifiedOrderAssignments)
    .where(and(eq(unifiedOrderAssignments.orderId, order.id), eq(unifiedOrderAssignments.userId, user.id))).limit(1);
  if (assignment[0]) return order;
  if (user.role === "installer" && (await isInstallerAssignedToOrder(order.id, user.id))) return order;
  return null;
}

export async function isInstallerAssignedToOrder(orderId: number, userId: number) {
  const db = await getDb();
  const jobAssignment = await db
    .select({ id: installationAssignments.id })
    .from(installationAssignments)
    .innerJoin(installationJobs, eq(installationJobs.id, installationAssignments.installationJobId))
    .where(and(eq(installationJobs.orderId, orderId), eq(installationAssignments.installerUserId, userId)))
    .limit(1);
  return Boolean(jobAssignment[0]);
}

export function installerPropertyAccessCondition(userId: number) {
  return or(
    eq(measureProperties.createdBy, userId),
    sql`exists (
      select 1 from ${orders} o
      where o.customer_id = ${measureProperties.customerId}
        and (
          exists (
            select 1 from ${installationJobs} ij
            inner join ${installationAssignments} ia on ia.installation_job_id = ij.id
            where ij.order_id = o.id and ia.installer_user_id = ${userId}
          )
          or exists (
            select 1 from ${unifiedOrderAssignments} ua
            where ua.order_id = o.id and ua.user_id = ${userId}
          )
        )
    )`,
  )!;
}

export async function recalculateOrderTotals(orderId: number) {
  const db = await getDb();
  const totals = await db.select({ subtotal: sql<number>`coalesce(sum(${orderItems.lineTotal}), 0)` })
    .from(orderItems).where(eq(orderItems.orderId, orderId));
  const current = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!current[0]) throw new Error("Order not found");
  const subtotal = money(Number(totals[0]?.subtotal || 0));
  const grandTotal = Math.max(
    0,
    money(subtotal - current[0].discountAmount + current[0].taxAmount + current[0].installationFee + current[0].shippingCharge),
  );
  const balanceDue = Math.max(0, money(grandTotal - current[0].amountPaid));
  const paymentStatus =
    grandTotal > 0 && balanceDue <= 0.01 ? "paid" : current[0].amountPaid > 0.01 ? "partial" : "unpaid";
  const updatedAt = new Date().toISOString();
  await db.update(orders).set({ subtotal, grandTotal, balanceDue, paymentStatus, updatedAt }).where(eq(orders.id, orderId));
  return { subtotal, grandTotal, balanceDue, paymentStatus, updatedAt };
}

export function money(value: number) {
  return Math.round(Number((value * 100).toFixed(6))) / 100;
}
