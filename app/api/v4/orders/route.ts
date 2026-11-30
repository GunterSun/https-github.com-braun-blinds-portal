import { NextRequest, NextResponse } from "next/server";
import { and, count, desc, eq, inArray, like, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { appUsers, customers, invoiceSignatureRequests, invoiceSignatures } from "@/db/schema";
import { orderItems, orders, orderSequences, unifiedOrderAssignments } from "@/db/order-schema";
import { orderFactoryDispatches, orderShipments } from "@/db/order-logistics-schema";
import { getCurrentAppUser, writeAuditLog } from "@/lib/v4-auth";
import { userHasPermission } from "@/lib/permissions";
import { dispatchBotNotification } from "@/lib/bot-engine";

const PAGE_SIZE_DEFAULT = 25;
const PAGE_SIZE_MAX = 100;

export async function GET(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });

  const page = positiveInteger(request.nextUrl.searchParams.get("page"), 1);
  const pageSize = Math.min(positiveInteger(request.nextUrl.searchParams.get("pageSize"), PAGE_SIZE_DEFAULT), PAGE_SIZE_MAX);
  const q = cleanText(request.nextUrl.searchParams.get("q"), 120);
  const status = cleanText(request.nextUrl.searchParams.get("status"), 40);
  const paymentStatus = cleanText(request.nextUrl.searchParams.get("paymentStatus"), 40);
  const conditions: SQL[] = [];

  if (user.role === "customer") {
    if (!user.customerId) return NextResponse.json({ orders: [], page, pageSize, total: 0 });
    conditions.push(eq(orders.customerId, user.customerId));
  } else if (!userHasPermission(user, "orders.view.all")) {
    conditions.push(
      or(
        eq(orders.salesUserId, user.id),
        sql`exists (
          select 1 from unified_order_assignments assignment
          where assignment.order_id = ${orders.id} and assignment.user_id = ${user.id}
        )`,
        user.role === "installer"
          ? sql`exists (
              select 1 from installation_jobs ij
              inner join installation_assignments ia on ia.installation_job_id = ij.id
              where ij.order_id = ${orders.id} and ia.installer_user_id = ${user.id}
            )`
          : undefined,
      )!,
    );
  }
  if (status) conditions.push(eq(orders.status, status));
  if (paymentStatus) conditions.push(eq(orders.paymentStatus, paymentStatus));
  if (q) {
    const aliasNumber = q.toUpperCase().match(/^CWF\s*(\d{5})$/)?.[1];
    const pattern = `%${q}%`;
    conditions.push(or(
      aliasNumber ? eq(orders.orderNumber, aliasNumber) : undefined,
      like(orders.orderNumber, pattern),
      like(orders.projectName, pattern),
      like(orders.projectAddress, pattern),
      like(customers.companyName, pattern),
      like(customers.contactName, pattern),
      like(customers.email, pattern),
      like(customers.phone, pattern),
    )!);
  }

  const db = await getDb();
  const where = conditions.length ? and(...conditions) : undefined;
  const rows = await db.select({
    id: orders.id,
    orderNumber: orders.orderNumber,
    externalPrefix: orders.externalPrefix,
    customerId: orders.customerId,
    customerCompany: customers.companyName,
    customerName: customers.contactName,
    customerType: customers.customerType,
    projectName: orders.projectName,
    projectAddress: orders.projectAddress,
    status: orders.status,
    paymentStatus: orders.paymentStatus,
    currency: orders.currency,
    grandTotal: orders.grandTotal,
    amountPaid: orders.amountPaid,
    balanceDue: orders.balanceDue,
    createdAt: orders.createdAt,
    updatedAt: orders.updatedAt,
  }).from(orders).innerJoin(customers, eq(orders.customerId, customers.id))
    .where(where).orderBy(desc(orders.updatedAt), desc(orders.id))
    .limit(pageSize).offset((page - 1) * pageSize);
  const totals = await db.select({ total: count() }).from(orders)
    .innerJoin(customers, eq(orders.customerId, customers.id)).where(where);

  const orderIds = rows.map((r) => r.id);
  const orderNumbers = rows.map((r) => r.orderNumber);
  const itemCounts = new Map<number, number>();
  const factoryTotals = new Map<number, { total: number; done: number }>();
  const shipmentTotals = new Map<number, { total: number; arrived: number; boxes: number }>();
  const signatureSummary = new Map<string, { status: string; signerName?: string; verificationCode?: string }>();

  if (orderIds.length > 0) {
    const [allItems, allFactories, allShipments, allSigReqs] = await Promise.all([
      db.select({ orderId: orderItems.orderId, quantity: orderItems.quantity }).from(orderItems).where(inArray(orderItems.orderId, orderIds)),
      db.select({ orderId: orderFactoryDispatches.orderId, status: orderFactoryDispatches.status }).from(orderFactoryDispatches).where(inArray(orderFactoryDispatches.orderId, orderIds)),
      db.select({ orderId: orderShipments.orderId, status: orderShipments.status, boxCount: orderShipments.boxCount }).from(orderShipments).where(inArray(orderShipments.orderId, orderIds)),
      db
        .select({
          id: invoiceSignatureRequests.id,
          invoiceNumber: invoiceSignatureRequests.invoiceNumber,
          status: invoiceSignatureRequests.status,
          expiresAt: invoiceSignatureRequests.expiresAt,
        })
        .from(invoiceSignatureRequests)
        .where(inArray(invoiceSignatureRequests.invoiceNumber, orderNumbers))
        .orderBy(desc(invoiceSignatureRequests.createdAt)),
    ]);
    for (const it of allItems) {
      itemCounts.set(it.orderId, (itemCounts.get(it.orderId) || 0) + Math.max(1, Number(it.quantity || 1)));
    }
    for (const f of allFactories) {
      const cur = factoryTotals.get(f.orderId) || { total: 0, done: 0 };
      cur.total += 1;
      if (["completed", "shipped", "received"].includes(f.status)) cur.done += 1;
      factoryTotals.set(f.orderId, cur);
    }
    for (const s of allShipments) {
      const cur = shipmentTotals.get(s.orderId) || { total: 0, arrived: 0, boxes: 0 };
      cur.total += 1;
      cur.boxes += Math.max(1, Number(s.boxCount || 1));
      if (["arrived_warehouse", "delivered"].includes(s.status)) cur.arrived += 1;
      shipmentTotals.set(s.orderId, cur);
    }

    const signedReqIds: number[] = [];
    const latestReqByNo = new Map<string, (typeof allSigReqs)[number]>();
    for (const req of allSigReqs) {
      if (!latestReqByNo.has(req.invoiceNumber)) {
        latestReqByNo.set(req.invoiceNumber, req);
        if (req.status === "signed") signedReqIds.push(req.id);
      }
    }
    const sigByReqId = new Map<number, { signerName: string; verificationCode: string }>();
    if (signedReqIds.length > 0) {
      const sigRows = await db
        .select({
          requestId: invoiceSignatures.requestId,
          signerName: invoiceSignatures.signerName,
          verificationCode: invoiceSignatures.verificationCode,
        })
        .from(invoiceSignatures)
        .where(inArray(invoiceSignatures.requestId, signedReqIds));
      for (const sr of sigRows) {
        sigByReqId.set(sr.requestId, { signerName: sr.signerName, verificationCode: sr.verificationCode });
      }
    }
    const nowMs = Date.now();
    for (const [invNo, req] of latestReqByNo.entries()) {
      const effStatus =
        ["pending", "viewed"].includes(req.status) && new Date(req.expiresAt).getTime() <= nowMs ? "expired" : req.status;
      const sig = sigByReqId.get(req.id);
      signatureSummary.set(invNo, {
        status: effStatus,
        signerName: sig?.signerName,
        verificationCode: sig?.verificationCode,
      });
    }
  }

  const canSeePrices = userHasPermission(user, "pricing.view.wholesale") || userHasPermission(user, "finance.view");
  const enriched = rows.map((r) => {
    const f = factoryTotals.get(r.id) || { total: 0, done: 0 };
    const s = shipmentTotals.get(r.id) || { total: 0, arrived: 0, boxes: 0 };
    const sig = signatureSummary.get(r.orderNumber);
    const orderType = r.externalPrefix?.toUpperCase() === "WH" || r.customerType === "wholesale" ? "wholesale" : "retail";
    return {
      ...r,
      orderType,
      ...(canSeePrices ? {} : { grandTotal: undefined, amountPaid: undefined, balanceDue: undefined }),
      itemCount: itemCounts.get(r.id) || 0,
      factoryCount: f.total,
      completedFactories: f.done,
      shipmentCount: s.total,
      arrivedShipments: s.arrived,
      totalBoxes: s.boxes,
      signatureStatus: sig?.status || null,
      signerName: sig?.signerName || null,
      verificationCode: sig?.verificationCode || null,
    };
  });

  return NextResponse.json({
    orders: enriched,
    page,
    pageSize,
    total: Number(totals[0]?.total || 0),
    capabilities: { create: userHasPermission(user, "orders.create") },
  });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (!userHasPermission(user, "orders.create")) {
    return NextResponse.json({ error: "老板未授予「新建订单」权限 / Permission denied" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "请求格式无效 / Invalid request" }, { status: 400 }); }

  const customerId = Number(body.customerId);
  const projectName = cleanText(body.projectName, 200);
  const projectAddress = cleanText(body.projectAddress, 500);
  const externalPrefix = cleanText(body.externalPrefix, 12).toUpperCase();
  if (!Number.isInteger(customerId) || customerId <= 0) {
    return NextResponse.json({ error: "请选择有效客户 / Valid customer required" }, { status: 400 });
  }
  if (externalPrefix && !/^[A-Z0-9-]{1,12}$/.test(externalPrefix)) {
    return NextResponse.json({ error: "外部编号前缀无效 / Invalid external prefix" }, { status: 400 });
  }

  const db = await getDb();
  const customer = await db.select({ id: customers.id }).from(customers).where(eq(customers.id, customerId)).limit(1);
  if (!customer[0]) return NextResponse.json({ error: "客户不存在 / Customer not found" }, { status: 404 });

  let salesUserId: number | null = user.role === "sales" ? user.id : null;
  if (user.role === "owner" && body.salesUserId !== undefined && body.salesUserId !== null && body.salesUserId !== "") {
    const requestedSalesUserId = Number(body.salesUserId);
    if (!Number.isInteger(requestedSalesUserId) || requestedSalesUserId <= 0) {
      return NextResponse.json({ error: "销售人员编号无效" }, { status: 400 });
    }
    const salesUser = await db.select({ id: appUsers.id }).from(appUsers)
      .where(and(eq(appUsers.id, requestedSalesUserId), eq(appUsers.role, "sales"), eq(appUsers.status, "active"))).limit(1);
    if (!salesUser[0]) return NextResponse.json({ error: "未找到有效销售人员" }, { status: 404 });
    salesUserId = salesUser[0].id;
  }

  await db.insert(orderSequences).values({ id: 1, lastNumber: 0 }).onConflictDoNothing();
  const sequence = await db.update(orderSequences).set({
    lastNumber: sql`${orderSequences.lastNumber} + 1`,
    updatedAt: new Date().toISOString(),
  }).where(eq(orderSequences.id, 1)).returning({ lastNumber: orderSequences.lastNumber });
  if (!sequence[0] || sequence[0].lastNumber > 99_999) {
    return NextResponse.json({ error: "五位订单编号已用尽 / Order number limit reached" }, { status: 409 });
  }

  const orderNumber = String(sequence[0].lastNumber).padStart(5, "0");
  try {
    const created = await db.insert(orders).values({
      orderNumber,
      externalPrefix,
      customerId,
      projectName,
      projectAddress,
      salesUserId,
      currency: "USD",
    }).returning();
    if (salesUserId) {
      await db.insert(unifiedOrderAssignments).values({
        orderId: created[0].id,
        userId: salesUserId,
        accessLevel: "edit",
        assignedByUserId: user.id,
      }).onConflictDoNothing();
    }
    await writeAuditLog({
      userId: user.id,
      action: "order_created",
      entityType: "order",
      entityId: orderNumber,
      details: { customerId, projectName, externalPrefix, salesUserId },
    });
    await dispatchBotNotification("order_created", `新订单创建: ${orderNumber}`, [
      `项目: ${projectName || "—"} | 前缀: ${externalPrefix || "标准"}`,
      `创建人: ${user.displayName || user.email}`,
    ]);
    return NextResponse.json({ order: created[0] }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "订单创建失败，请重试 / Unable to create order" }, { status: 409 });
  }
}

function positiveInteger(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function cleanText(value: unknown, maxLength: number) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}
