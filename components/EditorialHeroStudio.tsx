"use client";

import { useMemo, useState } from "react";
import {
  calculateConfiguredWindow,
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
  const [motorized, setMotorized] = useState(false);
  const [styleIdx, setStyleIdx] = useState(0);
  const [liningIdx, setLiningIdx] = useState(0);
  const [addHub, setAddHub] = useState(false);
  const [addRemote, setAddRemote] = useState(false);

  const activeSwatch = useMemo(
    () => cat.swatches.find((s) => s.code === swatchCode) || cat.swatches[0],
    [cat, swatchCode],
  );
  const activeStyle = cat.styles[styleIdx] || cat.styles[0];
  const activeLining = cat.linings[liningIdx] || cat.linings[0];
  const manualControl = cat.controls[0];
  const motorControl =
    cat.controls.find((c) => c.id.includes("motor") || c.add > 0) || cat.controls[cat.controls.length - 1];
  const activeControl = motorized ? motorControl : manualControl;

  const widthIn = useMemo(() => {
    const n = Math.max(12, Number(widthInput) || 48);
    return unit === "cm" ? Math.round((n / 2.54) * 10) / 10 : n;
  }, [widthInput, unit]);

  const heightIn = useMemo(() => {
    const n = Math.max(12, Number(heightInput) || 72);
    return unit === "cm" ? Math.round((n / 2.54) * 10) / 10 : n;
  }, [heightInput, unit]);

  const hubOpt = addHub ? SMART_HUB_OPTIONS[1] : SMART_HUB_OPTIONS[0];
  const remoteOpt = addRemote ? REMOTE_OPTIONS[1] : REMOTE_OPTIONS[0];

  const pricing = useMemo(
    () =>
      calculateConfiguredWindow({
        categoryKey,
        width: widthIn,
        height: heightIn,
        quantity: Math.max(1, qty),
        styleId: activeStyle.id,
        controlId: activeControl.id,
        liningId: activeLining.id,
        remoteId: remoteOpt?.id,
        hubId: hubOpt?.id,
      }),
    [categoryKey, widthIn, heightIn, qty, activeStyle.id, activeControl.id, activeLining.id, remoteOpt?.id, hubOpt?.id],
  );

  const selectCategory = (nextKey: ProductCategoryKey) => {
    const nextCat = findCategory(nextKey);
    setCategoryKey(nextKey);
    setSwatchCode(nextCat.swatches[0].code);
    setStyleIdx(0);
    setLiningIdx(0);
    setMotorized(false);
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
  const controlDelta = Math.max(0, (motorControl?.add || 0) - (manualControl?.add || 0));
  const fabricPart = Math.max(0, Math.round((pricing.unitRetail - (motorized ? controlDelta : 0)) * 100) / 100);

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
                `Shown in ${activeSwatch.code} ${activeSwatch.name} · ${activeStyle.labelEn}`,
                `展示款式：${activeSwatch.code} ${activeSwatch.name} · ${activeStyle.labelZh}`,
              )}
            </span>
            <span>{t("Custom Hardware Included", "含定制安装五金")}</span>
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
            <div className="mt-2 font-serif text-xl text-[#1c1917]">${pricing.lineRetail.toFixed(2)}</div>
            <p className="mt-1 text-xs text-[#78716c]">
              {activeSwatch.code} {activeSwatch.name} · {isZh ? activeStyle.labelZh : activeStyle.labelEn} ·{" "}
              {t("Tailored to 1/8\" precision", "1/8 英寸高精度定制")}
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
                      <span className="block truncate text-[10px] text-[#78716c]">{sw.name}</span>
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
                {t("CONTROL SYSTEM", "控制系统")}
              </div>
              <div className="grid grid-cols-2 border border-[#d6d3d1]">
                <button
                  type="button"
                  onClick={() => setMotorized(false)}
                  className={`py-2 text-xs font-medium transition ${
                    !motorized ? "bg-[#1c1917] text-white" : "bg-white text-[#57534e] hover:bg-[#faf9f7]"
                  }`}
                >
                  {t("Manual", "手动")}
                </button>
                <button
                  type="button"
                  onClick={() => setMotorized(true)}
                  className={`py-2 text-xs font-medium transition ${
                    motorized ? "bg-[#1c1917] text-white" : "bg-white text-[#57534e] hover:bg-[#faf9f7]"
                  }`}
                >
                  {controlDelta > 0 ? t(`Motor +$${controlDelta}`, `电动 +$${controlDelta}`) : t("Motorized", "电动")}
                </button>
              </div>
            </div>
          </div>

          {/* Live Breakdown Strip */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 bg-[#f4f2ee] px-3.5 py-2.5 text-[11px] text-[#57534e]">
            <span>
              {widthIn}&quot; × {heightIn}&quot; · {mount} · Qty {qty}
            </span>
            <span>
              {t("Fabric", "面料工艺")}: ${fabricPart.toFixed(2)}
              {motorized && controlDelta > 0 ? ` + Motor $${controlDelta.toFixed(2)}` : ""}
            </span>
          </div>

          {/* Primary Dark CTA */}
          <button
            type="button"
            onClick={() =>
              onAddToBag({
                id: `${categoryKey}-${Date.now()}`,
                categoryKey,
                title: isZh ? titleMeta.zh : titleMeta.en,
                swatchCode: activeSwatch.code,
                swatchName: activeSwatch.name,
                widthIn,
                heightIn,
                qty,
                roomLabel: roomLabel || "Living Room",
                mount,
                controlLabel: isZh ? activeControl.labelZh : activeControl.labelEn,
                liningLabel: isZh ? activeLining.labelZh : activeLining.labelEn,
                unitTotal: pricing.unitRetail,
                lineTotal: pricing.lineRetail,
              })
            }
            className="mt-3.5 w-full bg-[#1c1917] py-3.5 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-[#292524]"
          >
            {t(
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
                  name: activeSwatch.name,
                  category: isZh ? titleMeta.tabZh : titleMeta.tabEn,
                  colorHex: activeSwatch.colorHex,
                })
              }
              className="underline decoration-[#d6d3d1] underline-offset-4 hover:text-[#1c1917]"
            >
              {t("Order free fabric swatches", "免费申领实物色卡")}
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setAddHub((v) => !v)}
                className={addHub ? "font-semibold text-[#1c1917] underline" : "hover:text-[#1c1917]"}
              >
                {addHub ? "✓ Smart Hub ($58)" : "+ Smart Hub ($58)"}
              </button>
              <button
                type="button"
                onClick={() => setAddRemote((v) => !v)}
                className={addRemote ? "font-semibold text-[#1c1917] underline" : "hover:text-[#1c1917]"}
              >
                {addRemote ? "✓ Remote ($32)" : "+ Remote ($32)"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
