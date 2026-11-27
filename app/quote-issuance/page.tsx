"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type Handoff = {
  id: number;
  revision: number;
  source?: {
    property?: { name?: string };
    room?: { name?: string };
    window?: { code?: string; room?: string; product?: string };
    design?: { version?: number; combinationType?: string };
  };
};

type Quote = { id: number; quoteNumber: string; version: number; status: string; total: number; currency: string; shippingFee: number };
type Lang = "zh" | "en";

const moneyFields = [
  ["subtotal", "产品小计 ($)", "Product subtotal"],
  ["discountAmount", "折扣金额 ($)", "Discount amount"],
  ["taxAmount", "税额 ($)", "Tax amount"],
  ["installationFee", "安装费 ($)", "Installation fee"],
  ["shippingFee", "跨境运输费 ($)", "Shipping fee"],
  ["depositRequired", "所需定金 ($)", "Required deposit"],
] as const;

const statusLabel = (status: string, lang: Lang) => {
  const labels: Record<string, [string, string]> = {
    draft: ["草稿", "Draft"],
    issued: ["已签发", "Issued"],
    option_selected: ["客户已选配置", "Option Selected"],
    signed: ["客户已签署", "Signed"],
    declined: ["已拒绝", "Declined"],
    expired: ["已过期", "Expired"],
  };
  return labels[status]?.[lang === "zh" ? 0 : 1] || status;
};

export default function QuoteIssuancePage() {
  const [handoffs, setHandoffs] = useState<Handoff[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [lang, setLang] = useState<Lang>("zh");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(() => ({
    handoffId: 0,
    currency: "USD",
    subtotal: 0,
    discountAmount: 0,
    taxAmount: 0,
    installationFee: 0,
    shippingFee: 0,
    depositRequired: 0,
    validUntil: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    terms: "Valid for 30 days. 50% deposit required before Guangzhou factory production.",
    renderingUrls: "",
    options: "",
  }));

  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);
  const load = () =>
    fetch("/api/v4/customer-quotes", { cache: "no-store" })
      .then((r) => {
        if (r.status === 401) {
          location.href = "/login";
          return null;
        }
        return r.json();
      })
      .then((data) => {
        if (!data) return;
        setHandoffs(data.handoffs || []);
        setQuotes(data.quotes || []);
        setForm((current) => ({ ...current, handoffId: current.handoffId || data.handoffs?.[0]?.id || 0 }));
      });

  useEffect(() => {
    void load();
  }, []);

  const computedTotal = Math.max(
    0,
    Math.round((form.subtotal - form.discountAmount + form.taxAmount + form.installationFee + form.shippingFee) * 100) / 100,
  );

  const issue = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    let options: unknown[] = [];
    try {
      options = form.options.trim() ? JSON.parse(form.options) : [];
    } catch {
      setMessage(t("配置选项必须是有效 JSON。", "Options must be valid JSON."));
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/v4/customer-quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          renderingUrls: form.renderingUrls
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean),
          options,
        }),
      });
      const data = await response.json();
      setMessage(
        response.ok
          ? t(`✓ 正式报价单 ${data.quote.quoteNumber} V${data.quote.version} 已签发`, `${data.quote.quoteNumber} V${data.quote.version} issued.`)
          : data.error || t("签发失败。", "Unable to issue Quote."),
      );
      if (response.ok) await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f3f0e9] px-4 py-6 text-[#20372f] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · QUOTE ISSUANCE
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("客户正式报价签发中心", "Issue Customer Quote")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t("从已锁定测量快照签发不可变正式报价单，产品、税费、安装与跨境运费分项清晰透明。", "Create customer-visible versioned quotes with separated product, tax, install & shipping fees.")}
            </p>
          </div>
          <div className="flex gap-2 text-xs">
            <button type="button" onClick={() => setLang(lang === "zh" ? "en" : "zh")} className="rounded-lg border border-white/25 px-3 py-2 font-semibold text-white">
              {lang === "zh" ? "English" : "中文"}
            </button>
            <Link href="/workflow-handoff" className="rounded-lg bg-[#d6aa58] px-3.5 py-2 font-bold text-[#143e34]">
              {t("业务交接 →", "Handoff →")}
            </Link>
          </div>
        </header>

        <form onSubmit={issue} className="space-y-4 rounded-2xl border border-[#ddd7ca] bg-white p-6 text-xs shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl text-[#143e34]">{t("新建不可变报价版本", "New Immutable Quote Version")}</h2>
            <div className="rounded-xl bg-[#eef5f1] px-4 py-2 font-mono text-sm font-bold text-[#143e34]">
              {t("预计总价：", "Computed Total: ")}
              {form.currency} {computedTotal.toFixed(2)}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="font-bold sm:col-span-2">
              {t("权威测量快照 (Handoff)", "Authoritative Handoff Source")}
              <select
                required
                value={form.handoffId}
                onChange={(e) => setForm({ ...form, handoffId: +e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5 font-normal"
              >
                <option value={0}>{t("请选择 Handoff 快照...", "Select Handoff...")}</option>
                {handoffs.map((h) => (
                  <option value={h.id} key={h.id}>
                    #{h.id} · {h.source?.property?.name || "Property"} · {h.source?.room?.name || h.source?.window?.room || "Room"}/{h.source?.window?.code || "Window"} · R{h.revision}
                  </option>
                ))}
              </select>
            </label>
            <label className="font-bold">
              {t("币种 / 有效期", "Currency & Valid Until")}
              <div className="mt-1 flex gap-2">
                <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="w-24 rounded-xl border border-[#cfd7d2] bg-white px-2 py-2.5 font-normal">
                  <option>USD</option>
                  <option>CNY</option>
                </select>
                <input type="date" required value={form.validUntil} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} className="flex-1 rounded-xl border border-[#cfd7d2] px-2.5 py-2.5 font-normal" />
              </div>
            </label>

            {moneyFields.map(([key, zh, en]) => (
              <label key={key} className="font-bold">
                {t(zh, en)}
                <input
                  min="0"
                  step="0.01"
                  type="number"
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: +e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
            ))}

            <label className="font-bold sm:col-span-3">
              {t("客户条款说明", "Customer Terms")}
              <textarea
                rows={2}
                value={form.terms}
                onChange={(e) => setForm({ ...form, terms: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button disabled={busy || !form.handoffId} className="rounded-xl bg-[#143e34] px-6 py-2.5 font-bold text-white hover:bg-[#1e5749] disabled:opacity-45">
              {busy ? t("正在签发…", "Issuing…") : t("签发正式客户报价", "Issue Official Quote")}
            </button>
          </div>
        </form>

        {message && <div className="rounded-xl border border-[#b9dcc9] bg-[#eaf2ed] px-4 py-3 text-xs font-semibold text-[#17603f]">{message}</div>}

        <section className="overflow-hidden rounded-2xl border border-[#ddd7ca] bg-white shadow-xs">
          <div className="border-b border-[#e8e5de] bg-[#f8faf8] px-5 py-3.5 font-serif text-lg text-[#143e34]">
            {t(`已签发报价单历史 (${quotes.length})`, `Issued Quotes (${quotes.length})`)}
          </div>
          <div className="divide-y divide-[#edf1ee] text-xs">
            {quotes.map((q) => (
              <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div>
                  <span className="font-mono font-bold text-[#143e34]">{q.quoteNumber} · V{q.version}</span>
                  <span className="ml-2 rounded-full bg-[#e8f2ee] px-2.5 py-0.5 text-[10px] font-bold text-[#1b5a47]">{statusLabel(q.status, lang)}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-[#64736c]">{t("运费", "Shipping")}: {q.currency} {(q.shippingFee ?? 0).toFixed(2)}</span>
                  <strong className="font-mono text-sm text-[#143e34]">{q.currency} {q.total.toFixed(2)}</strong>
                </div>
              </div>
            ))}
            {!quotes.length && <div className="p-8 text-center text-[#7c8a84]">{t("尚无已签发报价", "No quotes issued yet.")}</div>}
          </div>
        </section>
      </div>
    </main>
  );
}
