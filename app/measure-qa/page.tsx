"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type PropertyItem = { id: number; name: string };
type Finding = {
  id?: number;
  code: string;
  severity: string;
  messageEn: string;
  messageZh: string;
  fieldLink: string;
  status?: string;
  overrideReason?: string;
};
type Run = {
  id: number;
  status: string;
  errorCount: number;
  warningCount: number;
  reviewCount: number;
  createdAt: string;
  findings: Finding[];
};

export default function MeasureQaPage() {
  const [ps, setPs] = useState<PropertyItem[]>([]);
  const [propertyId, setPropertyId] = useState(0);
  const [runs, setRuns] = useState<Run[]>([]);
  const [lang, setLang] = useState<"zh" | "en">("zh");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);

  const history = async (id: number) => {
    if (!id) return;
    const d = await (await fetch(`/api/v4/measure-qa?propertyId=${id}`, { cache: "no-store" })).json();
    setRuns(d.runs || []);
  };

  useEffect(() => {
    fetch("/api/v4/measure/room-sketch-workspace")
      .then((r) => r.json())
      .then((d) => {
        setPs(d.properties || []);
        const id = d.properties?.[0]?.id || 0;
        setPropertyId(id);
        void history(id);
      });
  }, []);

  const run = async () => {
    setBusy(true);
    const r = await fetch("/api/v4/measure-qa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId, toleranceSixteenths: 8 }),
    });
    const d = await r.json();
    setBusy(false);
    setMessage(r.ok ? `✓ QA 完成：${d.run.status}` : d.error || "QA 运行失败");
    await history(propertyId);
  };

  const override = async (f: Finding) => {
    const reason = prompt(t("请输入至少 10 个字符的老板授权例外原因", "Enter override reason (10+ characters)"));
    if (!reason || !f.id) return;
    const r = await fetch(`/api/v4/measure-qa/findings/${f.id}/override`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    if (!r.ok) setMessage((await r.json()).error);
    await history(propertyId);
  };

  const latest = runs[0];

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · PRE-DEPARTURE QA
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("离场前测量 QA 质检中心", "Pre-Departure Measure QA")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t(
                "缺失数据绝不自动判为通过；错误、警告和人工复核分别展示，老板例外放行必须留下审计说明。",
                "Missing measurements never auto-pass. Errors, warnings, and review items require explicit resolution or Owner override.",
              )}
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setLang(lang === "zh" ? "en" : "zh")}
              className="rounded-xl border border-white/25 px-3.5 py-2 text-white hover:bg-white/10"
            >
              {lang === "zh" ? "English" : "中文"}
            </button>
            <Link href="/measure" className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34] hover:bg-[#e5be6d]">
              📐 {t("返回测量", "Measure")}
            </Link>
            <Link href="/erp" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white hover:bg-white/20">
              ← ERP
            </Link>
          </nav>
        </header>

        <section className="flex flex-wrap gap-3 rounded-2xl border border-[#ddd7ca] bg-white p-4 text-xs shadow-xs">
          <select
            value={propertyId}
            onChange={(e) => {
              setPropertyId(+e.target.value);
              void history(+e.target.value);
            }}
            className="min-w-[220px] flex-1 rounded-xl border border-[#cfd7d2] bg-white px-3.5 py-2.5"
          >
            {ps.length === 0 && <option value={0}>{t("暂无项目房产", "No properties yet")}</option>}
            {ps.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!propertyId || busy}
            onClick={() => void run()}
            className="rounded-xl bg-[#143e34] px-5 py-2.5 font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
          >
            {busy ? t("质检运行中…", "Running QA…") : t("⚡ 立即执行现场 QA 检查", "⚡ Run Job-Site QA")}
          </button>
        </section>

        {message && (
          <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 text-xs font-semibold text-[#17603f]">
            {message}
          </div>
        )}

        {latest && (
          <>
            <section
              className={`grid gap-4 rounded-2xl border border-[#ddd7ca] border-l-8 bg-white p-5 shadow-xs sm:grid-cols-5 sm:items-center ${
                latest.status === "blocked"
                  ? "border-l-[#b74738]"
                  : latest.status === "needs_review"
                    ? "border-l-[#d49a2c]"
                    : "border-l-[#2a805c]"
              }`}
            >
              <div className="sm:col-span-2">
                <div className="text-[10px] font-bold uppercase text-[#7a8780]">QA RESULT</div>
                <h2 className="font-serif text-2xl font-bold text-[#143e34]">{latest.status.toUpperCase()}</h2>
                <time className="text-[11px] text-[#7c8a84]">{new Date(latest.createdAt).toLocaleString()}</time>
              </div>
              <div className="rounded-xl bg-[#fdf0ec] p-3 text-center">
                <div className="font-serif text-2xl font-bold text-[#a63b2f]">{latest.errorCount}</div>
                <div className="text-[11px] text-[#95392e]">{t("阻断错误", "Errors")}</div>
              </div>
              <div className="rounded-xl bg-[#fdf8ec] p-3 text-center">
                <div className="font-serif text-2xl font-bold text-[#a66c08]">{latest.warningCount}</div>
                <div className="text-[11px] text-[#8c6115]">{t("警告项", "Warnings")}</div>
              </div>
              <div className="rounded-xl bg-[#f3effa] p-3 text-center">
                <div className="font-serif text-2xl font-bold text-[#6b469c]">{latest.reviewCount}</div>
                <div className="text-[11px] text-[#5e3d8b]">{t("人工复核", "Review")}</div>
              </div>
            </section>

            <section className="rounded-2xl border border-[#ddd7ca] bg-white p-6 shadow-xs">
              <h2 className="font-serif text-xl text-[#143e34]">{t("房间 / 窗位质检清单", "Room / Window QA Checklist")}</h2>
              {!latest.findings.length ? (
                <div className="py-8 text-center text-sm font-bold text-[#17603f]">
                  ✓ {t("所有已配置的测量质检规则全部通过！", "All implemented checks passed!")}
                </div>
              ) : (
                <div className="mt-3 divide-y divide-[#edf1ee] text-xs">
                  {latest.findings.map((f, i) => (
                    <article key={f.id || i} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                      <div className="flex items-start gap-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            f.severity === "error"
                              ? "bg-[#fdf0ec] text-[#a63b2f]"
                              : f.severity === "warning"
                                ? "bg-[#fdf4df] text-[#a66c08]"
                                : "bg-[#f3effa] text-[#6b469c]"
                          }`}
                        >
                          {f.severity}
                        </span>
                        <div>
                          <div className="font-mono font-bold text-[#143e34]">{f.code}</div>
                          <p className="mt-0.5 text-[#45564f]">{lang === "zh" ? f.messageZh : f.messageEn}</p>
                          {f.overrideReason && (
                            <div className="mt-1 text-[11px] font-semibold text-[#17603f]">
                              ✓ Override: {f.overrideReason}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={f.fieldLink}
                          className="rounded-lg bg-[#d6aa58] px-3 py-1.5 font-bold text-[#143e34]"
                        >
                          {t("去修正 →", "Fix Field →")}
                        </Link>
                        {f.status !== "overridden" && f.id && (
                          <button
                            type="button"
                            onClick={() => void override(f)}
                            className="rounded-lg border border-[#cfd7d2] bg-white px-3 py-1.5 font-semibold text-[#143e34] hover:bg-[#f4f7f5]"
                          >
                            {t("老板例外放行", "Owner Override")}
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        <section className="rounded-2xl border border-[#ddd7ca] bg-white p-5 shadow-xs">
          <h2 className="font-serif text-lg text-[#143e34]">{t("历史质检记录", "QA Run History")} ({runs.length})</h2>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {runs.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRuns([r, ...runs.filter((x) => x.id !== r.id)])}
                className="rounded-xl border border-[#d6ddd9] bg-[#f8faf8] px-3.5 py-2 text-left hover:border-[#143e34]"
              >
                <div className="font-bold text-[#143e34]">
                  #{r.id} · {r.status}
                </div>
                <div className="text-[10px] text-[#7c8a84]">{new Date(r.createdAt).toLocaleString()}</div>
              </button>
            ))}
            {runs.length === 0 && <span className="text-[#7c8a84]">{t("尚无 QA 运行记录。", "No QA runs yet.")}</span>}
          </div>
        </section>
      </div>
    </main>
  );
}
