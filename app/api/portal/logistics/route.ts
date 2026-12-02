import { and, desc, eq, inArray } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getDb } from "@/db";
import {
  erpOrders,
  factoryPos,
  fulfillmentDocs,
  LOGISTICS_SHIPMENT_STATUSES,
  logisticsShipments,
  type LogisticsShipmentStatus,
} from "@/db/erp-core-schema";
import { deriveMasterOrderStatus } from "@/lib/erp-portal-progress";
import { canAccessLogisticsShipment, createSecureJsonResponse, withRbacGuard } from "@/lib/erp-rbac";
import { resolveErpAuthUser } from "@/lib/erp-server-pricing";

const VALID_SHIPMENT_STATUSES = new Set<string>(LOGISTICS_SHIPMENT_STATUSES);

export const GET = withRbacGuard({
  resolveUser: () => resolveErpAuthUser(),
  allowedRoles: ["logistics", "admin"],
  handler: async (user) => {
    const db = getDb();
    if (user.role === "logistics" && user.linked_entity_id === null) {
      return createSecureJsonResponse({ shipments: [] }, user, { status: 200 });
    }

    const rows =
      user.role === "admin"
        ? await db.select().from(logisticsShipments).orderBy(desc(logisticsShipments.id)).limit(100)
        : await db
            .select()
            .from(logisticsShipments)
            .where(eq(logisticsShipments.logisticsId, user.linked_entity_id!))
            .orderBy(desc(logisticsShipments.id))
            .limit(100);

    if (rows.length === 0) {
      return createSecureJsonResponse({ shipments: [] }, user, { status: 200 });
    }

    const orderIds = Array.from(new Set(rows.map((r) => r.orderId)));
    const orders = await db
      .select({ id: erpOrders.id, orderNo: erpOrders.orderNo })
      .from(erpOrders)
      .where(inArray(erpOrders.id, orderIds));
    const orderNoMap = new Map(orders.map((o) => [o.id, o.orderNo]));

    const shipments = rows.map((s) => ({
      id: s.id,
      tracking_no: s.trackingNo,
      order_id: s.orderId,
      order_no: orderNoMap.get(s.orderId) || `#${s.orderId}`,
      po_id: s.poId,
      logistics_id: s.logisticsId,
      shipping_fee: s.shippingFee, // Auto-stripped for non-admin by serializer
      status: s.status,
      eta_date: s.etaDate,
    }));

    return createSecureJsonResponse({ shipments }, user, { status: 200 });
  },
});

export const PATCH = withRbacGuard({
  resolveUser: () => resolveErpAuthUser(),
  allowedRoles: ["logistics", "admin"],
  handler: async (user, request: NextRequest) => {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return { status: 400, body: { error: "Invalid JSON body" } };
    }

    const shipmentId = Number(body.shipment_id);
    if (!Number.isInteger(shipmentId) || shipmentId <= 0) {
      return { status: 400, body: { error: "Valid shipment_id required" } };
    }

    const db = getDb();
    const existing = (
      await db.select().from(logisticsShipments).where(eq(logisticsShipments.id, shipmentId)).limit(1)
    )[0];
    if (!existing) {
      return { status: 404, body: { error: "Shipment not found" } };
    }
    if (!canAccessLogisticsShipment(user, { logistics_id: existing.logisticsId })) {
      return { status: 403, body: { error: "Forbidden: shipment belongs to another logistics provider" } };
    }

    const patch: Partial<typeof logisticsShipments.$inferInsert> = {};
    if (body.status !== undefined) {
      const nextStatus = String(body.status).trim() as LogisticsShipmentStatus;
      if (!VALID_SHIPMENT_STATUSES.has(nextStatus)) {
        return { status: 400, body: { error: "Invalid shipment status" } };
      }
      patch.status = nextStatus;
    }
    if (body.tracking_no !== undefined) {
      patch.trackingNo = String(body.tracking_no).trim().slice(0, 120);
    }
    if (body.eta_date !== undefined) {
      patch.etaDate = String(body.eta_date).trim().slice(0, 40) || null;
    }

    const [updated] = await db
      .update(logisticsShipments)
      .set(patch)
      .where(and(eq(logisticsShipments.id, shipmentId), eq(logisticsShipments.logisticsId, existing.logisticsId)))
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
      .set({ overallStatus: nextMasterStatus, updatedAt: new Date().toISOString() })
      .where(eq(erpOrders.id, existing.orderId));

    return createSecureJsonResponse(
      {
        shipment: {
          id: updated.id,
          tracking_no: updated.trackingNo,
          order_id: updated.orderId,
          po_id: updated.poId,
          logistics_id: updated.logisticsId,
          shipping_fee: updated.shippingFee,
          status: updated.status,
          eta_date: updated.etaDate,
        },
        master_order_status: nextMasterStatus,
      },
      user,
      { status: 200 },
    );
  },
});
