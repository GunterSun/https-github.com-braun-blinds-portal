import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { orderItems, orders } from "../../../../db/order-schema";
import { customerOrders, customers, invoiceSignatureRequests, invoiceSignatures } from "../../../../db/schema";

export async function GET(
  _request: Request,
  context: { params: Promise<{ invoiceNumber: string }> },
) {
  const { invoiceNumber: rawInvoiceNumber } = await context.params;
  const invoiceNumber = decodeURIComponent(rawInvoiceNumber || "").trim();
  if (!/^\d{5}$/.test(invoiceNumber)) {
    return Response.json({ error: "Invoice 编号无效 / Invalid invoice number" }, { status: 400 });
  }

  const db = await getDb();

  // Check signature status for this invoiceNumber
  const reqRows = await db
    .select({
      id: invoiceSignatureRequests.id,
      status: invoiceSignatureRequests.status,
      signedAt: invoiceSignatureRequests.signedAt,
    })
    .from(invoiceSignatureRequests)
    .where(eq(invoiceSignatureRequests.invoiceNumber, invoiceNumber))
    .orderBy(desc(invoiceSignatureRequests.createdAt))
    .limit(5);

  const signedReq = reqRows.find((r) => r.status === "signed");
  let sigInfo: { signerName: string; verificationCode: string; signedAtUtc: string } | null = null;
  if (signedReq) {
    const sigs = await db
      .select({
        signerName: invoiceSignatures.signerName,
        verificationCode: invoiceSignatures.verificationCode,
        signedAtUtc: invoiceSignatures.signedAtUtc,
      })
      .from(invoiceSignatures)
      .where(eq(invoiceSignatures.requestId, signedReq.id))
      .limit(1);
    sigInfo = sigs[0] || null;
  }

  // 1. Unified real orders table (Retail SO & Wholesale WH)
  const unifiedRows = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      externalPrefix: orders.externalPrefix,
      projectName: orders.projectName,
      projectAddress: orders.projectAddress,
      grandTotal: orders.grandTotal,
      amountPaid: orders.amountPaid,
      balanceDue: orders.balanceDue,
      paymentStatus: orders.paymentStatus,
      currency: orders.currency,
      customerName: customers.displayName,
      customerCompany: customers.companyName,
      customerEmail: customers.email,
      customerType: customers.customerType,
    })
    .from(orders)
    .leftJoin(customers, eq(orders.customerId, customers.id))
    .where(eq(orders.orderNumber, invoiceNumber))
    .limit(1);

  if (unifiedRows[0]) {
    const o = unifiedRows[0];
    const items = await db
      .select({ quantity: orderItems.quantity })
      .from(orderItems)
      .where(eq(orderItems.orderId, o.id));
    const itemCount = items.reduce((s, it) => s + Math.max(1, Number(it.quantity || 1)), 0);
    const total = Number(o.grandTotal || 0);
    const paid = Number(o.amountPaid || 0);
    const balanceDue = Math.round(Math.max(0, total - paid) * 100) / 100;
    const orderType = o.externalPrefix?.toUpperCase() === "WH" || o.customerType === "wholesale" ? "wholesale" : "retail";
    return Response.json({
      invoice: {
        orderNumber: o.orderNumber,
        invoiceNumber: o.orderNumber,
        externalPrefix: o.externalPrefix || (orderType === "wholesale" ? "WH" : "SO"),
        orderType,
        projectName: o.projectName || "",
        projectAddress: o.projectAddress || "",
        wholesaleTotal: total,
        depositRequired: Math.round(total * 50) / 100,
        paymentStatus: o.paymentStatus || (balanceDue <= 0.01 && total > 0 ? "paid" : paid > 0 ? "partial" : "unpaid"),
        amountPaid: paid,
        paymentCurrency: (o.currency || "usd").toLowerCase(),
        balanceDue,
        itemCount,
        customerEmail: o.customerEmail || "",
        customerName: o.customerCompany || o.customerName || "",
        signature: sigInfo,
      },
    });
  }

  // 2. Fallback to legacy customerOrders
  const [legacy] = await db
    .select({
      id: customerOrders.id,
      orderNumber: customerOrders.orderNumber,
      invoiceNumber: customerOrders.invoiceNumber,
      projectName: customerOrders.projectName,
      wholesaleTotal: customerOrders.wholesaleTotal,
      paymentStatus: customerOrders.paymentStatus,
      amountPaid: customerOrders.amountPaid,
      paymentCurrency: customerOrders.paymentCurrency,
      customerEmail: customerOrders.customerEmail,
      paidAt: customerOrders.paidAt,
    })
    .from(customerOrders)
    .where(eq(customerOrders.invoiceNumber, invoiceNumber))
    .limit(1);

  if (!legacy) return Response.json({ error: "Invoice 不存在 / Invoice not found" }, { status: 404 });

  const total = Number(legacy.wholesaleTotal || 0);
  const paid = Number(legacy.amountPaid || 0);
  const balanceDue = Math.round(Math.max(0, total - paid) * 100) / 100;
  return Response.json({
    invoice: {
      ...legacy,
      externalPrefix: "WH",
      orderType: "wholesale",
      depositRequired: Math.round(total * 50) / 100,
      balanceDue,
      customerName: legacy.customerEmail,
      signature: sigInfo,
    },
  });
}
