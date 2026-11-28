import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { orderItems, orders } from "@/db/order-schema";
import {
  customerOrders,
  customers,
  invoiceSignatureEvents,
  invoiceSignatureRequests,
  invoiceVersions,
} from "@/db/schema";
import { userHasPermission } from "@/lib/permissions";
import { getCurrentAppUser, sha256 } from "@/lib/v4-auth";

const hex = (bytes: Uint8Array) => Array.from(bytes).map((value) => value.toString(16).padStart(2, "0")).join("");

export async function POST(request: NextRequest, context: { params: Promise<{ invoiceNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (
    !userHasPermission(user, "orders.edit") &&
    !userHasPermission(user, "orders.create") &&
    !userHasPermission(user, "payments.manage")
  ) {
    return NextResponse.json({ error: "当前账号无权发起客户签名请求" }, { status: 403 });
  }

  const { invoiceNumber: raw } = await context.params;
  const invoiceNumber = decodeURIComponent(raw || "").trim();
  if (!/^\d{5}$/.test(invoiceNumber)) return NextResponse.json({ error: "Invoice 编号无效" }, { status: 400 });

  const idempotencyKey = String(request.headers.get("idempotency-key") || `inv-${invoiceNumber}-${crypto.randomUUID()}`).trim();
  const db = await getDb();

  const existing = await db
    .select({
      id: invoiceSignatureRequests.id,
      status: invoiceSignatureRequests.status,
      expiresAt: invoiceSignatureRequests.expiresAt,
    })
    .from(invoiceSignatureRequests)
    .where(eq(invoiceSignatureRequests.idempotencyKey, idempotencyKey))
    .limit(1);
  if (existing.length) return NextResponse.json({ ok: true, reused: true, request: existing[0] });

  const now = new Date().toISOString();
  // Revoke any stale open links so re-issuing always works seamlessly
  await db
    .update(invoiceSignatureRequests)
    .set({ status: "revoked", revokedAt: now })
    .where(
      and(
        eq(invoiceSignatureRequests.invoiceNumber, invoiceNumber),
        inArray(invoiceSignatureRequests.status, ["pending", "viewed"]),
      ),
    );

  // 1. Try unified `orders` first (all real Retail & Wholesale orders)
  const unifiedRows = await db.select().from(orders).where(eq(orders.orderNumber, invoiceNumber)).limit(1);
  let snapshot: Record<string, unknown> | null = null;
  let orderIdForVersion = 0;
  let signerEmail = "";

  if (unifiedRows[0]) {
    const o = unifiedRows[0];
    orderIdForVersion = o.id;
    const [custRows, items] = await Promise.all([
      db.select().from(customers).where(eq(customers.id, o.customerId)).limit(1),
      db.select().from(orderItems).where(eq(orderItems.orderId, o.id)).orderBy(asc(orderItems.sortOrder), asc(orderItems.id)),
    ]);
    const cust = custRows[0] || null;
    const orderType = o.externalPrefix?.toUpperCase() === "WH" || cust?.customerType === "wholesale" ? "wholesale" : "retail";
    signerEmail = (cust?.email || `client-${o.orderNumber}@braunblinds.local`).trim().toLowerCase();
    snapshot = {
      invoiceNumber,
      orderNumber: o.orderNumber,
      externalPrefix: o.externalPrefix || (orderType === "wholesale" ? "WH" : "SO"),
      orderType,
      customerName: cust?.displayName || cust?.contactName || "",
      customerCompany: cust?.companyName || "",
      customerEmail: signerEmail,
      customerPhone: cust?.phone || "",
      projectName: o.projectName || "",
      projectAddress: o.projectAddress || "",
      subtotal: Number(o.subtotal || 0),
      discountAmount: Number(o.discountAmount || 0),
      taxAmount: Number(o.taxAmount || 0),
      installationFee: Number(o.installationFee || 0),
      shippingCharge: Number(o.shippingCharge || 0),
      wholesaleTotal: Number(o.grandTotal || 0),
      grandTotal: Number(o.grandTotal || 0),
      depositRequired: Math.round(Number(o.grandTotal || 0) * 50) / 100,
      amountPaid: Number(o.amountPaid || 0),
      balanceDue: Number(o.balanceDue || 0),
      paymentCurrency: "usd",
      items: items.map((it) => ({
        productType: it.productType,
        style: it.style,
        fabricCode: it.fabricCode,
        width: it.width,
        height: it.height,
        quantity: it.quantity,
        mountType: it.mountType,
        controlType: it.controlType,
        lining: it.lining,
        unitPrice: Number(it.unitPrice || 0),
        lineTotal: Number(it.lineTotal || 0),
        notes: it.notes,
      })),
    };
  } else {
    // 2. Fallback to legacy customerOrders
    const legacy = await db.select().from(customerOrders).where(eq(customerOrders.invoiceNumber, invoiceNumber)).limit(1);
    if (!legacy.length) return NextResponse.json({ error: "Invoice / 订单不存在" }, { status: 404 });
    const inv = legacy[0];
    orderIdForVersion = inv.id;
    signerEmail = inv.customerEmail.trim().toLowerCase();
    snapshot = {
      invoiceNumber,
      orderNumber: inv.orderNumber,
      orderType: "wholesale",
      customerEmail: signerEmail,
      projectName: inv.projectName,
      itemsJson: inv.itemsJson,
      wholesaleTotal: inv.wholesaleTotal,
      grandTotal: inv.wholesaleTotal,
      discountPercent: inv.discountPercent,
      paymentCurrency: inv.paymentCurrency,
      confirmedAt: inv.confirmedAt,
    };
  }

  const snapshotJson = JSON.stringify(snapshot);
  const documentSha256 = await sha256(snapshotJson);
  let version = await db
    .select()
    .from(invoiceVersions)
    .where(and(eq(invoiceVersions.invoiceNumber, invoiceNumber), eq(invoiceVersions.documentSha256, documentSha256)))
    .orderBy(desc(invoiceVersions.version))
    .limit(1);

  if (!version.length) {
    const latest = await db
      .select({ version: invoiceVersions.version })
      .from(invoiceVersions)
      .where(eq(invoiceVersions.invoiceNumber, invoiceNumber))
      .orderBy(desc(invoiceVersions.version))
      .limit(1);
    version = await db
      .insert(invoiceVersions)
      .values({
        orderId: orderIdForVersion,
        invoiceNumber,
        version: (latest[0]?.version || 0) + 1,
        snapshotJson,
        documentSha256,
        createdBy: user.id,
      })
      .returning();
  }

  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256(token);
  const expiresAt = new Date(Date.now() + 7 * 86400_000).toISOString();
  const created = await db
    .insert(invoiceSignatureRequests)
    .values({
      invoiceVersionId: version[0].id,
      invoiceNumber,
      signerEmail,
      tokenHash,
      idempotencyKey,
      status: "pending",
      expiresAt,
      createdBy: user.id,
    })
    .returning({ id: invoiceSignatureRequests.id, status: invoiceSignatureRequests.status });

  await db.insert(invoiceSignatureEvents).values({
    requestId: created[0].id,
    eventType: "created",
    actorType: "app_user",
    actorId: String(user.id),
    metadataJson: JSON.stringify({ invoiceNumber, version: version[0].version, documentSha256 }),
  });

  return NextResponse.json(
    {
      ok: true,
      request: { ...created[0], expiresAt, invoiceVersion: version[0].version, documentSha256 },
      signaturePath: `/sign-invoice/${token}`,
    },
    { status: 201 },
  );
}
