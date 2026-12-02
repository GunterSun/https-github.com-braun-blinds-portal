import { desc, eq, inArray, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  erpOrderItems,
  erpOrders,
  factoryPos,
  fulfillmentDocs,
  logisticsShipments,
  paymentRecords,
} from "@/db/erp-core-schema";
import { computeCustomerProgress } from "@/lib/erp-portal-progress";
import { createSecureJsonResponse, withRbacGuard } from "@/lib/erp-rbac";
import { resolveErpAuthUser } from "@/lib/erp-server-pricing";

export const GET = withRbacGuard({
  resolveUser: () => resolveErpAuthUser(),
  allowedRoles: ["customer", "admin"],
  handler: async (user) => {
    const db = getDb();
    const orders =
      user.role === "admin"
        ? await db.select().from(erpOrders).orderBy(desc(erpOrders.id)).limit(100)
        : await db
            .select()
            .from(erpOrders)
            .where(
              user.linked_entity_id !== null
                ? or(eq(erpOrders.customerId, user.linked_entity_id), eq(erpOrders.customerId, user.id))
                : eq(erpOrders.customerId, user.id),
            )
            .orderBy(desc(erpOrders.id))
            .limit(100);

    if (orders.length === 0) {
      return createSecureJsonResponse({ orders: [] }, user, { status: 200 });
    }

    const orderIds = orders.map((o) => o.id);
    const [items, pos, shipments, docs, payments] = await Promise.all([
      db.select().from(erpOrderItems).where(inArray(erpOrderItems.orderId, orderIds)),
      db.select({ orderId: factoryPos.orderId, status: factoryPos.status }).from(factoryPos).where(inArray(factoryPos.orderId, orderIds)),
      db.select({ orderId: logisticsShipments.orderId, status: logisticsShipments.status }).from(logisticsShipments).where(inArray(logisticsShipments.orderId, orderIds)),
      db.select({ orderId: fulfillmentDocs.orderId, docType: fulfillmentDocs.docType, status: fulfillmentDocs.status }).from(fulfillmentDocs).where(inArray(fulfillmentDocs.orderId, orderIds)),
      db.select().from(paymentRecords).where(inArray(paymentRecords.relatedId, orderIds)),
    ]);

    // Strictly sanitized customer payload: NO factory names, NO PO numbers, NO forwarder names, NO costs
    const sanitizedOrders = orders.map((o) => {
      const orderPos = pos.filter((p) => p.orderId === o.id);
      const orderShipments = shipments.filter((s) => s.orderId === o.id);
      const orderDocs = docs.filter((d) => d.orderId === o.id && d.status === "completed");
      const orderPayments = payments.filter((p) => p.relatedId === o.id && p.direction === "in_customer");
      const paidUsd = Math.round(orderPayments.reduce((s, p) => s + Number(p.amount || 0), 0) * 100) / 100;
      const balanceDueUsd = Math.max(0, Math.round((o.grandTotalUsd - paidUsd) * 100) / 100);

      const progress = computeCustomerProgress({
        overallStatus: o.overallStatus,
        poStatuses: orderPos.map((p) => p.status),
        shipmentStatuses: orderShipments.map((s) => s.status),
        completedDocTypes: orderDocs.map((d) => d.docType),
      });

      return {
        id: o.id,
        order_no: o.orderNo,
        created_at: o.createdAt,
        payment_method: o.paymentMethod,
        grand_total_usd: o.grandTotalUsd,
        paid_usd: paidUsd,
        balance_due_usd: balanceDueUsd,
        progress,
        items: items
          .filter((it) => it.orderId === o.id)
          .map((it) => ({
            id: it.id,
            room_label: it.roomLabel,
            fabric_code: it.fabricCode,
            width_in: it.widthIn,
            height_in: it.heightIn,
            control_type: it.controlType,
            item_price_usd: it.itemPriceUsd,
          })),
        documents: {
          quote: `/dashboard/orders/${o.id}?tab=quote`,
          invoice: `/dashboard/orders/${o.id}?tab=invoice`,
          pickup: `/dashboard/orders/${o.id}?tab=pickup`,
          install: `/dashboard/orders/${o.id}?tab=install`,
        },
      };
    });

    return createSecureJsonResponse({ orders: sanitizedOrders }, user, { status: 200 });
  },
});
