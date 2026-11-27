"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { paymentBadge } from "@/lib/erp-ui-helpers";

type SignatureRequest = {
  id: number;
  status: string;
  signerEmail: string;
  expiresAt: string;
  viewedAt: string | null;
  signedAt: string | null;
  declinedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

type Invoice = {
  id: number;
  orderNumber: string;
  invoiceNumber: string;
  customerEmail: string;
  projectName: string;
  wholesaleTotal: number;
  paymentCurrency: string;
  paymentStatus: string;
  amountPaid: number;
  confirmedAt: string | null;
  signatureRequest: SignatureRequest | null;
};

type LinkRecord = { url: string; requestId: number };

const statusText: Record<string, { label: string; cls: string }> = {
  pending: { label: "等待客户查看", cls: "bg-[#fef3d6] text-[#8c6115]" },
  viewed: { label: "客户已查看", cls: "bg-[#e3effd] text-[#1d4e89]" },
  signed: { label: "已签署 ✓", cls: "bg-[#dff3e7] text-[#17603f]" },
  declined: { label: "客户已拒签", cls: "bg-[#fbece8] text-[#9e3622]" },
  expired: { label: "已过期", cls: "bg-[#f1ece8] text-[#7a4b3a]" },
  revoked: { label: "已撤销", cls: "bg-[#f1ece8] text-[#7a4b3a]" },
};

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [working, setWorking] = useState<string | null>(null);
  const [links, setLinks] = useState<Record<string, LinkRecord>>({});
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v4/invoices", { cache: "no-store" });
      if (response.status === 401) {
        location.href = "/login";
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "无法读取 Invoice");
      setInvoices(data.invoices || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "无法读取 Invoice");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return invoices;
    return invoices.filter((invoice) =>
      [invoice.invoiceNumber, invoice.orderNumber, invoice.customerEmail, invoice.projectName].some((field) =>
        String(field || "")
          .toLowerCase()
          .includes(value),
      ),
    );
  }, [invoices, query]);

  const stats = useMemo(() => {
    const total = invoices.reduce((s, i) => s + Number(i.wholesaleTotal || 0), 0);
    const paid = invoices.reduce((s, i) => s + Number(i.amountPaid || 0), 0);
    const signedCount = invoices.filter((i) => i.signatureRequest?.status === "signed").length;
    return { total, paid, balance: Math.max(0, total - paid), signedCount };
  }, [invoices]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(label);
    } catch {
      setError("浏览器无法自动复制，请手动复制链接");
    }
  };

  const requestSignature = async (invoice: Invoice) => {
    setWorking(invoice.invoiceNumber);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/v4/invoices/${encodeURIComponent(invoice.invoiceNumber)}/signature-requests`, {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "无法创建签名请求");
      const url = new URL(data.signaturePath, location.origin).toString();
      setLinks((current) => ({ ...current, [invoice.invoiceNumber]: { url, requestId: data.request.id } }));
      await copyText(url, `Invoice ${invoice.invoiceNumber} 电子签名链接已生成并复制`);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "无法创建签名请求");
    } finally {
      setWorking(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · INVOICE &amp; E-SIGNATURE CONTROL
            </div>
            <h1 className="mt-1 font-serif text-3xl">Invoice 账单、在线收款与客户电子签名</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              从真实订单读取五位数 Invoice，一键生成客户电子签名链接与在线支付链接，实时追踪签署和回款状态。
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-white hover:bg-white/20"
            >
              ↻ 刷新状态
            </button>
            <Link href="/billing-admin" className="rounded-lg bg-[#d6aa58] px-4 py-2 text-[#143e34] hover:bg-[#e5bc6f]">
              收款与财务管理 →
            </Link>
          </div>
        </header>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#ded9ce] bg-white p-4 shadow-xs">
            <div className="text-[11px] font-semibold text-[#64736c]">Invoice 总数 / 已签署</div>
            <div className="mt-1 font-serif text-2xl font-bold text-[#143e34]">
              {invoices.length} <span className="text-sm font-normal text-[#17603f]">({stats.signedCount} 已签)</span>
            </div>
          </div>
          <div className="rounded-2xl border border-[#ded9ce] bg-white p-4 shadow-xs">
            <div className="text-[11px] font-semibold text-[#64736c]">账单总额</div>
            <div className="mt-1 font-serif text-2xl font-bold text-[#143e34]">${stats.total.toLocaleString("en-US", { minimumFractionDigits: 2 })}</div>
          </div>
          <div className="rounded-2xl border border-[#ded9ce] bg-white p-4 shadow-xs">
            <div className="text-[11px] font-semibold text-[#64736c]">累计已收款</div>
            <div className="mt-1 font-serif text-2xl font-bold text-[#17603f]">${stats.paid.toLocaleString("en-US", { minimumFractionDigits: 2 })}</div>
          </div>
          <div className="rounded-2xl border border-[#ded9ce] bg-white p-4 shadow-xs">
            <div className="text-[11px] font-semibold text-[#64736c]">应收未付余额</div>
            <div className="mt-1 font-serif text-2xl font-bold text-[#9e3622]">${stats.balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}</div>
          </div>
        </div>

        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#ded9ce] bg-white p-4 shadow-xs">
          <input
            aria-label="搜索 Invoice"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索 Invoice 号、订单号、客户邮箱或项目名..."
            className="min-w-[240px] flex-1 rounded-xl border border-[#cfd7d2] px-3.5 py-2 text-xs outline-none focus:border-[#143e34]"
          />
          <span className="text-xs font-bold text-[#143e34]">共 {filtered.length} 条记录</span>
        </section>

        {message && (
          <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-2.5 text-xs font-semibold text-[#16593f]" role="status">
            ✓ {message}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-[#e7b7ab] bg-[#fdf0ec] px-4 py-2.5 text-xs font-semibold text-[#95392e]" role="alert">
            ⚠ {error}
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-[#ded9ce] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e5e0d5] bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#64736c]">
                  <th className="px-4 py-3">Invoice / 订单</th>
                  <th className="px-4 py-3">客户 / 项目</th>
                  <th className="px-4 py-3">金额与付款状态</th>
                  <th className="px-4 py-3">电子签名状态</th>
                  <th className="px-4 py-3">快捷操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {filtered.map((invoice) => {
                  const request = invoice.signatureRequest;
                  const record = links[invoice.invoiceNumber];
                  const active = request && ["pending", "viewed"].includes(request.status);
                  const payBadge = paymentBadge(invoice.paymentStatus);
                  const sigBadge = request ? statusText[request.status] || { label: request.status, cls: "bg-[#eef2f0] text-[#31453e]" } : null;
                  const payUrl = typeof window !== "undefined" ? `${window.location.origin}/pay/${encodeURIComponent(invoice.invoiceNumber)}` : `/pay/${invoice.invoiceNumber}`;
                  return (
                    <tr key={invoice.id} className="hover:bg-[#faf9f6]">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-[#143e34]">Invoice #{invoice.invoiceNumber}</div>
                        <Link href={`/orders/${encodeURIComponent(invoice.orderNumber)}`} className="mt-0.5 inline-block text-[11px] font-semibold text-[#9b7630] hover:underline">
                          Order #{invoice.orderNumber} →
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#143e34]">{invoice.projectName || "—"}</div>
                        <div className="mt-0.5 text-[11px] text-[#64736c]">{invoice.customerEmail}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#143e34]">
                          {invoice.paymentCurrency.toUpperCase()} ${Number(invoice.wholesaleTotal).toFixed(2)}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${payBadge.badge}`}>{payBadge.label}</span>
                          <span className="text-[11px] text-[#64736c]">已付 ${Number(invoice.amountPaid).toFixed(2)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {request && sigBadge ? (
                          <div>
                            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${sigBadge.cls}`}>{sigBadge.label}</span>
                            <div className="mt-1 text-[11px] text-[#64736c]">
                              {request.signedAt ? `签署于 ${new Date(request.signedAt).toLocaleString()}` : `有效至 ${new Date(request.expiresAt).toLocaleString()}`}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[#8a9892]">尚未发起签名</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {record ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void copyText(record.url, `Invoice ${invoice.invoiceNumber} 客户签名链接已复制`)}
                                className="rounded-lg bg-[#143e34] px-2.5 py-1.5 text-[11px] font-bold text-white"
                              >
                                复制签名链接
                              </button>
                              <a
                                href={record.url}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#143e34]"
                              >
                                打开签名页 ↗
                              </a>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={working === invoice.invoiceNumber || Boolean(active)}
                              onClick={() => void requestSignature(invoice)}
                              className="rounded-lg bg-[#143e34] px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-45"
                            >
                              {working === invoice.invoiceNumber ? "生成中…" : active ? "签名已发出" : "发起客户签名"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void copyText(payUrl, `Invoice ${invoice.invoiceNumber} 客户付款链接已复制`)}
                            className="rounded-lg border border-[#d6aa58] bg-[#fdf8ec] px-2.5 py-1.5 text-[11px] font-bold text-[#8c6419]"
                          >
                            复制付款链接
                          </button>
                          <Link
                            href={`/pay/${encodeURIComponent(invoice.invoiceNumber)}`}
                            className="rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-2.5 py-1.5 text-[11px] font-semibold text-[#143e34]"
                          >
                            付款页 ↗
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {loading && <div className="p-8 text-center text-xs text-[#64736c]">正在读取云端 Invoice…</div>}
            {!loading && !filtered.length && <div className="p-8 text-center text-xs text-[#64736c]">没有符合条件的 Invoice</div>}
          </div>
        </section>
      </div>
    </main>
  );
}
