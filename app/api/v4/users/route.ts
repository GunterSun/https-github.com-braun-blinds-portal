import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { appUsers } from "@/db/schema";
import { getCurrentAppUser, hashPassword, normalizeRole, writeAuditLog } from "@/lib/v4-auth";

const clean = (v: unknown, max = 160) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function GET() {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (user.role !== "owner") return NextResponse.json({ error: "仅 Owner 可管理团队账号 / Owner only" }, { status: 403 });

  const db = await getDb();
  const rows = await db
    .select({
      id: appUsers.id,
      email: appUsers.email,
      username: appUsers.username,
      displayName: appUsers.displayName,
      phone: appUsers.phone,
      role: appUsers.role,
      status: appUsers.status,
      customerId: appUsers.customerId,
      lastLoginAt: appUsers.lastLoginAt,
      createdAt: appUsers.createdAt,
    })
    .from(appUsers)
    .orderBy(desc(appUsers.id))
    .limit(200);

  return NextResponse.json({ users: rows });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (user.role !== "owner") return NextResponse.json({ error: "仅 Owner 可新增团队成员" }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
  }

  const email = clean(body.email, 160).toLowerCase();
  const username = clean(body.username, 60).toLowerCase();
  const displayName = clean(body.displayName, 120);
  const phone = clean(body.phone, 40);
  const password = String(body.password || "");
  const role = normalizeRole(clean(body.role, 30));

  if (!email || !username || !displayName || !role) {
    return NextResponse.json({ error: "姓名、邮箱、用户名和角色均为必填项" }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "密码长度至少 8 位" }, { status: 400 });
  }

  const db = await getDb();
  try {
    const pw = await hashPassword(password);
    const created = await db
      .insert(appUsers)
      .values({
        email,
        username,
        displayName,
        phone,
        role,
        passwordHash: pw.hash,
        passwordSalt: pw.salt,
        status: "active",
        preferredLocale: body.preferredLocale === "en" ? "en" : "zh-CN",
      })
      .returning({
        id: appUsers.id,
        email: appUsers.email,
        username: appUsers.username,
        displayName: appUsers.displayName,
        phone: appUsers.phone,
        role: appUsers.role,
        status: appUsers.status,
      });

    await writeAuditLog({
      userId: user.id,
      action: "team_user_created",
      entityType: "app_user",
      entityId: String(created[0].id),
      details: { email, username, role },
    });

    return NextResponse.json({ user: created[0] }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "创建失败：邮箱或用户名已存在" }, { status: 409 });
  }
}

export async function PATCH(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (user.role !== "owner") return NextResponse.json({ error: "仅 Owner 可修改账号状态" }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
  }

  const targetId = Number(body.userId);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return NextResponse.json({ error: "账号 ID 无效" }, { status: 400 });
  }
  if (targetId === user.id && body.status === "disabled") {
    return NextResponse.json({ error: "不能停用当前登录的老板账号" }, { status: 409 });
  }

  const patch: Partial<typeof appUsers.$inferInsert> = { updatedAt: new Date().toISOString() };
  if (body.status === "active" || body.status === "disabled") {
    patch.status = body.status;
  }
  if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
    if (body.newPassword.length < 8) {
      return NextResponse.json({ error: "新密码至少 8 位" }, { status: 400 });
    }
    const pw = await hashPassword(body.newPassword);
    patch.passwordHash = pw.hash;
    patch.passwordSalt = pw.salt;
  }

  const db = await getDb();
  const updated = await db
    .update(appUsers)
    .set(patch)
    .where(eq(appUsers.id, targetId))
    .returning({ id: appUsers.id, username: appUsers.username, status: appUsers.status });

  if (!updated[0]) return NextResponse.json({ error: "未找到该账号" }, { status: 404 });

  await writeAuditLog({
    userId: user.id,
    action: "team_user_updated",
    entityType: "app_user",
    entityId: String(targetId),
    details: { status: patch.status, passwordReset: Boolean(body.newPassword) },
  });

  return NextResponse.json({ ok: true, user: updated[0] });
}

