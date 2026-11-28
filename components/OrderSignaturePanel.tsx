"use client";

import { type MouseEvent, type PointerEvent, type TouchEvent, useCallback, useEffect, useRef, useState } from "react";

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

/** Generate smooth signature-style stroke points for typed e-signatures so backend & PDF SVG work identically */
export function buildTypedSignaturePoints(name: string): SignaturePoint[] {
  const clean = name.trim();
  if (!clean) return [];
  const pts: SignaturePoint[] = [];
  const totalWidth = Math.min(540, Math.max(240, clean.length * 42));
  const startX = (720 - totalWidth) / 2;
  const baseY = 128;
  const steps = Math.max(24, Math.min(90, clean.length * 8));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const chCode = clean.charCodeAt(Math.min(clean.length - 1, Math.floor(t * clean.length)));
    const wave = Math.sin(t * Math.PI * (3 + (chCode % 4))) * 24 + Math.cos(t * Math.PI * 7) * 10;
    const x = startX + t * totalWidth;
    const y = baseY - wave;
    pts.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, move: i === 0 });
  }
  // Decorative underline flourish
  const ulSteps = 14;
  for (let i = 0; i <= ulSteps; i += 1) {
    const t = i / ulSteps;
    const x = startX + 12 + t * (totalWidth - 24);
    const y = 164 - Math.sin(t * Math.PI) * 8;
    pts.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, move: i === 0 });
  }
  return pts;
}

export function SignatureCanvasBox({
  points,
  setPoints,
  heightClass = "h-40",
}: {
  points: SignaturePoint[];
  setPoints: React.Dispatch<React.SetStateAction<SignaturePoint[]>>;
  heightClass?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const localPointsRef = useRef<SignaturePoint[]>(points);
  const lastModeRef = useRef<"pointer" | "mouse" | "touch" | null>(null);

  // Keep ref in sync when cleared or externally updated
  useEffect(() => {
    localPointsRef.current = points;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    if (points.length === 0) return;
    ctx.lineWidth = 3.2;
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

  const getCoords = (clientX: number, clientY: number) => {
    const c = canvasRef.current;
    if (!c) return { x: 0, y: 0 };
    const r = c.getBoundingClientRect();
    if (!r.width || !r.height) return { x: 0, y: 0 };
    return {
      x: Math.round((((clientX - r.left) * c.width) / r.width) * 10) / 10,
      y: Math.round((((clientY - r.top) * c.height) / r.height) * 10) / 10,
    };
  };

  const drawSegmentLive = (pt: SignaturePoint) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#143e34";
    const arr = localPointsRef.current;
    const prev = arr[arr.length - 1];
    ctx.beginPath();
    if (pt.move || !prev) {
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x + 0.5, pt.y + 0.5);
    } else {
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  };

  const startStroke = (clientX: number, clientY: number) => {
    drawingRef.current = true;
    const pt: SignaturePoint = { ...getCoords(clientX, clientY), move: true };
    drawSegmentLive(pt);
    localPointsRef.current = [...localPointsRef.current, pt];
  };

  const extendStroke = (clientX: number, clientY: number) => {
    if (!drawingRef.current) return;
    const pt: SignaturePoint = { ...getCoords(clientX, clientY), move: false };
    const prev = localPointsRef.current[localPointsRef.current.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.5) return;
    drawSegmentLive(pt);
    localPointsRef.current = [...localPointsRef.current, pt];
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    // Ensure a short tap/click still records a visible mark if needed
    const current = [...localPointsRef.current];
    setPoints(current);
  };

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    lastModeRef.current = "pointer";
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safari / synthetic pointer fallback
    }
    startStroke(e.clientX, e.clientY);
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (lastModeRef.current !== "pointer") return;
    extendStroke(e.clientX, e.clientY);
  };

  const onPointerUp = () => {
    if (lastModeRef.current !== "pointer") return;
    finishStroke();
  };

  const onMouseDown = (e: MouseEvent<HTMLCanvasElement>) => {
    if (lastModeRef.current === "pointer") return;
    lastModeRef.current = "mouse";
    startStroke(e.clientX, e.clientY);
  };

  const onMouseMove = (e: MouseEvent<HTMLCanvasElement>) => {
    if (lastModeRef.current !== "mouse") return;
    extendStroke(e.clientX, e.clientY);
  };

  const onMouseUp = () => {
    if (lastModeRef.current !== "mouse") return;
    finishStroke();
  };

  const onTouchStart = (e: TouchEvent<HTMLCanvasElement>) => {
    if (lastModeRef.current === "pointer") return;
    lastModeRef.current = "touch";
    const touch = e.touches[0];
    if (touch) startStroke(touch.clientX, touch.clientY);
  };

  const onTouchMove = (e: TouchEvent<HTMLCanvasElement>) => {
    if (lastModeRef.current !== "touch") return;
    const touch = e.touches[0];
    if (touch) extendStroke(touch.clientX, touch.clientY);
  };

  const onTouchEnd = () => {
    if (lastModeRef.current !== "touch") return;
    finishStroke();
  };

  return (
    <div className="relative select-none">
      <canvas
        ref={canvasRef}
        width={720}
        height={220}
        style={{ touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        className={`${heightClass} w-full cursor-crosshair rounded-xl border-2 border-dashed border-[#a6bbb0] bg-white`}
      />
      {points.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs font-medium text-[#95a69f]">
          在此框内用鼠标 / 触控板 / 手指手写签名 · Sign Here
        </div>
      )}
    </div>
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
  const [errorMsg, setErrorMsg] = useState("");
  const [signerEmail, setSignerEmail] = useState("");
  const [generatedUrl, setGeneratedUrl] = useState("");
  const [working, setWorking] = useState(false);

  // In-person customer signing pad state
  const [padOpen, setPadOpen] = useState(true);
  const [signInputMode, setSignInputMode] = useState<"draw" | "type">("draw");
  const [signerName, setSignerName] = useState("");
  const [consent, setConsent] = useState(true);
  const [points, setPoints] = useState<SignaturePoint[]>([]);

  // Store callbacks in refs to NEVER trigger infinite reload loops
  const onSignedRef = useRef(onSigned);
  const onNotifyRef = useRef(onNotify);
  useEffect(() => {
    onSignedRef.current = onSigned;
    onNotifyRef.current = onNotify;
  }, [onSigned, onNotify]);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/signature`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) {
        setErrorMsg(d.error || "无法读取签字状态");
        return null;
      }
      const typed = d as OrderSignatureData;
      setData(typed);
      setSignerEmail((prev) => prev || typed.customerEmail || "");
      setSignerName((prev) => prev || typed.customerName || "");
      if (typed.signature) setPadOpen(false);
      return typed;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "网络错误");
      return null;
    } finally {
      setLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(id);
  }, [load]);

  const generateLink = async () => {
    setWorking(true);
    setErrorMsg("");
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
      onNotifyRef.current?.(t("客户电子签字链接已生成并复制，可直接微信/短信发给客户", "Customer signature link created & copied!"));
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("操作失败", "Failed");
      setErrorMsg(msg);
      onNotifyRef.current?.(msg);
    } finally {
      setWorking(false);
    }
  };

  const submitInPersonSignature = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const cleanName = signerName.trim();
    const effectivePoints = signInputMode === "type" ? buildTypedSignaturePoints(cleanName) : points;
    if (!cleanName) {
      setErrorMsg(t("请先填写签字人姓名", "Please enter signer full name"));
      return;
    }
    if (!consent) {
      setErrorMsg(t("请勾选同意定制条款", "Please check the agreement box"));
      return;
    }
    if (effectivePoints.length < 2) {
      setErrorMsg(t("请在签字框内手写签名（或切换「打字生成签名」）", "Please draw a signature inside the box (or switch to Typed Signature)"));
      return;
    }

    setWorking(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/signature`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "in_person",
          signerName: cleanName,
          signerEmail: signerEmail.trim() || undefined,
          consent: true,
          points: effectivePoints,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || t("保存签名失败", "Failed to save signature"));
      setPadOpen(false);
      setPoints([]);
      onNotifyRef.current?.(
        t(
          `✓ 客户签字已永久存证（验证码 ${d.verificationCode}），订单已自动确认！`,
          `✓ Signed & verified (${d.verificationCode}) — order confirmed!`,
        ),
      );
      const refreshed = await load();
      if (refreshed) onSignedRef.current?.(refreshed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t("签字保存失败", "Save failed");
      setErrorMsg(msg);
      onNotifyRef.current?.(msg);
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
        onNotifyRef.current?.(t("已撤销当前待签链接", "Active signature link revoked"));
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

      {errorMsg && (
        <div className="rounded-lg border border-[#e7b7ab] bg-[#fdf0ec] px-3 py-2 text-xs font-semibold text-[#9e3622]">
          ⚠ {errorMsg}
        </div>
      )}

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
                  onNotifyRef.current?.(t("签字链接已复制", "Link copied"));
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
                  onNotifyRef.current?.(t("中英文微信/短信签字通知已复制，可直接发送给客户", "Bilingual WeChat/SMS sign & pay message copied!"));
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
            2. {t("现场面对面签字（门店 / 上门测量直接签）", "Sign In Person (Showroom / On-site)")}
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-[#d6ddd9] bg-[#f8faf8] p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setSignInputMode("draw")}
                  className={`rounded-md px-2.5 py-1 ${signInputMode === "draw" ? "bg-[#143e34] text-white" : "text-[#4a5c55]"}`}
                >
                  ✍ {t("手写签名", "Draw")}
                </button>
                <button
                  type="button"
                  onClick={() => setSignInputMode("type")}
                  className={`rounded-md px-2.5 py-1 ${signInputMode === "type" ? "bg-[#143e34] text-white" : "text-[#4a5c55]"}`}
                >
                  ⌨️ {t("打字生成签名", "Type to Sign")}
                </button>
              </div>
              {signInputMode === "draw" && (
                <button
                  type="button"
                  onClick={() => setPoints([])}
                  className="rounded-md border border-[#d6ddd9] px-2.5 py-1 text-[11px] font-semibold text-[#9b7630] hover:bg-[#faf8f4]"
                >
                  {t("清除重写", "Clear")}
                </button>
              )}
            </div>

            <input
              required
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              placeholder={t("客户/经销商签字人全名 *", "Signer Full Name *")}
              className="w-full rounded-lg border border-[#cfd7d2] px-3 py-2 text-xs"
            />

            {signInputMode === "draw" ? (
              <SignatureCanvasBox points={points} setPoints={setPoints} heightClass="h-40" />
            ) : (
              <div className="flex h-28 flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#a6bbb0] bg-[#fafcfb] px-4 text-center">
                <div className="font-serif text-3xl italic tracking-wide text-[#143e34]">
                  {signerName.trim() || t("请在上方输入姓名预览签名", "Type name above to preview")}
                </div>
                <div className="mt-1 text-[10px] text-[#64736c]">
                  {t("电子签名将以法定存证格式保存并显示在 Invoice PDF 上", "Saved as verified legal e-signature on Invoice PDF")}
                </div>
              </div>
            )}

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
              className="w-full rounded-lg bg-[#143e34] py-2.5 font-bold text-white hover:bg-[#1e5749] disabled:opacity-50"
            >
              {working ? t("存证保存中…", "Saving Signature…") : t("✓ 确认客户签字并写入云端存证", "✓ Save Customer Signature & Confirm Order")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
