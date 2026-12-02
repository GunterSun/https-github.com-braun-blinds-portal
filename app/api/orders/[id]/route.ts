import { asc, desc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getDb } from "@/db";
import {
  erpOrderItems,
  erpOrders,
  factoryPos,
  fulfillmentDocs,
  logisticsShipments,
  paymentRecords,
} from "@/db/erp-core-schema";
import { factories } from "@/db/order-logistics-schema";
import { customers } from "@/db/schema";
import { canAccessOrder, createSecureJsonResponse, withRbacGuard } from "@/lib/erp-rbac";
import { resolveErpAuthUser } from "@/lib/erp-server-pricing";

export const GET = withRbacGuard({
  resolveUser: () => resolveErpAuthUser(),
  allowedRoles: ["admin", "staff", "customer", "factory", "logistics"],
  handler: async (user, _request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    const rawId = (await context.params).id;
    const numericId = Number(rawId);
    const db = getDb();

    const orderRow = (
      Number.isInteger(numericId) && numericId > 0
        ? await db.select().from(erpOrders).where(eq(erpOrders.id, numericId)).limit(1)
        : await db.select().from(erpOrders).where(eq(erpOrders.orderNo, rawId)).limit(1)
    )[0];

    if (!orderRow) {
      return { status: 404, body: { error: "Order not found" } };
    }

    if (user.role === "customer" && !canAccessOrder(user, { customer_id: orderRow.customerId })) {
      return { status: 403, body: { error: "Forbidden: cannot access another customer's order" } };
    }

    const [items, posRaw, shipmentsRaw, docs, payments, customerRows, factoryRows] = await Promise.all([
      db.select().from(erpOrderItems).where(eq(erpOrderItems.orderId, orderRow.id)).orderBy(asc(erpOrderItems.id)),
      db.select().from(factoryPos).where(eq(factoryPos.orderId, orderRow.id)).orderBy(asc(factoryPos.id)),
      db.select().from(logisticsShipments).where(eq(logisticsShipments.orderId, orderRow.id)).orderBy(asc(logisticsShipments.id)),
      db.select().from(fulfillmentDocs).where(eq(fulfillmentDocs.orderId, orderRow.id)).orderBy(desc(fulfillmentDocs.id)),
      db.select().from(paymentRecords).where(eq(paymentRecords.relatedId, orderRow.id)).orderBy(desc(paymentRecords.id)),
      db
        .select({
          id: customers.id,
          displayName: customers.displayName,
          companyName: customers.companyName,
          contactName: customers.contactName,
          email: customers.email,
          phone: customers.phone,
        })
        .from(customers)
        .where(eq(customers.id, orderRow.customerId))
        .limit(1)
        .catch(() => []),
      db
        .select({ id: factories.id, name: factories.name, factoryCode: factories.factoryCode })
        .from(factories)
        .limit(100)
        .catch(() => []),
    ]);

    const visiblePos =
      user.role === "factory"
        ? posRaw.filter((po) => user.linked_entity_id !== null && po.factoryId === user.linked_entity_id)
        : posRaw;

    const visibleShipments =
      user.role === "logistics"
        ? shipmentsRaw.filter((s) => user.linked_entity_id !== null && s.logisticsId === user.linked_entity_id)
        : shipmentsRaw;

    const factoryNameMap = new Map<number, string>();
    for (const f of factoryRows) {
      factoryNameMap.set(f.id, f.name);
    }

    const customerPaidTotal = payments
      .filter((p) => p.direction === "in_customer")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const balanceDueUsd = Math.max(0, Math.round((orderRow.grandTotalUsd - customerPaidTotal) * 100) / 100);
    const totalCostRmb = Math.round(items.reduce((sum, it) => sum + Number(it.itemCostRmb || 0), 0) * 100) / 100;

    return createSecureJsonResponse(
      {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          linked_entity_id: user.linked_entity_id,
        },
        customer: customerRows[0] || {
          id: orderRow.customerId,
          displayName: `Customer #${orderRow.customerId}`,
          companyName: "",
          contactName: "",
          email: "",
          phone: "",
        },
        order: {
          id: orderRow.id,
          order_no: orderRow.orderNo,
          customer_id: orderRow.customerId,
          discount_rate: orderRow.discountRate,
          subtotal_usd: orderRow.subtotalUsd,
          tax_usd: orderRow.taxUsd,
          shipping_usd: orderRow.shippingUsd,
          payment_method: orderRow.paymentMethod,
          cc_surcharge_rate: orderRow.ccSurchargeRate,
          cc_surcharge_amount: orderRow.ccSurchargeAmount,
          grand_total_usd: orderRow.grandTotalUsd,
          overall_status: orderRow.overallStatus,
          created_at: orderRow.createdAt,
          updated_at: orderRow.updatedAt,
          paid_usd: Math.round(customerPaidTotal * 100) / 100,
          balance_due_usd: balanceDueUsd,
          total_cost_rmb: totalCostRmb,
        },
        items: items.map((it) => ({
          id: it.id,
          order_id: it.orderId,
          room_label: it.roomLabel,
          fabric_code: it.fabricCode,
          width_in: it.widthIn,
          height_in: it.heightIn,
          control_type: it.controlType,
          assigned_factory_id: it.assignedFactoryId,
          assigned_factory_name:
            (it.assignedFactoryId && factoryNameMap.get(it.assignedFactoryId)) ||
            (it.assignedFactoryId ? `Factory #${it.assignedFactoryId}` : "Unassigned"),
          item_price_usd: it.itemPriceUsd,
          item_cost_rmb: it.itemCostRmb,
        })),
        factory_pos: visiblePos.map((po) => ({
          id: po.id,
          po_no: po.poNo,
          order_id: po.orderId,
          factory_id: po.factoryId,
          factory_name: factoryNameMap.get(po.factoryId) || `Factory #${po.factoryId}`,
          factory_payable_rmb: po.factoryPayableRmb,
          status: po.status,
          updated_at: po.updatedAt,
        })),
        logistics_shipments: visibleShipments.map((s) => ({
          id: s.id,
          tracking_no: s.trackingNo,
          order_id: s.orderId,
          po_id: s.poId,
          logistics_id: s.logisticsId,
          shipping_fee: s.shippingFee,
          status: s.status,
          eta_date: s.etaDate,
        })),
        fulfillment_docs: docs.map((d) => ({
          id: d.id,
          order_id: d.orderId,
          doc_type: d.docType,
          status: d.status,
          notes: d.notes,
          signature_data: d.signatureData,
          created_at: d.createdAt,
        })),
        payment_records: payments.map((p) => ({
          id: p.id,
          direction: p.direction,
          related_id: p.relatedId,
          amount: p.amount,
          currency: p.currency,
          method: p.method,
          created_at: p.createdAt,
        })),
      },
      user,
      { status: 200 },
    );
  },
});
