"use client";

import { FormEvent, useEffect, useState } from "react";

type Quote = { id: number; quoteNumber: string; version: number; total: number; currency: string };
type Invoice = {
  id: number;
  invoiceNumber: string;
  status: string;
  currency: string;
  total: number;
  paid: number;
  balance: number;
  dueDate: string;
  transactions?: Array<{ id: number; type: string; status: string; amount: number; provider: string; receiptNumber?: string; occurredAt: string }>;
};
type Lang = "zh" | "en";

const labels: Record<string, [string, string]> = {
  credit: ["收款入账 (Zelle/Wire/Check)", "Payment / Credit"],
  adjustment: ["金额调整", "Adjustment"],
  refund: ["退款", "Refund"],
  reversal: ["撤销", "Reversal"],
  posted: ["已入账", "Posted"],
  failed: ["失败", "Failed"],
  reversed: ["已撤销", "Reversed"],
  refunded: ["已退款", "Refunded"],
  issued: ["已签发", "Issued"],
  partially_paid: ["已付部分定金", "Partially Paid"],
  paid: ["已全额付清", "Paid in Full"],
  overdue: ["已逾期", "Overdue"],
};

export default function BillingAdminPage() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [lang, setLang] = useState<Lang>("zh");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<"invoice" | "ledger" | null>(null);
  const [quoteVersionId, setQuote] = useState(0);
  const [dueDate, setDue] = useState(() => new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10));
  const [event, setEvent] = useState({ invoiceId: 0, transactionType: "credit", status: "posted", amount: 0, authoritativeReference: "" });

  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);
  const label = (value: string) => labels[value]?.[lang === "zh" ? 0 : 1] || value.replaceAll("_", " ");

  const load = () =>
    fetch("/api/v4/customer-billing", { cache: "no-store" })
      .then((r) => {
        if (r.status === 401) {
          location.href = "/login";
          return null;
        }
        return r.json();
      })
      .then((data) => {
        if (!data) return;
        setQuotes(data.signedQuotes || []);
        setInvoices(data.invoices || []);
        setQuote((current) => current || data.signedQuotes?.[0]?.id || 0);
        setEvent((current) => ({ ...current, invoiceId: current.invoiceId || data.invoices?.[0]?.id || 0 }));
      });

  useEffect(() => {
    void load();
  }, []);

  const issue = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy("invoice");
    setMessage("");
    try {
      const response = await fetch("/api/v4/customer-billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quoteVersionId, dueDate }),
      });
      const data = await response.json();
      setMessage(response.ok ? t(`✓ 正式账单 ${data.invoice.invoiceNumber} 已签发`, `${data.invoice.invoiceNumber} issued.`) : data.error || t("无法签发账单", "Unable to issue Invoice."));
      if (response.ok) await load();
    } finally {
      setBusy(null);
    }
  };

  const record = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy("ledger");
    setMessage("");
    try {
      const response = await fetch("/api/v4/customer-billing/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": `ledger-${crypto.randomUUID()}-${crypto.randomUUID()}` },
        body: JSON.stringify(event),
      });
      const data = await response.json();
      setMessage(response.ok ? t("✓ 收款/调整流水已入账并自动更新余额", "Ledger transaction posted.") : data.error || t("入账失败", "Unable to record event."));
      if (response.ok) {
        setEvent((prev) => ({ ...prev, amount: 0, authoritativeReference: "" }));
        await load();
      }
    } finally {
      setBusy(null);
    }
  };

  const totalBilled = invoices.reduce((s, i) => s + Number(i.total || 0), 0);
  const totalPaid = invoices.reduce((s, i) => s + Number(i.paid || 0), 0);
  const totalBalance = invoices.reduce((s, i) => s + Number(i.balance || 0), 0);

  return (
    <main className="min-h-screen bg-[#f3f0e9] px-4 py-6 text-[#20372f] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · BILLING ADMIN
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("客户账单与收款核销中心", "Customer Billing & Payments")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t("从已签署报价一键签发不可变正式账单；支持录入 Zelle / Chase Wire / 支票入账与退款凭证。", "Issue immutable Invoices from signed Quotes and post Zelle, Wire, Check, or Refund transactions.")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLang(lang === "zh" ? "en" : "zh")}
            className="rounded-lg border border-white/25 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            {lang === "zh" ? "English" : "中文"}
          </button>
        </header>

        {/* KPIs */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#ddd7ca] bg-white p-4">
            <div className="text-[11px] text-[#6d7b75]">{t("已签发账单总额", "Total Billed")}</div>
            <div className="mt-1 font-serif text-2xl text-[#143e34]">${totalBilled.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
          </div>
          <div className="rounded-2xl border border-[#ddd7ca] bg-white p-4">
            <div className="text-[11px] text-[#6d7b75]">{t("累计已收金额", "Total Collected")}</div>
            <div className="mt-1 font-serif text-2xl text-[#1c6b4e]">${totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
          </div>
          <div className="rounded-2xl border border-[#ddd7ca] bg-white p-4">
            <div className="text-[11px] text-[#6d7b75]">{t("待收应收余额", "Outstanding Balance")}</div>
            <div className="mt-1 font-serif text-2xl text-[#b45439]">${totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={issue} className="space-y-3 rounded-2xl border border-[#ddd7ca] bg-white p-5 text-xs shadow-xs">
            <h2 className="font-serif text-xl text-[#143e34]">📄 {t("从已签报价签发正式账单", "Issue Invoice from Signed Quote")}</h2>
            <label className="block font-bold">
              {t("已签署报价单", "Signed Quote")}
              <select required value={quoteVersionId} onChange={(e) => setQuote(+e.target.value)} className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5 font-normal">
                <option value={0}>{t("请选择已签报价...", "Select signed quote...")}</option>
                {quotes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.quoteNumber} V{q.version} · {q.currency} {q.total.toFixed(2)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block font-bold">
              {t("账单到期日", "Due Date")}
              <input required type="date" value={dueDate} onChange={(e) => setDue(e.target.value)} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2.5 font-normal" />
            </label>
            <button disabled={busy !== null || !quoteVersionId} className="w-full rounded-xl bg-[#143e34] py-2.5 font-bold text-white disabled:opacity-45">
              {busy === "invoice" ? t("正在签发…", "Issuing…") : t("签发不可变正式账单", "Issue Official Invoice")}
            </button>
          </form>

          <form onSubmit={record} className="space-y-3 rounded-2xl border border-[#ddd7ca] bg-white p-5 text-xs shadow-xs">
            <h2 className="font-serif text-xl text-[#143e34]">💳 {t("登记银行 / Zelle 收款或退款", "Post Payment / Refund Transaction")}</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="col-span-2 font-bold">
                {t("对应账单", "Invoice")}
                <select required value={event.invoiceId} onChange={(e) => setEvent({ ...event, invoiceId: +e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal">
                  <option value={0}>{t("选择账单...", "Select invoice...")}</option>
                  {invoices.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.invoiceNumber} · {t("余额", "Bal")} {i.currency} {i.balance.toFixed(2)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-bold">
                {t("业务类型", "Type")}
                <select value={event.transactionType} onChange={(e) => setEvent({ ...event, transactionType: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal">
                  {["credit", "adjustment", "refund", "reversal"].map((x) => (
                    <option value={x} key={x}>
                      {label(x)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-bold">
                {t("金额 (USD)", "Amount")}
                <input min="0.01" step="0.01" required type="number" value={event.amount || ""} onChange={(e) => setEvent({ ...event, amount: +e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
              </label>
              <label className="col-span-2 font-bold">
                {t("银行 / Zelle / 支票凭证号 *", "Authoritative Reference # *")}
                <input required placeholder="例如 ZELLE-20261127 / CHASE-WIRE-..." value={event.authoritativeReference} onChange={(e) => setEvent({ ...event, authoritativeReference: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
              </label>
            </div>
            <button disabled={busy !== null || !event.invoiceId} className="w-full rounded-xl bg-[#d6aa58] py-2.5 font-bold text-[#143e34] disabled:opacity-45">
              {busy === "ledger" ? t("正在入账…", "Posting…") : t("确认入账并更新余额", "Post Transaction")}
            </button>
          </form>
        </div>

        {message && <div className="rounded-xl border border-[#b9dcc9] bg-[#eaf2ed] px-4 py-3 text-xs font-semibold text-[#17603f]">{message}</div>}

        {/* Invoices History */}
        <section className="overflow-hidden rounded-2xl border border-[#ddd7ca] bg-white shadow-xs">
          <div className="border-b border-[#e8e5de] bg-[#f8faf8] px-5 py-3.5 font-serif text-lg text-[#143e34]">
            {t(`已签发正式账单与收据流水 (${invoices.length})`, `Issued Invoices & Receipts (${invoices.length})`)}
          </div>
          <div className="divide-y divide-[#edf1ee] text-xs">
            {invoices.map((i) => (
              <div key={i.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-sm font-bold text-[#143e34]">{i.invoiceNumber}</span>
                    <span className="ml-2 rounded-full bg-[#e8f2ee] px-2.5 py-0.5 text-[10px] font-bold text-[#1b5a47]">{label(i.status)}</span>
                    <span className="ml-2 text-[11px] text-[#7c8a84]">{t("到期", "Due")} {i.dueDate}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span>{t("总额", "Total")}: <strong>${i.total.toFixed(2)}</strong></span>
                    <span className="text-[#1c6b4e]">{t("已付", "Paid")}: <strong>${i.paid.toFixed(2)}</strong></span>
                    <span className="font-bold text-[#b45439]">{t("余额", "Bal")}: ${i.balance.toFixed(2)}</span>
                  </div>
                </div>
                {i.transactions && i.transactions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {i.transactions.map((tx) => (
                      <span key={tx.id} className="rounded-lg bg-[#f4f7f5] px-2.5 py-1 font-mono text-[11px] text-[#354c43]">
                        ✓ {tx.receiptNumber || `TX-${tx.id}`} · {tx.type} ${Number(tx.amount).toFixed(2)} ({tx.occurredAt.slice(0, 10)})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {!invoices.length && <div className="p-8 text-center text-[#7c8a84]">{t("暂无正式账单", "No invoices yet.")}</div>}
          </div>
        </section>
      </div>
    </main>
  );
}
