import { desc, eq, isNotNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { orders } from "@/db/order-schema";
import { customerOrders, customers, invoiceSignatureRequests, invoiceSignatures } from "@/db/schema";
import { userHasPermission } from "@/lib/permissions";
import { getCurrentAppUser } from "@/lib/v4-auth";

export async function GET() {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (
    !userHasPermission(user, "orders.view.all") &&
    !userHasPermission(user, "payments.manage") &&
    !userHasPermission(user, "finance.view")
  ) {
    return NextResponse.json({ error: "当前账号无权查看 Invoice 签名列表，请联系老板授权" }, { status: 403 });
  }

  const db = await getDb();
  const [unifiedOrders, legacyOrders, requests, signatures] = await Promise.all([
    db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        externalPrefix: orders.externalPrefix,
        projectName: orders.projectName,
        status: orders.status,
        grandTotal: orders.grandTotal,
        paymentStatus: orders.paymentStatus,
        amountPaid: orders.amountPaid,
        balanceDue: orders.balanceDue,
        createdAt: orders.createdAt,
        customerEmail: customers.email,
        customerName: customers.displayName,
        customerCompany: customers.companyName,
        customerType: customers.customerType,
      })
      .from(orders)
      .leftJoin(customers, eq(orders.customerId, customers.id))
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .limit(500),
    db
      .select({
        id: customerOrders.id,
        orderNumber: customerOrders.orderNumber,
        invoiceNumber: customerOrders.invoiceNumber,
        customerEmail: customerOrders.customerEmail,
        projectName: customerOrders.projectName,
        wholesaleTotal: customerOrders.wholesaleTotal,
        paymentCurrency: customerOrders.paymentCurrency,
        paymentStatus: customerOrders.paymentStatus,
        amountPaid: customerOrders.amountPaid,
        confirmedAt: customerOrders.confirmedAt,
      })
      .from(customerOrders)
      .where(isNotNull(customerOrders.invoiceNumber))
      .orderBy(desc(customerOrders.confirmedAt), desc(customerOrders.id))
      .limit(200),
    db
      .select({
        id: invoiceSignatureRequests.id,
        invoiceNumber: invoiceSignatureRequests.invoiceNumber,
        status: invoiceSignatureRequests.status,
        signerEmail: invoiceSignatureRequests.signerEmail,
        expiresAt: invoiceSignatureRequests.expiresAt,
        viewedAt: invoiceSignatureRequests.viewedAt,
        signedAt: invoiceSignatureRequests.signedAt,
        declinedAt: invoiceSignatureRequests.declinedAt,
        revokedAt: invoiceSignatureRequests.revokedAt,
        createdAt: invoiceSignatureRequests.createdAt,
      })
      .from(invoiceSignatureRequests)
      .orderBy(desc(invoiceSignatureRequests.createdAt)),
    db
      .select({
        requestId: invoiceSignatures.requestId,
        signerName: invoiceSignatures.signerName,
        verificationCode: invoiceSignatures.verificationCode,
        signedAtUtc: invoiceSignatures.signedAtUtc,
      })
      .from(invoiceSignatures),
  ]);

  const latestReqByInvoice = new Map<string, (typeof requests)[number]>();
  for (const req of requests) {
    if (!latestReqByInvoice.has(req.invoiceNumber)) latestReqByInvoice.set(req.invoiceNumber, req);
  }
  const sigByRequestId = new Map<number, (typeof signatures)[number]>();
  for (const sig of signatures) {
    sigByRequestId.set(sig.requestId, sig);
  }

  const now = Date.now();
  const formatSig = (invoiceNumber: string) => {
    const req = latestReqByInvoice.get(invoiceNumber);
    if (!req) return { signatureRequest: null, signature: null };
    const status =
      ["pending", "viewed"].includes(req.status) && new Date(req.expiresAt).getTime() <= now ? "expired" : req.status;
    return {
      signatureRequest: { ...req, status },
      signature: sigByRequestId.get(req.id) || null,
    };
  };

  const seenInvoiceNumbers = new Set<string>();
  const combined: Array<Record<string, unknown>> = [];

  for (const o of unifiedOrders) {
    seenInvoiceNumbers.add(o.orderNumber);
    const orderType =
      o.externalPrefix?.toUpperCase() === "WH" || o.customerType === "wholesale" ? "wholesale" : "retail";
    const { signatureRequest, signature } = formatSig(o.orderNumber);
    combined.push({
      id: o.id,
      source: "unified",
      orderNumber: o.orderNumber,
      invoiceNumber: o.orderNumber,
      externalPrefix: o.externalPrefix || (orderType === "wholesale" ? "WH" : "SO"),
      orderType,
      customerName: o.customerCompany || o.customerName || "",
      customerEmail: o.customerEmail || "",
      projectName: o.projectName || "",
      orderStatus: o.status,
      wholesaleTotal: Number(o.grandTotal || 0),
      paymentCurrency: "usd",
      paymentStatus: o.paymentStatus || "unpaid",
      amountPaid: Number(o.amountPaid || 0),
      balanceDue: Number(o.balanceDue || 0),
      confirmedAt: o.createdAt,
      signatureRequest,
      signature,
    });
  }

  for (const lo of legacyOrders) {
    const invNo = lo.invoiceNumber || "";
    if (!invNo || seenInvoiceNumbers.has(invNo)) continue;
    const { signatureRequest, signature } = formatSig(invNo);
    combined.push({
      id: 1_000_000 + lo.id,
      source: "legacy",
      orderNumber: lo.orderNumber,
      invoiceNumber: invNo,
      externalPrefix: "WH",
      orderType: "wholesale",
      customerName: lo.customerEmail,
      customerEmail: lo.customerEmail,
      projectName: lo.projectName,
      orderStatus: "confirmed",
      wholesaleTotal: Number(lo.wholesaleTotal || 0),
      paymentCurrency: lo.paymentCurrency || "usd",
      paymentStatus: lo.paymentStatus || "unpaid",
      amountPaid: Number(lo.amountPaid || 0),
      balanceDue: Math.max(0, Number(lo.wholesaleTotal || 0) - Number(lo.amountPaid || 0)),
      confirmedAt: lo.confirmedAt,
      signatureRequest,
      signature,
    });
  }

  return NextResponse.json({ invoices: combined });
}
