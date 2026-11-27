"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type ServiceCase = {
  id: number;
  windowCode: string;
  roomName: string;
  category: string;
  description: string;
  status: string;
  messages: { id: number; body: string; internalOnly: boolean; createdAt: string }[];
};

const labels: Record<string, [string, string]> = {
  submitted: ["已提交", "Submitted"],
  under_review: ["审核中", "Under Review"],
  in_progress: ["处理中", "In Progress"],
  appointment_needed: ["需要预约上门", "Appointment Needed"],
  parts_ordered: ["补件已订购", "Parts Ordered"],
  scheduled: ["已排期维修", "Scheduled"],
  resolved: ["已解决", "Resolved"],
  closed: ["已关闭", "Closed"],
  not_covered_needs_approval: ["非保修范围待批", "Needs Approval"],
  missing_part: ["补发配件", "Missing Part"],
  operation: ["操作问题", "Operation"],
  fabric: ["面料问题", "Fabric"],
  hardware: ["五金问题", "Hardware"],
  motor_remote: ["电机/遥控器", "Motor / Remote"],
  installation: ["安装调整", "Installation"],
  damage: ["破损", "Damage"],
  other: ["其他", "Other"],
};

export default function ServiceAdminPage() {
  const [cases, setCases] = useState<ServiceCase[]>([]);
  const [msg, setMsg] = useState("");
  const [reply, setReply] = useState<Record<number, string>>({});
  const [status, setStatus] = useState<Record<number, string>>({});
  const [internal, setInternal] = useState<Record<number, boolean>>({});
  const [appointment, setAppointment] = useState<Record<number, string>>({});
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<"zh" | "en">("zh");

  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);
  const label = (value: string) => (labels[value] ? t(...labels[value]) : value);

  const load = () =>
    fetch("/api/v4/customer-service", { cache: "no-store" })
      .then((r) => {
        if (r.status === 401) {
          location.href = "/login";
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (!d) return;
        setCases(d.cases || []);
        setLoading(false);
      });

  useEffect(() => {
    const frame = requestAnimationFrame(() => setSelected(Number(new URLSearchParams(location.search).get("case")) || 0));
    void load();
    return () => cancelAnimationFrame(frame);
  }, []);

  const send = async (e: FormEvent, body: Record<string, unknown>, caseId?: number) => {
    e.preventDefault();
    const r = await fetch("/api/v4/customer-service", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setMsg(r.ok ? t("✓ 已保存至售后工单", "Saved.") : t("保存失败，请重试", "Save failed."));
    if (r.ok) {
      if (caseId) setReply((prev) => ({ ...prev, [caseId]: "" }));
      await load();
    }
  };

  return (
    <main className="min-h-screen bg-[#f3f0e9] px-4 py-6 text-[#173c31] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · AFTERCARE &amp; WARRANTY ADMIN
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("售后补件与保修工单中心", "Aftercare & Warranty Admin")} ({cases.length})</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t("管理补发下拉手柄、电机换新与上门微调；客户可见回复与团队内部备注严格隔离。", "Manage replacement parts, motor warranty & service visits with separate client vs. internal notes.")}
            </p>
          </div>
          <button type="button" onClick={() => setLang(lang === "zh" ? "en" : "zh")} className="rounded-lg border border-white/25 px-3.5 py-2 text-xs font-semibold text-white">
            {lang === "zh" ? "English" : "中文"}
          </button>
        </header>

        {msg && <div className="rounded-xl border border-[#b9dcc9] bg-[#e5f1ea] px-4 py-3 text-xs font-semibold text-[#17603f]">{msg}</div>}
        {selected > 0 && !loading && (
          <div className="text-xs">
            <Link href="/service-admin" className="font-bold text-[#143e34] underline">
              ← {t("查看全部工单", "View all cases")}
            </Link>
          </div>
        )}

        <section className="space-y-4">
          {cases
            .filter((c) => !selected || c.id === selected)
            .map((c) => (
              <article key={c.id} className="rounded-2xl border border-[#ddd8cd] bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-[#fdf4df] px-2.5 py-0.5 text-[10px] font-bold text-[#8c6115]">{label(c.category)}</span>
                    <h2 className="mt-1 font-serif text-xl text-[#143e34]">
                      工单 #{c.id} · {c.roomName} / {c.windowCode}
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#e8f2ee] px-3 py-1 text-xs font-bold text-[#143e34]">{label(c.status)}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#45564f]">{c.description}</p>

                {c.messages.length > 0 && (
                  <div className="mt-4 space-y-2 text-xs">
                    {c.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl px-3.5 py-2.5 ${
                          m.internalOnly ? "border border-[#efd7b6] bg-[#fff8eb] text-[#7a5415]" : "border border-[#dce8e1] bg-[#eef5f1] text-[#174636]"
                        }`}
                      >
                        <strong className="mr-1.5">{m.internalOnly ? t("🔒 内部备注:", "🔒 INTERNAL:") : t("💬 客户可见:", "💬 CLIENT:")}</strong>
                        {m.body}
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-4 grid gap-3 border-t border-[#edf1ee] pt-4 text-xs lg:grid-cols-2">
                  <form onSubmit={(e) => void send(e, { action: "message", caseId: c.id, body: reply[c.id], internalOnly: internal[c.id] }, c.id)} className="flex flex-wrap gap-2">
                    <input
                      required
                      placeholder={t("输入回复给客户或内部备注...", "Write reply or internal note...")}
                      value={reply[c.id] || ""}
                      onChange={(e) => setReply({ ...reply, [c.id]: e.target.value })}
                      className="flex-1 rounded-xl border border-[#cfd7d2] px-3 py-2"
                    />
                    <label className="flex items-center gap-1 font-semibold">
                      <input type="checkbox" checked={internal[c.id] || false} onChange={(e) => setInternal({ ...internal, [c.id]: e.target.checked })} />
                      {t("仅内部", "Internal")}
                    </label>
                    <button className="rounded-xl bg-[#143e34] px-4 py-2 font-bold text-white">{t("发送", "Send")}</button>
                  </form>

                  <form
                    onSubmit={(e) =>
                      void send(e, {
                        action: "update_case",
                        caseId: c.id,
                        status: status[c.id] || c.status,
                        appointmentStart: appointment[c.id],
                        appointmentEnd: appointment[c.id] ? new Date(new Date(appointment[c.id]).getTime() + 7200000).toISOString() : null,
                      })
                    }
                    className="flex flex-wrap gap-2"
                  >
                    <select value={status[c.id] || c.status} onChange={(e) => setStatus({ ...status, [c.id]: e.target.value })} className="flex-1 rounded-xl border border-[#cfd7d2] bg-white px-2.5 py-2">
                      {["submitted", "under_review", "appointment_needed", "parts_ordered", "scheduled", "resolved", "closed", "not_covered_needs_approval"].map((x) => (
                        <option key={x} value={x}>
                          {label(x)}
                        </option>
                      ))}
                    </select>
                    <input type="datetime-local" value={appointment[c.id] || ""} onChange={(e) => setAppointment({ ...appointment, [c.id]: e.target.value })} className="rounded-xl border border-[#cfd7d2] px-2.5 py-2" />
                    <button className="rounded-xl bg-[#d6aa58] px-4 py-2 font-bold text-[#143e34]">{t("更新状态", "Update")}</button>
                  </form>
                </div>
              </article>
            ))}
          {!loading && !cases.length && <div className="rounded-2xl bg-white p-10 text-center text-xs text-[#7c8a84]">{t("暂无售后工单", "No service cases yet.")}</div>}
        </section>
      </div>
    </main>
  );
}
