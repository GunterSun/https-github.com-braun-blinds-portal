"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  buildTypedSignaturePoints,
  SignatureCanvasBox,
  signaturePointsToSvgPath,
  type SignaturePoint,
} from "@/components/OrderSignaturePanel";
import { parseSmartWindowText } from "@/lib/smart-paste-parser";
import {
  generateRodAccessories,
  ROD_ACCESSORIES_CATALOG,
  ROD_ACCESSORIES_SHOWCASE_IMG,
} from "@/lib/rod-accessories-engine";
import {
  buildChinaFactoryPoText,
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

type GridWindowRow = {
  id: string;
  room: string;
  categoryKey: ProductCategoryKey;
  swatchCode: string;
  priceGrade: string;
  manualUnitPrice: string;
  styleId: string;
  controlId: string;
  liningId: string;
  remoteId: string;
  remoteChannel: string;
  hubId: string;
  width: number;
  height: number;
  depth: number;
  mount: "Inside" | "Outside";
  panels: "Pair (Split)" | "Single Left" | "Single Right";
  returns: string;
  trim: string;
  sideBySide: boolean;
  quantity: number;
  notes: string;
};

type ExtraFeeItem = {
  id: string;
  label: string;
  amount: number;
};

type RemoteOrderSummary = {
  id: number;
  orderNumber: string;
  projectName?: string;
  status?: string;
  paymentStatus?: string;
  wholesaleTotal?: number;
  grandTotal?: number;
  createdAt?: string;
};

function makeBlankRow(index: number): GridWindowRow {
  const cat = STOREFRONT_CATEGORIES[0];
  return {
    id: `ROW-${Date.now()}-${index}`,
    room: "",
    categoryKey: "drapery",
    swatchCode: "",
    priceGrade: "",
    manualUnitPrice: "",
    styleId: cat.styles[0].id,
    controlId: cat.controls[0].id,
    liningId: cat.linings[0].id,
    remoteId: "none",
    remoteChannel: "unassigned",
    hubId: "none",
    width: 60,
    height: 84,
    depth: 3,
    mount: "Outside",
    panels: "Pair (Split)",
    returns: "4\" Standard",
    trim: "None",
    sideBySide: false,
    quantity: 1,
    notes: "",
  };
}

export default function TradeWholesalePortalPage() {
  const [lang, setLang] = useState<PortalLocale>("en");
  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);

  const [tab, setTab] = useState<"grid" | "proposal" | "orders">("grid");
  const [dealerCompany, setDealerCompany] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      const d = JSON.parse(localStorage.getItem("braun-trade-draft-v1") || "null");
      const val = d?.dealerCompany || "";
      return val === "Purrfect Shutters / Trade Partner" ? "" : val;
    } catch {
      return "";
    }
  });
  const [dealerContact, setDealerContact] = useState("");
  const [sidemark, setSidemark] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      const d = JSON.parse(localStorage.getItem("braun-trade-draft-v1") || "null");
      return d?.sidemark || "";
    } catch {
      return "";
    }
  });
  const [projectAddress, setProjectAddress] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      const d = JSON.parse(localStorage.getItem("braun-trade-draft-v1") || "null");
      return d?.projectAddress || "";
    } catch {
      return "";
    }
  });
  const [resalePermit, setResalePermit] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      const d = JSON.parse(localStorage.getItem("braun-trade-draft-v1") || "null");
      return d?.resalePermit || "";
    } catch {
      return "";
    }
  });
  const [taxExempt, setTaxExempt] = useState(true);
  const [discountPercent, setDiscountPercent] = useState(20);
  const [shippingMode, setShippingMode] = useState<"air" | "ocean">("air");
  const [customLeadTime, setCustomLeadTime] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      const d = JSON.parse(localStorage.getItem("braun-trade-draft-v1") || "null");
      return d?.customLeadTime || "";
    } catch {
      return "";
    }
  });
  const [deliveryMode, setDeliveryMode] = useState<"pickup" | "install" | "ship">("pickup");

  // Client Proposal White-Label Settings
  const [clientMarkupPercent, setClientMarkupPercent] = useState(45);
  const [measureInstallFee, setMeasureInstallFee] = useState(250);
  const [salesTaxRate, setSalesTaxRate] = useState(9.5);
  const [hideWholesaleCost, setHideWholesaleCost] = useState(true);

  // Manual Extra Surcharges, Payment Method (3.5% CC), Manual Total Override & Rod Accessories Gallery
  const [extraFees, setExtraFees] = useState<ExtraFeeItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const d = JSON.parse(localStorage.getItem("braun-trade-draft-v1") || "null");
      return Array.isArray(d?.extraFees) ? d.extraFees : [];
    } catch {
      return [];
    }
  });
  const [newFeeLabel, setNewFeeLabel] = useState("");
  const [newFeeAmount, setNewFeeAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"zelle" | "check" | "wire" | "rmb" | "credit_card">("zelle");
  const [manualGrandOverride, setManualGrandOverride] = useState("");
  const [showRodGallery, setShowRodGallery] = useState(false);

  const [rows, setRows] = useState<GridWindowRow[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const d = JSON.parse(localStorage.getItem("braun-trade-draft-v1") || "null");
        if (Array.isArray(d?.rows) && d.rows.length > 0) {
          return d.rows.map((r: Partial<GridWindowRow>, idx: number) => ({
            ...makeBlankRow(idx + 1),
            ...r,
            priceGrade: r.priceGrade || "",
            manualUnitPrice: r.manualUnitPrice || "",
            remoteId: r.remoteId || "none",
            remoteChannel: r.remoteChannel || "unassigned",
            hubId: r.hubId || "none",
          }));
        }
      } catch {
        // ignore
      }
    }
    return [makeBlankRow(1)];
  });
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const [remoteOrders, setRemoteOrders] = useState<RemoteOrderSummary[]>([]);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState("");
  const [tradeSigOpen, setTradeSigOpen] = useState(false);
  const [tradeSigMode, setTradeSigMode] = useState<"draw" | "type">("draw");
  const [tradeSignerName, setTradeSignerName] = useState("");
  const [tradeSigConsent, setTradeSigConsent] = useState(true);
  const [tradeSigPoints, setTradeSigPoints] = useState<SignaturePoint[]>([]);
  const [lastSubmittedCloud, setLastSubmittedCloud] = useState<{
    orderNumber: string;
    signed: boolean;
    verificationCode?: string;
    signatureUrl?: string;
  } | null>(null);
  const [generatingSigLink, setGeneratingSigLink] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(
        "braun-trade-draft-v1",
        JSON.stringify({ dealerCompany, sidemark, projectAddress, resalePermit, customLeadTime, rows, extraFees }),
      );
    } catch {
      // ignore storage quota
    }
  }, [dealerCompany, sidemark, projectAddress, resalePermit, customLeadTime, rows, extraFees]);

  const effectiveLeadTime =
    customLeadTime.trim() ||
    (shippingMode === "ocean" ? t("6–8 Weeks (Ocean)", "6–8 周（海运）") : t("2–3 Weeks (Air)", "2–3 周（空运）"));

  useEffect(() => {
    fetch("/api/v4/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user?.email) {
          setSignedInEmail(data.user.email);
          if (data.user.displayName) setDealerContact(data.user.displayName);
          // Load live V4 D1 orders for the Submitted Orders tab
          void fetch("/api/v4/orders?pageSize=50", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (Array.isArray(d?.orders) && d.orders.length > 0) setRemoteOrders(d.orders);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});

    fetch("/api/orders", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.orders) && data.orders.length > 0) {
          setRemoteOrders((prev) => (prev.length > 0 ? prev : data.orders));
        }
      })
      .catch(() => {});

    fetch("/api/z-series/catalog", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (typeof data?.discountPercent === "number") {
          setDiscountPercent(data.discountPercent);
        }
      })
      .catch(() => {});
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  };

  const deleteRow = (id: string) => {
    setRows((prev) => prev.filter((x) => x.id !== id));
    setSelectedRowIds((prev) => prev.filter((x) => x !== id));
    notify(t("Row deleted", "已删除该窗位行"));
  };

  const deleteSelectedRows = () => {
    if (selectedRowIds.length === 0) return;
    const count = selectedRowIds.length;
    setRows((prev) => prev.filter((x) => !selectedRowIds.includes(x.id)));
    setSelectedRowIds([]);
    notify(t(`Deleted ${count} selected rows`, `已批量删除所选 ${count} 行`));
  };

  const toggleSelectRow = (id: string) => {
    setSelectedRowIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allSelected = rows.length > 0 && rows.every((r) => selectedRowIds.includes(r.id));
  const toggleSelectAll = () => {
    setSelectedRowIds(allSelected ? [] : rows.map((r) => r.id));
  };

  const updateRow = (id: string, patch: Partial<GridWindowRow>) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        if (patch.categoryKey && patch.categoryKey !== row.categoryKey) {
          const nextCat = findCategory(patch.categoryKey);
          return {
            ...row,
            ...patch,
            swatchCode: nextCat.swatches[0].code,
            styleId: nextCat.styles[0].id,
            controlId: nextCat.controls[0].id,
            liningId: nextCat.linings[0].id,
            remoteId: "none",
            remoteChannel: "unassigned",
            hubId: "none",
            mount:
              patch.categoryKey === "drapery" ||
              patch.categoryKey === "cornice" ||
              patch.categoryKey === "drapery-rod" ||
              patch.categoryKey === "motorized-track"
                ? "Outside"
                : "Inside",
          };
        }
        return { ...row, ...patch };
      }),
    );
  };

  const calculatedRows = useMemo(() => {
    return rows.map((row) => {
      const cat = findCategory(row.categoryKey);
      const ctrl = cat.controls.find((c) => c.id === row.controlId) || cat.controls[0];
      const parsedManual = row.manualUnitPrice.trim() ? Number(row.manualUnitPrice) : null;
      const calc = calculateConfiguredWindow({
        categoryKey: row.categoryKey,
        swatchCode: row.swatchCode,
        priceGrade: row.priceGrade,
        manualUnitPrice: parsedManual && parsedManual > 0 ? parsedManual : null,
        styleId: row.styleId,
        controlId: row.controlId,
        liningId: row.liningId,
        remoteId: ctrl.isMotorized ? row.remoteId : "none",
        remoteChannel: ctrl.isMotorized ? row.remoteChannel : "unassigned",
        hubId: ctrl.isMotorized ? row.hubId : "none",
        width: row.width,
        height: row.height,
        depth: row.depth,
        mount: row.mount,
        quantity: row.quantity,
        shippingMode,
        discountPercent,
      });
      const clientLinePrice = Math.round(calc.lineWholesale * (1 + clientMarkupPercent / 100) * 100) / 100;
      return { row, cat, ctrl, calc, clientLinePrice };
    });
  }, [rows, shippingMode, discountPercent, clientMarkupPercent]);

  const addStandaloneRodRow = (mode: "single" | "double" | "motorized") => {
    const isMotor = mode === "motorized";
    const categoryKey: ProductCategoryKey = isMotor ? "motorized-track" : "drapery-rod";
    const cat = findCategory(categoryKey);
    const styleId =
      mode === "double"
        ? "double-rod"
        : mode === "motorized"
          ? "single-pinch"
          : "single-rod";
    const newRow: GridWindowRow = {
      ...makeBlankRow(rows.length + 1),
      room:
        mode === "double"
          ? t("Double Rod (Standalone)", "单独双轨窗帘杆")
          : mode === "motorized"
            ? t("Motorized Track (Standalone)", "单独电动窗帘轨")
            : t("Single Rod (Standalone)", "单独单轨窗帘杆"),
      categoryKey,
      swatchCode: cat.swatches[0].code,
      styleId,
      controlId: cat.controls[0].id,
      liningId: cat.linings[0].id,
      remoteId: isMotor ? "remote-1ch" : "none",
      remoteChannel: "unassigned",
      hubId: "none",
      width: 96,
      height: 1,
      mount: "Outside",
      panels: "Pair (Split)",
    };
    setRows((prev) => [...prev, newRow]);
    notify(t("Added standalone curtain rod row", "已新增单独窗帘杆行"));
  };

  const addExtraFee = (label: string, amount: number) => {
    const cleanLabel = label.trim();
    if (!cleanLabel || !Number.isFinite(amount) || amount === 0) return;
    setExtraFees((prev) => [
      ...prev,
      { id: `FEE-${Date.now()}-${prev.length + 1}`, label: cleanLabel, amount: Math.round(amount * 100) / 100 },
    ]);
  };

  const removeExtraFee = (id: string) => {
    setExtraFees((prev) => prev.filter((f) => f.id !== id));
  };

  const rodAccessoriesBom = useMemo(
    () =>
      generateRodAccessories(
        rows.map((r) => {
          const isHardware = r.categoryKey === "drapery-rod" || r.categoryKey === "motorized-track";
          const isDraperyWithRod =
            r.categoryKey === "drapery" &&
            ["manual-track", "black-rod", "gold-rod", "motor-aok-bat", "motor-aok-ac", "motor-novo-matter"].includes(
              r.controlId,
            );
          const isDouble =
            r.styleId.includes("double") ||
            r.styleId.includes("dual") ||
            r.styleId.includes("drape-sheer");
          const isMotor =
            r.categoryKey === "motorized-track" ||
            r.controlId.startsWith("motor-");
          return {
            room_label: r.room,
            category: isHardware ? "Track" : r.categoryKey === "drapery" ? "Drapery" : undefined,
            fabric_code: isHardware ? `ROD-${isMotor ? "MOTOR" : isDouble ? "DOUBLE" : "SINGLE"}` : r.swatchCode,
            width_in: r.width,
            qty: r.quantity,
            control_type: isMotor ? "Motorized" : r.panels === "Pair (Split)" ? "Manual Pair Draw" : "Manual Single Draw",
            include_rod: isHardware || isDraperyWithRod,
            is_double: isDouble,
            is_pair_draw: r.panels === "Pair (Split)",
            header_style: r.styleId.includes("ripple") ? "crossover_snake" : "standard",
          };
        }),
      ),
    [rows],
  );

  const totals = useMemo(() => {
    const windowCount = rows.reduce((s, r) => s + Math.max(1, r.quantity), 0);
    const listRetail = calculatedRows.reduce((s, x) => s + x.calc.lineRetail, 0);
    const wholesaleSubtotal = calculatedRows.reduce((s, x) => s + x.calc.lineWholesale, 0);
    const extraFeesTotal = Math.round(extraFees.reduce((s, f) => s + (Number(f.amount) || 0), 0) * 100) / 100;
    const wholesaleTaxable = Math.max(0, Math.round((wholesaleSubtotal + extraFeesTotal) * 100) / 100);
    const wholesaleTax = taxExempt ? 0 : Math.round(wholesaleTaxable * (salesTaxRate / 100) * 100) / 100;
    const ccSurcharge =
      paymentMethod === "credit_card"
        ? Math.round((wholesaleTaxable + wholesaleTax) * 0.035 * 100) / 100
        : 0;
    const computedWholesaleGrand = Math.round((wholesaleTaxable + wholesaleTax + ccSurcharge) * 100) / 100;
    const parsedOverride = manualGrandOverride.trim() !== "" ? Number(manualGrandOverride) : NaN;
    const isGrandOverridden = Number.isFinite(parsedOverride) && parsedOverride >= 0;
    const wholesaleGrand = isGrandOverridden ? Math.round(parsedOverride * 100) / 100 : computedWholesaleGrand;

    const clientProductSubtotal = calculatedRows.reduce((s, x) => s + x.clientLinePrice, 0);
    const clientTax = Math.round((clientProductSubtotal + extraFeesTotal) * (salesTaxRate / 100) * 100) / 100;
    const clientGrand = Math.round((clientProductSubtotal + extraFeesTotal + measureInstallFee + clientTax + ccSurcharge) * 100) / 100;
    const dealerGrossProfit = Math.round((clientProductSubtotal - wholesaleSubtotal) * 100) / 100;
    const errorCount = calculatedRows.filter((x) => x.calc.hasErrors).length;

    return {
      windowCount,
      listRetail,
      wholesaleSubtotal,
      extraFeesTotal,
      wholesaleTax,
      ccSurcharge,
      computedWholesaleGrand,
      isGrandOverridden,
      wholesaleGrand,
      clientProductSubtotal,
      clientTax,
      clientGrand,
      dealerGrossProfit,
      errorCount,
    };
  }, [calculatedRows, rows, extraFees, taxExempt, salesTaxRate, paymentMethod, manualGrandOverride, measureInstallFee]);

  const saveLocalDraftAndSubmit = async () => {
    if (totals.errorCount > 0) {
      notify(t("Please fix red dimension errors before submitting", "提交前请先修正红色超限尺寸"));
      return;
    }
    setSubmitting(true);
    try {
      const orderNum = `TRD-${new Date().toISOString().slice(2, 10).replaceAll("-", "")}-${Date.now().toString().slice(-4)}`;
      let syncedToCloud = false;
      let cloudOrderNumber = "";
      if (signedInEmail) {
        try {
          // 1. Find or create customer in V4 D1 (match by company name OR generated email so repeat orders never 409)
          const cleanCompany = dealerCompany.trim() || "Trade Dealer";
          const dealerEmail = `${cleanCompany.toLowerCase().replace(/[^a-z0-9]/g, "") || "dealer"}@trade.braunblinds.local`;
          let customerId: number | null = null;
          const existingCustRes = await fetch(`/api/v4/customers?q=${encodeURIComponent(dealerEmail)}&pageSize=10`, { cache: "no-store" });
          if (existingCustRes.ok) {
            const cList = await existingCustRes.json();
            const match = Array.isArray(cList?.customers)
              ? cList.customers.find(
                  (c: { email?: string; companyName?: string; displayName?: string }) =>
                    (c.email || "").toLowerCase() === dealerEmail.toLowerCase() ||
                    (c.companyName || c.displayName || "").toLowerCase() === cleanCompany.toLowerCase(),
                )
              : null;
            if (match?.id) customerId = match.id;
          }
          if (!customerId) {
            const createCustRes = await fetch("/api/v4/customers", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                displayName: cleanCompany,
                companyName: cleanCompany,
                contactName: dealerContact || cleanCompany,
                email: `${cleanCompany.toLowerCase().replace(/[^a-z0-9]/g, "") || "dealer"}.${Date.now().toString().slice(-4)}@trade.braunblinds.local`,
                customerType: "wholesale",
                confirmCreate: true,
              }),
            });
            if (createCustRes.ok) {
              const createdCust = await createCustRes.json();
              customerId = createdCust.customer?.id ?? null;
            }
          }
          // 2. Create real V4 D1 Order + push every window line item
          if (customerId) {
            const createOrderRes = await fetch("/api/v4/orders", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                customerId,
                projectName: sidemark || cleanCompany,
                projectAddress: projectAddress || "",
                externalPrefix: "WH",
              }),
            });
            if (createOrderRes.ok) {
              const createdOrder = await createOrderRes.json();
              cloudOrderNumber = createdOrder.order?.orderNumber || "";
              if (cloudOrderNumber) {
                for (let idx = 0; idx < calculatedRows.length; idx += 1) {
                  const cr = calculatedRows[idx];
                  const r = cr.row;
                  const unitWholesale = Math.round((cr.calc.lineWholesale / Math.max(1, r.quantity)) * 100) / 100;
                  const remoteOpt = findRemoteOption(r.remoteId);
                  const chOpt = findRemoteChannelOption(r.remoteChannel);
                  const hubOpt = findSmartHubOption(r.hubId);
                  const smartParts = cr.ctrl.isMotorized
                    ? [
                        remoteOpt.id !== "none" ? `Remote: ${remoteOpt.labelEn}` : "",
                        chOpt.id !== "unassigned" ? `Channel: ${chOpt.id}` : "",
                        hubOpt.id !== "none" ? `Hub: ${hubOpt.labelEn}` : "",
                      ].filter(Boolean)
                    : [];
                  await fetch(`/api/v4/orders/${encodeURIComponent(cloudOrderNumber)}/items`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      sourceCalculator: "Braun",
                      productType: cr.cat.titleEn,
                      style: cr.cat.styles.find((s) => s.id === r.styleId)?.labelEn || r.styleId,
                      fabricCode: r.swatchCode,
                      width: r.width,
                      height: r.height,
                      quantity: r.quantity,
                      mountType: r.mount,
                      controlType: cr.ctrl.labelEn || r.controlId,
                      lining: cr.cat.linings.find((l) => l.id === r.liningId)?.labelEn || r.liningId,
                      unitPrice: unitWholesale,
                      notes: [
                        r.room,
                        r.priceGrade.trim() ? `Grade ${r.priceGrade.trim().toUpperCase()}` : "",
                        r.manualUnitPrice.trim() ? `Manual Unit $${r.manualUnitPrice.trim()}` : "",
                        r.panels,
                        r.returns !== "—" ? `Returns ${r.returns}` : "",
                        ...smartParts,
                        r.notes,
                      ]
                        .filter(Boolean)
                        .join(" · "),
                      sortOrder: idx + 1,
                    }),
                  });
                }
                syncedToCloud = true;
                // If customer/dealer signed on the pad (drawn OR typed), persist e-signature immediately to D1
                let signedInPerson = false;
                let sigCode = "";
                const effectiveTradePts =
                  tradeSigMode === "type" ? buildTypedSignaturePoints(tradeSignerName) : tradeSigPoints;
                if (effectiveTradePts.length >= 2 && tradeSignerName.trim() && tradeSigConsent) {
                  const sigRes = await fetch(`/api/v4/orders/${encodeURIComponent(cloudOrderNumber)}/signature`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      mode: "in_person",
                      signerName: tradeSignerName.trim(),
                      signerEmail: dealerEmail,
                      consent: true,
                      points: effectiveTradePts,
                      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                    }),
                  });
                  if (sigRes.ok) {
                    const sigJson = await sigRes.json();
                    signedInPerson = true;
                    sigCode = sigJson.verificationCode || "";
                  }
                }
                setLastSubmittedCloud({
                  orderNumber: cloudOrderNumber,
                  signed: signedInPerson,
                  verificationCode: sigCode || undefined,
                });
              }
            }
          }
        } catch {
          syncedToCloud = false;
        }
      }

      const poRecord = {
        id: cloudOrderNumber ? `WH-${cloudOrderNumber}` : orderNum,
        dealerCompany,
        dealerContact,
        sidemark: sidemark || "Untitled Project",
        projectAddress,
        resalePermit,
        taxExempt,
        shippingMode,
        deliveryMode,
        discountPercent,
        wholesaleTotal: totals.wholesaleGrand,
        clientProposalTotal: totals.clientGrand,
        windowCount: totals.windowCount,
        rows,
        syncedToCloud,
        createdAt: new Date().toISOString(),
      };
      try {
        const existing = JSON.parse(localStorage.getItem("braun-trade-orders-v1") || "[]");
        localStorage.setItem("braun-trade-orders-v1", JSON.stringify([poRecord, ...existing]));
      } catch {
        // ignore storage errors
      }
      notify(
        syncedToCloud
          ? t(`Order #${cloudOrderNumber} (${rows.length} windows) created in Braun D1 ERP!`, `正式批发单 #${cloudOrderNumber}（共 ${rows.length} 个窗位）已实时写入 ERP 云端数据库！`)
          : t(`Order ${orderNum} saved locally! Sign in to sync directly to D1 ERP.`, `批发单 ${orderNum} 已保存！登录员工账号后可自动写入 ERP 正式订单。`),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const generateTradeRemoteSigLink = async (orderNumber: string) => {
    setGeneratingSigLink(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/signature`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "link" }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || t("Failed to generate link", "生成签字链接失败"));
      const fullUrl = new URL(d.signaturePath, window.location.origin).toString();
      setLastSubmittedCloud((prev) => (prev ? { ...prev, signatureUrl: fullUrl } : prev));
      await navigator.clipboard?.writeText(fullUrl).catch(() => {});
      notify(t("Customer e-signature link copied!", "批发单客户签字链接已生成并复制！"));
    } catch (err) {
      notify(err instanceof Error ? err.message : t("Error", "失败"));
    } finally {
      setGeneratingSigLink(false);
    }
  };

  const export2026OrderSheetCsv = () => {
    const headers = [
      "Dealer Name",
      "Sidemark",
      "Project Address",
      "Shipping",
      "Lead Time",
      "Delivery",
      "#",
      "Room",
      "Category",
      "Fabric Pattern Code",
      "Price Grade (A-N)",
      "Manual Unit Price (USD)",
      "Style / Header",
      "Lining",
      "Control / Motor",
      "Remote",
      "Remote Channel",
      "Smart Hub",
      "In/Out Mount",
      "Width (in)",
      "Height (in)",
      "Depth (in)",
      "Panels / Draw",
      "Returns",
      "Trim / Tieband",
      "Side By Side",
      "Qty",
      "Wholesale (USD)",
      "Client Price (USD)",
      "Special Instructions",
    ];
    const esc = (v: string | number | boolean) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const body = calculatedRows.map(({ row, cat, ctrl, calc, clientLinePrice }, i) => {
      const st = cat.styles.find((s) => s.id === row.styleId);
      const ln = cat.linings.find((l) => l.id === row.liningId);
      const rem = ctrl.isMotorized ? findRemoteOption(row.remoteId) : null;
      const ch = ctrl.isMotorized ? findRemoteChannelOption(row.remoteChannel) : null;
      const hub = ctrl.isMotorized ? findSmartHubOption(row.hubId) : null;
      return [
        dealerCompany,
        sidemark || "TBD",
        projectAddress,
        shippingMode.toUpperCase(),
        effectiveLeadTime,
        deliveryMode.toUpperCase(),
        i + 1,
        row.room,
        cat.titleEn,
        row.swatchCode,
        row.priceGrade.trim().toUpperCase() || "—",
        row.manualUnitPrice.trim() || "Auto",
        st?.labelEn || row.styleId,
        ln?.labelEn || row.liningId,
        ctrl.labelEn || row.controlId,
        rem && rem.id !== "none" ? rem.labelEn : "—",
        ch && ch.id !== "unassigned" ? ch.id : "—",
        hub && hub.id !== "none" ? hub.labelEn : "—",
        row.mount,
        row.width,
        row.height,
        row.depth,
        row.panels,
        row.returns,
        row.trim,
        row.sideBySide ? "Yes" : "No",
        row.quantity,
        calc.lineWholesale.toFixed(2),
        clientLinePrice.toFixed(2),
        row.notes,
      ]
        .map(esc)
        .join(",");
    });
    const csv = "\ufeff" + [headers.map(esc).join(","), ...body].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    a.download = `Braun-2026-Order-${(sidemark || "Draft").replace(/[^a-zA-Z0-9_-]/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    notify(t("Exported 2026 Order Sheet (Excel-compatible CSV)!", "已导出 2026 标准订单表（Excel 直接打开）！"));
  };

  const copyFactoryOrPoSummary = async (mode: "wholesale" | "factory") => {
    const orderNum = sidemark || `PO-${new Date().toISOString().slice(0, 10)}`;
    if (mode === "factory") {
      const txt = buildChinaFactoryPoText({
        orderNumber: orderNum,
        sidemark: sidemark || "TBD",
        customerName: dealerCompany,
        shippingMode,
        leadTime: effectiveLeadTime,
        lines: rows.map((r) => {
          const cat = findCategory(r.categoryKey);
          const style = cat.styles.find((s) => s.id === r.styleId);
          const lining = cat.linings.find((l) => l.id === r.liningId);
          const ctrl = cat.controls.find((c) => c.id === r.controlId);
          const rem = ctrl?.isMotorized ? findRemoteOption(r.remoteId) : null;
          const ch = ctrl?.isMotorized ? findRemoteChannelOption(r.remoteChannel) : null;
          const hub = ctrl?.isMotorized ? findSmartHubOption(r.hubId) : null;
          return {
            room: r.room,
            category: `${cat.titleZh} / ${cat.titleEn}`,
            fabricCode: r.swatchCode,
            priceGrade: r.priceGrade.trim().toUpperCase() || undefined,
            style: `${style?.labelZh || r.styleId}`,
            lining: `${lining?.labelZh || r.liningId}`,
            width: r.width,
            height: r.height,
            mount: r.mount,
            control: `${ctrl?.labelZh || r.controlId}`,
            remote: rem && rem.id !== "none" ? `${rem.labelZh}` : undefined,
            remoteChannel: ch && ch.id !== "unassigned" ? ch.id : undefined,
            hub: hub && hub.id !== "none" ? `${hub.labelZh}` : undefined,
            qty: r.quantity,
            notes: r.notes,
          };
        }),
      });
      await navigator.clipboard.writeText(txt);
      notify(t("Bilingual China Factory PO copied!", "中英文广州工厂生产单已复制！"));
      return;
    }

    const lines = [
      `BRAUN INTERNATIONAL LLC — WHOLESALE ORDER`,
      `Dealer: ${dealerCompany} ${dealerContact ? `(${dealerContact})` : ""}`,
      `Sidemark: ${sidemark || "—"} | Delivery: ${deliveryMode.toUpperCase()} | Shipping: ${shippingMode.toUpperCase()} | Lead Time: ${effectiveLeadTime}`,
      `Resale Permit: ${taxExempt ? resalePermit || "On File (Tax Exempt)" : "Taxable"}`,
      `------------------------------------------------------------`,
      ...calculatedRows.map(({ row, cat, ctrl, calc }, idx) => {
        const ln = cat.linings.find((l) => l.id === row.liningId);
        const smart = ctrl.isMotorized
          ? [
              row.remoteId !== "none" ? findRemoteOption(row.remoteId).labelEn : "",
              row.remoteChannel !== "unassigned" ? row.remoteChannel : "",
              row.hubId !== "none" ? findSmartHubOption(row.hubId).labelEn : "",
            ]
              .filter(Boolean)
              .join(", ")
          : "";
        return `${idx + 1}. ${row.room} | ${cat.titleEn} | ${row.swatchCode}${row.priceGrade.trim() ? ` [Grade ${row.priceGrade.trim().toUpperCase()}]` : ""} | ${ln?.labelEn || ""} | ${ctrl.labelEn}${smart ? ` [${smart}]` : ""} | ${row.width}"W x ${row.height}"H (${row.mount}) | Qty ${row.quantity} | Wholesale: $${calc.lineWholesale.toFixed(2)}`;
      }),
      `------------------------------------------------------------`,
      `Total Windows: ${totals.windowCount} | Wholesale Total (${discountPercent}% off): $${totals.wholesaleGrand.toFixed(2)} USD`,
    ].join("\n");
    await navigator.clipboard.writeText(lines);
    notify(t("Wholesale PO copied to clipboard!", "批发订单明细已复制！"));
  };

  return (
    <div className="min-h-screen bg-[#f5f6f3] text-[#172420]">
      {/* Top Bar (Hidden when Printing Proposal) */}
      <header className="sticky top-0 z-30 border-b border-[#dde3df] bg-[#102f28] text-white print:hidden">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/" className="font-serif text-lg font-bold tracking-wider text-white">
              BRAUN TRADE
            </Link>
            <span className="hidden rounded-full bg-[#d6aa58]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#ecd091] sm:inline-block">
              {t("B2B DEALER PORTAL", "批发经销商专属门户")}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Link href="/" className="rounded-lg px-3 py-1.5 text-[#c8dbd2] hover:bg-white/10">
              {t("Storefront", "官网首页")}
            </Link>
            <a href="/erp" className="rounded-lg px-3 py-1.5 text-[#c8dbd2] hover:bg-white/10">
              {t("Staff ERP", "员工 ERP")}
            </a>
            <button
              type="button"
              onClick={() => setLang(isZh ? "en" : "zh-CN")}
              className="rounded-lg border border-white/25 px-3 py-1.5 font-semibold"
            >
              {isZh ? "EN" : "中文"}
            </button>
            {signedInEmail ? (
              <span className="hidden rounded-lg bg-white/10 px-3 py-1.5 text-[11px] sm:inline-block">
                {signedInEmail}
              </span>
            ) : (
              <a href="/login" className="rounded-lg bg-[#d6aa58] px-3 py-1.5 font-bold text-[#102f28]">
                {t("Dealer Sign In", "经销商登录")}
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Sub-nav Tabs */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dce4df] bg-white px-4 py-2.5 text-xs print:hidden">
          <span className="font-semibold text-[#143e34]">
            {t("2026 Dealer Templates & Calculators:", "2026 经销商常用模版与专业工具：")}
          </span>
          <div className="flex flex-wrap gap-2">
            <a
              href={TECHNICAL_RESOURCES.draperyTemplateXlsx}
              download
              className="rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-3 py-1 font-semibold text-[#143e34] hover:bg-[#eaf3ee]"
            >
              ⬇ {t("Drapery Form 2026 (.xlsx)", "布艺窗帘下单表 2026")}
            </a>
            <a
              href={TECHNICAL_RESOURCES.romanTemplateXlsx}
              download
              className="rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-3 py-1 font-semibold text-[#143e34] hover:bg-[#eaf3ee]"
            >
              ⬇ {t("Roman Shade Form 2026 (.xlsx)", "罗马帘下单表 2026")}
            </a>
            <a
              href={TECHNICAL_RESOURCES.orderConverterApp}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-3 py-1 font-semibold text-[#8c6419] hover:bg-[#f6ead0]"
            >
              ⚡ {t("Excel Order Converter ↗", "智能订单表转换器 ↗")}
            </a>
            <a
              href={TECHNICAL_RESOURCES.corniceApp}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-3 py-1 font-semibold text-[#143e34] hover:bg-[#eaf3ee]"
            >
              📐 {t("Cornice Quote Studio ↗", "窗帘盒出图报价 ↗")}
            </a>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
          <div>
            <h1 className="font-serif text-3xl text-[#143e34]">
              {t("Rapid Multi-Window Ordering & Client Proposal Studio", "批发极速网格下单 & 终端客户报价单生成器")}
            </h1>
            <p className="mt-1 text-xs text-[#5d6c65]">
              {t(
                "Inspired by GraberDirect & Alta — enter an entire house in one grid, validate specs automatically, then switch to Client Proposal View to export a white-label PDF.",
                "对标美国 GraberDirect / Alta 经销商门户：一表连续录入整屋窗位，自动校验尺寸与配件，一键切换「客户报价视图」隐藏拿货底价并打印 PDF。",
              )}
            </p>
          </div>
          <div className="flex rounded-xl border border-[#d6ddd9] bg-white p-1 text-xs font-semibold">
            {(
              [
                ["grid", t("1. Rapid Order Grid", "1. 极速网格批单")],
                ["proposal", t("2. Client Proposal PDF", "2. 生成对外报价单")],
                ["orders", t(`3. Order Tracking (${remoteOrders.length})`, `3. 历史订单追踪 (${remoteOrders.length})`)],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-lg px-3.5 py-2 transition ${
                  tab === key ? "bg-[#143e34] text-white" : "text-[#475851] hover:bg-[#f2f6f4]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: RAPID MULTI-WINDOW GRID */}
        {tab === "grid" && (
          <div className="space-y-6">
            {/* Project & Dealer Meta */}
            <div className="grid gap-4 rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs md:grid-cols-4">
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("Dealer / Company Name", "经销商 / 公司名称")}
                <input
                  value={dealerCompany}
                  onChange={(e) => setDealerCompany(e.target.value)}
                  placeholder={t("Enter dealer or client name", "请输入经销商 / 客户名称")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("Sidemark / Project Tag *", "项目唛头 / Sidemark *")}
                <input
                  value={sidemark}
                  onChange={(e) => setSidemark(e.target.value)}
                  placeholder="e.g. LILY CLAREMONT / 680 W Byron Ct"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("Wholesale Tier Discount (%)", "批发折扣比例 (%)")}
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(Math.min(60, Math.max(0, Number(e.target.value) || 0)))}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("Shipping Method", "物流方式")}
                <select
                  value={shippingMode}
                  onChange={(e) => setShippingMode(e.target.value as "air" | "ocean")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-3 py-2 text-xs font-normal"
                >
                  <option value="air">{t("DHL Air Express (2–3 Weeks)", "DHL 空运直发（默认 2–3 周）")}</option>
                  <option value="ocean">{t("Ocean Freight (6–8 Weeks, -$50/unit)", "海运拼箱（默认 6–8 周，每套省 $50）")}</option>
                </select>
              </label>

              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("Custom Lead Time (Editable)", "预计工期（可手动调整）")}
                <input
                  list="trade-lead-time-presets"
                  value={customLeadTime}
                  onChange={(e) => setCustomLeadTime(e.target.value)}
                  placeholder={effectiveLeadTime}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-[#fffdf7] px-3 py-2 text-xs font-normal"
                />
                <datalist id="trade-lead-time-presets">
                  {LEAD_TIME_PRESETS.map((lt) => (
                    <option key={lt} value={lt} />
                  ))}
                </datalist>
              </label>

              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("Project Address", "项目地址")}
                <input
                  value={projectAddress}
                  onChange={(e) => setProjectAddress(e.target.value)}
                  placeholder="Street, City, CA ZIP"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("Delivery / Fulfillment", "交付方式")}
                <select
                  value={deliveryMode}
                  onChange={(e) => setDeliveryMode(e.target.value as "pickup" | "install" | "ship")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-3 py-2 text-xs font-normal"
                >
                  <option value="pickup">{t("Ontario Warehouse Pickup", "安大略仓库自提")}</option>
                  <option value="install">{t("Braun White-Glove Install", "博朗代上门测量与安装")}</option>
                  <option value="ship">{t("Direct Freight Shipping", "直接发物流送货")}</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("CA Seller's Permit # (Resale)", "加州免税证号 (Seller's Permit)")}
                <input
                  value={resalePermit}
                  onChange={(e) => setResalePermit(e.target.value)}
                  placeholder="SR-XX-XXXXXX"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <div className="flex items-end pb-1">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-3 py-2 text-xs font-semibold text-[#143e34]">
                  <input type="checkbox" checked={taxExempt} onChange={(e) => setTaxExempt(e.target.checked)} />
                  <span>{t("Resale Tax-Exempt (0% Sales Tax)", "持免税证免销售税 (0%)")}</span>
                </label>
              </div>
            </div>

            {/* Excel-Style Grid */}
            <div className="overflow-hidden rounded-2xl border border-[#dfe6e1] bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf1ee] bg-[#f8faf8] px-5 py-3.5">
                <div className="text-xs font-bold text-[#143e34]">
                  {t(`Window Schedule (${rows.length} lines · ${totals.windowCount} total units)`, `窗位批量清单（${rows.length} 行 · 共 ${totals.windowCount} 套）`)}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPasteOpen((v) => !v)}
                    className="rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-3.5 py-1.5 text-xs font-bold text-[#8c6419] hover:bg-[#f6ead0]"
                  >
                    ⚡ {t("Smart Paste SMS / WeChat", "粘贴短信/微信一键生成窗位")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRows((prev) => [...prev, makeBlankRow(prev.length + 1)])}
                    className="rounded-lg bg-[#143e34] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1f594b]"
                  >
                    + {t("Add Window Row", "新增一行窗位")}
                  </button>
                  <button
                    type="button"
                    onClick={() => addStandaloneRodRow("single")}
                    className="rounded-lg border border-[#143e34] bg-[#eef5f1] px-3 py-1.5 text-xs font-bold text-[#143e34] hover:bg-[#dcebe3]"
                  >
                    + {t("Single Rod", "单独单轨杆")}
                  </button>
                  <button
                    type="button"
                    onClick={() => addStandaloneRodRow("double")}
                    className="rounded-lg border border-[#143e34] bg-[#eef5f1] px-3 py-1.5 text-xs font-bold text-[#143e34] hover:bg-[#dcebe3]"
                  >
                    + {t("Double Rod", "单独双轨杆")}
                  </button>
                  <button
                    type="button"
                    onClick={() => addStandaloneRodRow("motorized")}
                    className="rounded-lg border border-[#143e34] bg-[#eef5f1] px-3 py-1.5 text-xs font-bold text-[#143e34] hover:bg-[#dcebe3]"
                  >
                    + {t("Motorized Track", "单独电动轨")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const last = rows[rows.length - 1];
                      if (!last) return;
                      setRows((prev) => [
                        ...prev,
                        { ...last, id: `ROW-${Date.now()}-${prev.length + 1}`, room: `${last.room} (Copy)` },
                      ]);
                    }}
                    className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 text-xs font-semibold text-[#31453e] hover:bg-[#f2f6f4]"
                  >
                    {t("Duplicate Last Row", "复制上一行")}
                  </button>
                  {selectedRowIds.length > 0 && (
                    <button
                      type="button"
                      onClick={deleteSelectedRows}
                      className="rounded-lg border border-[#e3b5aa] bg-[#fbece8] px-3 py-1.5 text-xs font-bold text-[#a13c26] hover:bg-[#f7dbd4]"
                    >
                      🗑 {t(`Delete Selected (${selectedRowIds.length})`, `删除所选 (${selectedRowIds.length})`)}
                    </button>
                  )}
                  {rows.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRows([]);
                        setSelectedRowIds([]);
                        notify(t("Cleared all window rows", "已清空全部窗位行"));
                      }}
                      className="rounded-lg border border-[#e3b5aa] bg-white px-3 py-1.5 text-xs font-semibold text-[#a13c26] hover:bg-[#fbece8]"
                    >
                      {t("Clear All Rows", "清空全部行")}
                    </button>
                  )}
                </div>
              </div>

              {pasteOpen && (
                <div className="border-b border-[#e4eae6] bg-[#fffdf7] px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#143e34]">
                      ⚡ {t("Paste client SMS, WeChat, or email specs — auto-detects W×H, fractions (32 1/2), ft/m, IM/OM, blackout & motorization", "直接粘贴客户短信/微信/邮件原文 — 自动识别宽高、分数英寸(32 1/2)、英尺/米、内外装、遮光与电动")}
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setPasteText(
                            "Living Room 250 x 104 no liner, Master 150 x 104 blackout motorized, Bay window 32 1/2 x 73 1/2 IM roller shade JL2606",
                          )
                        }
                        className="text-[11px] font-semibold text-[#9b7630] underline"
                      >
                        {t("English SMS Sample", "英文短信示例")}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPasteText(
                            "客厅 落地窗帘 双层布纱 电动 144x108 2个，主卧 斑马帘 FWB06 内装 72x84 1个，书房 蜂巢帘 遮光 内装 48 1/2 x 64 2个",
                          )
                        }
                        className="text-[11px] font-semibold text-[#1f5b49] underline"
                      >
                        {t("Chinese WeChat Sample", "中文微信示例")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRows([makeBlankRow(1), makeBlankRow(2)]);
                          try {
                            localStorage.removeItem("braun-trade-draft-v1");
                          } catch {
                            // ignore
                          }
                          notify(t("Grid reset to default 2 rows", "表格已恢复默认 2 行"));
                        }}
                        className="text-[11px] font-semibold text-[#8c4333] underline"
                      >
                        {t("Reset Draft Grid", "重置草稿")}
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={t(
                      'Example: "Liv 250 x 104 no liner, Master 150 x 104 blackout" or "窗帘 遮光 84x98 1个 122x98 2 layer"',
                      '示例："Liv 250 x 104 no liner, Master 150 x 104 blackout" 或 "窗帘 遮光的 84x98 1个 122x98 2 layer"',
                    )}
                    className="mt-2 w-full rounded-lg border border-[#d6ddd9] bg-white p-3 text-xs outline-none focus:border-[#143e34]"
                  />
                  <div className="mt-2.5 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPasteOpen(false)}
                      className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 text-xs font-semibold text-[#586761]"
                    >
                      {t("Close", "关闭")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = parseSmartWindowText(pasteText);
                        if (parsed.length === 0) {
                          notify(t("No dimensions like 84x98 or 32 1/2 x 73 1/2 detected", "未识别到类似 84x98 或 32 1/2 x 73 1/2 的尺寸"));
                          return;
                        }
                        setRows(
                          parsed.map((p, i) => ({
                            id: `PARSE-${Date.now()}-${i}`,
                            ...p,
                          })),
                        );
                        setPasteOpen(false);
                        notify(t(`Parsed ${parsed.length} window rows automatically!`, `已自动解析并生成 ${parsed.length} 行窗位报价！`));
                      }}
                      className="rounded-lg bg-[#143e34] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#1e5749]"
                    >
                      {t("Parse & Fill Grid →", "一键解析填充表格 →")}
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full min-w-[1060px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e4eae6] bg-[#fcfdfb] text-[10px] uppercase tracking-wider text-[#6d7b75]">
                      <th className="px-3 py-3">
                        <label className="flex cursor-pointer items-center gap-1.5">
                          <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} />
                          <span>#</span>
                        </label>
                      </th>
                      <th className="px-3 py-3">{t("Room", "房间")}</th>
                      <th className="px-3 py-3">{t("Product", "品类")}</th>
                      <th className="px-3 py-3">{t("Fabric / Grade A–N / Price", "面料型号 / 级别(A–N) / 手动价")}</th>
                      <th className="px-3 py-3">{t("Style, Lining & Motor", "款式、衬里与电机/频道/Hub")}</th>
                      <th className="px-3 py-3">{t("W\" × H\" × D\"", "宽 × 高 × 深 (in)")}</th>
                      <th className="px-3 py-3">{t("Mount & Draw", "装法与开向")}</th>
                      <th className="px-3 py-3">{t("2026 Specs", "2026 工艺细节")}</th>
                      <th className="px-3 py-3">{t("Qty", "数量")}</th>
                      <th className="px-3 py-3">{t("Wholesale", "批发价")}</th>
                      <th className="px-3 py-3">{t("Check", "校验")}</th>
                      <th className="px-3 py-3">{t("Actions", "操作")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf1ee]">
                    {calculatedRows.length === 0 && (
                      <tr>
                        <td colSpan={12} className="px-6 py-8 text-center text-xs text-[#64736c]">
                          <div>{t("No window rows yet.", "当前列表为空。")}</div>
                          <button
                            type="button"
                            onClick={() => setRows([makeBlankRow(1)])}
                            className="mt-2 rounded-lg bg-[#143e34] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e5749]"
                          >
                            + {t("Add Window Row", "新增一行窗位")}
                          </button>
                        </td>
                      </tr>
                    )}
                    {calculatedRows.map(({ row, cat, ctrl, calc }, idx) => {
                      const corniceUrl =
                        row.categoryKey === "cornice"
                          ? `${TECHNICAL_RESOURCES.corniceApp}?${new URLSearchParams({
                              style: CORNICE_STYLE_PARAM_MAP[row.styleId] || "Linear",
                              w: String(row.width),
                              h: String(row.height),
                              d: String(row.depth || 3.5),
                              qty: String(row.quantity),
                              fabric: row.swatchCode,
                              room: row.room,
                            }).toString()}`
                          : null;
                      return (
                        <tr key={row.id} className={calc.hasErrors ? "bg-[#fff6f4]" : "hover:bg-[#f9fbfa]"}>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-col items-start gap-1.5">
                              <label className="flex cursor-pointer items-center gap-1.5 font-mono text-[#7c8a84]">
                                <input
                                  type="checkbox"
                                  checked={selectedRowIds.includes(row.id)}
                                  onChange={() => toggleSelectRow(row.id)}
                                />
                                <span>{idx + 1}</span>
                              </label>
                              <button
                                type="button"
                                onClick={() => deleteRow(row.id)}
                                className="rounded bg-[#fbece8] px-1.5 py-0.5 text-[10px] font-bold text-[#a13c26] hover:bg-[#f5d5cd]"
                              >
                                {t("Del", "删除")}
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              value={row.room}
                              onChange={(e) => updateRow(row.id, { room: e.target.value })}
                              placeholder={t("Room / Window", "房间 / 窗位")}
                              className="w-28 rounded border border-[#d6ddd9] px-2 py-1.5 text-xs"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-col gap-1">
                              <select
                                value={row.categoryKey}
                                onChange={(e) => updateRow(row.id, { categoryKey: e.target.value as ProductCategoryKey })}
                                className="w-36 rounded border border-[#d6ddd9] bg-white px-2 py-1.5 text-xs"
                              >
                                {STOREFRONT_CATEGORIES.map((c) => (
                                  <option key={c.key} value={c.key}>
                                    {isZh ? c.titleZh : c.titleEn}
                                  </option>
                                ))}
                              </select>
                              {corniceUrl && (
                                <a
                                  href={corniceUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-block rounded bg-[#fdf8ec] px-2 py-0.5 text-center text-[10px] font-bold text-[#8c6419] hover:bg-[#f4e6c1]"
                                >
                                  📐 {t("Open Drawing ↗", "打开窗帘盒图纸 ↗")}
                                </a>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-col gap-1">
                              <input
                                list={`trade-swatches-${row.categoryKey}`}
                                value={row.swatchCode}
                                onChange={(e) => updateRow(row.id, { swatchCode: e.target.value })}
                                placeholder={t("Type or pick fabric", "手填或选面料型号")}
                                className="w-40 rounded border border-[#d6ddd9] bg-white px-2 py-1 font-mono text-xs"
                              />
                              <div className="grid w-40 grid-cols-2 gap-1">
                                <input
                                  list="trade-grade-list"
                                  value={row.priceGrade}
                                  onChange={(e) => updateRow(row.id, { priceGrade: e.target.value.toUpperCase() })}
                                  placeholder={t("Grade A-N", "级别 A-N")}
                                  title={t("Price Grade (A-N or custom)", "定位级别（A–N 可选/手填）")}
                                  className="rounded border border-[#d6ddd9] bg-[#faf8f4] px-1.5 py-0.5 font-mono text-[10px]"
                                />
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={row.manualUnitPrice}
                                  onChange={(e) => updateRow(row.id, { manualUnitPrice: e.target.value })}
                                  placeholder={t("Price $", "手动价 $")}
                                  title={t("Manual unit price override (USD)", "手动填写单价覆盖（留空自动算价）")}
                                  className="rounded border border-[#d6ddd9] bg-[#fffdf7] px-1.5 py-0.5 font-mono text-[10px]"
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-col gap-1">
                              <select
                                value={row.styleId}
                                onChange={(e) => updateRow(row.id, { styleId: e.target.value })}
                                className="w-48 rounded border border-[#d6ddd9] bg-white px-2 py-1 text-[11px]"
                                title={t("Style", "款式")}
                              >
                                {cat.styles.map((st) => (
                                  <option key={st.id} value={st.id}>
                                    {isZh ? st.labelZh : st.labelEn}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={row.liningId}
                                onChange={(e) => updateRow(row.id, { liningId: e.target.value })}
                                className="w-48 rounded border border-[#d6ddd9] bg-[#faf8f4] px-2 py-1 text-[11px]"
                                title={t("Lining", "衬里")}
                              >
                                {cat.linings.map((ln) => (
                                  <option key={ln.id} value={ln.id}>
                                    {t("Lining", "衬里")}: {isZh ? ln.labelZh : ln.labelEn}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={row.controlId}
                                onChange={(e) => updateRow(row.id, { controlId: e.target.value })}
                                className="w-48 rounded border border-[#d6ddd9] bg-white px-2 py-1 text-[11px]"
                                title={t("Control / Motor", "操控与电机")}
                              >
                                {cat.controls.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {isZh ? c.labelZh : c.labelEn}
                                  </option>
                                ))}
                              </select>
                              {ctrl.isMotorized && (
                                <div className="mt-0.5 space-y-1 rounded border border-[#e5d4a6] bg-[#fdfaf2] p-1.5">
                                  <select
                                    value={row.remoteId}
                                    onChange={(e) => updateRow(row.id, { remoteId: e.target.value })}
                                    className="w-full rounded border border-[#d6ddd9] bg-white px-1.5 py-0.5 text-[10px]"
                                    title={t("Remote", "遥控器")}
                                  >
                                    {REMOTE_OPTIONS.map((rem) => (
                                      <option key={rem.id} value={rem.id}>
                                        📡 {isZh ? rem.labelZh : rem.labelEn}
                                      </option>
                                    ))}
                                  </select>
                                  <div className="grid grid-cols-2 gap-1">
                                    <select
                                      value={row.remoteChannel}
                                      onChange={(e) => updateRow(row.id, { remoteChannel: e.target.value })}
                                      className="rounded border border-[#d6ddd9] bg-white px-1.5 py-0.5 text-[10px]"
                                      title={t("Remote Channel", "遥控器频道")}
                                    >
                                      {REMOTE_CHANNEL_OPTIONS.map((ch) => (
                                        <option key={ch.id} value={ch.id}>
                                          {ch.id === "unassigned" ? t("Ch: Default", "频道: 默认") : ch.id}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={row.hubId}
                                      onChange={(e) => updateRow(row.id, { hubId: e.target.value })}
                                      className="rounded border border-[#d6ddd9] bg-white px-1.5 py-0.5 text-[10px]"
                                      title={t("Smart Hub", "智能网关 Hub")}
                                    >
                                      {SMART_HUB_OPTIONS.map((h) => (
                                        <option key={h.id} value={h.id}>
                                          {h.id === "none"
                                            ? t("No Hub", "无 Hub")
                                            : h.id === "shared"
                                              ? t("Shared Hub", "共用 Hub")
                                              : h.id === "aok-ac520"
                                                ? "AOK Hub (+$40)"
                                                : "Matter Hub (+$40)"}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.125"
                                value={row.width}
                                onChange={(e) => updateRow(row.id, { width: Number(e.target.value) || 0 })}
                                className="w-14 rounded border border-[#d6ddd9] px-1.5 py-1.5 text-xs"
                                title="Width"
                              />
                              <span className="text-[#8a9892]">×</span>
                              <input
                                type="number"
                                step="0.125"
                                value={row.height}
                                onChange={(e) => updateRow(row.id, { height: Number(e.target.value) || 0 })}
                                className="w-14 rounded border border-[#d6ddd9] px-1.5 py-1.5 text-xs"
                                title="Height"
                              />
                              <span className="text-[#8a9892]">×</span>
                              <input
                                type="number"
                                step="0.25"
                                value={row.depth}
                                onChange={(e) => updateRow(row.id, { depth: Number(e.target.value) || 0 })}
                                className="w-12 rounded border border-[#d6ddd9] px-1.5 py-1.5 text-xs"
                                title="Depth"
                              />
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-col gap-1">
                              <select
                                value={row.mount}
                                onChange={(e) => updateRow(row.id, { mount: e.target.value as "Inside" | "Outside" })}
                                className="rounded border border-[#d6ddd9] bg-white px-2 py-1 text-[11px]"
                              >
                                <option value="Inside">IM ({t("Inside", "内装")})</option>
                                <option value="Outside">OM ({t("Outside", "外装")})</option>
                              </select>
                              <select
                                value={row.panels}
                                onChange={(e) => updateRow(row.id, { panels: e.target.value as GridWindowRow["panels"] })}
                                className="rounded border border-[#d6ddd9] bg-white px-2 py-1 text-[11px]"
                              >
                                <option value="Pair (Split)">{t("Pair / Split", "双开 / 对开")}</option>
                                <option value="Single Left">{t("Single Left", "单开向左")}</option>
                                <option value="Single Right">{t("Single Right", "单开向右")}</option>
                              </select>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-col gap-1">
                              <input
                                value={row.returns}
                                onChange={(e) => updateRow(row.id, { returns: e.target.value })}
                                placeholder={t("Return / Trim", "回边 / 花边")}
                                className="w-28 rounded border border-[#d6ddd9] px-2 py-1 text-[11px]"
                              />
                              <label className="flex items-center gap-1 text-[10px] text-[#586761]">
                                <input
                                  type="checkbox"
                                  checked={row.sideBySide}
                                  onChange={(e) => updateRow(row.id, { sideBySide: e.target.checked })}
                                />
                                <span>{t("Side-by-Side", "并排齐平")}</span>
                              </label>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="number"
                              min={1}
                              max={99}
                              value={row.quantity}
                              onChange={(e) => updateRow(row.id, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                              className="w-14 rounded border border-[#d6ddd9] px-2 py-1.5 text-xs"
                            />
                          </td>
                          <td className="px-3 py-2.5 font-bold text-[#143e34]">
                            ${calc.lineWholesale.toFixed(2)}
                            <div className="text-[10px] font-normal text-[#7e8d87]">
                              {t("List", "牌价")} ${calc.lineRetail.toFixed(0)}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            {calc.hasErrors ? (
                              <span
                                title={calc.issues.map((i) => (isZh ? i.zh : i.en)).join(" | ")}
                                className="inline-block rounded-full bg-[#fae6e1] px-2 py-0.5 text-[10px] font-bold text-[#a93b21]"
                              >
                                ⛔ {t("Fix Size", "超限")}
                              </span>
                            ) : (
                              <span className="inline-block rounded-full bg-[#e4f3eb] px-2 py-0.5 text-[10px] font-bold text-[#196245]">
                                ✓ OK
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-col gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setRows((prev) => [
                                    ...prev.slice(0, idx + 1),
                                    { ...row, id: `ROW-${Date.now()}-${prev.length + 1}`, room: `${row.room} (Copy)` },
                                    ...prev.slice(idx + 1),
                                  ])
                                }
                                className="rounded bg-[#eef5f1] px-2 py-1 text-[10px] font-bold text-[#143e34] hover:bg-[#dcebe3]"
                              >
                                {t("Copy", "复制")}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteRow(row.id)}
                                className="rounded bg-[#fbece8] px-2 py-1 text-[10px] font-bold text-[#a13c26] hover:bg-[#f5d5cd]"
                              >
                                {t("Delete", "删除")}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <datalist id="trade-grade-list">
                  {FABRIC_PRICE_GRADES.map((g) => (
                    <option key={g.grade} value={g.grade}>
                      {isZh ? g.labelZh : g.labelEn}
                    </option>
                  ))}
                </datalist>
                {STOREFRONT_CATEGORIES.map((c) => (
                  <datalist key={c.key} id={`trade-swatches-${c.key}`}>
                    {c.swatches.map((s) => (
                      <option key={s.code} value={s.code}>
                        {isZh ? s.nameZh : s.nameEn}
                      </option>
                    ))}
                  </datalist>
                ))}
              </div>

              {/* Optional Customer / Dealer E-Signature Pad for Wholesale New Orders */}
              <div className="border-t border-[#e4eae6] bg-[#fafbfa] px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-[#143e34]">
                      ✍️ {t("Customer / Dealer E-Signature for New Wholesale Invoice", "批发新订单客户 / 经销商手写签字确认")}
                    </span>
                    <span className="ml-2 text-[11px] text-[#64736c]">
                      {tradeSigPoints.length >= 2 && tradeSignerName.trim()
                        ? t(`✓ Signature ready (${tradeSignerName})`, `✓ 已手写签名（${tradeSignerName}）`)
                        : t("Sign on-site before submitting, or send a remote link right after submitting", "提交前可现场手写签字，也可提交后一键生成远程签字链接发给客户")}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!tradeSignerName && dealerContact) setTradeSignerName(dealerContact);
                      setTradeSigOpen((v) => !v);
                    }}
                    className="rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-3 py-1.5 text-[11px] font-bold text-[#8c6115] hover:bg-[#f6ead0]"
                  >
                    {tradeSigOpen ? t("Hide Signature Pad", "收起签字板") : t("✍ Sign Now (Optional)", "✍ 现场手写签字")}
                  </button>
                </div>

                {tradeSigOpen && (
                  <div className="mt-3 space-y-2.5 rounded-xl border border-[#dce4df] bg-white p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex rounded-lg border border-[#d6ddd9] bg-[#f8faf8] p-0.5 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => setTradeSigMode("draw")}
                          className={`rounded-md px-2.5 py-1 ${tradeSigMode === "draw" ? "bg-[#143e34] text-white" : "text-[#4a5c55]"}`}
                        >
                          ✍ {t("Draw", "手写签名")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTradeSigMode("type")}
                          className={`rounded-md px-2.5 py-1 ${tradeSigMode === "type" ? "bg-[#143e34] text-white" : "text-[#4a5c55]"}`}
                        >
                          ⌨️ {t("Type to Sign", "打字生成签名")}
                        </button>
                      </div>
                      {tradeSigMode === "draw" && (
                        <button
                          type="button"
                          onClick={() => setTradeSigPoints([])}
                          className="rounded-lg border border-[#d6ddd9] px-3 py-1 text-[11px] font-semibold text-[#9b7630] hover:bg-[#faf8f4]"
                        >
                          {t("Clear Signature", "清除重写")}
                        </button>
                      )}
                    </div>
                    <input
                      value={tradeSignerName}
                      onChange={(e) => setTradeSignerName(e.target.value)}
                      placeholder={t("Authorized Signer Full Name *", "客户 / 经销商签字人姓名 *")}
                      className="w-full rounded-lg border border-[#cfd7d2] px-3 py-2 text-xs"
                    />
                    {tradeSigMode === "draw" ? (
                      <SignatureCanvasBox points={tradeSigPoints} setPoints={setTradeSigPoints} heightClass="h-36" />
                    ) : (
                      <div className="flex h-24 flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#a6bbb0] bg-[#fafcfb] px-4 text-center">
                        <div className="font-serif text-2xl italic text-[#143e34]">
                          {tradeSignerName.trim() || t("Type signer name above", "请在上方输入签字人姓名")}
                        </div>
                      </div>
                    )}
                    <label className="flex cursor-pointer items-start gap-2 text-[11px] text-[#354b42]">
                      <input
                        type="checkbox"
                        checked={tradeSigConsent}
                        onChange={(e) => setTradeSigConsent(e.target.checked)}
                        className="mt-0.5 accent-[#143e34]"
                      />
                      <span>
                        {t(
                          "I confirm all window dimensions, fabrics, motorization, and wholesale invoice pricing above and authorize production.",
                          "本人已核对以上批发新订单的全部尺寸、面料、电机五金及价格，确认下单生产并同意定制条款。",
                        )}
                      </span>
                    </label>
                  </div>
                )}

                {lastSubmittedCloud && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#b7dcc8] bg-[#eef8f2] px-4 py-3 text-xs text-[#154d35]">
                    <div>
                      <div className="font-bold">
                        ✓ {t(`Wholesale Order #WH-${lastSubmittedCloud.orderNumber} Saved to ERP`, `批发正式单 #WH-${lastSubmittedCloud.orderNumber} 已写入云端 ERP`)}
                        {lastSubmittedCloud.signed && (
                          <span className="ml-2 rounded-full bg-[#143e34] px-2 py-0.5 text-[10px] text-white">
                            {t("Signed & Confirmed", "已现场签字存证")} {lastSubmittedCloud.verificationCode ? `· ${lastSubmittedCloud.verificationCode}` : ""}
                          </span>
                        )}
                      </div>
                      {lastSubmittedCloud.signatureUrl && (
                        <div className="mt-1 font-mono text-[11px] text-[#1a5f42]">{lastSubmittedCloud.signatureUrl}</div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={generatingSigLink}
                        onClick={() => void generateTradeRemoteSigLink(lastSubmittedCloud.orderNumber)}
                        className="rounded-lg bg-[#143e34] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1e5749]"
                      >
                        🔗 {generatingSigLink ? t("Generating…", "生成中…") : t("Copy Customer E-Sign Link", "生成并复制远程签字链接")}
                      </button>
                      <a
                        href={`/orders/${encodeURIComponent(lastSubmittedCloud.orderNumber)}`}
                        className="rounded-lg border border-[#143e34] bg-white px-3 py-1.5 text-[11px] font-bold text-[#143e34]"
                      >
                        {t("Open Order →", "打开订单详情 →")}
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Manual Extra Surcharges, Price Override & Payment Method Panel */}
              <div className="border-t border-[#e4eae6] bg-[#fafaf7] px-6 py-4 space-y-4">
                <div className="grid gap-4 lg:grid-cols-2">
                  {/* Left: Manual Surcharges / Custom Fees */}
                  <div className="rounded-xl border border-[#dfe6e1] bg-white p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-[#143e34]">
                        ➕ {t("Manual Surcharges & Price Adjustments", "手动增加附加费 / 自定义调价项")}
                      </h3>
                      <span className="font-mono text-xs font-bold text-[#8c6419]">
                        {totals.extraFeesTotal >= 0 ? "+" : ""}${totals.extraFeesTotal.toFixed(2)} USD
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      {[
                        { label: t("High-Ceiling Scaffolding", "高空脚手架费"), amount: 150 },
                        { label: t("Rush Air Freight", "加急空运附加费"), amount: 120 },
                        { label: t("Custom Bend Track", "特殊弯轨加工费"), amount: 50 },
                        { label: t("Motor ($70)", "增配电机 ($70/台)"), amount: 70 },
                        { label: t("Remote ($10)", "增配遥控器 ($10/台)"), amount: 10 },
                        { label: t("Manual Discount", "手工折让"), amount: -50 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => addExtraFee(preset.label, preset.amount)}
                          className="rounded-full border border-[#d6ddd9] bg-[#f8faf8] px-2.5 py-1 font-semibold text-[#18352c] hover:border-[#143e34]"
                        >
                          {preset.label} ({preset.amount > 0 ? `+$${preset.amount}` : `-$${Math.abs(preset.amount)}`})
                        </button>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      <input
                        type="text"
                        value={newFeeLabel}
                        onChange={(e) => setNewFeeLabel(e.target.value)}
                        placeholder={t("Fee description (e.g. Delivery, Removal...)", "附加费名称（如：拆旧费、加急费、手工优惠…）")}
                        className="flex-1 min-w-[160px] rounded-lg border border-[#cfd7d2] px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={newFeeAmount}
                        onChange={(e) => setNewFeeAmount(e.target.value)}
                        placeholder={t("Amount (+/- USD)", "金额(+/- USD)")}
                        className="w-28 rounded-lg border border-[#cfd7d2] px-2.5 py-1.5 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          addExtraFee(newFeeLabel, Number(newFeeAmount));
                          setNewFeeLabel("");
                          setNewFeeAmount("");
                        }}
                        className="rounded-lg bg-[#143e34] px-3 py-1.5 font-bold text-white hover:bg-[#1e5749]"
                      >
                        + {t("Add", "添加")}
                      </button>
                    </div>
                    {extraFees.length > 0 && (
                      <div className="mt-3 space-y-1.5 text-xs">
                        {extraFees.map((fee) => (
                          <div
                            key={fee.id}
                            className="flex items-center justify-between rounded-lg bg-[#f8faf8] px-3 py-1.5 border border-[#e4eae6]"
                          >
                            <span className="font-semibold text-[#18352c]">{fee.label}</span>
                            <div className="flex items-center gap-2">
                              <span className={`font-mono font-bold ${fee.amount >= 0 ? "text-[#9b5516]" : "text-[#17603f]"}`}>
                                {fee.amount >= 0 ? `+$${fee.amount.toFixed(2)}` : `-$${Math.abs(fee.amount).toFixed(2)}`}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeExtraFee(fee.id)}
                                className="text-[#a13c26] font-bold hover:underline"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right: Payment Method (3.5% CC Surcharge) & Manual Total Override */}
                  <div className="rounded-xl border border-[#dfe6e1] bg-white p-4 space-y-3">
                    <h3 className="text-xs font-bold text-[#143e34]">
                      💳 {t("Payment Method & Final Price Adjustment", "付款方式（3.5% 刷卡费）与总价手动修改")}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div>
                        <label className="block text-[11px] font-bold text-[#5a6c65]">
                          {t("Payment Method", "付款方式")}
                        </label>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                          className="mt-1 w-full rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-2 font-semibold"
                        >
                          <option value="zelle">Zelle (0% Fee)</option>
                          <option value="check">Check (0% Fee)</option>
                          <option value="wire">Wire Transfer (0% Fee)</option>
                          <option value="rmb">RMB (0% Fee)</option>
                          <option value="credit_card">Credit Card (+3.5% Surcharge)</option>
                        </select>
                        {totals.ccSurcharge > 0 && (
                          <div className="mt-1 font-mono text-[11px] font-bold text-[#9b5516]">
                            +3.5% CC Surcharge: +${totals.ccSurcharge.toFixed(2)} USD
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#5a6c65]">
                          {t("Manual Grand Total Override (Optional USD)", "手动修改最终批发总价（留空则自动计算）")}
                        </label>
                        <div className="mt-1 flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={manualGrandOverride}
                            onChange={(e) => setManualGrandOverride(e.target.value)}
                            placeholder={`Auto: $${totals.computedWholesaleGrand.toFixed(2)}`}
                            className="w-full rounded-lg border border-[#cfd7d2] px-2.5 py-2 font-mono text-xs font-bold text-[#143e34]"
                          />
                          {manualGrandOverride && (
                            <button
                              type="button"
                              onClick={() => setManualGrandOverride("")}
                              className="rounded-lg border border-[#cfd7d2] px-2 py-2 text-[11px] font-bold text-[#963c31]"
                            >
                              {t("Reset", "恢复")}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Automatic Curtain Rod Accessories BOM + 24-Item Real Photo Gallery */}
                <div className="rounded-xl border border-[#dfe6e1] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-[#143e34]">
                        🔩 {t("Auto-Generated Curtain Rod Accessories BOM & 24-Item Hardware Catalog", "窗帘杆自动生成配件清单 & 24 款五金配件图库")}
                      </h3>
                      <p className="text-[11px] text-[#64736c]">
                        {t(
                          "Automatically calculated from all Drapery+Rod & Standalone Rod rows. Click any accessory in the gallery to add it as an extra line.",
                          "根据全部布艺配杆及单独窗帘杆行自动生成主杆、堵头、单/双轨支架、滑轮、拉杆与连接驳器；点击图库配件可直接加入附加费清单。",
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRodGallery((v) => !v)}
                      className="rounded-lg bg-[#143e34] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1e5749]"
                    >
                      {showRodGallery ? t("Hide 24-Item Gallery", "收起 24 款实拍图库") : t("Show 24-Item Hardware Gallery", "展开 24 款实拍五金图库")}
                    </button>
                  </div>

                  {rodAccessoriesBom.rows.length > 0 && (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#e4e8e5] text-[10px] uppercase text-[#5a6c65]">
                            <th className="py-1.5">{t("Photo", "图示")}</th>
                            <th className="py-1.5">{t("Accessory", "配件名称")}</th>
                            <th className="py-1.5">{t("Spec", "规格")}</th>
                            <th className="py-1.5 text-right">{t("Auto Qty", "自动算量")}</th>
                            <th className="py-1.5 pl-3">{t("Rule", "算量说明")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#eef1ef]">
                          {rodAccessoriesBom.rows.map((r) => (
                            <tr key={r.key}>
                              <td className="py-1.5 pr-2">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={r.img}
                                  alt={r.nameEn}
                                  className="h-9 w-9 rounded border border-[#e4e8e5] bg-[#f8fafc] object-contain p-0.5"
                                />
                              </td>
                              <td className="py-1.5 font-bold text-[#143e34]">
                                {r.nameZh} <span className="text-[10px] font-normal text-[#687871]">({r.nameEn})</span>
                              </td>
                              <td className="py-1.5 text-[#45564f]">{r.spec}</td>
                              <td className="py-1.5 text-right font-mono font-extrabold text-[#143e34]">
                                {r.qty} {r.unit}
                              </td>
                              <td className="py-1.5 pl-3 text-[11px] text-[#687871]">{r.note}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {showRodGallery && (
                    <div className="mt-4 space-y-3 border-t border-[#edf1ee] pt-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ROD_ACCESSORIES_SHOWCASE_IMG}
                        alt="Rod Accessories Showcase"
                        className="max-h-44 w-full rounded-xl border border-[#e4e8e5] object-cover"
                      />
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                        {ROD_ACCESSORIES_CATALOG.map((acc) => (
                          <button
                            key={acc.img}
                            type="button"
                            onClick={() => {
                              addExtraFee(acc.name, acc.price);
                              notify(t(`Added ${acc.name} (+$${acc.price.toFixed(2)})`, `已添加 ${acc.name} (+$${acc.price.toFixed(2)})`));
                            }}
                            className="rounded-xl border border-[#e4e8e5] bg-[#fafaf8] p-2 text-center hover:border-[#143e34] hover:bg-white transition"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={acc.img}
                              alt={acc.name}
                              className="h-16 w-full rounded bg-white object-contain p-1"
                            />
                            <div className="mt-1.5 truncate text-[10px] font-bold text-[#143e34]" title={acc.name}>
                              {acc.name}
                            </div>
                            <div className="font-mono text-[11px] font-extrabold text-[#8c6419]">
                              +${acc.price.toFixed(2)}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#e4eae6] bg-[#143e34] px-6 py-4 text-white">
                <div className="flex flex-wrap gap-6 text-xs">
                  <div>
                    <span className="block text-[10px] text-[#a7c2b7]">{t("LIST RETAIL", "牌价合计")}</span>
                    <strong className="text-base">${totals.listRetail.toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#ecd091]">
                      {t(`YOUR WHOLESALE (${discountPercent}% OFF)`, `您的批发总价（${discountPercent}% 折扣）`)}
                    </span>
                    <strong className="font-serif text-2xl text-[#ecd091]">${totals.wholesaleGrand.toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#a7c2b7]">
                      {t(`CLIENT PROPOSAL (+${clientMarkupPercent}%)`, `对外客户报价（+${clientMarkupPercent}%）`)}
                    </span>
                    <strong className="text-base">${totals.clientGrand.toFixed(2)}</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setTab("proposal")}
                    className="rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20"
                  >
                    {t("Generate Client Proposal →", "一键生成客户报价单 →")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyFactoryOrPoSummary("wholesale")}
                    className="rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    {t("Copy PO", "复制批发单")}
                  </button>
                  <button
                    type="button"
                    onClick={export2026OrderSheetCsv}
                    className="rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    ⬇ {t("Export 2026 Excel CSV", "导出 2026 订单表")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyFactoryOrPoSummary("factory")}
                    className="rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    {t("China Factory PO", "复制中英工厂单")}
                  </button>
                  <button
                    type="button"
                    disabled={submitting || totals.errorCount > 0}
                    onClick={() => void saveLocalDraftAndSubmit()}
                    className="rounded-xl bg-[#d6aa58] px-5 py-2.5 text-xs font-bold text-[#143e34] hover:bg-[#e4bc6e] disabled:opacity-45"
                  >
                    {submitting ? t("Submitting...", "提交中...") : t("Submit Order to Braun", "提交正式批发单")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: WHITE-LABEL CLIENT PROPOSAL GENERATOR */}
        {tab === "proposal" && (
          <div className="space-y-6">
            {/* Controls (hidden on print) */}
            <div className="grid gap-4 rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs md:grid-cols-6 print:hidden">
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("Your Markup Over Wholesale (%)", "您的加价比例 (%)")}
                <input
                  type="number"
                  min={0}
                  max={300}
                  value={clientMarkupPercent}
                  onChange={(e) => setClientMarkupPercent(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                />
              </label>
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("Measure & Installation Fee ($)", "测量与安装施工费 ($)")}
                <input
                  type="number"
                  min={0}
                  value={measureInstallFee}
                  onChange={(e) => setMeasureInstallFee(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                />
              </label>
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("Client Sales Tax (%)", "客户销售税 (%)")}
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  max={15}
                  value={salesTaxRate}
                  onChange={(e) => setSalesTaxRate(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                />
              </label>
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("Proposal Lead Time", "对外显示工期（可手改）")}
                <input
                  list="trade-lead-time-presets"
                  value={customLeadTime}
                  onChange={(e) => setCustomLeadTime(e.target.value)}
                  placeholder={effectiveLeadTime}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                />
              </label>
              <div className="flex items-end pb-1">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-3 py-2 text-xs font-semibold text-[#143e34]">
                  <input
                    type="checkbox"
                    checked={hideWholesaleCost}
                    onChange={(e) => setHideWholesaleCost(e.target.checked)}
                  />
                  <span>{t("Hide Wholesale Cost", "隐藏批发拿货底价")}</span>
                </label>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full rounded-xl bg-[#143e34] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1f594b]"
                >
                  🖨 {t("Print / Save PDF", "打印 / 导出 PDF")}
                </button>
              </div>
            </div>

            {/* Print-Ready Proposal Sheet */}
            <div className="rounded-2xl border border-[#dfe6e1] bg-white p-8 shadow-sm print:border-0 print:shadow-none">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e5eae7] pb-6">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9b7630]">
                    {t("CUSTOM WINDOW TREATMENT PROPOSAL", "定制窗帘项目正式报价单")}
                  </div>
                  <h2 className="mt-1 font-serif text-3xl text-[#143e34]">{dealerCompany || "Custom Window Studio"}</h2>
                  <div className="mt-1 text-xs text-[#617069]">
                    {dealerContact && <span>{dealerContact} · </span>}
                    <span>{t("Date", "日期")}: {new Date().toISOString().slice(0, 10)}</span>
                  </div>
                </div>
                <div className="text-right text-xs text-[#4b5b54]">
                  <div className="font-bold text-[#143e34]">
                    {t("Project / Sidemark", "项目名称")}: {sidemark || "—"}
                  </div>
                  <div className="mt-1">{projectAddress || t("Southern California Residence", "南加州住宅项目")}</div>
                  <div className="mt-1 text-[11px] text-[#7c8a84]">
                    {t("Estimated Lead Time", "预计工期")}: {effectiveLeadTime}
                  </div>
                </div>
              </div>

              <table className="mt-6 w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-[#143e34] text-[10px] uppercase tracking-wider text-[#586761]">
                    <th className="py-2.5">#</th>
                    <th className="py-2.5">{t("Room / Location", "房间")}</th>
                    <th className="py-2.5">{t("Product & Fabric Specification", "产品与面料规格")}</th>
                    <th className="py-2.5">{t("Dimensions", "尺寸")}</th>
                    <th className="py-2.5 text-right">{t("Qty", "数量")}</th>
                    {!hideWholesaleCost && <th className="py-2.5 text-right text-[#9b7630]">{t("Wholesale", "批发底价")}</th>}
                    <th className="py-2.5 text-right">{t("Client Price", "客户报价")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf1ee]">
                  {calculatedRows.map(({ row, cat, ctrl, calc, clientLinePrice }, idx) => {
                    const sw = cat.swatches.find((s) => s.code === row.swatchCode);
                    const st = cat.styles.find((s) => s.id === row.styleId);
                    const ln = cat.linings.find((l) => l.id === row.liningId);
                    const smartSummary = ctrl.isMotorized
                      ? [
                          row.remoteId !== "none"
                            ? isZh
                              ? findRemoteOption(row.remoteId).labelZh
                              : findRemoteOption(row.remoteId).labelEn
                            : "",
                          row.remoteChannel !== "unassigned" ? `Channel: ${row.remoteChannel}` : "",
                          row.hubId !== "none"
                            ? isZh
                              ? findSmartHubOption(row.hubId).labelZh
                              : findSmartHubOption(row.hubId).labelEn
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : "";
                    return (
                      <tr key={row.id}>
                        <td className="py-3 font-mono text-[#7c8a84]">{idx + 1}</td>
                        <td className="py-3 font-semibold text-[#143e34]">{row.room}</td>
                        <td className="py-3">
                          <div className="flex items-center gap-2.5">
                            {sw?.imageUrl && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={sw.imageUrl}
                                alt={sw.code}
                                className="h-9 w-9 shrink-0 rounded-md border border-black/15 object-cover"
                              />
                            )}
                            <div>
                              <div className="font-semibold text-[#172420]">
                                {isZh ? cat.titleZh : cat.titleEn} — {sw ? (isZh ? sw.nameZh : sw.nameEn) : row.swatchCode}
                                {row.priceGrade.trim() ? ` · ${t("Grade", "级别")} ${row.priceGrade.trim().toUpperCase()}` : ""}
                              </div>
                              <div className="text-[11px] text-[#6a7872]">
                                {st ? (isZh ? st.labelZh : st.labelEn) : ""} · {ln ? (isZh ? ln.labelZh : ln.labelEn) : ""} ·{" "}
                                {isZh ? ctrl.labelZh : ctrl.labelEn} · {row.mount} Mount · {row.panels}
                              </div>
                              {smartSummary && (
                                <div className="mt-0.5 text-[10px] font-semibold text-[#9b7630]">{smartSummary}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 font-mono">
                          {row.width}&quot; W × {row.height}&quot; H
                        </td>
                        <td className="py-3 text-right">{row.quantity}</td>
                        {!hideWholesaleCost && (
                          <td className="py-3 text-right font-semibold text-[#9b7630]">
                            ${calc.lineWholesale.toFixed(2)}
                          </td>
                        )}
                        <td className="py-3 text-right font-bold text-[#143e34]">${clientLinePrice.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="mt-6 flex flex-col items-end gap-1.5 border-t border-[#e5eae7] pt-5 text-xs">
                <div className="flex w-72 justify-between">
                  <span className="text-[#64736c]">{t("Custom Window Treatments Subtotal", "窗帘产品小计")}</span>
                  <span className="font-semibold">${totals.clientProductSubtotal.toFixed(2)}</span>
                </div>
                {extraFees.map((fee) => (
                  <div key={fee.id} className="flex w-72 justify-between">
                    <span className="text-[#64736c]">{fee.label}</span>
                    <span className="font-semibold">
                      {fee.amount >= 0 ? `$${fee.amount.toFixed(2)}` : `-$${Math.abs(fee.amount).toFixed(2)}`}
                    </span>
                  </div>
                ))}
                <div className="flex w-72 justify-between">
                  <span className="text-[#64736c]">{t("Professional Measure & Installation", "专业测量与安装费")}</span>
                  <span className="font-semibold">${measureInstallFee.toFixed(2)}</span>
                </div>
                <div className="flex w-72 justify-between">
                  <span className="text-[#64736c]">{t(`Sales Tax (${salesTaxRate}%)`, `销售税 (${salesTaxRate}%)`)}</span>
                  <span className="font-semibold">${totals.clientTax.toFixed(2)}</span>
                </div>
                {totals.ccSurcharge > 0 && (
                  <div className="flex w-72 justify-between text-[#9b5516]">
                    <span>{t("Credit Card Surcharge (3.5%)", "信用卡手续费 (3.5%)")}</span>
                    <span className="font-semibold">+${totals.ccSurcharge.toFixed(2)}</span>
                  </div>
                )}
                <div className="mt-2 flex w-72 justify-between border-t border-[#143e34] pt-2 text-base font-bold text-[#143e34]">
                  <span>{t("Proposal Grand Total", "报价总计 (USD)")}</span>
                  <span>${totals.clientGrand.toFixed(2)}</span>
                </div>
                <div className="flex w-72 justify-between text-[11px] text-[#64736c]">
                  <span>{t("50% Deposit to Start Production", "50% 定金（确认即下单生产）")}</span>
                  <span>${(totals.clientGrand / 2).toFixed(2)}</span>
                </div>
                {!hideWholesaleCost && (
                  <div className="mt-2 w-72 rounded-lg bg-[#eef6f1] px-3 py-2 text-[11px] text-[#175740] print:hidden">
                    {t("Internal Dealer Margin Preview", "内部毛利参考")}：<strong>+${totals.dealerGrossProfit.toFixed(2)}</strong>{" "}
                    （{t("product spread only", "不含安装费差价")}）
                  </div>
                )}
              </div>

              {/* Client Approval & Signature Block (Included in Printed Proposal / Invoice PDF) */}
              <div className="mt-8 grid gap-6 border-t border-[#e5eae7] pt-6 text-xs sm:grid-cols-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64736c]">
                    {t("Client Approval & Signature", "客户确认签名")}
                  </div>
                  {tradeSigPoints.length >= 2 || (tradeSigMode === "type" && tradeSignerName.trim()) ? (
                    <div className="mt-2 rounded-xl border border-[#d6e0da] bg-[#fafcfb] p-2.5">
                      {tradeSigMode === "type" && tradeSignerName.trim() ? (
                        <div className="py-2 font-serif text-2xl italic text-[#143e34]">{tradeSignerName.trim()}</div>
                      ) : (
                        <svg viewBox="0 0 720 220" className="h-14 w-48">
                          <path
                            d={signaturePointsToSvgPath(JSON.stringify(tradeSigPoints))}
                            fill="none"
                            stroke="#143e34"
                            strokeWidth="4.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                      <div className="mt-1 text-[11px] font-bold text-[#143e34]">
                        {tradeSignerName || dealerContact || "Authorized Signer"} · {new Date().toISOString().slice(0, 10)}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-10 border-t border-[#31453e] pt-1.5 text-[11px] text-[#64736c]">
                      {t("Customer Signature & Date / 客户签字与日期", "客户签字与日期 / Customer Signature & Date")}
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64736c]">
                    {t("Representative", "经办负责人")}
                  </div>
                  <div className="mt-10 border-t border-[#31453e] pt-1.5 text-[11px] text-[#64736c]">
                    {dealerCompany || "Braun International, LLC"} · {new Date().toISOString().slice(0, 10)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: LIVE ORDER TRACKING */}
        {tab === "orders" && (
          <div className="rounded-2xl border border-[#dfe6e1] bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl text-[#143e34]">{t("Your Submitted Orders", "已提交订单与实时进度")}</h2>
                <p className="text-xs text-[#64736c]">
                  {t(
                    "Live synced with Braun D1 cloud database when signed in.",
                    "登录后自动同步博朗云端 D1 订单、电子签字、生产进度与物流单号。",
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <a href="/customer-portal" className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-semibold text-[#143e34]">
                  {t("Open Customer Portal", "打开客户全旅程门户")}
                </a>
                <a href="/z-series-quote" className="rounded-lg bg-[#143e34] px-3 py-2 text-xs font-bold text-white">
                  {t("Z-Series 800-SKU Sheet", "Z 系列 800 规格表")}
                </a>
              </div>
            </div>

            {remoteOrders.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-[#d6ddd9] p-10 text-center text-xs text-[#6c7a74]">
                {signedInEmail
                  ? t("No cloud orders found for your account yet. Use Tab 1 to create your first order.", "您的账号暂无云端订单，可在“极速网格批单”中创建首单。")
                  : t("Sign in with your Trade Dealer account to view live production & DHL tracking.", "请先登录经销商账号以查看实时生产与 DHL 物流进度。")}
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e4eae6] text-[10px] uppercase text-[#7b8983]">
                      <th className="py-2.5">{t("Order #", "订单号")}</th>
                      <th className="py-2.5">{t("Project / Sidemark", "项目代号")}</th>
                      <th className="py-2.5">{t("Status", "生产状态")}</th>
                      <th className="py-2.5">{t("Payment", "付款状态")}</th>
                      <th className="py-2.5 text-right">{t("Total", "金额")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf1ee]">
                    {remoteOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 font-mono font-bold text-[#143e34]">{o.orderNumber}</td>
                        <td className="py-3">{o.projectName || "—"}</td>
                        <td className="py-3">{o.status || "Draft"}</td>
                        <td className="py-3">{o.paymentStatus || "Unpaid"}</td>
                        <td className="py-3 text-right font-bold">
                          ${Number(o.wholesaleTotal ?? o.grandTotal ?? 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-[#143e34] px-5 py-3 text-xs font-semibold text-white shadow-2xl print:hidden">
          ✓ {toast}
        </div>
      )}
    </div>
  );
}

