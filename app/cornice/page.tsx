"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  buildCorniceFactoryPoText,
  buildCorniceFrontSvg,
  buildCorniceMiniSilhouettePath,
  buildCorniceSideSvg,
  CORNICE_DEPTH_PRESETS,
  CORNICE_MOUNT_OPTIONS,
  CORNICE_STYLES,
  CORNICE_TRIM_OPTIONS,
  defaultShapeValuesForStyle,
  evaluateCorniceSpec,
  formatShapeSummary,
  type CorniceMountType,
  type CorniceSpecInput,
  type CorniceStyleKey,
  type CorniceTopType,
  type CorniceTrimType,
} from "@/lib/cornice-engine";
import { FABRIC_PRICE_GRADES, findCategory } from "@/lib/us-storefront-catalog";

type CorniceScheduleRow = {
  id: string;
  room: string;
  spec: CorniceSpecInput;
  notes: string;
};

type ExistingD1Order = {
  id: number;
  orderNumber: string;
  externalPrefix?: string;
  customerCompany?: string;
  customerName?: string;
  projectName?: string;
};

const STORAGE_KEY = "braun-cornice-schedule-v2";

export default function CorniceStudioPage() {
  const [lang, setLang] = useState<"zh" | "en">("zh");
  const isEn = lang === "en";
  const t = (zh: string, en: string) => (isEn ? en : zh);

  const corniceCat = findCategory("cornice");

  const [customerName, setCustomerName] = useState("");
  const [sidemark, setSidemark] = useState("");
  const [projectAddress, setProjectAddress] = useState("");
  const [orderPrefix, setOrderPrefix] = useState<"SO" | "WH">("SO");
  const [discountPercent, setDiscountPercent] = useState(0);

  const [room, setRoom] = useState("Living Room / 客厅");
  const [style, setStyle] = useState<CorniceStyleKey>("Linear");
  const [width, setWidth] = useState("60");
  const [height, setHeight] = useState("12");
  const [depth, setDepth] = useState("5.5");
  const [qty, setQty] = useState("1");
  const [fabricCode, setFabricCode] = useState("BSM01");
  const [fabricGrade, setFabricGrade] = useState("B");
  const [mountType, setMountType] = useState<CorniceMountType>("wall");
  const [topType, setTopType] = useState<CorniceTopType>("solid_dust_board");
  const [trimType, setTrimType] = useState<CorniceTrimType>("none");
  const [ledChannel, setLedChannel] = useState(false);
  const [notes, setNotes] = useState("");
  const [shapeValues, setShapeValues] = useState<Record<string, number>>({});
  const [activeDim, setActiveDim] = useState<"w" | "h" | "d">("w");

  const [schedule, setSchedule] = useState<CorniceScheduleRow[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  // Cloud ERP sync state
  const [signedIn, setSignedIn] = useState(false);
  const [existingOrders, setExistingOrders] = useState<ExistingD1Order[]>([]);
  const [targetOrderNumber, setTargetOrderNumber] = useState("__new__");
  const [pushingOrder, setPushingOrder] = useState(false);
  const [pushedResult, setPushedResult] = useState<{
    orderNumber: string;
    prefix: string;
    count: number;
    sigUrl?: string;
  } | null>(null);
  const [toast, setToast] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  // Load URL query params on mount + check auth/orders
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const frame = requestAnimationFrame(() => {
      const stParam = params.get("style");
      if (stParam) {
        const matched = CORNICE_STYLES.find(
          (s) => s.key.toLowerCase() === stParam.toLowerCase() || s.id === stParam.toLowerCase(),
        );
        if (matched) {
          setStyle(matched.key);
          const wVal = Number(params.get("w")) || 60;
          const hVal = Number(params.get("h")) || 12;
          const defaults = defaultShapeValuesForStyle(matched.key, wVal, hVal);
          for (const [k, v] of params.entries()) {
            if (k.startsWith("s_")) defaults[k.slice(2)] = Number(v) || 0;
          }
          setShapeValues(defaults);
        }
      }
      if (params.get("customer")) setCustomerName(params.get("customer") || "");
      if (params.get("room")) setRoom(params.get("room") || "");
      if (params.get("w")) setWidth(params.get("w") || "60");
      if (params.get("h")) setHeight(params.get("h") || "12");
      if (params.get("d")) setDepth(params.get("d") || "5.5");
      if (params.get("qty")) setQty(params.get("qty") || "1");
      if (params.get("fabric")) setFabricCode(params.get("fabric") || "");
      if (params.get("notes")) setNotes(params.get("notes") || "");
    });

    fetch("/api/v4/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.authenticated) {
          setSignedIn(true);
          void fetch("/api/v4/orders?pageSize=50", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((od) => {
              if (Array.isArray(od?.orders)) setExistingOrders(od.orders);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});

    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(schedule));
    } catch {
      // ignore
    }
  }, [schedule]);

  const currentSpec: CorniceSpecInput = useMemo(
    () => ({
      style,
      width: Number(width) || 0,
      height: Number(height) || 0,
      depth: Number(depth) || 0,
      qty: Math.max(1, Number(qty) || 1),
      fabricCode,
      fabricGrade,
      mountType,
      topType,
      trimType,
      ledChannel,
      shapeValues,
      discountPercent: orderPrefix === "WH" ? discountPercent : 0,
    }),
    [style, width, height, depth, qty, fabricCode, fabricGrade, mountType, topType, trimType, ledChannel, shapeValues, orderPrefix, discountPercent],
  );

  const quote = useMemo(() => evaluateCorniceSpec(currentSpec, isEn), [currentSpec, isEn]);
  const frontSvg = useMemo(() => buildCorniceFrontSvg(currentSpec, quote, isEn), [currentSpec, quote, isEn]);
  const sideSvg = useMemo(() => buildCorniceSideSvg(currentSpec, quote, isEn), [currentSpec, quote, isEn]);
  const activeStyleMeta = useMemo(() => CORNICE_STYLES.find((s) => s.key === style) || CORNICE_STYLES[0], [style]);

  const switchStyle = (next: CorniceStyleKey) => {
    setStyle(next);
    setShapeValues(defaultShapeValuesForStyle(next, Number(width) || 60, Number(height) || 12));
  };

  const applyFraction = (frac: number) => {
    const apply = (cur: string) => {
      const base = Math.floor(Math.max(0, Number(cur) || 0));
      return frac === 0 ? String(base) : String(base + frac);
    };
    if (activeDim === "w") setWidth(apply);
    else if (activeDim === "h") setHeight(apply);
    else setDepth(apply);
  };

  const addCurrentToSchedule = () => {
    if (quote.errors.length > 0) {
      notify(t("请先修正红色尺寸错误再加入清单", "Fix dimension errors first"));
      return;
    }
    const row: CorniceScheduleRow = {
      id: `COR-${Date.now().toString().slice(-5)}`,
      room: room.trim() || `Window ${schedule.length + 1}`,
      spec: { ...currentSpec, shapeValues: { ...currentSpec.shapeValues } },
      notes: notes.trim(),
    };
    setSchedule((prev) => [...prev, row]);
    notify(t(`已将「${row.room} · ${activeStyleMeta.zh}」加入窗帘盒清单`, `Added "${row.room}" to schedule`));
  };

  const evaluatedSchedule = useMemo(
    () =>
      schedule.map((row) => ({
        row,
        result: evaluateCorniceSpec(
          { ...row.spec, discountPercent: orderPrefix === "WH" ? discountPercent : 0 },
          isEn,
        ),
      })),
    [schedule, orderPrefix, discountPercent, isEn],
  );

  const scheduleTotals = useMemo(() => {
    const activeItems =
      evaluatedSchedule.length > 0
        ? evaluatedSchedule
        : [{ row: { id: "CUR", room: room || "Window 1", spec: currentSpec, notes }, result: quote }];
    return {
      count: activeItems.reduce((s, x) => s + x.row.spec.qty, 0),
      retail: activeItems.reduce((s, x) => s + x.result.lineRetail, 0),
      wholesale: activeItems.reduce((s, x) => s + x.result.lineWholesale, 0),
      brackets: activeItems.reduce((s, x) => s + x.result.bracketCount * x.row.spec.qty, 0),
      yards: activeItems.reduce((s, x) => s + x.result.railroadedYards * x.row.spec.qty, 0),
      items: activeItems,
    };
  }, [evaluatedSchedule, room, currentSpec, notes, quote]);

  const copyShareUrl = async () => {
    const url = new URL(`${window.location.origin}/cornice`);
    url.searchParams.set("style", style);
    if (customerName.trim()) url.searchParams.set("customer", customerName.trim());
    if (room.trim()) url.searchParams.set("room", room.trim());
    url.searchParams.set("w", width);
    url.searchParams.set("h", height);
    url.searchParams.set("d", depth);
    url.searchParams.set("qty", qty);
    if (fabricCode.trim()) url.searchParams.set("fabric", fabricCode.trim());
    if (notes.trim()) url.searchParams.set("notes", notes.trim());
    for (const [k, v] of Object.entries(shapeValues)) {
      url.searchParams.set(`s_${k}`, String(v));
    }
    await navigator.clipboard?.writeText(url.toString()).catch(() => {});
    notify(t("🔗 窗帘盒配置分享链接已复制，发给客户打开即可还原全套图纸！", "🔗 Shareable cornice config link copied!"));
  };

  const downloadDrawingPng = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 680;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 1200, 680);
    ctx.fillStyle = "#143e34";
    ctx.fillRect(0, 0, 1200, 98);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px -apple-system, Arial, sans-serif";
    ctx.fillText(`BRAUN INTERNATIONAL · 软包窗帘盒生产图纸 (${activeStyleMeta.key} / ${activeStyleMeta.zh})`, 24, 38);
    ctx.fillStyle = "#d5e5de";
    ctx.font = "bold 16px -apple-system, Arial, sans-serif";
    ctx.fillText(
      `客户: ${customerName || "—"} | 房间: ${room || "—"} | 面料: ${fabricCode || "TBD"} (Grade ${fabricGrade}) | W ${width}" × H ${height}" × D ${depth}" (Qty ${qty})`,
      24,
      68,
    );
    ctx.fillStyle = "#f3d68b";
    ctx.fillText(
      quote.errors.length
        ? "待补齐尺寸"
        : `${orderPrefix === "WH" ? `批发总价 WH: $${quote.lineWholesale.toFixed(2)}` : `零售参考价: $${quote.lineRetail.toFixed(2)}`} | 内净深 ${quote.insideClearDepth}" | ${quote.splicePieces > 1 ? `${quote.splicePieces}段拼接` : "整支一体"} | ${quote.bracketCount} 个角码`,
      24,
      90,
    );

    const loadImg = (svgStr: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr);
      });

    const [fImg, sImg] = await Promise.all([loadImg(frontSvg), loadImg(sideSvg)]);
    if (fImg) ctx.drawImage(fImg, 20, 114, 760, 380);
    if (sImg) ctx.drawImage(sImg, 800, 114, 370, 380);

    ctx.fillStyle = "#f6f8f7";
    ctx.fillRect(20, 512, 1160, 146);
    ctx.strokeStyle = "#cbd8d1";
    ctx.strokeRect(20, 512, 1160, 146);
    ctx.fillStyle = "#143e34";
    ctx.font = "bold 16px -apple-system, Arial, sans-serif";
    ctx.fillText(`📐 造型参数: ${formatShapeSummary(style, shapeValues, false)}`, 36, 544);
    const trimLabel = CORNICE_TRIM_OPTIONS.find((x) => x.id === trimType)?.zh || "";
    ctx.fillStyle = "#33473f";
    ctx.font = "15px -apple-system, Arial, sans-serif";
    ctx.fillText(
      `🛠 工艺配置: ${trimLabel} | LED灯槽: ${ledChannel ? "预留灯槽" : "无"} | 预估用布(54"): 横裁 ${quote.railroadedYards} yd / 竖裁 ${quote.upRollYards} yd`,
      36,
      576,
    );
    ctx.fillText(`📝 备注: ${notes || "无"}`, 36, 608);
    ctx.fillStyle = "#8c6115";
    ctx.font = "13px -apple-system, Arial, sans-serif";
    ctx.fillText("* 本图为参数化选款与工厂审核示意草图，曲线与超长拼接工艺以工厂最终确认样板为准。", 36, 638);

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `Braun_Cornice_${activeStyleMeta.key.replace(/\s+/g, "_")}_${width}x${height}x${depth}.png`;
    a.click();
    notify(t("🖼️ 高清窗帘盒生产图纸 PNG 已下载！", "🖼️ High-res Cornice PNG downloaded!"));
  };

  const copyFactoryPo = async () => {
    const txt = buildCorniceFactoryPoText({
      customerName: customerName || "现场客户",
      sidemark: sidemark || room,
      items: scheduleTotals.items.map((x) => ({
        room: x.row.room,
        spec: x.row.spec,
        result: x.result,
        notes: x.row.notes,
      })),
    });
    await navigator.clipboard?.writeText(txt).catch(() => {});
    notify(t("🏭 中英双语窗帘盒工厂加工单已复制，可直接微信发给工厂！", "🏭 Bilingual Cornice Factory PO copied!"));
  };

  const exportCsv = () => {
    const headers = [
      "#",
      "Room",
      "Style",
      "W (in)",
      "H (in)",
      "D (in)",
      "Inside Clear (in)",
      "Shape Params",
      "Fabric",
      "Grade",
      "Trim",
      "LED Cove",
      "Mount",
      "Splice",
      "Brackets",
      "Est Yards",
      "Qty",
      "Retail (USD)",
      "Wholesale (USD)",
      "Notes",
    ];
    const esc = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const body = scheduleTotals.items.map(({ row, result }, idx) =>
      [
        idx + 1,
        row.room,
        row.spec.style,
        row.spec.width,
        row.spec.height,
        row.spec.depth,
        result.insideClearDepth,
        formatShapeSummary(row.spec.style, row.spec.shapeValues, true),
        row.spec.fabricCode,
        row.spec.fabricGrade,
        row.spec.trimType,
        row.spec.ledChannel ? "Yes" : "No",
        row.spec.mountType,
        result.splicePieces > 1 ? `${result.splicePieces}-Piece` : "1-Piece",
        result.bracketCount,
        result.railroadedYards,
        row.spec.qty,
        result.lineRetail.toFixed(2),
        result.lineWholesale.toFixed(2),
        row.notes,
      ]
        .map(esc)
        .join(","),
    );
    const csv = "\ufeff" + [headers.map(esc).join(","), ...body].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    a.download = `Braun-Cornice-Schedule-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    notify(t("📊 窗帘盒清单 CSV (Excel 兼容) 已导出！", "📊 Cornice Schedule CSV exported!"));
  };

  const pushToCloudErpOrder = async () => {
    if (!signedIn) {
      notify(t("请先登录员工账号后再写入云端 ERP 订单", "Please sign in first to write to D1 ERP"));
      return;
    }
    if (schedule.length === 0 && quote.errors.length > 0) {
      notify(t("请先修正尺寸错误", "Fix dimension errors first"));
      return;
    }
    setPushingOrder(true);
    try {
      let orderNo = targetOrderNumber;
      let prefix: string = orderPrefix;
      if (orderNo === "__new__") {
        const cleanName = customerName.trim() || "Cornice Client";
        const slug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "cornice";
        const email = `${slug}.${Date.now().toString().slice(-4)}@client.braunblinds.local`;
        const cRes = await fetch("/api/v4/customers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: cleanName,
            companyName: cleanName,
            contactName: cleanName,
            email,
            customerType: orderPrefix === "WH" ? "wholesale" : "retail",
            confirmCreate: true,
          }),
        });
        const cData = await cRes.json();
        if (!cRes.ok) throw new Error(cData.error || t("新建客户失败", "Failed to create customer"));

        const oRes = await fetch("/api/v4/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customerId: cData.customer.id,
            projectName: sidemark.trim() || `${cleanName} Cornice`,
            projectAddress: projectAddress.trim(),
            externalPrefix: orderPrefix,
          }),
        });
        const oData = await oRes.json();
        if (!oRes.ok) throw new Error(oData.error || t("新建订单失败", "Failed to create order"));
        orderNo = oData.order.orderNumber;
      } else {
        const found = existingOrders.find((o) => o.orderNumber === orderNo);
        prefix = found?.externalPrefix || "SO";
      }

      for (const { row, result } of scheduleTotals.items) {
        const meta = CORNICE_STYLES.find((s) => s.key === row.spec.style) || CORNICE_STYLES[0];
        const trim = CORNICE_TRIM_OPTIONS.find((x) => x.id === row.spec.trimType) || CORNICE_TRIM_OPTIONS[0];
        const mount = CORNICE_MOUNT_OPTIONS.find((x) => x.id === row.spec.mountType) || CORNICE_MOUNT_OPTIONS[0];
        const unitPrice = orderPrefix === "WH" ? result.unitWholesale : result.unitRetail;
        const specSummary = [
          row.room,
          `D=${row.spec.depth}" (Clear ${result.insideClearDepth}")`,
          formatShapeSummary(row.spec.style, row.spec.shapeValues, false),
          trim.id !== "none" ? trim.zh : "",
          row.spec.ledChannel ? "LED灯槽" : "",
          result.splicePieces > 1 ? `${result.splicePieces}段拼接` : "整支",
          `${result.bracketCount}角码`,
          `用布≈${result.railroadedYards}yd`,
          row.notes,
        ]
          .filter(Boolean)
          .join(" · ");

        const iRes = await fetch(`/api/v4/orders/${encodeURIComponent(orderNo)}/items`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sourceCalculator: "CorniceStudio",
            productType: "Cornice Box",
            style: `${meta.key} (${meta.zh})`,
            fabricCode: `${row.spec.fabricCode || "TBD"}${row.spec.fabricGrade ? ` [Grade ${row.spec.fabricGrade}]` : ""}`,
            width: row.spec.width,
            height: row.spec.height,
            quantity: row.spec.qty,
            mountType: row.spec.mountType === "inside" ? "Inside" : "Outside",
            controlType: `${mount.zh}${row.spec.ledChannel ? " + LED Cove" : ""}`,
            lining: `${row.spec.depth}" Depth · ${row.spec.topType === "solid_dust_board" ? "Solid Dust Board" : "Open Top"}`,
            unitPrice,
            notes: specSummary,
          }),
        });
        if (!iRes.ok) {
          const errJson = await iRes.json().catch(() => ({}));
          throw new Error(errJson.error || t("写入窗帘盒明细失败", "Failed to add cornice line"));
        }
      }

      setPushedResult({ orderNumber: orderNo, prefix, count: scheduleTotals.items.length });
      notify(t(`✓ 已将 ${scheduleTotals.items.length} 条窗帘盒写入云端订单 #${prefix}-${orderNo}！`, `✓ Saved ${scheduleTotals.items.length} cornices to Order #${prefix}-${orderNo}!`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t("写入订单失败", "Failed"));
    } finally {
      setPushingOrder(false);
    }
  };

  const generateSigLinkForPushed = async () => {
    if (!pushedResult) return;
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(pushedResult.orderNumber)}/signature`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "link" }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed");
      const full = new URL(d.signaturePath, window.location.origin).toString();
      setPushedResult((prev) => (prev ? { ...prev, sigUrl: full } : prev));
      await navigator.clipboard?.writeText(full).catch(() => {});
      notify(t("✍️ 客户签字链接已生成并复制！", "✍️ Customer e-signature link copied!"));
    } catch (err) {
      notify(err instanceof Error ? err.message : t("生成失败", "Failed"));
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm print:bg-white print:p-0 print:text-[#143e34]">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL, LLC · UPHOLSTERED CORNICE STUDIO
            </div>
            <h1 className="mt-1 font-serif text-3xl">
              {t("博朗软包窗帘盒 · 参数化出图、算料报价与直连 ERP 下单", "Braun Upholstered Cornice Drawing, Quoting & ERP Studio")}
            </h1>
            <p className="mt-1 text-xs text-[#cde0d8] print:text-[#55665f]">
              {t(
                "7 大官方造型实时生成正视+侧剖图纸，自动校验内净深、超长拼接、角码数与用布码数，一键写入云端零售/批发订单并发客户签字。",
                "7 official profiles with live front & side CAD drawings, clearance/splice/yardage engine, factory PO & direct D1 ERP order creation.",
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold print:hidden">
            <button
              type="button"
              onClick={() => setLang(isEn ? "zh" : "en")}
              className="rounded-lg border border-white/30 px-3 py-1.5"
            >
              {isEn ? "中文" : "English"}
            </button>
            <button
              type="button"
              onClick={() => void copyShareUrl()}
              className="rounded-lg bg-[#d6aa58] px-3.5 py-1.5 text-[#143e34] hover:bg-[#e5bc6f]"
            >
              🔗 {t("分享配置链接", "Share Link")}
            </button>
            <button
              type="button"
              onClick={() => void downloadDrawingPng()}
              className="rounded-lg border border-white/30 bg-white/10 px-3.5 py-1.5 hover:bg-white/20"
            >
              🖼️ {t("下载高清图纸 PNG", "Download PNG")}
            </button>
          </div>
        </header>

        {/* Step 1: 7 Silhouettes Visual Selector */}
        <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl text-[#143e34]">
              1. {t("选择软包窗帘盒造型（7 款官方款式）", "Select Cornice Silhouette (7 Official Profiles)")}
            </h2>
            <span className="rounded-full bg-[#fdf4df] px-3 py-1 text-xs font-bold text-[#8c6115]">
              {t(`当前：${activeStyleMeta.key} · ${activeStyleMeta.zh} (${activeStyleMeta.factor}×)`, `Selected: ${activeStyleMeta.key} (${activeStyleMeta.factor}×)`)}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
            {CORNICE_STYLES.map((st) => {
              const active = style === st.key;
              const hasPhoto = st.key !== "Casual";
              const photoSlug = st.key.toLowerCase().replace(/\s+/g, "-");
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => switchStyle(st.key)}
                  className={`flex flex-col items-center rounded-xl border-2 p-2.5 text-center transition ${
                    active
                      ? "border-[#c99d46] bg-[#fffaf0] shadow-xs"
                      : "border-[#e3eae6] bg-[#fbfcfb] hover:border-[#143e34]"
                  }`}
                >
                  {hasPhoto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/media/cornice/${photoSlug}.jpg`}
                      alt={st.key}
                      className="h-14 w-full rounded object-contain"
                    />
                  ) : (
                    <svg viewBox="0 0 120 56" className="h-14 w-full">
                      <path
                        d={buildCorniceMiniSilhouettePath(st.key)}
                        fill={active ? "#e6d6bc" : "#ebe5da"}
                        stroke={active ? "#8c6115" : "#6c5d48"}
                        strokeWidth="2.5"
                      />
                    </svg>
                  )}
                  <div className="mt-1 text-xs font-bold text-[#143e34]">{st.key}</div>
                  <div className="text-[10px] text-[#64736c]">{isEn ? `${st.factor}×` : `${st.zh} (${st.factor}×)`}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2 + Step 3: Dimensions, Craft & Live Drawings */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Form (5 cols) */}
          <section className="space-y-4 rounded-2xl border border-[#ded9ce] bg-white p-5 text-xs shadow-xs lg:col-span-5 print:hidden">
            <h2 className="font-serif text-xl text-[#143e34]">
              2. {t("尺寸、深度、面料与工艺配置", "Dimensions, Fabric & Craft Specs")}
            </h2>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="font-semibold text-[#3a4d45]">
                {t("客户 / 经销商名称", "Customer / Dealer")}
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t("例：王女士 / ABC Design", "e.g. Lily Wang")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-2.5 py-2 font-normal"
                />
              </label>
              <label className="font-semibold text-[#3a4d45]">
                {t("房间位置 / Window", "Room / Window")}
                <input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder={t("客厅主窗 / 主卧", "Living Room")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-2.5 py-2 font-normal"
                />
              </label>
            </div>

            {/* W / H / D / Qty */}
            <div className="grid grid-cols-4 gap-2">
              <label className="font-semibold text-[#3a4d45]">
                W {t("宽(in)", "(in)")}
                <input
                  type="number"
                  step="0.125"
                  min="16"
                  max="260"
                  value={width}
                  onFocus={() => setActiveDim("w")}
                  onChange={(e) => setWidth(e.target.value)}
                  className={`mt-1 w-full rounded-lg border px-2 py-2 font-mono ${activeDim === "w" ? "border-[#143e34] bg-[#f4faf6]" : "border-[#d6ddd9]"}`}
                />
              </label>
              <label className="font-semibold text-[#3a4d45]">
                H {t("高(in)", "(in)")}
                <input
                  type="number"
                  step="0.125"
                  min="4"
                  max="20"
                  value={height}
                  onFocus={() => setActiveDim("h")}
                  onChange={(e) => setHeight(e.target.value)}
                  className={`mt-1 w-full rounded-lg border px-2 py-2 font-mono ${activeDim === "h" ? "border-[#143e34] bg-[#f4faf6]" : "border-[#d6ddd9]"}`}
                />
              </label>
              <label className="font-semibold text-[#3a4d45]">
                D {t("深(in)", "(in)")}
                <input
                  type="number"
                  step="0.125"
                  min="2"
                  max="14"
                  value={depth}
                  onFocus={() => setActiveDim("d")}
                  onChange={(e) => setDepth(e.target.value)}
                  className={`mt-1 w-full rounded-lg border px-2 py-2 font-mono ${activeDim === "d" ? "border-[#143e34] bg-[#f4faf6]" : "border-[#d6ddd9]"}`}
                />
              </label>
              <label className="font-semibold text-[#3a4d45]">
                {t("数量", "Qty")}
                <input
                  type="number"
                  min="1"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-2 py-2 font-mono"
                />
              </label>
            </div>

            {/* 1/8" Fraction Quick Tap Bar */}
            <div className="rounded-xl bg-[#f5f8f6] p-2.5">
              <div className="mb-1.5 text-[10px] font-bold text-[#4a6258]">
                {t(`快捷分数点选（当前字段：${activeDim.toUpperCase()}）`, `Quick 1/8" Fraction Tap (${activeDim.toUpperCase()})`)}
              </div>
              <div className="flex flex-wrap gap-1">
                {[
                  [0.125, '+1/8"'],
                  [0.25, '+1/4"'],
                  [0.375, '+3/8"'],
                  [0.5, '+1/2"'],
                  [0.625, '+5/8"'],
                  [0.75, '+3/4"'],
                  [0.875, '+7/8"'],
                  [0, ".0"],
                ].map(([val, lbl]) => (
                  <button
                    key={String(lbl)}
                    type="button"
                    onClick={() => applyFraction(Number(val))}
                    className="rounded border border-[#cbd6d0] bg-white px-2 py-1 text-[11px] font-bold text-[#143e34] hover:bg-[#e8f2ec]"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Return Depth Presets */}
            <div>
              <div className="mb-1 text-[11px] font-bold text-[#3a4d45]">
                {t("常用回弯深度预设（点击匹配内部窗帘层数）：", "Quick Return Depth Presets:")}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CORNICE_DEPTH_PRESETS.map((dp) => (
                  <button
                    key={dp.value}
                    type="button"
                    onClick={() => setDepth(String(dp.value))}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                      Number(depth) === dp.value
                        ? "bg-[#143e34] text-white"
                        : "border border-[#d6ddd9] bg-[#fafbfa] text-[#45564f] hover:border-[#143e34]"
                    }`}
                  >
                    {isEn ? dp.en : dp.zh}
                  </button>
                ))}
              </div>
            </div>

            {/* Shape-specific parameters */}
            {activeStyleMeta.fields.length > 0 && (
              <div className="rounded-xl border border-[#ead9af] bg-[#fffaf0] p-3">
                <div className="mb-2 text-[11px] font-bold text-[#8c6115]">
                  📐 {t(`${activeStyleMeta.zh} 造型关键尺寸 (英寸)`, `${activeStyleMeta.key} Shape Parameters (in)`)}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {activeStyleMeta.fields.map((f) => (
                    <label key={f.key} className="text-[11px] font-semibold text-[#554420]">
                      {isEn ? f.en : f.zh}
                      <input
                        type="number"
                        step="0.125"
                        min="0.125"
                        value={shapeValues[f.key] ?? f.defaultVal}
                        onChange={(e) =>
                          setShapeValues((prev) => ({ ...prev, [f.key]: Number(e.target.value) || 0 }))
                        }
                        className="mt-1 w-full rounded-lg border border-[#dfc995] bg-white px-2.5 py-1.5 font-mono text-xs text-[#172420]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Fabric + Grade */}
            <div className="grid grid-cols-3 gap-2">
              <label className="col-span-2 font-semibold text-[#3a4d45]">
                {t("包布面料编号", "Upholstery Fabric Code")}
                <input
                  list="cornice-swatch-list"
                  value={fabricCode}
                  onChange={(e) => setFabricCode(e.target.value)}
                  placeholder="BSM01 / COM"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-2.5 py-2 font-normal"
                />
                <datalist id="cornice-swatch-list">
                  {corniceCat.swatches.map((sw) => (
                    <option key={sw.code} value={sw.code}>
                      {isEn ? sw.nameEn : sw.nameZh}
                    </option>
                  ))}
                </datalist>
              </label>
              <label className="font-semibold text-[#3a4d45]">
                {t("面料级别", "Grade")}
                <select
                  value={fabricGrade}
                  onChange={(e) => setFabricGrade(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-2 py-2 font-normal"
                >
                  {FABRIC_PRICE_GRADES.map((g) => (
                    <option key={g.grade} value={g.grade}>
                      {g.grade} ({g.multiplier}×)
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Craft Options */}
            <div className="grid grid-cols-2 gap-2">
              <label className="font-semibold text-[#3a4d45]">
                {t("安装方式", "Mount Type")}
                <select
                  value={mountType}
                  onChange={(e) => setMountType(e.target.value as CorniceMountType)}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-2 py-2 font-normal"
                >
                  {CORNICE_MOUNT_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {isEn ? m.en : m.zh}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-semibold text-[#3a4d45]">
                {t("装饰滚边 / 铆钉工艺", "Trim / Edge Detail")}
                <select
                  value={trimType}
                  onChange={(e) => setTrimType(e.target.value as CorniceTrimType)}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-2 py-2 font-normal"
                >
                  {CORNICE_TRIM_OPTIONS.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {isEn ? tr.en : tr.zh}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#e3eae6] bg-[#fafbfa] px-3 py-2.5">
              <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-[#143e34]">
                <input
                  type="checkbox"
                  checked={topType === "solid_dust_board"}
                  onChange={(e) => setTopType(e.target.checked ? "solid_dust_board" : "open_top")}
                  className="accent-[#143e34]"
                />
                <span>{t("实木防尘顶板 (标配)", "Solid Dust Board")}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-[#8c6115]">
                <input
                  type="checkbox"
                  checked={ledChannel}
                  onChange={(e) => setLedChannel(e.target.checked)}
                  className="accent-[#143e34]"
                />
                <span>✨ {t("预留 LED 氛围灯槽 (+$65)", "Hidden LED Cove (+$65)")}</span>
              </label>
            </div>

            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("特别说明（左右不对称、撞色色号、石膏线避让、墙体说明）", "Special notes (crown molding, contrast trim code, wall studs...)")}
              className="w-full rounded-lg border border-[#d6ddd9] px-3 py-2"
            />

            {quote.errors.length > 0 && (
              <div className="rounded-xl border border-[#e7b7ab] bg-[#fdf0ec] p-3 font-semibold text-[#95392e]">
                ⚠ {quote.errors.join(" ")}
              </div>
            )}
            {quote.warnings.length > 0 && (
              <div className="space-y-1 rounded-xl border border-[#ead39c] bg-[#fff9eb] p-3 text-[11px] font-semibold text-[#7a5814]">
                {quote.warnings.map((w, i) => (
                  <div key={i}>💡 {w}</div>
                ))}
              </div>
            )}
          </section>

          {/* Right: Live Parametric Drawings + Production Intelligence + Quote (7 cols) */}
          <section className="space-y-4 lg:col-span-7 print:col-span-12">
            <div className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-xl text-[#143e34]">
                  3. {t("实时参数化生产图纸（正视图 + 侧剖面图）", "Live Parametric Production Drawings")}
                </h2>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-bold print:hidden">
                  <button type="button" onClick={() => window.print()} className="rounded-lg border border-[#d6ddd9] px-2.5 py-1 text-[#143e34] hover:bg-[#f2f6f4]">
                    🖨 {t("打印 PDF", "Print PDF")}
                  </button>
                  <button type="button" onClick={() => void copyFactoryPo()} className="rounded-lg border border-[#143e34] bg-[#eef5f1] px-2.5 py-1 text-[#143e34]">
                    🏭 {t("复制工厂加工单", "Copy Factory PO")}
                  </button>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-12">
                <div
                  className="overflow-hidden rounded-xl border border-[#dce4df] bg-white md:col-span-8"
                  dangerouslySetInnerHTML={{ __html: frontSvg }}
                />
                <div
                  className="overflow-hidden rounded-xl border border-[#dce4df] bg-white md:col-span-4"
                  dangerouslySetInnerHTML={{ __html: sideSvg }}
                />
              </div>

              {/* Production Intelligence Strip */}
              <div className="mt-4 grid gap-2.5 text-xs sm:grid-cols-4">
                <div className="rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-3">
                  <div className="text-[10px] font-bold text-[#64736c]">{t("内部净深 / 适配", "Inside Clear Depth")}</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-[#143e34]">{quote.insideClearDepth}&quot;</div>
                  <div className="text-[10px] text-[#356351]">{isEn ? quote.clearanceFitEn : quote.clearanceFitZh}</div>
                </div>
                <div className="rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-3">
                  <div className="text-[10px] font-bold text-[#64736c]">{t("分段拼接方案", "Splice Plan")}</div>
                  <div className={`mt-0.5 text-base font-bold ${quote.splicePieces > 1 ? "text-[#b45439]" : "text-[#143e34]"}`}>
                    {quote.splicePieces === 1 ? t("整支一体", "1-Piece Solid") : t(`${quote.splicePieces} 段拼接`, `${quote.splicePieces}-Piece Splice`)}
                  </div>
                  <div className="text-[10px] text-[#64736c]">
                    {quote.splicePieces > 1 ? t("含隐藏加固连接铁片", "Incl. steel joiners") : t("≤ 96\" 无需拼接", "≤ 96\" single span")}
                  </div>
                </div>
                <div className="rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-3">
                  <div className="text-[10px] font-bold text-[#64736c]">{t("预计用布量 (54\")", "Est. Fabric (54\")")}</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-[#143e34]">{quote.railroadedYards} yd</div>
                  <div className="text-[10px] text-[#64736c]">
                    {t(`横裁 ${quote.railroadedYards}yd · 竖裁 ${quote.upRollYards}yd`, `RR ${quote.railroadedYards}yd · Up ${quote.upRollYards}yd`)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-3">
                  <div className="text-[10px] font-bold text-[#64736c]">{t("标配安装角码", "L-Brackets")}</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-[#143e34]">{quote.bracketCount} {t("个", "pcs")}</div>
                  <div className="text-[10px] text-[#64736c]">{t("每 30\" 配 1 个加厚码", "1 bracket per 30\"")}</div>
                </div>
              </div>

              {/* Price & Add to Schedule Bar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#c99d46] bg-[#fffdf7] p-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-2xl font-bold text-[#143e34]">
                      {quote.errors.length
                        ? t("请修正尺寸", "Fix Dimensions")
                        : orderPrefix === "WH"
                          ? `$${quote.lineWholesale.toFixed(2)}`
                          : `$${quote.lineRetail.toFixed(2)}`}
                    </span>
                    <span className="rounded-full bg-[#eef5f1] px-2.5 py-0.5 text-[10px] font-bold text-[#143e34]">
                      {orderPrefix === "WH"
                        ? t(`批发单价 $${quote.unitWholesale.toFixed(2)} (${discountPercent}% off)`, `WH Unit $${quote.unitWholesale.toFixed(2)}`)
                        : t(`零售单价 $${quote.unitRetail.toFixed(2)}`, `Retail Unit $${quote.unitRetail.toFixed(2)}`)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#64736c]">
                    {t(
                      `基础 $${quote.basePrice.toFixed(0)} × 高度 ${quote.heightFactor} × 款式 ${quote.shapeFactor} × 深度 ${quote.depthFactor} × 级别 ${quote.gradeFactor}${quote.trimAddOn ? ` + 工艺 $${quote.trimAddOn}` : ""}${quote.ledAddOn ? ` + LED $${quote.ledAddOn}` : ""}`,
                      `Base $${quote.basePrice.toFixed(0)} × H ${quote.heightFactor} × Shape ${quote.shapeFactor} × D ${quote.depthFactor} × Grade ${quote.gradeFactor}`,
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <select
                    value={orderPrefix}
                    onChange={(e) => {
                      const next = e.target.value as "SO" | "WH";
                      setOrderPrefix(next);
                      if (next === "WH" && discountPercent === 0) setDiscountPercent(20);
                    }}
                    className="rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-2 text-xs font-bold text-[#143e34]"
                  >
                    <option value="SO">{t("零售价 SO", "Retail SO")}</option>
                    <option value="WH">{t("批发价 WH", "Wholesale WH")}</option>
                  </select>
                  {orderPrefix === "WH" && (
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={discountPercent}
                      onChange={(e) => setDiscountPercent(Math.min(60, Math.max(0, Number(e.target.value) || 0)))}
                      title={t("批发折扣 %", "Wholesale Discount %")}
                      className="w-16 rounded-lg border border-[#d6ddd9] bg-white px-2 py-2 text-xs font-mono"
                    />
                  )}
                  <button
                    type="button"
                    onClick={addCurrentToSchedule}
                    className="rounded-xl bg-[#143e34] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e5749]"
                  >
                    + {t("加入多窗位清单", "Add to Schedule")}
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Step 4: Multi-Window Cornice Schedule + Direct Push to Cloud D1 ERP Order */}
        <section className="space-y-4 rounded-2xl border border-[#ded9ce] bg-white p-5 text-xs shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl text-[#143e34]">
                4. {t(`多窗位窗帘盒清单汇总 (${schedule.length} 项)`, `Multi-Window Cornice Schedule (${schedule.length})`)}
              </h2>
              <p className="mt-0.5 text-[11px] text-[#64736c]">
                {t(
                  "可连续添加整屋多扇窗帘盒，汇总后一键写入云端 ERP 正式订单（自动支持零售/批发 Invoice 客户签字与多工厂拆单）。",
                  "Combine multiple rooms, then push directly into a real D1 ERP order for e-signature & multi-factory dispatch.",
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 print:hidden">
              <button type="button" onClick={exportCsv} className="rounded-lg border border-[#d6ddd9] px-3 py-1.5 font-semibold text-[#143e34] hover:bg-[#f2f6f4]">
                ⬇ {t("导出 Excel CSV", "Export CSV")}
              </button>
              <button type="button" onClick={() => void copyFactoryPo()} className="rounded-lg border border-[#143e34] bg-[#eef5f1] px-3 py-1.5 font-bold text-[#143e34]">
                🏭 {t("复制全清单工厂加工单", "Copy Full Factory PO")}
              </button>
              {schedule.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSchedule([])}
                  className="rounded-lg border border-[#e7b7ab] px-3 py-1.5 font-semibold text-[#a53b2a]"
                >
                  {t("清空清单", "Clear")}
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#e4eae6]">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e4eae6] bg-[#f8faf8] text-[10px] uppercase text-[#64736c]">
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">{t("房间", "Room")}</th>
                  <th className="px-3 py-2.5">{t("款式与造型参数", "Style & Shape")}</th>
                  <th className="px-3 py-2.5">{t("尺寸 W×H×D", "W×H×D")}</th>
                  <th className="px-3 py-2.5">{t("面料与工艺", "Fabric & Craft")}</th>
                  <th className="px-3 py-2.5">{t("拼接 / 角码 / 用布", "Production")}</th>
                  <th className="px-3 py-2.5 text-right">{t("数量", "Qty")}</th>
                  <th className="px-3 py-2.5 text-right">{t("金额 (USD)", "Total")}</th>
                  <th className="px-3 py-2.5 text-right print:hidden">{t("操作", "Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {evaluatedSchedule.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-6 text-center text-[#6d7b75]">
                      {t(
                        "尚未加入多窗位清单：可直接点上方「+ 加入多窗位清单」，或直接点击下方按钮将当前正在配置的窗帘盒写入云端订单。",
                        "No items added yet — click '+ Add to Schedule' above, or push the current cornice directly to a cloud order below.",
                      )}
                    </td>
                  </tr>
                ) : (
                  evaluatedSchedule.map(({ row, result }, idx) => {
                    const meta = CORNICE_STYLES.find((s) => s.key === row.spec.style) || CORNICE_STYLES[0];
                    const trim = CORNICE_TRIM_OPTIONS.find((x) => x.id === row.spec.trimType);
                    return (
                      <tr key={row.id}>
                        <td className="px-3 py-2.5 font-mono text-[#7c8a84]">{idx + 1}</td>
                        <td className="px-3 py-2.5 font-bold text-[#143e34]">{row.room}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold">{meta.key} ({meta.zh})</div>
                          <div className="text-[10px] text-[#64736c]">{formatShapeSummary(row.spec.style, row.spec.shapeValues, isEn)}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {row.spec.width}&quot; × {row.spec.height}&quot; × {row.spec.depth}&quot;
                          <div className="text-[10px] text-[#64736c]">{t(`净深 ${result.insideClearDepth}"`, `Clear ${result.insideClearDepth}"`)}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div>{row.spec.fabricCode || "TBD"} {row.spec.fabricGrade ? `[${row.spec.fabricGrade}]` : ""}</div>
                          <div className="text-[10px] text-[#64736c]">
                            {trim?.id !== "none" ? (isEn ? trim?.en : trim?.zh) : t("标配包布", "Clean Edge")}
                            {row.spec.ledChannel ? " · ✨LED" : ""}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-[11px]">
                          <span className={result.splicePieces > 1 ? "font-bold text-[#b45439]" : "text-[#143e34]"}>
                            {result.splicePieces > 1 ? t(`${result.splicePieces}段拼接`, `${result.splicePieces}-Pc`) : t("整支", "1-Pc")}
                          </span>
                          {" · "}
                          {result.bracketCount} {t("码", "brk")} · {result.railroadedYards}yd
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{row.spec.qty}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-[#143e34]">
                          ${(orderPrefix === "WH" ? result.lineWholesale : result.lineRetail).toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-right print:hidden">
                          <button
                            type="button"
                            onClick={() => setSchedule((prev) => prev.filter((x) => x.id !== row.id))}
                            className="text-[11px] font-semibold text-[#a53b2a] hover:underline"
                          >
                            {t("删除", "Del")}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Direct Cloud D1 ERP Order Sync Bar */}
          <div className="rounded-xl border border-[#cfe0d7] bg-[#f4faf6] p-4 print:hidden">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="grid flex-1 gap-2.5 sm:grid-cols-3">
                <label className="font-semibold text-[#143e34]">
                  {t("写入目标云端订单", "Target Cloud ERP Order")}
                  <select
                    value={targetOrderNumber}
                    onChange={(e) => setTargetOrderNumber(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#c7d6ce] bg-white px-2.5 py-2 text-xs font-normal"
                  >
                    <option value="__new__">
                      + {t(`新建${orderPrefix === "WH" ? "批发单 (WH)" : "零售单 (SO)"}`, `Create New ${orderPrefix} Order`)}
                    </option>
                    {existingOrders.map((o) => (
                      <option key={o.id} value={o.orderNumber}>
                        #{o.externalPrefix ? `${o.externalPrefix}-` : ""}
                        {o.orderNumber} · {o.customerCompany || o.customerName} ({o.projectName || "—"})
                      </option>
                    ))}
                  </select>
                </label>
                {targetOrderNumber === "__new__" && (
                  <>
                    <label className="font-semibold text-[#143e34]">
                      {t("项目名称 / Sidemark", "Project / Sidemark")}
                      <input
                        value={sidemark}
                        onChange={(e) => setSidemark(e.target.value)}
                        placeholder={t("例：IRVINE CORNICE", "Project tag")}
                        className="mt-1 w-full rounded-lg border border-[#c7d6ce] bg-white px-2.5 py-2 text-xs font-normal"
                      />
                    </label>
                    <label className="font-semibold text-[#143e34]">
                      {t("安装地址（选填）", "Site Address")}
                      <input
                        value={projectAddress}
                        onChange={(e) => setProjectAddress(e.target.value)}
                        placeholder="Street, City, CA"
                        className="mt-1 w-full rounded-lg border border-[#c7d6ce] bg-white px-2.5 py-2 text-xs font-normal"
                      />
                    </label>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="text-right">
                  <div className="text-[10px] font-bold text-[#4f685d]">
                    {t(`共 ${scheduleTotals.count} 套 · ${scheduleTotals.brackets} 角码 · ≈${scheduleTotals.yards} yd`, `${scheduleTotals.count} units · ${scheduleTotals.brackets} brackets`)}
                  </div>
                  <div className="font-serif text-xl font-bold text-[#143e34]">
                    ${(orderPrefix === "WH" ? scheduleTotals.wholesale : scheduleTotals.retail).toFixed(2)}
                  </div>
                </div>
                {signedIn ? (
                  <button
                    type="button"
                    disabled={pushingOrder}
                    onClick={() => void pushToCloudErpOrder()}
                    className="rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#1e5749] disabled:opacity-50"
                  >
                    {pushingOrder
                      ? t("写入云端中…", "Saving to D1…")
                      : t("☁️ 一键写入云端 ERP 订单", "☁️ Save to Cloud ERP Order")}
                  </button>
                ) : (
                  <Link href="/login" className="rounded-xl bg-[#d6aa58] px-4 py-2.5 text-xs font-bold text-[#143e34]">
                    {t("登录员工账号后一键转订单 →", "Sign In to Save to ERP →")}
                  </Link>
                )}
              </div>
            </div>

            {pushedResult && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#b4dac4] bg-white px-4 py-3 text-xs text-[#143e34]">
                <div>
                  <div className="font-bold">
                    ✓ {t(`已写入云端订单 #${pushedResult.prefix}-${pushedResult.orderNumber}（${pushedResult.count} 条窗帘盒）`, `Saved ${pushedResult.count} cornice items to #${pushedResult.prefix}-${pushedResult.orderNumber}`)}
                  </div>
                  {pushedResult.sigUrl && <div className="mt-0.5 font-mono text-[11px] text-[#17603f]">{pushedResult.sigUrl}</div>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void generateSigLinkForPushed()}
                    className="rounded-lg bg-[#143e34] px-3 py-1.5 text-[11px] font-bold text-white"
                  >
                    ✍️ {t("生成并复制客户签字链接", "Copy E-Sign Link")}
                  </button>
                  <Link
                    href={`/orders/${encodeURIComponent(pushedResult.orderNumber)}`}
                    className="rounded-lg border border-[#143e34] px-3 py-1.5 text-[11px] font-bold text-[#143e34]"
                  >
                    {t("打开订单与多工厂拆单 →", "Open Order →")}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-[#143e34] px-5 py-3 text-xs font-semibold text-white shadow-2xl print:hidden">
          ✓ {toast}
        </div>
      )}
    </main>
  );
}
