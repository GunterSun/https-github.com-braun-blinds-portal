"use client";
/* eslint-disable react-hooks/set-state-in-effect */
import { FormEvent, useCallback, useEffect, useState } from "react";
import { googleMapsUrl } from "@/lib/erp-ui-helpers";
import en from "@/locales/en/installer.json";
import zh from "@/locales/zh-CN/installer.json";

type Job = {
  id: number;
  status: string;
  scheduledStart: string;
  scheduledEnd: string;
  address: string;
  contact: string;
  instructions: string;
  balanceDue: number;
  jobType: string;
  orderNumber: string;
  projectName: string;
  installerName: string;
};

type Installer = { id: number; name: string; email: string };
type OrderOption = { id: number; orderNumber: string; projectName?: string; customerCompany?: string };

const next: Record<string, string[]> = {
  scheduled: ["assigned", "en_route"],
  assigned: ["en_route", "arrived", "incomplete"],
  en_route: ["arrived", "incomplete"],
  arrived: ["in_progress", "incomplete"],
  in_progress: ["completed", "paused", "incomplete", "follow_up_required"],
  paused: ["in_progress", "incomplete"],
  incomplete: ["follow_up_required"],
  follow_up_required: ["assigned"],
};

export default function InstallationsPage() {
  const [lang, setLang] = useState<"en" | "zh">("zh");
  const t = lang === "zh" ? zh : en;
  const [jobs, setJobs] = useState<Job[]>([]);
  const [installers, setInstallers] = useState<Installer[]>([]);
  const [orders, setOrders] = useState<OrderOption[]>([]);
  const [view, setView] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [canCreate, setCanCreate] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [form, setForm] = useState({ orderNumber: "", installerUserId: "", scheduledStart: "", scheduledEnd: "", instructions: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`/api/v4/installations?view=${view}`, { cache: "no-store" });
      if (r.status === 401) {
        location.href = "/login";
        return;
      }
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setJobs(d.jobs || []);
      setInstallers(d.installers || []);
      setCanCreate(Boolean(d.capabilities?.create));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [view]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (canCreate && orders.length === 0) {
      fetch("/api/v4/orders?pageSize=100", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.orders)) setOrders(d.orders);
        })
        .catch(() => {});
    }
  }, [canCreate, orders.length]);

  async function update(job: Job, status: string) {
    setBusy(job.id);
    setError("");
    try {
      const r = await fetch(`/api/v4/installations/${job.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ status }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(null);
    }
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    setError("");
    const r = await fetch("/api/v4/installations", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ ...form, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    });
    const d = await r.json();
    if (!r.ok) {
      setError(d.error || "Create failed");
      return;
    }
    setShowCreate(false);
    await load();
  }

  const contact = (value: string) => {
    try {
      return JSON.parse(value) as { name?: string; phone?: string; email?: string };
    } catch {
      return { name: value };
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · SOCAL INSTALLATION SCHEDULE
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t.title}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">{t.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => setLang(lang === "zh" ? "en" : "zh")}
              className="rounded-lg border border-white/25 px-3 py-2 font-semibold text-white"
            >
              {t.language}
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={() => setShowCreate(!showCreate)}
                className="rounded-lg bg-[#d6aa58] px-4 py-2 font-bold text-[#143e34]"
              >
                + {t.create}
              </button>
            )}
          </div>
        </header>

        {/* View Tabs */}
        <nav className="flex flex-wrap gap-2 text-xs font-bold">
          {[
            ["all", t.all],
            ["today", t.today],
            ["upcoming", t.upcoming],
            ["completed", t.completed],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`rounded-xl px-4 py-2 transition ${
                view === key ? "bg-[#143e34] text-white shadow-sm" : "border border-[#d6ddd9] bg-white text-[#29483e] hover:border-[#143e34]"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {showCreate && (
          <form onSubmit={create} className="grid gap-3 rounded-2xl border border-[#c9d8d1] bg-white p-5 text-xs shadow-sm sm:grid-cols-3">
            <select
              required
              value={form.orderNumber}
              onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
              className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5"
            >
              <option value="">选择云端订单...</option>
              {orders.map((o) => (
                <option key={o.id} value={o.orderNumber}>
                  #{o.orderNumber} · {o.projectName || o.customerCompany}
                </option>
              ))}
            </select>
            <select
              required
              value={form.installerUserId}
              onChange={(e) => setForm({ ...form, installerUserId: e.target.value })}
              className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5"
            >
              <option value="">选择安装师傅 / Installer</option>
              {installers.map((i) => (
                <option value={i.id} key={i.id}>
                  {i.name || i.email}
                </option>
              ))}
            </select>
            <input
              placeholder="施工说明 (梯子/门禁/注意事项)"
              value={form.instructions}
              onChange={(e) => setForm({ ...form, instructions: e.target.value })}
              className="rounded-xl border border-[#cfd7d2] px-3 py-2.5"
            />
            <input
              required
              type="datetime-local"
              value={form.scheduledStart}
              onChange={(e) => setForm({ ...form, scheduledStart: e.target.value })}
              className="rounded-xl border border-[#cfd7d2] px-3 py-2.5"
            />
            <input
              required
              type="datetime-local"
              value={form.scheduledEnd}
              onChange={(e) => setForm({ ...form, scheduledEnd: e.target.value })}
              className="rounded-xl border border-[#cfd7d2] px-3 py-2.5"
            />
            <button type="submit" className="rounded-xl bg-[#143e34] py-2.5 font-bold text-white hover:bg-[#1e5749]">
              确认排期并派单
            </button>
          </form>
        )}

        {error && <div className="rounded-xl bg-[#fff0ec] p-3 text-xs font-semibold text-[#963c31]">{error}</div>}

        <section className="grid gap-4">
          {jobs.map((job) => {
            const c = contact(job.contact);
            return (
              <article key={job.id} className="rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-full bg-[#e5f1ea] px-2.5 py-0.5 text-[11px] font-bold text-[#17603f]">
                      {(t.status as Record<string, string>)[job.status] || job.status}
                    </span>
                    <h2 className="mt-2 font-serif text-xl text-[#143e34]">
                      #{job.orderNumber} · {job.projectName}
                    </h2>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-bold text-[#143e34]">👷 {job.installerName}</div>
                    <div className="text-[11px] text-[#687871]">
                      📅 {new Date(job.scheduledStart).toLocaleString(lang === "zh" ? "zh-CN" : "en-US")}
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid gap-2 border-t border-[#edf1ee] pt-3 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-[#687871]">{t.address}：</span>
                    <span className="font-semibold">{job.address || "—"}</span>
                  </div>
                  <div>
                    <span className="text-[#687871]">{t.contact}：</span>
                    <span className="font-semibold">
                      {c.name || "—"} {c.phone ? `· ${c.phone}` : ""}
                    </span>
                  </div>
                  {job.instructions && (
                    <div className="sm:col-span-2 rounded-xl bg-[#f8faf8] px-3 py-2 text-[#45564f]">
                      📝 {job.instructions}
                    </div>
                  )}
                  {job.balanceDue > 0 && (
                    <div className="sm:col-span-2 rounded-xl border border-[#efd7b6] bg-[#fff9eb] px-3 py-2 font-bold text-[#9b5516]">
                      💰 {t.balance}：${Number(job.balanceDue).toFixed(2)} USD（完工签收时核实收款）
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  {job.address && (
                    <>
                      <a
                        href={googleMapsUrl(job.address)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-[#143e34] px-3.5 py-2 font-bold text-white"
                      >
                        🗺 Google 导航 ↗
                      </a>
                      <a
                        href={`https://maps.apple.com/?q=${encodeURIComponent(job.address)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-[#d6ddd9] px-3.5 py-2 font-semibold text-[#143e34]"
                      >
                        Apple Maps ↗
                      </a>
                    </>
                  )}
                  {c.phone && (
                    <a href={`tel:${c.phone}`} className="rounded-lg bg-[#d6aa58] px-3.5 py-2 font-bold text-[#143e34]">
                      📞 {t.call}
                    </a>
                  )}
                  {(next[job.status] || []).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={busy === job.id}
                      onClick={() => void update(job, st)}
                      className="rounded-lg border border-[#143e34] bg-[#eef5f1] px-3.5 py-2 font-bold text-[#143e34] hover:bg-[#dcebe3] disabled:opacity-45"
                    >
                      → {(t.status as Record<string, string>)[st] || st}
                    </button>
                  ))}
                </div>
              </article>
            );
          })}
          {loading && <div className="rounded-2xl bg-white p-10 text-center text-xs text-[#64736c]">正在加载排期…</div>}
          {!loading && !jobs.length && <div className="rounded-2xl bg-white p-10 text-center text-xs text-[#64736c]">该筛选下暂无安装任务</div>}
        </section>
      </div>
    </main>
  );
}
