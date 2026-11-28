"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Invoice = {
  orderNumber: string;
  invoiceNumber: string;
  externalPrefix?: string;
  orderType?: "retail" | "wholesale";
  projectName: string;
  projectAddress?: string;
  wholesaleTotal: number;
  depositRequired?: number;
  paymentStatus: string;
  amountPaid: number;
  paymentCurrency: string;
  balanceDue: number;
  itemCount?: number;
  customerEmail: string;
  customerName: string;
  paidAt?: string | null;
  signature?: {
    signerName: string;
    verificationCode: string;
    signedAtUtc: string;
  } | null;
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
  const [payOption, setPayOption] = useState<"deposit" | "full">("full");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    if (!invoiceNumber) return;
    fetch(`/api/invoices/${encodeURIComponent(invoiceNumber)}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load invoice");
        const inv = data.invoice as Invoice;
        if (Number(inv.amountPaid || 0) <= 0.01 && Number(inv.balanceDue || 0) > 0) {
          setPayOption("deposit");
        }
        return inv;
      })
      .then(setInvoice)
      .catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)))
      .finally(() => setLoading(false));
  }, [invoiceNumber]);

  const canChooseDeposit = Boolean(invoice && Number(invoice.amountPaid || 0) <= 0.01 && Number(invoice.balanceDue || 0) > 0);
  const depositAmount = invoice ? Number(invoice.depositRequired ?? Math.round(Number(invoice.wholesaleTotal || 0) * 50) / 100) : 0;
  const activePayAmount = invoice
    ? canChooseDeposit && payOption === "deposit"
      ? depositAmount
      : Number(invoice.balanceDue || 0)
    : 0;

  async function payByCard() {
    if (!invoice || activePayAmount <= 0) return;
    setPaying(true);
    setError("");
    try {
      const response = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          invoiceNumber: invoice.invoiceNumber,
          amount: activePayAmount,
          currency: invoice.paymentCurrency || "usd",
          customerEmail: invoice.customerEmail,
          customerName: invoice.customerName,
          description: `${invoice.projectName || invoice.orderNumber} / ${canChooseDeposit && payOption === "deposit" ? "50% Deposit" : "Balance Due"}`,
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

  const isWholesale = invoice?.orderType === "wholesale" || invoice?.externalPrefix?.toUpperCase() === "WH";

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-10 text-[#18352c]">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-[#ddd7ca] bg-white shadow-xl">
        <div className="bg-[#143e34] px-7 py-6 text-white">
          <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#ecd091]">
            BRAUN INTERNATIONAL, LLC · {isWholesale ? "WHOLESALE PAYMENT · 批发付款" : "RETAIL PAYMENT · 零售付款"}
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-serif text-3xl">
                Invoice #{invoice?.externalPrefix ? `${invoice.externalPrefix}-` : ""}
                {invoiceNumber}
              </h1>
              {invoice && (
                <p className="mt-0.5 text-xs text-[#cde0d8]">
                  {invoice.projectName || `Order #${invoice.orderNumber}`}
                  {invoice.itemCount ? ` · ${invoice.itemCount} 套窗帘` : ""}
                </p>
              )}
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
            <div className="space-y-5">
              {invoice.signature && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#b9dec9] bg-[#eef8f2] px-4 py-3 text-xs text-[#154d35]">
                  <span className="font-bold">
                    ✓ 客户已完成电子签署 / E-Signed by {invoice.signature.signerName}
                  </span>
                  <span className="font-mono text-[11px]">
                    Code: {invoice.signature.verificationCode}
                  </span>
                </div>
              )}

              <dl className="divide-y divide-[#eeeae2] rounded-2xl border border-[#e6e1d7] bg-[#faf8f4] px-5 text-sm">
                <div className="flex justify-between py-3">
                  <dt className="text-[#64736c]">订单号 / Order #</dt>
                  <dd className="font-mono font-bold text-[#143e34]">
                    {invoice.externalPrefix ? `${invoice.externalPrefix}-` : ""}
                    {invoice.orderNumber}
                  </dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-[#64736c]">客户 / Client</dt>
                  <dd className="font-semibold">{invoice.customerName || invoice.customerEmail}</dd>
                </div>
                {invoice.projectAddress && (
                  <div className="flex justify-between gap-4 py-3 text-xs">
                    <dt className="text-[#64736c]">项目地址 / Site</dt>
                    <dd className="text-right font-medium">{invoice.projectAddress}</dd>
                  </div>
                )}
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
                  {canChooseDeposit && (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setPayOption("deposit")}
                        className={`rounded-xl border p-3 text-left transition ${
                          payOption === "deposit"
                            ? "border-[#143e34] bg-[#eef6f2] ring-1 ring-[#143e34]"
                            : "border-[#d6ddd9] bg-white hover:bg-[#fafbfa]"
                        }`}
                      >
                        <div className="font-bold text-[#143e34]">50% 生产定金 / 50% Deposit</div>
                        <div className="mt-0.5 font-mono text-sm font-bold text-[#17603f]">
                          {money(depositAmount, invoice.paymentCurrency)}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayOption("full")}
                        className={`rounded-xl border p-3 text-left transition ${
                          payOption === "full"
                            ? "border-[#143e34] bg-[#eef6f2] ring-1 ring-[#143e34]"
                            : "border-[#d6ddd9] bg-white hover:bg-[#fafbfa]"
                        }`}
                      >
                        <div className="font-bold text-[#143e34]">全额付清 / Pay in Full</div>
                        <div className="mt-0.5 font-mono text-sm font-bold text-[#143e34]">
                          {money(invoice.balanceDue, invoice.paymentCurrency)}
                        </div>
                      </button>
                    </div>
                  )}

                  <div className="rounded-2xl border border-[#e5decb] bg-[#fdfaf2] p-4 text-xs">
                    <div className="font-bold text-[#143e34]">🏦 推荐：免手续费 Zelle / 支票转账 / Fee-Free Zelle or Check</div>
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
                        <strong>本次转账金额 / Amount:</strong>{" "}
                        <span className="font-mono font-bold text-[#143e34]">{money(activePayAmount, invoice.paymentCurrency)}</span>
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

                  <button
                    type="button"
                    onClick={() => void payByCard()}
                    disabled={paying}
                    className="w-full rounded-xl bg-[#143e34] py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#1e5749] disabled:opacity-50"
                  >
                    {paying
                      ? "正在进入安全结账… / Opening Stripe Checkout…"
                      : `💳 信用卡在线支付 ${money(activePayAmount, invoice.paymentCurrency)} / Pay by Card`}
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#b9d6c8] bg-[#e6f3ec] p-4 text-center text-sm font-bold text-[#17603f]">
                  ✓ 此 Invoice 已全额结清 / This invoice is paid in full.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ece8df] pt-4 text-xs print:hidden">
                <button type="button" onClick={() => window.print()} className="rounded-lg border border-[#d6ddd9] px-3 py-1.5 font-semibold text-[#143e34]">
                  🖨 打印回执 / Print Receipt
                </button>
                <Link href="/customer-portal" className="font-bold text-[#143e34] hover:underline">
                  ← 返回客户门户 / Customer Portal
                </Link>
              </div>
              <p className="text-center text-[11px] text-[#737b76]">
                Questions? Call/Text (626) 658-5002 · Braun International, LLC (Ontario, CA)
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
