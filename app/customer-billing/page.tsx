"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Transaction = {
  id: number;
  type: string;
  status: string;
  amount: number;
  currency: string;
  provider: string;
  receiptNumber: string | null;
  occurredAt: string;
};

type Invoice = {
  id: number;
  invoiceNumber: string;
  version: number;
  status: string;
  currency: string;
  total: number;
  depositRequired: number;
  paid: number;
  balance: number;
  dueDate: string;
  issuedAt: string;
  documentSha256: string;
  transactions: Transaction[];
};

type Lang = "zh" | "en";

const labels: Record<string, [string, string]> = {
  issued: ["已签发", "Issued"],
  partially_paid: ["部分付款", "Partially Paid"],
  paid: ["已付清", "Paid in Full"],
  overdue: ["已逾期", "Overdue"],
  pending: ["处理中", "Pending"],
  posted: ["已入账", "Posted"],
  failed: ["失败", "Failed"],
  reversed: ["已撤销", "Reversed"],
  refunded: ["已退款", "Refunded"],
  payment: ["付款", "Payment"],
  credit: ["收款入账", "Credit"],
  adjustment: ["金额调整", "Adjustment"],
  refund: ["退款", "Refund"],
  reversal: ["撤销", "Reversal"],
};

export default function CustomerBillingPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [lang, setLang] = useState<Lang>("zh");
  const [message, setMessage] = useState("");
  const [paying, setPaying] = useState<number | null>(null);

  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);
  const label = (value: string) => labels[value]?.[lang === "zh" ? 0 : 1] || value.replaceAll("_", " ");

  const load = () =>
    fetch("/api/v4/customer-billing", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setInvoices(data.invoices || []));

  useEffect(() => {
    void load();
  }, []);

  const pay = async (invoice: Invoice, amount: number) => {
    if (paying !== null) return;
    setPaying(invoice.id);
    setMessage("");
    try {
      const response = await fetch("/api/v4/customer-billing/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `checkout-${crypto.randomUUID()}-${crypto.randomUUID()}`,
        },
        body: JSON.stringify({ invoiceId: invoice.id, amount }),
      });
      const data = await response.json();
      if (response.ok && data.checkoutUrl) window.location.assign(data.checkoutUrl);
      else setMessage(data.error || t("无法建立在线付款链接，您也可通过下方 Zelle / 支票付款。", "Unable to start online checkout; Zelle & Check options are listed below."));
    } finally {
      setPaying(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] print:bg-white print:p-0 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm print:bg-white print:p-0 print:text-[#143e34]">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · CLIENT BILLING
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("正式账单、在线付款与收据", "Invoices, Payments & Receipts")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8] print:text-[#55665f]">
              {t("仅显示经财务或支付通道确认入账的正式收据；USD 与 CNY 账目严格独立。", "Only verified posted payments count toward paid balances. USD and CNY are kept strictly separate.")}
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold print:hidden">
            <button
              type="button"
              onClick={() => setLang(lang === "zh" ? "en" : "zh")}
              className="rounded-xl border border-white/25 px-3.5 py-2 text-white hover:bg-white/10"
            >
              {lang === "zh" ? "English" : "中文"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34] hover:bg-[#e5be6d]"
            >
              🖨 {t("打印 / 保存 PDF", "Print / Save PDF")}
            </button>
            <Link
              href="/customer-portal"
              className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white hover:bg-white/20"
            >
              ← {t("返回房产门户", "Properties")}
            </Link>
          </nav>
        </header>

        {/* Zelle & Check Direct Payment Notice */}
        <section className="rounded-2xl border border-[#e6d5a9] bg-[#fdfaf1] p-4 text-xs text-[#6d5014]">
          <div className="font-bold">💳 {t("零手续费付款方式：Zelle / 支票 / 银行转账", "Zero-Fee Direct Payment: Zelle / Check / Wire")}</div>
          <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <strong>Zelle:</strong> <span className="font-mono">sundagang91709@gmail.com</span> (Braun International, LLC)
            </span>
            <span>
              <strong>{t("支票抬头", "Check Payable To")}:</strong> Braun International, LLC · 2115 S. Hellman Ave, Unit E, Ontario, CA 91761
            </span>
          </div>
        </section>

        {message && (
          <div role="alert" className="rounded-xl border border-[#e7b7ab] bg-[#fdf0ec] px-4 py-3 text-xs font-semibold text-[#95392e] print:hidden">
            ⚠ {message}
          </div>
        )}

        {!invoices.length && (
          <section className="rounded-2xl border border-[#ddd7ca] bg-white p-10 text-center text-sm text-[#64736c]">
            {t("尚无已签发正式账单。", "No issued Invoices yet.")}
          </section>
        )}

        {invoices.map((invoice) => (
          <section key={invoice.id} className="space-y-4 rounded-2xl border border-[#ddd7ca] bg-white p-6 shadow-xs print:border-0 print:px-0">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf1ee] pb-4">
              <div>
                <div className="font-mono text-[11px] text-[#7a8780]">
                  {invoice.invoiceNumber} · V{invoice.version} · SHA {invoice.documentSha256.slice(0, 12)}…
                </div>
                <h2 className="mt-1 font-serif text-2xl text-[#143e34]">{label(invoice.status)}</h2>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-[#7a8780]">{t("待付余额", "Balance Due")}</div>
                <div className={`font-serif text-2xl font-bold ${invoice.balance > 0 ? "text-[#b45439]" : "text-[#17603f]"}`}>
                  {invoice.currency} {invoice.balance.toFixed(2)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <div className="rounded-xl bg-[#f4f7f5] p-3 text-xs">
                <div className="text-[#6d7b75]">{t("账单总额", "Total")}</div>
                <div className="mt-1 font-bold text-[#143e34]">{invoice.currency} {invoice.total.toFixed(2)}</div>
              </div>
              <div className="rounded-xl bg-[#f4f7f5] p-3 text-xs">
                <div className="text-[#6d7b75]">{t("所需订金", "Deposit")}</div>
                <div className="mt-1 font-bold text-[#143e34]">{invoice.currency} {invoice.depositRequired.toFixed(2)}</div>
              </div>
              <div className="rounded-xl bg-[#e9f5ee] p-3 text-xs">
                <div className="text-[#3f6b56]">{t("已入账付款", "Posted Paid")}</div>
                <div className="mt-1 font-bold text-[#17603f]">{invoice.currency} {invoice.paid.toFixed(2)}</div>
              </div>
              <div className="rounded-xl bg-[#fdf3f0] p-3 text-xs">
                <div className="text-[#9b5b47]">{t("待付余额", "Balance")}</div>
                <div className="mt-1 font-bold text-[#b45439]">{invoice.currency} {invoice.balance.toFixed(2)}</div>
              </div>
              <div className="rounded-xl bg-[#f4f7f5] p-3 text-xs">
                <div className="text-[#6d7b75]">{t("到期日", "Due Date")}</div>
                <div className="mt-1 font-bold text-[#143e34]">{invoice.dueDate}</div>
              </div>
            </div>

            {invoice.balance > 0 && (
              <div className="flex flex-wrap gap-2 print:hidden">
                <button
                  type="button"
                  disabled={paying !== null}
                  onClick={() => void pay(invoice, Math.min(invoice.depositRequired || invoice.balance, invoice.balance))}
                  className="rounded-xl bg-[#143e34] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
                >
                  {paying === invoice.id ? t("正在连接…", "Connecting…") : t("在线支付订金 / 下一笔金额", "Pay Deposit / Next Amount")}
                </button>
                <button
                  type="button"
                  disabled={paying !== null}
                  onClick={() => void pay(invoice, invoice.balance)}
                  className="rounded-xl bg-[#d6aa58] px-4 py-2.5 text-xs font-bold text-[#143e34] hover:bg-[#e5be6d] disabled:opacity-45"
                >
                  {t("在线付清全部余额", "Pay Full Balance")}
                </button>
              </div>
            )}

            <div className="border-t border-[#edf1ee] pt-4">
              <h3 className="font-serif text-lg text-[#143e34]">{t("付款与调整收据记录", "Payment & Adjustment Ledger")}</h3>
              {!invoice.transactions.length ? (
                <p className="mt-2 text-xs text-[#7c8a84]">{t("尚无已入账交易。", "No posted transactions yet.")}</p>
              ) : (
                <div className="mt-2 divide-y divide-[#edf1ee] text-xs">
                  {invoice.transactions.map((tx) => (
                    <div key={tx.id} className="grid gap-2 py-2.5 sm:grid-cols-6 sm:items-center">
                      <span className="font-semibold text-[#143e34]">{label(tx.type)}</span>
                      <span className="font-bold uppercase text-[#17603f]">{label(tx.status)}</span>
                      <span className="font-mono font-bold">{tx.currency} {tx.amount.toFixed(2)}</span>
                      <span className="text-[#5e6e67]">{tx.provider}</span>
                      <code className="rounded bg-[#f4f7f5] px-2 py-0.5 text-[11px]">{tx.receiptNumber || t("收据待生成", "Pending")}</code>
                      <time className="text-[#7c8a84]">{new Date(tx.occurredAt).toLocaleString(lang === "zh" ? "zh-CN" : "en-US")}</time>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
