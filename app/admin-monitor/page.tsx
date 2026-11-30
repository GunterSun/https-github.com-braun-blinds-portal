"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Summary = {
  totalUsers: number;
  activeSessions: number;
  recentLogins24h: number;
  failedLogins24h: number;
  blockedLogins24h: number;
  searchQueries24h: number;
  botQueries24h: number;
  aiRenders24h: number;
};

type MonitorUser = {
  id: number;
  email: string;
  username: string | null;
  displayName: string;
  phone: string | null;
  role: string;
  status: string;
  lastLoginAt: string | null;
  createdAt: string;
  activeSessions: number;
};

type ActiveSession = {
  id: number;
  userId: number;
  createdAt: string;
  expiresAt: string;
  displayName: string;
  email: string;
  username: string | null;
  role: string;
};

type AuditEvent = {
  id: number;
  userId: number | null;
  action: string;
  entityType: string;
  entityId: string;
  detailsJson: string;
  ipAddress: string;
  createdAt: string;
  displayName: string | null;
  email: string | null;
  username: string | null;
  role: string | null;
};

type BotLog = {
  id: number;
  channelType: string;
  direction: string;
  recipientOrSender: string;
  commandOrEvent: string;
  payloadPreview: string;
  status: string;
  createdAt: string;
};

type AlertItem = {
  id: number;
  action: string;
  severity: "high" | "medium" | "info";
  actor: string;
  role: string;
  ipAddress: string;
  detailsJson: string;
  createdAt: string;
};

const ACTION_LABELS: Record<string, string> = {
  login_success: "登录成功",
  login_failed: "登录失败 (密码/账号错误)",
  login_blocked_inactive: "拦截未授权/停用账号登录",
  session_revoked: "强制下线会话",
  search_query: "站内查询/查单",
  customer_portal_view: "客户门户访问",
  ai_render_generated: "AI 效果图生成",
  owner_reminder_logged: "老板监控提醒",
};

function fmtTime(iso: string | null) {
  if (!iso) return "从未登录";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("zh-CN", { hour12: false });
}

export default function AdminMonitorPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [users, setUsers] = useState<MonitorUser[]>([]);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [botLogs, setBotLogs] = useState<BotLog[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);

  const [tab, setTab] = useState<"events" | "users" | "sessions" | "bot">("events");
  const [filterType, setFilterType] = useState("all");
  const [search, setSearch] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reminderMsg, setReminderMsg] = useState("");
  const [reminderUserId, setReminderUserId] = useState<string>("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams({ type: filterType });
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/v4/admin-monitor?${params.toString()}`, { cache: "no-store" });
      if (res.status === 401) {
        location.href = "/login";
        return;
      }
      if (res.status === 403) {
        setError("仅老板账号（Owner）可访问后台监控中心。");
        setLoading(false);
        return;
      }
      const data = await res.json();
      setSummary(data.summary || null);
      setUsers(data.users || []);
      setSessions(data.activeSessions || []);
      setEvents(data.auditEvents || []);
      setBotLogs(data.botLogs || []);
      setAlerts(data.alerts || []);
      setError("");
    } catch {
      setError("加载监控数据失败，请稍后重试。");
    } finally {
      setLoading(false);
    }
  }, [filterType, search]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => void loadData());
    return () => cancelAnimationFrame(frame);
  }, [loadData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void loadData();
    }, 15000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadData]);

  const revokeSession = async (sessionId: number) => {
    const res = await fetch("/api/v4/admin-monitor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke_session", sessionId }),
    });
    if (res.ok) {
      setNotice(`已强制下线会话 #${sessionId}`);
      void loadData();
    }
  };

  const addReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderMsg.trim()) return;
    const res = await fetch("/api/v4/admin-monitor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_reminder",
        targetUserId: reminderUserId ? Number(reminderUserId) : undefined,
        message: reminderMsg.trim(),
      }),
    });
    if (res.ok) {
      setReminderMsg("");
      setNotice("已记录提醒并写入监控日志。");
      void loadData();
    }
  };

  const exportAuditCsv = () => {
    const header = ["时间", "账号", "角色", "动作", "IP", "详情"];
    const esc = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const rows = events.map((ev) => [
      fmtTime(ev.createdAt),
      ev.displayName || ev.email || ev.username || "访客",
      ev.role || "guest",
      ACTION_LABELS[ev.action] || ev.action,
      ev.ipAddress || "",
      ev.detailsJson,
    ]);
    const csv = "\ufeff" + [header.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `braun-monitor-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen bg-[#faf9f7] px-4 py-6 text-[#1c1917] sm:px-8">
      <div className="mx-auto max-w-[1320px]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e7e5e4] pb-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#78716c]">
              BRAUN BLINDS · OWNER SECURITY &amp; ACTIVITY MONITOR
            </div>
            <h1 className="mt-1 font-serif text-2xl sm:text-3xl">后台监控与登录查询提醒中心</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label className="flex items-center gap-1.5 rounded-lg border border-[#d6d3d1] bg-white px-3 py-1.5">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
              />
              <span>15秒自动刷新</span>
            </label>
            <button
              type="button"
              onClick={exportAuditCsv}
              className="rounded-lg border border-[#d6d3d1] bg-white px-3.5 py-1.5 font-medium hover:border-[#1c1917]"
            >
              导出监控 CSV
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              className="rounded-lg bg-[#1c1917] px-3.5 py-1.5 font-medium text-white hover:bg-[#292524]"
            >
              立即刷新
            </button>
            <Link
              href="/erp"
              className="rounded-lg border border-[#d6d3d1] bg-white px-3.5 py-1.5 font-medium hover:border-[#1c1917]"
            >
              返回 ERP
            </Link>
          </div>
        </div>

        {error ? (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
        ) : (
          <>
            {notice && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">
                {notice}
              </div>
            )}

            {/* KPI Summary Cards */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              <div className="rounded-xl border border-[#e7e5e4] bg-white p-4">
                <div className="text-[11px] text-[#78716c]">24h 登录成功</div>
                <div className="mt-1 font-serif text-2xl">{summary?.recentLogins24h ?? "—"}</div>
              </div>
              <div className="rounded-xl border border-[#e7e5e4] bg-white p-4">
                <div className="text-[11px] text-[#78716c]">24h 异常/拦截登录</div>
                <div className="mt-1 font-serif text-2xl text-red-600">
                  {summary ? summary.failedLogins24h + summary.blockedLogins24h : "—"}
                </div>
              </div>
              <div className="rounded-xl border border-[#e7e5e4] bg-white p-4">
                <div className="text-[11px] text-[#78716c]">当前在线会话</div>
                <div className="mt-1 font-serif text-2xl">{summary?.activeSessions ?? "—"}</div>
              </div>
              <div className="rounded-xl border border-[#e7e5e4] bg-white p-4">
                <div className="text-[11px] text-[#78716c]">24h 站内查单/搜索</div>
                <div className="mt-1 font-serif text-2xl">{summary?.searchQueries24h ?? "—"}</div>
              </div>
              <div className="rounded-xl border border-[#e7e5e4] bg-white p-4">
                <div className="text-[11px] text-[#78716c]">24h AI 客服咨询</div>
                <div className="mt-1 font-serif text-2xl">{summary?.botQueries24h ?? "—"}</div>
              </div>
              <div className="rounded-xl border border-[#e7e5e4] bg-white p-4">
                <div className="text-[11px] text-[#78716c]">24h AI 效果图</div>
                <div className="mt-1 font-serif text-2xl">{summary?.aiRenders24h ?? "—"}</div>
              </div>
            </div>

            {/* Alerts & Owner Reminder Box */}
            <div className="mt-6 grid gap-4 lg:grid-cols-12">
              <div className="rounded-xl border border-[#e7e5e4] bg-white p-4 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">异常提醒与客户动态</h2>
                  <span className="text-[11px] text-[#78716c]">最近 {alerts.length} 条重点动态</span>
                </div>
                <div className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
                  {alerts.length === 0 ? (
                    <div className="py-6 text-center text-[#78716c]">暂无异常登录或重点提醒</div>
                  ) : (
                    alerts.map((a) => (
                      <div
                        key={a.id}
                        className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 ${
                          a.severity === "high"
                            ? "border-red-200 bg-red-50/70"
                            : a.severity === "medium"
                              ? "border-amber-200 bg-amber-50/70"
                              : "border-[#e7e5e4] bg-[#faf9f7]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-medium">
                            {ACTION_LABELS[a.action] || a.action} ·{" "}
                            <span className="text-[#57534e]">
                              {a.actor} ({a.role})
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-[#78716c]">
                            IP: {a.ipAddress || "—"} · {a.detailsJson}
                          </div>
                        </div>
                        <span className="shrink-0 text-[10px] text-[#78716c]">{fmtTime(a.createdAt)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <form
                onSubmit={addReminder}
                className="flex flex-col justify-between rounded-xl border border-[#e7e5e4] bg-white p-4 lg:col-span-5"
              >
                <div>
                  <h2 className="text-sm font-semibold">添加跟进提醒 / 备注</h2>
                  <p className="mt-1 text-[11px] text-[#78716c]">
                    记录客户登录跟进、批发账号核查或异常查单提醒。
                  </p>
                  <select
                    value={reminderUserId}
                    onChange={(e) => setReminderUserId(e.target.value)}
                    className="mt-3 w-full rounded-lg border border-[#d6d3d1] bg-white px-3 py-2 text-xs"
                  >
                    <option value="">关联账号（可选）</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.displayName} ({u.role} · {u.email})
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={3}
                    value={reminderMsg}
                    onChange={(e) => setReminderMsg(e.target.value)}
                    placeholder="例如：提醒跟进客户张总刚登录查看罗马帘报价..."
                    className="mt-2.5 w-full rounded-lg border border-[#d6d3d1] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="mt-3 w-full rounded-lg bg-[#1c1917] py-2 text-xs font-medium text-white hover:bg-[#292524]"
                >
                  保存监控提醒
                </button>
              </form>
            </div>

            {/* Filter & Tabs */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2 text-xs">
                {[
                  { key: "events", label: `登录与操作日志 (${events.length})` },
                  { key: "users", label: `账号与最后登录 (${users.length})` },
                  { key: "sessions", label: `在线会话 (${sessions.length})` },
                  { key: "bot", label: `AI 客服咨询记录 (${botLogs.length})` },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key as typeof tab)}
                    className={`rounded-lg px-3.5 py-2 font-medium transition ${
                      tab === item.key
                        ? "bg-[#1c1917] text-white"
                        : "border border-[#d6d3d1] bg-white text-[#57534e] hover:border-[#1c1917]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {tab === "events" && (
                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    className="rounded-lg border border-[#d6d3d1] bg-white px-3 py-2"
                  >
                    <option value="all">全部事件</option>
                    <option value="login">仅登录 / 会话</option>
                    <option value="alerts">仅异常 / 提醒</option>
                    <option value="queries">仅查询 / AI 设计</option>
                    <option value="ai_render">仅效果图 AI</option>
                  </select>
                )}
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索账号、IP、查询关键词..."
                  className="w-56 rounded-lg border border-[#d6d3d1] bg-white px-3 py-2"
                />
              </div>
            </div>

            {/* Main Data Table */}
            <div className="mt-4 overflow-hidden rounded-xl border border-[#e7e5e4] bg-white">
              {loading ? (
                <div className="p-8 text-center text-xs text-[#78716c]">正在加载监控数据...</div>
              ) : tab === "events" ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#e7e5e4] bg-[#faf9f7] text-[#78716c]">
                      <tr>
                        <th className="px-4 py-3">时间</th>
                        <th className="px-4 py-3">账号 / 角色</th>
                        <th className="px-4 py-3">动作</th>
                        <th className="px-4 py-3">IP 地址</th>
                        <th className="px-4 py-3">查询/详情内容</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f5f5f4]">
                      {events.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-[#78716c]">
                            暂无匹配记录
                          </td>
                        </tr>
                      ) : (
                        events.map((ev) => (
                          <tr key={ev.id} className="hover:bg-[#faf9f7]">
                            <td className="whitespace-nowrap px-4 py-2.5 text-[#57534e]">{fmtTime(ev.createdAt)}</td>
                            <td className="px-4 py-2.5">
                              <div className="font-medium">{ev.displayName || ev.email || ev.username || "访客"}</div>
                              <div className="text-[10px] text-[#78716c]">
                                {ev.role || "guest"} {ev.email ? `· ${ev.email}` : ""}
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-medium">
                              {ACTION_LABELS[ev.action] || ev.action}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-[#57534e]">
                              {ev.ipAddress || "—"}
                            </td>
                            <td className="max-w-md truncate px-4 py-2.5 font-mono text-[11px] text-[#57534e]">
                              {ev.detailsJson}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              ) : tab === "users" ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#e7e5e4] bg-[#faf9f7] text-[#78716c]">
                      <tr>
                        <th className="px-4 py-3">姓名</th>
                        <th className="px-4 py-3">登录邮箱 / 用户名</th>
                        <th className="px-4 py-3">角色</th>
                        <th className="px-4 py-3">状态</th>
                        <th className="px-4 py-3">在线会话数</th>
                        <th className="px-4 py-3">最近登录时间</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f5f5f4]">
                      {users.map((u) => (
                        <tr key={u.id} className="hover:bg-[#faf9f7]">
                          <td className="px-4 py-2.5 font-medium">{u.displayName}</td>
                          <td className="px-4 py-2.5 text-[#57534e]">
                            {u.email} {u.username ? `(${u.username})` : ""}
                          </td>
                          <td className="px-4 py-2.5 uppercase">{u.role}</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                u.status === "active"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">{u.activeSessions}</td>
                          <td className="px-4 py-2.5 text-[#57534e]">{fmtTime(u.lastLoginAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : tab === "sessions" ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#e7e5e4] bg-[#faf9f7] text-[#78716c]">
                      <tr>
                        <th className="px-4 py-3">会话 ID</th>
                        <th className="px-4 py-3">用户</th>
                        <th className="px-4 py-3">角色</th>
                        <th className="px-4 py-3">创建时间</th>
                        <th className="px-4 py-3">过期时间</th>
                        <th className="px-4 py-3">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f5f5f4]">
                      {sessions.map((s) => (
                        <tr key={s.id} className="hover:bg-[#faf9f7]">
                          <td className="px-4 py-2.5 font-mono">#{s.id}</td>
                          <td className="px-4 py-2.5">
                            {s.displayName} ({s.email})
                          </td>
                          <td className="px-4 py-2.5 uppercase">{s.role}</td>
                          <td className="px-4 py-2.5 text-[#57534e]">{fmtTime(s.createdAt)}</td>
                          <td className="px-4 py-2.5 text-[#57534e]">{fmtTime(s.expiresAt)}</td>
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              onClick={() => void revokeSession(s.id)}
                              className="rounded border border-red-200 px-2.5 py-1 text-[11px] text-red-600 hover:bg-red-50"
                            >
                              强制下线
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#e7e5e4] bg-[#faf9f7] text-[#78716c]">
                      <tr>
                        <th className="px-4 py-3">时间</th>
                        <th className="px-4 py-3">渠道 / 访客</th>
                        <th className="px-4 py-3">方向 / 状态</th>
                        <th className="px-4 py-3">事件 / 指令</th>
                        <th className="px-4 py-3">内容摘要</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f5f5f4]">
                      {botLogs.map((b) => (
                        <tr key={b.id} className="hover:bg-[#faf9f7]">
                          <td className="whitespace-nowrap px-4 py-2.5 text-[#57534e]">{fmtTime(b.createdAt)}</td>
                          <td className="px-4 py-2.5">
                            <div className="font-medium">{b.recipientOrSender || "Web 访客"}</div>
                            <div className="text-[10px] text-[#78716c]">{b.channelType}</div>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px]">
                            {b.direction} · {b.status}
                          </td>
                          <td className="max-w-xs px-4 py-2.5">{b.commandOrEvent}</td>
                          <td className="max-w-md truncate px-4 py-2.5 text-[#57534e]">{b.payloadPreview}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
