import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { erpOrders, fulfillmentDocs, type FulfillmentDocType } from "@/db/erp-core-schema";
import { createSecureJsonResponse, withRbacGuard } from "@/lib/erp-rbac";
import { resolveErpAuthUser } from "@/lib/erp-server-pricing";

const ALLOWED_DOC_TYPES = new Set<FulfillmentDocType>(["qc", "pickup", "install"]);

export const POST = withRbacGuard({
  resolveUser: () => resolveErpAuthUser(),
  allowedRoles: ["admin", "staff"],
  handler: async (user, request: NextRequest, context: { params: Promise<{ id: string }> }) => {
    const orderId = Number((await context.params).id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return { status: 400, body: { error: "Invalid order ID" } };
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return { status: 400, body: { error: "Invalid JSON body" } };
    }

    const docType = String(body.doc_type ?? "").trim().toLowerCase() as FulfillmentDocType;
    if (!ALLOWED_DOC_TYPES.has(docType)) {
      return { status: 400, body: { error: "doc_type must be one of: qc, pickup, install" } };
    }

    const db = getDb();
    const order = (await db.select({ id: erpOrders.id }).from(erpOrders).where(eq(erpOrders.id, orderId)).limit(1))[0];
    if (!order) {
      return { status: 404, body: { error: "Order not found" } };
    }

    const status = String(body.status ?? "completed").trim().slice(0, 60) || "completed";
    const notes = String(body.notes ?? "").trim().slice(0, 4000);
    const signatureData = String(body.signature_data ?? "").slice(0, 200_000);

    const existing = (
      await db
        .select()
        .from(fulfillmentDocs)
        .where(and(eq(fulfillmentDocs.orderId, orderId), eq(fulfillmentDocs.docType, docType)))
        .limit(1)
    )[0];

    const saved = existing
      ? (
          await db
            .update(fulfillmentDocs)
            .set({ status, notes, signatureData })
            .where(eq(fulfillmentDocs.id, existing.id))
            .returning()
        )[0]
      : (
          await db
            .insert(fulfillmentDocs)
            .values({ orderId, docType, status, notes, signatureData })
            .returning()
        )[0];

    return createSecureJsonResponse(
      {
        doc: {
          id: saved.id,
          order_id: saved.orderId,
          doc_type: saved.docType,
          status: saved.status,
          notes: saved.notes,
          signature_data: saved.signatureData,
          created_at: saved.createdAt,
        },
      },
      user,
      { status: existing ? 200 : 201 },
    );
  },
});
