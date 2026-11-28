"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import {
  buildTypedSignaturePoints,
  SignatureCanvasBox,
  signaturePointsToSvgPath,
  type SignaturePoint,
} from "@/components/OrderSignaturePanel";

type InvoiceLine = {
  productType?: string;
  style?: string;
  fabricCode?: string;
  width?: number | null;
  height?: number | null;
  quantity?: number;
  mountType?: string;
  controlType?: string;
  lining?: string;
  unitPrice?: number;
  lineTotal?: number;
  notes?: string;
};
type Data = {
  request: { status: string; expiresAt: string; signerEmail: string };
  invoice: {
    invoiceNumber: string;
    orderNumber: string;
    externalPrefix?: string;
    orderType?: "retail" | "wholesale";
    customerName?: string;
    customerCompany?: string;
    customerPhone?: string;
    projectName: string;
    projectAddress?: string;
    subtotal?: number;
    discountAmount?: number;
    taxAmount?: number;
    installationFee?: number;
    shippingCharge?: number;
    wholesaleTotal: number;
    grandTotal?: number;
    depositRequired?: number;
    amountPaid?: number;
    balanceDue?: number;
    paymentCurrency: string;
    version: number;
    documentSha256: string;
    items?: InvoiceLine[];
  };
  signature?: {
    signerName: string;
    signedAtUtc: string;
    verificationCode: string;
    signaturePointsJson: string;
  } | null;
};

export default function SignInvoicePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [data, setData] = useState<Data | null>(null);
  const [points, setPoints] = useState<SignaturePoint[]>([]);
  const [signMode, setSignMode] = useState<"draw" | "type">("draw");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(true);
  const [declineMode, setDeclineMode] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<{
    status: string;
    verificationCode?: string;
    signerName?: string;
    signedAt?: string;
    signaturePointsJson?: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/v4/signature-requests/${token}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "签名链接无效或已过期");
        setData(d);
        if (d?.invoice?.customerName) setName(d.invoice.customerName);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "签名链接无效"));
  }, [token]);

  const submit = async (action: "sign" | "decline" = "sign") => {
    setError("");
    if (action === "decline" && !declineReason.trim()) {
      setError("请填写拒签原因 / Please enter a reason for declining.");
      return;
    }
    const cleanName = name.trim();
    const effectivePoints = signMode === "type" ? buildTypedSignaturePoints(cleanName) : points;
    if (action === "sign") {
      if (!cleanName) {
        setError("请填写签署人全名 / Please enter your full name.");
        return;
      }
      if (!consent) {
        setError("请勾选同意定制条款 / Please check the agreement checkbox.");
        return;
      }
      if (effectivePoints.length < 2) {
        setError("请在签名框内手写签名，或切换到「打字生成签名」 / Please draw your signature or switch to Type to Sign.");
        return;
      }
    }
    setSaving(true);
    try {
      const r = await fetch(`/api/v4/signature-requests/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          signerName: cleanName,
          consent,
          points: effectivePoints,
          reason: action === "decline" ? declineReason.trim() : "",
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "提交失败");
      setDone(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "提交失败");
    } finally {
      setSaving(false);
    }
  };

  if (error && !data) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f4f1ea] p-6 text-[#18352c]">
        <div className="w-full max-w-md rounded-2xl border border-[#e7b7ab] bg-white p-6 text-center shadow-sm">
          <div className="text-sm font-bold text-[#9e3622]">⚠ {error}</div>
          <Link href="/" className="mt-4 inline-block rounded-xl bg-[#143e34] px-4 py-2 text-xs font-bold text-white">
            返回 Braun 首页
          </Link>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f4f1ea] p-6 text-sm text-[#55665f]">
        正在验证加密签名链接… / Verifying signature link…
      </main>
    );
  }

  const inv = data.invoice;
  const isWholesale = inv.orderType === "wholesale" || inv.externalPrefix?.toUpperCase() === "WH";
  const grandTotal = Number(inv.grandTotal ?? inv.wholesaleTotal ?? 0);
  const deposit = Number(inv.depositRequired ?? Math.round(grandTotal * 50) / 100);
  const items = Array.isArray(inv.items) ? inv.items : [];
  const finalStatus = done?.status || data.request.status;
  const isFinished = Boolean(done) || !["pending", "viewed"].includes(data.request.status);
  const finalSigPoints = done?.signaturePointsJson || data.signature?.signaturePointsJson || "";
  const finalSigPath = finalSigPoints ? signaturePointsToSvgPath(finalSigPoints) : "";
  const finalSignerName = done?.signerName || data.signature?.signerName || name;
  const finalCode = done?.verificationCode || data.signature?.verificationCode || "";
  const finalSignedAt = done?.signedAt || data.signature?.signedAtUtc || "";

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-8 text-[#18352c] print:bg-white print:p-0">
      <section className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-[#ddd7ca] bg-white shadow-xl print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        {/* Header */}
        <div className="bg-[#143e34] px-7 py-6 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#ecd091]">
              BRAUN INTERNATIONAL, LLC · {isWholesale ? "WHOLESALE INVOICE · 批发正式订单" : "RETAIL INVOICE · 零售定制订单"}
            </div>
            <span className="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              v{inv.version}
            </span>
          </div>
          <h1 className="mt-1 font-serif text-3xl">
            Invoice #{inv.externalPrefix ? `${inv.externalPrefix}-` : ""}
            {inv.invoiceNumber}
          </h1>
          <p className="mt-0.5 text-xs text-[#cde0d8]">
            {inv.projectName || inv.orderNumber}
            {inv.customerCompany || inv.customerName ? ` · ${inv.customerCompany || inv.customerName}` : ""}
          </p>
          <p className="mt-1 text-[11px] text-[#a7c2b7]">2115 S. Hellman Ave, Unit E, Ontario, CA 91761</p>
        </div>

        <div className="space-y-5 p-6 text-xs sm:p-7">
          {/* Summary Info */}
          <div className="grid gap-3 rounded-2xl border border-[#e6e1d7] bg-[#faf8f4] p-4 sm:grid-cols-2">
            <div className="space-y-1">
              <div>
                <span className="text-[#64736c]">客户 / Client：</span>
                <strong className="text-[#143e34]">{inv.customerCompany || inv.customerName || data.request.signerEmail}</strong>
              </div>
              <div>
                <span className="text-[#64736c]">项目 / Project：</span>
                <strong>{inv.projectName || "—"}</strong>
              </div>
              {inv.projectAddress && (
                <div>
                  <span className="text-[#64736c]">地址 / Address：</span>
                  <span>{inv.projectAddress}</span>
                </div>
              )}
            </div>
            <div className="space-y-1 sm:text-right">
              <div>
                <span className="text-[#64736c]">订单类型 / Type：</span>
                <strong className="text-[#143e34]">{isWholesale ? "批发单 Wholesale" : "零售单 Retail"}</strong>
              </div>
              <div>
                <span className="text-[#64736c]">签署邮箱 / Email：</span>
                <span>{data.request.signerEmail}</span>
              </div>
              <div className="font-mono text-[10px] text-[#64736c]">SHA-256: {inv.documentSha256.slice(0, 18)}…</div>
            </div>
          </div>

          {/* Itemized Window Schedule */}
          {items.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-[#e3eae6]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e3eae6] bg-[#f4f7f5] text-[10px] uppercase tracking-wider text-[#586761]">
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">品类与面料 / Product &amp; Fabric</th>
                    <th className="px-3 py-2.5">尺寸与系统 / Size &amp; Control</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5 text-right">单价 / Unit</th>
                    <th className="px-3 py-2.5 text-right">小计 / Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf1ee]">
                  {items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2.5 font-mono text-[#7c8a84]">{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-bold text-[#143e34]">{it.productType || "Custom Window Treatment"}</div>
                        <div className="text-[11px] text-[#64736c]">
                          {[it.style, it.fabricCode ? `SKU: ${it.fabricCode}` : "", it.lining].filter(Boolean).join(" · ")}
                        </div>
                        {it.notes && <div className="mt-0.5 text-[10px] text-[#7c8a84]">{it.notes}</div>}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-mono">
                          {it.width || "—"}&quot; W × {it.height || "—"}&quot; H
                        </div>
                        <div className="text-[11px] text-[#64736c]">
                          {[it.mountType, it.controlType].filter(Boolean).join(" · ")}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">{it.quantity || 1}</td>
                      <td className="px-3 py-2.5 text-right font-mono">${Number(it.unitPrice || 0).toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-[#143e34]">
                        ${Number(it.lineTotal || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Totals Box */}
          <div className="ml-auto max-w-xs space-y-1.5 rounded-2xl border border-[#e6e1d7] bg-[#faf8f4] p-4">
            {inv.subtotal !== undefined && (
              <div className="flex justify-between">
                <span className="text-[#64736c]">产品小计 / Subtotal</span>
                <span className="font-mono">${Number(inv.subtotal).toFixed(2)}</span>
              </div>
            )}
            {Number(inv.discountAmount || 0) > 0 && (
              <div className="flex justify-between text-[#17603f]">
                <span>折扣 / Discount</span>
                <span className="font-mono">-${Number(inv.discountAmount).toFixed(2)}</span>
              </div>
            )}
            {Number(inv.taxAmount || 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-[#64736c]">销售税 / Tax</span>
                <span className="font-mono">${Number(inv.taxAmount).toFixed(2)}</span>
              </div>
            )}
            {Number(inv.installationFee || 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-[#64736c]">安装费 / Installation</span>
                <span className="font-mono">${Number(inv.installationFee).toFixed(2)}</span>
              </div>
            )}
            {Number(inv.shippingCharge || 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-[#64736c]">运费 / Shipping</span>
                <span className="font-mono">${Number(inv.shippingCharge).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#143e34] pt-2 text-sm font-bold text-[#143e34]">
              <span>订单总计 / Grand Total</span>
              <span className="font-mono">
                {inv.paymentCurrency.toUpperCase()} ${grandTotal.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-[11px] text-[#64736c]">
              <span>50% 生产定金 / 50% Deposit</span>
              <span className="font-mono">${deposit.toFixed(2)}</span>
            </div>
          </div>

          {isFinished ? (
            <div className="space-y-4 rounded-2xl border border-[#b9dec9] bg-[#eef8f2] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#143e34]">
                    {finalStatus === "signed"
                      ? "✓ Invoice 已完成电子签署 / Signed & Approved"
                      : `签名请求状态：${finalStatus}`}
                  </div>
                  {finalSignerName && (
                    <div className="mt-1 text-xs text-[#315847]">
                      签署人 / Signer: <strong>{finalSignerName}</strong>
                      {finalSignedAt ? ` · ${new Date(finalSignedAt).toLocaleString()}` : ""}
                    </div>
                  )}
                  {finalCode && (
                    <div className="mt-0.5 font-mono text-[11px] text-[#315847]">
                      电子存证验证码 / Verification Code: <strong>{finalCode}</strong>
                    </div>
                  )}
                </div>
                {finalSigPath && (
                  <div className="rounded-xl border border-[#c8e0d2] bg-white px-4 py-2">
                    <svg viewBox="0 0 720 220" className="h-16 w-48">
                      <path d={finalSigPath} fill="none" stroke="#143e34" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-xl bg-[#143e34] px-4 py-2.5 text-xs font-bold text-white"
                >
                  🖨 打印 / 保存已签署 Invoice PDF
                </button>
                <Link
                  href={`/pay/${encodeURIComponent(inv.invoiceNumber)}`}
                  className="rounded-xl bg-[#d6aa58] px-4 py-2.5 text-xs font-bold text-[#143e34]"
                >
                  前往付款 / Pay Invoice →
                </Link>
                <Link href="/customer-portal" className="rounded-xl border border-[#cfd8d3] bg-white px-4 py-2.5 text-xs font-semibold text-[#143e34]">
                  客户查单门户
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4 border-t border-[#e8e4dc] pt-4 print:hidden">
              <label className="block font-bold text-[#143e34]">
                签署人全名 / Printed Full Name *
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Lily Wang"
                  className="mt-1.5 w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#143e34]"
                />
              </label>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-[#d6ddd9] bg-[#f8faf8] p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setSignMode("draw")}
                      className={`rounded-md px-3 py-1 ${signMode === "draw" ? "bg-[#143e34] text-white" : "text-[#4a5c55]"}`}
                    >
                      ✍ 手写签名 / Draw
                    </button>
                    <button
                      type="button"
                      onClick={() => setSignMode("type")}
                      className={`rounded-md px-3 py-1 ${signMode === "type" ? "bg-[#143e34] text-white" : "text-[#4a5c55]"}`}
                    >
                      ⌨️ 打字生成签名 / Type to Sign
                    </button>
                  </div>
                  {signMode === "draw" && (
                    <button type="button" onClick={() => setPoints([])} className="text-[11px] font-bold text-[#9b7630] hover:underline">
                      清除重写 / Clear
                    </button>
                  )}
                </div>
                {signMode === "draw" ? (
                  <SignatureCanvasBox points={points} setPoints={setPoints} heightClass="h-48" />
                ) : (
                  <div className="flex h-32 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#b9c8c0] bg-[#fbfcfb] px-4 text-center">
                    <div className="font-serif text-3xl italic tracking-wide text-[#143e34]">
                      {name.trim() || "请在上方输入姓名预览电子签名 / Type name above"}
                    </div>
                    <div className="mt-1 text-[11px] text-[#64736c]">点击下方确认按钮即以法定电子签名存证</div>
                  </div>
                )}
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-3 text-xs text-[#31453e]">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#143e34]" />
                <span>
                  我已仔细核对本定制窗帘 {isWholesale ? "批发" : "零售"} Invoice 的全部尺寸、面料、五金、数量、金额与定金条款，同意下单生产（定制产品确认生产后不可退换）。 / I have verified all specifications, pricing, and custom order terms on this invoice and authorize production.
                </span>
              </label>

              {declineMode && (
                <div className="rounded-xl border border-[#e7b7ab] bg-[#fff8f6] p-3.5">
                  <label className="block font-bold text-[#9e3622]">
                    请填写退回修改原因（如尺寸需调整、面料需更换）：
                    <input
                      value={declineReason}
                      onChange={(e) => setDeclineReason(e.target.value)}
                      placeholder="请输入原因 / Reason..."
                      className="mt-1.5 w-full rounded-lg border border-[#e0b8ad] bg-white px-3 py-2 text-xs font-normal"
                    />
                  </label>
                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void submit("decline")}
                      className="rounded-lg bg-[#9e3622] px-4 py-1.5 text-xs font-bold text-white"
                    >
                      确认提交退回
                    </button>
                    <button type="button" onClick={() => setDeclineMode(false)} className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 text-xs">
                      取消
                    </button>
                  </div>
                </div>
              )}

              {error && <div className="rounded-xl border border-[#e7b7ab] bg-[#fdf0ec] p-3 font-semibold text-[#95392e]">⚠ {error}</div>}

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void submit("sign")}
                  className="flex-1 rounded-xl bg-[#143e34] py-3 text-sm font-bold text-white hover:bg-[#1e5749] disabled:opacity-50"
                >
                  {saving ? "提交存证中…" : "✓ 确认电子签署 Invoice / Sign & Approve"}
                </button>
                {!declineMode && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setDeclineMode(true)}
                    className="rounded-xl border border-[#dfd8cc] bg-[#f4f0e8] px-5 py-3 text-xs font-bold text-[#6b4c3c]"
                  >
                    退回修改 / Decline
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
