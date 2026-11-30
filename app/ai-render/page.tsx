"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  calculateConfiguredWindow,
  estimateStorefrontWeightKg,
  findCategory,
  STOREFRONT_CATEGORIES,
  type ProductCategoryKey,
} from "@/lib/us-storefront-catalog";

const QUICK_PROMPTS = [
  "现代极简客厅，落地窗全高安装，柔和自然光透过亚麻帘面，黑色隐藏静音轨道",
  "主卧全遮光睡眠方案，外装加宽遮漏光，搭配软包窗帘盒隐藏顶部五金",
  "书房采光防眩光，电动升降无绳极简风格，支持手机 App 与语音控制",
  "Modern minimalist living room, floor-to-ceiling ripple-fold drapery, warm morning daylight",
];

function drawStudioComposite(
  canvas: HTMLCanvasElement,
  roomImg: HTMLImageElement,
  opts: {
    categoryKey: ProductCategoryKey;
    colorHex: string;
    swatchCode: string;
    styleLabel: string;
    mountType: string;
    controlType: string;
    widthIn: number;
    heightIn: number;
    windowCount: number;
    windowDims: Array<{ label: string; widthIn: number; heightIn: number }>;
    pairingMode: "uniform" | "layered" | "split";
    userPrompt: string;
    placement: { leftPct: number; topPct: number; spanPct: number; heightPct: number };
    fabricImg?: HTMLImageElement | null;
  },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const maxW = 1200;
  const scale = Math.min(1, maxW / roomImg.naturalWidth);
  const w = Math.round(roomImg.naturalWidth * scale);
  const h = Math.round(roomImg.naturalHeight * scale);
  canvas.width = w;
  canvas.height = h;

  ctx.drawImage(roomImg, 0, 0, w, h);

  const count = Math.min(6, Math.max(1, opts.windowCount || 1));
  const dims = opts.windowDims.slice(0, count);
  const totalDimW = dims.reduce((s, d) => s + Math.max(12, d.widthIn), 0) || count * opts.widthIn;
  const maxDimH = Math.max(...dims.map((d) => Math.max(12, d.heightIn)), opts.heightIn);
  const zoneX = Math.round(w * (opts.placement.leftPct / 100));
  const zoneW = Math.round(w * (opts.placement.spanPct / 100));
  const winY = Math.round(h * (opts.placement.topPct / 100));
  const baseWinH = Math.round(h * (opts.placement.heightPct / 100));
  const gap = count > 1 ? Math.round(zoneW * 0.03) : 0;
  const usableW = zoneW - gap * (count - 1);

  const drawSingleWindow = (wx: number, ww: number, wh: number, idx: number) => {
    const isCenterMain = opts.pairingMode === "layered" && count >= 2 && idx === Math.floor(count / 2);
    const useDrapery =
      opts.categoryKey === "drapery" || opts.categoryKey === "sheer-vertical" || isCenterMain;

    ctx.save();
    ctx.globalAlpha = 0.88;
    const fillTex: string | CanvasPattern =
      (opts.fabricImg && ctx.createPattern(opts.fabricImg, "repeat")) || opts.colorHex;

    if (useDrapery) {
      const panelW = Math.round(ww * 0.28);
      const drawPleatedPanel = (px: number) => {
        ctx.fillStyle = fillTex;
        ctx.fillRect(px, winY, panelW, wh);
        const folds = 6;
        for (let i = 0; i < folds; i++) {
          const fx = px + (panelW / folds) * i;
          ctx.fillStyle = i % 2 === 0 ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.12)";
          ctx.fillRect(fx, winY, panelW / folds / 2, wh);
        }
      };
      drawPleatedPanel(wx);
      drawPleatedPanel(wx + ww - panelW);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(wx - 4, winY - 8, ww + 8, 8);
    } else if (opts.categoryKey === "cornice") {
      const boxH = Math.round(wh * 0.22);
      ctx.fillStyle = fillTex;
      ctx.fillRect(wx - 6, winY - 12, ww + 12, boxH);
      ctx.strokeStyle = "rgba(28,25,23,0.35)";
      ctx.lineWidth = 3;
      ctx.strokeRect(wx - 6, winY - 12, ww + 12, boxH);
    } else {
      const shadeH = Math.round(wh * 0.58);
      ctx.fillStyle = fillTex;
      ctx.fillRect(wx, winY, ww, shadeH);
      const slats = opts.categoryKey === "roller-zebra" ? 10 : 5;
      for (let i = 1; i <= slats; i++) {
        const sy = winY + (shadeH / slats) * i;
        ctx.strokeStyle = opts.categoryKey === "roller-zebra" ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.16)";
        ctx.lineWidth = opts.categoryKey === "roller-zebra" ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(wx, sy);
        ctx.lineTo(wx + ww, sy);
        ctx.stroke();
      }
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(wx - 3, winY - 10, ww + 6, 10);
    }
    ctx.restore();
  };

  let cursorX = zoneX;
  for (let i = 0; i < count; i++) {
    const dim = dims[i] || { widthIn: opts.widthIn, heightIn: opts.heightIn };
    const ww = Math.round(usableW * (Math.max(12, dim.widthIn) / totalDimW));
    const wh = Math.round(baseWinH * Math.max(0.45, Math.min(1, dim.heightIn / maxDimH)));
    drawSingleWindow(cursorX, ww, wh, i);
    cursorX += ww + gap;
  }

  // Architectural Spec Watermark Banner
  const dimBanner =
    count === 1
      ? `${opts.widthIn}"×${opts.heightIn}"`
      : dims.map((d) => `${d.widthIn}×${d.heightIn}"`).join(" / ");
  ctx.fillStyle = "rgba(28, 25, 23, 0.84)";
  ctx.fillRect(0, h - 54, w, 54);
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 15px sans-serif";
  ctx.fillText(
    `BRAUN BLINDS AI STUDIO · ${count} Window(s) (${opts.pairingMode}) · ${opts.swatchCode} · ${dimBanner}`,
    20,
    h - 30,
  );
  ctx.fillStyle = "#d6d3d1";
  ctx.font = "12px sans-serif";
  ctx.fillText(
    opts.userPrompt ? opts.userPrompt.slice(0, 90) : opts.styleLabel,
    20,
    h - 12,
  );

  return canvas.toDataURL("image/jpeg", 0.92);
}

export default function AiRenderPage() {
  const [categoryKey, setCategoryKey] = useState<ProductCategoryKey>("woven-roman");
  const cat = useMemo(() => findCategory(categoryKey), [categoryKey]);

  const [swatchCode, setSwatchCode] = useState(cat.swatches[0].code);
  const [styleIdx, setStyleIdx] = useState(0);
  const [mountType, setMountType] = useState<"Inside" | "Outside">("Inside");
  const [controlType, setControlType] = useState<"Manual" | "Motorized">("Manual");
  const [widthIn, setWidthIn] = useState(48);
  const [heightIn, setHeightIn] = useState(72);
  const [windowCount, setWindowCount] = useState(1);
  const [customDims, setCustomDims] = useState<Array<{ label: string; widthIn: number; heightIn: number }>>([
    { label: "窗 1", widthIn: 48, heightIn: 72 },
  ]);
  const [pairingMode, setPairingMode] = useState<"uniform" | "layered" | "split">("uniform");
  const [userPrompt, setUserPrompt] = useState("");
  const [customerName, setCustomerName] = useState("");

  const [roomPreviewUrl, setRoomPreviewUrl] = useState<string>("");
  const [resultUrl, setResultUrl] = useState<string>("");
  const [renderMode, setRenderMode] = useState<string>("");
  const [notice, setNotice] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [showBefore, setShowBefore] = useState(false);
  const [addedToBagMsg, setAddedToBagMsg] = useState("");
  const [winLeftPct, setWinLeftPct] = useState(14);
  const [winTopPct, setWinTopPct] = useState(14);
  const [winSpanPct, setWinSpanPct] = useState(72);
  const [winHeightPct, setWinHeightPct] = useState(62);
  const [fabricImg, setFabricImg] = useState<HTMLImageElement | null>(null);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquiryPhone, setInquiryPhone] = useState("");
  const [inquiryEmail, setInquiryEmail] = useState("");
  const [inquirySaved, setInquirySaved] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const catParam = params.get("category") as ProductCategoryKey | null;
    const swatchParam = params.get("swatch");
    const wParam = Number(params.get("w"));
    const hParam = Number(params.get("h"));
    const qtyParam = Number(params.get("qty"));
    const mountParam = params.get("mount");
    const controlParam = params.get("control");
    const frame = requestAnimationFrame(() => {
      if (catParam && STOREFRONT_CATEGORIES.some((c) => c.key === catParam)) {
        setCategoryKey(catParam);
        const matchedCat = findCategory(catParam);
        if (swatchParam && matchedCat.swatches.some((s) => s.code === swatchParam)) {
          setSwatchCode(swatchParam);
        } else {
          setSwatchCode(matchedCat.swatches[0].code);
        }
      }
      if (Number.isFinite(wParam) && wParam >= 12) setWidthIn(wParam);
      if (Number.isFinite(hParam) && hParam >= 4) setHeightIn(hParam);
      if (Number.isFinite(qtyParam) && qtyParam >= 1) setWindowCount(Math.min(12, Math.floor(qtyParam)));
      if (mountParam === "Inside" || mountParam === "Outside") setMountType(mountParam);
      if (controlParam === "Manual" || controlParam === "Motorized") setControlType(controlParam);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const activeSwatch = useMemo(
    () => cat.swatches.find((s) => s.code === swatchCode) || cat.swatches[0],
    [cat, swatchCode],
  );
  const activeStyle = cat.styles[styleIdx] || cat.styles[0];

  const activeWindowDims = useMemo(() => {
    if (windowCount <= 1) {
      return [{ label: "窗 1", widthIn, heightIn }];
    }
    return Array.from({ length: windowCount }, (_, i) => {
      const existing = customDims[i];
      return existing
        ? { label: existing.label || `窗 ${i + 1}`, widthIn: existing.widthIn || widthIn, heightIn: existing.heightIn || heightIn }
        : { label: `窗 ${i + 1}`, widthIn, heightIn };
    });
  }, [windowCount, customDims, widthIn, heightIn]);

  const updateWindowDim = (idx: number, field: "label" | "widthIn" | "heightIn", val: string | number) => {
    setCustomDims((prev) => {
      const next = Array.from({ length: windowCount }, (_, i) =>
        prev[i] ? { ...prev[i] } : { label: `窗 ${i + 1}`, widthIn, heightIn },
      );
      if (field === "label") next[idx].label = String(val);
      else next[idx][field] = Math.max(4, Number(val) || 12);
      return next;
    });
  };

  const applyUniformDimsToAll = () => {
    setCustomDims(
      Array.from({ length: windowCount }, (_, i) => ({
        label: `窗 ${i + 1}`,
        widthIn,
        heightIn,
      })),
    );
  };

  const liveControl = useMemo(() => {
    if (controlType === "Motorized") {
      return cat.controls.find((c) => Boolean(c.isMotorized)) || cat.controls[0];
    }
    return cat.controls.find((c) => !c.isMotorized) || cat.controls[0];
  }, [cat.controls, controlType]);

  const livePricing = useMemo(() => {
    let totalRetail = 0;
    for (const d of activeWindowDims) {
      const c = calculateConfiguredWindow({
        categoryKey,
        swatchCode: activeSwatch.code,
        width: d.widthIn,
        height: d.heightIn,
        quantity: 1,
        mount: mountType,
        styleId: activeStyle.id,
        controlId: liveControl.id,
        liningId: cat.linings[0]?.id || "none",
      });
      totalRetail += c.lineRetail;
    }
    totalRetail = Math.round(totalRetail * 100) / 100;
    return {
      lineRetail: totalRetail,
      unitRetail: Math.round((totalRetail / Math.max(1, activeWindowDims.length)) * 100) / 100,
    };
  }, [activeWindowDims, categoryKey, activeSwatch.code, mountType, activeStyle.id, liveControl.id, cat.linings]);

  const liveWeight = useMemo(() => {
    let totalKg = 0;
    for (const d of activeWindowDims) {
      totalKg += estimateStorefrontWeightKg({
        categoryKey,
        widthIn: d.widthIn,
        heightIn: d.heightIn,
        quantity: 1,
        isMotorized: Boolean(liveControl.isMotorized),
      }).totalKg;
    }
    return { totalKg: Math.round(totalKg * 10) / 10 };
  }, [activeWindowDims, categoryKey, liveControl.isMotorized]);

  const dimWarnings = useMemo(() => {
    const warnings: string[] = [];
    for (const d of activeWindowDims) {
      if (d.widthIn < cat.minWidth || d.widthIn > cat.maxWidth) {
        warnings.push(`${d.label} 宽度 ${d.widthIn}" 超出可制作范围（${cat.minWidth}"–${cat.maxWidth}"）`);
      }
      if (d.heightIn < cat.minHeight || d.heightIn > cat.maxHeight) {
        warnings.push(`${d.label} 高度 ${d.heightIn}" 超出可制作范围（${cat.minHeight}"–${cat.maxHeight}"）`);
      }
    }
    return warnings;
  }, [activeWindowDims, cat.minWidth, cat.maxWidth, cat.minHeight, cat.maxHeight]);

  // Load real fabric swatch texture for studio composite pattern fill
  useEffect(() => {
    if (!activeSwatch.imageUrl) {
      const frame = requestAnimationFrame(() => setFabricImg(null));
      return () => cancelAnimationFrame(frame);
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setFabricImg(img);
    img.onerror = () => setFabricImg(null);
    img.src = activeSwatch.imageUrl;
  }, [activeSwatch.imageUrl]);

  // Live-refresh local composite preview whenever options change after initial render
  useEffect(() => {
    if (renderMode !== "studio-composite" || !roomPreviewUrl) return;
    const img = new Image();
    img.onload = () => {
      if (canvasRef.current) {
        const compositeUrl = drawStudioComposite(canvasRef.current, img, {
          categoryKey,
          colorHex: activeSwatch.colorHex,
          swatchCode: activeSwatch.code,
          styleLabel: activeStyle.labelZh,
          mountType,
          controlType,
          widthIn,
          heightIn,
          windowCount,
          windowDims: activeWindowDims,
          pairingMode,
          userPrompt,
          placement: {
            leftPct: winLeftPct,
            topPct: winTopPct,
            spanPct: winSpanPct,
            heightPct: winHeightPct,
          },
          fabricImg,
        });
        setResultUrl(compositeUrl);
      }
    };
    img.src = roomPreviewUrl;
  }, [
    renderMode,
    roomPreviewUrl,
    categoryKey,
    activeSwatch.colorHex,
    activeSwatch.code,
    activeStyle.labelZh,
    mountType,
    controlType,
    widthIn,
    heightIn,
    windowCount,
    activeWindowDims,
    pairingMode,
    userPrompt,
    winLeftPct,
    winTopPct,
    winSpanPct,
    winHeightPct,
    fabricImg,
  ]);

  const loadSamplePhoto = (src: string, label: string) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d");
      ctx?.drawImage(img, 0, 0);
      setRoomPreviewUrl(c.toDataURL("image/jpeg", 0.85));
      setResultUrl("");
      setNotice(`已载入${label}，点击下方“立即生成定制效果图”即可体验。`);
    };
    img.src = src;
  };

  const submitDesignInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryPhone.trim() && !inquiryEmail.trim()) return;
    const dimsText = activeWindowDims.map((d) => `${d.label}:${d.widthIn}x${d.heightIn}"`).join(", ");
    await fetch("/api/v4/public/inquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "quote",
        name: customerName.trim() || "AI 设计访客",
        phone: inquiryPhone.trim(),
        email: inquiryEmail.trim(),
        address: "AI Render Studio",
        details: `${cat.titleZh} (${activeSwatch.code}) · ${windowCount}扇(${pairingMode}) [${dimsText}] · ${mountType}/${controlType} · 参考价 $${livePricing.lineRetail.toFixed(2)} · 预估 ${liveWeight.totalKg}kg · ${userPrompt}`,
      }),
    }).catch(() => {});
    setInquirySaved(true);
  };

  const saveRenderToBag = () => {
    try {
      const prev = JSON.parse(localStorage.getItem("braun-editorial-bag-v1") || "[]");
      const list = Array.isArray(prev) ? prev : [];
      const newItems = activeWindowDims.map((d, idx) => {
        const calc = calculateConfiguredWindow({
          categoryKey,
          swatchCode: activeSwatch.code,
          width: d.widthIn,
          height: d.heightIn,
          quantity: 1,
          mount: mountType,
          styleId: activeStyle.id,
          controlId: liveControl.id,
          liningId: cat.linings[0]?.id || "none",
        });
        const wt = estimateStorefrontWeightKg({
          categoryKey,
          widthIn: d.widthIn,
          heightIn: d.heightIn,
          quantity: 1,
          isMotorized: Boolean(liveControl.isMotorized),
        });
        return {
          id: `${categoryKey}-ai-${Date.now()}-${idx}`,
          categoryKey,
          title: cat.titleZh,
          swatchCode: activeSwatch.code,
          swatchName: activeSwatch.nameZh,
          widthIn: d.widthIn,
          heightIn: d.heightIn,
          qty: 1,
          roomLabel: `${customerName.trim() || "AI 设计方案"} · ${d.label}`,
          mount: mountType,
          controlLabel: liveControl.labelZh,
          liningLabel: cat.linings[0]?.labelZh || "标准工艺",
          unitTotal: calc.unitRetail,
          lineTotal: calc.lineRetail,
          weightKg: wt.totalKg,
        };
      });
      localStorage.setItem("braun-editorial-bag-v1", JSON.stringify([...newItems, ...list]));
      setAddedToBagMsg(`已加入官网报价单（${activeWindowDims.length} 扇 · $${livePricing.lineRetail.toFixed(2)}）`);
    } catch {
      setAddedToBagMsg("保存失败，请检查浏览器存储权限。");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        const maxSide = 1280;
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        c.width = Math.round(img.width * ratio);
        c.height = Math.round(img.height * ratio);
        const ctx = c.getContext("2d");
        ctx?.drawImage(img, 0, 0, c.width, c.height);
        setRoomPreviewUrl(c.toDataURL("image/jpeg", 0.85));
        setResultUrl("");
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const generateRender = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomPreviewUrl) {
      setNotice("请先上传一张现场窗户/房间照片。");
      return;
    }
    setLoading(true);
    setNotice("");
    try {
      const res = await fetch("/api/v4/ai-render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: roomPreviewUrl,
          mimeType: "image/jpeg",
          categoryKey,
          swatchCode: activeSwatch.code,
          styleLabel: activeStyle.labelZh,
          mountType,
          controlType,
          widthIn,
          heightIn,
          windowCount,
          windowDims: activeWindowDims,
          pairingMode,
          userPrompt,
          customerName,
        }),
      });
      const data = await res.json();
      setRenderMode(data.mode || "studio-composite");
      if (data.imageDataUrl) {
        setResultUrl(data.imageDataUrl);
        setNotice("AI 实景效果图已生成！");
      } else {
        // Generate crisp local architectural composite preview onto canvas
        const img = new Image();
        img.onload = () => {
          if (canvasRef.current) {
            const compositeUrl = drawStudioComposite(canvasRef.current, img, {
              categoryKey,
              colorHex: activeSwatch.colorHex,
              swatchCode: activeSwatch.code,
              styleLabel: activeStyle.labelZh,
              mountType,
              controlType,
              widthIn,
              heightIn,
              windowCount,
              windowDims: activeWindowDims,
              pairingMode,
              userPrompt,
              placement: {
                leftPct: winLeftPct,
                topPct: winTopPct,
                spanPct: winSpanPct,
                heightPct: winHeightPct,
              },
              fabricImg,
            });
            setResultUrl(compositeUrl);
          }
        };
        img.src = roomPreviewUrl;
        setNotice(data.notice || "已生成效果图预览。");
      }
    } catch {
      setNotice("生成失败，请检查网络后重试。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#faf9f7] px-4 py-8 text-[#1c1917] sm:px-8">
      <canvas ref={canvasRef} className="hidden" />
      <div className="mx-auto max-w-[1280px]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e7e5e4] pb-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#78716c]">
              BRAUN BLINDS · AI ROOM RENDERING STUDIO
            </div>
            <h1 className="mt-1 font-serif text-2xl sm:text-3xl">窗饰效果图 AI 设计工作台</h1>
            <p className="mt-1 text-xs text-[#57534e]">
              上传客户现场照片，选择产品系列、面料色号与文字描述，一键生成定制安装效果图。
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Link href="/" className="rounded-lg border border-[#d6d3d1] bg-white px-3.5 py-2 hover:border-[#1c1917]">
              返回官网首页
            </Link>
            <Link href="/erp" className="rounded-lg bg-[#1c1917] px-3.5 py-2 text-white hover:bg-[#292524]">
              ERP 控制台
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Left Form */}
          <form onSubmit={generateRender} className="space-y-5 rounded-2xl border border-[#e7e5e4] bg-white p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#57534e]">
                  1. 上传客户现场照片
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => loadSamplePhoto("/media/showcase/roman-shades-hero.jpg", "示例客厅图")}
                    className="text-[11px] text-[#57534e] underline hover:text-[#1c1917]"
                  >
                    示例客厅
                  </button>
                  <button
                    type="button"
                    onClick={() => loadSamplePhoto("/media/showcase/drapery-concept-hero.jpg", "示例落地窗")}
                    className="text-[11px] text-[#57534e] underline hover:text-[#1c1917]"
                  >
                    示例落地窗
                  </button>
                </div>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="mt-2 block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#1c1917] file:px-4 file:py-2 file:text-xs file:font-medium file:text-white"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold text-[#57534e]">2. 产品系列</span>
                <select
                  value={categoryKey}
                  onChange={(e) => {
                    const nextKey = e.target.value as ProductCategoryKey;
                    const nextCat = findCategory(nextKey);
                    setCategoryKey(nextKey);
                    setSwatchCode(nextCat.swatches[0].code);
                    setStyleIdx(0);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#d6d3d1] bg-white px-3 py-2"
                >
                  {STOREFRONT_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.titleZh}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#57534e]">3. 面料色号</span>
                <div className="mt-1 flex items-center gap-2">
                  {activeSwatch.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activeSwatch.imageUrl}
                      alt={activeSwatch.code}
                      className="h-9 w-9 shrink-0 rounded border border-black/10 object-cover"
                    />
                  ) : (
                    <span
                      className="h-9 w-9 shrink-0 rounded border border-black/10"
                      style={{ backgroundColor: activeSwatch.colorHex }}
                    />
                  )}
                  <select
                    value={activeSwatch.code}
                    onChange={(e) => setSwatchCode(e.target.value)}
                    className="w-full rounded-lg border border-[#d6d3d1] bg-white px-3 py-2"
                  >
                    {cat.swatches.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.code} · {s.nameZh}（{s.opacityZh}）
                      </option>
                    ))}
                  </select>
                </div>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold text-[#57534e]">款式与工艺</span>
                <select
                  value={styleIdx}
                  onChange={(e) => setStyleIdx(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3d1] bg-white px-3 py-2"
                >
                  {cat.styles.map((st, idx) => (
                    <option key={st.id} value={idx}>
                      {st.labelZh}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-[#57534e]">客户名称 / 项目备注（可选）</span>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="例如：张先生客厅"
                  className="mt-1 w-full rounded-lg border border-[#d6d3d1] px-3 py-2"
                />
              </label>
            </div>

            <div className="grid grid-cols-4 gap-2 text-xs">
              <label className="block">
                <span className="text-[#57534e]">{windowCount > 1 ? "默认宽 (in)" : "宽 (in)"}</span>
                <input
                  type="number"
                  value={widthIn}
                  onChange={(e) => setWidthIn(Number(e.target.value) || 48)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3d1] px-2.5 py-2"
                />
              </label>
              <label className="block">
                <span className="text-[#57534e]">{windowCount > 1 ? "默认高 (in)" : "高 (in)"}</span>
                <input
                  type="number"
                  value={heightIn}
                  onChange={(e) => setHeightIn(Number(e.target.value) || 72)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3d1] px-2.5 py-2"
                />
              </label>
              <label className="block">
                <span className="text-[#57534e]">安装</span>
                <select
                  value={mountType}
                  onChange={(e) => setMountType(e.target.value as "Inside" | "Outside")}
                  className="mt-1 w-full rounded-lg border border-[#d6d3d1] bg-white px-2 py-2"
                >
                  <option value="Inside">框内装</option>
                  <option value="Outside">框外装</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[#57534e]">控制</span>
                <select
                  value={controlType}
                  onChange={(e) => setControlType(e.target.value as "Manual" | "Motorized")}
                  className="mt-1 w-full rounded-lg border border-[#d6d3d1] bg-white px-2 py-2"
                >
                  <option value="Manual">手动</option>
                  <option value="Motorized">电动</option>
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="block text-xs">
                <span className="font-semibold text-[#57534e]">4. 实际窗户数量</span>
                <div className="mt-1 flex items-center gap-1.5">
                  {[1, 2, 3, 4].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setWindowCount(cnt)}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-medium ${
                        windowCount === cnt
                          ? "border-[#1c1917] bg-[#1c1917] text-white"
                          : "border-[#d6d3d1] bg-white text-[#57534e]"
                      }`}
                    >
                      {cnt} 扇
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={windowCount}
                    onChange={(e) => setWindowCount(Math.min(12, Math.max(1, Number(e.target.value) || 1)))}
                    className="w-14 rounded-lg border border-[#d6d3d1] px-2 py-2 text-center text-xs"
                  />
                </div>
              </div>

              <label className="block text-xs">
                <span className="font-semibold text-[#57534e]">多窗搭配方式</span>
                <select
                  value={pairingMode}
                  onChange={(e) => setPairingMode(e.target.value as "uniform" | "layered" | "split")}
                  className="mt-1 w-full rounded-lg border border-[#d6d3d1] bg-white px-3 py-2"
                >
                  <option value="uniform">全窗统一同款同色</option>
                  <option value="layered">主窗布艺/纱帘 + 侧窗罗马/卷帘混搭</option>
                  <option value="split">每扇窗独立分幅定制</option>
                </select>
              </label>
            </div>

            {windowCount > 1 && (
              <div className="rounded-xl border border-[#e7e5e4] bg-[#faf9f7] p-3 text-xs">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-[#57534e]">
                    各窗尺寸明细（{windowCount} 扇独立宽高）
                  </span>
                  <button
                    type="button"
                    onClick={applyUniformDimsToAll}
                    className="text-[11px] text-[#57534e] underline hover:text-[#1c1917]"
                  >
                    全部设为 {widthIn}&quot;×{heightIn}&quot;
                  </button>
                </div>
                <div className="space-y-2">
                  {activeWindowDims.map((dim, idx) => (
                    <div key={idx} className="grid grid-cols-12 items-center gap-2">
                      <input
                        value={dim.label}
                        onChange={(e) => updateWindowDim(idx, "label", e.target.value)}
                        className="col-span-4 rounded border border-[#d6d3d1] bg-white px-2 py-1.5 text-xs"
                        placeholder={`窗 ${idx + 1}`}
                      />
                      <div className="col-span-4 flex items-center gap-1">
                        <span className="text-[10px] text-[#78716c]">宽</span>
                        <input
                          type="number"
                          min={12}
                          value={dim.widthIn}
                          onChange={(e) => updateWindowDim(idx, "widthIn", e.target.value)}
                          className="w-full rounded border border-[#d6d3d1] bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                      <div className="col-span-4 flex items-center gap-1">
                        <span className="text-[10px] text-[#78716c]">高</span>
                        <input
                          type="number"
                          min={4}
                          value={dim.heightIn}
                          onChange={(e) => updateWindowDim(idx, "heightIn", e.target.value)}
                          className="w-full rounded border border-[#d6d3d1] bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {dimWarnings.length > 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                {dimWarnings.join("；")}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#57534e]">
                5. 客户需求文字描述（风格、光线、安装细节）
              </label>
              <textarea
                rows={3}
                value={userPrompt}
                onChange={(e) => setUserPrompt(e.target.value)}
                placeholder="例如：希望保留原木地板和阳光光线，采用落地满墙蛇形褶布艺帘，顶部藏进窗帘盒..."
                className="mt-1.5 w-full rounded-lg border border-[#d6d3d1] px-3 py-2 text-xs"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((qp, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setUserPrompt(qp)}
                    className="rounded-full border border-[#e7e5e4] bg-[#faf9f7] px-2.5 py-1 text-[10px] text-[#57534e] hover:border-[#1c1917]"
                  >
                    + {qp.slice(0, 18)}...
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#1c1917] py-3 text-xs font-semibold uppercase tracking-widest text-white hover:bg-[#292524] disabled:opacity-50"
            >
              {loading ? "正在生成 AI 效果图..." : "立即生成定制效果图"}
            </button>

            {notice && (
              <div className="rounded-lg border border-[#e7e5e4] bg-[#faf9f7] px-3 py-2 text-xs text-[#44403c]">
                {notice}
              </div>
            )}
          </form>

          {/* Right Preview */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-[#e7e5e4] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f5f5f4] pb-3">
                <div className="text-sm font-semibold">
                  {resultUrl
                    ? showBefore
                      ? "现场原图对比 (Before)"
                      : `生成效果图 (${renderMode === "gemini-ai" ? "Gemini AI 实景渲染" : "智能合成预览"})`
                    : "现场原图与效果预览区"}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {resultUrl && roomPreviewUrl && (
                    <button
                      type="button"
                      onClick={() => setShowBefore((v) => !v)}
                      className="rounded-lg border border-[#d6d3d1] bg-white px-3 py-1.5 text-xs font-medium text-[#1c1917] hover:border-[#1c1917]"
                    >
                      {showBefore ? "切换回效果图" : "对比现场原图"}
                    </button>
                  )}
                  {resultUrl && (
                    <a
                      href={resultUrl}
                      download={`braun-ai-render-${activeSwatch.code}-${windowCount}w.jpg`}
                      className="rounded-lg bg-[#1c1917] px-3 py-1.5 text-xs font-medium text-white"
                    >
                      下载效果图
                    </a>
                  )}
                </div>
              </div>

              <div className="mt-4 flex min-h-[420px] items-center justify-center overflow-hidden rounded-xl bg-[#f4f2ee]">
                {resultUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={showBefore && roomPreviewUrl ? roomPreviewUrl : resultUrl}
                    alt="AI Render Preview"
                    className="max-h-[560px] w-full object-contain"
                  />
                ) : roomPreviewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={roomPreviewUrl} alt="Uploaded Room" className="max-h-[560px] w-full object-contain" />
                ) : (
                  <div className="p-8 text-center text-xs text-[#78716c]">
                    请在左侧上传客户现场照片并填写产品信息，系统将在此展示定制效果图。
                  </div>
                )}
              </div>

              {/* Interactive Window Zone Placement Controls */}
              {resultUrl && renderMode !== "gemini-ai" && (
                <div className="mt-4 rounded-xl border border-[#e7e5e4] bg-[#faf9f7] p-3 text-xs">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-semibold text-[#57534e]">窗帘覆盖位置与比例微调</span>
                    <button
                      type="button"
                      onClick={() => {
                        setWinLeftPct(14);
                        setWinTopPct(14);
                        setWinSpanPct(72);
                        setWinHeightPct(62);
                      }}
                      className="text-[11px] text-[#57534e] underline hover:text-[#1c1917]"
                    >
                      重置位置
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <label className="block">
                      <span className="text-[10px] text-[#78716c]">左边距 {winLeftPct}%</span>
                      <input
                        type="range"
                        min={2}
                        max={45}
                        value={winLeftPct}
                        onChange={(e) => setWinLeftPct(Number(e.target.value))}
                        className="mt-1 w-full accent-[#1c1917]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-[#78716c]">顶部 {winTopPct}%</span>
                      <input
                        type="range"
                        min={4}
                        max={45}
                        value={winTopPct}
                        onChange={(e) => setWinTopPct(Number(e.target.value))}
                        className="mt-1 w-full accent-[#1c1917]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-[#78716c]">总宽度 {winSpanPct}%</span>
                      <input
                        type="range"
                        min={25}
                        max={94}
                        value={winSpanPct}
                        onChange={(e) => setWinSpanPct(Number(e.target.value))}
                        className="mt-1 w-full accent-[#1c1917]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-[#78716c]">垂高 {winHeightPct}%</span>
                      <input
                        type="range"
                        min={25}
                        max={84}
                        value={winHeightPct}
                        onChange={(e) => setWinHeightPct(Number(e.target.value))}
                        className="mt-1 w-full accent-[#1c1917]"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Live Quote & Weight Strip + Save to Bag */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e7e5e4] bg-[#faf9f7] px-4 py-3 text-xs">
                <div>
                  <div className="font-semibold text-[#1c1917]">
                    当前方案参考价：${livePricing.lineRetail.toFixed(2)}{" "}
                    <span className="font-normal text-[#78716c]">
                      （{windowCount} 扇 × ${livePricing.unitRetail.toFixed(2)} · 预估总重 ~{liveWeight.totalKg} kg）
                    </span>
                  </div>
                  {addedToBagMsg && (
                    <div className="mt-1 text-[11px] font-medium text-emerald-700">
                      {addedToBagMsg}{" "}
                      <Link href="/" className="underline">
                        回首页查看报价单 →
                      </Link>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={saveRenderToBag}
                    className="rounded-lg bg-[#1c1917] px-4 py-2 text-xs font-medium text-white hover:bg-[#292524]"
                  >
                    + 按此方案加入报价单
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInquirySaved(false);
                      setInquiryOpen((v) => !v);
                    }}
                    className="rounded-lg border border-[#d6d3d1] bg-white px-3.5 py-2 text-xs font-medium text-[#1c1917] hover:border-[#1c1917]"
                  >
                    提交方案预约量尺
                  </button>
                </div>
              </div>

              {inquiryOpen && (
                <form
                  onSubmit={submitDesignInquiry}
                  className="mt-3 rounded-xl border border-[#e7e5e4] bg-white p-4 text-xs"
                >
                  {inquirySaved ? (
                    <div className="font-medium text-emerald-700">
                      ✓ 已提交当前 AI 设计方案（含 {windowCount} 扇窗尺寸与参考价），顾问将尽快联系您确认量尺与报价！
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-end gap-2.5">
                      <label className="flex-1 min-w-[140px]">
                        <span className="text-[11px] text-[#78716c]">联系电话</span>
                        <input
                          value={inquiryPhone}
                          onChange={(e) => setInquiryPhone(e.target.value)}
                          placeholder="(909) ..."
                          className="mt-1 w-full rounded-lg border border-[#d6d3d1] px-3 py-2"
                        />
                      </label>
                      <label className="flex-1 min-w-[160px]">
                        <span className="text-[11px] text-[#78716c]">联系邮箱</span>
                        <input
                          type="email"
                          value={inquiryEmail}
                          onChange={(e) => setInquiryEmail(e.target.value)}
                          placeholder="name@example.com"
                          className="mt-1 w-full rounded-lg border border-[#d6d3d1] px-3 py-2"
                        />
                      </label>
                      <button
                        type="submit"
                        className="rounded-lg bg-[#1c1917] px-4 py-2 font-medium text-white hover:bg-[#292524]"
                      >
                        确认提交方案
                      </button>
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
