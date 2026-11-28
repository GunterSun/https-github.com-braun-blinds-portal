import { asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { factories } from "@/db/order-logistics-schema";
import { userHasPermission } from "@/lib/permissions";
import { getCurrentAppUser, writeAuditLog } from "@/lib/v4-auth";

const CURRENCIES = new Set(["USD", "CNY"]);
const STATUSES = new Set(["active", "inactive"]);

function clean(value: unknown, max = 300) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

export async function GET(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (user.role === "customer" || !userHasPermission(user, "factory.update")) {
    return NextResponse.json({ error: "老板未授予「合作工厂」权限 / Permission denied" }, { status: 403 });
  }

  const db = await getDb();
  const statusFilter = clean(new URL(request.url).searchParams.get("status"), 20);
  const rows =
    statusFilter && STATUSES.has(statusFilter)
      ? await db
          .select()
          .from(factories)
          .where(eq(factories.status, statusFilter))
          .orderBy(asc(factories.name), desc(factories.id))
      : await db.select().from(factories).orderBy(asc(factories.status), asc(factories.name), desc(factories.id));

  const visible = user.role === "owner" ? rows : rows.map((row) => ({ ...row, bankInfo: "" }));
  return NextResponse.json({ factories: visible });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (!userHasPermission(user, "factory.update")) {
    return NextResponse.json({ error: "老板未授予「合作工厂」权限 / Permission denied" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效 / Invalid request" }, { status: 400 });
  }

  const name = clean(body.name, 160);
  if (!name) {
    return NextResponse.json({ error: "请填写工厂名称 / Factory name is required" }, { status: 400 });
  }

  const rawCurrency = clean(body.defaultCurrency, 10).toUpperCase() || "CNY";
  const defaultCurrency = CURRENCIES.has(rawCurrency) ? rawCurrency : "CNY";
  const rawCode = clean(body.factoryCode, 40).toUpperCase();
  const factoryCode = rawCode || `FAC-${Date.now().toString().slice(-4)}`;

  const db = await getDb();
  const created = (
    await db
      .insert(factories)
      .values({
        factoryCode,
        name,
        englishName: clean(body.englishName, 160),
        specialties: clean(body.specialties, 300),
        contactName: clean(body.contactName, 120),
        phone: clean(body.phone, 60),
        wechat: clean(body.wechat, 80),
        email: clean(body.email, 160),
        city: clean(body.city, 100),
        address: clean(body.address, 400),
        defaultLeadTime: clean(body.defaultLeadTime, 120),
        defaultCurrency,
        defaultCarrier: clean(body.defaultCarrier, 120) || "DHL Express",
        bankInfo: user.role === "owner" ? clean(body.bankInfo, 500) : "",
        notes: clean(body.notes, 1000),
        status: "active",
        createdBy: user.id,
      })
      .returning()
  )[0];

  await writeAuditLog({
    userId: user.id,
    action: "factory_profile_created",
    entityType: "factory",
    entityId: String(created.id),
    details: { name: created.name, factoryCode: created.factoryCode, city: created.city },
  });

  return NextResponse.json({ factory: created }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (!userHasPermission(user, "factory.update")) {
    return NextResponse.json({ error: "老板未授予「合作工厂」权限 / Permission denied" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "工厂 ID 无效" }, { status: 400 });
  }

  const db = await getDb();
  const existing = (await db.select().from(factories).where(eq(factories.id, id)).limit(1))[0];
  if (!existing) return NextResponse.json({ error: "未找到该工厂档案" }, { status: 404 });

  const patch: Partial<typeof factories.$inferInsert> = { updatedAt: new Date().toISOString() };
  if (body.name !== undefined) {
    const n = clean(body.name, 160);
    if (!n) return NextResponse.json({ error: "工厂名称不能为空" }, { status: 400 });
    patch.name = n;
  }
  if (body.factoryCode !== undefined) patch.factoryCode = clean(body.factoryCode, 40).toUpperCase();
  if (body.englishName !== undefined) patch.englishName = clean(body.englishName, 160);
  if (body.specialties !== undefined) patch.specialties = clean(body.specialties, 300);
  if (body.contactName !== undefined) patch.contactName = clean(body.contactName, 120);
  if (body.phone !== undefined) patch.phone = clean(body.phone, 60);
  if (body.wechat !== undefined) patch.wechat = clean(body.wechat, 80);
  if (body.email !== undefined) patch.email = clean(body.email, 160);
  if (body.city !== undefined) patch.city = clean(body.city, 100);
  if (body.address !== undefined) patch.address = clean(body.address, 400);
  if (body.defaultLeadTime !== undefined) patch.defaultLeadTime = clean(body.defaultLeadTime, 120);
  if (body.defaultCarrier !== undefined) patch.defaultCarrier = clean(body.defaultCarrier, 120);
  if (body.notes !== undefined) patch.notes = clean(body.notes, 1000);
  if (body.defaultCurrency !== undefined) {
    const c = clean(body.defaultCurrency, 10).toUpperCase();
    if (CURRENCIES.has(c)) patch.defaultCurrency = c;
  }
  if (body.status !== undefined) {
    const s = clean(body.status, 20);
    if (STATUSES.has(s)) patch.status = s;
  }
  if (user.role === "owner" && body.bankInfo !== undefined) {
    patch.bankInfo = clean(body.bankInfo, 500);
  }

  const updated = (await db.update(factories).set(patch).where(eq(factories.id, id)).returning())[0];
  await writeAuditLog({
    userId: user.id,
    action: "factory_profile_updated",
    entityType: "factory",
    entityId: String(id),
    details: { name: updated.name, status: updated.status },
  });
  return NextResponse.json({ factory: updated });
}

export async function DELETE(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "仅老板账号可删除工厂档案 / Owner role required" }, { status: 403 });
  }

  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "工厂 ID 无效" }, { status: 400 });
  }

  const db = await getDb();
  const existing = (await db.select().from(factories).where(eq(factories.id, id)).limit(1))[0];
  if (!existing) return NextResponse.json({ error: "未找到该工厂档案" }, { status: 404 });

  await db.delete(factories).where(eq(factories.id, id));
  await writeAuditLog({
    userId: user.id,
    action: "factory_profile_deleted",
    entityType: "factory",
    entityId: String(id),
    details: { name: existing.name },
  });
  return NextResponse.json({ ok: true });
}

