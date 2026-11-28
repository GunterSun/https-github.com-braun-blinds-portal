import { and, asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { logisticsCompanies } from "@/db/order-logistics-schema";
import { userHasPermission } from "@/lib/permissions";
import { getCurrentAppUser, writeAuditLog } from "@/lib/v4-auth";

const REGIONS = new Set(["china", "us", "cross_border"]);
const CURRENCIES = new Set(["USD", "CNY"]);
const STATUSES = new Set(["active", "inactive"]);

function clean(value: unknown, max = 300) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

export async function GET(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (user.role === "customer" || !userHasPermission(user, "shipping.manage")) {
    return NextResponse.json({ error: "老板未授予「物流公司」权限 / Permission denied" }, { status: 403 });
  }

  const url = new URL(request.url);
  const statusFilter = clean(url.searchParams.get("status"), 20);
  const regionFilter = clean(url.searchParams.get("region"), 20);

  const conditions = [];
  if (statusFilter && STATUSES.has(statusFilter)) conditions.push(eq(logisticsCompanies.status, statusFilter));
  if (regionFilter && REGIONS.has(regionFilter)) conditions.push(eq(logisticsCompanies.region, regionFilter));

  const db = await getDb();
  const rows =
    conditions.length > 0
      ? await db
          .select()
          .from(logisticsCompanies)
          .where(conditions.length === 1 ? conditions[0] : and(...conditions))
          .orderBy(asc(logisticsCompanies.region), asc(logisticsCompanies.name), desc(logisticsCompanies.id))
      : await db
          .select()
          .from(logisticsCompanies)
          .orderBy(asc(logisticsCompanies.status), asc(logisticsCompanies.region), asc(logisticsCompanies.name), desc(logisticsCompanies.id));

  const visible = user.role === "owner" ? rows : rows.map((row) => ({ ...row, billingInfo: "" }));
  return NextResponse.json({ companies: visible });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (!userHasPermission(user, "shipping.manage")) {
    return NextResponse.json({ error: "老板未授予「物流公司」权限 / Permission denied" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效 / Invalid request" }, { status: 400 });
  }

  const name = clean(body.name, 160);
  if (!name) {
    return NextResponse.json({ error: "请填写物流公司名称 / Logistics company name is required" }, { status: 400 });
  }

  const rawRegion = clean(body.region, 20).toLowerCase() || "china";
  const region = REGIONS.has(rawRegion) ? rawRegion : "china";
  const defaultCurrencyFallback = region === "china" ? "CNY" : "USD";
  const rawCurrency = clean(body.defaultCurrency, 10).toUpperCase() || defaultCurrencyFallback;
  const defaultCurrency = CURRENCIES.has(rawCurrency) ? rawCurrency : defaultCurrencyFallback;
  const prefix = region === "china" ? "CN" : region === "us" ? "US" : "CB";
  const rawCode = clean(body.companyCode, 40).toUpperCase();
  const companyCode = rawCode || `${prefix}-${Date.now().toString().slice(-4)}`;

  const db = await getDb();
  const created = (
    await db
      .insert(logisticsCompanies)
      .values({
        companyCode,
        name,
        englishName: clean(body.englishName, 160),
        region,
        serviceModes: clean(body.serviceModes, 300),
        contactName: clean(body.contactName, 120),
        phone: clean(body.phone, 60),
        wechat: clean(body.wechat, 80),
        email: clean(body.email, 160),
        accountNumber: clean(body.accountNumber, 120),
        trackingUrlTemplate: clean(body.trackingUrlTemplate, 400),
        defaultCurrency,
        defaultTransitDays: clean(body.defaultTransitDays, 100),
        warehouseAddress: clean(body.warehouseAddress, 400),
        billingInfo: user.role === "owner" ? clean(body.billingInfo, 500) : "",
        notes: clean(body.notes, 1000),
        status: "active",
        createdBy: user.id,
      })
      .returning()
  )[0];

  await writeAuditLog({
    userId: user.id,
    action: "logistics_company_created",
    entityType: "logistics_company",
    entityId: String(created.id),
    details: { name: created.name, region: created.region, companyCode: created.companyCode },
  });

  return NextResponse.json({ company: created }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (!userHasPermission(user, "shipping.manage")) {
    return NextResponse.json({ error: "老板未授予「物流公司」权限 / Permission denied" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "物流公司 ID 无效" }, { status: 400 });
  }

  const db = await getDb();
  const existing = (await db.select().from(logisticsCompanies).where(eq(logisticsCompanies.id, id)).limit(1))[0];
  if (!existing) return NextResponse.json({ error: "未找到该物流公司" }, { status: 404 });

  const patch: Partial<typeof logisticsCompanies.$inferInsert> = { updatedAt: new Date().toISOString() };
  if (body.name !== undefined) {
    const n = clean(body.name, 160);
    if (!n) return NextResponse.json({ error: "物流公司名称不能为空" }, { status: 400 });
    patch.name = n;
  }
  if (body.companyCode !== undefined) patch.companyCode = clean(body.companyCode, 40).toUpperCase();
  if (body.englishName !== undefined) patch.englishName = clean(body.englishName, 160);
  if (body.region !== undefined) {
    const r = clean(body.region, 20).toLowerCase();
    if (REGIONS.has(r)) patch.region = r;
  }
  if (body.serviceModes !== undefined) patch.serviceModes = clean(body.serviceModes, 300);
  if (body.contactName !== undefined) patch.contactName = clean(body.contactName, 120);
  if (body.phone !== undefined) patch.phone = clean(body.phone, 60);
  if (body.wechat !== undefined) patch.wechat = clean(body.wechat, 80);
  if (body.email !== undefined) patch.email = clean(body.email, 160);
  if (body.accountNumber !== undefined) patch.accountNumber = clean(body.accountNumber, 120);
  if (body.trackingUrlTemplate !== undefined) patch.trackingUrlTemplate = clean(body.trackingUrlTemplate, 400);
  if (body.defaultTransitDays !== undefined) patch.defaultTransitDays = clean(body.defaultTransitDays, 100);
  if (body.warehouseAddress !== undefined) patch.warehouseAddress = clean(body.warehouseAddress, 400);
  if (body.notes !== undefined) patch.notes = clean(body.notes, 1000);
  if (body.defaultCurrency !== undefined) {
    const c = clean(body.defaultCurrency, 10).toUpperCase();
    if (CURRENCIES.has(c)) patch.defaultCurrency = c;
  }
  if (body.status !== undefined) {
    const s = clean(body.status, 20);
    if (STATUSES.has(s)) patch.status = s;
  }
  if (user.role === "owner" && body.billingInfo !== undefined) {
    patch.billingInfo = clean(body.billingInfo, 500);
  }

  const updated = (await db.update(logisticsCompanies).set(patch).where(eq(logisticsCompanies.id, id)).returning())[0];
  await writeAuditLog({
    userId: user.id,
    action: "logistics_company_updated",
    entityType: "logistics_company",
    entityId: String(id),
    details: { name: updated.name, region: updated.region, status: updated.status },
  });
  return NextResponse.json({ company: updated });
}

export async function DELETE(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "仅老板账号可删除物流公司 / Owner role required" }, { status: 403 });
  }

  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "物流公司 ID 无效" }, { status: 400 });
  }

  const db = await getDb();
  const existing = (await db.select().from(logisticsCompanies).where(eq(logisticsCompanies.id, id)).limit(1))[0];
  if (!existing) return NextResponse.json({ error: "未找到该物流公司" }, { status: 404 });

  await db.delete(logisticsCompanies).where(eq(logisticsCompanies.id, id));
  await writeAuditLog({
    userId: user.id,
    action: "logistics_company_deleted",
    entityType: "logistics_company",
    entityId: String(id),
    details: { name: existing.name, region: existing.region },
  });
  return NextResponse.json({ ok: true });
}

