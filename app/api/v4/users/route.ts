import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { appUsers } from "@/db/schema";
import {
  GRANTABLE_PERMISSIONS,
  parseCustomPermissions,
  resolveUserPermissions,
  type Permission,
} from "@/lib/permissions";
import {
  getCurrentAppUser,
  hashPassword,
  normalizeRole,
  revokeAllUserSessions,
  writeAuditLog,
} from "@/lib/v4-auth";

const clean = (v: unknown, max = 160) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const ALLOWED_GRANTABLE = new Set<string>(GRANTABLE_PERMISSIONS.map((p) => p.key));
const ALLOWED_STATUSES = new Set(["active", "disabled", "pending"]);

function sanitizePermissionsInput(value: unknown): Permission[] | null {
  if (!Array.isArray(value)) return null;
  const unique = new Set<Permission>();
  for (const item of value) {
    if (typeof item === "string" && ALLOWED_GRANTABLE.has(item)) {
      unique.add(item as Permission);
    }
  }
  return Array.from(unique);
}

export async function GET() {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  if (user.role !== "owner") return NextResponse.json({ error: "仅 Owner 可管理团队账号与权限 / Owner only" }, { status: 403 });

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
      customPermissionsJson: appUsers.customPermissionsJson,
      customerId: appUsers.customerId,
      lastLoginAt: appUsers.lastLoginAt,
      createdAt: appUsers.createdAt,
    })
    .from(appUsers)
    .orderBy(desc(appUsers.id))
    .limit(200);

  const users = rows.map((row) => {
    const role = normalizeRole(row.role) || "customer";
    return {
      id: row.id,
      email: row.email,
      username: row.username,
      displayName: row.displayName,
      phone: row.phone,
      role,
      status: row.status,
      customerId: row.customerId,
      lastLoginAt: row.lastLoginAt,
      createdAt: row.createdAt,
      permissions: resolveUserPermissions(role, row.customPermissionsJson),
      hasCustomPermissions: parseCustomPermissions(row.customPermissionsJson) !== null,
    };
  });

  return NextResponse.json({ users, grantablePermissions: GRANTABLE_PERMISSIONS });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (user.role !== "owner") return NextResponse.json({ error: "仅老板账号可开通新账号并分配权限" }, { status: 403 });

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
  const rawStatus = clean(body.status, 20) || "active";
  const status = ALLOWED_STATUSES.has(rawStatus) ? rawStatus : "active";

  if (!email || !username || !displayName || !role) {
    return NextResponse.json({ error: "姓名、邮箱、用户名和角色均为必填项" }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: "密码长度至少 6 位" }, { status: 400 });
  }

  const customPerms = role === "owner" ? null : sanitizePermissionsInput(body.permissions);
  const customPermissionsJson = customPerms !== null ? JSON.stringify(customPerms) : "";
  const rawCustomerId = Number(body.customerId);
  const customerId = role === "customer" && Number.isInteger(rawCustomerId) && rawCustomerId > 0 ? rawCustomerId : null;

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
        customerId,
        passwordHash: pw.hash,
        passwordSalt: pw.salt,
        status,
        customPermissionsJson,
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
        customerId: appUsers.customerId,
        customPermissionsJson: appUsers.customPermissionsJson,
      });

    await writeAuditLog({
      userId: user.id,
      action: "team_user_created",
      entityType: "app_user",
      entityId: String(created[0].id),
      details: { email, username, role, status, permissions: customPerms },
    });

    return NextResponse.json(
      {
        user: {
          ...created[0],
          permissions: resolveUserPermissions(role, created[0].customPermissionsJson),
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "创建失败：邮箱或用户名已存在" }, { status: 409 });
  }
}

export async function PATCH(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (user.role !== "owner") return NextResponse.json({ error: "仅老板账号可修改账号权限" }, { status: 403 });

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
  if (targetId === user.id && (body.status === "disabled" || body.status === "pending")) {
    return NextResponse.json({ error: "不能停用当前登录的老板账号" }, { status: 409 });
  }

  const patch: Partial<typeof appUsers.$inferInsert> = { updatedAt: new Date().toISOString() };
  let shouldRevokeSessions = false;

  if (typeof body.status === "string" && ALLOWED_STATUSES.has(body.status)) {
    patch.status = body.status;
    if (body.status !== "active") shouldRevokeSessions = true;
  }
  if (typeof body.displayName === "string" && body.displayName.trim()) {
    patch.displayName = clean(body.displayName, 120);
  }
  if (typeof body.phone === "string") {
    patch.phone = clean(body.phone, 40);
  }
  if (typeof body.role === "string" && targetId !== user.id) {
    const nextRole = normalizeRole(body.role);
    if (nextRole) patch.role = nextRole;
  }
  if (body.customerId !== undefined && targetId !== user.id) {
    const cid = Number(body.customerId);
    patch.customerId = Number.isInteger(cid) && cid > 0 ? cid : null;
  }
  if (body.permissions !== undefined && targetId !== user.id) {
    const sanitized = sanitizePermissionsInput(body.permissions);
    if (sanitized !== null) {
      patch.customPermissionsJson = JSON.stringify(sanitized);
    }
  }
  if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
    if (body.newPassword.length < 6) {
      return NextResponse.json({ error: "新密码至少 6 位" }, { status: 400 });
    }
    const pw = await hashPassword(body.newPassword);
    patch.passwordHash = pw.hash;
    patch.passwordSalt = pw.salt;
    shouldRevokeSessions = true;
  }

  const db = await getDb();
  const updated = await db
    .update(appUsers)
    .set(patch)
    .where(eq(appUsers.id, targetId))
    .returning({
      id: appUsers.id,
      username: appUsers.username,
      role: appUsers.role,
      status: appUsers.status,
      customPermissionsJson: appUsers.customPermissionsJson,
    });

  if (!updated[0]) return NextResponse.json({ error: "未找到该账号" }, { status: 404 });

  if (shouldRevokeSessions) {
    await revokeAllUserSessions(targetId);
  }

  await writeAuditLog({
    userId: user.id,
    action: "team_user_updated",
    entityType: "app_user",
    entityId: String(targetId),
    details: {
      status: patch.status,
      role: patch.role,
      permissionsUpdated: patch.customPermissionsJson !== undefined,
      passwordReset: Boolean(body.newPassword),
      sessionsRevoked: shouldRevokeSessions,
    },
  });

  const resolvedRole = normalizeRole(updated[0].role) || "customer";
  return NextResponse.json({
    ok: true,
    user: {
      ...updated[0],
      permissions: resolveUserPermissions(resolvedRole, updated[0].customPermissionsJson),
    },
  });
}

export async function DELETE(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (user.role !== "owner") return NextResponse.json({ error: "仅老板账号可删除成员账号" }, { status: 403 });

  const targetId = Number(new URL(request.url).searchParams.get("userId"));
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return NextResponse.json({ error: "账号 ID 无效" }, { status: 400 });
  }
  if (targetId === user.id) {
    return NextResponse.json({ error: "不能删除当前登录的老板账号" }, { status: 409 });
  }

  const db = await getDb();
  const target = (await db.select().from(appUsers).where(eq(appUsers.id, targetId)).limit(1))[0];
  if (!target) return NextResponse.json({ error: "未找到该账号" }, { status: 404 });
  if (target.role === "owner") {
    return NextResponse.json({ error: "不能直接删除老板角色账号，请先降级角色或停用" }, { status: 409 });
  }

  await revokeAllUserSessions(targetId);
  await db.delete(appUsers).where(eq(appUsers.id, targetId));
  await writeAuditLog({
    userId: user.id,
    action: "team_user_deleted",
    entityType: "app_user",
    entityId: String(targetId),
    details: { email: target.email, username: target.username, role: target.role },
  });
  return NextResponse.json({ ok: true });
}
