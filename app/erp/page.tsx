"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Z_SERIES_CATALOG, zSeriesWholesalePrice } from "@/app/z-series-data";
import { VisualFabricGallery } from "@/components/VisualFabricGallery";
import { CompanyBookkeepingPage } from "@/lib/smart-agent-workspace";
import {
  buildChinaFactoryPoText,
  buildQuickBooksCsv,
  getZSeriesSwatchImage,
  TECHNICAL_RESOURCES,
  type PortalLocale,
} from "@/lib/us-storefront-catalog";

type AppRole = "owner" | "sales" | "factory" | "installer" | "customer";
type ErpTab = "today" | "orders" | "catalog" | "supply" | "finance";
type OrderDrawerTab = "overview" | "measure" | "quote" | "factory" | "shipping" | "install";

type CurrentUser = {
  id: number;
  displayName: string;
  email: string;
  role: AppRole;
  preferredLocale: PortalLocale;
};

type D1Order = {
  id: number;
  orderNumber: string;
  externalPrefix?: string;
  customerId: number;
  customerCompany?: string;
  customerName?: string;
  projectName?: string;
  projectAddress?: string;
  status: string;
  paymentStatus: string;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  createdAt: string;
  updatedAt: string;
};

type D1Customer = {
  id: number;
  customerNumber: string;
  displayName: string;
  companyName?: string;
  customerType: string;
  email?: string;
  phone?: string;
};

type D1Invoice = {
  id: number;
  orderNumber: string;
  invoiceNumber: string;
  customerEmail: string;
  projectName: string;
  wholesaleTotal: number;
  paymentStatus: string;
  amountPaid: number;
  confirmedAt?: string;
  signatureRequest?: { status: string; signedAt?: string } | null;
};

type MarginEntry = {
  id: string;
  date: string;
  invoiceNumber: string;
  customer: string;
  sidemark: string;
  revenue: number;
  paid: number;
  factoryCost: number;
  freightDuty: number;
  installCost: number;
  commission: number;
  commissionRecipient: string;
};

type StorefrontLead = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  preferredDate?: string;
  notes?: string;
  createdAt?: string;
};

type TradeSubmittedOrder = {
  id: string;
  dealerCompany: string;
  sidemark: string;
  shippingMode: "air" | "ocean";
  wholesaleTotal: number;
  windowCount: number;
  createdAt: string;
};

type ShipmentEntry = {
  id: string;
  trackingNumber: string;
  carrier: "DHL Express" | "Ocean Freight" | "UPS";
  sender: string;
  sidemark: string;
  eta: string;
  dutyPaid: boolean;
  received: boolean;
};

const RECEIVING_CHECKLIST = [
  { id: "handles", zh: "无绳卷帘/罗马帘：逐套核对透明下拉手柄（Pull-down Handles）是否齐全", en: "Cordless shades: Verify clear pull-down handles included for every unit" },
  { id: "motors", zh: "电动订单：核对 AOK/NOVO 电机、遥控器、充电线及太阳能板数量", en: "Motorized orders: Verify AOK/NOVO motors, remotes, chargers & solar panels" },
  { id: "tracks", zh: "布艺/梦幻帘：核对轨道拼接件、滑轮（Runners）、挂钩与安装角码", en: "Drapery/Sheer Vertical: Verify track splicers, runners, hooks & brackets" },
  { id: "sidemark", zh: "外箱标签：核对每箱 Sidemark、房间名及数量，破损当场拍照留证", en: "Box labels: Verify Sidemark, room tags & unit counts; photograph any damage" },
];

export default function UnifiedStaffErpPage() {
  const [lang, setLang] = useState<PortalLocale>("zh-CN");
  const isZh = lang === "zh-CN";
  const t = (zh: string, en: string) => (isZh ? zh : en);

  const [tab, setTab] = useState<ErpTab>("today");
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [orders, setOrders] = useState<D1Order[]>([]);
  const [customers, setCustomers] = useState<D1Customer[]>([]);
  const [invoices, setInvoices] = useState<D1Invoice[]>([]);
  const [fabricCount, setFabricCount] = useState<number | null>(null);

  const [orderSearch, setOrderSearch] = useState("");
  const [orderPayFilter, setOrderPayFilter] = useState<"all" | "unpaid" | "paid">("all");
  const [selectedOrder, setSelectedOrder] = useState<D1Order | null>(null);
  const [drawerTab, setDrawerTab] = useState<OrderDrawerTab>("overview");

  // New Order Modal (writes straight to D1 /api/v4/orders)
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [newOrderForm, setNewOrderForm] = useState({ customerId: "", projectName: "", projectAddress: "", externalPrefix: "SO" });
  const [creatingOrder, setCreatingOrder] = useState(false);

  // Price Explorer state (800-SKU Z-Series vs 110 Visual Fabrics)
  const [catalogView, setCatalogView] = useState<"z-series" | "visual-110">("z-series");
  const [skuSearch, setSkuSearch] = useState("");
  const [explorerW, setExplorerW] = useState(48);
  const [explorerH, setExplorerH] = useState(64);
  const [explorerDiscount, setExplorerDiscount] = useState(20);

  // Receiving Checklist & DHL / Ocean Shipment Tracker
  const [checkedParts, setCheckedParts] = useState<Record<string, boolean>>({});
  const [shipments, setShipments] = useState<ShipmentEntry[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("braun-erp-shipments-v1") || "[]");
    } catch {
      return [];
    }
  });
  const [shipForm, setShipForm] = useState({
    trackingNumber: "",
    carrier: "DHL Express" as ShipmentEntry["carrier"],
    sender: "GUANGZHOU ZHENP",
    sidemark: "",
    eta: "",
  });

  // Submitted Trade Portal Orders
  const [tradeOrders] = useState<TradeSubmittedOrder[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("braun-trade-orders-v1") || "[]");
    } catch {
      return [];
    }
  });

  // Finance sub-view: margin ledger vs company bookkeeping
  const [financeView, setFinanceView] = useState<"margin" | "invoices" | "bookkeeping">("margin");
  const [margins, setMargins] = useState<MarginEntry[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("braun-erp-margins-v1") || "[]");
    } catch {
      return [];
    }
  });
  const [marginForm, setMarginForm] = useState({
    invoiceNumber: "",
    customer: "",
    sidemark: "",
    revenue: "",
    paid: "",
    factoryCost: "",
    freightDuty: "",
    installCost: "",
    commission: "",
    commissionRecipient: "",
  });

  // Storefront Leads (Measure bookings + Swatch requests)
  const [leads] = useState<{ measures: StorefrontLead[]; swatches: StorefrontLead[] }>(() => {
    if (typeof window === "undefined") return { measures: [], swatches: [] };
    try {
      const m = JSON.parse(localStorage.getItem("braun-measure-bookings-v1") || "[]");
      const s = JSON.parse(localStorage.getItem("braun-swatch-requests-v1") || "[]");
      return { measures: Array.isArray(m) ? m : [], swatches: Array.isArray(s) ? s : [] };
    } catch {
      return { measures: [], swatches: [] };
    }
  });

  const [toast, setToast] = useState("");
  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  };

  useEffect(() => {
    fetch("/api/v4/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user) {
          setUser({
            id: data.user.id,
            displayName: data.user.displayName || data.user.username || data.user.email,
            email: data.user.email,
            role: data.user.role,
            preferredLocale: data.user.preferredLocale === "en" ? "en" : "zh-CN",
          });
          setLang(data.user.preferredLocale === "en" ? "en" : "zh-CN");
          // Load live D1 datasets in parallel
          void Promise.all([
            fetch("/api/v4/orders?pageSize=100", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (Array.isArray(d?.orders)) setOrders(d.orders);
              }),
            fetch("/api/v4/customers?pageSize=100", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (Array.isArray(d?.customers)) setCustomers(d.customers);
              }),
            fetch("/api/v4/invoices", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (Array.isArray(d?.invoices)) setInvoices(d.invoices);
              }),
            fetch("/api/v4/fabrics", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (Array.isArray(d?.fabrics)) setFabricCount(d.fabrics.length);
              }),
          ]).catch(() => {});
        }
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const kpis = useMemo(() => {
    const totalRevenue = orders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    const totalBalance = orders.reduce((s, o) => s + Math.max(0, Number(o.balanceDue || 0)), 0);
    const unpaidCount = orders.filter((o) => Number(o.balanceDue || 0) > 0.01).length;
    const pendingSigs = invoices.filter((i) => i.signatureRequest?.status === "pending" || i.signatureRequest?.status === "viewed").length;
    return { totalRevenue, totalBalance, unpaidCount, pendingSigs };
  }, [orders, invoices]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderPayFilter === "unpaid" && Number(o.balanceDue || 0) <= 0.01) return false;
      if (orderPayFilter === "paid" && Number(o.balanceDue || 0) > 0.01) return false;
      if (!q) return true;
      return `${o.orderNumber} ${o.customerCompany || ""} ${o.customerName || ""} ${o.projectName || ""} ${o.projectAddress || ""} ${o.status}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, orderSearch, orderPayFilter]);

  const filteredZSeries = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    const list = q
      ? Z_SERIES_CATALOG.filter((item) =>
          `${item.fabricCode} ${item.fabricSeriesZh} ${item.fabricSeriesEn} ${item.descriptionZh} ${item.descriptionEn} ${item.productCode} ${item.systemZh} ${item.systemEn}`
            .toLowerCase()
            .includes(q),
        )
      : Z_SERIES_CATALOG;
    return list.slice(0, 40);
  }, [skuSearch]);

  const areaSqM = Math.max(1, Math.round(explorerW * explorerH * 0.00064516 * 1000) / 1000);

  const createD1Order = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrderForm.customerId) {
      notify(t("请先选择客户", "Please select a customer"));
      return;
    }
    setCreatingOrder(true);
    try {
      const res = await fetch("/api/v4/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: Number(newOrderForm.customerId),
          projectName: newOrderForm.projectName,
          projectAddress: newOrderForm.projectAddress,
          externalPrefix: newOrderForm.externalPrefix,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("创建失败", "Failed to create order"));
      setNewOrderOpen(false);
      setNewOrderForm({ customerId: "", projectName: "", projectAddress: "", externalPrefix: "SO" });
      notify(t(`新订单 #${data.order?.orderNumber} 已写入云端数据库`, `Order #${data.order?.orderNumber} created in D1`));
      const refreshed = await fetch("/api/v4/orders?pageSize=100", { cache: "no-store" });
      if (refreshed.ok) {
        const d = await refreshed.json();
        if (Array.isArray(d?.orders)) setOrders(d.orders);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : t("创建失败", "Error"));
    } finally {
      setCreatingOrder(false);
    }
  };

  const saveMarginEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: MarginEntry = {
      id: `MRG-${Date.now().toString().slice(-6)}`,
      date: new Date().toISOString().slice(0, 10),
      invoiceNumber: marginForm.invoiceNumber.trim() || `ORD-${Date.now().toString().slice(-5)}`,
      customer: marginForm.customer.trim(),
      sidemark: marginForm.sidemark.trim(),
      revenue: Number(marginForm.revenue) || 0,
      paid: Number(marginForm.paid) || 0,
      factoryCost: Number(marginForm.factoryCost) || 0,
      freightDuty: Number(marginForm.freightDuty) || 0,
      installCost: Number(marginForm.installCost) || 0,
      commission: Number(marginForm.commission) || 0,
      commissionRecipient: marginForm.commissionRecipient.trim() || "—",
    };
    const next = [entry, ...margins];
    setMargins(next);
    try {
      localStorage.setItem("braun-erp-margins-v1", JSON.stringify(next));
    } catch {
      // ignore
    }
    setMarginForm({
      invoiceNumber: "",
      customer: "",
      sidemark: "",
      revenue: "",
      paid: "",
      factoryCost: "",
      freightDuty: "",
      installCost: "",
      commission: "",
      commissionRecipient: "",
    });
    notify(t("单笔成本与毛利记录已保存", "Order margin entry saved"));
  };

  const exportQuickBooks = () => {
    const marginRows = margins.map((m) => ({
      date: m.date,
      invoiceNumber: m.invoiceNumber,
      customer: m.customer,
      sidemark: m.sidemark,
      revenue: m.revenue,
      paid: m.paid,
      balance: Math.max(0, m.revenue - m.paid),
      factoryCost: m.factoryCost,
      freightDuty: m.freightDuty,
      installCost: m.installCost,
      commission: m.commission,
      paymentStatus: m.paid >= m.revenue && m.revenue > 0 ? "Paid" : "Balance Due",
    }));
    const d1Rows = orders
      .filter((o) => !margins.some((m) => m.invoiceNumber === o.orderNumber))
      .map((o) => ({
        date: (o.createdAt || "").slice(0, 10),
        invoiceNumber: o.orderNumber,
        customer: o.customerCompany || o.customerName || "Customer",
        sidemark: o.projectName || "",
        revenue: Number(o.grandTotal || 0),
        paid: Number(o.amountPaid || 0),
        balance: Number(o.balanceDue || 0),
        factoryCost: 0,
        freightDuty: 0,
        installCost: 0,
        commission: 0,
        paymentStatus: o.paymentStatus || "unpaid",
      }));
    const csv = buildQuickBooksCsv([...marginRows, ...d1Rows]);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Braun-QuickBooks-Export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    notify(t("已导出 QuickBooks / 会计师 CSV 对账表", "Exported QuickBooks / CPA CSV"));
  };

  const marginSummary = useMemo(() => {
    const rev = margins.reduce((s, m) => s + m.revenue, 0);
    const cogs = margins.reduce((s, m) => s + m.factoryCost + m.freightDuty + m.installCost + m.commission, 0);
    const profit = rev - cogs;
    const lockedComm = margins.filter((m) => m.paid < m.revenue).reduce((s, m) => s + m.commission, 0);
    const releasableComm = margins.filter((m) => m.paid >= m.revenue && m.revenue > 0).reduce((s, m) => s + m.commission, 0);
    return { rev, cogs, profit, pct: rev > 0 ? (profit / rev) * 100 : 0, lockedComm, releasableComm };
  }, [margins]);

  const navItems: Array<{ key: ErpTab; zh: string; en: string; badge?: number }> = [
    { key: "today", zh: "1. 今日工作台", en: "1. Today", badge: leads.measures.length + leads.swatches.length + kpis.unpaidCount || undefined },
    { key: "orders", zh: "2. 订单中心", en: "2. Orders", badge: orders.length || undefined },
    { key: "catalog", zh: "3. 产品与价格", en: "3. Catalog & Pricing" },
    { key: "supply", zh: "4. 供应链与现场", en: "4. Supply & Field" },
    { key: "finance", zh: "5. 财务与 ERP", en: "5. Finance & ERP" },
  ];

  return (
    <div className="min-h-screen bg-[#f4f6f3] text-[#172420]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#1c4b3f] bg-[#102f28] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/" className="font-serif text-lg font-bold tracking-wider text-white">
              BRAUN ERP
            </Link>
            <span className="hidden rounded-full bg-[#d6aa58]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#ecd091] sm:inline-block">
              {t("5 大极简工作台", "5-MODULE STAFF ERP")}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Link href="/" className="rounded-lg px-2.5 py-1.5 text-[#c7dbd2] hover:bg-white/10">
              {t("公开官网", "Storefront")}
            </Link>
            <a href="/trade" className="rounded-lg px-2.5 py-1.5 text-[#c7dbd2] hover:bg-white/10">
              {t("批发门户", "Trade")}
            </a>
            <a href="/hub" className="hidden rounded-lg px-2.5 py-1.5 text-[#c7dbd2] hover:bg-white/10 sm:inline-block">
              {t("全部模块", "All 42 Modules")}
            </a>
            <button
              type="button"
              onClick={() => setLang(isZh ? "en" : "zh-CN")}
              className="rounded-lg border border-white/25 px-2.5 py-1.5 font-semibold"
            >
              {isZh ? "EN" : "中文"}
            </button>
            {user ? (
              <span className="hidden rounded-lg bg-white/10 px-3 py-1.5 text-[11px] sm:inline-block">
                {user.displayName} ({user.role})
              </span>
            ) : (
              <a href="/login" className="rounded-lg bg-[#d6aa58] px-3 py-1.5 font-bold text-[#102f28]">
                {t("登录同步云端", "Sign In D1")}
              </a>
            )}
          </div>
        </div>

        {/* 5-Module Navigation Bar */}
        <div className="border-t border-white/10 bg-[#143e34]">
          <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  tab === item.key
                    ? "bg-[#f4eee1] text-[#143e34] shadow"
                    : "text-[#cde0d8] hover:bg-white/10 hover:text-white"
                }`}
              >
                <span>{isZh ? item.zh : item.en}</span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      tab === item.key ? "bg-[#c66a48] text-white" : "bg-white/15 text-white"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        {/* Cloud Auth Status Banner */}
        {authChecked && !user && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7d4a5] bg-[#fff9eb] px-5 py-3.5 text-xs text-[#6e5114]">
            <span>
              <strong>{t("提示：", "Note:")}</strong>{" "}
              {t(
                "当前尚未登录 V4 员工账号，云端 D1 订单与账单需登录后实时读取；您仍可使用 800 规格比价器、工厂单生成器与财务毛利测算。",
                "Sign in with your V4 staff account to load live Cloudflare D1 orders, customers & invoices. Price Explorer, Factory PO & Margin tools work immediately.",
              )}
            </span>
            <a href="/login" className="rounded-lg bg-[#143e34] px-3.5 py-1.5 font-bold text-white">
              {t("立即登录 →", "Sign In →")}
            </a>
          </div>
        )}

        {/* ==================== TAB 1: TODAY ==================== */}
        {tab === "today" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs">
                <div className="text-[11px] font-semibold text-[#6d7b75]">{t("云端订单总数 (D1)", "Active Cloud Orders")}</div>
                <div className="mt-2 font-serif text-3xl text-[#143e34]">{orders.length}</div>
                <div className="mt-1 text-[11px] text-[#49866d]">{t("已关联统一数据库", "Synced via /api/v4/orders")}</div>
              </div>
              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs">
                <div className="text-[11px] font-semibold text-[#6d7b75]">{t("应收未结余额 (AR)", "Receivables Due")}</div>
                <div className="mt-2 font-serif text-3xl text-[#b45439]">${kpis.totalBalance.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                <div className="mt-1 text-[11px] text-[#9b5b47]">{t(`${kpis.unpaidCount} 笔订单待收尾款`, `${kpis.unpaidCount} orders with balance`)}</div>
              </div>
              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs">
                <div className="text-[11px] font-semibold text-[#6d7b75]">{t("官网新线索（测量+色卡）", "New Storefront Leads")}</div>
                <div className="mt-2 font-serif text-3xl text-[#143e34]">{leads.measures.length + leads.swatches.length}</div>
                <div className="mt-1 text-[11px] text-[#64736c]">{t(`${leads.measures.length} 测量预约 · ${leads.swatches.length} 色卡申请`, `${leads.measures.length} measures · ${leads.swatches.length} swatches`)}</div>
              </div>
              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs">
                <div className="text-[11px] font-semibold text-[#6d7b75]">{t("客户档案 / 待签发票", "Customers / Pending Signs")}</div>
                <div className="mt-2 font-serif text-3xl text-[#143e34]">
                  {customers.length} <span className="text-lg text-[#9b7630]">/ {kpis.pendingSigs}</span>
                </div>
                <div className="mt-1 text-[11px] text-[#64736c]">{t("点击右侧模块直达处理", "Live from D1")}</div>
              </div>
            </div>

            {/* Quick Role Actions */}
            <div className="rounded-2xl border border-[#dfe6e1] bg-white p-6 shadow-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-[#9b7630]">
                {t("高频工作直达（告别在 52 个页面中翻找）", "QUICK WORKFLOW LAUNCHERS")}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { title: t("📱 拍照画线测量", "📱 Photo-Voice Measure"), desc: t("手机/iPad 现场拍窗标尺寸", "Capture site dimensions"), href: "/photo-measure" },
                  { title: t("📅 今日现场排期", "📅 Field Today"), desc: t("查看今日测量与安装师傅任务", "Today's measure & install"), href: "/field-today" },
                  { title: t("🏭 广州工厂生产单", "🏭 Factory Work Orders"), desc: t("审批加工图与追踪发货运费", "Drawings, QC & freight"), href: "/factory-work-orders" },
                  { title: t("✦ 智能体与旧版工作台", "✦ AI Agent & Legacy"), desc: t("粘贴微信自动录单 / Excel 中心", "WeChat paste & Excel center"), href: "/workspace-legacy" },
                ].map((card) => (
                  <a
                    key={card.href}
                    href={card.href}
                    className="rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-4 transition hover:border-[#143e34] hover:bg-[#eef5f1]"
                  >
                    <div className="text-sm font-bold text-[#143e34]">{card.title}</div>
                    <div className="mt-1 text-xs text-[#64736c]">{card.desc}</div>
                  </a>
                ))}
              </div>
            </div>

            {/* Storefront Leads & Trade Portal Drafts */}
            {tradeOrders.length > 0 && (
              <div className="rounded-2xl border border-[#d6aa58]/60 bg-[#fffdf7] p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-lg text-[#143e34]">
                    ⚡ {t(`来自批发门户 (/trade) 的新提交订单 (${tradeOrders.length})`, `New Orders From Trade Portal (${tradeOrders.length})`)}
                  </h2>
                  <a href="/trade" className="text-xs font-bold text-[#9b7630] underline">
                    {t("打开批发门户 →", "Open Trade Portal →")}
                  </a>
                </div>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {tradeOrders.slice(0, 6).map((to) => (
                    <div key={to.id} className="rounded-xl border border-[#e7dcc4] bg-white p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#143e34]">{to.id}</span>
                        <span className="font-bold text-[#1c6b4e]">${Number(to.wholesaleTotal || 0).toFixed(2)}</span>
                      </div>
                      <div className="mt-1 font-semibold">{to.dealerCompany} · {to.sidemark}</div>
                      <div className="mt-0.5 text-[11px] text-[#6d7b75]">
                        {to.windowCount} {t("套", "units")} · {to.shippingMode.toUpperCase()}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMarginForm({
                            invoiceNumber: to.id,
                            customer: to.dealerCompany,
                            sidemark: to.sidemark,
                            revenue: String(to.wholesaleTotal || ""),
                            paid: "0",
                            factoryCost: "",
                            freightDuty: "",
                            installCost: "",
                            commission: "",
                            commissionRecipient: "",
                          });
                          setTab("finance");
                          setFinanceView("margin");
                          notify(t(`已将 ${to.id} 带入财务毛利核算表`, `Loaded ${to.id} into Finance Margin Ledger`));
                        }}
                        className="mt-2.5 w-full rounded-lg bg-[#eef5f1] py-1.5 font-semibold text-[#143e34] hover:bg-[#dcebe3]"
                      >
                        {t("转入财务毛利核算 →", "Send to Margin Ledger →")}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Two-column: Storefront Leads + Unpaid Receivables */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-6 shadow-xs">
                <h2 className="font-serif text-xl text-[#143e34]">{t("官网新收到的预约与色卡申请", "Incoming Storefront Leads")}</h2>
                {leads.measures.length === 0 && leads.swatches.length === 0 ? (
                  <p className="mt-3 text-xs text-[#6f7d77]">
                    {t("客户在公开官网预约上门测量或申领免费色卡后，会自动显示在这里。", "Measure bookings and free swatch requests submitted on the homepage appear here.")}
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5 text-xs">
                    {leads.measures.map((m) => (
                      <div key={m.id} className="rounded-xl border border-[#dce8e1] bg-[#f4f9f6] p-3">
                        <div className="font-bold text-[#143e34]">📐 {t("测量预约", "Measure")}: {m.name} · {m.phone}</div>
                        <div className="mt-0.5 text-[#5b6a63]">{m.address} {m.preferredDate ? `· ${m.preferredDate}` : ""}</div>
                      </div>
                    ))}
                    {leads.swatches.map((s) => (
                      <div key={s.id} className="rounded-xl border border-[#eadcc0] bg-[#fdf9ef] p-3">
                        <div className="font-bold text-[#8a6116]">🎨 {t("色卡寄样", "Swatch Kit")}: {s.name} · {s.phone}</div>
                        <div className="mt-0.5 text-[#6b5a34]">{s.address}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl text-[#143e34]">{t("待催收尾款订单", "Unpaid Balance Watchlist")}</h2>
                  <button type="button" onClick={() => setTab("orders")} className="text-xs font-bold text-[#1f5b49]">
                    {t("查看全部订单 →", "All Orders →")}
                  </button>
                </div>
                {orders.filter((o) => Number(o.balanceDue || 0) > 0).length === 0 ? (
                  <p className="mt-3 text-xs text-[#6f7d77]">
                    {t("暂无未结清云端订单（或请先登录 V4 账号）。", "No unpaid D1 orders right now (or sign in to sync).")}
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-[#edf1ee] text-xs">
                    {orders
                      .filter((o) => Number(o.balanceDue || 0) > 0)
                      .slice(0, 6)
                      .map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => {
                            setSelectedOrder(o);
                            setDrawerTab("overview");
                            setTab("orders");
                          }}
                          className="flex w-full items-center justify-between py-2.5 text-left hover:bg-[#f8faf8]"
                        >
                          <div>
                            <div className="font-bold text-[#143e34]">
                              #{o.orderNumber} · {o.customerCompany || o.customerName}
                            </div>
                            <div className="text-[11px] text-[#6d7b75]">{o.projectName || o.projectAddress || "—"}</div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-[#b45439]">${Number(o.balanceDue).toFixed(2)}</div>
                            <div className="text-[10px] text-[#84928c]">{o.paymentStatus}</div>
                          </div>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: ONE-ORDER END-TO-END ==================== */}
        {tab === "orders" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-serif text-2xl text-[#143e34]">{t("一单到底 · 云端订单中心", "Unified Cloud Orders")}</h1>
                <p className="text-xs text-[#64736c]">
                  {t("点击任意订单打开右侧 6 合 1 抽屉：客户、测量、报价签字、广州工厂、物流、安装全在同一处操作。", "Click any order for the 6-in-1 lifecycle drawer: Client, Measure, Quote, Factory PO, Logistics & Install.")}
                </p>
              </div>
              <div className="flex gap-2">
                <Link href="/customers" className="rounded-lg border border-[#d6ddd9] bg-white px-3.5 py-2 text-xs font-semibold text-[#143e34]">
                  {t("客户档案库", "Customers")}
                </Link>
                <button
                  type="button"
                  onClick={() => setNewOrderOpen(true)}
                  className="rounded-lg bg-[#143e34] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e5749]"
                >
                  + {t("新建云端订单", "New Cloud Order")}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#dfe6e1] bg-white p-3">
              <input
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder={t("搜索订单号、客户名、Sidemark、地址...", "Search order #, customer, Sidemark, address...")}
                className="min-w-[220px] flex-1 rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
              />
              {(
                [
                  ["all", t("全部", "All")],
                  ["unpaid", t("待收尾款", "Balance Due")],
                  ["paid", t("已结清", "Paid")],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setOrderPayFilter(k)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                    orderPayFilter === k ? "bg-[#143e34] text-white" : "border border-[#d6ddd9] bg-white text-[#485952]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#dfe6e1] bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e4eae6] bg-[#f8faf8] text-[10px] uppercase text-[#77857f]">
                      <th className="px-4 py-3">{t("订单号", "Order #")}</th>
                      <th className="px-4 py-3">{t("客户 / 公司", "Customer")}</th>
                      <th className="px-4 py-3">{t("项目 / 地址", "Project / Sidemark")}</th>
                      <th className="px-4 py-3">{t("状态", "Stage")}</th>
                      <th className="px-4 py-3 text-right">{t("总额", "Total")}</th>
                      <th className="px-4 py-3 text-right">{t("待收尾款", "Balance")}</th>
                      <th className="px-4 py-3 text-right">{t("操作", "Action")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf1ee]">
                    {filteredOrders.map((o) => (
                      <tr
                        key={o.id}
                        onClick={() => {
                          setSelectedOrder(o);
                          setDrawerTab("overview");
                        }}
                        className="cursor-pointer hover:bg-[#f5f9f6]"
                      >
                        <td className="px-4 py-3 font-mono font-bold text-[#143e34]">
                          {o.externalPrefix ? `${o.externalPrefix}-` : ""}
                          {o.orderNumber}
                        </td>
                        <td className="px-4 py-3 font-semibold">{o.customerCompany || o.customerName}</td>
                        <td className="px-4 py-3">
                          <div>{o.projectName || "—"}</div>
                          <div className="text-[11px] text-[#7c8a84]">{o.projectAddress || ""}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-[#e8f2ee] px-2.5 py-0.5 text-[10px] font-bold text-[#1b5a47]">
                            {o.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">${Number(o.grandTotal || 0).toFixed(2)}</td>
                        <td className={`px-4 py-3 text-right font-bold ${Number(o.balanceDue || 0) > 0 ? "text-[#b45439]" : "text-[#2c7a5b]"}`}>
                          ${Number(o.balanceDue || 0).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="font-semibold text-[#1f5b49]">{t("6 合 1 详情 →", "Open →")}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredOrders.length === 0 && (
                  <div className="p-10 text-center text-xs text-[#798781]">
                    {t("未找到匹配的云端订单。您可点击右上角“新建云端订单”或前往 /data-import 导入 Excel。", "No matching D1 orders. Create one or import via /data-import.")}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: CATALOG & PRICE EXPLORER ==================== */}
        {tab === "catalog" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-serif text-2xl text-[#143e34]">
                  {t("产品库 & 实时比价器（800 个 Z 系列规格 + D1 面料/五金）", "Catalog & Price Explorer (800 Z-Series SKUs)")}
                </h1>
                <p className="text-xs text-[#64736c]">
                  {t("借鉴 Hunter Douglas Price Explorer：输入同一窗洞尺寸，横向对比所有布料与系统的零售价与批发价。", "Compare retail and wholesale pricing across fabrics and lift systems for the exact same window size.")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <a href="/fabrics" className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2 font-semibold text-[#143e34]">
                  {t(`面料主库${fabricCount !== null ? ` (${fabricCount})` : ""}`, `Fabrics${fabricCount !== null ? ` (${fabricCount})` : ""}`)}
                </a>
                <a href="/hardware" className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2 font-semibold text-[#143e34]">
                  {t("轨道与电机五金库", "Hardware Library")}
                </a>
                <a href="/catalog" className="rounded-lg bg-[#143e34] px-3.5 py-2 font-bold text-white">
                  {t("管理产品目录", "Manage Catalog")}
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex rounded-xl border border-[#d6ddd9] bg-white p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setCatalogView("z-series")}
                  className={`rounded-lg px-3.5 py-2 ${catalogView === "z-series" ? "bg-[#143e34] text-white" : "text-[#475851]"}`}
                >
                  {t("800 个 Z 系列实时比价表", "800 Z-Series Price Explorer")}
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogView("visual-110")}
                  className={`rounded-lg px-3.5 py-2 ${catalogView === "visual-110" ? "bg-[#143e34] text-white" : "text-[#475851]"}`}
                >
                  {t("110 款卷帘/斑马帘实拍色卡", "110 Roller & Zebra Swatches")}
                </button>
              </div>
            </div>

            {catalogView === "visual-110" ? (
              <div className="overflow-hidden rounded-2xl border border-[#dfe6e1]">
                <VisualFabricGallery lang={lang} />
              </div>
            ) : (
              <>
            <div className="grid gap-3 rounded-2xl border border-[#dfe6e1] bg-white p-4 sm:grid-cols-4">
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("搜索布料号 / 颜色 / 系统", "Search Fabric / Color / System")}
                <input
                  value={skuSearch}
                  onChange={(e) => setSkuSearch(e.target.value)}
                  placeholder="BZM / 遮光 / 无绳 / TDBU / LM0001"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("试算宽度 W (英寸)", "Test Width (in)")}
                <input
                  type="number"
                  value={explorerW}
                  onChange={(e) => setExplorerW(Math.max(12, Number(e.target.value) || 48))}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("试算高度 H (英寸)", "Test Height (in)")}
                <input
                  type="number"
                  value={explorerH}
                  onChange={(e) => setExplorerH(Math.max(20, Number(e.target.value) || 64))}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <label className="text-xs font-semibold text-[#3a4d45]">
                {t("批发折扣 (%)", "Wholesale Discount (%)")}
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={explorerDiscount}
                  onChange={(e) => setExplorerDiscount(Math.min(60, Math.max(0, Number(e.target.value) || 0)))}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#dfe6e1] bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e4eae6] bg-[#f8faf8] text-[10px] uppercase text-[#77857f]">
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">{t("面料与描述", "Fabric & Description")}</th>
                      <th className="px-4 py-3">{t("系统与款式", "System & Style")}</th>
                      <th className="px-4 py-3">{t("宽高限制 (in)", "Size Limits")}</th>
                      <th className="px-4 py-3 text-right">{t(`牌价 (${areaSqM}㎡)`, `Retail (${areaSqM}㎡)`)}</th>
                      <th className="px-4 py-3 text-right">{t(`批发价 (${explorerDiscount}% Off)`, `Wholesale (${explorerDiscount}% Off)`)}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf1ee]">
                    {filteredZSeries.map((item) => {
                      const outOfRange =
                        explorerW < item.minWidth ||
                        explorerW > item.maxWidth ||
                        explorerH < item.minHeight ||
                        explorerH > item.maxHeight;
                      const estRetail = Math.round(item.retail * areaSqM * 100) / 100;
                      const estWholesale = zSeriesWholesalePrice(estRetail, explorerDiscount);
                      return (
                        <tr key={item.id} className={outOfRange ? "bg-[#fff8f6] opacity-70" : "hover:bg-[#f8faf8]"}>
                          <td className="px-4 py-2.5 font-mono font-bold text-[#143e34]">
                            <div className="flex items-center gap-2.5">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={getZSeriesSwatchImage(item.fabricCode)}
                                alt={item.fabricCode}
                                className="h-9 w-9 shrink-0 rounded-md border border-black/15 object-cover"
                              />
                              <span>{item.id}</span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="font-semibold">{isZh ? item.descriptionZh : item.descriptionEn}</div>
                            <div className="text-[11px] text-[#7c8a84]">{item.fabricSeriesZh} / {item.fabricSeriesEn}</div>
                          </td>
                          <td className="px-4 py-2.5">
                            {isZh ? `${item.systemZh} · ${item.styleZh} · ${item.constructionZh}` : `${item.systemEn} · ${item.styleEn}`}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px]">
                            W {item.minWidth}–{item.maxWidth}&quot; · H {item.minHeight}–{item.maxHeight}&quot;
                            {outOfRange && <span className="ml-1.5 text-[#b4432a]">⛔</span>}
                          </td>
                          <td className="px-4 py-2.5 text-right">${estRetail.toFixed(2)}</td>
                          <td className="px-4 py-2.5 text-right font-bold text-[#143e34]">${estWholesale.toFixed(2)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
              </>
            )}
          </div>
        )}

        {/* ==================== TAB 4: SUPPLY, FACTORY & FIELD ==================== */}
        {tab === "supply" && (
          <div className="space-y-6">
            <div className="grid gap-5 lg:grid-cols-3">
              {/* Lane 1: Measure & Design */}
              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9b7630]">
                  {t("阶段 1 · 上门测量与设计", "LANE 1 · MEASURE & DESIGN")}
                </div>
                <div className="mt-3 space-y-2.5">
                  {[
                    ["/measure", t("智能测量中心（1/16 精度）", "Smart Measure (1/16\")")],
                    ["/photo-measure", t("拍照画线语音测量", "Photo & Voice Measure")],
                    ["/room-sketch", t("房间草图与墙面立面", "Room Sketch & Elevation")],
                    ["/measure-qa", t("离场前测量 QA 质检", "Pre-Departure Measure QA")],
                    ["/design-studio", t("设计中心（面料+五金组合）", "Design Studio")],
                    ["/workflow-handoff", t("一键锁定快照流转下单", "One-Click Handoff")],
                  ].map(([href, label]) => (
                    <a
                      key={href}
                      href={href}
                      className="flex items-center justify-between rounded-xl border border-[#e7ece9] px-3.5 py-2.5 text-xs font-semibold text-[#143e34] hover:border-[#143e34] hover:bg-[#f2f7f4]"
                    >
                      <span>{label}</span>
                      <span>→</span>
                    </a>
                  ))}
                </div>
              </div>

              {/* Lane 2: Guangzhou Factory & DHL */}
              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9b7630]">
                  {t("阶段 2 · 广州工厂与跨境物流", "LANE 2 · FACTORY & DHL LOGISTICS")}
                </div>
                <div className="mt-3 space-y-2.5">
                  {[
                    ["/manufacturing-drawing", t("双语加工图制作", "Bilingual Manufacturing Drawings")],
                    ["/manufacturing-drawing-admin", t("老板审批加工图与分厂", "Drawing Approval & Assignment")],
                    ["/factory-work-orders", t("工厂生产单与海/空运费", "Factory Work Orders & Freight")],
                    ["/fulfillment-admin", t("按窗分箱、DHL 追踪与自提", "Fulfillment, DHL & Pickup")],
                    ["/shipping", t("物流运费比价与打单", "Shipping Rates & Labels")],
                  ].map(([href, label]) => (
                    <a
                      key={href}
                      href={href}
                      className="flex items-center justify-between rounded-xl border border-[#e7ece9] px-3.5 py-2.5 text-xs font-semibold text-[#143e34] hover:border-[#143e34] hover:bg-[#f2f7f4]"
                    >
                      <span>{label}</span>
                      <span>→</span>
                    </a>
                  ))}
                </div>
              </div>

              {/* Lane 3: Field Install & Aftercare */}
              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9b7630]">
                  {t("阶段 3 · 安装施工与售后保修", "LANE 3 · INSTALL & AFTERCARE")}
                </div>
                <div className="mt-3 space-y-2.5">
                  {[
                    ["/field-today", t("安装师傅今日任务单", "Installer Field Today")],
                    ["/installations", t("团队安装排期中心", "Installation Scheduling")],
                    ["/installation-evidence", t("完工拍照与双语验收 PDF", "Completion Photos & PDF")],
                    ["/field-offline", t("离线现场施工包", "Offline Job Packages")],
                    ["/service-admin", t("售后维修、补件与保修管理", "Warranty & Service Admin")],
                  ].map(([href, label]) => (
                    <a
                      key={href}
                      href={href}
                      className="flex items-center justify-between rounded-xl border border-[#e7ece9] px-3.5 py-2.5 text-xs font-semibold text-[#143e34] hover:border-[#143e34] hover:bg-[#f2f7f4]"
                    >
                      <span>{label}</span>
                      <span>→</span>
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {/* Live DHL Express & Ocean Shipment Tracker */}
            <div className="rounded-2xl border border-[#dfe6e1] bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl text-[#143e34]">
                    {t("DHL 空运 / 海运在途包裹追踪台", "Live DHL Express & Ocean Freight Tracker")}
                  </h2>
                  <p className="text-xs text-[#64736c]">
                    {t("录入广州发货单号，一键跳 DHL 官网查实时派送，到仓后一键复制中/英文取货通知发给客户。", "Track Guangzhou shipments, check live DHL status, and copy arrival notifications in 1 click.")}
                  </p>
                </div>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!shipForm.trackingNumber.trim()) return;
                  const item: ShipmentEntry = {
                    id: `SHP-${Date.now().toString().slice(-6)}`,
                    trackingNumber: shipForm.trackingNumber.trim(),
                    carrier: shipForm.carrier,
                    sender: shipForm.sender.trim() || "GUANGZHOU ZHENP",
                    sidemark: shipForm.sidemark.trim() || "—",
                    eta: shipForm.eta || "TBD",
                    dutyPaid: false,
                    received: false,
                  };
                  const next = [item, ...shipments];
                  setShipments(next);
                  try {
                    localStorage.setItem("braun-erp-shipments-v1", JSON.stringify(next));
                  } catch {
                    // ignore
                  }
                  setShipForm({ trackingNumber: "", carrier: "DHL Express", sender: "GUANGZHOU ZHENP", sidemark: "", eta: "" });
                  notify(t(`运单 ${item.trackingNumber} 已加入追踪台`, `Added tracking #${item.trackingNumber}`));
                }}
                className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6"
              >
                <input
                  required
                  value={shipForm.trackingNumber}
                  onChange={(e) => setShipForm({ ...shipForm, trackingNumber: e.target.value })}
                  placeholder={t("DHL / 海运单号 *", "Tracking # *")}
                  className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                />
                <select
                  value={shipForm.carrier}
                  onChange={(e) => setShipForm({ ...shipForm, carrier: e.target.value as ShipmentEntry["carrier"] })}
                  className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2 text-xs"
                >
                  <option value="DHL Express">DHL Express</option>
                  <option value="Ocean Freight">Ocean Freight</option>
                  <option value="UPS">UPS</option>
                </select>
                <input
                  value={shipForm.sender}
                  onChange={(e) => setShipForm({ ...shipForm, sender: e.target.value })}
                  placeholder={t("发货工厂", "Factory / Sender")}
                  className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                />
                <input
                  value={shipForm.sidemark}
                  onChange={(e) => setShipForm({ ...shipForm, sidemark: e.target.value })}
                  placeholder={t("对应客户 / Sidemark", "Client / Sidemark")}
                  className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                />
                <input
                  type="date"
                  value={shipForm.eta}
                  onChange={(e) => setShipForm({ ...shipForm, eta: e.target.value })}
                  className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                />
                <button type="submit" className="rounded-lg bg-[#143e34] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e5749]">
                  + {t("添加包裹", "Add Shipment")}
                </button>
              </form>

              {shipments.length > 0 && (
                <div className="mt-4 divide-y divide-[#edf1ee] text-xs">
                  {shipments.map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <span className="font-mono font-bold text-[#143e34]">{s.trackingNumber}</span>
                        <span className="ml-2 rounded bg-[#edf3ef] px-2 py-0.5 text-[10px] font-semibold text-[#1c5748]">{s.carrier}</span>
                        <div className="mt-0.5 text-[11px] text-[#64736c]">
                          {s.sidemark} · {s.sender} · ETA: {s.eta}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {s.carrier === "DHL Express" && (
                          <a
                            href={`https://www.dhl.com/us-en/home/tracking.html?tracking-id=${encodeURIComponent(s.trackingNumber)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-[#d6ddd9] px-2.5 py-1 text-[11px] font-semibold text-[#143e34]"
                          >
                            DHL 查件 ↗
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const msg = `Hi! Good news — your order (${s.sidemark}, Tracking #${s.trackingNumber}) has arrived at our Ontario warehouse (2115 S. Hellman Ave, Unit E) and passed QC. Pickup hours are 10:00 AM – 5:00 PM. Please let us know when you'd like to pick up or schedule installation!`;
                            await navigator.clipboard.writeText(msg);
                            notify(t("英文到货取货通知已复制，可直接发短信！", "Arrival pickup SMS copied!"));
                          }}
                          className="rounded-lg bg-[#fdf8ec] px-2.5 py-1 text-[11px] font-semibold text-[#8c6419]"
                        >
                          📋 {t("复制到货通知", "Copy Pickup SMS")}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = shipments.map((x) => (x.id === s.id ? { ...x, received: !x.received } : x));
                            setShipments(next);
                            localStorage.setItem("braun-erp-shipments-v1", JSON.stringify(next));
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            s.received ? "bg-[#e4f3eb] text-[#196347]" : "bg-[#f2f5f3] text-[#45564f]"
                          }`}
                        >
                          {s.received ? t("已签收 ✓", "Received ✓") : t("标记已到仓", "Mark Received")}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Warehouse Receiving Anti-Missing Checklist */}
            <div className="rounded-2xl border border-[#dfe6e1] bg-white p-6 shadow-xs">
              <div className="mb-5 border-b border-[#edf1ee] pb-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9b7630]">
                  {t("现场实用工具与原厂说明书（一键打开）", "FIELD TOOLS & MOTOR MANUALS")}
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <a href={TECHNICAL_RESOURCES.corniceApp} target="_blank" rel="noreferrer" className="rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-3 py-2 font-semibold text-[#143e34] hover:bg-[#eaf3ee]">
                    📐 {t("窗帘盒出图报价器 ↗", "Cornice Drawing Studio ↗")}
                  </a>
                  <a href={TECHNICAL_RESOURCES.orderConverterApp} target="_blank" rel="noreferrer" className="rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-3 py-2 font-semibold text-[#143e34] hover:bg-[#eaf3ee]">
                    ⚡ {t("2026 Excel 订单转换器 ↗", "2026 Order Form Converter ↗")}
                  </a>
                  <a href={TECHNICAL_RESOURCES.aokMotorManualPdf} target="_blank" rel="noreferrer" className="rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-3 py-2 font-semibold text-[#143e34] hover:bg-[#eaf3ee]">
                    📘 {t("AOK 电机遥控器说明书 (PDF) ↗", "AOK RF Motor Manual (PDF) ↗")}
                  </a>
                  <a href={TECHNICAL_RESOURCES.smartHubManualPdf} target="_blank" rel="noreferrer" className="rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-3 py-2 font-semibold text-[#143e34] hover:bg-[#eaf3ee]">
                    📶 {t("Alexa 智能网关中英文说明书 (PDF) ↗", "Smart Hub Bilingual Manual (PDF) ↗")}
                  </a>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl text-[#143e34]">
                    {t("安大略仓库到货防漏件清点清单", "Ontario Warehouse Receiving QC Checklist")}
                  </h2>
                  <p className="text-xs text-[#64736c]">
                    {t("每批 DHL / 海运包裹到仓通知客户取货或出门安装前逐项打勾，杜绝漏发下拉手柄、滑轮或太阳能板。", "Verify before pickup notification or installer dispatch to eliminate missing handles, runners, or solar panels.")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckedParts({})}
                  className="rounded-lg border border-[#d6ddd9] px-3 py-1.5 text-xs font-semibold text-[#586761]"
                >
                  {t("重置本批清单", "Reset Checklist")}
                </button>
              </div>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {RECEIVING_CHECKLIST.map((item) => (
                  <label
                    key={item.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-xs transition ${
                      checkedParts[item.id]
                        ? "border-[#2c7a5b] bg-[#ebf6f0] text-[#154c37]"
                        : "border-[#e3eae6] bg-[#fafbfa] text-[#31453e]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checkedParts[item.id])}
                      onChange={(e) => setCheckedParts({ ...checkedParts, [item.id]: e.target.checked })}
                      className="mt-0.5"
                    />
                    <span className={checkedParts[item.id] ? "line-through opacity-80" : "font-medium"}>
                      {isZh ? item.zh : item.en}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 5: FINANCE, MARGIN & QUICKBOOKS ==================== */}
        {tab === "finance" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex rounded-xl border border-[#d6ddd9] bg-white p-1 text-xs font-semibold">
                {(
                  [
                    ["margin", t("单笔毛利与佣金台账", "Order Margin & Commissions")],
                    ["invoices", t(`云端 Invoice 与签字 (${invoices.length})`, `Cloud Invoices (${invoices.length})`)],
                    ["bookkeeping", t("公司日常记账（房租/油费/工资）", "Company Daily Bookkeeping")],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFinanceView(k)}
                    className={`rounded-lg px-3.5 py-2 transition ${
                      financeView === k ? "bg-[#143e34] text-white" : "text-[#475851] hover:bg-[#f2f6f4]"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <a href="/billing-admin" className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2 font-semibold text-[#143e34]">
                  {t("账单与退款管理", "Billing Admin")}
                </a>
                <a href="/data-import" className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2 font-semibold text-[#143e34]">
                  {t("Excel 财务导入", "Import Excel")}
                </a>
                <button
                  type="button"
                  onClick={exportQuickBooks}
                  className="rounded-lg bg-[#d6aa58] px-4 py-2 font-bold text-[#143e34] hover:bg-[#e5bc6f]"
                >
                  ⬇ {t("一键导出 QuickBooks / 会计师 CSV", "Export QuickBooks CSV")}
                </button>
              </div>
            </div>

            {financeView === "margin" && (
              <div className="space-y-5">
                {/* Summary Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5">
                    <div className="text-[11px] text-[#6d7b75]">{t("已核算订单收入", "Tracked Revenue")}</div>
                    <div className="mt-1 font-serif text-2xl text-[#143e34]">${marginSummary.rev.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                  </div>
                  <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5">
                    <div className="text-[11px] text-[#6d7b75]">{t("真实净毛利 / 毛利率", "True Net Profit / Margin")}</div>
                    <div className="mt-1 font-serif text-2xl text-[#1c6b4e]">
                      ${marginSummary.profit.toLocaleString(undefined, { minimumFractionDigits: 2 })}{" "}
                      <span className="text-sm">({marginSummary.pct.toFixed(1)}%)</span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5">
                    <div className="text-[11px] text-[#6d7b75]">{t("已锁定佣金（待尾款收齐释放）", "Locked Commission (Unpaid)")}</div>
                    <div className="mt-1 font-serif text-2xl text-[#9a6b1e]">${marginSummary.lockedComm.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                  </div>
                  <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5">
                    <div className="text-[11px] text-[#6d7b75]">{t("可结算佣金（尾款已到账）", "Releasable Commission")}</div>
                    <div className="mt-1 font-serif text-2xl text-[#143e34]">${marginSummary.releasableComm.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                  </div>
                </div>

                {/* Add Order Margin Form */}
                <form onSubmit={saveMarginEntry} className="rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs">
                  <div className="text-xs font-bold text-[#143e34]">
                    {t("＋ 录入订单业财核算（自动计算单笔毛利 & 佣金释放状态）", "+ Log Order Financials (Auto-Computes Margin & Commission Release)")}
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <input required placeholder={t("订单/发票号 *", "Order/Invoice # *")} value={marginForm.invoiceNumber} onChange={(e) => setMarginForm({ ...marginForm, invoiceNumber: e.target.value })} className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs" />
                    <input required placeholder={t("客户 / 经销商 *", "Customer / Dealer *")} value={marginForm.customer} onChange={(e) => setMarginForm({ ...marginForm, customer: e.target.value })} className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs" />
                    <input placeholder={t("Sidemark / 备注", "Sidemark / Note")} value={marginForm.sidemark} onChange={(e) => setMarginForm({ ...marginForm, sidemark: e.target.value })} className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs" />
                    <input required type="number" step="0.01" placeholder={t("订单总金额 ($)*", "Total Revenue ($)*")} value={marginForm.revenue} onChange={(e) => setMarginForm({ ...marginForm, revenue: e.target.value })} className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs" />
                    <input required type="number" step="0.01" placeholder={t("已收金额 ($)*", "Amount Paid ($)*")} value={marginForm.paid} onChange={(e) => setMarginForm({ ...marginForm, paid: e.target.value })} className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs" />
                    <input type="number" step="0.01" placeholder={t("广州工厂货款 ($)", "Factory Cost ($)")} value={marginForm.factoryCost} onChange={(e) => setMarginForm({ ...marginForm, factoryCost: e.target.value })} className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs" />
                    <input type="number" step="0.01" placeholder={t("DHL/海运与关税 ($)", "Freight & Duty ($)")} value={marginForm.freightDuty} onChange={(e) => setMarginForm({ ...marginForm, freightDuty: e.target.value })} className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs" />
                    <input type="number" step="0.01" placeholder={t("安装人工费 ($)", "Install Labor ($)")} value={marginForm.installCost} onChange={(e) => setMarginForm({ ...marginForm, installCost: e.target.value })} className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs" />
                    <input type="number" step="0.01" placeholder={t("渠道佣金 ($)", "Commission ($)")} value={marginForm.commission} onChange={(e) => setMarginForm({ ...marginForm, commission: e.target.value })} className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs" />
                    <button type="submit" className="rounded-lg bg-[#143e34] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e5749]">
                      {t("保存并核算毛利", "Save & Calculate")}
                    </button>
                  </div>
                </form>

                {/* Margin Table */}
                <div className="overflow-hidden rounded-2xl border border-[#dfe6e1] bg-white shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#e4eae6] bg-[#f8faf8] text-[10px] uppercase text-[#77857f]">
                          <th className="px-4 py-3">{t("单号", "Ref #")}</th>
                          <th className="px-4 py-3">{t("客户 / 项目", "Customer")}</th>
                          <th className="px-4 py-3 text-right">{t("应收/已收", "Rev / Paid")}</th>
                          <th className="px-4 py-3 text-right">{t("工厂+运费+安装", "COGS + Freight")}</th>
                          <th className="px-4 py-3 text-right">{t("佣金与释放状态", "Commission Status")}</th>
                          <th className="px-4 py-3 text-right">{t("真实毛利", "Gross Profit")}</th>
                          <th className="px-4 py-3" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#edf1ee]">
                        {margins.map((m) => {
                          const directCost = m.factoryCost + m.freightDuty + m.installCost;
                          const profit = m.revenue - directCost - m.commission;
                          const pct = m.revenue > 0 ? (profit / m.revenue) * 100 : 0;
                          const settled = m.paid >= m.revenue && m.revenue > 0;
                          return (
                            <tr key={m.id}>
                              <td className="px-4 py-3 font-mono font-bold text-[#143e34]">{m.invoiceNumber}</td>
                              <td className="px-4 py-3">
                                <div className="font-semibold">{m.customer}</div>
                                <div className="text-[11px] text-[#7c8a84]">{m.sidemark || m.date}</div>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <strong>${m.revenue.toFixed(2)}</strong>
                                <div className="text-[11px] text-[#5e6d66]">{t("已收", "Paid")} ${m.paid.toFixed(2)}</div>
                              </td>
                              <td className="px-4 py-3 text-right">${directCost.toFixed(2)}</td>
                              <td className="px-4 py-3 text-right">
                                <div>${m.commission.toFixed(2)}</div>
                                <span
                                  className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    settled ? "bg-[#e4f3eb] text-[#1a6244]" : "bg-[#fbf1dd] text-[#966519]"
                                  }`}
                                >
                                  {settled ? t("尾款已清 · 可结算", "Releasable") : t("锁定 · 待安装收尾款", "Locked Until Paid")}
                                </span>
                              </td>
                              <td className={`px-4 py-3 text-right font-bold ${profit >= 0 ? "text-[#196347]" : "text-[#b4432a]"}`}>
                                ${profit.toFixed(2)} ({pct.toFixed(1)}%)
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="flex justify-end gap-2">
                                  {!settled && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const bal = Math.max(0, m.revenue - m.paid).toFixed(2);
                                        const reminder = `Hi ${m.customer}, friendly reminder regarding order #${m.invoiceNumber} (${m.sidemark || "Window Treatments"}). The remaining balance is $${bal}. You may send payment via Zelle to sundagang91709@gmail.com (or Chase Wire to Braun International LLC). Thank you for your business!`;
                                        await navigator.clipboard.writeText(reminder);
                                        notify(t(`已复制 ${m.customer} 的英文催款短信 ($${bal})`, `Copied payment reminder ($${bal})`));
                                      }}
                                      className="rounded bg-[#fdf8ec] px-2 py-0.5 text-[10px] font-semibold text-[#8c6419] hover:bg-[#f6ead0]"
                                    >
                                      {t("复制催款", "Remind")}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = margins.filter((x) => x.id !== m.id);
                                      setMargins(next);
                                      localStorage.setItem("braun-erp-margins-v1", JSON.stringify(next));
                                    }}
                                    className="text-[#a54c38] hover:underline"
                                  >
                                    {t("删除", "Del")}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {margins.length === 0 && (
                      <div className="p-8 text-center text-xs text-[#798781]">
                        {t("暂无单笔毛利记录。录入上方表单后，系统将自动计算真实净毛利并管控渠道佣金释放。", "No margin records yet. Use the form above to track true order profit and lock commissions until final payment.")}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {financeView === "invoices" && (
              <div className="overflow-hidden rounded-2xl border border-[#dfe6e1] bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#e4eae6] bg-[#f8faf8] text-[10px] uppercase text-[#77857f]">
                        <th className="px-4 py-3">Invoice #</th>
                        <th className="px-4 py-3">{t("订单号 / 项目", "Order / Project")}</th>
                        <th className="px-4 py-3">{t("客户邮箱", "Customer Email")}</th>
                        <th className="px-4 py-3 text-right">{t("金额 / 已付", "Total / Paid")}</th>
                        <th className="px-4 py-3">{t("签字状态", "Signature")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#edf1ee]">
                      {invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="px-4 py-3 font-mono font-bold text-[#143e34]">{inv.invoiceNumber}</td>
                          <td className="px-4 py-3">
                            <div className="font-semibold">{inv.orderNumber}</div>
                            <div className="text-[11px] text-[#7c8a84]">{inv.projectName || "—"}</div>
                          </td>
                          <td className="px-4 py-3">{inv.customerEmail}</td>
                          <td className="px-4 py-3 text-right">
                            <strong>${Number(inv.wholesaleTotal || 0).toFixed(2)}</strong>
                            <div className="text-[11px] text-[#5e6d66]">Paid ${Number(inv.amountPaid || 0).toFixed(2)}</div>
                          </td>
                          <td className="px-4 py-3">{inv.signatureRequest?.status || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {invoices.length === 0 && (
                    <div className="p-8 text-center text-xs text-[#798781]">
                      {t("暂无云端 Invoice 记录（仅 Owner 登录后可见）。", "No cloud invoices found (requires Owner login).")}
                    </div>
                  )}
                </div>
              </div>
            )}

            {financeView === "bookkeeping" && <CompanyBookkeepingPage notify={notify} />}
          </div>
        )}
      </main>

      {/* ==================== 6-IN-1 UNIFIED ORDER DRAWER ==================== */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-sm"
          onClick={() => setSelectedOrder(null)}
        >
          <aside
            className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#9b7630]">
                  {t("一单到底 · 6 合 1 详情抽屉", "ONE-ORDER END-TO-END DRAWER")}
                </div>
                <h2 className="mt-1 font-serif text-2xl text-[#143e34]">
                  #{selectedOrder.orderNumber} · {selectedOrder.customerCompany || selectedOrder.customerName}
                </h2>
                <p className="text-xs text-[#64736c]">
                  {selectedOrder.projectName || "—"} {selectedOrder.projectAddress ? `· ${selectedOrder.projectAddress}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-full border border-[#d6ddd9] px-2.5 py-1 text-sm"
              >
                ×
              </button>
            </div>

            {/* 6 Lifecycle Tabs */}
            <div className="mt-4 flex flex-wrap gap-1.5 border-b border-[#e5eae7] pb-3 text-[11px] font-semibold">
              {(
                [
                  ["overview", t("1. 概览", "1. Overview")],
                  ["measure", t("2. 测量", "2. Measure")],
                  ["quote", t("3. 报价签字", "3. Quote")],
                  ["factory", t("4. 广州工厂", "4. Factory")],
                  ["shipping", t("5. 物流自提", "5. Logistics")],
                  ["install", t("6. 安装售后", "6. Install")],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDrawerTab(k)}
                  className={`rounded-lg px-2.5 py-1.5 ${
                    drawerTab === k ? "bg-[#143e34] text-white" : "bg-[#f2f5f3] text-[#45564f]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-4 text-xs">
              {drawerTab === "overview" && (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#f5f8f6] p-3">
                      <span className="text-[10px] text-[#7c8a84]">{t("订单总额", "Grand Total")}</span>
                      <div className="mt-1 font-serif text-lg text-[#143e34]">${Number(selectedOrder.grandTotal || 0).toFixed(2)}</div>
                    </div>
                    <div className="rounded-xl bg-[#f5f8f6] p-3">
                      <span className="text-[10px] text-[#7c8a84]">{t("已收金额", "Paid")}</span>
                      <div className="mt-1 font-serif text-lg text-[#2c7a5b]">${Number(selectedOrder.amountPaid || 0).toFixed(2)}</div>
                    </div>
                    <div className="rounded-xl bg-[#fdf3f0] p-3">
                      <span className="text-[10px] text-[#9b5b47]">{t("待收尾款", "Balance Due")}</span>
                      <div className="mt-1 font-serif text-lg text-[#b45439]">${Number(selectedOrder.balanceDue || 0).toFixed(2)}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a href={`/orders/${selectedOrder.orderNumber}`} className="rounded-lg bg-[#143e34] px-4 py-2 font-bold text-white">
                      {t("打开完整云端订单页 →", "Open Full Order Page →")}
                    </a>
                    <a href={`/customers/${selectedOrder.customerId}`} className="rounded-lg border border-[#d6ddd9] px-4 py-2 font-semibold text-[#143e34]">
                      {t("查看客户档案", "Customer Profile")}
                    </a>
                  </div>
                </>
              )}

              {drawerTab === "measure" && (
                <div className="space-y-2.5">
                  <p className="text-[#586761]">{t("直达该订单对应的测量、草图与离场 QA 检查模块：", "Jump straight to measurement, sketch, and QA workflows:")}</p>
                  <div className="grid gap-2">
                    <a href="/measure" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">📐 {t("智能三点测量中心 →", "Smart Measure →")}</a>
                    <a href="/photo-measure" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">📱 {t("手机拍照画线测量 →", "Photo-Voice Measure →")}</a>
                    <a href="/measure-qa" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">✓ {t("测量 QA 与一键流转下单 →", "Measure QA & Handoff →")}</a>
                  </div>
                </div>
              )}

              {drawerTab === "quote" && (
                <div className="space-y-2.5">
                  <div className="grid gap-2">
                    <a href="/quote-issuance" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">📄 {t("签发客户正式报价单 →", "Issue Customer Quote →")}</a>
                    <a href="/invoices" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">✍️ {t("管理 Invoice 电子签字链接 →", "Manage Invoice E-Signatures →")}</a>
                    <a href="/billing-admin" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">💳 {t("账单与收款核销 →", "Billing & Payments Admin →")}</a>
                  </div>
                </div>
              )}

              {drawerTab === "factory" && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={async () => {
                      const txt = buildChinaFactoryPoText({
                        orderNumber: selectedOrder.orderNumber,
                        sidemark: selectedOrder.projectName || "TBD",
                        customerName: selectedOrder.customerCompany || selectedOrder.customerName || "Client",
                        shippingMode: "air",
                        lines: [
                          {
                            room: "See attached drawing / 见加工图",
                            category: "Custom Window Treatment",
                            fabricCode: "Confirm SKU",
                            style: "Standard",
                            width: 0,
                            height: 0,
                            mount: "Inside",
                            control: "Confirm Control",
                            qty: 1,
                            notes: `Order #${selectedOrder.orderNumber}`,
                          },
                        ],
                      });
                      await navigator.clipboard.writeText(txt);
                      notify(t("中英文广州工厂生产单模板已复制", "Bilingual Factory PO template copied"));
                    }}
                    className="w-full rounded-xl bg-[#d6aa58] px-4 py-2.5 font-bold text-[#143e34]"
                  >
                    📋 {t("一键复制中英文广州工厂生产单", "Copy Bilingual Guangzhou Factory PO")}
                  </button>
                  <div className="grid gap-2">
                    <a href="/manufacturing-drawing" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">📐 {t("双语加工图制作 →", "Bilingual Drawings →")}</a>
                    <a href="/factory-work-orders" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">🏭 {t("工厂生产单与运费记录 →", "Factory Work Orders →")}</a>
                  </div>
                </div>
              )}

              {drawerTab === "shipping" && (
                <div className="grid gap-2">
                  <a href="/fulfillment-admin" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">📦 {t("DHL 物流追踪与仓库自提签收 →", "Fulfillment, DHL & Warehouse Pickup →")}</a>
                  <a href="/shipping" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">🚚 {t("多箱运费报价与面单 →", "Shipping Rates & Labels →")}</a>
                </div>
              )}

              {drawerTab === "install" && (
                <div className="grid gap-2">
                  <a href="/installations" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">🔧 {t("安排安装师傅与排期 →", "Schedule Installation →")}</a>
                  <a href="/installation-evidence" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">📸 {t("上传完工照片与双语完工 PDF →", "Completion Photos & PDF →")}</a>
                  <a href="/service-admin" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">🛡 {t("售后补件与保修工单 →", "Aftercare & Warranty →")}</a>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ==================== NEW D1 ORDER MODAL ==================== */}
      {newOrderOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setNewOrderOpen(false)}
        >
          <form
            onSubmit={createD1Order}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-serif text-xl text-[#143e34]">{t("新建云端正式订单 (D1)", "Create New Cloud Order")}</h3>
            <label className="block text-xs font-semibold text-[#3a4d45]">
              {t("选择客户 *", "Select Customer *")}
              <select
                required
                value={newOrderForm.customerId}
                onChange={(e) => setNewOrderForm({ ...newOrderForm, customerId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-3 py-2 text-xs font-normal"
              >
                <option value="">{t("请选择客户...", "Choose customer...")}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName} {c.companyName ? `(${c.companyName})` : ""} · {c.customerNumber}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-[#3a4d45]">
              {t("项目名称 / Sidemark", "Project Name / Sidemark")}
              <input
                required
                value={newOrderForm.projectName}
                onChange={(e) => setNewOrderForm({ ...newOrderForm, projectName: e.target.value })}
                placeholder="e.g. LILY CLAREMONT"
                className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
              />
            </label>
            <label className="block text-xs font-semibold text-[#3a4d45]">
              {t("项目地址", "Project Address")}
              <input
                value={newOrderForm.projectAddress}
                onChange={(e) => setNewOrderForm({ ...newOrderForm, projectAddress: e.target.value })}
                placeholder="Street, City, CA"
                className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewOrderOpen(false)} className="rounded-lg border border-[#d6ddd9] px-4 py-2 text-xs">
                {t("取消", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={creatingOrder}
                className="rounded-lg bg-[#143e34] px-5 py-2 text-xs font-bold text-white"
              >
                {creatingOrder ? t("创建中...", "Creating...") : t("创建订单", "Create Order")}
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-[#143e34] px-5 py-3 text-xs font-semibold text-white shadow-2xl">
          ✓ {toast}
        </div>
      )}
    </div>
  );
}
