import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { erpOrders, paymentRecords, type PaymentDirection } from "@/db/erp-core-schema";
import { createSecureJsonResponse, withRbacGuard } from "@/lib/erp-rbac";
import { resolveErpAuthUser } from "@/lib/erp-server-pricing";

const ALLOWED_DIRECTIONS = new Set<PaymentDirection>(["in_customer", "out_factory", "out_logistics"]);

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

    const direction = (String(body.direction ?? "in_customer").trim() as PaymentDirection) || "in_customer";
    if (!ALLOWED_DIRECTIONS.has(direction)) {
      return { status: 400, body: { error: "Invalid payment direction" } };
    }
    if (direction !== "in_customer" && user.role !== "admin") {
      return { status: 403, body: { error: "Only admin can record outbound factory or logistics payments" } };
    }

    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
      return { status: 400, body: { error: "Amount must be a positive number" } };
    }

    const currency = String(body.currency ?? "USD").trim().toUpperCase().slice(0, 10) || "USD";
    const method = String(body.method ?? "zelle").trim().toLowerCase().slice(0, 40) || "zelle";

    const db = getDb();
    const order = (await db.select({ id: erpOrders.id }).from(erpOrders).where(eq(erpOrders.id, orderId)).limit(1))[0];
    if (!order) {
      return { status: 404, body: { error: "Order not found" } };
    }

    const [created] = await db
      .insert(paymentRecords)
      .values({
        direction,
        relatedId: orderId,
        amount: Math.round(amount * 100) / 100,
        currency,
        method,
      })
      .returning();

    return createSecureJsonResponse(
      {
        payment: {
          id: created.id,
          direction: created.direction,
          related_id: created.relatedId,
          amount: created.amount,
          currency: created.currency,
          method: created.method,
          created_at: created.createdAt,
        },
      },
      user,
      { status: 201 },
    );
  },
});
