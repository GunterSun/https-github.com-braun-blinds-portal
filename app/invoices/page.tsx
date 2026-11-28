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

type SignatureSummary = {
  signerName: string;
  verificationCode: string;
  signedAtUtc: string;
};

type Invoice = {
  id: number;
  orderNumber: string;
  invoiceNumber: string;
  externalPrefix?: string;
  orderType?: "retail" | "wholesale";
  customerName?: string;
  customerEmail: string;
  projectName: string;
  wholesaleTotal: number;
  paymentCurrency: string;
  paymentStatus: string;
  amountPaid: number;
  confirmedAt: string | null;
  signatureRequest: SignatureRequest | null;
  signature?: SignatureSummary | null;
};

type LinkRecord = { url: string; requestId: number };

const statusText: Record<string, { label: string; cls: string }> = {
  pending: { label: "等待客户查看", cls: "bg-[#fef3d6] text-[#8c6115]" },
  viewed: { label: "客户已查看", cls: "bg-[#e3effd] text-[#1d4e89]" },
  signed: { label: "已签署 ✓", cls: "bg-[#dff3e7] text-[#17603f]" },
  declined: { label: "客户已退回", cls: "bg-[#fbece8] text-[#9e3622]" },
  expired: { label: "已过期", cls: "bg-[#f1ece8] text-[#7a4b3a]" },
  revoked: { label: "已撤销", cls: "bg-[#f1ece8] text-[#7a4b3a]" },
};

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "retail" | "wholesale" | "signed" | "unsigned">("all");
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
    return invoices.filter((invoice) => {
      if (filter === "retail" && invoice.orderType === "wholesale") return false;
      if (filter === "wholesale" && invoice.orderType !== "wholesale") return false;
      if (filter === "signed" && invoice.signatureRequest?.status !== "signed") return false;
      if (filter === "unsigned" && invoice.signatureRequest?.status === "signed") return false;
      if (!value) return true;
      return [invoice.invoiceNumber, invoice.orderNumber, invoice.customerName, invoice.customerEmail, invoice.projectName].some(
        (field) => String(field || "").toLowerCase().includes(value),
      );
    });
  }, [invoices, query, filter]);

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
      await copyText(url, `Invoice #${invoice.invoiceNumber} 客户签字链接已生成并复制`);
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
              BRAUN INTERNATIONAL · RETAIL &amp; WHOLESALE INVOICE E-SIGN
            </div>
            <h1 className="mt-1 font-serif text-3xl">零售 / 批发 Invoice 账单与客户电子签名</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              实时汇总全部真实零售（SO）与批发（WH）新订单，支持一键生成客户远程签字链接，或点进订单页现场手写签字。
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
            <Link href="/erp" className="rounded-lg bg-[#d6aa58] px-4 py-2 text-[#143e34] hover:bg-[#e5bc6f]">
              返回 5 大 ERP →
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
          <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
            {(
              [
                ["all", "全部"],
                ["retail", "零售 SO"],
                ["wholesale", "批发 WH"],
                ["signed", "已签字 ✓"],
                ["unsigned", "待签字"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`rounded-full px-3 py-1.5 ${
                  filter === k ? "bg-[#143e34] text-white" : "border border-[#d6ddd9] bg-[#f8faf8] text-[#45564f]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            aria-label="搜索 Invoice"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索 Invoice 号、订单号、客户名或项目名..."
            className="min-w-[220px] flex-1 rounded-xl border border-[#cfd7d2] px-3.5 py-2 text-xs outline-none focus:border-[#143e34]"
          />
          <span className="text-xs font-bold text-[#143e34]">共 {filtered.length} 条</span>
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
                  <th className="px-4 py-3">Invoice / 类型</th>
                  <th className="px-4 py-3">客户 / 项目</th>
                  <th className="px-4 py-3">金额与付款状态</th>
                  <th className="px-4 py-3">电子签名存证</th>
                  <th className="px-4 py-3">快捷操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {filtered.map((invoice) => {
                  const request = invoice.signatureRequest;
                  const record = links[invoice.invoiceNumber];
                  const payBadge = paymentBadge(invoice.paymentStatus);
                  const sigBadge = request ? statusText[request.status] || { label: request.status, cls: "bg-[#eef2f0] text-[#31453e]" } : null;
                  const payUrl =
                    typeof window !== "undefined"
                      ? `${window.location.origin}/pay/${encodeURIComponent(invoice.invoiceNumber)}`
                      : `/pay/${invoice.invoiceNumber}`;
                  const isWh = invoice.orderType === "wholesale";
                  return (
                    <tr key={invoice.id} className="hover:bg-[#faf9f6]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-[#143e34]">
                            #{invoice.externalPrefix ? `${invoice.externalPrefix}-` : ""}
                            {invoice.invoiceNumber}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isWh ? "bg-[#fdf3db] text-[#8c6115]" : "bg-[#e7f1fb] text-[#1c5286]"
                            }`}
                          >
                            {isWh ? "批发" : "零售"}
                          </span>
                        </div>
                        <Link href={`/orders/${encodeURIComponent(invoice.orderNumber)}`} className="mt-0.5 inline-block text-[11px] font-semibold text-[#9b7630] hover:underline">
                          打开订单与现场签字 →
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#143e34]">{invoice.projectName || invoice.customerName || "—"}</div>
                        <div className="mt-0.5 text-[11px] text-[#64736c]">
                          {invoice.customerName ? `${invoice.customerName} · ` : ""}
                          {invoice.customerEmail}
                        </div>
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
                            {invoice.signature && (
                              <div className="mt-1 text-[11px] font-semibold text-[#143e34]">
                                {invoice.signature.signerName} · <span className="font-mono text-[10px]">{invoice.signature.verificationCode}</span>
                              </div>
                            )}
                            <div className="mt-0.5 text-[10px] text-[#64736c]">
                              {request.signedAt
                                ? `签署于 ${new Date(request.signedAt).toLocaleString()}`
                                : `有效至 ${new Date(request.expiresAt).toLocaleString()}`}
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
                                onClick={() => void copyText(record.url, `Invoice #${invoice.invoiceNumber} 客户签名链接已复制`)}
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
                              disabled={working === invoice.invoiceNumber}
                              onClick={() => void requestSignature(invoice)}
                              className="rounded-lg bg-[#143e34] px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-45"
                            >
                              {working === invoice.invoiceNumber
                                ? "生成中…"
                                : request?.status === "signed"
                                  ? "重发新版签字链接"
                                  : "生成客户签字链接"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void copyText(payUrl, `Invoice #${invoice.invoiceNumber} 付款链接已复制`)}
                            className="rounded-lg border border-[#d6aa58] bg-[#fdf8ec] px-2.5 py-1.5 text-[11px] font-bold text-[#8c6419]"
                          >
                            复制付款链接
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {loading && <div className="p-8 text-center text-xs text-[#64736c]">正在读取云端零售/批发 Invoice…</div>}
            {!loading && !filtered.length && <div className="p-8 text-center text-xs text-[#64736c]">暂无符合条件的零售/批发 Invoice</div>}
          </div>
        </section>
      </div>
    </main>
  );
}
