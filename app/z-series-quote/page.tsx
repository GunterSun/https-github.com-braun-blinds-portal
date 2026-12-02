"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  FABRIC_PRICE_GRADES,
  findCategory,
  findFabricGradeMultiplier,
  findRemoteChannelOption,
  findRemoteOption,
  findSmartHubOption,
  LEAD_TIME_PRESETS,
  REMOTE_CHANNEL_OPTIONS,
  REMOTE_OPTIONS,
  SMART_HUB_OPTIONS,
} from "@/lib/us-storefront-catalog";
import { parseSmartWindowText } from "@/lib/smart-paste-parser";
import {
  planZSeriesPackages,
  Z_SERIES_AOK_HARDWARE,
  Z_SERIES_CORE_RULES_SUMMARY,
  Z_SERIES_PRODUCT_SPECS,
} from "@/lib/z-series-rules-engine";

type CatalogItem = {
  id: string;
  fabricCode: string;
  fabricSeriesZh: string;
  fabricSeriesEn: string;
  descriptionZh: string;
  descriptionEn: string;
  productCode: string;
  systemZh: string;
  systemEn: string;
  styleZh: string;
  styleEn: string;
  structureZh: string;
  structureEn: string;
  constructionZh: string;
  constructionEn: string;
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  minDepthExclusive: number;
  retail: number;
  wholesale: number;
  currency: "USD";
};

type Line = {
  id: string;
  room: string;
  window: string;
  fabricCode: string;
  priceGrade: string;
  manualPriceApplied: boolean;
  item: CatalogItem;
  liningId: string;
  liningLabel: string;
  liningMultiplier: number;
  controlId: string;
  controlLabel: string;
  motorAddPerUnit: number;
  remoteLabel: string;
  remoteChannel: string;
  remoteCost: number;
  hubLabel: string;
  hubCost: number;
  width: number;
  height: number;
  depth: number;
  quantity: number;
  retailTotal: number;
  wholesaleTotal: number;
};

type Lang = "zh" | "en";

const fracOptions = Array.from({ length: 16 }, (_, i) => i);
const toDecimal = (whole: number, frac: number) => Math.max(0, whole) + Math.max(0, Math.min(15, frac)) / 16;
const format16 = (value: number) => {
  const total = Math.round(value * 16);
  const whole = Math.floor(total / 16);
  const frac = total % 16;
  return frac === 0 ? `${whole}"` : `${whole} ${frac}/16"`;
};

const zCategory = findCategory("z-series");

export default function ZSeriesQuotePage() {
  const [lang, setLang] = useState<Lang>("zh");
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [userRole, setUserRole] = useState<string>("");
  const [discountPercent, setDiscountPercent] = useState(20);
  const [showOwnerCost, setShowOwnerCost] = useState(true);
  const [factoryCostRmbPerSqm, setFactoryCostRmbPerSqm] = useState(165);
  const [fxRateRmbPerUsd, setFxRateRmbPerUsd] = useState(7.2);
  const [message, setMessage] = useState("");
  const [room, setRoom] = useState("");
  const [windowCode, setWindowCode] = useState("");
  const [fabricCode, setFabricCode] = useState("");
  const [priceGrade, setPriceGrade] = useState("");
  const [manualUnitPrice, setManualUnitPrice] = useState("");
  const [productCode, setProductCode] = useState("");
  const [liningId, setLiningId] = useState(zCategory.linings[0].id);
  const [controlId, setControlId] = useState(zCategory.controls[0].id);
  const [remoteId, setRemoteId] = useState("none");
  const [remoteChannel, setRemoteChannel] = useState("CH-1");
  const [hubId, setHubId] = useState("none");
  const [widthWhole, setWidthWhole] = useState(48);
  const [widthFrac, setWidthFrac] = useState(0);
  const [heightWhole, setHeightWhole] = useState(64);
  const [heightFrac, setHeightFrac] = useState(0);
  const [depthWhole, setDepthWhole] = useState(3);
  const [depthFrac, setDepthFrac] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [installationFee, setInstallationFee] = useState(0);
  const [shippingFee, setShippingFee] = useState(0);
  const [taxPercent, setTaxPercent] = useState(0);
  const [leadTime, setLeadTime] = useState("2–3 Weeks (Air Express / 空运直发)");
  const [lines, setLines] = useState<Line[]>([]);
  const [multiPackOversizeUsd, setMultiPackOversizeUsd] = useState(85);
  const [airRatePerKgUsd, setAirRatePerKgUsd] = useState(9.5);
  const [extraSurchargeUsd, setExtraSurchargeUsd] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<"zelle" | "check" | "wire" | "rmb" | "credit_card">("zelle");
  const [showRulesRef, setShowRulesRef] = useState(false);
  const [aiPasteOpen, setAiPasteOpen] = useState(true);
  const [aiPasteText, setAiPasteText] = useState("");

  const isZh = lang === "zh";
  const t = (zh: string, en: string) => (isZh ? zh : en);

  useEffect(() => {
    fetch("/api/z-series/catalog", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "目录暂不可用 / Catalog unavailable");
        setItems(d.items || []);
        if (typeof d.userRole === "string") setUserRole(d.userRole);
        if (typeof d.discountPercent === "number") setDiscountPercent(d.discountPercent);
      })
      .catch((e) => setMessage(e instanceof Error ? e.message : "目录暂不可用 / Catalog unavailable"));

    fetch("/api/v4/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.authenticated && d.user?.role) {
          setUserRole(String(d.user.role));
        }
      })
      .catch(() => {});
  }, []);

  const fabrics = useMemo(() => {
    const seen = new Map<string, CatalogItem>();
    items.forEach((x) => {
      if (!seen.has(x.fabricCode)) seen.set(x.fabricCode, x);
    });
    return [...seen.values()].sort((a, b) => a.fabricCode.localeCompare(b.fabricCode));
  }, [items]);

  const products = useMemo(() => {
    const exact = items.filter((x) => x.fabricCode.toUpperCase() === fabricCode.trim().toUpperCase());
    if (exact.length > 0) return exact;
    // Allow custom manual fabric codes to pick from all 16 standard Z-Series system configurations
    const seen = new Map<string, CatalogItem>();
    items.forEach((x) => {
      if (!seen.has(x.productCode)) seen.set(x.productCode, x);
    });
    return [...seen.values()];
  }, [items, fabricCode]);
  const selected = useMemo(() => products.find((x) => x.productCode === productCode) || null, [products, productCode]);

  const activeLining = zCategory.linings.find((l) => l.id === liningId) || zCategory.linings[0];
  const activeControl = zCategory.controls.find((c) => c.id === controlId) || zCategory.controls[0];
  const activeRemote = findRemoteOption(remoteId);
  const activeChannel = findRemoteChannelOption(remoteChannel);
  const activeHub = findSmartHubOption(hubId);

  const width = toDecimal(widthWhole, widthFrac);
  const height = toDecimal(heightWhole, heightFrac);
  const depth = toDecimal(depthWhole, depthFrac);

  const dimensionErrors = useMemo(() => {
    if (!selected) return [] as string[];
    const errors: string[] = [];
    if (width < selected.minWidth) errors.push(isZh ? `宽度不能小于 ${selected.minWidth}"` : `Width must be at least ${selected.minWidth}"`);
    if (width > selected.maxWidth) errors.push(isZh ? `宽度不能大于 ${selected.maxWidth}"` : `Width cannot exceed ${selected.maxWidth}"`);
    if (height < selected.minHeight) errors.push(isZh ? `高度不能小于 ${selected.minHeight}"` : `Height must be at least ${selected.minHeight}"`);
    if (height > selected.maxHeight) errors.push(isZh ? `高度不能大于 ${selected.maxHeight}"` : `Height cannot exceed ${selected.maxHeight}"`);
    if (depth <= selected.minDepthExclusive) errors.push(isZh ? `深度必须大于 ${selected.minDepthExclusive}"` : `Depth must be greater than ${selected.minDepthExclusive}"`);
    return errors;
  }, [selected, width, height, depth, isZh]);

  const addLine = () => {
    if (!fabricCode.trim()) return setMessage(t("请输入或选择面料型号", "Enter or select a Fabric Code"));
    if (!selected) return setMessage(t("请选择完整的 Z 系列产品组合", "Select a complete Z-Series product combination"));
    if (!room.trim() || !windowCode.trim()) return setMessage(t("请填写房间和窗位编号", "Enter Room and Window code"));
    if (dimensionErrors.length) return setMessage(dimensionErrors.join(" · "));

    const qty = Math.max(1, Math.floor(quantity || 1));
    const gradeMultiplier = findFabricGradeMultiplier(priceGrade);
    const parsedManual = manualUnitPrice.trim() ? Number(manualUnitPrice) : NaN;
    const isManualPrice = Number.isFinite(parsedManual) && parsedManual > 0;
    const motorAdd = activeControl.addPerUnit;
    const remoteCost = activeControl.isMotorized ? activeRemote.addPerOrderLine : 0;
    const hubCost = activeControl.isMotorized ? activeHub.addOneTime : 0;

    const unitRetail = isManualPrice ? parsedManual : selected.retail * activeLining.multiplier * gradeMultiplier + motorAdd;
    const unitWholesale = isManualPrice
      ? parsedManual
      : selected.wholesale * activeLining.multiplier * gradeMultiplier + motorAdd;
    const retailTotal = Math.round((unitRetail * qty + remoteCost + hubCost) * 100) / 100;
    const wholesaleTotal = Math.round((unitWholesale * qty + remoteCost + hubCost) * 100) / 100;

    setLines((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        room: room.trim(),
        window: windowCode.trim(),
        fabricCode: fabricCode.trim().toUpperCase(),
        priceGrade: priceGrade.trim().toUpperCase(),
        manualPriceApplied: isManualPrice,
        item: selected,
        liningId: activeLining.id,
        liningLabel: isZh ? activeLining.labelZh : activeLining.labelEn,
        liningMultiplier: activeLining.multiplier,
        controlId: activeControl.id,
        controlLabel: isZh ? activeControl.labelZh : activeControl.labelEn,
        motorAddPerUnit: motorAdd,
        remoteLabel: activeControl.isMotorized && activeRemote.id !== "none" ? (isZh ? activeRemote.labelZh : activeRemote.labelEn) : "—",
        remoteChannel: activeControl.isMotorized && activeChannel.id !== "unassigned" ? activeChannel.id : "—",
        remoteCost,
        hubLabel: activeControl.isMotorized && activeHub.id !== "none" ? (isZh ? activeHub.labelZh : activeHub.labelEn) : "—",
        hubCost,
        width,
        height,
        depth,
        quantity: qty,
        retailTotal,
        wholesaleTotal,
      },
    ]);
    setWindowCode("");
    setMessage(t("已加入 Z 系列报价清单", "Added to quotation"));
  };

  const updateLine = (
    id: string,
    patch: Partial<Line> & { resetManualPrice?: boolean },
  ) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const next: Line = { ...l, ...patch };
        if (patch.resetManualPrice) {
          next.manualPriceApplied = false;
        }
        if (patch.liningId !== undefined) {
          const foundLining = zCategory.linings.find((x) => x.id === patch.liningId) || zCategory.linings[0];
          next.liningId = foundLining.id;
          next.liningLabel = isZh ? foundLining.labelZh : foundLining.labelEn;
          next.liningMultiplier = foundLining.multiplier;
        }
        if (patch.controlId !== undefined) {
          const foundCtrl = zCategory.controls.find((x) => x.id === patch.controlId) || zCategory.controls[0];
          next.controlId = foundCtrl.id;
          next.controlLabel = isZh ? foundCtrl.labelZh : foundCtrl.labelEn;
          next.motorAddPerUnit = foundCtrl.addPerUnit;
        }
        if (patch.quantity !== undefined) {
          next.quantity = Math.max(1, Math.floor(Number(patch.quantity) || 1));
        }
        if (patch.width !== undefined) {
          next.width = Math.max(1, Number(patch.width) || l.width);
        }
        if (patch.height !== undefined) {
          next.height = Math.max(1, Number(patch.height) || l.height);
        }
        if (patch.depth !== undefined) {
          next.depth = Math.max(0.5, Number(patch.depth) || l.depth);
        }

        const gradeMult = findFabricGradeMultiplier(next.priceGrade);
        const unitRetail = next.item.retail * next.liningMultiplier * gradeMult + next.motorAddPerUnit;
        next.retailTotal = Math.round((unitRetail * next.quantity + next.remoteCost + next.hubCost) * 100) / 100;

        if (!next.manualPriceApplied) {
          const unitWholesale = next.item.wholesale * next.liningMultiplier * gradeMult + next.motorAddPerUnit;
          next.wholesaleTotal = Math.round((unitWholesale * next.quantity + next.remoteCost + next.hubCost) * 100) / 100;
        }
        return next;
      }),
    );
  };

  const handleAiParseSmsWechat = () => {
    const raw = aiPasteText.trim();
    if (!raw) {
      setMessage(t("请先粘贴客户的短信或微信内容", "Please paste customer SMS or WeChat text first"));
      return;
    }
    const parsed = parseSmartWindowText(raw, "z-series");
    if (parsed.length === 0) {
      setMessage(
        t(
          "未能识别到有效窗位尺寸，请包含宽×高（如：客厅 48x64 遮光 电动，主卧 36 1/2 x 72 2个）",
          "No valid window dimensions detected (e.g. Living 48x64 blackout motorized, Master 36 1/2 x 72 qty 2)",
        ),
      );
      return;
    }

    const fallbackItem: CatalogItem = selected ||
      products[0] ||
      items[0] || {
        id: "Z-DEFAULT-38",
        fabricCode: (fabricCode.trim() || "Z-STD").toUpperCase(),
        fabricSeriesZh: "Z系列标准面料",
        fabricSeriesEn: "Z-Series Standard Fabric",
        descriptionZh: "38管配大方贝/大弧织",
        descriptionEn: "38mm Tube Standard Cassette",
        productCode: "Z-38-STD",
        systemZh: "38管大方贝系统",
        systemEn: "38mm Cassette System",
        styleZh: "标准罗马/卷帘",
        styleEn: "Standard Shade",
        structureZh: "单层",
        structureEn: "Single",
        constructionZh: "标准工艺",
        constructionEn: "Standard",
        minWidth: 12,
        maxWidth: 98,
        minHeight: 20,
        maxHeight: 138,
        minDepthExclusive: 1.5,
        retail: 165,
        wholesale: Math.round(165 * (1 - discountPercent / 100) * 100) / 100,
        currency: "USD",
      };

    const gradeMultiplier = findFabricGradeMultiplier(priceGrade);
    const createdLines: Line[] = parsed.map((p, idx) => {
      // Match fabric code if mentioned in text/parsed swatch, else current fabric or fallback
      const candidateCode = (p.swatchCode || fabricCode || fallbackItem.fabricCode).trim().toUpperCase();
      const matchedItem =
        items.find((x) => x.fabricCode.toUpperCase() === candidateCode && (!productCode || x.productCode === productCode)) ||
        items.find((x) => x.fabricCode.toUpperCase() === candidateCode) ||
        fallbackItem;

      const liningOpt =
        zCategory.linings.find((l) => l.id === p.liningId) ||
        (/blackout|全遮光|遮光/i.test(p.notes || "")
          ? zCategory.linings.find((l) => l.id.includes("blackout")) || activeLining
          : zCategory.linings[0]);

      const isMotorized = p.controlId.startsWith("motor") || /motor|电动|遥控/i.test(p.notes || "");
      const controlOpt = isMotorized
        ? zCategory.controls.find((c) => c.isMotorized) || activeControl
        : zCategory.controls.find((c) => !c.isMotorized) || zCategory.controls[0];

      const qty = Math.max(1, Math.floor(p.quantity || 1));
      const motorAdd = controlOpt.addPerUnit;
      const remoteOpt = isMotorized && p.remoteId !== "none" ? findRemoteOption(p.remoteId) : findRemoteOption("none");
      const remoteCost = isMotorized ? remoteOpt.addPerOrderLine : 0;

      const unitRetail = matchedItem.retail * liningOpt.multiplier * gradeMultiplier + motorAdd;
      const unitWholesale = matchedItem.wholesale * liningOpt.multiplier * gradeMultiplier + motorAdd;
      const retailTotal = Math.round((unitRetail * qty + remoteCost) * 100) / 100;
      const wholesaleTotal = Math.round((unitWholesale * qty + remoteCost) * 100) / 100;

      return {
        id: crypto.randomUUID(),
        room: p.room || t(`窗位 ${lines.length + idx + 1}`, `Room ${lines.length + idx + 1}`),
        window: `W${lines.length + idx + 1}`,
        fabricCode: matchedItem.fabricCode,
        priceGrade: priceGrade.trim().toUpperCase(),
        manualPriceApplied: false,
        item: matchedItem,
        liningId: liningOpt.id,
        liningLabel: isZh ? liningOpt.labelZh : liningOpt.labelEn,
        liningMultiplier: liningOpt.multiplier,
        controlId: controlOpt.id,
        controlLabel: isZh ? controlOpt.labelZh : controlOpt.labelEn,
        motorAddPerUnit: motorAdd,
        remoteLabel: isMotorized && remoteOpt.id !== "none" ? (isZh ? remoteOpt.labelZh : remoteOpt.labelEn) : "—",
        remoteChannel: isMotorized && remoteOpt.id !== "none" ? `CH-${idx + 1}` : "—",
        remoteCost,
        hubLabel: "—",
        hubCost: 0,
        width: p.width,
        height: p.height,
        depth: p.depth || 3,
        quantity: qty,
        retailTotal,
        wholesaleTotal,
      };
    });

    setLines((prev) => [...prev, ...createdLines]);
    setAiPasteText("");
    setMessage(
      t(
        `⚡ AI 已解析 ${createdLines.length} 个窗位并加入 Z 系列报价与拼箱测算！`,
        `⚡ AI parsed ${createdLines.length} window(s) into your Z-Series quote & package plan!`,
      ),
    );
  };

  const packagePlan = useMemo(
    () =>
      planZSeriesPackages(
        lines.map((l) => ({
          id: l.id,
          label: `${l.room}-${l.window} (${l.fabricCode})`,
          widthIn: l.width,
          heightIn: l.height,
          quantity: l.quantity,
          isMotorized: l.motorAddPerUnit > 0 || l.controlLabel.toLowerCase().includes("motor") || l.controlLabel.includes("电动"),
          category: l.item.systemZh.includes("蜂巢") ? "honeycomb" : "roller_zebra_roman_shangrila",
        })),
        { multiPackOversizeUsd, airRatePerKgUsd },
      ),
    [lines, multiPackOversizeUsd, airRatePerKgUsd],
  );

  const isOwner = userRole === "owner" || userRole === "admin";

  // Dynamically recompute each line's customer discounted price when discountPercent is adjusted
  const lineDiscountFactor = Math.max(0, Math.min(1, 1 - Math.max(0, Math.min(80, discountPercent)) / 100));
  const computedLines = useMemo(
    () =>
      lines.map((l) => {
        const hardwareOneTime = l.remoteCost + l.hubCost;
        const motorTotal = l.motorAddPerUnit * l.quantity;
        const shadeRetailPart = Math.max(0, l.retailTotal - motorTotal - hardwareOneTime);
        const liveWholesaleTotal = l.manualPriceApplied
          ? l.wholesaleTotal
          : Math.round((shadeRetailPart * lineDiscountFactor + motorTotal + hardwareOneTime) * 100) / 100;
        const areaSqM = Math.max(1, l.width * l.height * 0.00064516) * l.quantity;
        const motorCostRmb = l.motorAddPerUnit > 0 ? 222 * l.quantity : 0;
        const remoteCostRmb = l.remoteCost > 0 ? 44 : 0;
        const hubCostRmb = l.hubCost > 0 ? 180 : 0;
        const fabricCostRmb = Math.round(areaSqM * Math.max(0, factoryCostRmbPerSqm) * 100) / 100;
        const lineFactoryCostRmb = Math.round((fabricCostRmb + motorCostRmb + remoteCostRmb + hubCostRmb) * 100) / 100;
        return {
          ...l,
          liveWholesaleTotal,
          areaSqM: Math.round(areaSqM * 100) / 100,
          lineFactoryCostRmb,
          lineFactoryCostUsd: Math.round((lineFactoryCostRmb / Math.max(1, fxRateRmbPerUsd)) * 100) / 100,
        };
      }),
    [lines, lineDiscountFactor, factoryCostRmbPerSqm, fxRateRmbPerUsd],
  );

  const retailSubtotal = computedLines.reduce((s, l) => s + l.retailTotal, 0);
  const wholesaleSubtotal = Math.round(computedLines.reduce((s, l) => s + l.liveWholesaleTotal, 0) * 100) / 100;
  const taxAmount = Math.round(((wholesaleSubtotal * Math.max(0, taxPercent)) / 100) * 100) / 100;
  const preCcTotal = wholesaleSubtotal + Math.max(0, installationFee) + Math.max(0, shippingFee) + extraSurchargeUsd + taxAmount;
  const ccSurcharge = paymentMethod === "credit_card" ? Math.round(Math.max(0, preCcTotal) * 0.035 * 100) / 100 : 0;
  const total = Math.round((preCcTotal + ccSurcharge) * 100) / 100;

  // Owner-only factory cost & profit summary
  const totalFactoryCostRmb = Math.round(computedLines.reduce((s, l) => s + l.lineFactoryCostRmb, 0) * 100) / 100;
  const totalFactoryCostUsd = Math.round((totalFactoryCostRmb / Math.max(1, fxRateRmbPerUsd)) * 100) / 100;
  const estFreightCostUsd = packagePlan.estimatedAirFreightUsd;
  const ownerNetProfitUsd = Math.round((wholesaleSubtotal + Math.max(0, shippingFee) + extraSurchargeUsd - totalFactoryCostUsd - estFreightCostUsd) * 100) / 100;
  const ownerMarginPct = wholesaleSubtotal > 0 ? Math.round((ownerNetProfitUsd / wholesaleSubtotal) * 1000) / 10 : 0;

  const copyWechatQuoteReply = async () => {
    if (computedLines.length === 0) return;
    const header = isZh
      ? `【BRAUN 布艺/Z系列定制报价单】\n预计工期：${leadTime}\n------------------------`
      : `[BRAUN Custom Z-Series Quote]\nLead Time: ${leadTime}\n------------------------`;
    const body = computedLines
      .map(
        (l, i) =>
          `${i + 1}. ${l.room} (${l.window}) · ${l.fabricCode} · ${format16(l.width)}×${format16(l.height)} · ${l.liningLabel} / ${l.controlLabel} ×${l.quantity} → $${l.liveWholesaleTotal.toFixed(2)}`,
      )
      .join("\n");
    const footer = isZh
      ? `------------------------\n产品小计：$${wholesaleSubtotal.toFixed(2)} USD\n预估包裹：${packagePlan.totalPackages} 箱 / ${packagePlan.totalEstimatedChargeableKg} kg（超长附加费 $${packagePlan.totalOversizeSurchargeUsd.toFixed(2)}）\n安装+运费+税+附加费：$${(Math.max(0, installationFee) + Math.max(0, shippingFee) + extraSurchargeUsd + taxAmount + ccSurcharge).toFixed(2)} USD\n报价总计：$${total.toFixed(2)} USD\n* Zelle/支票/电汇 0% 手续费，信用卡 +3.5%`
      : `------------------------\nSubtotal: $${wholesaleSubtotal.toFixed(2)} USD\nEst. Packaging: ${packagePlan.totalPackages} carton(s) / ${packagePlan.totalEstimatedChargeableKg} kg (Oversize: $${packagePlan.totalOversizeSurchargeUsd.toFixed(2)})\nInstall/Ship/Tax/Adj: $${(Math.max(0, installationFee) + Math.max(0, shippingFee) + extraSurchargeUsd + taxAmount + ccSurcharge).toFixed(2)} USD\nEstimated Total: $${total.toFixed(2)} USD\n* 0% fee via Zelle/Check/Wire; +3.5% Credit Card`;
    try {
      await navigator.clipboard.writeText(`${header}\n${body}\n${footer}`);
      setMessage(t("已复制微信/短信报价回复文案，可直接粘贴发给客户！", "Copied WeChat/SMS quote reply to clipboard!"));
    } catch {
      setMessage(t("复制失败，请手动复制", "Clipboard copy failed"));
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              Z SERIES ROMAN SHADES · 800 OFFICIAL SKUS
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("Z 系列罗马帘价格试算", "Z-Series Roman Shade Price Estimate")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t(
                "正式产品价格表 · USD · 支持罗马帘衬里（无衬/隐私/全遮光/夹棉）、电机、遥控器及频道、智能网关 Hub 选配",
                "Approved USD price list with Roman shade lining, motorization, remote & channel assignment, and Smart Hub options.",
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setLang(isZh ? "en" : "zh")}
              className="rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-white hover:bg-white/20"
            >
              {isZh ? "English" : "中文"}
            </button>
            <Link href="/z-series-quote-review" className="rounded-lg bg-[#d6aa58] px-3.5 py-2 text-[#143e34]">
              {t("正式 Z 系列报价", "Formal Z-Series Quotes")}
            </Link>
            <Link href="/hub" className="rounded-lg border border-white/25 px-3 py-2 text-white hover:bg-white/10">
              {t("工作中心", "Hub")}
            </Link>
          </div>
        </header>

        <div className="rounded-xl border-l-4 border-[#c99d46] bg-[#fff8e6] px-4 py-3 text-xs text-[#6d4f13]">
          {t(
            "本页只进行价格试算，不保存、不签发、也不会更改正式报价或订单。支持一键粘贴客户微信/短信 AI 解析批量报价，自动完成拼箱重量测算与 >50\" 超长运费分摊。",
            "Estimate only. Supports AI SMS/WeChat paste-to-quote, automatic package weight consolidation, and >50\" oversize freight calculation.",
          )}
        </div>

        {/* AI SMS / WeChat Paste-to-Quote Panel */}
        <section className="rounded-2xl border border-[#c99d46] bg-[#fdfaf2] p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#143e34]">
                ⚡ {t("客户短信 / 微信内容 AI 一键批量报价", "AI SMS / WeChat Message Paste-to-Quote")}
              </h2>
              <p className="text-[11px] text-[#6d4f13]">
                {t(
                  "直接粘贴客户发来的微信、短信或邮件尺寸（支持中英文、英寸分数、米/英尺、遮光/电动/数量自动识别），一键生成 Z 系列报价与拼箱测算。",
                  "Paste customer SMS, WeChat, or email window dimensions (supports inches, fractions, ft/m, blackout/motorized/qty) to batch-generate Z-Series quote lines.",
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {lines.length > 0 && (
                <button
                  type="button"
                  onClick={() => void copyWechatQuoteReply()}
                  className="rounded-xl border border-[#143e34] bg-white px-3 py-1.5 font-bold text-[#143e34] hover:bg-[#eef5f1]"
                >
                  📋 {t("复制微信/短信报价回复", "Copy SMS/WeChat Reply")}
                </button>
              )}
              <button
                type="button"
                onClick={() => setAiPasteOpen((v) => !v)}
                className="rounded-xl border border-[#c99d46] bg-white px-3 py-1.5 font-bold text-[#8c6419] hover:bg-[#fff8e6]"
              >
                {aiPasteOpen ? t("收起粘贴框", "Hide Parser") : t("展开粘贴框", "Open Parser")}
              </button>
            </div>
          </div>

          {aiPasteOpen && (
            <div className="mt-3 space-y-2.5">
              <textarea
                rows={3}
                value={aiPasteText}
                onChange={(e) => setAiPasteText(e.target.value)}
                placeholder={t(
                  "示例：客厅 48x64 全遮光 电动 2个，主卧 72 1/2 x 84 遮光，次卧 36x58 无衬\n或英文：Liv 48x64 blackout motorized qty 2, Master 72 1/2 x 84 privacy",
                  "Example: Liv 48x64 blackout motorized qty 2, Master 72 1/2 x 84 privacy, Office 36x58 unlined",
                )}
                className="w-full rounded-xl border border-[#d6caa8] bg-white p-3 text-xs text-[#18352c] focus:border-[#143e34] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setAiPasteText(
                      isZh
                        ? "客厅 46 3/4 x 72 全遮光 电动 3个\n次卧 29 3/4 x 60 遮光 2个\n主卧 71 x 72 全遮光 5个"
                        : "Living 46 3/4 x 72 blackout motorized qty 3\nGuest 29 3/4 x 60 blackout qty 2\nMaster 71 x 72 blackout qty 5",
                    )
                  }
                  className="text-[11px] font-semibold text-[#8c6419] underline hover:text-[#143e34]"
                >
                  {t("填入官方测试示例（3电动 + 7手动）", "Load Sample Message (3 Motorized + 7 Manual)")}
                </button>
                <div className="flex gap-2">
                  {aiPasteText && (
                    <button
                      type="button"
                      onClick={() => setAiPasteText("")}
                      className="rounded-xl border border-[#d6ddd9] bg-white px-3 py-2 font-semibold text-[#5a6c65]"
                    >
                      {t("清空", "Clear")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAiParseSmsWechat}
                    className="rounded-xl bg-[#143e34] px-4 py-2 font-bold text-white hover:bg-[#1e5749]"
                  >
                    ⚡ {t("AI 解析并批量加入报价", "AI Parse & Add to Quote")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {message && (
          <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-2.5 text-xs font-semibold text-[#16593f]">
            {message}
          </div>
        )}

        {/* Step 1: Room, Fabric & Product */}
        <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
          <h2 className="font-serif text-lg text-[#143e34]">
            {t("1. 选布与 Z 系列规格（800 款官方组合）", "1. Room, Fabric & Z-Series Configuration")}
          </h2>
          <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <label className="font-bold">
              {t("房间 / Room", "Room / 房间")}
              <input
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder={t("例如：客厅 LR", "e.g. Living Room LR")}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
            <label className="font-bold">
              {t("窗位编号 / Window", "Window / 窗位编号")}
              <input
                value={windowCode}
                onChange={(e) => setWindowCode(e.target.value)}
                placeholder="LR-1"
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
            <label className="font-bold">
              {t("面料型号（可选或手动填写）", "Fabric Code (Pick or Type)")}
              <input
                list="z-fabric-codes"
                value={fabricCode}
                onChange={(e) => setFabricCode(e.target.value)}
                placeholder={t("选目录号或手填任意面料号", "Pick or type custom code")}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-mono font-normal"
              />
              <datalist id="z-fabric-codes">
                {fabrics.map((f) => (
                  <option key={f.fabricCode} value={f.fabricCode}>
                    {isZh ? f.fabricSeriesZh : f.fabricSeriesEn}
                  </option>
                ))}
              </datalist>
            </label>
            <label className="font-bold">
              {t("产品组合 / Configuration", "Product Configuration")}
              <select
                value={productCode}
                onChange={(e) => setProductCode(e.target.value)}
                disabled={!fabricCode.trim()}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal disabled:bg-[#f4f5f4]"
              >
                <option value="">{t("请选择产品组合", "Select configuration")}</option>
                {products.map((p) => (
                  <option key={p.id} value={p.productCode}>
                    {p.productCode} ·{" "}
                    {isZh
                      ? `${p.systemZh} · ${p.styleZh} · ${p.structureZh} · ${p.constructionZh}`
                      : `${p.systemEn} · ${p.styleEn} · ${p.structureEn} · ${p.constructionEn}`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <label className="font-bold">
              {t("定位级别（A–N 可选/手填）", "Price Grade (A–N / Custom)")}
              <input
                list="z-grade-list"
                value={priceGrade}
                onChange={(e) => setPriceGrade(e.target.value.toUpperCase())}
                placeholder={t("如 A, B, C ... N", "e.g. A, B, C ... N")}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-mono font-normal"
              />
              <datalist id="z-grade-list">
                {FABRIC_PRICE_GRADES.map((g) => (
                  <option key={g.grade} value={g.grade}>
                    {isZh ? g.labelZh : g.labelEn}
                  </option>
                ))}
              </datalist>
            </label>
            <label className="font-bold">
              {t("手动单价覆盖 ($ USD，留空自动算)", "Manual Unit Price ($ USD Override)")}
              <input
                type="number"
                min="0"
                step="0.01"
                value={manualUnitPrice}
                onChange={(e) => setManualUnitPrice(e.target.value)}
                placeholder={t("留空按公式与级别自动算价", "Leave blank for auto pricing")}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-mono font-normal"
              />
            </label>
          </div>

          {selected && (
            <div className="mt-4 rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-4">
              <div className="grid gap-3 text-xs sm:grid-cols-4">
                <div>
                  <div className="font-mono font-bold text-[#143e34]">{selected.fabricCode}</div>
                  <div className="text-[11px] text-[#64736c]">{isZh ? selected.descriptionZh : selected.descriptionEn}</div>
                </div>
                <div>
                  <div className="font-mono font-bold text-[#143e34]">{selected.productCode}</div>
                  <div className="text-[11px] text-[#64736c]">
                    {isZh ? `${selected.systemZh} · ${selected.styleZh}` : `${selected.systemEn} · ${selected.styleEn}`}
                  </div>
                </div>
                <div>
                  <div className="font-bold text-[#143e34]">USD ${selected.retail.toFixed(2)}</div>
                  <div className="text-[11px] text-[#64736c]">{t("基础零售价 / Retail", "Base Retail")}</div>
                </div>
                <div>
                  <div className="font-bold text-[#9b7630]">USD ${selected.wholesale.toFixed(2)}</div>
                  <div className="text-[11px] text-[#64736c]">
                    {t(`基础批发价 · 折扣 ${discountPercent}%`, `Base Wholesale · ${discountPercent}% off`)}
                  </div>
                </div>
              </div>
              <div className="mt-2 text-[11px] font-semibold text-[#55665f]">
                {t("尺寸限制", "Size limits")}: {t("宽", "W")} {selected.minWidth}–{selected.maxWidth}&quot; · {t("高", "H")}{" "}
                {selected.minHeight}–{selected.maxHeight}&quot; · {t("深", "D")} &gt; {selected.minDepthExclusive}&quot;
              </div>
            </div>
          )}
        </section>

        {/* Step 2: Roman Lining + Motor + Remote + Channel + Smart Hub */}
        <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
          <h2 className="font-serif text-lg text-[#143e34]">
            {t("2. 罗马帘衬里、电机、遥控器频道与 Hub 智能网关", "2. Roman Shade Lining, Motor, Remote Channel & Smart Hub")}
          </h2>
          <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-5">
            <label className="font-bold">
              {t("罗马帘衬里 / Lining", "Roman Lining")}
              <select
                value={liningId}
                onChange={(e) => setLiningId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
              >
                {zCategory.linings.map((ln) => (
                  <option key={ln.id} value={ln.id}>
                    {isZh ? ln.labelZh : ln.labelEn}
                  </option>
                ))}
              </select>
            </label>

            <label className="font-bold">
              {t("电机 / 升降系统", "Motor / Lift System")}
              <select
                value={controlId}
                onChange={(e) => setControlId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
              >
                {zCategory.controls.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isZh ? c.labelZh : c.labelEn}
                  </option>
                ))}
              </select>
            </label>

            <label className={`font-bold ${!activeControl.isMotorized ? "opacity-50" : ""}`}>
              {t("遥控器 / Remote", "Remote Control")}
              <select
                value={remoteId}
                disabled={!activeControl.isMotorized}
                onChange={(e) => setRemoteId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal disabled:bg-[#f4f5f4]"
              >
                {REMOTE_OPTIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isZh ? r.labelZh : r.labelEn}
                  </option>
                ))}
              </select>
            </label>

            <label className={`font-bold ${!activeControl.isMotorized ? "opacity-50" : ""}`}>
              {t("遥控器对应频道 / Channel", "Remote Channel")}
              <select
                value={remoteChannel}
                disabled={!activeControl.isMotorized}
                onChange={(e) => setRemoteChannel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal disabled:bg-[#f4f5f4]"
              >
                {REMOTE_CHANNEL_OPTIONS.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {isZh ? ch.labelZh : ch.labelEn}
                  </option>
                ))}
              </select>
            </label>

            <label className={`font-bold ${!activeControl.isMotorized ? "opacity-50" : ""}`}>
              {t("智能网关 / Smart Hub", "Smart Hub")}
              <select
                value={hubId}
                disabled={!activeControl.isMotorized}
                onChange={(e) => setHubId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal disabled:bg-[#f4f5f4]"
              >
                {SMART_HUB_OPTIONS.map((h) => (
                  <option key={h.id} value={h.id}>
                    {isZh ? h.labelZh : h.labelEn}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {/* Step 3: Dimensions to 1/16" */}
        <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
          <h2 className="font-serif text-lg text-[#143e34]">
            {t("3. 精确尺寸（1/16 英寸）与数量", "3. Exact Dimensions (to 1/16 inch) & Quantity")}
          </h2>
          <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <Dimension label={t("宽度 / Width", "Width")} unit="in" whole={widthWhole} frac={widthFrac} setWhole={setWidthWhole} setFrac={setWidthFrac} />
            <Dimension label={t("高度 / Height", "Height")} unit="in" whole={heightWhole} frac={heightFrac} setWhole={setHeightWhole} setFrac={setHeightFrac} />
            <Dimension label={t("深度 / Depth", "Depth")} unit="in" whole={depthWhole} frac={depthFrac} setWhole={setDepthWhole} setFrac={setDepthFrac} />
            <label className="font-bold">
              {t("数量 / Quantity", "Quantity")}
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#55665f]">
              {t("当前尺寸", "Current size")}:{" "}
              <strong className="font-mono text-[#143e34]">
                {format16(width)} × {format16(height)} · {t("深度", "Depth")} {format16(depth)}
              </strong>
            </div>
            <button
              type="button"
              onClick={addLine}
              className="rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1e5749]"
            >
              + {t("加入报价明细", "Add to Quotation")}
            </button>
          </div>
          {dimensionErrors.length > 0 && (
            <div className="mt-3 space-y-1 rounded-xl border border-[#e7b7ab] bg-[#fdf0ec] p-3 text-xs font-semibold text-[#9d351d]">
              {dimensionErrors.map((e) => (
                <div key={e}>⚠ {e}</div>
              ))}
            </div>
          )}
        </section>

        {/* Quotation Lines */}
        <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg text-[#143e34]">
              {t(`报价明细 (${lines.length})`, `Quotation Lines (${lines.length})`)}
            </h2>
            {lines.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setLines([]);
                  setMessage(t("已清空全部报价行", "Cleared all quotation lines"));
                }}
                className="rounded-lg border border-[#e3b5aa] bg-[#fbece8] px-3 py-1 text-xs font-bold text-[#a13c26] hover:bg-[#f5d5cd]"
              >
                {t("清空全部行", "Clear All Lines")}
              </button>
            )}
          </div>
          {!lines.length ? (
            <p className="mt-3 text-xs text-[#64736c]">{t("尚未添加窗位，请从上方选择规格后点击「加入报价明细」。", "No windows added yet.")}</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e4eae6] text-[10px] uppercase tracking-wider text-[#6d7b75]">
                    <th className="py-2 pr-3">{t("房间 / 窗位", "Room / Window")}</th>
                    <th className="py-2 pr-3">{t("面料 & 型号", "Fabric & SKU")}</th>
                    <th className="py-2 pr-3">{t("衬里 / 操控与电机", "Lining & Motor")}</th>
                    <th className="py-2 pr-3">{t("遥控 / 频道 / Hub", "Remote / Channel / Hub")}</th>
                    <th className="py-2 pr-3">{t("尺寸", "Size")}</th>
                    <th className="py-2 pr-3">{t("数量", "Qty")}</th>
                    <th className="py-2 pr-3 text-right">{t("零售价", "Retail")}</th>
                    <th className="py-2 pr-3 text-right">{t(`折后客户价 (${discountPercent}% Off)`, `Customer (${discountPercent}% Off)`)}</th>
                    {isOwner && showOwnerCost && (
                      <th className="py-2 pr-3 text-right text-[#9b5516]">{t("🔐 工厂成本", "🔐 Factory Cost")}</th>
                    )}
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf1ee]">
                  {computedLines.map((l) => (
                    <tr key={l.id} className="align-top">
                      <td className="py-2 pr-2">
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={l.room}
                            onChange={(e) => updateLine(l.id, { room: e.target.value })}
                            className="w-24 rounded-lg border border-[#d6ddd9] px-2 py-1 text-xs font-bold text-[#143e34]"
                            placeholder={t("房间", "Room")}
                          />
                          <input
                            type="text"
                            value={l.window}
                            onChange={(e) => updateLine(l.id, { window: e.target.value })}
                            className="w-12 rounded-lg border border-[#d6ddd9] px-1.5 py-1 font-mono text-xs text-[#9b7630]"
                            placeholder="W1"
                          />
                        </div>
                      </td>
                      <td className="py-2 pr-2 font-mono">
                        <input
                          type="text"
                          value={l.fabricCode}
                          onChange={(e) => updateLine(l.id, { fabricCode: e.target.value.toUpperCase() })}
                          className="w-24 rounded-lg border border-[#d6ddd9] px-2 py-1 font-mono text-xs uppercase"
                        />
                        <div className="mt-0.5 text-[10px] text-[#687871]">
                          {l.item.productCode}
                          {l.manualPriceApplied ? ` · ${t("手动改价", "Manual")}` : ""}
                        </div>
                      </td>
                      <td className="py-2 pr-2">
                        <div className="space-y-1">
                          <select
                            value={l.liningId}
                            onChange={(e) => updateLine(l.id, { liningId: e.target.value })}
                            className="w-36 rounded-lg border border-[#d6ddd9] bg-white px-1.5 py-1 text-[11px]"
                          >
                            {zCategory.linings.map((ln) => (
                              <option key={ln.id} value={ln.id}>
                                {isZh ? ln.labelZh : ln.labelEn}
                              </option>
                            ))}
                          </select>
                          <select
                            value={l.controlId}
                            onChange={(e) => updateLine(l.id, { controlId: e.target.value })}
                            className="w-36 rounded-lg border border-[#d6ddd9] bg-white px-1.5 py-1 text-[11px]"
                          >
                            {zCategory.controls.map((ct) => (
                              <option key={ct.id} value={ct.id}>
                                {isZh ? ct.labelZh : ct.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="py-2 pr-2 text-[11px]">
                        {l.remoteLabel === "—" && l.remoteChannel === "—" && l.hubLabel === "—" ? (
                          <span className="text-[#8a9892]">—</span>
                        ) : (
                          <div className="space-y-0.5 text-[#8c6419]">
                            {l.remoteLabel !== "—" && <div>📡 {l.remoteLabel}</div>}
                            {l.remoteChannel !== "—" && <div className="font-mono font-bold">CH: {l.remoteChannel}</div>}
                            {l.hubLabel !== "—" && <div>🌐 {l.hubLabel}</div>}
                          </div>
                        )}
                      </td>
                      <td className="py-2 pr-2 font-mono">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={360}
                            step="0.125"
                            value={l.width}
                            onChange={(e) => updateLine(l.id, { width: Number(e.target.value) })}
                            title={t("宽度 (in)", "Width (in)")}
                            className="w-16 rounded-lg border border-[#d6ddd9] px-1.5 py-1 font-mono text-xs"
                          />
                          <span>×</span>
                          <input
                            type="number"
                            min={1}
                            max={300}
                            step="0.125"
                            value={l.height}
                            onChange={(e) => updateLine(l.id, { height: Number(e.target.value) })}
                            title={t("高度 (in)", "Height (in)")}
                            className="w-16 rounded-lg border border-[#d6ddd9] px-1.5 py-1 font-mono text-xs"
                          />
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#687871]">
                          {format16(l.width)} × {format16(l.height)}
                        </div>
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={l.quantity}
                          onChange={(e) => updateLine(l.id, { quantity: Number(e.target.value) })}
                          className="w-14 rounded-lg border border-[#d6ddd9] px-1.5 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 pr-2 text-right font-mono font-semibold">${l.retailTotal.toFixed(2)}</td>
                      <td className="py-2 pr-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={l.liveWholesaleTotal}
                            onChange={(e) =>
                              updateLine(l.id, {
                                manualPriceApplied: true,
                                wholesaleTotal: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-24 rounded-lg border border-[#143e34] bg-[#f8faf8] px-2 py-1 text-right font-mono text-xs font-bold text-[#143e34]"
                          />
                          {l.manualPriceApplied && (
                            <button
                              type="button"
                              title={t("恢复系统自动算价", "Reset to auto price")}
                              onClick={() => updateLine(l.id, { resetManualPrice: true })}
                              className="rounded border border-[#cfd7d2] px-1 py-0.5 text-[10px] font-bold text-[#8c6419]"
                            >
                              ↺
                            </button>
                          )}
                        </div>
                      </td>
                      {isOwner && showOwnerCost && (
                        <td className="py-2 pr-2 text-right font-mono text-[11px] font-bold text-[#9b5516]">
                          ¥{l.lineFactoryCostRmb.toFixed(0)}
                          <div className="text-[10px] font-normal text-[#7a4615]">
                            (${l.lineFactoryCostUsd.toFixed(2)} · {l.areaSqM}㎡)
                          </div>
                        </td>
                      )}
                      <td className="py-2 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setLines((prev) => [
                                ...prev,
                                { ...l, id: crypto.randomUUID(), window: `W${prev.length + 1}` },
                              ])
                            }
                            className="rounded bg-[#eef5f1] px-2 py-1 text-[11px] font-bold text-[#143e34]"
                          >
                            {t("复制", "Copy")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setLines((x) => x.filter((v) => v.id !== l.id))}
                            className="rounded bg-[#fbece8] px-2 py-1 text-[11px] font-bold text-[#a13c26]"
                          >
                            {t("删除", "Remove")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Z-Series Package Consolidation, Volumetric Weight & >50" Oversize Freight Planner */}
        <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#143e34]">
                📦 {t("Z 系列智能拼箱、重量测算与超长运费（>50\"）规划", "Z-Series Smart Package Consolidation, Weight & >50\" Oversize Freight")}
              </h2>
              <p className="text-[11px] text-[#64736c]">
                {t(
                  "按官方《包裹重量测算规划》与《Z系列规则》：电动/非电动分箱、宽差≤20cm拼箱、箱长=宽+15cm、宽/高+2cm、计费重≈材积+1kg；超50\"单件+$50或拼箱+$70–$100/包分摊。",
                  "Auto-separates motorized & manual items, groups widths within 20cm, calculates L+15cm / W+2 / H+2 volumetric weight + 1kg, and >50\" oversize freight ($50 single / $70–$100 multi-pack).",
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRulesRef((v) => !v)}
              className="rounded-xl border border-[#143e34] bg-[#eef5f1] px-3 py-1.5 text-xs font-bold text-[#143e34] hover:bg-[#dcebe3]"
            >
              {showRulesRef
                ? t("收起 Z 系列规则与极限尺寸/奥科价目表", "Hide Z-Series Rules & Limits")
                : t("查看 Z 系列规则 / 极限尺寸 / 奥科网关表", "View Z-Series Rules, Limits & AOK Table")}
            </button>
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <label className="font-bold">
              {t("超长拼箱附加费 ($70–$100/包)", "Multi-Pack Oversize ($70–$100/pkg)")}
              <input
                type="number"
                min={70}
                max={100}
                step={5}
                value={multiPackOversizeUsd}
                onChange={(e) => setMultiPackOversizeUsd(Math.min(100, Math.max(70, Number(e.target.value) || 85)))}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-mono font-normal"
              />
            </label>
            <label className="font-bold">
              {t("空运预估单价 ($/kg)", "Est. Air Freight Rate ($/kg)")}
              <input
                type="number"
                min={0}
                step={0.5}
                value={airRatePerKgUsd}
                onChange={(e) => setAirRatePerKgUsd(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-mono font-normal"
              />
            </label>
            <div className="flex items-end">
              <button
                type="button"
                disabled={packagePlan.totalOversizeSurchargeUsd <= 0}
                onClick={() => {
                  setShippingFee(packagePlan.totalOversizeSurchargeUsd);
                  setMessage(t(`已将超长运费 $${packagePlan.totalOversizeSurchargeUsd.toFixed(2)} 填入运输费`, `Applied $${packagePlan.totalOversizeSurchargeUsd.toFixed(2)} oversize freight`));
                }}
                className="w-full rounded-xl border border-[#c99d46] bg-[#fff9eb] px-3 py-2 font-bold text-[#8c6419] hover:bg-[#f6ead0] disabled:opacity-40"
              >
                {t(`填入超长运费 ($${packagePlan.totalOversizeSurchargeUsd.toFixed(0)})`, `Apply Oversize ($${packagePlan.totalOversizeSurchargeUsd.toFixed(0)})`)}
              </button>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                disabled={packagePlan.estimatedAirFreightUsd <= 0}
                onClick={() => {
                  setShippingFee(packagePlan.estimatedAirFreightUsd);
                  setMessage(t(`已将预估总空运费 $${packagePlan.estimatedAirFreightUsd.toFixed(2)} 填入运输费`, `Applied $${packagePlan.estimatedAirFreightUsd.toFixed(2)} est. air freight`));
                }}
                className="w-full rounded-xl bg-[#143e34] px-3 py-2 font-bold text-white hover:bg-[#1e5749] disabled:opacity-40"
              >
                {t(`填入预估空运费 ($${packagePlan.estimatedAirFreightUsd.toFixed(0)})`, `Apply Est. Freight ($${packagePlan.estimatedAirFreightUsd.toFixed(0)})`)}
              </button>
            </div>
          </div>

          {packagePlan.packages.length === 0 ? (
            <div className="rounded-xl bg-[#f8faf8] p-4 text-center text-xs text-[#64736c]">
              {t("添加窗位后，系统将自动进行电动/非电动分箱、材积重量测算与 >50\" 超长运费分摊。", "Add window lines above to auto-calculate packages, volumetric weight, and >50\" oversize surcharges.")}
            </div>
          ) : (
            <>
              <div className="grid gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-xl border border-[#e4e8e5] bg-[#f8faf8] p-3">
                  <div className="text-[10px] text-[#64736c]">{t("规划包裹数", "Total Cartons")}</div>
                  <div className="mt-0.5 font-mono text-lg font-extrabold text-[#143e34]">
                    {packagePlan.totalPackages} {t("箱", "pkg")} ({packagePlan.totalPieces} {t("件", "pcs")})
                  </div>
                </div>
                <div className="rounded-xl border border-[#e4e8e5] bg-[#f8faf8] p-3">
                  <div className="text-[10px] text-[#64736c]">{t("预估计费总重 (材积+1kg/箱)", "Est. Chargeable Weight")}</div>
                  <div className="mt-0.5 font-mono text-lg font-extrabold text-[#143e34]">
                    {packagePlan.totalEstimatedChargeableKg} kg
                  </div>
                  <div className="text-[10px] text-[#687871]">
                    {t("纯材积", "Volumetric")}: {packagePlan.totalVolumetricKg} kg · {packagePlan.totalCbm} m³
                  </div>
                </div>
                <div className="rounded-xl border border-[#efd7b6] bg-[#fff9eb] p-3">
                  <div className="text-[10px] text-[#8c6419]">{t("超长附加运费 (>50\")", "Oversize Freight (>50\")")}</div>
                  <div className="mt-0.5 font-mono text-lg font-extrabold text-[#9b5516]">
                    ${packagePlan.totalOversizeSurchargeUsd.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#b9dfc7] bg-[#edf9f1] p-3">
                  <div className="text-[10px] text-[#17603f]">{t("预估空运总运费 (含超长费)", "Est. Total Air Freight")}</div>
                  <div className="mt-0.5 font-mono text-lg font-extrabold text-[#17603f]">
                    ${packagePlan.estimatedAirFreightUsd.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e4e8e5] text-[10px] uppercase text-[#5a6c65]">
                      <th className="py-2">{t("包裹", "Carton")}</th>
                      <th className="py-2">{t("分组", "Group")}</th>
                      <th className="py-2">{t("件数与窗位", "Pieces")}</th>
                      <th className="py-2">{t("箱规 L×W×H (cm)", "Carton (cm)")}</th>
                      <th className="py-2 text-right">{t("材积 / 预估重", "Vol / Est kg")}</th>
                      <th className="py-2 text-right">{t("围长 (cm)", "Girth")}</th>
                      <th className="py-2 text-right">{t("超长费 (>50\")", "Oversize")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef1ef]">
                    {packagePlan.packages.map((pkg) => (
                      <tr key={pkg.packageIndex}>
                        <td className="py-2 font-mono font-bold text-[#143e34]">#{pkg.packageIndex}</td>
                        <td className="py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              pkg.groupType === "motorized"
                                ? "bg-[#fff3d6] text-[#8c6419]"
                                : "bg-[#eef5f1] text-[#17603f]"
                            }`}
                          >
                            {pkg.groupType === "motorized" ? t("电动箱", "Motorized") : t("手动箱", "Manual")}
                          </span>
                        </td>
                        <td className="py-2">
                          <strong>{pkg.pieceCount} {t("件", "pcs")}</strong>{" "}
                          <span className="text-[11px] text-[#687871]">
                            (max {pkg.maxWidthIn}&quot; / {pkg.maxWidthCm}cm)
                          </span>
                        </td>
                        <td className="py-2 font-mono">
                          {pkg.lengthCm} × {pkg.widthCm} × {pkg.heightCm}
                        </td>
                        <td className="py-2 text-right font-mono">
                          {pkg.volumetricWeightKg} / <strong>{pkg.estimatedChargeableKg} kg</strong>
                        </td>
                        <td className={`py-2 text-right font-mono ${pkg.girthWarning ? "font-bold text-[#a13c26]" : ""}`}>
                          {pkg.girthCm} {pkg.girthWarning ? "⚠️" : ""}
                        </td>
                        <td className="py-2 text-right font-mono">
                          {pkg.oversizeSurchargeUsd > 0 ? (
                            <span className="font-bold text-[#9b5516]">
                              +${pkg.oversizeSurchargeUsd} (${pkg.oversizePerPieceUsd}/件)
                            </span>
                          ) : (
                            <span className="text-[#8a9892]">$0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {showRulesRef && (
            <div className="space-y-4 border-t border-[#e5e0d5] pt-4 text-xs">
              <div className="rounded-xl bg-[#fff9eb] p-3.5 text-[#6d4f13]">
                <div className="font-bold">📋 Z 系列核心工艺与核算规则（官方同步）</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[11px]">
                  {Z_SERIES_CORE_RULES_SUMMARY.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="overflow-x-auto rounded-xl border border-[#e4e8e5] p-3">
                  <div className="mb-2 font-bold text-[#143e34]">⚖️ 主要产品预估重量与极限尺寸表</div>
                  <table className="w-full border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-[#e4e8e5] text-[#5a6c65]">
                        <th className="py-1">产品品目</th>
                        <th className="py-1">重量(kg)</th>
                        <th className="py-1">极限宽(in)</th>
                        <th className="py-1">极限高(in)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef1ef]">
                      {Z_SERIES_PRODUCT_SPECS.map((sp) => (
                        <tr key={sp.id}>
                          <td className="py-1.5 font-semibold">{sp.nameZh}</td>
                          <td className="py-1.5 font-mono">{sp.weightRangeKg.join("-")}</td>
                          <td className="py-1.5 font-mono">{sp.widthLimitIn.join("-")}</td>
                          <td className="py-1.5 font-mono">{sp.heightLimitIn.join("-")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[#e4e8e5] p-3">
                  <div className="mb-2 font-bold text-[#143e34]">⚡ 奥科 AOK 网关 / 电机 / 配件参考表</div>
                  <table className="w-full border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-[#e4e8e5] text-[#5a6c65]">
                        <th className="py-1">型号</th>
                        <th className="py-1">名称</th>
                        <th className="py-1 text-right">建议批发(USD)</th>
                        <th className="py-1 pl-2">说明</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef1ef]">
                      {Z_SERIES_AOK_HARDWARE.map((hw) => (
                        <tr key={hw.code}>
                          <td className="py-1.5 font-mono font-bold text-[#143e34]">{hw.code}</td>
                          <td className="py-1.5 font-semibold">{hw.nameZh}</td>
                          <td className="py-1.5 text-right font-mono font-bold text-[#8c6419]">
                            ${hw.wholesaleUsd}
                          </td>
                          <td className="py-1.5 pl-2 text-[#687871]">{hw.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Totals + Adjustable Customer Discount */}
        <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[#143e34]">
                🏷️ {t("给客户的折扣比例 (% Off)", "Customer Discount (% Off)")}:
              </span>
              <input
                type="number"
                min={0}
                max={80}
                step={1}
                value={discountPercent}
                onChange={(e) => setDiscountPercent(Math.max(0, Math.min(80, Number(e.target.value) || 0)))}
                className="w-20 rounded-lg border border-[#143e34] bg-white px-2.5 py-1.5 font-mono text-sm font-extrabold text-[#143e34]"
              />
              <span className="text-[#5a6c65]">%</span>
              <div className="flex flex-wrap gap-1.5">
                {[0, 10, 15, 20, 25, 30].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setDiscountPercent(pct)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      discountPercent === pct
                        ? "bg-[#143e34] text-white"
                        : "border border-[#cfd7d2] bg-white text-[#18352c] hover:border-[#143e34]"
                    }`}
                  >
                    {pct === 0 ? t("0% 原价", "0% List") : `${pct}% Off`}
                  </button>
                ))}
              </div>
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={() => setShowOwnerCost((v) => !v)}
                className="rounded-lg border border-[#d6aa58] bg-[#fff9eb] px-3 py-1.5 text-[11px] font-bold text-[#8c6419]"
              >
                {showOwnerCost
                  ? t("👁️ 隐藏工厂成本（客户在旁）", "Hide Cost (Client Nearby)")
                  : t("🔐 显示老板工厂成本与毛利", "Show Owner Cost & Profit")}
              </button>
            )}
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-6">
            <label className="font-bold">
              {t("安装费 / Installation ($)", "Installation ($)")}
              <input
                type="number"
                min="0"
                step="0.01"
                value={installationFee}
                onChange={(e) => setInstallationFee(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
            <label className="font-bold">
              {t("运输费 / Shipping ($)", "Shipping ($)")}
              <input
                type="number"
                min="0"
                step="0.01"
                value={shippingFee}
                onChange={(e) => setShippingFee(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
            <label className="font-bold">
              {t("手动附加费 / 调价 (+/- $)", "Manual Adjustment (+/- $)")}
              <input
                type="number"
                step="0.01"
                value={extraSurchargeUsd}
                onChange={(e) => setExtraSurchargeUsd(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
            <label className="font-bold">
              {t("产品小计税率 %", "Product Tax %")}
              <input
                type="number"
                min="0"
                step="0.01"
                value={taxPercent}
                onChange={(e) => setTaxPercent(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
            <label className="font-bold">
              {t("付款方式", "Payment Method")}
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
              >
                <option value="zelle">Zelle (0%)</option>
                <option value="check">Check (0%)</option>
                <option value="wire">Wire (0%)</option>
                <option value="rmb">RMB (0%)</option>
                <option value="credit_card">Credit Card (+3.5%)</option>
              </select>
            </label>
            <label className="font-bold">
              {t("预计工期（可手动调整）", "Lead Time (Editable)")}
              <input
                list="z-lead-time-presets"
                value={leadTime}
                onChange={(e) => setLeadTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
              <datalist id="z-lead-time-presets">
                {LEAD_TIME_PRESETS.map((lt) => (
                  <option key={lt} value={lt} />
                ))}
              </datalist>
            </label>
          </div>
          <div className="mt-4 ml-auto max-w-md space-y-2 border-t border-[#e5e0d5] pt-4 text-xs">
            <div className="flex justify-between">
              <span className="text-[#64736c]">{t("预计工期 / Lead Time", "Estimated Lead Time")}</span>
              <strong className="text-[#9b7630]">{leadTime || "—"}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64736c]">{t("零售小计 / Retail Subtotal", "Retail Subtotal")}</span>
              <strong>USD ${retailSubtotal.toFixed(2)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64736c]">
                {t(`批发小计（账户折扣 ${discountPercent}%）`, `Wholesale Subtotal (${discountPercent}% off)`)}
              </span>
              <strong>USD ${wholesaleSubtotal.toFixed(2)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64736c]">{t("安装费 + 运输费 + 附加费 + 税额", "Install + Shipping + Adj + Tax")}</span>
              <strong>USD ${(Math.max(0, installationFee) + Math.max(0, shippingFee) + extraSurchargeUsd + taxAmount).toFixed(2)}</strong>
            </div>
            {ccSurcharge > 0 && (
              <div className="flex justify-between text-[#9b5516]">
                <span>{t("信用卡手续费 (3.5%)", "Credit Card Surcharge (3.5%)")}</span>
                <strong>+USD ${ccSurcharge.toFixed(2)}</strong>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-[#143e34] pt-2 text-base font-bold text-[#143e34]">
              <span>{t("试算总额", "Estimated Total")}</span>
              <span>USD ${total.toFixed(2)}</span>
            </div>
          </div>

          {/* Owner-Only Factory Cost & Margin Panel */}
          {isOwner && showOwnerCost && (
            <div className="mt-5 rounded-2xl border border-[#d6aa58] bg-[#143e34] p-5 text-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
                    🔐 OWNER ONLY · STRICTLY HIDDEN FROM CUSTOMERS &amp; STAFF
                  </div>
                  <h3 className="mt-0.5 font-serif text-lg text-white">
                    {t("老板专属：工厂成本与净毛利实时核算", "Owner Factory Cost & Net Profit Analysis")}
                  </h3>
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  <label className="flex items-center gap-1.5 text-[#cde0d8]">
                    <span>{t("工厂基准(¥/㎡):", "Cost (¥/㎡):")}</span>
                    <input
                      type="number"
                      min={1}
                      step={5}
                      value={factoryCostRmbPerSqm}
                      onChange={(e) => setFactoryCostRmbPerSqm(Math.max(1, Number(e.target.value) || 165))}
                      className="w-20 rounded-lg border border-white/25 bg-white/10 px-2 py-1 font-mono font-bold text-white"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-[#cde0d8]">
                    <span>{t("汇率:", "FX:")}</span>
                    <input
                      type="number"
                      min={1}
                      step={0.1}
                      value={fxRateRmbPerUsd}
                      onChange={(e) => setFxRateRmbPerUsd(Math.max(1, Number(e.target.value) || 7.2))}
                      className="w-16 rounded-lg border border-white/25 bg-white/10 px-2 py-1 font-mono font-bold text-white"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[10px] text-[#cde0d8]">{t("工厂总成本 (含电机/遥控/网关)", "Total Factory Cost")}</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-white">
                    ¥{totalFactoryCostRmb.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </div>
                  <div className="text-[11px] text-[#ecd091]">≈ ${totalFactoryCostUsd.toFixed(2)} USD</div>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[10px] text-[#cde0d8]">{t("预估空运+超长运费成本", "Est. Air + Oversize Freight")}</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-white">
                    ${estFreightCostUsd.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-[#cde0d8]">
                    {packagePlan.totalPackages} {t("箱", "pkg")} · {packagePlan.totalEstimatedChargeableKg} kg
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <div className="text-[10px] text-[#cde0d8]">{t(`客户折后应收 (${discountPercent}% Off)`, `Customer Revenue (${discountPercent}% Off)`)}</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-white">
                    ${(wholesaleSubtotal + Math.max(0, shippingFee) + extraSurchargeUsd).toFixed(2)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#ecd091]/40 bg-[#0e2d26] p-3">
                  <div className="text-[10px] text-[#ecd091]">{t("预估净利润 & 毛利率", "Est. Net Profit & Margin")}</div>
                  <div
                    className={`mt-1 font-mono text-xl font-extrabold ${
                      ownerNetProfitUsd >= 0 ? "text-[#ecd091]" : "text-[#ff9c8a]"
                    }`}
                  >
                    ${ownerNetProfitUsd.toFixed(2)} ({ownerMarginPct}%)
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function Dimension({
  label,
  unit,
  whole,
  frac,
  setWhole,
  setFrac,
}: {
  label: string;
  unit: string;
  whole: number;
  frac: number;
  setWhole: (v: number) => void;
  setFrac: (v: number) => void;
}) {
  return (
    <label className="font-bold">
      {label}
      <div className="mt-1 flex items-center gap-1.5">
        <input
          type="number"
          min="0"
          value={whole}
          onChange={(e) => setWhole(Number(e.target.value) || 0)}
          className="w-full rounded-xl border border-[#cfd7d2] px-2.5 py-2 font-normal"
        />
        <select
          value={frac}
          onChange={(e) => setFrac(Number(e.target.value))}
          className="rounded-xl border border-[#cfd7d2] bg-white px-2 py-2 font-normal"
        >
          {fracOptions.map((f) => (
            <option key={f} value={f}>
              {f === 0 ? "—" : `${f}/16`}
            </option>
          ))}
        </select>
        <span className="text-[11px] font-normal text-[#64736c]">{unit}</span>
      </div>
    </label>
  );
}
