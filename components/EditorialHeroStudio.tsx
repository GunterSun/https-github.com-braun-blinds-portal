"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  calculateConfiguredWindow,
  estimateStorefrontWeightKg,
  findCategory,
  REMOTE_OPTIONS,
  SMART_HUB_OPTIONS,
  STOREFRONT_CATEGORIES,
  type PortalLocale,
  type ProductCategoryKey,
} from "@/lib/us-storefront-catalog";

export interface EditorialBagItem {
  id: string;
  categoryKey: ProductCategoryKey;
  title: string;
  swatchCode: string;
  swatchName: string;
  widthIn: number;
  heightIn: number;
  qty: number;
  roomLabel: string;
  mount: "Inside" | "Outside";
  controlLabel: string;
  liningLabel: string;
  unitTotal: number;
  lineTotal: number;
  weightKg?: number;
}

const CATEGORY_PHOTOS: Record<ProductCategoryKey, string> = {
  "woven-roman": "/media/showcase/roman-shades-hero.jpg",
  drapery: "/media/showcase/drapery-concept-hero.jpg",
  "roller-zebra": "/media/showcase/zebra-roller-hero.jpg",
  "z-series": "/media/showcase/roman-shades-hero.jpg",
  "sheer-vertical": "/media/showcase/sheer-vertical-hero.jpg",
  cornice: "/media/showcase/cornice-box-hero.jpg",
  "drapery-rod": "/media/showcase/rod-hardware-showcase.jpg",
  "motorized-track": "/media/showcase/motorized-track-hero.jpg",
};

const EDITORIAL_TITLES: Record<ProductCategoryKey, { en: string; zh: string; tabEn: string; tabZh: string }> = {
  "woven-roman": {
    en: "Cordless Tailored Linen Roman Shades",
    zh: "无绳定制亚麻与香格里拉帘",
    tabEn: "ROMAN SHADES",
    tabZh: "罗马帘",
  },
  drapery: {
    en: "Architectural Ripple-Fold Linen Drapery",
    zh: "建筑感蛇形褶定制布艺帘",
    tabEn: "DRAPERY",
    tabZh: "布艺帘",
  },
  "roller-zebra": {
    en: "Dual-Sheer Zebra & Solar Roller Shades",
    zh: "极简卷帘与日夜调光斑马帘",
    tabEn: "ZEBRA & ROLLER",
    tabZh: "卷帘/斑马帘",
  },
  "z-series": {
    en: "Z-Series Bespoke Roman Shades (1/16\")",
    zh: "Z 系列 1/16\" 高精度罗马帘",
    tabEn: "Z-SERIES",
    tabZh: "Z系列",
  },
  "sheer-vertical": {
    en: "Dream Sheer Vertical Curtains",
    zh: "梦幻柔纱竖百叶帘",
    tabEn: "DREAM SHEER",
    tabZh: "梦幻竖帘",
  },
  cornice: {
    en: "Upholstered Tailored Wood Cornice Box",
    zh: "软包定制实木窗帘盒",
    tabEn: "CORNICE",
    tabZh: "窗帘盒",
  },
  "drapery-rod": {
    en: "Architectural Manual Drapery Rod System",
    zh: "极简手工窗帘杆硬件",
    tabEn: "RODS",
    tabZh: "窗帘杆",
  },
  "motorized-track": {
    en: "Silent Smart Motorized Drapery Track",
    zh: "静音智能电动窗帘轨道",
    tabEn: "SMART TRACK",
    tabZh: "电动轨",
  },
};

export function EditorialHeroStudio({
  lang,
  onAddToBag,
  onOrderSwatch,
}: {
  lang: PortalLocale;
  onAddToBag: (item: EditorialBagItem) => void;
  onOrderSwatch: (swatch: { code: string; name: string; category: string; colorHex: string }) => void;
}) {
  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);

  const [categoryKey, setCategoryKey] = useState<ProductCategoryKey>("woven-roman");
  const cat = useMemo(() => findCategory(categoryKey), [categoryKey]);

  const [swatchCode, setSwatchCode] = useState(cat.swatches[0].code);
  const [unit, setUnit] = useState<"in" | "cm">("in");
  const [widthInput, setWidthInput] = useState("48");
  const [heightInput, setHeightInput] = useState("72");
  const [qty, setQty] = useState(1);
  const [roomLabel, setRoomLabel] = useState("Living Room");
  const [mount, setMount] = useState<"Inside" | "Outside">("Inside");
  const [controlIdx, setControlIdx] = useState(0);
  const [styleIdx, setStyleIdx] = useState(0);
  const [liningIdx, setLiningIdx] = useState(0);
  const [addHub, setAddHub] = useState(false);
  const [addRemote, setAddRemote] = useState(false);
  const [measureGuideOpen, setMeasureGuideOpen] = useState(false);

  const activeSwatch = useMemo(
    () => cat.swatches.find((s) => s.code === swatchCode) || cat.swatches[0],
    [cat, swatchCode],
  );
  const activeSwatchName = isZh ? activeSwatch.nameZh : activeSwatch.nameEn;
  const activeStyle = cat.styles[styleIdx] || cat.styles[0];
  const activeLining = cat.linings[liningIdx] || cat.linings[0];
  const activeControl = cat.controls[controlIdx] || cat.controls[0];

  const manualIdx = useMemo(() => {
    const idx = cat.controls.findIndex((c) => !c.isMotorized);
    return idx >= 0 ? idx : 0;
  }, [cat.controls]);

  const motorIdx = useMemo(() => {
    const idx = cat.controls.findIndex((c) => Boolean(c.isMotorized));
    return idx >= 0 ? idx : -1;
  }, [cat.controls]);

  const hasManualAndMotor = useMemo(
    () => cat.controls.some((c) => !c.isMotorized) && cat.controls.some((c) => Boolean(c.isMotorized)),
    [cat.controls],
  );
  const isMotorizedSelected = Boolean(activeControl?.isMotorized);

  const widthIn = useMemo(() => {
    const n = Math.max(1, Number(widthInput) || 48);
    return unit === "cm" ? Math.round((n / 2.54) * 10) / 10 : n;
  }, [widthInput, unit]);

  const heightIn = useMemo(() => {
    const n = Math.max(1, Number(heightInput) || 72);
    return unit === "cm" ? Math.round((n / 2.54) * 10) / 10 : n;
  }, [heightInput, unit]);

  const hubOpt = addHub ? SMART_HUB_OPTIONS.find((h) => h.addOneTime > 0) || SMART_HUB_OPTIONS[2] : SMART_HUB_OPTIONS[0];
  const remoteOpt = addRemote
    ? REMOTE_OPTIONS.find((r) => r.addPerOrderLine > 0) || REMOTE_OPTIONS[2]
    : REMOTE_OPTIONS[0];

  const pricing = useMemo(
    () =>
      calculateConfiguredWindow({
        categoryKey,
        swatchCode: activeSwatch.code,
        width: widthIn,
        height: heightIn,
        quantity: Math.max(1, qty),
        mount,
        styleId: activeStyle.id,
        controlId: activeControl.id,
        liningId: activeLining.id,
        remoteId: remoteOpt?.id,
        hubId: hubOpt?.id,
      }),
    [
      categoryKey,
      activeSwatch.code,
      widthIn,
      heightIn,
      qty,
      mount,
      activeStyle.id,
      activeControl.id,
      activeLining.id,
      remoteOpt?.id,
      hubOpt?.id,
    ],
  );

  const controlDelta = useMemo(() => {
    if (!hasManualAndMotor || motorIdx < 0) return 0;
    const manualCalc = calculateConfiguredWindow({
      categoryKey,
      swatchCode: activeSwatch.code,
      width: widthIn,
      height: heightIn,
      quantity: 1,
      mount,
      styleId: activeStyle.id,
      controlId: cat.controls[manualIdx].id,
      liningId: activeLining.id,
    });
    const motorCalc = calculateConfiguredWindow({
      categoryKey,
      swatchCode: activeSwatch.code,
      width: widthIn,
      height: heightIn,
      quantity: 1,
      mount,
      styleId: activeStyle.id,
      controlId: cat.controls[motorIdx].id,
      liningId: activeLining.id,
    });
    return Math.max(0, Math.round((motorCalc.unitRetail - manualCalc.unitRetail) * 100) / 100);
  }, [hasManualAndMotor, motorIdx, manualIdx, categoryKey, activeSwatch.code, widthIn, heightIn, mount, activeStyle.id, activeLining.id, cat.controls]);

  const selectCategory = (nextKey: ProductCategoryKey) => {
    const nextCat = findCategory(nextKey);
    setCategoryKey(nextKey);
    setSwatchCode(nextCat.swatches[0].code);
    setStyleIdx(0);
    setLiningIdx(0);
    setControlIdx(0);
    setAddHub(false);
    setAddRemote(false);

    // Keep dimensions valid for the selected category (e.g., cornice height is 4"-20")
    const clampedW = Math.min(nextCat.maxWidth, Math.max(nextCat.minWidth, widthIn));
    const defaultH = nextKey === "cornice" ? 12 : Math.min(nextCat.maxHeight, Math.max(nextCat.minHeight, heightIn < nextCat.minHeight ? 72 : heightIn));
    const clampedH = Math.min(nextCat.maxHeight, Math.max(nextCat.minHeight, defaultH));
    if (clampedW !== widthIn) {
      setWidthInput(unit === "cm" ? String(Math.round(clampedW * 2.54)) : String(clampedW));
    }
    if (clampedH !== heightIn) {
      setHeightInput(unit === "cm" ? String(Math.round(clampedH * 2.54)) : String(clampedH));
    }
  };

  const switchUnit = (nextUnit: "in" | "cm") => {
    if (nextUnit === unit) return;
    const w = Number(widthInput) || 48;
    const h = Number(heightInput) || 72;
    if (nextUnit === "cm") {
      setWidthInput(String(Math.round(w * 2.54)));
      setHeightInput(String(Math.round(h * 2.54)));
    } else {
      setWidthInput(String(Math.round((w / 2.54) * 10) / 10));
      setHeightInput(String(Math.round((h / 2.54) * 10) / 10));
    }
    setUnit(nextUnit);
  };

  const titleMeta = EDITORIAL_TITLES[categoryKey];
  const unitWithoutMotorDelta = isMotorizedSelected
    ? Math.max(0, Math.round((pricing.unitRetail - controlDelta) * 100) / 100)
    : pricing.unitRetail;

  return (
    <section id="studio" className="mx-auto max-w-[1280px] px-4 py-8 sm:px-8 lg:py-12">
      <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left: Clean Architectural Photography */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden bg-[#f4f2ee]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={CATEGORY_PHOTOS[categoryKey]}
              alt={isZh ? titleMeta.zh : titleMeta.en}
              className="aspect-[4/4.4] w-full object-cover transition-opacity duration-300"
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#78716c]">
            <span>
              {t(
                `Shown in ${activeSwatch.code} ${activeSwatchName} · ${activeStyle.labelEn}`,
                `展示款式：${activeSwatch.code} ${activeSwatchName} · ${activeStyle.labelZh}`,
              )}
            </span>
            <Link
              href={`/ai-render?category=${categoryKey}&swatch=${encodeURIComponent(activeSwatch.code)}&w=${widthIn}&h=${heightIn}&qty=${qty}&mount=${mount}&control=${isMotorizedSelected ? "Motorized" : "Manual"}`}
              className="underline decoration-[#d6d3d1] underline-offset-4 hover:text-[#1c1917]"
            >
              {t("Preview in your room (AI) →", "上传实景图看 AI 效果图 →")}
            </Link>
          </div>
        </div>

        {/* Right: Minimalist Editorial Customizer */}
        <div className="lg:col-span-6">
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-5 border-b border-[#e7e5e4] pb-2.5">
            {STOREFRONT_CATEGORIES.map((item) => {
              const active = item.key === categoryKey;
              const meta = EDITORIAL_TITLES[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => selectCategory(item.key)}
                  className={`relative pb-2 text-[11px] font-medium tracking-[0.16em] transition ${
                    active ? "text-[#1c1917]" : "text-[#a8a29e] hover:text-[#44403c]"
                  }`}
                >
                  {isZh ? meta.tabZh : meta.tabEn}
                  {active && <span className="absolute inset-x-0 -bottom-[11px] h-[1.5px] bg-[#1c1917]" />}
                </button>
              );
            })}
          </div>

          {/* Serif Title & Live Price */}
          <div className="mt-6">
            <h1 className="font-serif text-[28px] leading-tight tracking-tight text-[#1c1917] sm:text-[32px]">
              {isZh ? titleMeta.zh : titleMeta.en}
            </h1>
            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <span className="font-serif text-2xl text-[#1c1917]">${pricing.lineRetail.toFixed(2)}</span>
              {(qty > 1 || pricing.remoteOneTime > 0 || pricing.hubOneTime > 0) && (
                <span className="text-xs text-[#78716c]">
                  {t(
                    `$${pricing.unitRetail.toFixed(2)} / unit × ${qty}`,
                    `单价 $${pricing.unitRetail.toFixed(2)} × ${qty}`,
                  )}
                  {pricing.remoteOneTime > 0 ? ` + $${pricing.remoteOneTime} ${t("Remote", "遥控")}` : ""}
                  {pricing.hubOneTime > 0 ? ` + $${pricing.hubOneTime} Hub` : ""}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#78716c]">
              {activeSwatch.code} {activeSwatchName} · {isZh ? activeSwatch.opacityZh : activeSwatch.opacity} ·{" "}
              {isZh ? activeStyle.labelZh : activeStyle.labelEn} ·{" "}
              {t(`Lead time ${cat.leadTimeEn}`, `工期 ${cat.leadTimeZh}`)}
            </p>
          </div>

          {/* Fabric Swatches */}
          <div className="mt-6">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-[#78716c]">
              <span>
                {t("FABRIC", "面料")} — <strong className="font-semibold text-[#1c1917]">{activeSwatch.code}</strong>
              </span>
              <button
                type="button"
                onClick={() => setLiningIdx((prev) => (prev + 1) % cat.linings.length)}
                className="normal-case tracking-normal text-[#57534e] underline decoration-[#d6d3d1] underline-offset-4 hover:text-[#1c1917]"
              >
                {isZh ? activeLining.labelZh : activeLining.labelEn}
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {cat.swatches.map((sw) => {
                const selected = sw.code === activeSwatch.code;
                const swName = isZh ? sw.nameZh : sw.nameEn;
                return (
                  <button
                    key={sw.code}
                    type="button"
                    onClick={() => setSwatchCode(sw.code)}
                    className={`flex items-center gap-2.5 border px-2.5 py-2 text-left transition ${
                      selected
                        ? "border-[#1c1917] bg-white"
                        : "border-[#e7e5e4] bg-white hover:border-[#a8a29e]"
                    }`}
                  >
                    {sw.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={sw.imageUrl}
                        alt={sw.code}
                        className="h-7 w-7 shrink-0 border border-black/10 object-cover"
                      />
                    ) : (
                      <span
                        className="h-7 w-7 shrink-0 border border-black/10"
                        style={{ backgroundColor: sw.colorHex }}
                      />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-semibold text-[#1c1917]">{sw.code}</span>
                      <span className="block truncate text-[10px] text-[#78716c]">{swName}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Style / Silhouette Selector */}
          {cat.styles.length > 1 && (
            <div className="mt-5">
              <div className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-[#78716c]">
                {t("STYLE & TAILORING", "款式与工艺")}
              </div>
              <div className="flex flex-wrap gap-2">
                {cat.styles.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStyleIdx(idx)}
                    className={`border px-3 py-1.5 text-[11px] font-medium transition ${
                      idx === styleIdx
                        ? "border-[#1c1917] bg-[#1c1917] text-white"
                        : "border-[#d6d3d1] bg-white text-[#57534e] hover:border-[#1c1917]"
                    }`}
                  >
                    {isZh ? st.labelZh : st.labelEn}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Dimensions */}
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-[0.14em] text-[#78716c]">
                {t("DIMENSIONS", "尺寸规格")}
              </span>
              <div className="flex items-center gap-3 text-[11px]">
                <button
                  type="button"
                  onClick={() => setMeasureGuideOpen((v) => !v)}
                  className="text-[#78716c] underline decoration-[#d6d3d1] underline-offset-4 hover:text-[#1c1917]"
                >
                  {t("Measure guide", "测量指南")}
                </button>
                <button
                  type="button"
                  onClick={() => switchUnit("cm")}
                  className={unit === "cm" ? "font-semibold text-[#1c1917] underline underline-offset-4" : "text-[#a8a29e]"}
                >
                  Centimeters
                </button>
                <button
                  type="button"
                  onClick={() => switchUnit("in")}
                  className={unit === "in" ? "font-semibold text-[#1c1917] underline underline-offset-4" : "text-[#a8a29e]"}
                >
                  Inches
                </button>
              </div>
            </div>

            {measureGuideOpen && (
              <div className="mt-2.5 border border-[#e7e5e4] bg-[#faf9f7] p-3 text-[11px] leading-relaxed text-[#57534e]">
                <div>
                  <strong className="text-[#1c1917]">{t("Inside Mount:", "框内装：")}</strong>{" "}
                  {t(
                    `Measure exact window opening to the nearest 1/8" (min recess depth ${cat.minInsideDepth}"). Factory takes standard clearance deductions automatically.`,
                    `按窗框内径实测并精确到 1/8"（需窗框深度 ≥ ${cat.minInsideDepth}"），工厂生产时会自动扣减标准安装余量。`,
                  )}
                </div>
                <div className="mt-1">
                  <strong className="text-[#1c1917]">{t("Outside Mount:", "框外装：")}</strong>{" "}
                  {t(
                    "Measure the exact area to cover (typically +3\" to +5\" wider & taller than trim for optimal light seal).",
                    "测量希望遮盖的总区域（通常建议比窗框宽出 3\"–5\"，遮光与包边效果最佳）。",
                  )}
                </div>
              </div>
            )}

            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <label className="block">
                <span className="mb-1 block text-[10px] text-[#78716c]">
                  {t(`Width (${unit})`, `宽度 (${unit})`)}
                </span>
                <input
                  type="number"
                  min={12}
                  step="0.5"
                  value={widthInput}
                  onChange={(e) => setWidthInput(e.target.value)}
                  className="w-full border border-[#d6d3d1] bg-white px-3 py-2 text-xs text-[#1c1917] focus:border-[#1c1917] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] text-[#78716c]">
                  {t(`Height (${unit})`, `高度 (${unit})`)}
                </span>
                <input
                  type="number"
                  min={12}
                  step="0.5"
                  value={heightInput}
                  onChange={(e) => setHeightInput(e.target.value)}
                  className="w-full border border-[#d6d3d1] bg-white px-3 py-2 text-xs text-[#1c1917] focus:border-[#1c1917] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] text-[#78716c]">{t("Qty", "数量")}</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full border border-[#d6d3d1] bg-white px-3 py-2 text-xs text-[#1c1917] focus:border-[#1c1917] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] text-[#78716c]">{t("Room Label", "房间位置")}</span>
                <input
                  type="text"
                  value={roomLabel}
                  onChange={(e) => setRoomLabel(e.target.value)}
                  className="w-full border border-[#d6d3d1] bg-white px-3 py-2 text-xs text-[#1c1917] focus:border-[#1c1917] focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Mount Type & Control System */}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-[#78716c]">
                {t("MOUNT TYPE", "安装方式")}
              </div>
              <div className="grid grid-cols-2 border border-[#d6d3d1]">
                {(["Inside", "Outside"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMount(m)}
                    className={`py-2 text-xs font-medium transition ${
                      mount === m ? "bg-[#1c1917] text-white" : "bg-white text-[#57534e] hover:bg-[#faf9f7]"
                    }`}
                  >
                    {m === "Inside" ? t("Inside", "框内装") : t("Outside", "框外装")}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-[#78716c]">
                {hasManualAndMotor
                  ? t("CONTROL SYSTEM", "控制系统")
                  : categoryKey === "cornice"
                    ? t("TRIM & FINISHING", "包边与装饰工艺")
                    : t("SYSTEM SPEC", "系统配置")}
              </div>
              {hasManualAndMotor ? (
                <div className="grid grid-cols-2 border border-[#d6d3d1]">
                  <button
                    type="button"
                    onClick={() => {
                      setControlIdx(manualIdx);
                      setAddHub(false);
                      setAddRemote(false);
                    }}
                    className={`py-2 text-xs font-medium transition ${
                      !isMotorizedSelected ? "bg-[#1c1917] text-white" : "bg-white text-[#57534e] hover:bg-[#faf9f7]"
                    }`}
                  >
                    {t("Manual", "手动")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setControlIdx(motorIdx)}
                    className={`py-2 text-xs font-medium transition ${
                      isMotorizedSelected ? "bg-[#1c1917] text-white" : "bg-white text-[#57534e] hover:bg-[#faf9f7]"
                    }`}
                  >
                    {controlDelta > 0
                      ? t(`Motor +$${controlDelta.toFixed(0)}`, `电动 +$${controlDelta.toFixed(0)}`)
                      : t("Motorized", "电动")}
                  </button>
                </div>
              ) : (
                <select
                  value={controlIdx}
                  onChange={(e) => setControlIdx(Number(e.target.value) || 0)}
                  className="w-full border border-[#d6d3d1] bg-white px-3 py-2 text-xs text-[#1c1917] focus:border-[#1c1917] focus:outline-none"
                >
                  {cat.controls.map((ctrl, idx) => (
                    <option key={ctrl.id} value={idx}>
                      {isZh ? ctrl.labelZh : ctrl.labelEn}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Live Breakdown Strip */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 bg-[#f4f2ee] px-3.5 py-2.5 text-[11px] text-[#57534e]">
            <span>
              {widthIn}&quot; × {heightIn}&quot; ({pricing.areaSqFt} sq.ft) · {mount} · Qty {qty} ·{" "}
              {t(
                `~${estimateStorefrontWeightKg({ categoryKey, widthIn, heightIn, quantity: qty, isMotorized: isMotorizedSelected }).totalKg} kg`,
                `预估 ${estimateStorefrontWeightKg({ categoryKey, widthIn, heightIn, quantity: qty, isMotorized: isMotorizedSelected }).totalKg} kg`,
              )}
            </span>
            <span>
              {hasManualAndMotor && isMotorizedSelected && controlDelta > 0
                ? `${t("Base", "基础")}: $${unitWithoutMotorDelta.toFixed(2)} + ${t("Motor", "电机")} $${controlDelta.toFixed(2)}`
                : `${t("Unit", "单价")}: $${pricing.unitRetail.toFixed(2)}`}
              {pricing.remoteOneTime > 0 ? ` + ${t("Remote", "遥控")} $${pricing.remoteOneTime}` : ""}
              {pricing.hubOneTime > 0 ? ` + Hub $${pricing.hubOneTime}` : ""}
            </span>
          </div>

          {/* Dimension / Engineering Notices */}
          {pricing.issues.filter((i) => i.level !== "info").length > 0 && (
            <div className="mt-3 space-y-1.5">
              {pricing.issues
                .filter((i) => i.level !== "info")
                .map((issue, idx) => (
                  <div
                    key={idx}
                    className={`border px-3 py-2 text-[11px] ${
                      issue.level === "error"
                        ? "border-red-300 bg-red-50 text-red-800"
                        : "border-amber-300 bg-amber-50 text-amber-900"
                    }`}
                  >
                    {isZh ? issue.zh : issue.en}
                  </div>
                ))}
            </div>
          )}

          {/* Primary Dark CTA */}
          <button
            type="button"
            disabled={pricing.hasErrors}
            onClick={() =>
              onAddToBag({
                id: `${categoryKey}-${Date.now()}`,
                categoryKey,
                title: isZh ? titleMeta.zh : titleMeta.en,
                swatchCode: activeSwatch.code,
                swatchName: activeSwatchName,
                widthIn,
                heightIn,
                qty,
                roomLabel: roomLabel || "Living Room",
                mount,
                controlLabel: isZh ? activeControl.labelZh : activeControl.labelEn,
                liningLabel: isZh ? activeLining.labelZh : activeLining.labelEn,
                unitTotal: pricing.unitRetail,
                lineTotal: pricing.lineRetail,
                weightKg: estimateStorefrontWeightKg({
                  categoryKey,
                  widthIn,
                  heightIn,
                  quantity: qty,
                  isMotorized: isMotorizedSelected,
                }).totalKg,
              })
            }
            className="mt-3.5 w-full bg-[#1c1917] py-3.5 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-[#292524] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {pricing.hasErrors
              ? t("ADJUST DIMENSIONS TO QUOTE", "请调整尺寸至可制作范围")
              : t(
                  `+ ADD TO QUOTE BAG — $${pricing.lineRetail.toFixed(2)}`,
                  `+ 加入报价单 — $${pricing.lineRetail.toFixed(2)}`,
                )}
          </button>

          {/* Bottom Utility Links */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#78716c]">
            <button
              type="button"
              onClick={() =>
                onOrderSwatch({
                  code: activeSwatch.code,
                  name: activeSwatchName,
                  category: isZh ? titleMeta.tabZh : titleMeta.tabEn,
                  colorHex: activeSwatch.colorHex,
                })
              }
              className="underline decoration-[#d6d3d1] underline-offset-4 hover:text-[#1c1917]"
            >
              {t("Order free fabric swatches", "免费申领实物色卡")}
            </button>
            {(hasManualAndMotor || isMotorizedSelected) && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const next = !addHub;
                    setAddHub(next);
                    if (next && !isMotorizedSelected && motorIdx >= 0) {
                      setControlIdx(motorIdx);
                    }
                  }}
                  className={addHub ? "font-semibold text-[#1c1917] underline" : "hover:text-[#1c1917]"}
                >
                  {addHub ? t("✓ Smart Hub (+$40)", "✓ 智能网关 (+$40)") : t("+ Smart Hub ($40)", "+ 智能网关 ($40)")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !addRemote;
                    setAddRemote(next);
                    if (next && !isMotorizedSelected && motorIdx >= 0) {
                      setControlIdx(motorIdx);
                    }
                  }}
                  className={addRemote ? "font-semibold text-[#1c1917] underline" : "hover:text-[#1c1917]"}
                >
                  {addRemote ? t("✓ Remote (+$10)", "✓ 遥控器 (+$10)") : t("+ Remote ($10)", "+ 遥控器 ($10)")}
                </button>
              </div>
            )}
          </div>
          {/* Trust & Warranty Micro-Bar (Industry Benchmark: Fit Guarantee + Child Safety + Motor Warranty) */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e7e5e4] pt-3 text-[10px] uppercase tracking-[0.12em] text-[#78716c]">
            <span>{t("Perfect-Fit Guarantee", "尺寸合身保障")}</span>
            <span>·</span>
            <span>{t("Child-Safe Cordless", "无绳儿童安全")}</span>
            <span>·</span>
            <span>
              {isMotorizedSelected
                ? t("5-Yr Motor Warranty · Lithium / AC", "电机 5 年质保 · 锂电/强电可选")
                : t("2–3 Wk Factory Direct", "2–3 周工厂直发")}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
