"use client";

import { forwardRef, useImperativeHandle, useMemo, useState } from "react";
import {
  calculateConfiguredWindow,
  findCategory,
  STOREFRONT_CATEGORIES,
  TECHNICAL_RESOURCES,
  type PortalLocale,
  type ProductCategoryKey,
} from "@/lib/us-storefront-catalog";

export type StorefrontConfiguratorHandle = {
  jumpToCategory: (key: ProductCategoryKey) => void;
};

export type ProjectCartItem = {
  id: string;
  room: string;
  categoryKey: ProductCategoryKey;
  categoryLabel: string;
  swatchCode: string;
  swatchName: string;
  styleLabel: string;
  controlLabel: string;
  liningLabel: string;
  width: number;
  height: number;
  mount: "Inside" | "Outside";
  quantity: number;
  lineRetail: number;
};

type SwatchRequestItem = {
  code: string;
  name: string;
  category: string;
  colorHex: string;
};

const FRACTIONS = [
  { label: "0\"", val: 0 },
  { label: "1/8\"", val: 0.125 },
  { label: "1/4\"", val: 0.25 },
  { label: "3/8\"", val: 0.375 },
  { label: "1/2\"", val: 0.5 },
  { label: "5/8\"", val: 0.625 },
  { label: "3/4\"", val: 0.75 },
  { label: "7/8\"", val: 0.875 },
];

export const StorefrontConfigurator = forwardRef<
  StorefrontConfiguratorHandle,
  {
    lang: PortalLocale;
    onOpenMeasureModal: (prefillSummary?: string) => void;
  }
>(function StorefrontConfigurator({ lang, onOpenMeasureModal }, ref) {
  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);

  const [categoryKey, setCategoryKey] = useState<ProductCategoryKey>("drapery");
  const cat = useMemo(() => findCategory(categoryKey), [categoryKey]);

  const [swatchCode, setSwatchCode] = useState(cat.swatches[0].code);
  const [styleId, setStyleId] = useState(cat.styles[0].id);
  const [controlId, setControlId] = useState(cat.controls[0].id);
  const [liningId, setLiningId] = useState(cat.linings[0].id);

  const [room, setRoom] = useState("Living Room");
  const [mount, setMount] = useState<"Inside" | "Outside">("Outside");
  const [widthWhole, setWidthWhole] = useState(96);
  const [widthFrac, setWidthFrac] = useState(0);
  const [heightWhole, setHeightWhole] = useState(96);
  const [heightFrac, setHeightFrac] = useState(0);
  const [depth, setDepth] = useState(3);
  const [quantity, setQuantity] = useState(1);
  const [includeAlexaHub, setIncludeAlexaHub] = useState(false);
  const [includeSolarPanel, setIncludeSolarPanel] = useState(false);
  const [includeRemote, setIncludeRemote] = useState(false);
  const [shippingMode, setShippingMode] = useState<"air" | "ocean">("air");

  const [cart, setCart] = useState<ProjectCartItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = JSON.parse(localStorage.getItem("braun-storefront-cart-v1") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [swatches, setSwatches] = useState<SwatchRequestItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = JSON.parse(localStorage.getItem("braun-storefront-swatches-v1") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [swatchSubmitted, setSwatchSubmitted] = useState(false);
  const [swatchAddress, setSwatchAddress] = useState({ name: "", email: "", phone: "", address: "" });
  const [toast, setToast] = useState("");

  const persistCart = (next: ProjectCartItem[]) => {
    setCart(next);
    try {
      localStorage.setItem("braun-storefront-cart-v1", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const persistSwatches = (next: SwatchRequestItem[]) => {
    setSwatches(next);
    try {
      localStorage.setItem("braun-storefront-swatches-v1", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const selectCategory = (nextKey: ProductCategoryKey) => {
    const nextCat = findCategory(nextKey);
    setCategoryKey(nextKey);
    setSwatchCode(nextCat.swatches[0].code);
    setStyleId(nextCat.styles[0].id);
    setControlId(nextCat.controls[0].id);
    setLiningId(nextCat.linings[0].id);
    setMount(nextKey === "drapery" || nextKey === "cornice" ? "Outside" : "Inside");
    setWidthWhole(nextKey === "cornice" ? 96 : nextKey === "z-series" ? 48 : 84);
    setHeightWhole(nextKey === "cornice" ? 12 : nextKey === "z-series" ? 64 : 96);
  };

  useImperativeHandle(ref, () => ({
    jumpToCategory: (key: ProductCategoryKey) => {
      selectCategory(key);
      const el = document.getElementById("configure");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    },
  }));

  const activeSwatch = cat.swatches.find((s) => s.code === swatchCode) || cat.swatches[0];
  const activeStyle = cat.styles.find((s) => s.id === styleId) || cat.styles[0];
  const activeControl = cat.controls.find((c) => c.id === controlId) || cat.controls[0];
  const activeLining = cat.linings.find((l) => l.id === liningId) || cat.linings[0];

  const totalWidth = widthWhole + widthFrac;
  const totalHeight = heightWhole + heightFrac;

  const pricing = useMemo(
    () =>
      calculateConfiguredWindow({
        categoryKey,
        swatchCode: activeSwatch.code,
        styleId: activeStyle.id,
        controlId: activeControl.id,
        liningId: activeLining.id,
        width: totalWidth,
        height: totalHeight,
        depth,
        mount,
        quantity,
        includeAlexaHub,
        includeSolarPanel,
        includeRemote,
        shippingMode,
      }),
    [
      categoryKey,
      activeSwatch.code,
      activeStyle.id,
      activeControl.id,
      activeLining.id,
      totalWidth,
      totalHeight,
      depth,
      mount,
      quantity,
      includeAlexaHub,
      includeSolarPanel,
      includeRemote,
      shippingMode,
    ],
  );

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  };

  const addSwatch = () => {
    if (swatches.some((s) => s.code === activeSwatch.code)) {
      showToast(t("Swatch already in your free sample kit", "该色卡已在免费样品袋中"));
      return;
    }
    if (swatches.length >= 6) {
      showToast(t("Up to 6 free swatches per kit", "每次最多申领 6 块免费色卡"));
      return;
    }
    persistSwatches([
      ...swatches,
      {
        code: activeSwatch.code,
        name: isZh ? activeSwatch.nameZh : activeSwatch.nameEn,
        category: isZh ? cat.titleZh : cat.titleEn,
        colorHex: activeSwatch.colorHex,
      },
    ]);
    setSwatchSubmitted(false);
    showToast(t(`Added ${activeSwatch.code} to Free Swatch Kit`, `已添加 ${activeSwatch.code} 到免费色卡袋`));
  };

  const addToProject = () => {
    if (pricing.hasErrors) {
      showToast(t("Please adjust dimensions within valid limits first", "请先调整尺寸至可制作范围内"));
      return;
    }
    const item: ProjectCartItem = {
      id: `WIN-${Date.now().toString().slice(-5)}`,
      room: room.trim() || t("Window", "窗位"),
      categoryKey,
      categoryLabel: isZh ? cat.titleZh : cat.titleEn,
      swatchCode: activeSwatch.code,
      swatchName: isZh ? activeSwatch.nameZh : activeSwatch.nameEn,
      styleLabel: isZh ? activeStyle.labelZh : activeStyle.labelEn,
      controlLabel: isZh ? activeControl.labelZh : activeControl.labelEn,
      liningLabel: isZh ? activeLining.labelZh : activeLining.labelEn,
      width: totalWidth,
      height: totalHeight,
      mount,
      quantity,
      lineRetail: pricing.lineRetail,
    };
    persistCart([...cart, item]);
    showToast(t("Added window to your Project Quote", "已加入您的项目清单"));
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.lineRetail, 0);

  const buildSummaryText = () => {
    const list = cart.length
      ? cart
      : [
          {
            id: "EST",
            room,
            categoryKey,
            categoryLabel: isZh ? cat.titleZh : cat.titleEn,
            swatchCode: activeSwatch.code,
            swatchName: isZh ? activeSwatch.nameZh : activeSwatch.nameEn,
            styleLabel: isZh ? activeStyle.labelZh : activeStyle.labelEn,
            controlLabel: isZh ? activeControl.labelZh : activeControl.labelEn,
            liningLabel: isZh ? activeLining.labelZh : activeLining.labelEn,
            width: totalWidth,
            height: totalHeight,
            mount,
            quantity,
            lineRetail: pricing.lineRetail,
          },
        ];
    const total = list.reduce((s, x) => s + x.lineRetail, 0);
    return [
      `Braun International LLC — Custom Window Estimate`,
      ...list.map(
        (x, i) =>
          `${i + 1}. ${x.room} | ${x.categoryLabel} | ${x.swatchCode} (${x.swatchName}) | ${x.width}"W x ${x.height}"H (${x.mount}) | ${x.styleLabel} | ${x.controlLabel} | Qty ${x.quantity} = $${x.lineRetail.toFixed(2)}`,
      ),
      `Estimated Product Total: $${total.toFixed(2)} USD`,
    ].join("\n");
  };

  const printBrandedEstimatePdf = () => {
    const list = cart.length
      ? cart
      : [
          {
            id: "EST-1",
            room: room || "Window 1",
            categoryKey,
            categoryLabel: isZh ? cat.titleZh : cat.titleEn,
            swatchCode: activeSwatch.code,
            swatchName: isZh ? activeSwatch.nameZh : activeSwatch.nameEn,
            styleLabel: isZh ? activeStyle.labelZh : activeStyle.labelEn,
            controlLabel: isZh ? activeControl.labelZh : activeControl.labelEn,
            liningLabel: isZh ? activeLining.labelZh : activeLining.labelEn,
            width: totalWidth,
            height: totalHeight,
            mount,
            quantity,
            lineRetail: pricing.lineRetail,
          },
        ];
    const total = list.reduce((s, x) => s + x.lineRetail, 0);
    const deposit = Math.round(total * 0.5 * 100) / 100;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Braun International LLC — Custom Window Estimate</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#172420;margin:32px;line-height:1.5}
  .hdr{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #143e34;padding-bottom:16px}
  h1{margin:0;color:#143e34;font-size:22px;letter-spacing:1px}
  .meta{font-size:12px;color:#55665f;text-align:right}
  table{width:100%;border-collapse:collapse;margin-top:20px;font-size:12px}
  th{background:#143e34;color:#fff;text-align:left;padding:9px 10px;font-size:11px;text-transform:uppercase}
  td{border-bottom:1px solid #e2e8e4;padding:9px 10px;vertical-align:top}
  .num{text-align:right;font-variant-numeric:tabular-nums}
  .tot{margin-top:18px;margin-left:auto;width:280px;font-size:13px}
  .tot div{display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #eceae4}
  .tot .grand{font-size:16px;font-weight:700;color:#143e34;border-top:2px solid #143e34;border-bottom:none;padding-top:8px}
  .foot{margin-top:28px;font-size:11px;color:#62726b;border-top:1px solid #e2e8e4;padding-top:12px}
</style></head><body>
<div class="hdr">
  <div><h1>BRAUN INTERNATIONAL, LLC</h1><div style="font-size:12px;color:#9b7630;font-weight:700">SUN SHADES · CUSTOM DRAPERY &amp; MOTORIZED WINDOW TREATMENTS</div><div style="font-size:11px;color:#55665f;margin-top:4px">2115 S. Hellman Ave, Unit E, Ontario, CA 91761 · SoCal Showroom &amp; Warehouse</div></div>
  <div class="meta"><strong>CUSTOM ESTIMATE</strong><br/>Date: ${new Date().toISOString().slice(0, 10)}<br/>Valid: 30 Days<br/>Currency: USD</div>
</div>
<table><thead><tr><th>#</th><th>Room</th><th>Product &amp; Fabric</th><th>Dimensions &amp; Mount</th><th>Style &amp; Control</th><th class="num">Qty</th><th class="num">Estimate</th></tr></thead><tbody>
${list.map((x, i) => `<tr><td>${i + 1}</td><td><strong>${x.room}</strong></td><td>${x.categoryLabel}<br/><span style="color:#62726b">${x.swatchCode} · ${x.swatchName}</span></td><td>${x.width}&quot; W × ${x.height}&quot; H<br/><span style="color:#62726b">${x.mount} Mount</span></td><td>${x.styleLabel}<br/><span style="color:#62726b">${x.controlLabel} · ${x.liningLabel}</span></td><td class="num">${x.quantity}</td><td class="num"><strong>$${x.lineRetail.toFixed(2)}</strong></td></tr>`).join("")}
</tbody></table>
<div class="tot">
  <div><span>Estimated Product Subtotal</span><strong>$${total.toFixed(2)}</strong></div>
  <div><span>50% Production Deposit</span><span>$${deposit.toFixed(2)}</span></div>
  <div class="grand"><span>Estimated Total (USD)</span><span>$${total.toFixed(2)}</span></div>
</div>
<div class="foot"><strong>Notes:</strong> Estimate excludes applicable CA sales tax (unless resale certificate on file) and on-site installation unless scheduled. Final measurements will be verified during on-site laser measure. Zelle: sundagang91709@gmail.com | Chase Wire: Braun International, LLC.</div>
<script>window.onload=function(){window.print();}</script></body></html>`;
    const w = window.open("", "_blank", "width=920,height=720");
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
    } else {
      showToast(t("Please allow pop-ups to print Estimate PDF", "请允许弹窗以打印/保存 PDF 估算单"));
    }
  };

  return (
    <section id="configure" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#9b7630]">
            {t("STEP-BY-STEP CUSTOM BUILDER", "5 步美式防呆选品与实时报价")}
          </span>
          <h2 className="mt-2 font-serif text-3xl text-[#143e34] sm:text-4xl">
            {t("Configure Your Custom Shades & Drapery", "在线选品 · 自动校验尺寸 · 实时出价")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[#586761]">
            {t(
              "Inspired by Everhem, TwoPages & Blinds.com — pick a style, preview opacity, verify dimensions with built-in error prevention, and order free swatches or book a SoCal measure.",
              "借鉴美国 Everhem / TwoPages / Blinds.com 极简体验：按步选品类、看透光面料、自动校验最大宽度与内装深度，一键领免费色卡或预约南加州上门复尺。",
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/trade"
            className="rounded-lg border border-[#143e34] px-4 py-2.5 text-xs font-semibold text-[#143e34] transition hover:bg-[#143e34] hover:text-white"
          >
            {t("Wholesale / Multi-Window Grid →", "批发商？进入极速网格批单 →")}
          </a>
        </div>
      </div>

      {/* Step 1: Product Category Picker */}
      <div className="mb-8">
        <div className="mb-3 text-xs font-bold uppercase tracking-wider text-[#586761]">
          {t("1. Select Product Category", "第 1 步 · 选择窗帘品类")}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {STOREFRONT_CATEGORIES.map((item) => {
            const active = item.key === categoryKey;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => selectCategory(item.key)}
                className={`group flex flex-col justify-between overflow-hidden rounded-2xl border text-left transition ${
                  active
                    ? "border-[#143e34] bg-[#143e34] text-white shadow-lg ring-2 ring-[#d6aa58]/60"
                    : "border-[#e3ded3] bg-white text-[#172420] hover:border-[#8eab9e]"
                }`}
              >
                <div className="relative h-24 w-full overflow-hidden bg-[#eae6dc]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.heroImage}
                    alt={isZh ? item.titleZh : item.titleEn}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <div className={`text-xs font-bold sm:text-sm ${active ? "text-white" : "text-[#143e34]"}`}>
                      {isZh ? item.titleZh : item.titleEn}
                    </div>
                    <div className={`mt-0.5 text-[10px] leading-snug ${active ? "text-[#cde0d7]" : "text-[#6b7872]"}`}>
                      {isZh ? item.leadTimeZh : item.leadTimeEn}
                    </div>
                  </div>
                  <div className={`mt-2 text-xs font-semibold ${active ? "text-[#e9c87b]" : "text-[#9b7630]"}`}>
                    {t(`From $${item.startingPrice}`, `参考 $${item.startingPrice} 起`)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-column Configurator */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 cols: Steps 2, 3, 4 */}
        <div className="space-y-6 lg:col-span-7">
          {/* Step 2: Swatch & Opacity */}
          <div className="rounded-2xl border border-[#e3ded3] bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#9b7630]">
                  {t("2. Choose Fabric & Opacity", "第 2 步 · 选择面料与遮光等级")}
                </div>
                <p className="mt-1 text-xs text-[#64736c]">{isZh ? cat.taglineZh : cat.taglineEn}</p>
              </div>
              <button
                type="button"
                onClick={addSwatch}
                className="rounded-full border border-[#c99d46] bg-[#fdf8ec] px-3.5 py-1.5 text-xs font-semibold text-[#8c6419] hover:bg-[#f6ead0]"
              >
                {t("+ Order Free Swatch", "+ 免费领这块色卡")}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {cat.swatches.map((sw) => {
                const selected = sw.code === activeSwatch.code;
                return (
                  <button
                    key={sw.code}
                    type="button"
                    onClick={() => setSwatchCode(sw.code)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                      selected
                        ? "border-[#143e34] bg-[#f2f7f4] ring-1 ring-[#143e34]"
                        : "border-[#e6e2d9] bg-[#fcfbf9] hover:border-[#a7beb3]"
                    }`}
                  >
                    {sw.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={sw.imageUrl}
                        alt={sw.code}
                        className="h-12 w-12 shrink-0 rounded-lg border border-black/15 object-cover shadow-inner"
                      />
                    ) : (
                      <span
                        className="h-12 w-12 shrink-0 rounded-lg border border-black/15 shadow-inner"
                        style={{ backgroundColor: sw.colorHex }}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-[#143e34]">
                        {isZh ? sw.nameZh : sw.nameEn}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#6a7872]">
                        <span className="font-mono">{sw.code}</span>
                        <span>·</span>
                        <span className="rounded bg-[#e8f0ec] px-1.5 py-0.5 text-[10px] font-medium text-[#1b5244]">
                          {isZh ? sw.opacityZh : sw.opacity}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Dimensions & Mount */}
          <div className="rounded-2xl border border-[#e3ded3] bg-white p-6 shadow-sm">
            <div className="text-xs font-bold uppercase tracking-wider text-[#9b7630]">
              {t("3. Enter Window Size & Mount Type (Error-Proofed)", "第 3 步 · 输入尺寸与安装方式（自动防呆校验）")}
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#31453e]">
                  {t("Room / Window Label", "房间 / 窗位名称")}
                </label>
                <input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder={t("e.g., Master Bedroom, Living Sliding Door", "例如：主卧、客厅推拉门")}
                  className="mt-1.5 w-full rounded-lg border border-[#d6ddd9] bg-[#fbfcfb] px-3 py-2 text-sm outline-none focus:border-[#143e34]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#31453e]">
                  {t("Mount Type", "安装方式")}
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(["Inside", "Outside"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMount(m)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                        mount === m
                          ? "border-[#143e34] bg-[#143e34] text-white"
                          : "border-[#d6ddd9] bg-white text-[#31453e]"
                      }`}
                    >
                      {m === "Inside" ? t("Inside Mount (IM)", "窗框内装 (IM)") : t("Outside Mount (OM)", "墙面外装 (OM)")}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-[#31453e]">
                  {t("Width (Inches)", "宽度（英寸）")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={400}
                  value={widthWhole}
                  onChange={(e) => setWidthWhole(Number(e.target.value) || 0)}
                  className="mt-1.5 w-full rounded-lg border border-[#d6ddd9] bg-[#fbfcfb] px-3 py-2 text-sm outline-none focus:border-[#143e34]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#31453e]">
                  {t("Width Fraction", "宽度分数")}
                </label>
                <select
                  value={widthFrac}
                  onChange={(e) => setWidthFrac(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-[#d6ddd9] bg-[#fbfcfb] px-3 py-2 text-sm outline-none focus:border-[#143e34]"
                >
                  {FRACTIONS.map((f) => (
                    <option key={f.label} value={f.val}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#31453e]">
                  {t("Height (Inches)", "高度（英寸）")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={heightWhole}
                  onChange={(e) => setHeightWhole(Number(e.target.value) || 0)}
                  className="mt-1.5 w-full rounded-lg border border-[#d6ddd9] bg-[#fbfcfb] px-3 py-2 text-sm outline-none focus:border-[#143e34]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#31453e]">
                  {t("Height Fraction", "高度分数")}
                </label>
                <select
                  value={heightFrac}
                  onChange={(e) => setHeightFrac(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-[#d6ddd9] bg-[#fbfcfb] px-3 py-2 text-sm outline-none focus:border-[#143e34]"
                >
                  {FRACTIONS.map((f) => (
                    <option key={f.label} value={f.val}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {mount === "Inside" && (
                <div>
                  <label className="block text-xs font-semibold text-[#31453e]">
                    {t(`Window Depth (Min ${cat.minInsideDepth}")`, `窗框深度（内装建议 ≥ ${cat.minInsideDepth}"）`)}
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min={0.5}
                    max={12}
                    value={depth}
                    onChange={(e) => setDepth(Number(e.target.value) || 0)}
                    className="mt-1.5 w-full rounded-lg border border-[#d6ddd9] bg-[#fbfcfb] px-3 py-2 text-sm outline-none focus:border-[#143e34]"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#31453e]">
                  {t("Quantity", "套数 / 数量")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1.5 w-full rounded-lg border border-[#d6ddd9] bg-[#fbfcfb] px-3 py-2 text-sm outline-none focus:border-[#143e34]"
                />
              </div>
            </div>

            {/* Interactive Inside vs Outside Mount Visual Diagram (Blinds.com Benchmark) */}
            <div className="mt-4 grid items-center gap-4 rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-4 sm:grid-cols-12">
              <div className="flex justify-center sm:col-span-5">
                <svg viewBox="0 0 220 135" className="h-28 w-full max-w-[210px]">
                  {/* Wall */}
                  <rect x="6" y="6" width="208" height="123" rx="8" fill="#efeae0" stroke="#d5cec0" strokeWidth="1.5" />
                  {/* Window Frame */}
                  <rect x="46" y="24" width="128" height="86" fill="#ffffff" stroke="#8a9a92" strokeWidth="2" />
                  <line x1="110" y1="24" x2="110" y2="110" stroke="#c7d0cb" strokeWidth="1.5" />
                  <line x1="46" y1="67" x2="174" y2="67" stroke="#c7d0cb" strokeWidth="1.5" />
                  {mount === "Inside" ? (
                    <>
                      <rect x="49" y="27" width="122" height="44" fill="#143e34" fillOpacity="0.82" rx="2" />
                      <line x1="49" y1="15" x2="171" y2="15" stroke="#b45439" strokeWidth="2" />
                      <text x="110" y="13" textAnchor="middle" fontSize="9" fontWeight="700" fill="#b45439">
                        W: {totalWidth}&quot; (Inside Frame)
                      </text>
                      <line x1="186" y1="26" x2="186" y2="109" stroke="#143e34" strokeWidth="2" />
                      <text x="190" y="70" fontSize="9" fontWeight="700" fill="#143e34">
                        H: {totalHeight}&quot;
                      </text>
                    </>
                  ) : (
                    <>
                      <rect x="28" y="16" width="164" height="58" fill="#143e34" fillOpacity="0.82" rx="3" />
                      <line x1="28" y1="10" x2="192" y2="10" stroke="#9b7630" strokeWidth="2" />
                      <text x="110" y="124" textAnchor="middle" fontSize="9" fontWeight="700" fill="#9b7630">
                        Outside Overlap W: {totalWidth}&quot; × H: {totalHeight}&quot;
                      </text>
                    </>
                  )}
                </svg>
              </div>
              <div className="space-y-1.5 text-xs text-[#43554e] sm:col-span-7">
                <div className="font-bold text-[#143e34]">
                  {mount === "Inside"
                    ? t("Inside Mount (IM) Measuring Rule", "窗框内装 (IM) 测量与扣尺说明")
                    : t("Outside Mount (OM) Measuring Rule", "墙面外装 (OM) 遮光加宽建议")}
                </div>
                <p className="text-[11px] leading-relaxed text-[#5c6b64]">
                  {mount === "Inside"
                    ? t(
                        "Measure exact window opening width at top, middle & bottom — enter the narrowest width. Factory automatically deducts 1/8\"–1/4\" for smooth clearance.",
                        "分别测量窗框内口上、中、下三处宽度并取最小值填入。工厂生产时会自动扣除 1/8\"–1/4\" 安装间隙，无需自己减尺。",
                      )
                    : t(
                        "Recommended for drapery, shallow frames & maximum blackout. Add 3\"–5\" on each side of the window opening (+10\" total for sliding doors).",
                        "适合布艺窗帘、窗框深度不足或追求极佳遮光效果。建议比窗框每侧多加 3–5 英寸（推拉门总宽通常加宽 10 英寸）。",
                      )}
                </p>
              </div>
            </div>

            {/* Built-in US Error-Proofing Messages */}
            {pricing.issues.length > 0 && (
              <div className="mt-4 space-y-2">
                {pricing.issues.map((issue, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl px-3.5 py-2.5 text-xs ${
                      issue.level === "error"
                        ? "border border-[#e7b7ab] bg-[#fdf0ec] font-semibold text-[#9d351d]"
                        : issue.level === "warning"
                          ? "border border-[#e9d5a1] bg-[#fdf8e8] text-[#845a10]"
                          : "border border-[#cfe2d8] bg-[#f1f7f4] text-[#1c5243]"
                    }`}
                  >
                    {issue.level === "error" ? "⛔ " : issue.level === "warning" ? "⚠️ " : "💡 "}
                    {isZh ? issue.zh : issue.en}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 4: Style, Lining & Motorization */}
          <div className="rounded-2xl border border-[#e3ded3] bg-white p-6 shadow-sm">
            <div className="text-xs font-bold uppercase tracking-wider text-[#9b7630]">
              {t("4. Style, Control & Smart Motorization", "第 4 步 · 选择工艺款式、衬里与智能电机")}
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#31453e]">
                  {t("Header / Pleat / System Style", "工艺 / 褶皱 / 系统款式")}
                </label>
                <select
                  value={activeStyle.id}
                  onChange={(e) => setStyleId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#d6ddd9] bg-[#fbfcfb] px-3 py-2.5 text-sm outline-none focus:border-[#143e34]"
                >
                  {cat.styles.map((st) => (
                    <option key={st.id} value={st.id}>
                      {isZh ? st.labelZh : st.labelEn}
                      {st.addPerUnit > 0 ? ` (+$${st.addPerUnit})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#31453e]">
                  {t("Liner / Hardware Finish", "衬里 / 轨道配置")}
                </label>
                <select
                  value={activeLining.id}
                  onChange={(e) => setLiningId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#d6ddd9] bg-[#fbfcfb] px-3 py-2.5 text-sm outline-none focus:border-[#143e34]"
                >
                  {cat.linings.map((ln) => (
                    <option key={ln.id} value={ln.id}>
                      {isZh ? ln.labelZh : ln.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-[#31453e]">
                {t("Lift / Control System", "升降与操控方式")}
              </label>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {cat.controls.map((ctrl) => {
                  const selected = ctrl.id === activeControl.id;
                  return (
                    <button
                      key={ctrl.id}
                      type="button"
                      onClick={() => setControlId(ctrl.id)}
                      className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                        selected
                          ? "border-[#143e34] bg-[#eef5f1] font-bold text-[#143e34]"
                          : "border-[#e0ddd5] bg-white text-[#46564f]"
                      }`}
                    >
                      <div>{isZh ? ctrl.labelZh : ctrl.labelEn}</div>
                      <div className="mt-0.5 text-[11px] font-normal text-[#798881]">
                        {ctrl.addPerUnit > 0 ? `+$${ctrl.addPerUnit} / unit` : t("Included", "已包含")}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Smart Accessories & Ocean Savings */}
            <div className="mt-4 flex flex-wrap gap-3 border-t border-[#edf0ec] pt-4 text-xs text-[#31453e]">
              {activeControl.isMotorized && (
                <>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#dfe6e1] px-3 py-2">
                    <input
                      type="checkbox"
                      checked={includeRemote}
                      onChange={(e) => setIncludeRemote(e.target.checked)}
                    />
                    <span>{t("Multi-Channel Remote (+$15)", "多通道遥控器 (+$15)")}</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#dfe6e1] px-3 py-2">
                    <input
                      type="checkbox"
                      checked={includeSolarPanel}
                      onChange={(e) => setIncludeSolarPanel(e.target.checked)}
                    />
                    <span>{t("Solar Charging Panel (+$25)", "太阳能充电板 (+$25)")}</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#dfe6e1] px-3 py-2">
                    <input
                      type="checkbox"
                      checked={includeAlexaHub}
                      onChange={(e) => setIncludeAlexaHub(e.target.checked)}
                    />
                    <span>{t("Alexa / Wi-Fi Bridge Hub (+$35)", "Alexa Wi-Fi 网关 (+$35)")}</span>
                  </label>
                </>
              )}
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#dfe6e1] px-3 py-2">
                <input
                  type="checkbox"
                  checked={shippingMode === "ocean"}
                  onChange={(e) => setShippingMode(e.target.checked ? "ocean" : "air")}
                />
                <span>{t("Economy Ocean Freight (-$50/unit, 6–8 wks)", "海运省钱方案（每套减 $50，6–8 周）")}</span>
              </label>
            </div>

            {/* Real Technical Diagram & Cornice / Motor Guides */}
            {(activeStyle.guideImage || activeControl.isMotorized || categoryKey === "cornice") && (
              <div className="mt-4 grid gap-3 rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-3.5 sm:grid-cols-2">
                {activeStyle.guideImage && (
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeStyle.guideImage}
                      alt={activeStyle.labelEn}
                      className="h-16 w-16 rounded-lg border border-[#d6ddd9] bg-white object-contain p-1"
                    />
                    <div className="text-[11px]">
                      <div className="font-bold text-[#143e34]">{t("System Structure Guide", "实拍系统结构示意图")}</div>
                      <div className="text-[#64736c]">{isZh ? activeStyle.labelZh : activeStyle.labelEn}</div>
                    </div>
                  </div>
                )}
                {activeControl.isMotorized && (
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={TECHNICAL_RESOURCES.smartHubGuideImg}
                      alt="Alexa Smart Hub"
                      className="h-16 w-16 rounded-lg border border-[#d6ddd9] bg-white object-contain p-1"
                    />
                    <div className="text-[11px]">
                      <div className="font-bold text-[#143e34]">{t("AOK Motor & Alexa Hub Ready", "AOK 电机与 Alexa 智能网关")}</div>
                      <a
                        href={TECHNICAL_RESOURCES.smartHubManualPdf}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[#1f5b49] underline"
                      >
                        {t("View Pairing Manual (PDF) ↗", "查看中英文配对说明书 ↗")}
                      </a>
                    </div>
                  </div>
                )}
                {categoryKey === "cornice" && (
                  <div className="flex items-center justify-between gap-3 sm:col-span-2">
                    <div className="text-xs text-[#31453e]">
                      <strong>{t("Need an exact cornice drawing?", "需要精准窗帘盒尺寸图纸与报价？")}</strong>
                    </div>
                    <a
                      href={TECHNICAL_RESOURCES.corniceApp}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg bg-[#143e34] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      {t("Open Cornice Drawing Studio ↗", "打开窗帘盒出图报价器 ↗")}
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 cols: Live Summary Card + Project Cart + Free Swatch Kit */}
        <div className="space-y-6 lg:col-span-5">
          {/* Live Instant Price Card */}
          <div className="sticky top-20 space-y-5">
            <div className="overflow-hidden rounded-2xl border border-[#1c4e41] bg-[#143e34] text-white shadow-xl">
              <div className="border-b border-white/10 p-6">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#e1c073]">
                    {t("5. INSTANT CUSTOM ESTIMATE", "第 5 步 · 实时估算价格")}
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px]">
                    {pricing.areaSqFt.toFixed(1)} sq ft
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-serif text-4xl font-semibold text-white">
                    ${pricing.lineRetail.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-xs text-[#bcd3c9]">
                    USD ({quantity} × ${pricing.unitRetail.toFixed(2)})
                  </span>
                </div>
                <div className="mt-2 text-xs text-[#cde0d8]">
                  {isZh ? cat.titleZh : cat.titleEn} · {activeSwatch.code} · {totalWidth}&quot; W × {totalHeight}&quot; H ·{" "}
                  {mount}
                </div>
              </div>

              <div className="space-y-2.5 p-6">
                <button
                  type="button"
                  disabled={pricing.hasErrors}
                  onClick={addToProject}
                  className="w-full rounded-xl bg-[#d6aa58] px-4 py-3 text-sm font-bold text-[#143e34] transition hover:bg-[#e3ba6c] disabled:opacity-45"
                >
                  {t("+ Add Window to Project Estimate", "+ 加入我的窗帘项目清单")}
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenMeasureModal(buildSummaryText())}
                    className="rounded-xl border border-white/25 bg-white/10 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
                  >
                    {t("Book SoCal Measure", "预约免费上门复尺")}
                  </button>
                  <button
                    type="button"
                    onClick={printBrandedEstimatePdf}
                    className="rounded-xl border border-white/25 bg-white/10 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
                  >
                    📄 {t("Save Estimate PDF", "打印/存 PDF 报价单")}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(buildSummaryText());
                    showToast(t("Estimate copied! Paste to SMS or Email.", "报价明细已复制，可直接发微信/短信"));
                  }}
                  className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[11px] font-semibold text-[#dce8e2] transition hover:bg-white/15"
                >
                  📋 {t("Copy Estimate Text (SMS / WeChat)", "一键复制文本明细（微信/短信）")}
                </button>
                <div className="pt-2 text-center text-[11px] text-[#a9c4b8]">
                  {t(
                    "Need dealer pricing or tax-exempt checkout? Sign into our Trade Portal.",
                    "窗帘公司 / 设计师？进入批发门户享专属折扣与免税下单。",
                  )}
                </div>
              </div>
            </div>

            {/* Project Cart */}
            {cart.length > 0 && (
              <div className="rounded-2xl border border-[#e3ded3] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-lg text-[#143e34]">
                    {t(`Project Estimate (${cart.length} windows)`, `当前项目清单（${cart.length} 扇窗）`)}
                  </h3>
                  <strong className="text-base text-[#143e34]">${cartTotal.toFixed(2)}</strong>
                </div>
                <div className="mt-3 divide-y divide-[#edf1ee]">
                  {cart.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                      <div>
                        <div className="font-bold text-[#143e34]">
                          {item.room} · {item.categoryLabel}
                        </div>
                        <div className="text-[#66756f]">
                          {item.swatchCode} · {item.width}&quot;×{item.height}&quot; ({item.mount}) · {item.styleLabel} ·{" "}
                          {item.controlLabel} ×{item.quantity}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#143e34]">${item.lineRetail.toFixed(2)}</span>
                        <button
                          type="button"
                          title={t("Duplicate window", "复制一扇同规格窗")}
                          onClick={() => {
                            persistCart([
                              ...cart,
                              { ...item, id: `WIN-${Date.now().toString().slice(-5)}-${cart.length + 1}`, room: `${item.room} (Copy)` },
                            ]);
                            showToast(t("Cloned window in estimate", "已复制一扇同规格窗"));
                          }}
                          className="rounded bg-[#eef5f1] px-1.5 py-0.5 text-[10px] font-semibold text-[#143e34] hover:bg-[#dcebe3]"
                        >
                          {t("Copy", "复制")}
                        </button>
                        <button
                          type="button"
                          onClick={() => persistCart(cart.filter((x) => x.id !== item.id))}
                          className="text-[#a54c38] hover:underline"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenMeasureModal(buildSummaryText())}
                    className="flex-1 rounded-xl bg-[#143e34] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1e5749]"
                  >
                    {t("Submit Project & Book Measure", "提交清单并预约复尺/下单")}
                  </button>
                </div>
              </div>
            )}

            {/* Free Swatch Kit (Everhem Pattern) */}
            <div id="swatches" className="rounded-2xl border border-[#e3ded3] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#9b7630]">
                    {t("SWATCH-FIRST GUARANTEE", "先看实物再下单")}
                  </div>
                  <h3 className="font-serif text-lg text-[#143e34]">
                    {t(`Free Fabric Swatch Kit (${swatches.length}/6)`, `免费面料色卡袋（${swatches.length}/6）`)}
                  </h3>
                </div>
              </div>

              {swatches.length === 0 ? (
                <p className="mt-2 text-xs text-[#64736c]">
                  {t(
                    "Click '+ Order Free Swatch' on any fabric above — we mail up to 6 complimentary swatches across Southern California & the US.",
                    "点击上方任意面料的“+ 免费领这块色卡”，即可免费邮寄最多 6 块真实面料小样。",
                  )}
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {swatches.map((s) => (
                      <span
                        key={s.code}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#dfe6e1] bg-[#f8faf8] px-2.5 py-1 text-xs"
                      >
                        <span className="h-3 w-3 rounded-full border border-black/15" style={{ background: s.colorHex }} />
                        <span>{s.code}</span>
                        <button
                          type="button"
                          onClick={() => persistSwatches(swatches.filter((x) => x.code !== s.code))}
                          className="ml-1 text-[#994331]"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  {swatchSubmitted ? (
                    <div className="rounded-xl bg-[#e7f3ec] p-3 text-xs font-medium text-[#1b5743]">
                      ✓{" "}
                      {t(
                        "Swatch request saved! Our Ontario, CA showroom will mail your samples within 1 business day.",
                        "色卡申请已记录！我们加州安大略展厅将在 1 个工作日内寄出。",
                      )}
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        try {
                          const prev = JSON.parse(localStorage.getItem("braun-swatch-requests-v1") || "[]");
                          localStorage.setItem(
                            "braun-swatch-requests-v1",
                            JSON.stringify([
                              {
                                id: `SW-${Date.now().toString().slice(-6)}`,
                                ...swatchAddress,
                                swatches,
                                createdAt: new Date().toISOString(),
                              },
                              ...prev,
                            ]),
                          );
                        } catch {
                          // ignore storage quota errors
                        }
                        setSwatchSubmitted(true);
                      }}
                      className="grid gap-2"
                    >
                      <input
                        required
                        value={swatchAddress.name}
                        onChange={(e) => setSwatchAddress({ ...swatchAddress, name: e.target.value })}
                        placeholder={t("Your Name / Company", "您的姓名 / 公司名")}
                        className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          required
                          value={swatchAddress.phone}
                          onChange={(e) => setSwatchAddress({ ...swatchAddress, phone: e.target.value })}
                          placeholder={t("Phone", "联系电话")}
                          className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                        />
                        <input
                          required
                          type="email"
                          value={swatchAddress.email}
                          onChange={(e) => setSwatchAddress({ ...swatchAddress, email: e.target.value })}
                          placeholder={t("Email", "邮箱")}
                          className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                        />
                      </div>
                      <input
                        required
                        value={swatchAddress.address}
                        onChange={(e) => setSwatchAddress({ ...swatchAddress, address: e.target.value })}
                        placeholder={t("Mailing Address (City, CA ZIP)", "邮寄地址（城市、邮编）")}
                        className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-[#143e34] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1e5749]"
                      >
                        {t("Mail My Free Swatches", "免费邮寄色卡给我")}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-[#143e34] px-5 py-3 text-xs font-semibold text-white shadow-2xl">
          ✓ {toast}
        </div>
      )}
    </section>
  );
});

