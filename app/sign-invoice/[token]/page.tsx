"use client";

import Link from "next/link";
import { PointerEvent, use, useEffect, useRef, useState } from "react";

type Point = { x: number; y: number; move: boolean };
type Data = {
  request: { status: string; expiresAt: string; signerEmail: string };
  invoice: {
    invoiceNumber: string;
    orderNumber: string;
    projectName: string;
    wholesaleTotal: number;
    paymentCurrency: string;
    version: number;
    documentSha256: string;
  };
};

export default function SignInvoicePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [data, setData] = useState<Data | null>(null);
  const [points, setPoints] = useState<Point[]>([]);
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [declineMode, setDeclineMode] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ status: string; verificationCode?: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/v4/signature-requests/${token}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "签名链接无效或已过期");
        setData(d);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "签名链接无效"));
  }, [token]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#143e34";
    ctx.beginPath();
    points.forEach((p) => (p.move ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }, [points]);

  const pos = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * e.currentTarget.width) / r.width,
      y: ((e.clientY - r.top) * e.currentTarget.height) / r.height,
    };
  };

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    drawing.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    setPoints((v) => [...v, { ...pos(e), move: true }]);
  };

  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (drawing.current) setPoints((v) => [...v, { ...pos(e), move: false }]);
  };

  const submit = async (action: "sign" | "decline" = "sign") => {
    setError("");
    if (action === "decline" && !declineReason.trim()) {
      setError("请填写拒签原因 / Please enter a reason for declining.");
      return;
    }
    setSaving(true);
    try {
      const r = await fetch(`/api/v4/signature-requests/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          signerName: name,
          consent,
          points,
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

  if (done || !["pending", "viewed"].includes(data.request.status)) {
    const finalStatus = done?.status || data.request.status;
    return (
      <main className="grid min-h-screen place-items-center bg-[#f4f1ea] p-6 text-[#18352c]">
        <div className="w-full max-w-lg rounded-3xl border border-[#ded9ce] bg-white p-8 text-center shadow-lg">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e6f3ec] text-xl text-[#17603f]">
            {finalStatus === "signed" ? "✓" : "i"}
          </div>
          <h1 className="mt-3 font-serif text-3xl text-[#143e34]">
            {finalStatus === "signed" ? "Invoice 已完成电子签署" : "签名请求已结束"}
          </h1>
          <p className="mt-1 text-xs text-[#64736c]">
            Invoice #{data.invoice.invoiceNumber} · {data.invoice.projectName || data.invoice.orderNumber}
          </p>
          {done?.verificationCode && (
            <div className="mt-4 rounded-xl bg-[#f8faf8] px-4 py-3 text-xs">
              电子存证验证码 / Verification Code: <strong className="font-mono text-[#143e34]">{done.verificationCode}</strong>
            </div>
          )}
          <div className="mt-6 flex justify-center gap-2">
            <Link
              href={`/pay/${encodeURIComponent(data.invoice.invoiceNumber)}`}
              className="rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white"
            >
              前往付款 / Pay Invoice →
            </Link>
            <Link href="/customer-portal" className="rounded-xl border border-[#d6ddd9] px-4 py-2.5 text-xs font-semibold text-[#143e34]">
              客户查单门户
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-8 text-[#18352c]">
      <section className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-[#ddd7ca] bg-white shadow-xl">
        <div className="bg-[#143e34] px-7 py-6 text-white">
          <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#ecd091]">
            BRAUN INTERNATIONAL, LLC · SECURE E-SIGNATURE
          </div>
          <h1 className="mt-1 font-serif text-3xl">Invoice #{data.invoice.invoiceNumber}</h1>
          <p className="mt-0.5 text-xs text-[#cde0d8]">
            {data.invoice.projectName || data.invoice.orderNumber} · Version {data.invoice.version}
          </p>
        </div>

        <div className="space-y-5 p-7 text-xs">
          <dl className="divide-y divide-[#eeeae2] rounded-2xl border border-[#e6e1d7] bg-[#faf8f4] px-4">
            <div className="flex justify-between py-2.5">
              <dt className="text-[#64736c]">Invoice 总额 / Total</dt>
              <dd className="font-bold text-[#143e34]">
                {data.invoice.paymentCurrency.toUpperCase()} ${Number(data.invoice.wholesaleTotal).toFixed(2)}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#64736c]">签署邮箱 / Signer Email</dt>
              <dd className="font-semibold">{data.request.signerEmail}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#64736c]">文档加密指纹 / SHA-256</dt>
              <dd className="font-mono text-[11px] text-[#64736c]">{data.invoice.documentSha256.slice(0, 18)}…</dd>
            </div>
          </dl>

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
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#143e34]">手写签名 / Signature Canvas (Mouse or Finger) *</span>
              <button type="button" onClick={() => setPoints([])} className="text-[11px] font-bold text-[#9b7630] hover:underline">
                清除重写 / Clear
              </button>
            </div>
            <canvas
              ref={canvas}
              width={720}
              height={220}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={() => (drawing.current = false)}
              onPointerCancel={() => (drawing.current = false)}
              className="mt-1.5 h-52 w-full touch-none rounded-2xl border-2 border-dashed border-[#b9c8c0] bg-[#fbfcfb] cursor-crosshair"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-3 text-xs text-[#31453e]">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
            <span>我已核对并同意此定制窗帘 Invoice 的尺寸、规格、金额与生产条款。 / I have reviewed and agree to this invoice, specifications, and terms.</span>
          </label>

          {declineMode && (
            <div className="rounded-xl border border-[#e7b7ab] bg-[#fff8f6] p-3.5">
              <label className="block font-bold text-[#9e3622]">
                请填写退回/拒签原因（如尺寸需调整、面料需更换）：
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
                  确认提交拒签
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
              {saving ? "提交中…" : "✓ 确认签署 Invoice / Sign & Approve"}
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
      </section>
    </main>
  );
}
