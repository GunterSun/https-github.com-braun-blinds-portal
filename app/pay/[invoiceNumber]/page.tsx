"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Invoice = {
  orderNumber: string;
  invoiceNumber: string;
  projectName: string;
  wholesaleTotal: number;
  paymentStatus: string;
  amountPaid: number;
  paymentCurrency: string;
  balanceDue: number;
  customerEmail: string;
  customerName: string;
  paidAt?: string | null;
};

const money = (amount: number, currency = "usd") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(Number(amount || 0));

export default function InvoicePaymentPage() {
  const params = useParams<{ invoiceNumber: string }>();
  const invoiceNumber = String(params?.invoiceNumber || "");
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    if (!invoiceNumber) return;
    fetch(`/api/invoices/${encodeURIComponent(invoiceNumber)}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load invoice");
        return data.invoice as Invoice;
      })
      .then(setInvoice)
      .catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)))
      .finally(() => setLoading(false));
  }, [invoiceNumber]);

  async function payByCard() {
    if (!invoice || invoice.balanceDue <= 0) return;
    setPaying(true);
    setError("");
    try {
      const response = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          invoiceNumber: invoice.invoiceNumber,
          amount: invoice.balanceDue,
          currency: invoice.paymentCurrency || "usd",
          customerEmail: invoice.customerEmail,
          customerName: invoice.customerName,
          description: `${invoice.projectName || invoice.orderNumber} / Balance due`,
          successUrl: `${window.location.origin}/payment/success?invoice=${encodeURIComponent(invoice.invoiceNumber)}`,
          cancelUrl: `${window.location.origin}/payment/cancelled?invoice=${encodeURIComponent(invoice.invoiceNumber)}`,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to create payment link");
      window.location.href = data.checkoutUrl;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setPaying(false);
    }
  }

  const copyVal = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(label);
      setTimeout(() => setCopied(""), 2400);
    } catch {
      // ignore
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-10 text-[#18352c]">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-[#ddd7ca] bg-white shadow-xl">
        <div className="bg-[#143e34] px-7 py-6 text-white">
          <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#ecd091]">
            BRAUN INTERNATIONAL, LLC · SECURE PAYMENT
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-serif text-3xl">Invoice #{invoiceNumber}</h1>
              {invoice && <p className="mt-0.5 text-xs text-[#cde0d8]">{invoice.projectName || `Order #${invoice.orderNumber}`}</p>}
            </div>
            {invoice && (
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  invoice.paymentStatus === "paid"
                    ? "bg-[#dff3e7] text-[#17603f]"
                    : invoice.paymentStatus === "partial"
                      ? "bg-[#e3effd] text-[#1d4e89]"
                      : "bg-[#fef3d6] text-[#8c6115]"
                }`}
              >
                {invoice.paymentStatus === "paid" ? "已结清 · PAID" : invoice.paymentStatus === "partial" ? "部分付款 · PARTIAL" : "待付款 · UNPAID"}
              </span>
            )}
          </div>
        </div>

        <div className="p-7">
          {loading ? (
            <p className="py-10 text-center text-sm text-[#64736c]">正在读取 Invoice… / Loading invoice…</p>
          ) : error && !invoice ? (
            <div className="rounded-xl border border-[#e7b7ab] bg-[#fdf0ec] p-4 text-xs font-semibold text-[#95392e]">{error}</div>
          ) : invoice ? (
            <div className="space-y-6">
              <dl className="divide-y divide-[#eeeae2] rounded-2xl border border-[#e6e1d7] bg-[#faf8f4] px-5 text-sm">
                <div className="flex justify-between py-3">
                  <dt className="text-[#64736c]">订单号 / Order #</dt>
                  <dd className="font-mono font-bold text-[#143e34]">{invoice.orderNumber}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-[#64736c]">客户 / Client</dt>
                  <dd className="font-semibold">{invoice.customerName || invoice.customerEmail}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-[#64736c]">Invoice 总额 / Total</dt>
                  <dd className="font-bold">{money(invoice.wholesaleTotal, invoice.paymentCurrency)}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-[#64736c]">已付款 / Paid</dt>
                  <dd className="font-semibold text-[#17603f]">{money(invoice.amountPaid, invoice.paymentCurrency)}</dd>
                </div>
                <div className="flex justify-between py-3.5 text-lg">
                  <dt className="font-bold text-[#143e34]">应付余额 / Balance Due</dt>
                  <dd className="font-serif font-bold text-[#143e34]">{money(invoice.balanceDue, invoice.paymentCurrency)}</dd>
                </div>
              </dl>

              {error && <div className="rounded-xl border border-[#e7b7ab] bg-[#fdf0ec] p-3 text-xs font-semibold text-[#95392e]">{error}</div>}

              {invoice.balanceDue > 0 ? (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => void payByCard()}
                    disabled={paying}
                    className="w-full rounded-xl bg-[#143e34] py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#1e5749] disabled:opacity-50"
                  >
                    {paying ? "正在进入安全结账… / Opening Stripe Checkout…" : `💳 信用卡在线支付 ${money(invoice.balanceDue, invoice.paymentCurrency)} / Pay by Card`}
                  </button>

                  <div className="rounded-2xl border border-[#e5decb] bg-[#fdfaf2] p-4 text-xs">
                    <div className="font-bold text-[#143e34]">🏦 免手续费转账方式 / Fee-Free Zelle or Check Payment</div>
                    <div className="mt-2 space-y-1.5 text-[#55665f]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>Zelle:</strong> <span className="font-mono text-[#143e34]">sundagang91709@gmail.com</span> (Braun International, LLC)
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyVal("sundagang91709@gmail.com", "已复制 Zelle 邮箱")}
                          className="rounded bg-[#eef5f1] px-2 py-0.5 text-[11px] font-bold text-[#143e34]"
                        >
                          复制 Zelle
                        </button>
                      </div>
                      <div>
                        <strong>Memo / 备注请填:</strong> <span className="font-mono">INV-{invoice.invoiceNumber}</span>
                      </div>
                      <div>
                        <strong>Check Payable To:</strong> Braun International, LLC · 2115 S. Hellman Ave, Unit E, Ontario, CA 91761
                      </div>
                    </div>
                    {copied && <div className="mt-2 text-[11px] font-bold text-[#17603f]">✓ {copied}</div>}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#b9d6c8] bg-[#e6f3ec] p-4 text-center text-sm font-bold text-[#17603f]">
                  ✓ 此 Invoice 已全额结清 / This invoice is paid in full.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ece8df] pt-4 text-xs">
                <button type="button" onClick={() => window.print()} className="rounded-lg border border-[#d6ddd9] px-3 py-1.5 font-semibold text-[#143e34]">
                  🖨 打印回执 / Print Receipt
                </button>
                <Link href="/customer-portal" className="font-bold text-[#143e34] hover:underline">
                  ← 返回客户门户 / Customer Portal
                </Link>
              </div>
              <p className="text-center text-[11px] text-[#737b76]">
                信用卡资料由 Stripe 加密处理，Braun Portal 不保存任何卡号。Questions? Call/Text (626) 658-5002.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
