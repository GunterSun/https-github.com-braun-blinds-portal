"use client";

import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";

export type SignaturePoint = { x: number; y: number; move: boolean };

export type OrderSignatureData = {
  orderNumber: string;
  invoiceNumber: string;
  externalPrefix?: string;
  orderType: "retail" | "wholesale";
  customerEmail?: string;
  customerName?: string;
  latestRequest: {
    id: number;
    status: string;
    signerEmail: string;
    expiresAt: string;
    viewedAt: string | null;
    signedAt: string | null;
    declinedAt: string | null;
    revokedAt: string | null;
    createdAt: string;
  } | null;
  signature: {
    id: number;
    signerName: string;
    signerEmail: string;
    signaturePointsJson: string;
    signedAtUtc: string;
    timezone: string;
    documentSha256: string;
    verificationCode: string;
  } | null;
};

export function signaturePointsToSvgPath(pointsJson: string): string {
  try {
    const pts = JSON.parse(pointsJson) as SignaturePoint[];
    if (!Array.isArray(pts) || pts.length < 2) return "";
    return pts
      .map((p, idx) => `${p.move || idx === 0 ? "M" : "L"}${Number(p.x).toFixed(1)} ${Number(p.y).toFixed(1)}`)
      .join(" ");
  } catch {
    return "";
  }
}

export function signaturePointsToSvgHtml(pointsJson: string, width = 220, height = 68): string {
  const d = signaturePointsToSvgPath(pointsJson);
  if (!d) return "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 220" width="${width}" height="${height}" style="display:block;max-width:100%"><path d="${d}" fill="none" stroke="#143e34" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function SignatureCanvasBox({
  points,
  setPoints,
  heightClass = "h-36",
}: {
  points: SignaturePoint[];
  setPoints: React.Dispatch<React.SetStateAction<SignaturePoint[]>>;
  heightClass?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#143e34";
    ctx.beginPath();
    points.forEach((p, idx) => {
      if (p.move || idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }, [points]);

  const pos = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * e.currentTarget.width) / r.width,
      y: ((e.clientY - r.top) * e.currentTarget.height) / r.height,
    };
  };

  return (
    <canvas
      ref={canvasRef}
      width={720}
      height={220}
      onPointerDown={(e) => {
        drawingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setPoints((prev) => [...prev, { ...pos(e), move: true }]);
      }}
      onPointerMove={(e) => {
        if (drawingRef.current) {
          setPoints((prev) => [...prev, { ...pos(e), move: false }]);
        }
      }}
      onPointerUp={() => {
        drawingRef.current = false;
      }}
      onPointerCancel={() => {
        drawingRef.current = false;
      }}
      className={`${heightClass} w-full cursor-crosshair touch-none rounded-xl border-2 border-dashed border-[#b9c8c0] bg-white`}
    />
  );
}

export function OrderSignaturePanel({
  orderNumber,
  isZh = true,
  onNotify,
  onSigned,
}: {
  orderNumber: string;
  isZh?: boolean;
  onNotify?: (msg: string) => void;
  onSigned?: (data: OrderSignatureData) => void;
}) {
  const t = (zh: string, en: string) => (isZh ? zh : en);
  const [data, setData] = useState<OrderSignatureData | null>(null);
  const [loading, setLoading] = useState(true);
  const [signerEmail, setSignerEmail] = useState("");
  const [generatedUrl, setGeneratedUrl] = useState("");
  const [working, setWorking] = useState(false);

  // In-person customer signing pad state
  const [padOpen, setPadOpen] = useState(false);
  const [signerName, setSignerName] = useState("");
  const [consent, setConsent] = useState(true);
  const [points, setPoints] = useState<SignaturePoint[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/signature`, { cache: "no-store" });
      if (res.ok) {
        const d = (await res.json()) as OrderSignatureData;
        setData(d);
        setSignerEmail((prev) => prev || d.customerEmail || "");
        setSignerName((prev) => prev || d.customerName || "");
        if (d.signature) onSigned?.(d);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [orderNumber, onSigned]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(id);
  }, [load]);

  const generateLink = async () => {
    setWorking(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/signature`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "link", signerEmail: signerEmail.trim() || undefined }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || t("生成签字链接失败", "Failed to create signature link"));
      const fullUrl = new URL(d.signaturePath, window.location.origin).toString();
      setGeneratedUrl(fullUrl);
      await navigator.clipboard?.writeText(fullUrl).catch(() => {});
      onNotify?.(t("客户电子签字链接已生成并复制，可直接微信/短信发给客户", "Customer signature link created & copied!"));
      await load();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : t("操作失败", "Failed"));
    } finally {
      setWorking(false);
    }
  };

  const submitInPersonSignature = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signerName.trim() || points.length < 2 || !consent) {
      onNotify?.(t("请填写客户姓名、勾选确认条款并完成手写签字", "Enter signer name, check terms, and draw signature"));
      return;
    }
    setWorking(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/signature`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "in_person",
          signerName: signerName.trim(),
          signerEmail: signerEmail.trim() || undefined,
          consent,
          points,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || t("保存签名失败", "Failed to save signature"));
      setPadOpen(false);
      setPoints([]);
      onNotify?.(
        t(
          `✓ 客户现场签字已存证（验证码 ${d.verificationCode}），订单已自动确认！`,
          `✓ Signed in person (${d.verificationCode}) — order confirmed!`,
        ),
      );
      await load();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : t("签字保存失败", "Save failed"));
    } finally {
      setWorking(false);
    }
  };

  const revokeLink = async () => {
    setWorking(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/signature`, { method: "DELETE" });
      if (res.ok) {
        setGeneratedUrl("");
        onNotify?.(t("已撤销当前待签链接", "Active signature link revoked"));
        await load();
      }
    } finally {
      setWorking(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-4 text-xs text-[#64736c]">
        {t("正在加载订单电子签名状态…", "Loading customer signature status…")}
      </div>
    );
  }

  const sig = data?.signature;
  const req = data?.latestRequest;
  const svgPath = sig ? signaturePointsToSvgPath(sig.signaturePointsJson) : "";
  const isWholesale = data?.orderType === "wholesale";

  return (
    <div className="space-y-3 rounded-xl border border-[#d6e0da] bg-[#fbfcfb] p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-[#143e34]">
            ✍️ {t("客户电子签字确认（零售 / 批发 Invoice）", "Customer Invoice E-Signature")}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isWholesale ? "bg-[#fdf3db] text-[#8c6115]" : "bg-[#e7f1fb] text-[#1c5286]"
            }`}
          >
            {isWholesale ? t("批发单 WH", "Wholesale") : t("零售单 SO", "Retail")}
          </span>
        </div>
        {sig ? (
          <span className="rounded-full bg-[#dff3e7] px-2.5 py-0.5 text-[10px] font-bold text-[#17603f]">
            ✓ {t("客户已签字存证", "Signed & Verified")}
          </span>
        ) : req && ["pending", "viewed"].includes(req.status) ? (
          <span className="rounded-full bg-[#fef3d6] px-2.5 py-0.5 text-[10px] font-bold text-[#8c6115]">
            ⏳ {req.status === "viewed" ? t("客户已打开链接", "Viewed by Client") : t("等待客户签字", "Awaiting Signature")}
          </span>
        ) : (
          <span className="rounded-full bg-[#f1f3f2] px-2.5 py-0.5 text-[10px] font-semibold text-[#5a6963]">
            {t("未签字", "Unsigned")}
          </span>
        )}
      </div>

      {sig && (
        <div className="rounded-xl border border-[#b9dec9] bg-[#eef8f2] p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="font-bold text-[#143e34]">
                {t("签署人：", "Signed by:")} {sig.signerName}
              </div>
              <div className="text-[11px] text-[#355a4a]">
                {t("签署时间：", "Signed at:")} {new Date(sig.signedAtUtc).toLocaleString()}
              </div>
              <div className="font-mono text-[10px] text-[#4c6b5d]">
                {t("存证验证码：", "Verification:")} <strong>{sig.verificationCode}</strong> · SHA256 {sig.documentSha256.slice(0, 12)}…
              </div>
            </div>
            {svgPath && (
              <div className="rounded-lg border border-[#cde3d7] bg-white px-3 py-1.5">
                <svg viewBox="0 0 720 220" className="h-14 w-44">
                  <path d={svgPath} fill="none" stroke="#143e34" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Action 1: Send Remote Signature Link */}
      <div className="space-y-2 rounded-xl border border-[#e3eae6] bg-white p-3 print:hidden">
        <div className="font-semibold text-[#2d453b]">
          1. {t("远程发给客户签字（微信 / 短信 / 邮件，免登录直接签）", "Send Remote Signing Link (No Login Needed)")}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="email"
            value={signerEmail}
            onChange={(e) => setSignerEmail(e.target.value)}
            placeholder={t("客户邮箱（用于存证记录）", "Customer email")}
            className="min-w-[180px] flex-1 rounded-lg border border-[#d6ddd9] px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            disabled={working}
            onClick={() => void generateLink()}
            className="rounded-lg bg-[#143e34] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1e5749] disabled:opacity-50"
          >
            🔗 {sig ? t("重发新版签字链接", "Re-issue Link") : t("生成并复制签字链接", "Generate & Copy Link")}
          </button>
          {req && ["pending", "viewed"].includes(req.status) && (
            <button
              type="button"
              disabled={working}
              onClick={() => void revokeLink()}
              className="rounded-lg border border-[#e5c4bc] px-2.5 py-1.5 text-[11px] font-semibold text-[#9e3622] hover:bg-[#fff3f0]"
            >
              {t("撤销旧链接", "Revoke")}
            </button>
          )}
        </div>
        {generatedUrl && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d4e5dc] bg-[#f4faf6] px-2.5 py-2 text-[11px]">
            <span className="truncate font-mono text-[#17553c]">{generatedUrl}</span>
            <div className="flex shrink-0 flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(generatedUrl);
                  onNotify?.(t("签字链接已复制", "Link copied"));
                }}
                className="rounded bg-[#143e34] px-2 py-0.5 font-bold text-white"
              >
                {t("复制链接", "Copy")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const payUrl = `${window.location.origin}/pay/${encodeURIComponent(orderNumber)}`;
                  const clientName = data?.customerName || "";
                  const msg = `您好${clientName ? ` ${clientName}` : ""} / Hi${clientName ? ` ${clientName}` : ""}:\n您的 Braun Blinds ${isWholesale ? "批发" : "定制"}订单 #${data?.externalPrefix ? `${data.externalPrefix}-` : ""}${orderNumber} Invoice 已准备好，请点击下方安全链接核对尺寸规格并手写电子签名确认：\n✍️ 签字链接 / Sign Invoice: ${generatedUrl}\n💳 付款与定金说明 / Payment & Zelle: ${payUrl}\n感谢您的信任！— Braun International, LLC (Ontario, CA)`;
                  void navigator.clipboard?.writeText(msg);
                  onNotify?.(t("中英文微信/短信签字通知已复制，可直接发送给客户", "Bilingual WeChat/SMS sign & pay message copied!"));
                }}
                className="rounded border border-[#c99d46] bg-[#fdf8ec] px-2 py-0.5 font-bold text-[#8c6115]"
              >
                💬 {t("复制微信/短信通知", "Copy Client Msg")}
              </button>
              <a
                href={generatedUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded border border-[#143e34] bg-white px-2 py-0.5 font-bold text-[#143e34]"
              >
                {t("预览 ↗", "Open ↗")}
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Action 2: On-the-spot In-person Signing Pad */}
      <div className="rounded-xl border border-[#e3eae6] bg-white p-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-[#2d453b]">
            2. {t("现场面对面手写签字（门店 / 上门测量 iPad 或手机直接签）", "Sign In Person (Showroom / On-site Tablet)")}
          </span>
          <button
            type="button"
            onClick={() => setPadOpen((v) => !v)}
            className="rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-3 py-1 text-[11px] font-bold text-[#8c6115] hover:bg-[#f6ead0]"
          >
            {padOpen ? t("收起签字板", "Hide Pad") : t("✍ 打开现场签字板", "✍ Open Signature Pad")}
          </button>
        </div>

        {padOpen && (
          <form onSubmit={submitInPersonSignature} className="mt-3 space-y-2.5 border-t border-[#edf1ee] pt-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                required
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder={t("客户/经销商签字人全名 *", "Signer Full Name *")}
                className="rounded-lg border border-[#cfd7d2] px-3 py-2 text-xs"
              />
              <div className="flex items-center justify-end gap-2">
                <span className="text-[11px] text-[#64736c]">{t("请在下方框内手写签名：", "Sign inside the box below:")}</span>
                <button
                  type="button"
                  onClick={() => setPoints([])}
                  className="rounded-md border border-[#d6ddd9] px-2 py-1 text-[11px] font-semibold text-[#9b7630] hover:bg-[#faf8f4]"
                >
                  {t("重写", "Clear")}
                </button>
              </div>
            </div>

            <SignatureCanvasBox points={points} setPoints={setPoints} heightClass="h-36" />

            <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-[#f8faf8] p-2 text-[11px] text-[#324940]">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#143e34]" />
              <span>
                {t(
                  "客户已核对本零售/批发订单全部窗位尺寸、面料、五金与金额，确认同意下单生产与定金条款。",
                  "Client has verified all window dimensions, fabrics, hardware, and pricing on this invoice and approves production.",
                )}
              </span>
            </label>

            <button
              type="submit"
              disabled={working}
              className="w-full rounded-lg bg-[#143e34] py-2 font-bold text-white hover:bg-[#1e5749] disabled:opacity-50"
            >
              {working ? t("存证保存中…", "Saving Signature…") : t("✓ 确认客户签字并写入云端存证", "✓ Save Customer Signature & Confirm Order")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

