import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { orderItems, orders } from "@/db/order-schema";
import {
  customers,
  invoiceSignatureEvents,
  invoiceSignatureRequests,
  invoiceSignatures,
  invoiceVersions,
} from "@/db/schema";
import { findAccessibleOrder } from "@/lib/order-access";
import { dispatchBotNotification } from "@/lib/bot-engine";
import { userHasPermission } from "@/lib/permissions";
import { getCurrentAppUser, sha256 } from "@/lib/v4-auth";

const hex = (bytes: Uint8Array) => Array.from(bytes).map((v) => v.toString(16).padStart(2, "0")).join("");

export async function GET(_request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  const { orderNumber: raw } = await context.params;
  const order = await findAccessibleOrder(raw, user);
  if (!order) return NextResponse.json({ error: "订单不存在或无权访问" }, { status: 404 });

  const db = await getDb();
  const requests = await db
    .select()
    .from(invoiceSignatureRequests)
    .where(eq(invoiceSignatureRequests.invoiceNumber, order.orderNumber))
    .orderBy(desc(invoiceSignatureRequests.createdAt))
    .limit(10);

  const now = Date.now();
  const latestReq = requests[0]
    ? {
        ...requests[0],
        status:
          ["pending", "viewed"].includes(requests[0].status) && new Date(requests[0].expiresAt).getTime() <= now
            ? "expired"
            : requests[0].status,
      }
    : null;

  let signature: (typeof invoiceSignatures.$inferSelect) | null = null;
  const signedReq = requests.find((r) => r.status === "signed");
  if (signedReq) {
    const sigRows = await db
      .select()
      .from(invoiceSignatures)
      .where(eq(invoiceSignatures.requestId, signedReq.id))
      .limit(1);
    signature = sigRows[0] || null;
  }

  const custRows = await db.select().from(customers).where(eq(customers.id, order.customerId)).limit(1);
  const cust = custRows[0] || null;
  const orderType = order.externalPrefix?.toUpperCase() === "WH" || cust?.customerType === "wholesale" ? "wholesale" : "retail";

  return NextResponse.json({
    orderNumber: order.orderNumber,
    invoiceNumber: order.orderNumber,
    externalPrefix: order.externalPrefix || (orderType === "wholesale" ? "WH" : "SO"),
    orderType,
    customerEmail: cust?.email || "",
    customerName: cust?.displayName || cust?.contactName || cust?.companyName || "",
    latestRequest: latestReq
      ? {
          id: latestReq.id,
          status: latestReq.status,
          signerEmail: latestReq.signerEmail,
          expiresAt: latestReq.expiresAt,
          viewedAt: latestReq.viewedAt,
          signedAt: latestReq.signedAt,
          declinedAt: latestReq.declinedAt,
          revokedAt: latestReq.revokedAt,
          createdAt: latestReq.createdAt,
        }
      : null,
    signature: signature
      ? {
          id: signature.id,
          signerName: signature.signerName,
          signerEmail: signature.signerEmail,
          signaturePointsJson: signature.signaturePointsJson,
          signedAtUtc: signature.signedAtUtc,
          timezone: signature.timezone,
          documentSha256: signature.documentSha256,
          verificationCode: signature.verificationCode,
        }
      : null,
  });
}

export async function POST(request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (
    !userHasPermission(user, "orders.edit") &&
    !userHasPermission(user, "orders.create") &&
    !userHasPermission(user, "payments.manage")
  ) {
    return NextResponse.json({ error: "当前账号无权发起或登记客户签名，请联系老板授权" }, { status: 403 });
  }

  const { orderNumber: raw } = await context.params;
  const order = await findAccessibleOrder(raw, user);
  if (!order) return NextResponse.json({ error: "订单不存在或无权访问" }, { status: 404 });

  let body: {
    mode?: "link" | "in_person";
    signerEmail?: string;
    signerName?: string;
    consent?: boolean;
    points?: unknown;
    timezone?: string;
  } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const mode = body.mode === "in_person" ? "in_person" : "link";
  const db = await getDb();
  const [custRows, items] = await Promise.all([
    db.select().from(customers).where(eq(customers.id, order.customerId)).limit(1),
    db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id))
      .orderBy(asc(orderItems.sortOrder), asc(orderItems.id)),
  ]);
  const cust = custRows[0] || null;
  const orderType = order.externalPrefix?.toUpperCase() === "WH" || cust?.customerType === "wholesale" ? "wholesale" : "retail";
  const signerEmail = String(body.signerEmail || cust?.email || `client-${order.orderNumber}@braunblinds.local`)
    .trim()
    .toLowerCase();

  const snapshot = {
    invoiceNumber: order.orderNumber,
    orderNumber: order.orderNumber,
    externalPrefix: order.externalPrefix || (orderType === "wholesale" ? "WH" : "SO"),
    orderType,
    customerName: cust?.displayName || cust?.contactName || "",
    customerCompany: cust?.companyName || "",
    customerEmail: signerEmail,
    customerPhone: cust?.phone || "",
    projectName: order.projectName || "",
    projectAddress: order.projectAddress || "",
    subtotal: Number(order.subtotal || 0),
    discountAmount: Number(order.discountAmount || 0),
    taxAmount: Number(order.taxAmount || 0),
    installationFee: Number(order.installationFee || 0),
    shippingCharge: Number(order.shippingCharge || 0),
    wholesaleTotal: Number(order.grandTotal || 0),
    grandTotal: Number(order.grandTotal || 0),
    depositRequired: Math.round(Number(order.grandTotal || 0) * 50) / 100,
    amountPaid: Number(order.amountPaid || 0),
    balanceDue: Number(order.balanceDue || 0),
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
    issuedAt: new Date().toISOString(),
  };

  const snapshotJson = JSON.stringify(snapshot);
  const documentSha256 = await sha256(snapshotJson);

  let version = await db
    .select()
    .from(invoiceVersions)
    .where(and(eq(invoiceVersions.invoiceNumber, order.orderNumber), eq(invoiceVersions.documentSha256, documentSha256)))
    .orderBy(desc(invoiceVersions.version))
    .limit(1);

  if (!version.length) {
    const latest = await db
      .select({ version: invoiceVersions.version })
      .from(invoiceVersions)
      .where(eq(invoiceVersions.invoiceNumber, order.orderNumber))
      .orderBy(desc(invoiceVersions.version))
      .limit(1);
    version = await db
      .insert(invoiceVersions)
      .values({
        orderId: order.id,
        invoiceNumber: order.orderNumber,
        version: (latest[0]?.version || 0) + 1,
        snapshotJson,
        documentSha256,
        createdBy: user.id,
      })
      .returning();
  }

  const now = new Date().toISOString();

  try {
    // Revoke any open pending/viewed signature requests for this order before issuing a fresh link or in-person sign
    await db
      .update(invoiceSignatureRequests)
      .set({ status: "revoked", revokedAt: now })
      .where(
        and(
          eq(invoiceSignatureRequests.invoiceNumber, order.orderNumber),
          inArray(invoiceSignatureRequests.status, ["pending", "viewed"]),
        ),
      );

    const token = hex(crypto.getRandomValues(new Uint8Array(32)));
    const tokenHash = await sha256(token);
    const idempotencyKey = `ord-${order.orderNumber}-${crypto.randomUUID()}`;
    const expiresAt = new Date(Date.now() + 7 * 86400_000).toISOString();

    if (mode === "in_person") {
      const signerName = String(body.signerName || "").replace(/\s+/g, " ").trim().slice(0, 160);
      const points = Array.isArray(body.points) ? body.points : [];
      if (!signerName || body.consent !== true || points.length < 2 || points.length > 5000) {
        return NextResponse.json({ error: "请填写客户姓名、勾选同意条款并完成签名" }, { status: 400 });
      }
      const pointsJson = JSON.stringify(points);
      if (pointsJson.length > 150_000) {
        return NextResponse.json({ error: "签名笔画过多，请清除后重新签字" }, { status: 413 });
      }

      const createdReq = await db
        .insert(invoiceSignatureRequests)
        .values({
          invoiceVersionId: version[0].id,
          invoiceNumber: order.orderNumber,
          signerEmail,
          tokenHash,
          idempotencyKey,
          status: "signed",
          expiresAt,
          viewedAt: now,
          signedAt: now,
          createdBy: user.id,
        })
        .returning();

      const verificationCode = crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
      const ipHash = await sha256(request.headers.get("cf-connecting-ip") || "");
      const uaHash = await sha256(request.headers.get("user-agent") || "");

      const createdSig = await db
        .insert(invoiceSignatures)
        .values({
          requestId: createdReq[0].id,
          invoiceVersionId: version[0].id,
          signerName,
          signerEmail,
          signaturePointsJson: pointsJson,
          consentTextVersion: "v2-order-in-person",
          signedAtUtc: now,
          timezone: String(body.timezone || "America/Los_Angeles").slice(0, 80),
          documentSha256,
          verificationCode,
          ipAddressHash: ipHash,
          userAgentHash: uaHash,
        })
        .returning();

      await db.insert(invoiceSignatureEvents).values({
        requestId: createdReq[0].id,
        eventType: "signed",
        actorType: "customer_in_person",
        actorId: String(user.id),
        metadataJson: JSON.stringify({ verificationCode, documentSha256, orderType }),
      });

      if (order.status === "draft" || order.status === "quoted") {
        await db
          .update(orders)
          .set({ status: "confirmed", updatedAt: now })
          .where(eq(orders.id, order.id));
      }

      await dispatchBotNotification("signature_completed", `客户完成签字: ${order.orderNumber}`, [
        `签字人: ${signerName} (${signerEmail})`,
        `核验码: ${verificationCode}`,
      ]);

      return NextResponse.json(
        {
          ok: true,
          mode: "in_person",
          status: "signed",
          verificationCode,
          signedAt: now,
          signature: createdSig[0],
        },
        { status: 201 },
      );
    }

    const createdReq = await db
      .insert(invoiceSignatureRequests)
      .values({
        invoiceVersionId: version[0].id,
        invoiceNumber: order.orderNumber,
        signerEmail,
        tokenHash,
        idempotencyKey,
        status: "pending",
        expiresAt,
        createdBy: user.id,
      })
      .returning({ id: invoiceSignatureRequests.id, status: invoiceSignatureRequests.status });

    await db.insert(invoiceSignatureEvents).values({
      requestId: createdReq[0].id,
      eventType: "created",
      actorType: "app_user",
      actorId: String(user.id),
      metadataJson: JSON.stringify({ invoiceNumber: order.orderNumber, orderType, version: version[0].version, documentSha256 }),
    });

    return NextResponse.json(
      {
        ok: true,
        mode: "link",
        request: { ...createdReq[0], signerEmail, expiresAt, invoiceVersion: version[0].version, documentSha256 },
        signaturePath: `/sign-invoice/${token}`,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: `签字保存失败：${err instanceof Error ? err.message : "数据库写入异常"}` },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (!userHasPermission(user, "orders.edit") && !userHasPermission(user, "payments.manage")) {
    return NextResponse.json({ error: "无权撤销签名请求" }, { status: 403 });
  }
  const { orderNumber: raw } = await context.params;
  const order = await findAccessibleOrder(raw, user);
  if (!order) return NextResponse.json({ error: "订单不存在或无权访问" }, { status: 404 });

  const db = await getDb();
  const now = new Date().toISOString();
  await db
    .update(invoiceSignatureRequests)
    .set({ status: "revoked", revokedAt: now })
    .where(
      and(
        eq(invoiceSignatureRequests.invoiceNumber, order.orderNumber),
        inArray(invoiceSignatureRequests.status, ["pending", "viewed"]),
      ),
    );
  return NextResponse.json({ ok: true });
}

