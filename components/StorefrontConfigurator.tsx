"use client";

import { forwardRef, useImperativeHandle, useMemo, useState } from "react";
import {
  calculateConfiguredWindow,
  CORNICE_STYLE_PARAM_MAP,
  FABRIC_PRICE_GRADES,
  findCategory,
  findRemoteChannelOption,
  findRemoteOption,
  findSmartHubOption,
  LEAD_TIME_PRESETS,
  REMOTE_CHANNEL_OPTIONS,
  REMOTE_OPTIONS,
  SMART_HUB_OPTIONS,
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
  priceGrade?: string;
  manualUnitPrice?: number;
  styleLabel: string;
  controlLabel: string;
  liningLabel: string;
  remoteLabel?: string;
  remoteChannel?: string;
  hubLabel?: string;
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
  const [priceGrade, setPriceGrade] = useState("");
  const [manualUnitPrice, setManualUnitPrice] = useState("");
  const [styleId, setStyleId] = useState(cat.styles[0].id);
  const [controlId, setControlId] = useState(cat.controls[0].id);
  const [liningId, setLiningId] = useState(cat.linings[0].id);

  const [room, setRoom] = useState("Living Room");
  const [mount, setMount] = useState<"Inside" | "Outside">("Outside");
  const [widthWhole, setWidthWhole] = useState(96);
  const [widthFrac, setWidthFrac] = useState(0);
  const [heightWhole, setHeightWhole] = useState(96);
  const [heightFrac, setHeightFrac] = useState(0);
  const [depth, setDepth] = useState(3.5);
  const [quantity, setQuantity] = useState(1);
  const [remoteId, setRemoteId] = useState("none");
  const [remoteChannel, setRemoteChannel] = useState("CH-1");
  const [hubId, setHubId] = useState("none");
  const [includeSolarPanel, setIncludeSolarPanel] = useState(false);
  const [shippingMode, setShippingMode] = useState<"air" | "ocean">("air");
  const [customLeadTime, setCustomLeadTime] = useState("");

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
    setMount(
      nextKey === "drapery" || nextKey === "cornice" || nextKey === "drapery-rod" || nextKey === "motorized-track"
        ? "Outside"
        : "Inside",
    );
    setWidthWhole(
      nextKey === "cornice"
        ? 96
        : nextKey === "drapery-rod" || nextKey === "motorized-track"
          ? 120
          : nextKey === "z-series"
            ? 48
            : 84,
    );
    setHeightWhole(
      nextKey === "cornice"
        ? 12
        : nextKey === "drapery-rod" || nextKey === "motorized-track"
          ? 96
          : nextKey === "z-series"
            ? 64
            : 96,
    );
  };

  useImperativeHandle(ref, () => ({
    jumpToCategory: (key: ProductCategoryKey) => {
      selectCategory(key);
      const el = document.getElementById("configure");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    },
  }));

  const matchedSwatch = cat.swatches.find((s) => s.code.toUpperCase() === swatchCode.trim().toUpperCase()) || null;
  const activeSwatch = matchedSwatch || {
    code: swatchCode.trim() || cat.swatches[0].code,
    nameEn: swatchCode.trim() ? `Custom Fabric (${swatchCode.trim()})` : cat.swatches[0].nameEn,
    nameZh: swatchCode.trim() ? `自定义面料 (${swatchCode.trim()})` : cat.swatches[0].nameZh,
    colorHex: "#D8D2C5",
    opacity: "Blackout" as const,
    opacityZh: "自定义",
  };
  const activeStyle = cat.styles.find((s) => s.id === styleId) || cat.styles[0];
  const activeControl = cat.controls.find((c) => c.id === controlId) || cat.controls[0];
  const activeLining = cat.linings.find((l) => l.id === liningId) || cat.linings[0];
  const activeRemote = findRemoteOption(remoteId);
  const activeChannel = findRemoteChannelOption(remoteChannel);
  const activeHub = findSmartHubOption(hubId);
  const parsedManualPrice = manualUnitPrice.trim() ? Number(manualUnitPrice) : null;

  const totalWidth = widthWhole + widthFrac;
  const totalHeight = heightWhole + heightFrac;

  const corniceStudioUrl = useMemo(() => {
    const mappedStyle = CORNICE_STYLE_PARAM_MAP[activeStyle.id] || "Linear";
    const params = new URLSearchParams({
      style: mappedStyle,
      w: String(totalWidth),
      h: String(totalHeight),
      d: String(depth || 3.5),
      qty: String(quantity),
      fabric: activeSwatch.code,
      room: room || "Living Room",
    });
    return `${TECHNICAL_RESOURCES.corniceApp}?${params.toString()}`;
  }, [activeStyle.id, totalWidth, totalHeight, depth, quantity, activeSwatch.code, room]);

  const corniceFrontPath = useMemo(() => {
    const x = 36;
    const y = 26;
    const sw = 248;
    const sh = 76;
    const bottom = y + sh;
    switch (activeStyle.id) {
      case "arch":
        return `M${x} ${y} H${x + sw} V${bottom} H${x + sw - 26} Q${x + sw / 2} ${bottom - 42} ${x + 26} ${bottom} H${x} Z`;
      case "casual":
        return `M${x} ${y} H${x + sw} V${bottom} H${x + sw - 34} V${bottom - 20} H${x + 34} V${bottom} H${x} Z`;
      case "deco":
        return `M${x} ${y} H${x + sw} V${bottom} H${x + sw - 24} V${bottom - 12} H${x + sw - 48} V${bottom - 24} H${x + 48} V${bottom - 12} H${x + 24} V${bottom} H${x} Z`;
      case "wide-scallop":
        return `M${x} ${y} H${x + sw} V${bottom} Q${x + sw * 0.85} ${bottom + 8} ${x + sw * 0.7} ${bottom - 18} Q${x + sw * 0.5} ${bottom + 14} ${x + sw * 0.3} ${bottom - 18} Q${x + sw * 0.15} ${bottom + 8} ${x} ${bottom} Z`;
      case "scallop":
        return `M${x} ${y} H${x + sw} V${bottom} Q${x + sw * 0.84} ${bottom + 5} ${x + sw * 0.67} ${bottom - 20} Q${x + sw * 0.5} ${bottom + 16} ${x + sw * 0.33} ${bottom - 20} Q${x + sw * 0.16} ${bottom + 5} ${x} ${bottom} Z`;
      case "partial-arch":
        return `M${x} ${y} H${x + sw} V${bottom} H${x + sw - 44} Q${x + sw / 2} ${bottom - 32} ${x + 44} ${bottom} H${x} Z`;
      default:
        return `M${x} ${y} H${x + sw} V${bottom} H${x} Z`;
    }
  }, [activeStyle.id]);

  const pricing = useMemo(
    () =>
      calculateConfiguredWindow({
        categoryKey,
        swatchCode: activeSwatch.code,
        priceGrade,
        manualUnitPrice: parsedManualPrice && parsedManualPrice > 0 ? parsedManualPrice : null,
        styleId: activeStyle.id,
        controlId: activeControl.id,
        liningId: activeLining.id,
        width: totalWidth,
        height: totalHeight,
        depth,
        mount,
        quantity,
        remoteId: activeControl.isMotorized ? remoteId : "none",
        remoteChannel: activeControl.isMotorized ? remoteChannel : "unassigned",
        hubId: activeControl.isMotorized ? hubId : "none",
        includeSolarPanel: activeControl.isMotorized ? includeSolarPanel : false,
        shippingMode,
      }),
    [
      categoryKey,
      activeSwatch.code,
      priceGrade,
      parsedManualPrice,
      activeStyle.id,
      activeControl.id,
      activeControl.isMotorized,
      activeLining.id,
      totalWidth,
      totalHeight,
      depth,
      mount,
      quantity,
      remoteId,
      remoteChannel,
      hubId,
      includeSolarPanel,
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
      priceGrade: priceGrade.trim().toUpperCase() || undefined,
      manualUnitPrice: parsedManualPrice && parsedManualPrice > 0 ? parsedManualPrice : undefined,
      styleLabel: isZh ? activeStyle.labelZh : activeStyle.labelEn,
      controlLabel: isZh ? activeControl.labelZh : activeControl.labelEn,
      liningLabel: isZh ? activeLining.labelZh : activeLining.labelEn,
      remoteLabel: activeControl.isMotorized && activeRemote.id !== "none" ? (isZh ? activeRemote.labelZh : activeRemote.labelEn) : undefined,
      remoteChannel: activeControl.isMotorized && activeChannel.id !== "unassigned" ? activeChannel.id : undefined,
      hubLabel: activeControl.isMotorized && activeHub.id !== "none" ? (isZh ? activeHub.labelZh : activeHub.labelEn) : undefined,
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

  const effectiveLeadTime =
    customLeadTime.trim() ||
    (shippingMode === "ocean"
      ? t("6–8 Weeks (Ocean Freight)", "6–8 周（海运）")
      : isZh
        ? cat.leadTimeZh
        : cat.leadTimeEn);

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
            priceGrade: priceGrade.trim().toUpperCase() || undefined,
            manualUnitPrice: parsedManualPrice && parsedManualPrice > 0 ? parsedManualPrice : undefined,
            styleLabel: isZh ? activeStyle.labelZh : activeStyle.labelEn,
            controlLabel: isZh ? activeControl.labelZh : activeControl.labelEn,
            liningLabel: isZh ? activeLining.labelZh : activeLining.labelEn,
            remoteLabel: activeControl.isMotorized && activeRemote.id !== "none" ? (isZh ? activeRemote.labelZh : activeRemote.labelEn) : undefined,
            remoteChannel: activeControl.isMotorized && activeChannel.id !== "unassigned" ? activeChannel.id : undefined,
            hubLabel: activeControl.isMotorized && activeHub.id !== "none" ? (isZh ? activeHub.labelZh : activeHub.labelEn) : undefined,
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
      `Estimated Lead Time: ${effectiveLeadTime}`,
      ...list.map(
        (x, i) => {
          const smart = [x.remoteLabel, x.remoteChannel ? `Channel: ${x.remoteChannel}` : "", x.hubLabel]
            .filter(Boolean)
            .join(" · ");
          return `${i + 1}. ${x.room} | ${x.categoryLabel} | ${x.swatchCode}${x.priceGrade ? ` [Grade ${x.priceGrade}]` : ""} (${x.swatchName}) | ${x.width}"W x ${x.height}"H (${x.mount}) | ${x.styleLabel} | ${x.liningLabel} | ${x.controlLabel}${smart ? ` [${smart}]` : ""} | Qty ${x.quantity} = $${x.lineRetail.toFixed(2)}`;
        },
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
            priceGrade: priceGrade.trim().toUpperCase() || undefined,
            manualUnitPrice: parsedManualPrice && parsedManualPrice > 0 ? parsedManualPrice : undefined,
            styleLabel: isZh ? activeStyle.labelZh : activeStyle.labelEn,
            controlLabel: isZh ? activeControl.labelZh : activeControl.labelEn,
            liningLabel: isZh ? activeLining.labelZh : activeLining.labelEn,
            remoteLabel: activeControl.isMotorized && activeRemote.id !== "none" ? (isZh ? activeRemote.labelZh : activeRemote.labelEn) : undefined,
            remoteChannel: activeControl.isMotorized && activeChannel.id !== "unassigned" ? activeChannel.id : undefined,
            hubLabel: activeControl.isMotorized && activeHub.id !== "none" ? (isZh ? activeHub.labelZh : activeHub.labelEn) : undefined,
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
  <div class="meta"><strong>CUSTOM ESTIMATE</strong><br/>Date: ${new Date().toISOString().slice(0, 10)}<br/>Lead Time: ${effectiveLeadTime}<br/>Valid: 30 Days · USD</div>
</div>
<table><thead><tr><th>#</th><th>Room</th><th>Product &amp; Fabric</th><th>Dimensions &amp; Mount</th><th>Style &amp; Control</th><th class="num">Qty</th><th class="num">Estimate</th></tr></thead><tbody>
${list.map((x, i) => {
  const smartLine = [x.remoteLabel, x.remoteChannel ? `Ch: ${x.remoteChannel}` : "", x.hubLabel].filter(Boolean).join(" · ");
  return `<tr><td>${i + 1}</td><td><strong>${x.room}</strong></td><td>${x.categoryLabel}<br/><span style="color:#62726b">${x.swatchCode}${x.priceGrade ? ` · Grade ${x.priceGrade}` : ""} · ${x.swatchName}</span></td><td>${x.width}&quot; W × ${x.height}&quot; H<br/><span style="color:#62726b">${x.mount} Mount</span></td><td>${x.styleLabel}<br/><span style="color:#62726b">${x.liningLabel} · ${x.controlLabel}</span>${smartLine ? `<br/><span style="color:#9b7630;font-weight:600">${smartLine}</span>` : ""}</td><td class="num">${x.quantity}</td><td class="num"><strong>$${x.lineRetail.toFixed(2)}</strong></td></tr>`;
}).join("")}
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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
                  {categoryKey === "drapery-rod" || categoryKey === "motorized-track"
                    ? t("2. Choose Track / Rod Finish & Profile", "第 2 步 · 选择窗帘杆 / 电动轨道颜色与规格")
                    : t("2. Choose Fabric & Opacity", "第 2 步 · 选择面料与遮光等级")}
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
                const selected = sw.code.toUpperCase() === activeSwatch.code.toUpperCase();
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

            {/* Manual Fabric Code, Price Grade (A-N) & Custom Unit Price Override */}
            <div className="mt-4 rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-3.5">
              <div className="text-[11px] font-bold text-[#143e34]">
                ✏️ {t("Manual Fabric Code, Price Grade (A–N) & Custom Price Override", "手动填写面料型号、定位级别（A–N）与自定义单价")}
              </div>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-3">
                <label className="block text-[11px] font-semibold text-[#31453e]">
                  {t("Fabric Model Code (Editable)", "面料型号（可手填任意型号）")}
                  <input
                    value={swatchCode}
                    onChange={(e) => setSwatchCode(e.target.value)}
                    placeholder={t("e.g. DTW0283-14K, BZM22", "例如：DTW0283-14K、COM-01")}
                    className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-2 font-mono text-xs font-normal outline-none focus:border-[#143e34]"
                  />
                </label>

                <label className="block text-[11px] font-semibold text-[#31453e]">
                  {t("Price Grade / Tier (A–N)", "定位级别（A–N 可选/手填）")}
                  <input
                    list="storefront-grade-list"
                    value={priceGrade}
                    onChange={(e) => setPriceGrade(e.target.value.toUpperCase())}
                    placeholder={t("A–N or custom", "如 A, B, C ... N")}
                    className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-2 font-mono text-xs font-normal outline-none focus:border-[#143e34]"
                  />
                  <datalist id="storefront-grade-list">
                    {FABRIC_PRICE_GRADES.map((g) => (
                      <option key={g.grade} value={g.grade}>
                        {isZh ? g.labelZh : g.labelEn}
                      </option>
                    ))}
                  </datalist>
                </label>

                <label className="block text-[11px] font-semibold text-[#31453e]">
                  {t("Manual Unit Price ($ USD)", "手动单价覆盖（留空则自动算价）")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={manualUnitPrice}
                    onChange={(e) => setManualUnitPrice(e.target.value)}
                    placeholder={t("Auto-calculated", "留空自动计算")}
                    className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-2 font-mono text-xs font-normal outline-none focus:border-[#143e34]"
                  />
                </label>
              </div>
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
                  {categoryKey === "drapery-rod" || categoryKey === "motorized-track"
                    ? t("Track / Rod Length W (Inches)", "窗帘杆 / 轨道总长度 W（英寸）")
                    : t("Width (Inches)", "宽度（英寸）")}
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
                  {categoryKey === "z-series" || categoryKey === "drapery"
                    ? t("Lining Selection (Unlined / Privacy / Blackout / Thermal)", "衬里选项（无衬 / 隐私衬 / 全遮光衬 / 夹棉衬）")
                    : categoryKey === "cornice"
                      ? t("Cornice Depth / Return Size", "窗帘盒深度 / 回转规格")
                      : t("Liner / Hardware Finish", "衬里 / 下梁与结构配置")}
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-[#31453e]">
                  {categoryKey === "drapery-rod"
                    ? t("Mounting & Pull Wand Options", "安装方式与拉帘棒配件")
                    : categoryKey === "motorized-track"
                      ? t("Select Drapery Track Motor", "选择电动轨道电机型号")
                      : t("Lift / Motor / Control System", "升降操控与电机选择")}
                </label>
                {categoryKey === "drapery" && (
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => selectCategory("drapery-rod")}
                      className="rounded-md border border-[#d6ddd9] bg-[#f8faf8] px-2.5 py-1 font-semibold text-[#143e34] hover:bg-[#e8f2ec]"
                    >
                      + {t("Order Drapery Rod Separately →", "单独配置窗帘杆 →")}
                    </button>
                    <button
                      type="button"
                      onClick={() => selectCategory("motorized-track")}
                      className="rounded-md border border-[#c99d46] bg-[#fdf8ec] px-2.5 py-1 font-semibold text-[#8c6419] hover:bg-[#f6ead0]"
                    >
                      ⚡ {t("Order Motorized Track Separately →", "单独配置电动轨道 →")}
                    </button>
                  </div>
                )}
              </div>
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
                      <div className="flex items-center justify-between gap-2">
                        <span>{isZh ? ctrl.labelZh : ctrl.labelEn}</span>
                        {ctrl.isMotorized && (
                          <span className="shrink-0 rounded bg-[#d6aa58]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#8c6419]">
                            ⚡ {t("Motor", "电动")}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] font-normal text-[#798881]">
                        {categoryKey === "drapery" &&
                        (ctrl.id === "manual-track" || ctrl.id === "black-rod" || ctrl.id === "gold-rod")
                          ? t(`+$0.70 / in (≈ +$${(totalWidth * 0.7).toFixed(0)})`, `+$0.70/英寸（约 +$${(totalWidth * 0.7).toFixed(0)}）`)
                          : categoryKey === "drapery" && ctrl.isMotorized
                            ? t(`+$1.00/in + $70 motor (≈ +$${(totalWidth * 1 + 70).toFixed(0)})`, `+$1.00/英寸 + $70 电机（约 +$${(totalWidth * 1 + 70).toFixed(0)}）`)
                            : ctrl.addPerUnit > 0
                              ? `+$${ctrl.addPerUnit} / ${t("unit", "台")}`
                              : t("Included", "已包含")}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dedicated Motorization Panel: Remote, Channel Assignment & Smart Hub */}
            {activeControl.isMotorized && (
              <div className="mt-4 rounded-xl border border-[#d9c79b] bg-[#fdfaf2] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#143e34]">
                    ⚡ {t("Motorized Controls: Remote, Channel Assignment & Smart Hub", "电动智能配套：遥控器、对应频道与智能网关 Hub")}
                  </div>
                  <span className="text-[10px] font-semibold text-[#8c6419]">
                    {t("Pre-paired at Guangzhou Factory before shipping", "工厂出货前按频道预对码")}
                  </span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <label className="block text-[11px] font-semibold text-[#31453e]">
                    {t("Remote Control", "遥控器选项")}
                    <select
                      value={remoteId}
                      onChange={(e) => setRemoteId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-2 text-xs font-normal outline-none focus:border-[#143e34]"
                    >
                      {REMOTE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {isZh ? opt.labelZh : opt.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-[11px] font-semibold text-[#31453e]">
                    {t("Assigned Remote Channel", "遥控器对应频道")}
                    <select
                      value={remoteChannel}
                      onChange={(e) => setRemoteChannel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-2 text-xs font-normal outline-none focus:border-[#143e34]"
                    >
                      {REMOTE_CHANNEL_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {isZh ? opt.labelZh : opt.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-[11px] font-semibold text-[#31453e]">
                    {t("Smart Hub / Bridge", "智能网关 Hub 选项")}
                    <select
                      value={hubId}
                      onChange={(e) => setHubId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-2 text-xs font-normal outline-none focus:border-[#143e34]"
                    >
                      {SMART_HUB_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {isZh ? opt.labelZh : opt.labelEn}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#31453e]">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#dfe6e1] bg-white px-3 py-1.5">
                    <input
                      type="checkbox"
                      checked={includeSolarPanel}
                      onChange={(e) => setIncludeSolarPanel(e.target.checked)}
                    />
                    <span>{t("Add Solar Charging Panel (+$25/unit)", "加配太阳能充电板 (+$25/套)")}</span>
                  </label>
                  <span className="text-[11px] text-[#6d7a73]">
                    {t("Tip: Multiple windows sharing one remote? Select 'Shared Remote ($0)' on additional windows and assign CH-1, CH-2...", "提示：多扇窗共用一个遥控器时，其他窗选「共用同单遥控器 ($0)」并分别指定 CH-1、CH-2 即可。")}
                  </span>
                </div>
              </div>
            )}

            {/* Ocean Freight Savings & Custom Adjustable Lead Time */}
            <div className="mt-4 grid gap-3 border-t border-[#edf0ec] pt-4 text-xs text-[#31453e] sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#dfe6e1] px-3 py-2">
                <input
                  type="checkbox"
                  checked={shippingMode === "ocean"}
                  onChange={(e) => setShippingMode(e.target.checked ? "ocean" : "air")}
                />
                <span>{t("Economy Ocean Freight (-$50/unit, 6–8 wks)", "海运省钱方案（每套减 $50，6–8 周）")}</span>
              </label>
              <label className="block text-[11px] font-semibold text-[#31453e]">
                {t("Estimated Lead Time (Editable)", "预计工期（可选或手动修改）")}
                <input
                  list="storefront-lead-time-presets"
                  value={customLeadTime}
                  onChange={(e) => setCustomLeadTime(e.target.value)}
                  placeholder={effectiveLeadTime}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5 text-xs font-normal outline-none focus:border-[#143e34]"
                />
                <datalist id="storefront-lead-time-presets">
                  {LEAD_TIME_PRESETS.map((lt) => (
                    <option key={lt} value={lt} />
                  ))}
                </datalist>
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
                      <div className="font-bold text-[#143e34]">{t("AOK Motor & Smart Hub Ready", "AOK / NOVO 电机与智能网关配对")}</div>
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
                  <div className="space-y-3 sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#143e34]">
                          📐 {t("Live Upholstered Cornice Schematic (7 Official Profiles)", "软包窗帘盒实时图纸预览（同步 7 大官方造型与计价公式）")}
                        </div>
                        <div className="text-[11px] text-[#5e6e67]">
                          {t(
                            `Formula: Base $${(90 + Math.max(0, totalWidth - 30) * 3).toFixed(0)} × H-Factor (${totalHeight <= 9 ? "1.0×" : totalHeight <= 15 ? "1.1×" : "1.2×"}) × Style (${activeStyle.id === "linear" ? "1.0×" : "1.2×"})`,
                            `计价公式：基础价 $${(90 + Math.max(0, totalWidth - 30) * 3).toFixed(0)} × 高度系数 (${totalHeight <= 9 ? "1.0×" : totalHeight <= 15 ? "1.1×" : "1.2×"}) × 造型系数 (${activeStyle.id === "linear" ? "1.0×" : "1.2×"})`,
                          )}
                        </div>
                      </div>
                      <a
                        href={corniceStudioUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-[#143e34] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1e5749]"
                      >
                        📐 {t("Open Full Cornice Drawing & PDF Studio ↗", "打开完整窗帘盒出图 / 异形尺寸 / PDF 工具 ↗")}
                      </a>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-12">
                      <div className="rounded-lg border border-[#d5ded9] bg-white p-2 sm:col-span-8">
                        <svg viewBox="0 0 320 130" className="h-28 w-full">
                          <text x="160" y="14" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#143e34">
                            {CORNICE_STYLE_PARAM_MAP[activeStyle.id] || "Linear"} · FRONT (W = {totalWidth}&quot;, H = {totalHeight}&quot;)
                          </text>
                          <path d={corniceFrontPath} fill="#e5d9c5" stroke="#7c6548" strokeWidth="2.2" />
                          <text x="160" y="124" textAnchor="middle" fontSize="8" fill="#64736c">
                            {t("Click button above for arch/scallop exact curve inputs & production PNG/PDF", "异形拱高、波峰位置与生产图纸下载请点击右上角打开完整出图工具")}
                          </text>
                        </svg>
                      </div>
                      <div className="rounded-lg border border-[#d5ded9] bg-white p-2 sm:col-span-4">
                        <svg viewBox="0 0 150 130" className="h-28 w-full">
                          <text x="75" y="14" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#143e34">
                            SIDE (D = {depth}&quot;)
                          </text>
                          <rect x="42" y="26" width="66" height="76" fill="#e5d9c5" stroke="#7c6548" strokeWidth="2.2" />
                          <path d="M42 40 H108 M42 40 V102" stroke="#b28a58" strokeWidth="3.5" />
                          <text x="75" y="121" textAnchor="middle" fontSize="8" fill="#64736c">
                            {t("Solid Top + Timber Frame", "实木顶板 + 木方框架")}
                          </text>
                        </svg>
                      </div>
                    </div>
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
                  {isZh ? cat.titleZh : cat.titleEn} · {activeSwatch.code}
                  {priceGrade.trim() ? ` · ${t("Grade", "级别")} ${priceGrade.trim().toUpperCase()}` : ""}
                  {pricing.isManualPrice ? ` · ${t("Manual $", "手动价")}` : ""} · {totalWidth}&quot; W × {totalHeight}&quot; H ·{" "}
                  {mount} · {isZh ? activeLining.labelZh : activeLining.labelEn}
                </div>
                <div className="mt-1 text-[11px] text-[#a9c4b8]">
                  ⏱ {t("Lead Time", "预计工期")}: <strong className="text-[#f3dfb0]">{effectiveLeadTime}</strong>
                </div>
                {activeControl.isMotorized && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] text-[#f3dfb0]">
                    <span className="rounded bg-white/10 px-2 py-0.5">⚡ {isZh ? activeControl.labelZh : activeControl.labelEn}</span>
                    {activeRemote.id !== "none" && (
                      <span className="rounded bg-white/10 px-2 py-0.5">
                        📡 {isZh ? activeRemote.labelZh : activeRemote.labelEn}
                      </span>
                    )}
                    {activeChannel.id !== "unassigned" && (
                      <span className="rounded bg-[#d6aa58]/25 px-2 py-0.5 font-bold text-[#fde6a6]">
                        {activeChannel.id}
                      </span>
                    )}
                    {activeHub.id !== "none" && (
                      <span className="rounded bg-white/10 px-2 py-0.5">
                        🌐 {isZh ? activeHub.labelZh : activeHub.labelEn}
                      </span>
                    )}
                  </div>
                )}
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
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg text-[#143e34]">
                    {t(`Project Estimate (${cart.length} windows)`, `当前项目清单（${cart.length} 扇窗）`)}
                  </h3>
                  <div className="flex items-center gap-2">
                    <strong className="text-base text-[#143e34]">${cartTotal.toFixed(2)}</strong>
                    <button
                      type="button"
                      onClick={() => {
                        persistCart([]);
                        showToast(t("Cleared all estimate rows", "已清空项目清单"));
                      }}
                      className="rounded-md border border-[#e3b5aa] bg-[#fbece8] px-2 py-0.5 text-[10px] font-bold text-[#a13c26] hover:bg-[#f5d5cd]"
                    >
                      {t("Clear All", "清空")}
                    </button>
                  </div>
                </div>
                <div className="mt-3 divide-y divide-[#edf1ee]">
                  {cart.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                      <div>
                        <div className="font-bold text-[#143e34]">
                          {item.room} · {item.categoryLabel}
                        </div>
                        <div className="text-[#66756f]">
                          {item.swatchCode}
                          {item.priceGrade ? ` [${t("Grade", "级")} ${item.priceGrade}]` : ""} · {item.width}&quot;×{item.height}&quot; ({item.mount}) · {item.styleLabel} ·{" "}
                          {item.liningLabel} · {item.controlLabel} ×{item.quantity}
                        </div>
                        {(item.remoteLabel || item.remoteChannel || item.hubLabel) && (
                          <div className="mt-0.5 text-[10px] font-semibold text-[#9b7630]">
                            {[item.remoteLabel, item.remoteChannel ? `Ch: ${item.remoteChannel}` : "", item.hubLabel]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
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
                          onClick={() => {
                            persistCart(cart.filter((x) => x.id !== item.id));
                            showToast(t("Removed window from estimate", "已删除该行窗位"));
                          }}
                          className="rounded bg-[#fbece8] px-1.5 py-0.5 text-[10px] font-bold text-[#a13c26] hover:bg-[#f5d5cd]"
                        >
                          {t("Delete", "删除")}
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

