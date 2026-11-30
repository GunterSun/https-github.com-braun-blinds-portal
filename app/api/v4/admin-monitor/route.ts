import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { botMessageLogs } from "@/db/bot-schema";
import { appSessions, appUsers, auditLogs } from "@/db/schema";
import { getCurrentAppUser, writeAuditLog } from "@/lib/v4-auth";

export async function GET(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  }
  if (user.role !== "owner") {
    return NextResponse.json({ error: "仅老板账号可查看后台监控 / Owner access required" }, { status: 403 });
  }

  const filterType = String(request.nextUrl.searchParams.get("type") || "all");
  const queryText = String(request.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const since24h = new Date(Date.now() - 86400_000).toISOString();

  const [users, sessions, logs, botLogs] = await Promise.all([
    db
      .select({
        id: appUsers.id,
        email: appUsers.email,
        username: appUsers.username,
        displayName: appUsers.displayName,
        phone: appUsers.phone,
        role: appUsers.role,
        status: appUsers.status,
        lastLoginAt: appUsers.lastLoginAt,
        createdAt: appUsers.createdAt,
      })
      .from(appUsers)
      .orderBy(desc(appUsers.lastLoginAt)),
    db
      .select({
        id: appSessions.id,
        userId: appSessions.userId,
        createdAt: appSessions.createdAt,
        expiresAt: appSessions.expiresAt,
        displayName: appUsers.displayName,
        email: appUsers.email,
        username: appUsers.username,
        role: appUsers.role,
      })
      .from(appSessions)
      .innerJoin(appUsers, eq(appSessions.userId, appUsers.id))
      .where(and(isNull(appSessions.revokedAt), gt(appSessions.expiresAt, nowIso)))
      .orderBy(desc(appSessions.createdAt))
      .limit(100),
    db
      .select({
        id: auditLogs.id,
        userId: auditLogs.userId,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        detailsJson: auditLogs.detailsJson,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
        displayName: appUsers.displayName,
        email: appUsers.email,
        username: appUsers.username,
        role: appUsers.role,
      })
      .from(auditLogs)
      .leftJoin(appUsers, eq(auditLogs.userId, appUsers.id))
      .orderBy(desc(auditLogs.id))
      .limit(200),
    db.select().from(botMessageLogs).orderBy(desc(botMessageLogs.id)).limit(80),
  ]);

  const sessionCountByUser = new Map<number, number>();
  for (const s of sessions) {
    sessionCountByUser.set(s.userId, (sessionCountByUser.get(s.userId) || 0) + 1);
  }

  const enrichedUsers = users.map((u) => ({
    ...u,
    activeSessions: sessionCountByUser.get(u.id) || 0,
  }));

  const isAlertAction = (action: string) =>
    action === "login_failed" ||
    action === "login_blocked_inactive" ||
    action === "owner_reminder_logged";

  const isLoginAction = (action: string) =>
    action.startsWith("login_") || action === "session_revoked";

  const isQueryAction = (action: string) =>
    action === "search_query" || action === "customer_portal_view" || action === "ai_render_generated";

  const filteredLogs = logs.filter((row) => {
    if (filterType === "login" && !isLoginAction(row.action)) return false;
    if (filterType === "alerts" && !isAlertAction(row.action)) return false;
    if (filterType === "queries" && !isQueryAction(row.action)) return false;
    if (filterType === "ai_render" && row.action !== "ai_render_generated") return false;
    if (queryText) {
      const hay = [
        row.action,
        row.entityType,
        row.entityId,
        row.detailsJson,
        row.ipAddress,
        row.displayName,
        row.email,
        row.username,
        row.role,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(queryText)) return false;
    }
    return true;
  });

  const filteredBotLogs = botLogs.filter((b) => {
    if (!queryText) return true;
    const hay = [b.channelType, b.direction, b.recipientOrSender, b.commandOrEvent, b.payloadPreview, b.status]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(queryText);
  });

  const alerts = logs
    .filter((l) => isAlertAction(l.action) || (l.action === "login_success" && l.role === "customer"))
    .slice(0, 20)
    .map((l) => ({
      id: l.id,
      action: l.action,
      severity:
        l.action === "login_failed" || l.action === "login_blocked_inactive"
          ? "high"
          : l.action === "owner_reminder_logged"
            ? "medium"
            : "info",
      actor: l.displayName || l.email || l.username || "访客 / Guest",
      role: l.role || "unknown",
      ipAddress: l.ipAddress,
      detailsJson: l.detailsJson,
      createdAt: l.createdAt,
    }));

  const summary = {
    totalUsers: users.length,
    activeSessions: sessions.length,
    recentLogins24h: logs.filter((l) => l.action === "login_success" && l.createdAt >= since24h).length,
    failedLogins24h: logs.filter((l) => l.action === "login_failed" && l.createdAt >= since24h).length,
    blockedLogins24h: logs.filter((l) => l.action === "login_blocked_inactive" && l.createdAt >= since24h).length,
    searchQueries24h: logs.filter((l) => l.action === "search_query" && l.createdAt >= since24h).length,
    botQueries24h: botLogs.filter((b) => b.createdAt >= since24h).length,
    aiRenders24h: logs.filter((l) => l.action === "ai_render_generated" && l.createdAt >= since24h).length,
  };

  return NextResponse.json({
    summary,
    users: enrichedUsers,
    activeSessions: sessions,
    auditEvents: filteredLogs.slice(0, 120),
    botLogs: filteredBotLogs,
    alerts,
  });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  }
  if (user.role !== "owner") {
    return NextResponse.json({ error: "仅老板账号可操作 / Owner access required" }, { status: 403 });
  }

  let body: { action?: string; sessionId?: number; targetUserId?: number; message?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效 / Invalid JSON" }, { status: 400 });
  }

  const db = await getDb();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "";

  if (body.action === "revoke_session" && body.sessionId) {
    await db
      .update(appSessions)
      .set({ revokedAt: new Date().toISOString() })
      .where(eq(appSessions.id, Number(body.sessionId)));
    await writeAuditLog({
      userId: user.id,
      action: "session_revoked",
      entityType: "app_session",
      entityId: String(body.sessionId),
      details: { revokedBy: user.email },
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "create_reminder" && body.message?.trim()) {
    await writeAuditLog({
      userId: body.targetUserId || user.id,
      action: "owner_reminder_logged",
      entityType: "monitor_reminder",
      entityId: body.targetUserId ? String(body.targetUserId) : "",
      details: { message: body.message.trim(), createdBy: user.displayName || user.email },
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "不支持的操作 / Unsupported action" }, { status: 400 });
}
