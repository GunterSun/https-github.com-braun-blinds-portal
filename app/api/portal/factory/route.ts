import { and, desc, eq, inArray } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getDb } from "@/db";
import {
  erpOrderItems,
  erpOrders,
  FACTORY_PO_STATUSES,
  factoryPos,
  fulfillmentDocs,
  logisticsShipments,
  type FactoryPoStatus,
} from "@/db/erp-core-schema";
import { deriveMasterOrderStatus } from "@/lib/erp-portal-progress";
import { canAccessFactoryPo, createSecureJsonResponse, withRbacGuard } from "@/lib/erp-rbac";
import { resolveErpAuthUser } from "@/lib/erp-server-pricing";

const VALID_PO_STATUSES = new Set<string>(FACTORY_PO_STATUSES);

export const GET = withRbacGuard({
  resolveUser: () => resolveErpAuthUser(),
  allowedRoles: ["factory", "admin"],
  handler: async (user) => {
    const db = getDb();
    if (user.role === "factory" && user.linked_entity_id === null) {
      return createSecureJsonResponse({ purchase_orders: [] }, user, { status: 200 });
    }

    const pos =
      user.role === "admin"
        ? await db.select().from(factoryPos).orderBy(desc(factoryPos.id)).limit(100)
        : await db
            .select()
            .from(factoryPos)
            .where(eq(factoryPos.factoryId, user.linked_entity_id!))
            .orderBy(desc(factoryPos.id))
            .limit(100);

    if (pos.length === 0) {
      return createSecureJsonResponse({ purchase_orders: [] }, user, { status: 200 });
    }

    const orderIds = Array.from(new Set(pos.map((p) => p.orderId)));
    const [orders, items] = await Promise.all([
      db.select({ id: erpOrders.id, orderNo: erpOrders.orderNo }).from(erpOrders).where(inArray(erpOrders.id, orderIds)),
      db.select().from(erpOrderItems).where(inArray(erpOrderItems.orderId, orderIds)),
    ]);
    const orderNoMap = new Map(orders.map((o) => [o.id, o.orderNo]));

    // Strictly hide customer pricing (item_price_usd omitted)
    const purchaseOrders = pos.map((po) => ({
      id: po.id,
      po_no: po.poNo,
      order_id: po.orderId,
      order_no: orderNoMap.get(po.orderId) || `#${po.orderId}`,
      factory_id: po.factoryId,
      factory_payable_rmb: po.factoryPayableRmb, // Auto-stripped for non-admin by serializer
      status: po.status,
      updated_at: po.updatedAt,
      items: items
        .filter((it) => it.orderId === po.orderId && it.assignedFactoryId === po.factoryId)
        .map((it) => ({
          id: it.id,
          room_label: it.roomLabel,
          fabric_code: it.fabricCode,
          width_in: it.widthIn,
          height_in: it.heightIn,
          control_type: it.controlType,
        })),
    }));

    return createSecureJsonResponse({ purchase_orders: purchaseOrders }, user, { status: 200 });
  },
});

export const PATCH = withRbacGuard({
  resolveUser: () => resolveErpAuthUser(),
  allowedRoles: ["factory", "admin"],
  handler: async (user, request: NextRequest) => {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return { status: 400, body: { error: "Invalid JSON body" } };
    }

    const poId = Number(body.po_id);
    const nextStatus = String(body.status || "").trim() as FactoryPoStatus;
    if (!Number.isInteger(poId) || poId <= 0 || !VALID_PO_STATUSES.has(nextStatus)) {
      return { status: 400, body: { error: "Valid po_id and status are required" } };
    }

    const db = getDb();
    const existing = (await db.select().from(factoryPos).where(eq(factoryPos.id, poId)).limit(1))[0];
    if (!existing) {
      return { status: 404, body: { error: "Purchase Order not found" } };
    }
    if (!canAccessFactoryPo(user, { factory_id: existing.factoryId })) {
      return { status: 403, body: { error: "Forbidden: PO belongs to another factory" } };
    }

    const now = new Date().toISOString();
    const [updated] = await db
      .update(factoryPos)
      .set({ status: nextStatus, updatedAt: now })
      .where(and(eq(factoryPos.id, poId), eq(factoryPos.factoryId, existing.factoryId)))
      .returning();

    // Auto-refresh Master Order overall_status timeline
    const [allPos, allShipments, allDocs] = await Promise.all([
      db.select({ status: factoryPos.status }).from(factoryPos).where(eq(factoryPos.orderId, existing.orderId)),
      db.select({ status: logisticsShipments.status }).from(logisticsShipments).where(eq(logisticsShipments.orderId, existing.orderId)),
      db.select({ docType: fulfillmentDocs.docType, status: fulfillmentDocs.status }).from(fulfillmentDocs).where(eq(fulfillmentDocs.orderId, existing.orderId)),
    ]);

    const nextMasterStatus = deriveMasterOrderStatus({
      poStatuses: allPos.map((p) => p.status),
      shipmentStatuses: allShipments.map((s) => s.status),
      completedDocTypes: allDocs.filter((d) => d.status === "completed").map((d) => d.docType),
    });

    await db
      .update(erpOrders)
      .set({ overallStatus: nextMasterStatus, updatedAt: now })
      .where(eq(erpOrders.id, existing.orderId));

    return createSecureJsonResponse(
      {
        purchase_order: {
          id: updated.id,
          po_no: updated.poNo,
          order_id: updated.orderId,
          factory_id: updated.factoryId,
          factory_payable_rmb: updated.factoryPayableRmb,
          status: updated.status,
          updated_at: updated.updatedAt,
        },
        master_order_status: nextMasterStatus,
      },
      user,
      { status: 200 },
    );
  },
});
