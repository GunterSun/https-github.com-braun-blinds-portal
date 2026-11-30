"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Z_SERIES_CATALOG, zSeriesWholesalePrice } from "@/app/z-series-data";
import { OrderMultiLogisticsPanel } from "@/components/OrderMultiLogisticsPanel";
import {
  OrderSignaturePanel,
  signaturePointsToSvgHtml,
  type OrderSignatureData,
} from "@/components/OrderSignaturePanel";
import { VisualFabricGallery } from "@/components/VisualFabricGallery";
import {
  GRANTABLE_PERMISSIONS,
  defaultGrantablePermissionsForRole,
  userHasPermission,
  type Permission,
} from "@/lib/permissions";
import { CompanyBookkeepingPage } from "@/lib/smart-agent-workspace";
import {
  buildChinaFactoryPoText,
  buildQuickBooksCsv,
  FABRIC_PRICE_GRADES,
  getZSeriesSwatchImage,
  LEAD_TIME_PRESETS,
  REMOTE_CHANNEL_OPTIONS,
  REMOTE_OPTIONS,
  SMART_HUB_OPTIONS,
  TECHNICAL_RESOURCES,
  WHOLESALE_HARDWARE_PRICING,
  type PortalLocale,
} from "@/lib/us-storefront-catalog";

type AppRole = "owner" | "sales" | "factory" | "logistics" | "installer" | "customer";
type ErpTab = "today" | "orders" | "catalog" | "supply" | "finance";
type OrderDrawerTab = "overview" | "measure" | "quote" | "factory" | "shipping" | "install";

type CurrentUser = {
  id: number;
  displayName: string;
  email: string;
  role: AppRole;
  preferredLocale: PortalLocale;
  permissions?: Permission[];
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
  subtotal?: number;
  discountAmount?: number;
  taxAmount?: number;
  installationFee?: number;
  shippingCharge?: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  itemCount?: number;
  factoryCount?: number;
  completedFactories?: number;
  shipmentCount?: number;
  arrivedShipments?: number;
  totalBoxes?: number;
  orderType?: "retail" | "wholesale";
  signatureStatus?: string | null;
  signerName?: string | null;
  verificationCode?: string | null;
  createdAt: string;
  updatedAt: string;
};

type D1TeamUser = {
  id: number;
  email: string;
  username?: string | null;
  displayName: string;
  phone?: string;
  role: AppRole;
  status: string;
  permissions?: Permission[];
  hasCustomPermissions?: boolean;
  lastLoginAt?: string | null;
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

type D1OrderItem = {
  id: number;
  productType: string;
  style?: string;
  fabricCode?: string;
  width?: number | null;
  height?: number | null;
  quantity: number;
  mountType?: string;
  controlType?: string;
  lining?: string;
  unitPrice: number;
  lineTotal: number;
  notes?: string;
};

type D1BillingInvoice = {
  id: number;
  invoiceNumber: string;
  currency: string;
  total: number;
  depositRequired: number;
  paid: number;
  balance: number;
  status: string;
  dueDate: string;
  customerSnapshot?: { quoteNumber?: string; customer?: string; project?: string };
  transactions?: Array<{ id: number; type: string; status: string; amount: number; provider: string; receiptNumber?: string; occurredAt: string }>;
};

type D1FactoryWorkOrder = {
  id: number;
  factoryName: string;
  factoryCode: string;
  factoryOrderNumber: string;
  status: string;
  expectedCompletionAt?: string | null;
  notes?: string;
  freight?: Array<{ id: number; carrier: string; trackingNumber: string; amountCents: number; status: string; notes?: string }>;
};

type D1InstallationJob = {
  id: number;
  status: string;
  scheduledStart: string;
  scheduledEnd: string;
  address: string;
  orderNumber: string;
  projectName?: string;
  installerId: number;
  installerName: string;
  balanceDue: number;
  instructions?: string;
};

type D1Installer = { id: number; name: string; email: string };

type D1CatalogProduct = {
  id: number;
  sku: string;
  productType: string;
  nameEn: string;
  nameZh: string;
  status: string;
  defaultUom: string;
  categoryNameEn?: string;
  categoryNameZh?: string;
};

type D1HardwarePart = {
  id: number;
  sku: string;
  category: string;
  nameEn: string;
  nameZh: string;
  brand?: string;
  finishColor?: string;
  motorProtocol?: string;
  voltage?: string;
  supplierCost?: number | null;
  salesReferencePrice?: number | null;
  leadTimeDays?: number;
};

type D1FactoryProfile = {
  id: number;
  factoryCode: string;
  name: string;
  englishName?: string;
  specialties?: string;
  contactName?: string;
  phone?: string;
  wechat?: string;
  city?: string;
  defaultLeadTime?: string;
  defaultCurrency?: string;
  defaultCarrier?: string;
  status: string;
};

type D1LogisticsCompany = {
  id: number;
  companyCode: string;
  name: string;
  englishName?: string;
  region: string;
  serviceModes?: string;
  contactName?: string;
  phone?: string;
  wechat?: string;
  accountNumber?: string;
  defaultCurrency?: string;
  defaultTransitDays?: string;
  status: string;
};

const ORDER_STAGE_OPTIONS: Array<{ value: string; zh: string; en: string; badgeClass: string }> = [
  { value: "draft", zh: "草稿", en: "Draft", badgeClass: "bg-[#f1f3f2] text-[#4b5c55]" },
  { value: "quoted", zh: "已报价", en: "Quoted", badgeClass: "bg-[#fdf4df] text-[#8c6115]" },
  { value: "confirmed", zh: "已签单收定金", en: "Confirmed", badgeClass: "bg-[#e7f1fb] text-[#1c5286]" },
  { value: "in_production", zh: "广州生产中", en: "In Production", badgeClass: "bg-[#ede8fb] text-[#52309b]" },
  { value: "ready_to_ship", zh: "完工待发", en: "Ready to Ship", badgeClass: "bg-[#e4f3f6] text-[#175e70]" },
  { value: "shipped", zh: "DHL/海运在途", en: "Shipped", badgeClass: "bg-[#dff2ea] text-[#176148]" },
  { value: "installation_scheduled", zh: "已排期安装", en: "Install Scheduled", badgeClass: "bg-[#fdf1e6] text-[#9b4b15]" },
  { value: "installed", zh: "已安装完工", en: "Installed", badgeClass: "bg-[#e1f5e9] text-[#17683e]" },
  { value: "completed", zh: "尾款结清", en: "Completed", badgeClass: "bg-[#143e34] text-white" },
];

function getStageMeta(status: string, isZh: boolean) {
  const found = ORDER_STAGE_OPTIONS.find((s) => s.value === status);
  if (!found) return { label: status, badgeClass: "bg-[#e8f2ee] text-[#1b5a47]" };
  return { label: isZh ? found.zh : found.en, badgeClass: found.badgeClass };
}

const FACTORY_STATUS_OPTIONS = ["queued", "in_production", "qc", "completed", "shipped", "received"] as const;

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

  const [tab, setTab] = useState<ErpTab>(() => {
    if (typeof window === "undefined") return "today";
    const param = new URLSearchParams(window.location.search).get("tab");
    if (param === "orders" || param === "catalog" || param === "supply" || param === "finance" || param === "today") {
      return param;
    }
    return "today";
  });
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [orders, setOrders] = useState<D1Order[]>([]);
  const [customers, setCustomers] = useState<D1Customer[]>([]);
  const [invoices, setInvoices] = useState<D1Invoice[]>([]);
  const [billingInvoices, setBillingInvoices] = useState<D1BillingInvoice[]>([]);
  const [workOrders, setWorkOrders] = useState<D1FactoryWorkOrder[]>([]);
  const [installJobs, setInstallJobs] = useState<D1InstallationJob[]>([]);
  const [installers, setInstallers] = useState<D1Installer[]>([]);
  const [d1Products, setD1Products] = useState<D1CatalogProduct[]>([]);
  const [d1Hardware, setD1Hardware] = useState<D1HardwarePart[]>([]);
  const [d1Factories, setD1Factories] = useState<D1FactoryProfile[]>([]);
  const [d1LogisticsCompanies, setD1LogisticsCompanies] = useState<D1LogisticsCompany[]>([]);
  const [fabricCount, setFabricCount] = useState<number | null>(null);

  const [ordersSubView, setOrdersSubView] = useState<"orders" | "customers">("orders");
  const [customerSearch, setCustomerSearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [globalQuery, setGlobalQuery] = useState("");
  const [orderPayFilter, setOrderPayFilter] = useState<"all" | "unpaid" | "paid">("all");
  const [orderTypeFilter, setOrderTypeFilter] = useState<"all" | "retail" | "wholesale" | "signed" | "unsigned">("all");
  const [orderStageFilter, setOrderStageFilter] = useState<string>("all");
  const [selectedOrder, setSelectedOrder] = useState<D1Order | null>(null);
  const [selectedOrderItems, setSelectedOrderItems] = useState<D1OrderItem[]>([]);
  const [selectedOrderSignature, setSelectedOrderSignature] = useState<OrderSignatureData | null>(null);
  const [loadingOrderItems, setLoadingOrderItems] = useState(false);
  const [updatingStage, setUpdatingStage] = useState(false);
  const [drawerTab, setDrawerTab] = useState<OrderDrawerTab>("overview");
  const [drawerPayAmount, setDrawerPayAmount] = useState("");
  const [drawerFees, setDrawerFees] = useState({ discountAmount: "0", taxAmount: "0", installationFee: "0", shippingCharge: "0" });
  const [savingOrderFin, setSavingOrderFin] = useState(false);

  // Team & Staff User Management (Owner only)
  const [teamOpen, setTeamOpen] = useState(false);
  const [teamUsers, setTeamUsers] = useState<D1TeamUser[]>([]);
  const [teamForm, setTeamForm] = useState({
    displayName: "",
    username: "",
    email: "",
    phone: "",
    role: "sales" as AppRole,
    customerId: "",
    status: "active" as "active" | "pending",
    password: "",
    permissions: defaultGrantablePermissionsForRole("sales") as Permission[],
  });
  const [savingTeam, setSavingTeam] = useState(false);
  const [lastCreatedAccount, setLastCreatedAccount] = useState<{
    displayName: string;
    username: string;
    email: string;
    password: string;
    status: string;
  } | null>(null);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    displayName: "",
    phone: "",
    role: "sales" as AppRole,
    status: "active" as "active" | "pending" | "disabled",
    newPassword: "",
    permissions: [] as Permission[],
  });
  const [savingEditUser, setSavingEditUser] = useState(false);
  const [newItemForm, setNewItemForm] = useState({
    productType: "Custom Drapery",
    style: "Ripplefold",
    fabricCode: "",
    fabricGrade: "",
    width: "96",
    height: "96",
    quantity: "1",
    mountType: "Outside",
    controlType: "Manual",
    lining: "Unlined",
    remoteId: "none",
    remoteChannel: "unassigned",
    hubId: "none",
    leadTime: LEAD_TIME_PRESETS[2],
    unitPrice: "",
    notes: "",
  });
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [addingItem, setAddingItem] = useState(false);

  // New Order & New Customer Modals (write straight to D1)
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [newOrderQuickCustomer, setNewOrderQuickCustomer] = useState(false);
  const [newOrderForm, setNewOrderForm] = useState({
    customerId: "",
    quickCustomerName: "",
    quickCustomerCompany: "",
    quickCustomerPhone: "",
    quickCustomerEmail: "",
    quickCustomerType: "retail",
    projectName: "",
    projectAddress: "",
    externalPrefix: "SO",
  });
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [newCustomerForm, setNewCustomerForm] = useState({
    displayName: "",
    companyName: "",
    contactName: "",
    email: "",
    phone: "",
    customerType: "retail",
  });
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [newFactoryOpen, setNewFactoryOpen] = useState(false);
  const [newFactoryForm, setNewFactoryForm] = useState({
    name: "",
    factoryCode: "",
    specialties: "",
    contactName: "",
    phone: "",
    wechat: "",
    city: "",
    defaultLeadTime: LEAD_TIME_PRESETS[2],
    defaultCurrency: "CNY",
    defaultCarrier: "DHL Express",
    notes: "",
  });
  const [creatingFactory, setCreatingFactory] = useState(false);
  const [newCarrierOpen, setNewCarrierOpen] = useState(false);
  const [newCarrierForm, setNewCarrierForm] = useState({
    name: "",
    companyCode: "",
    region: "china",
    serviceModes: "",
    contactName: "",
    phone: "",
    wechat: "",
    accountNumber: "",
    defaultCurrency: "CNY",
    defaultTransitDays: "",
    warehouseAddress: "",
    notes: "",
  });
  const [creatingCarrier, setCreatingCarrier] = useState(false);

  // Quick Record Payment Modal (D1 /api/v4/customer-billing/transactions)
  const [payInvoice, setPayInvoice] = useState<D1BillingInvoice | null>(null);
  const [payForm, setPayForm] = useState({ amount: "", reference: "ZELLE-", transactionType: "credit" });
  const [recordingPay, setRecordingPay] = useState(false);

  // Quick Schedule Installation Form (D1 /api/v4/installations)
  const [installForm, setInstallForm] = useState(() => ({
    orderNumber: "",
    installerUserId: "",
    date: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10),
    startTime: "10:00",
    endTime: "13:00",
    instructions: "",
  }));
  const [schedulingInstall, setSchedulingInstall] = useState(false);

  // Price Explorer state (800-SKU Z-Series vs 110 Visual Fabrics vs Live D1 Catalog)
  const [catalogView, setCatalogView] = useState<"z-series" | "visual-110" | "d1-catalog">("z-series");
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

  const refreshAllD1 = async () => {
    await Promise.all([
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
      fetch("/api/v4/customer-billing", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.invoices)) setBillingInvoices(d.invoices);
        }),
      fetch("/api/v4/factory-work-orders", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.workOrders)) setWorkOrders(d.workOrders);
        }),
      fetch("/api/v4/installations", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.jobs)) setInstallJobs(d.jobs);
          if (Array.isArray(d?.installers)) setInstallers(d.installers);
        }),
      fetch("/api/v4/fabrics", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.fabrics)) setFabricCount(d.fabrics.length);
        }),
      fetch("/api/v4/catalog/products", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.products)) setD1Products(d.products);
        }),
      fetch("/api/v4/hardware", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.parts)) setD1Hardware(d.parts);
        }),
      fetch("/api/v4/factories", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.factories)) setD1Factories(d.factories);
        }),
      fetch("/api/v4/logistics-companies", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.companies)) setD1LogisticsCompanies(d.companies);
        }),
    ]).catch(() => {});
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
            permissions: Array.isArray(data.user.permissions) ? data.user.permissions : undefined,
          });
          setLang(data.user.preferredLocale === "en" ? "en" : "zh-CN");
          void refreshAllD1();
        }
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const loadOrderDetails = async (order: D1Order, initialTab: OrderDrawerTab = "overview") => {
    setSelectedOrder(order);
    setSelectedOrderSignature(null);
    setDrawerTab(initialTab);
    setLoadingOrderItems(true);
    try {
      const [res, sigRes] = await Promise.all([
        fetch(`/api/v4/orders/${encodeURIComponent(order.orderNumber)}`, { cache: "no-store" }),
        fetch(`/api/v4/orders/${encodeURIComponent(order.orderNumber)}/signature`, { cache: "no-store" }).catch(() => null),
      ]);
      if (sigRes && sigRes.ok) {
        const sigJson = (await sigRes.json()) as OrderSignatureData;
        setSelectedOrderSignature(sigJson);
      }
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d?.items)) setSelectedOrderItems(d.items);
        if (d?.order) {
          setSelectedOrder((prev) => (prev ? { ...prev, ...d.order } : prev));
          setDrawerFees({
            discountAmount: String(Number(d.order.discountAmount || 0)),
            taxAmount: String(Number(d.order.taxAmount || 0)),
            installationFee: String(Number(d.order.installationFee || 0)),
            shippingCharge: String(Number(d.order.shippingCharge || 0)),
          });
          setDrawerPayAmount(
            Number(d.order.balanceDue || 0) > 0 ? String(Number(d.order.balanceDue || 0).toFixed(2)) : "",
          );
        }
      } else {
        setSelectedOrderItems([]);
      }
    } catch {
      setSelectedOrderItems([]);
    } finally {
      setLoadingOrderItems(false);
    }
  };

  const updateOrderStage = async (orderNumber: string, nextStatus: string) => {
    setUpdatingStage(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("更新失败", "Failed to update stage"));
      setSelectedOrder((prev) => (prev && prev.orderNumber === orderNumber ? { ...prev, status: nextStatus } : prev));
      setOrders((prev) => prev.map((o) => (o.orderNumber === orderNumber ? { ...o, status: nextStatus } : o)));
      notify(t(`订单 #${orderNumber} 状态已更新为 ${nextStatus}`, `Order #${orderNumber} moved to ${nextStatus}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t("更新失败", "Update failed"));
    } finally {
      setUpdatingStage(false);
    }
  };

  const resetItemForm = () => {
    setEditingItemId(null);
    setNewItemForm({
      productType: "Custom Drapery",
      style: "Ripplefold",
      fabricCode: "",
      fabricGrade: "",
      width: "96",
      height: "96",
      quantity: "1",
      mountType: "Outside",
      controlType: "Manual",
      lining: "Unlined",
      remoteId: "none",
      remoteChannel: "unassigned",
      hubId: "none",
      leadTime: LEAD_TIME_PRESETS[2],
      unitPrice: "",
      notes: "",
    });
  };

  const estimateWholesaleHardwarePrice = () => {
    const w = Math.max(0, Number(newItemForm.width) || 0);
    let total = 0;
    if (newItemForm.productType === "Drapery Rod") {
      total += w * WHOLESALE_HARDWARE_PRICING.manualRodPerInch;
    } else if (newItemForm.productType === "Motorized Track") {
      total += w * WHOLESALE_HARDWARE_PRICING.motorizedTrackPerInch;
    } else if (newItemForm.productType === "Cornice Box") {
      total += 90 + Math.max(0, w - 30) * 3;
    }
    const isMotorized =
      newItemForm.controlType.toLowerCase().includes("motor") || newItemForm.productType === "Motorized Track";
    if (isMotorized) {
      total += WHOLESALE_HARDWARE_PRICING.motorPerUnit;
    }
    const remoteOpt = REMOTE_OPTIONS.find((r) => r.id === newItemForm.remoteId);
    if (remoteOpt) total += remoteOpt.addPerOrderLine;
    const hubOpt = SMART_HUB_OPTIONS.find((h) => h.id === newItemForm.hubId);
    if (hubOpt) total += hubOpt.addOneTime;
    const rounded = Math.round(total * 100) / 100;
    setNewItemForm((prev) => ({ ...prev, unitPrice: String(rounded) }));
    notify(
      t(
        `已按批发价自动核算五金/电机合计 $${rounded.toFixed(2)}（可继续手动改价）`,
        `Calculated wholesale hardware subtotal $${rounded.toFixed(2)} (editable)`,
      ),
    );
  };

  const addOrderLineItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setAddingItem(true);
    try {
      const remoteOpt = REMOTE_OPTIONS.find((r) => r.id === newItemForm.remoteId);
      const hubOpt = SMART_HUB_OPTIONS.find((h) => h.id === newItemForm.hubId);
      const specBits: string[] = [];
      if (newItemForm.fabricGrade) specBits.push(`Grade ${newItemForm.fabricGrade}`);
      if (remoteOpt && remoteOpt.id !== "none") {
        specBits.push(`Remote: ${isZh ? remoteOpt.labelZh : remoteOpt.labelEn}`);
      }
      if (newItemForm.remoteChannel && newItemForm.remoteChannel !== "unassigned") {
        specBits.push(`Ch: ${newItemForm.remoteChannel}`);
      }
      if (hubOpt && hubOpt.id !== "none") {
        specBits.push(`Hub: ${isZh ? hubOpt.labelZh : hubOpt.labelEn}`);
      }
      if (newItemForm.leadTime.trim()) {
        specBits.push(`Lead Time: ${newItemForm.leadTime.trim()}`);
      }
      const composedNotes = [newItemForm.notes.trim(), specBits.join(" | ")].filter(Boolean).join(" · ");
      const url = editingItemId
        ? `/api/v4/orders/${encodeURIComponent(selectedOrder.orderNumber)}/items/${editingItemId}`
        : `/api/v4/orders/${encodeURIComponent(selectedOrder.orderNumber)}/items`;
      const res = await fetch(url, {
        method: editingItemId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceCalculator: "Braun",
          productType: newItemForm.productType,
          style: newItemForm.style,
          fabricCode: newItemForm.fabricCode
            ? `${newItemForm.fabricCode}${newItemForm.fabricGrade ? ` [Grade ${newItemForm.fabricGrade}]` : ""}`
            : newItemForm.fabricGrade
              ? `Grade ${newItemForm.fabricGrade}`
              : "",
          width: newItemForm.width,
          height: newItemForm.height,
          quantity: Number(newItemForm.quantity) || 1,
          mountType: newItemForm.mountType,
          controlType: newItemForm.controlType,
          lining: newItemForm.lining,
          unitPrice: Number(newItemForm.unitPrice) || 0,
          notes: composedNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("保存窗位失败", "Failed to save item"));
      notify(
        editingItemId
          ? t("窗位明细已更新并重算总额", "Line item updated & totals recalculated")
          : t("窗位明细已写入云端订单并自动重算总额", "Window line item added & totals updated"),
      );
      resetItemForm();
      await Promise.all([loadOrderDetails(selectedOrder), refreshAllD1()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : t("保存失败", "Failed"));
    } finally {
      setAddingItem(false);
    }
  };

  const deleteDraftOrder = async (orderNumber: string) => {
    if (!window.confirm(t(`确认永久删除草稿订单 #${orderNumber}？此操作不可撤销。`, `Permanently delete draft order #${orderNumber}?`))) {
      return;
    }
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("删除失败", "Failed to delete order"));
      setSelectedOrder(null);
      setSelectedOrderItems([]);
      notify(t(`订单 #${orderNumber} 已永久删除`, `Order #${orderNumber} deleted`));
      await refreshAllD1();
    } catch (err) {
      notify(err instanceof Error ? err.message : t("删除失败", "Error"));
    }
  };

  const createD1LogisticsCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCarrierForm.name.trim()) return;
    setCreatingCarrier(true);
    try {
      const res = await fetch("/api/v4/logistics-companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newCarrierForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("新建物流公司失败", "Failed to create logistics company"));
      setNewCarrierOpen(false);
      setNewCarrierForm({
        name: "",
        companyCode: "",
        region: "china",
        serviceModes: "",
        contactName: "",
        phone: "",
        wechat: "",
        accountNumber: "",
        defaultCurrency: "CNY",
        defaultTransitDays: "",
        warehouseAddress: "",
        notes: "",
      });
      await refreshAllD1();
      notify(t(`新物流公司「${data.company?.name}」(${data.company?.companyCode}) 已建立`, `Carrier "${data.company?.name}" created`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t("创建失败", "Error"));
    } finally {
      setCreatingCarrier(false);
    }
  };

  const createD1Factory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFactoryForm.name.trim()) return;
    setCreatingFactory(true);
    try {
      const res = await fetch("/api/v4/factories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newFactoryForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("新建工厂档案失败", "Failed to create factory"));
      setNewFactoryOpen(false);
      setNewFactoryForm({
        name: "",
        factoryCode: "",
        specialties: "",
        contactName: "",
        phone: "",
        wechat: "",
        city: "",
        defaultLeadTime: LEAD_TIME_PRESETS[2],
        defaultCurrency: "CNY",
        defaultCarrier: "DHL Express",
        notes: "",
      });
      await refreshAllD1();
      notify(t(`新工厂档案「${data.factory?.name}」(${data.factory?.factoryCode}) 已建立`, `Factory "${data.factory?.name}" created`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t("创建失败", "Error"));
    } finally {
      setCreatingFactory(false);
    }
  };

  const createD1Customer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCustomer(true);
    try {
      const res = await fetch("/api/v4/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newCustomerForm, confirmCreate: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("创建客户失败", "Failed to create customer"));
      setNewCustomerOpen(false);
      setNewCustomerForm({ displayName: "", companyName: "", contactName: "", email: "", phone: "", customerType: "retail" });
      await refreshAllD1();
      if (data.customer?.id) {
        setNewOrderForm((prev) => ({ ...prev, customerId: String(data.customer.id) }));
      }
      notify(t(`新客户 ${data.customer?.displayName} (${data.customer?.customerNumber}) 已建立`, `Customer ${data.customer?.displayName} created`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t("创建失败", "Error"));
    } finally {
      setCreatingCustomer(false);
    }
  };

  const updateWorkOrderStatus = async (workOrderId: number, status: string) => {
    try {
      const res = await fetch("/api/v4/factory-work-orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workOrderId, action: "status", status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("更新失败", "Update failed"));
      setWorkOrders((prev) => prev.map((w) => (w.id === workOrderId ? { ...w, status } : w)));
      notify(t(`工厂单状态已更新为 ${status}`, `Work order updated to ${status}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t("更新失败", "Error"));
    }
  };

  const scheduleInstallJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!installForm.orderNumber || !installForm.installerUserId) {
      notify(t("请选择订单与安装师傅", "Select an order and installer"));
      return;
    }
    setSchedulingInstall(true);
    try {
      const startIso = new Date(`${installForm.date}T${installForm.startTime}:00`).toISOString();
      const endIso = new Date(`${installForm.date}T${installForm.endTime}:00`).toISOString();
      const res = await fetch("/api/v4/installations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "idempotency-key": `erp-install-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        },
        body: JSON.stringify({
          orderNumber: installForm.orderNumber,
          installerUserId: Number(installForm.installerUserId),
          scheduledStart: startIso,
          scheduledEnd: endIso,
          instructions: installForm.instructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("排期失败", "Failed to schedule"));
      notify(t(`订单 #${installForm.orderNumber} 安装排期已写入 D1`, `Installation scheduled for #${installForm.orderNumber}`));
      setInstallForm((prev) => ({ ...prev, instructions: "" }));
      await refreshAllD1();
    } catch (err) {
      notify(err instanceof Error ? err.message : t("排期失败", "Error"));
    } finally {
      setSchedulingInstall(false);
    }
  };

  const recordBillingPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    setRecordingPay(true);
    try {
      const res = await fetch("/api/v4/customer-billing/transactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "idempotency-key": `erp-pay-${payInvoice.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
        body: JSON.stringify({
          invoiceId: payInvoice.id,
          transactionType: payForm.transactionType,
          status: "posted",
          amount: Number(payForm.amount),
          authoritativeReference: payForm.reference.trim() || `MANUAL-${Date.now()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("入账失败", "Failed to record payment"));
      notify(t(`已登记收款 $${Number(payForm.amount).toFixed(2)} 到账单 ${payInvoice.invoiceNumber}`, `Recorded $${Number(payForm.amount).toFixed(2)} on ${payInvoice.invoiceNumber}`));
      setPayInvoice(null);
      setPayForm({ amount: "", reference: "ZELLE-", transactionType: "credit" });
      await refreshAllD1();
    } catch (err) {
      notify(err instanceof Error ? err.message : t("入账失败", "Error"));
    } finally {
      setRecordingPay(false);
    }
  };

  const convertLeadToD1Order = async (lead: { name: string; phone?: string; email?: string; address?: string; sidemark?: string; customerType?: string }) => {
    if (!user) {
      notify(t("请先登录 V4 账号后再转入云端订单", "Please sign in first to create a D1 order"));
      return;
    }
    try {
      const suffix = (lead.phone || "").replace(/\D/g, "").slice(-4) || crypto.randomUUID().slice(0, 4);
      const email = (lead.email || `${lead.name.toLowerCase().replace(/[^a-z0-9]/g, "") || "client"}.${suffix}@lead.braunblinds.local`).trim();
      const cRes = await fetch("/api/v4/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: lead.name,
          companyName: lead.name,
          contactName: lead.name,
          email,
          phone: lead.phone || "",
          customerType: lead.customerType || "retail",
          confirmCreate: true,
        }),
      });
      const cData = await cRes.json();
      if (!cRes.ok) throw new Error(cData.error || t("创建客户失败", "Customer creation failed"));

      const oRes = await fetch("/api/v4/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: cData.customer.id,
          projectName: lead.sidemark || `${lead.name} Project`,
          projectAddress: lead.address || "",
          externalPrefix: lead.customerType === "wholesale" ? "WH" : "SO",
        }),
      });
      const oData = await oRes.json();
      if (!oRes.ok) throw new Error(oData.error || t("创建订单失败", "Order creation failed"));
      await refreshAllD1();
      setTab("orders");
      notify(t(`已一键建档并生成正式订单 #${oData.order?.orderNumber}`, `Created customer & D1 order #${oData.order?.orderNumber}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t("转换失败", "Conversion failed"));
    }
  };

  const syncOrdersToMarginLedger = () => {
    const existingRefs = new Set(margins.map((m) => m.invoiceNumber));
    const additions: MarginEntry[] = orders
      .filter((o) => !existingRefs.has(o.orderNumber))
      .map((o) => ({
        id: `MRG-${o.orderNumber}`,
        date: (o.createdAt || new Date().toISOString()).slice(0, 10),
        invoiceNumber: o.orderNumber,
        customer: o.customerCompany || o.customerName || "Customer",
        sidemark: o.projectName || "",
        revenue: Number(o.grandTotal || 0),
        paid: Number(o.amountPaid || 0),
        factoryCost: Math.round(Number(o.grandTotal || 0) * 0.34 * 100) / 100,
        freightDuty: Math.round(Number(o.grandTotal || 0) * 0.05 * 100) / 100,
        installCost: Math.round(Number(o.grandTotal || 0) * 0.07 * 100) / 100,
        commission: Math.round(Number(o.grandTotal || 0) * 0.05 * 100) / 100,
        commissionRecipient: "Sales Team",
      }));
    if (additions.length === 0) {
      notify(t("所有云端订单均已在毛利台账中", "All cloud orders are already synced"));
      return;
    }
    const next = [...additions, ...margins];
    setMargins(next);
    try {
      localStorage.setItem("braun-erp-margins-v1", JSON.stringify(next));
    } catch {
      // ignore
    }
    notify(t(`已从云端导入 ${additions.length} 笔订单至毛利台账`, `Imported ${additions.length} D1 orders into Margin Ledger`));
  };

  const deleteOrderLineItem = async (itemId: number) => {
    if (!selectedOrder) return;
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(selectedOrder.orderNumber)}/items/${itemId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("删除失败", "Failed to delete item"));
      notify(t("窗位明细已删除并重算订单总价", "Line item deleted & order totals recalculated"));
      await Promise.all([loadOrderDetails(selectedOrder), refreshAllD1()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : t("删除失败", "Error"));
    }
  };

  const printOrderDocument = (mode: "invoice" | "install") => {
    if (!selectedOrder) return;
    const isInstall = mode === "install";
    const title = isInstall
      ? `BILINGUAL INSTALL WORK ORDER / 安装施工单 — #${selectedOrder.orderNumber}`
      : `OFFICIAL INVOICE / 正式账单 — #${selectedOrder.orderNumber}`;
    const rowsHtml =
      selectedOrderItems.length > 0
        ? selectedOrderItems
            .map(
              (it, i) => `<tr>
                <td>${i + 1}</td>
                <td><strong>${it.productType}</strong><br/><span style="color:#5e6d66">${it.style || ""} · SKU: ${it.fabricCode || "TBD"}</span></td>
                <td>${it.width || "—"}&quot; W × ${it.height || "—"}&quot; H<br/><span style="color:#5e6d66">${it.mountType || "Inside"} · ${it.controlType || "Manual"}</span></td>
                <td>${it.notes || "—"}</td>
                <td class="num">${it.quantity}</td>
                ${isInstall ? `<td>☐ QC / ☐ Installed</td>` : `<td class="num">$${Number(it.unitPrice || 0).toFixed(2)}</td><td class="num"><strong>$${Number(it.lineTotal || 0).toFixed(2)}</strong></td>`}
              </tr>`,
            )
            .join("")
        : `<tr><td colspan="${isInstall ? 6 : 7}" style="text-align:center;color:#77857f;padding:18px">No itemized windows recorded yet.</td></tr>`;

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC",sans-serif;color:#172420;margin:30px;line-height:1.45}
  .hdr{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #143e34;padding-bottom:14px}
  h1{margin:0;color:#143e34;font-size:20px}
  .sub{font-size:11px;color:#9b7630;font-weight:700;letter-spacing:1px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:16px;font-size:12px;background:#f7f9f8;padding:12px;border-radius:8px;border:1px solid #e2e8e4}
  table{width:100%;border-collapse:collapse;margin-top:18px;font-size:12px}
  th{background:#143e34;color:#fff;text-align:left;padding:8px 9px;font-size:11px}
  td{border-bottom:1px solid #e3eae6;padding:8px 9px;vertical-align:top}
  .num{text-align:right;font-variant-numeric:tabular-nums}
  .tot{margin-top:16px;margin-left:auto;width:270px;font-size:13px}
  .tot div{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid #eceae4}
  .tot .grand{font-size:15px;font-weight:700;color:#143e34;border-top:2px solid #143e34;border-bottom:none;padding-top:7px}
  .sig{margin-top:34px;display:grid;grid-template-columns:1fr 1fr;gap:30px;font-size:12px}
  .sig div{border-top:1px solid #172420;padding-top:6px}
</style></head><body>
<div class="hdr">
  <div><h1>BRAUN INTERNATIONAL, LLC</h1><div class="sub">${isInstall ? "INSTALLATION & PACKING WORK ORDER · 施工与装箱验收单" : selectedOrder.externalPrefix?.toUpperCase() === "WH" ? "OFFICIAL WHOLESALE INVOICE · 博朗批发正式订单" : "OFFICIAL RETAIL INVOICE · 博朗零售正式订单"}</div><div style="font-size:11px;color:#55665f;margin-top:4px">2115 S. Hellman Ave, Unit E, Ontario, CA 91761</div></div>
  <div style="text-align:right;font-size:12px"><strong>Order #${selectedOrder.externalPrefix ? `${selectedOrder.externalPrefix}-` : ""}${selectedOrder.orderNumber}</strong><br/>Stage: ${selectedOrder.status}<br/>Date: ${new Date().toISOString().slice(0, 10)}</div>
</div>
<div class="grid">
  <div><strong>Customer / 客户:</strong> ${selectedOrder.customerCompany || selectedOrder.customerName || "—"}<br/><strong>Project / Sidemark:</strong> ${selectedOrder.projectName || "—"}</div>
  <div><strong>Site Address / 地址:</strong> ${selectedOrder.projectAddress || "—"}<br/><strong>Payment Status:</strong> ${selectedOrder.paymentStatus} ${Number(selectedOrder.balanceDue || 0) > 0 ? `(Balance Due: $${Number(selectedOrder.balanceDue).toFixed(2)})` : "(PAID IN FULL)"}</div>
</div>
<table><thead><tr><th>#</th><th>Product &amp; Fabric / 品类面料</th><th>Size &amp; Control / 尺寸系统</th><th>Room &amp; Notes / 房间备注</th><th class="num">Qty</th>${isInstall ? `<th>Installer Check / 验收</th>` : `<th class="num">Unit</th><th class="num">Total</th>`}</tr></thead><tbody>${rowsHtml}</tbody></table>
${
  isInstall
    ? `<div style="margin-top:16px;font-size:12px;padding:10px;background:#fff9eb;border:1px solid #e7d4a5;border-radius:8px"><strong>Pre-Departure QC / 出车前防漏件检查：</strong> ☐ Pull-down Handles 透明下拉手柄 &nbsp; ☐ Brackets &amp; Screws 安装角码螺丝 &nbsp; ☐ AOK/NOVO Motors &amp; Remotes 电机遥控器 &nbsp; ☐ Solar Panels / Smart Hub</div>`
    : `<div class="tot">
        <div><span>Grand Total / 订单总额</span><strong>$${Number(selectedOrder.grandTotal || 0).toFixed(2)}</strong></div>
        <div><span>Amount Paid / 已收金额</span><span>$${Number(selectedOrder.amountPaid || 0).toFixed(2)}</span></div>
        <div class="grand"><span>Balance Due / 待收尾款</span><span>$${Number(selectedOrder.balanceDue || 0).toFixed(2)}</span></div>
      </div>
      <div style="margin-top:14px;font-size:11px;color:#55665f"><strong>Payment Instructions:</strong> Zelle: sundagang91709@gmail.com | Chase Wire / Check payable to Braun International, LLC.</div>`
}
<div class="sig">
  <div>
    ${
      !isInstall && selectedOrderSignature?.signature
        ? `${signaturePointsToSvgHtml(selectedOrderSignature.signature.signaturePointsJson, 200, 62)}<div style="font-weight:700;color:#143e34">✓ E-Signed by ${selectedOrderSignature.signature.signerName}</div><div style="font-size:10px;color:#55665f">${new Date(selectedOrderSignature.signature.signedAtUtc).toLocaleString()} · Code: ${selectedOrderSignature.signature.verificationCode}</div>`
        : "Client Signature &amp; Date / 客户验收签字"
    }
  </div>
  <div>Braun Representative / 博朗负责人</div>
</div>
<script>window.onload=function(){window.print();}</script></body></html>`;

    const w = window.open("", "_blank", "width=940,height=740");
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
    } else {
      notify(t("请允许浏览器弹窗以打印 PDF", "Please allow pop-ups to print PDF"));
    }
  };

  const loadTeamUsers = async () => {
    setTeamOpen(true);
    try {
      const res = await fetch("/api/v4/users", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d?.users)) setTeamUsers(d.users);
      }
    } catch {
      // ignore
    }
  };

  const togglePermissionInList = (list: Permission[], perm: Permission): Permission[] =>
    list.includes(perm) ? list.filter((item) => item !== perm) : [...list, perm];

  const createTeamUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTeam(true);
    try {
      const createdSnapshot = {
        displayName: teamForm.displayName.trim(),
        username: teamForm.username.trim().toLowerCase(),
        email: teamForm.email.trim().toLowerCase(),
        password: teamForm.password,
        status: teamForm.status,
      };
      const res = await fetch("/api/v4/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: teamForm.displayName,
          username: teamForm.username,
          email: teamForm.email,
          phone: teamForm.phone,
          role: teamForm.role,
          customerId: teamForm.role === "customer" && teamForm.customerId ? Number(teamForm.customerId) : undefined,
          status: teamForm.status,
          password: teamForm.password,
          permissions: teamForm.role === "owner" ? undefined : teamForm.permissions,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || t("创建失败", "Failed to create user"));
      setLastCreatedAccount(createdSnapshot);
      setTeamForm({
        displayName: "",
        username: "",
        email: "",
        phone: "",
        role: "sales",
        status: "active",
        password: "",
        permissions: defaultGrantablePermissionsForRole("sales"),
      });
      notify(t(`新账号 ${d.user?.username} (${d.user?.role}) 已创建`, `Account ${d.user?.username} created`));
      await Promise.all([loadTeamUsers(), refreshAllD1()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : t("创建失败", "Error"));
    } finally {
      setSavingTeam(false);
    }
  };

  const startEditUser = (u: D1TeamUser) => {
    setEditingUserId(u.id);
    const grantableSet = new Set(GRANTABLE_PERMISSIONS.map((p) => p.key));
    const currentPerms = Array.isArray(u.permissions)
      ? u.permissions.filter((p) => grantableSet.has(p))
      : defaultGrantablePermissionsForRole(u.role);
    setEditUserForm({
      displayName: u.displayName || "",
      phone: u.phone || "",
      role: u.role,
      status: u.status === "pending" ? "pending" : u.status === "disabled" ? "disabled" : "active",
      newPassword: "",
      permissions: currentPerms,
    });
  };

  const saveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserId) return;
    setSavingEditUser(true);
    try {
      const payload: Record<string, unknown> = {
        userId: editingUserId,
        displayName: editUserForm.displayName,
        phone: editUserForm.phone,
        role: editUserForm.role,
        status: editUserForm.status,
        permissions: editUserForm.role === "owner" ? undefined : editUserForm.permissions,
      };
      if (editUserForm.newPassword.trim()) {
        payload.newPassword = editUserForm.newPassword.trim();
      }
      const res = await fetch("/api/v4/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || t("更新权限失败", "Failed to update permissions"));
      setEditingUserId(null);
      notify(t("账号权限与登录设置已保存", "Account permissions & access saved"));
      await Promise.all([loadTeamUsers(), refreshAllD1()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : t("保存失败", "Error"));
    } finally {
      setSavingEditUser(false);
    }
  };

  const toggleTeamUserStatus = async (u: D1TeamUser) => {
    const nextStatus = u.status === "active" ? "disabled" : "active";
    try {
      const res = await fetch("/api/v4/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: u.id, status: nextStatus }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || t("操作失败", "Failed"));
      setTeamUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, status: nextStatus } : x)));
      notify(
        nextStatus === "active"
          ? t(`已授权 ${u.displayName} 登录系统`, `Authorized ${u.displayName} to sign in`)
          : t(`已停用 ${u.displayName} 并立即强制下线`, `Disabled ${u.displayName} and revoked active sessions`),
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : t("操作失败", "Error"));
    }
  };

  const deleteTeamUser = async (u: D1TeamUser) => {
    const ok = window.confirm(
      t(
        `确定永久删除账号「${u.displayName} (${u.username || u.email})」？该账号将被立即踢出下线且无法登录。`,
        `Permanently delete account "${u.displayName} (${u.username || u.email})"? Their sessions will be revoked immediately.`,
      ),
    );
    if (!ok) return;
    try {
      const res = await fetch(`/api/v4/users?userId=${u.id}`, { method: "DELETE" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || t("删除失败", "Failed to delete"));
      if (editingUserId === u.id) setEditingUserId(null);
      setTeamUsers((prev) => prev.filter((x) => x.id !== u.id));
      notify(t(`已删除账号 ${u.displayName}`, `Deleted account ${u.displayName}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t("删除失败", "Error"));
    }
  };

  const recordDirectOrderPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !drawerPayAmount) return;
    setSavingOrderFin(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(selectedOrder.orderNumber)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addPayment: Number(drawerPayAmount) }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || t("入账失败", "Payment failed"));
      notify(t(`订单 #${selectedOrder.orderNumber} 已入账 $${Number(drawerPayAmount).toFixed(2)}`, `Recorded $${Number(drawerPayAmount).toFixed(2)} payment`));
      await Promise.all([loadOrderDetails(selectedOrder), refreshAllD1()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : t("入账失败", "Error"));
    } finally {
      setSavingOrderFin(false);
    }
  };

  const saveOrderFinancials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSavingOrderFin(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(selectedOrder.orderNumber)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discountAmount: Number(drawerFees.discountAmount) || 0,
          taxAmount: Number(drawerFees.taxAmount) || 0,
          installationFee: Number(drawerFees.installationFee) || 0,
          shippingCharge: Number(drawerFees.shippingCharge) || 0,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || t("保存失败", "Save failed"));
      notify(t(`订单 #${selectedOrder.orderNumber} 费用与总额已更新`, `Order #${selectedOrder.orderNumber} totals updated`));
      await Promise.all([loadOrderDetails(selectedOrder), refreshAllD1()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : t("保存失败", "Error"));
    } finally {
      setSavingOrderFin(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/v4/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    location.href = "/login";
  };

  const kpis = useMemo(() => {
    const totalRevenue = orders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    const totalBalance = orders.reduce((s, o) => s + Math.max(0, Number(o.balanceDue || 0)), 0);
    const unpaidCount = orders.filter((o) => Number(o.balanceDue || 0) > 0.01).length;
    const signedOrders = orders.filter((o) => o.signatureStatus === "signed").length;
    const unsignedOrders = orders.length - signedOrders;
    const pendingSigs = invoices.filter((i) => i.signatureRequest?.status === "pending" || i.signatureRequest?.status === "viewed").length;
    return { totalRevenue, totalBalance, unpaidCount, signedOrders, unsignedOrders, pendingSigs };
  }, [orders, invoices]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedOrder(null);
        setNewOrderOpen(false);
        setNewCustomerOpen(false);
        setNewFactoryOpen(false);
        setNewCarrierOpen(false);
        setPayInvoice(null);
        setTeamOpen(false);
        setGlobalQuery("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStageFilter !== "all" && o.status !== orderStageFilter) return false;
      if (orderPayFilter === "unpaid" && Number(o.balanceDue || 0) <= 0.01) return false;
      if (orderPayFilter === "paid" && Number(o.balanceDue || 0) > 0.01) return false;
      const isWh = o.orderType === "wholesale" || o.externalPrefix?.toUpperCase() === "WH";
      if (orderTypeFilter === "retail" && isWh) return false;
      if (orderTypeFilter === "wholesale" && !isWh) return false;
      if (orderTypeFilter === "signed" && o.signatureStatus !== "signed") return false;
      if (orderTypeFilter === "unsigned" && o.signatureStatus === "signed") return false;
      if (!q) return true;
      return `${o.orderNumber} ${o.externalPrefix || ""} ${o.customerCompany || ""} ${o.customerName || ""} ${o.projectName || ""} ${o.projectAddress || ""} ${o.status} ${o.signerName || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, orderSearch, orderPayFilter, orderTypeFilter, orderStageFilter]);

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
    const useQuickCustomer = newOrderQuickCustomer || customers.length === 0;
    if (!useQuickCustomer && !newOrderForm.customerId) {
      notify(t("请先选择客户或切换到快速新建客户", "Please select a customer or create one inline"));
      return;
    }
    if (useQuickCustomer && !newOrderForm.quickCustomerName.trim()) {
      notify(t("请填写新客户名称", "Enter new customer name"));
      return;
    }
    setCreatingOrder(true);
    try {
      let targetCustomerId = Number(newOrderForm.customerId);
      if (useQuickCustomer) {
        const cleanName = newOrderForm.quickCustomerName.trim();
        const fallbackSlug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "") || "client";
        const phoneDigits = newOrderForm.quickCustomerPhone.replace(/\D/g, "").slice(-4) || Date.now().toString().slice(-4);
        const email =
          newOrderForm.quickCustomerEmail.trim() || `${fallbackSlug}.${phoneDigits}@client.braunblinds.local`;
        const cRes = await fetch("/api/v4/customers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: cleanName,
            companyName: newOrderForm.quickCustomerCompany.trim() || cleanName,
            contactName: cleanName,
            email,
            phone: newOrderForm.quickCustomerPhone.trim(),
            customerType: newOrderForm.quickCustomerType,
            confirmCreate: true,
          }),
        });
        const cData = await cRes.json();
        if (!cRes.ok) throw new Error(cData.error || t("新建客户失败", "Failed to create customer"));
        targetCustomerId = Number(cData.customer?.id);
      }

      const res = await fetch("/api/v4/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: targetCustomerId,
          projectName: newOrderForm.projectName,
          projectAddress: newOrderForm.projectAddress,
          externalPrefix: newOrderForm.externalPrefix,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("创建失败", "Failed to create order"));
      setNewOrderOpen(false);
      setNewOrderQuickCustomer(false);
      setNewOrderForm({
        customerId: "",
        quickCustomerName: "",
        quickCustomerCompany: "",
        quickCustomerPhone: "",
        quickCustomerEmail: "",
        quickCustomerType: "retail",
        projectName: "",
        projectAddress: "",
        externalPrefix: "SO",
      });
      notify(t(`新订单 #${data.order?.orderNumber} 已写入云端数据库，可直接添加窗位`, `Order #${data.order?.orderNumber} created in D1`));
      await refreshAllD1();
      if (data.order) {
        setTab("orders");
        void loadOrderDetails(data.order as D1Order);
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

  const canUseTab = (key: ErpTab) => {
    if (!user || user.role === "owner") return true;
    if (key === "today") return true;
    if (key === "orders") {
      return (
        userHasPermission(user, "orders.view.all") ||
        userHasPermission(user, "orders.view.assigned") ||
        userHasPermission(user, "orders.create") ||
        userHasPermission(user, "orders.edit") ||
        userHasPermission(user, "customers.manage")
      );
    }
    if (key === "catalog") {
      return userHasPermission(user, "catalog.manage") || userHasPermission(user, "pricing.view.wholesale");
    }
    if (key === "supply") {
      return (
        userHasPermission(user, "measure.access") ||
        userHasPermission(user, "factory.update") ||
        userHasPermission(user, "shipping.manage") ||
        userHasPermission(user, "installation.update")
      );
    }
    if (key === "finance") {
      return userHasPermission(user, "finance.view") || userHasPermission(user, "payments.manage");
    }
    return false;
  };

  const navItems: Array<{ key: ErpTab; zh: string; en: string; badge?: number }> = [
    { key: "today", zh: "1. 今日工作台", en: "1. Today", badge: leads.measures.length + leads.swatches.length + kpis.unpaidCount || undefined },
    { key: "orders", zh: "2. 订单中心", en: "2. Orders", badge: orders.length || undefined },
    { key: "catalog", zh: "3. 产品与价格", en: "3. Catalog & Pricing" },
    { key: "supply", zh: "4. 供应链与现场", en: "4. Supply & Field" },
    { key: "finance", zh: "5. 财务与 ERP", en: "5. Finance & ERP" },
  ].filter((item) => canUseTab(item.key));

  const activeTab: ErpTab = navItems.some((item) => item.key === tab) ? tab : "today";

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
            <div className="relative hidden md:block">
              <input
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder={t("🔍 快搜订单/客户...", "🔍 Quick search...")}
                className="w-44 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white placeholder-[#a7c2b7] outline-none focus:w-56 focus:border-[#d6aa58] focus:bg-[#0d2721]"
              />
              {globalQuery.trim().length >= 2 && (
                <div className="absolute right-0 top-10 z-50 w-80 overflow-hidden rounded-xl border border-[#d6ddd9] bg-white text-[#172420] shadow-2xl">
                  <div className="border-b border-[#edf1ee] bg-[#f8faf8] px-3 py-1.5 text-[10px] font-bold uppercase text-[#6d7b75]">
                    {t("快捷搜索结果", "Instant Matches")}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#edf1ee]">
                    {orders
                      .filter((o) =>
                        `${o.orderNumber} ${o.customerCompany || ""} ${o.customerName || ""} ${o.projectName || ""} ${o.projectAddress || ""}`
                          .toLowerCase()
                          .includes(globalQuery.trim().toLowerCase()),
                      )
                      .slice(0, 5)
                      .map((o) => (
                        <button
                          key={`go-${o.id}`}
                          type="button"
                          onClick={() => {
                            setGlobalQuery("");
                            setTab("orders");
                            void loadOrderDetails(o);
                          }}
                          className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#f2f7f4]"
                        >
                          <div>
                            <div className="font-bold text-[#143e34]">#{o.orderNumber} · {o.projectName || o.customerCompany}</div>
                            <div className="text-[10px] text-[#6d7b75]">{o.customerCompany || o.customerName} · {o.status}</div>
                          </div>
                          <span className="font-mono font-bold text-[#143e34]">${Number(o.grandTotal || 0).toFixed(0)}</span>
                        </button>
                      ))}
                    {customers
                      .filter((c) =>
                        `${c.customerNumber} ${c.displayName} ${c.companyName || ""} ${c.phone || ""} ${c.email || ""}`
                          .toLowerCase()
                          .includes(globalQuery.trim().toLowerCase()),
                      )
                      .slice(0, 4)
                      .map((c) => (
                        <button
                          key={`gc-${c.id}`}
                          type="button"
                          onClick={() => {
                            setCustomerSearch(c.displayName);
                            setGlobalQuery("");
                            setTab("orders");
                            setOrdersSubView("customers");
                          }}
                          className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#f2f7f4]"
                        >
                          <div>
                            <div className="font-bold text-[#143e34]">👤 {c.displayName}</div>
                            <div className="text-[10px] text-[#6d7b75]">{c.phone || c.email} · {c.customerType}</div>
                          </div>
                          <span className="text-[10px] font-semibold text-[#9b7630]">{c.customerNumber}</span>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
            <Link href="/" className="rounded-lg px-2.5 py-1.5 text-[#c7dbd2] hover:bg-white/10">
              {t("公开官网", "Storefront")}
            </Link>
            <a href="/trade" className="rounded-lg px-2.5 py-1.5 text-[#c7dbd2] hover:bg-white/10">
              {t("批发门户", "Trade")}
            </a>
            {user?.role === "owner" && (
              <button
                type="button"
                onClick={() => void loadTeamUsers()}
                className="rounded-lg border border-[#d6aa58]/60 bg-[#d6aa58]/15 px-2.5 py-1.5 font-bold text-[#f3d99d] hover:bg-[#d6aa58]/25"
              >
                🔐 {t("权限与账号", "Access")}
              </button>
            )}
            <a href="/hub" className="hidden rounded-lg px-2.5 py-1.5 text-[#c7dbd2] hover:bg-white/10 lg:inline-block">
              {t("全部模块", "All Modules")}
            </a>
            <button
              type="button"
              onClick={() => setLang(isZh ? "en" : "zh-CN")}
              className="rounded-lg border border-white/25 px-2.5 py-1.5 font-semibold"
            >
              {isZh ? "EN" : "中文"}
            </button>
            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden rounded-lg bg-white/10 px-3 py-1.5 text-[11px] sm:inline-block">
                  {user.displayName} ({user.role})
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-white/25 px-2.5 py-1.5 text-[11px] text-[#e6f0ec] hover:bg-white/10"
                >
                  {t("退出", "Sign Out")}
                </button>
              </div>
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
                  activeTab === item.key
                    ? "bg-[#f4eee1] text-[#143e34] shadow"
                    : "text-[#cde0d8] hover:bg-white/10 hover:text-white"
                }`}
              >
                <span>{isZh ? item.zh : item.en}</span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      activeTab === item.key ? "bg-[#c66a48] text-white" : "bg-white/15 text-white"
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
        {activeTab === "today" && (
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
              <button
                type="button"
                onClick={() => {
                  setOrderTypeFilter("unsigned");
                  setOrdersSubView("orders");
                  setTab("orders");
                }}
                className="rounded-2xl border border-[#dfe6e1] bg-white p-5 text-left shadow-xs transition hover:border-[#143e34]"
              >
                <div className="text-[11px] font-semibold text-[#6d7b75]">{t("客户签字进度（已签 / 待签）", "Order Signatures (Signed / Unsigned)")}</div>
                <div className="mt-2 font-serif text-3xl text-[#17603f]">
                  {kpis.signedOrders} <span className="text-lg text-[#9b7630]">/ {kpis.unsignedOrders}</span>
                </div>
                <div className="mt-1 text-[11px] text-[#64736c]">
                  {t(`共 ${customers.length} 位客户 · 点击查看待签订单 →`, `${customers.length} customers · Click to view unsigned →`)}
                </div>
              </button>
            </div>

            {/* Visual Order Pipeline Funnel (click any stage to filter Orders) */}
            {orders.length > 0 && (
              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#9b7630]">
                    {t("全公司订单进度漏斗（点击任意阶段直达筛选）", "LIVE ORDER PIPELINE (CLICK STAGE TO FILTER)")}
                  </div>
                  <span className="text-[11px] font-semibold text-[#55665f]">
                    {t("订单总金额：", "Pipeline Value: ")}${kpis.totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {(["draft", "quoted", "confirmed", "in_production", "shipped", "installation_scheduled"] as const).map((st) => {
                    const meta = getStageMeta(st, isZh);
                    const count = orders.filter((o) => o.status === st).length;
                    const amt = orders.filter((o) => o.status === st).reduce((s, o) => s + Number(o.grandTotal || 0), 0);
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setOrderStageFilter(st);
                          setOrdersSubView("orders");
                          setTab("orders");
                        }}
                        className="rounded-xl border border-[#e3eae6] bg-[#f9fbfa] p-3 text-left transition hover:border-[#143e34] hover:bg-[#eef5f1]"
                      >
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                        <div className="mt-2 font-serif text-2xl text-[#143e34]">{count}</div>
                        <div className="text-[10px] text-[#6d7b75]">${amt.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const collected = Math.max(0, kpis.totalRevenue - kpis.totalBalance);
                  const pct = kpis.totalRevenue > 0 ? Math.min(100, (collected / kpis.totalRevenue) * 100) : 0;
                  return (
                    <div className="mt-4 border-t border-[#edf1ee] pt-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#45564f]">
                          {t("全公司已收款进度（现金流回款率）", "Company Cash Collection Rate")}
                        </span>
                        <span className="font-mono font-bold text-[#143e34]">
                          ${collected.toLocaleString(undefined, { maximumFractionDigits: 0 })} / $
                          {kpis.totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#e9eeeb]">
                        <div className="h-full rounded-full bg-[#1c6b4e] transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Quick Daily Actions */}
            <div className="rounded-2xl border border-[#dfe6e1] bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#9b7630]">
                  {t("高频日常快捷操作（一步直达）", "QUICK DAILY ACTIONS")}
                </div>
                <a href="/hub" className="text-[11px] font-semibold text-[#1f5b49] hover:underline">
                  {t("12 个核心模块索引 →", "12 Core Modules →")}
                </a>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => {
                    setNewOrderForm((prev) => ({ ...prev, externalPrefix: "SO" }));
                    setNewOrderOpen(true);
                  }}
                  className="rounded-xl border border-[#143e34]/25 bg-[#eef6f2] p-4 text-left transition hover:border-[#143e34]"
                >
                  <div className="text-sm font-bold text-[#143e34]">+ {t("新建零售订单 (SO)", "New Retail Order (SO)")}</div>
                  <div className="mt-1 text-xs text-[#4b6359]">{t("录入真实业主订单、报价与现场签字", "Create retail order, quote & e-sign")}</div>
                </button>
                <a
                  href="/trade"
                  className="rounded-xl border border-[#c99d46]/50 bg-[#fdf8ec] p-4 transition hover:border-[#9b7630]"
                >
                  <div className="text-sm font-bold text-[#8c6115]">⚡ {t("批发极速批单 (WH)", "Wholesale Grid Order (WH)")}</div>
                  <div className="mt-1 text-xs text-[#6d5a34]">{t("批量录窗、折扣免税、签字与 PDF", "Bulk grid, trade pricing & e-sign")}</div>
                </a>
                <a
                  href="/invoices"
                  className="rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-4 transition hover:border-[#143e34] hover:bg-[#eef5f1]"
                >
                  <div className="text-sm font-bold text-[#143e34]">
                    ✍️ {t("零售/批发签字总表", "Invoice E-Signatures")}
                  </div>
                  <div className="mt-1 text-xs text-[#64736c]">
                    {t(`待签 ${kpis.unsignedOrders} 单 · 一键发签字与付款链接`, `${kpis.unsignedOrders} unsigned · Send sign & pay links`)}
                  </div>
                </a>
                <a
                  href="/factories"
                  className="rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-4 transition hover:border-[#143e34] hover:bg-[#eef5f1]"
                >
                  <div className="text-sm font-bold text-[#143e34]">
                    🏭 {t(`合作工厂档案 (${d1Factories.length})`, `Partner Factories (${d1Factories.length})`)}
                  </div>
                  <div className="mt-1 text-xs text-[#64736c]">{t("维护布艺/卷帘/轨道厂，支持一单拆多厂", "Manage factories for multi-factory orders")}</div>
                </a>
                <a
                  href="/logistics-companies"
                  className="rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-4 transition hover:border-[#143e34] hover:bg-[#eef5f1]"
                >
                  <div className="text-sm font-bold text-[#143e34]">
                    🚚 {t(`中国/美国物流 (${d1LogisticsCompanies.length})`, `China/US Logistics (${d1LogisticsCompanies.length})`)}
                  </div>
                  <div className="mt-1 text-xs text-[#64736c]">{t("管理中国货代、中美专线与美国本地快递", "Manage China forwarders & US carriers")}</div>
                </a>
                <a
                  href="/cornice"
                  className="rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-4 transition hover:border-[#143e34] hover:bg-[#eef5f1]"
                >
                  <div className="text-sm font-bold text-[#143e34]">📐 {t("软包窗帘盒出图中心", "Cornice CAD & Order Studio")}</div>
                  <div className="mt-1 text-xs text-[#64736c]">{t("7 款造型出图、拼接/用布算料直写订单", "7 profiles, splice/yardage & ERP sync")}</div>
                </a>
                <a
                  href="/installations"
                  className="rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-4 transition hover:border-[#143e34] hover:bg-[#eef5f1]"
                >
                  <div className="text-sm font-bold text-[#143e34]">🔧 {t("安装排期与售后", "Installs & Aftercare")}</div>
                  <div className="mt-1 text-xs text-[#64736c]">{t("南加州安装师傅任务与保修工单", "SoCal installer schedule & warranty")}</div>
                </a>
                {user?.role === "owner" ? (
                  <button
                    type="button"
                    onClick={() => void loadTeamUsers()}
                    className="rounded-xl border border-[#d6aa58] bg-[#fffaf0] p-4 text-left transition hover:bg-[#fdf3db]"
                  >
                    <div className="text-sm font-bold text-[#143e34]">🔐 {t("老板权限与账号授权", "Owner Access & Roles")}</div>
                    <div className="mt-1 text-xs text-[#6d5a34]">{t("审批谁能登录并精确勾选 12 项权限", "Control login access & 12 custom permissions")}</div>
                  </button>
                ) : (
                  <a
                    href="/calculators"
                    className="rounded-xl border border-[#e3eae6] bg-[#f8faf8] p-4 transition hover:border-[#143e34] hover:bg-[#eef5f1]"
                  >
                    <div className="text-sm font-bold text-[#143e34]">🧮 {t("产品报价计算器", "Pricing Calculators")}</div>
                    <div className="mt-1 text-xs text-[#64736c]">{t("Braun 与 Z 系列 800 规格算价", "Braun & Z-Series 800-SKU pricing")}</div>
                  </a>
                )}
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
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void convertLeadToD1Order({
                              name: to.dealerCompany,
                              sidemark: to.sidemark,
                              customerType: "wholesale",
                            })
                          }
                          className="rounded-lg bg-[#143e34] py-1.5 font-semibold text-white hover:bg-[#1e5749]"
                        >
                          {t("转为正式订单", "Create D1 Order")}
                        </button>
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
                          className="rounded-lg bg-[#eef5f1] py-1.5 font-semibold text-[#143e34] hover:bg-[#dcebe3]"
                        >
                          {t("毛利核算 →", "Margin →")}
                        </button>
                      </div>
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
                      <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dce8e1] bg-[#f4f9f6] p-3">
                        <div>
                          <div className="font-bold text-[#143e34]">📐 {t("测量预约", "Measure")}: {m.name} · {m.phone}</div>
                          <div className="mt-0.5 text-[#5b6a63]">{m.address} {m.preferredDate ? `· ${m.preferredDate}` : ""}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void convertLeadToD1Order({ name: m.name, phone: m.phone, email: m.email, address: m.address, sidemark: `${m.name} Measure` })}
                          className="rounded-lg bg-[#143e34] px-3 py-1.5 text-[11px] font-bold text-white"
                        >
                          {t("一键建档转订单", "Convert to Order")}
                        </button>
                      </div>
                    ))}
                    {leads.swatches.map((s) => (
                      <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#eadcc0] bg-[#fdf9ef] p-3">
                        <div>
                          <div className="font-bold text-[#8a6116]">🎨 {t("色卡寄样", "Swatch Kit")}: {s.name} · {s.phone}</div>
                          <div className="mt-0.5 text-[#6b5a34]">{s.address}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void convertLeadToD1Order({ name: s.name, phone: s.phone, email: s.email, address: s.address, sidemark: `${s.name} Swatches` })}
                          className="rounded-lg border border-[#c99d46] bg-white px-3 py-1.5 text-[11px] font-bold text-[#8a6116]"
                        >
                          {t("建档转订单", "To Order")}
                        </button>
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
                            void loadOrderDetails(o);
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
        {activeTab === "orders" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-serif text-2xl text-[#143e34]">{t("一单到底 · 订单与客户 CRM 中心", "Unified Orders & Customers CRM")}</h1>
                <p className="text-xs text-[#64736c]">
                  {t("点击任意订单打开右侧 6 合 1 抽屉（改进度、增删窗位、打发票/施工单、发广州工厂）；也可切换查看全部客户 CRM。", "Click any order for the 6-in-1 drawer (stages, line items, Invoice/Install PDF, Factory PO) or switch to Customer CRM.")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="flex rounded-xl border border-[#d6ddd9] bg-white p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setOrdersSubView("orders")}
                    className={`rounded-lg px-3 py-1.5 ${ordersSubView === "orders" ? "bg-[#143e34] text-white" : "text-[#475851]"}`}
                  >
                    {t(`全部订单 (${orders.length})`, `Orders (${orders.length})`)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrdersSubView("customers")}
                    className={`rounded-lg px-3 py-1.5 ${ordersSubView === "customers" ? "bg-[#143e34] text-white" : "text-[#475851]"}`}
                  >
                    {t(`客户 CRM (${customers.length})`, `Customers (${customers.length})`)}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setNewCustomerOpen(true)}
                  className="rounded-lg border border-[#143e34] bg-white px-3.5 py-2 text-xs font-bold text-[#143e34] hover:bg-[#eef5f1]"
                >
                  + {t("新建客户", "New Customer")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const header = ["Order#", "Customer", "Project", "Address", "Stage", "PaymentStatus", "TotalUSD", "PaidUSD", "BalanceDueUSD"];
                    const csvLines = [
                      header.join(","),
                      ...filteredOrders.map((o) =>
                        [
                          `${o.externalPrefix ? `${o.externalPrefix}-` : ""}${o.orderNumber}`,
                          o.customerCompany || o.customerName || "",
                          o.projectName || "",
                          o.projectAddress || "",
                          o.status,
                          o.paymentStatus,
                          Number(o.grandTotal || 0).toFixed(2),
                          Number(o.amountPaid || 0).toFixed(2),
                          Number(o.balanceDue || 0).toFixed(2),
                        ]
                          .map((v) => `"${String(v).replaceAll('"', '""')}"`)
                          .join(","),
                      ),
                    ];
                    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(blob);
                    a.download = `Braun-Orders-${new Date().toISOString().slice(0, 10)}.csv`;
                    a.click();
                    URL.revokeObjectURL(a.href);
                    notify(t(`已导出 ${filteredOrders.length} 条订单 CSV`, `Exported ${filteredOrders.length} orders to CSV`));
                  }}
                  className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2 text-xs font-semibold text-[#143e34] hover:bg-[#f2f6f4]"
                >
                  ⬇ {t("导出订单 CSV", "Export CSV")}
                </button>
                <button
                  type="button"
                  onClick={() => setNewOrderOpen(true)}
                  className="rounded-lg bg-[#143e34] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e5749]"
                >
                  + {t("新建云端订单", "New Cloud Order")}
                </button>
              </div>
            </div>

            {ordersSubView === "customers" ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dfe6e1] bg-white p-3">
                  <input
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder={t("搜索客户名、公司、邮箱、电话、类型...", "Search customer name, company, email, phone...")}
                    className="min-w-[240px] flex-1 rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                  />
                  <Link href="/customers" className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-semibold text-[#143e34]">
                    {t("高级客户管理页 →", "Full Customer Admin →")}
                  </Link>
                </div>
                <div className="overflow-hidden rounded-2xl border border-[#dfe6e1] bg-white shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#e4eae6] bg-[#f8faf8] text-[10px] uppercase text-[#77857f]">
                          <th className="px-4 py-3">{t("编号", "ID")}</th>
                          <th className="px-4 py-3">{t("客户 / 公司", "Customer / Company")}</th>
                          <th className="px-4 py-3">{t("类型", "Type")}</th>
                          <th className="px-4 py-3">{t("联系方式", "Contact")}</th>
                          <th className="px-4 py-3 text-right">{t("订单数 / 累计额", "Orders / Spend")}</th>
                          <th className="px-4 py-3 text-right">{t("待收尾款", "Balance")}</th>
                          <th className="px-4 py-3 text-right">{t("快捷操作", "Action")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#edf1ee]">
                        {customers
                          .filter((c) => {
                            const q = customerSearch.trim().toLowerCase();
                            if (!q) return true;
                            return `${c.customerNumber} ${c.displayName} ${c.companyName || ""} ${c.email || ""} ${c.phone || ""} ${c.customerType}`
                              .toLowerCase()
                              .includes(q);
                          })
                          .map((c) => {
                            const custOrders = orders.filter((o) => o.customerId === c.id);
                            const spend = custOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
                            const bal = custOrders.reduce((s, o) => s + Number(o.balanceDue || 0), 0);
                            return (
                              <tr key={c.id} className="hover:bg-[#f8faf8]">
                                <td className="px-4 py-3 font-mono font-bold text-[#143e34]">{c.customerNumber}</td>
                                <td className="px-4 py-3">
                                  <div className="font-semibold text-[#143e34]">{c.displayName}</div>
                                  {c.companyName && c.companyName !== c.displayName && (
                                    <div className="text-[11px] text-[#7c8a84]">{c.companyName}</div>
                                  )}
                                </td>
                                <td className="px-4 py-3">
                                  <span className="rounded-full bg-[#eef5f1] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#1b5a47]">
                                    {c.customerType}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <div>{c.phone || "—"}</div>
                                  <div className="text-[11px] text-[#7c8a84]">{c.email || "—"}</div>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <strong>${spend.toFixed(2)}</strong>
                                  <div className="text-[11px] text-[#7c8a84]">{custOrders.length} {t("单", "orders")}</div>
                                </td>
                                <td className={`px-4 py-3 text-right font-bold ${bal > 0 ? "text-[#b45439]" : "text-[#2c7a5b]"}`}>
                                  ${bal.toFixed(2)}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setNewOrderQuickCustomer(false);
                                        setNewOrderForm((prev) => ({
                                          ...prev,
                                          customerId: String(c.id),
                                          projectName: "",
                                          projectAddress: "",
                                          externalPrefix: c.customerType === "wholesale" || c.customerType === "contractor" ? "WH" : "SO",
                                        }));
                                        setNewOrderOpen(true);
                                      }}
                                      className="rounded-lg bg-[#143e34] px-2.5 py-1 text-[11px] font-bold text-white"
                                    >
                                      + {t("建订单", "New Order")}
                                    </button>
                                    <a
                                      href={`/customers/${c.id}`}
                                      className="rounded-lg border border-[#d6ddd9] px-2.5 py-1 text-[11px] font-semibold text-[#143e34]"
                                    >
                                      {t("档案", "Profile")}
                                    </a>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <>
            {/* Stage Pipeline Filter Pills */}
            <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setOrderStageFilter("all")}
                className={`rounded-full px-3 py-1 transition ${
                  orderStageFilter === "all" ? "bg-[#143e34] text-white" : "border border-[#d6ddd9] bg-white text-[#485952] hover:border-[#143e34]"
                }`}
              >
                {t(`全部阶段 (${orders.length})`, `All Stages (${orders.length})`)}
              </button>
              {ORDER_STAGE_OPTIONS.filter((st) => orders.some((o) => o.status === st.value) || orderStageFilter === st.value).map((st) => {
                const cnt = orders.filter((o) => o.status === st.value).length;
                const active = orderStageFilter === st.value;
                return (
                  <button
                    key={st.value}
                    type="button"
                    onClick={() => setOrderStageFilter(st.value)}
                    className={`rounded-full px-3 py-1 transition ${
                      active ? "bg-[#143e34] text-white" : "border border-[#d6ddd9] bg-white text-[#485952] hover:border-[#143e34]"
                    }`}
                  >
                    {isZh ? st.zh : st.en} ({cnt})
                  </button>
                );
              })}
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
                  ["all", t("全类型", "All Types")],
                  ["retail", t("零售 SO", "Retail")],
                  ["wholesale", t("批发 WH", "Wholesale")],
                  ["signed", t("✍️ 已签字", "Signed")],
                  ["unsigned", t("⏳ 待签字", "Unsigned")],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={`type-${k}`}
                  type="button"
                  onClick={() => setOrderTypeFilter(k)}
                  className={`rounded-lg px-2.5 py-2 text-xs font-semibold ${
                    orderTypeFilter === k ? "bg-[#9b7630] text-white" : "border border-[#d6ddd9] bg-[#faf8f4] text-[#485952]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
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
                          void loadOrderDetails(o);
                        }}
                        className="cursor-pointer hover:bg-[#f5f9f6]"
                      >
                        <td className="px-4 py-3 font-mono font-bold text-[#143e34]">
                          <div>
                            {o.externalPrefix ? `${o.externalPrefix}-` : ""}
                            {o.orderNumber}
                          </div>
                          <span
                            className={`mt-0.5 inline-block rounded-full px-1.5 py-0.5 font-sans text-[9px] font-bold ${
                              o.orderType === "wholesale" || o.externalPrefix?.toUpperCase() === "WH"
                                ? "bg-[#fdf3db] text-[#8c6115]"
                                : "bg-[#e7f1fb] text-[#1c5286]"
                            }`}
                          >
                            {o.orderType === "wholesale" || o.externalPrefix?.toUpperCase() === "WH"
                              ? t("批发", "WH")
                              : t("零售", "SO")}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold">{o.customerCompany || o.customerName}</td>
                        <td className="px-4 py-3">
                          <div>{o.projectName || "—"}</div>
                          <div className="text-[11px] text-[#7c8a84]">{o.projectAddress || ""}</div>
                        </td>
                        <td className="px-4 py-3">
                          {(() => {
                            const meta = getStageMeta(o.status, isZh);
                            return (
                              <>
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}>
                                    {meta.label}
                                  </span>
                                  {o.signatureStatus === "signed" ? (
                                    <span
                                      title={o.signerName ? `${o.signerName} (${o.verificationCode || ""})` : undefined}
                                      className="rounded-full bg-[#dff3e7] px-2 py-0.5 text-[10px] font-bold text-[#17603f]"
                                    >
                                      ✍️ {t("已签字", "Signed")}
                                    </span>
                                  ) : o.signatureStatus === "pending" || o.signatureStatus === "viewed" ? (
                                    <span className="rounded-full bg-[#fef3d6] px-2 py-0.5 text-[10px] font-bold text-[#8c6115]">
                                      ⏳ {t("待签字", "Awaiting Sign")}
                                    </span>
                                  ) : o.signatureStatus === "declined" ? (
                                    <span className="rounded-full bg-[#fbece8] px-2 py-0.5 text-[10px] font-bold text-[#9e3622]">
                                      ⚠ {t("已退回", "Declined")}
                                    </span>
                                  ) : null}
                                </div>
                                {((o.itemCount || 0) > 0 || (o.factoryCount || 0) > 0 || (o.shipmentCount || 0) > 0) && (
                                  <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                                    {(o.itemCount || 0) > 0 && (
                                      <span className="rounded bg-[#f1f4f2] px-1.5 py-0.5 font-semibold text-[#354c43]">
                                        🪟 {o.itemCount}
                                      </span>
                                    )}
                                    {(o.factoryCount || 0) > 0 && (
                                      <span className="rounded bg-[#fdf4df] px-1.5 py-0.5 font-semibold text-[#8c6115]">
                                        🏭 {o.completedFactories || 0}/{o.factoryCount}
                                      </span>
                                    )}
                                    {(o.shipmentCount || 0) > 0 && (
                                      <span className="rounded bg-[#e7f1fb] px-1.5 py-0.5 font-semibold text-[#1c5286]">
                                        🚚 {o.arrivedShipments || 0}/{o.shipmentCount}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">${Number(o.grandTotal || 0).toFixed(2)}</td>
                        <td className={`px-4 py-3 text-right font-bold ${Number(o.balanceDue || 0) > 0 ? "text-[#b45439]" : "text-[#2c7a5b]"}`}>
                          ${Number(o.balanceDue || 0).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void loadOrderDetails(o, "quote");
                              }}
                              className="rounded-md border border-[#c99d46] bg-[#fdf8ec] px-2 py-1 text-[10px] font-bold text-[#8c6115] hover:bg-[#f6ead0]"
                            >
                              ✍️ {o.signatureStatus === "signed" ? t("查签", "Signed") : t("签字", "Sign")}
                            </button>
                            <span className="font-semibold text-[#1f5b49]">{t("详情 →", "Open →")}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredOrders.length === 0 && (
                  <div className="p-10 text-center text-xs text-[#798781]">
                    {orders.length === 0 ? (
                      <div className="mx-auto max-w-md space-y-3">
                        <div className="font-serif text-lg text-[#143e34]">
                          {t("数据库已清空，准备录入第一笔真实订单", "Clean Database Ready for Live Orders")}
                        </div>
                        <p className="text-xs text-[#64736c]">
                          {t(
                            "支持在弹窗内一步完成「新建客户 + 创建正式订单」，创建后自动打开窗位明细录入抽屉。",
                            "Create a customer and real order in one step, then add windows, motors, remotes & hubs right inside the drawer.",
                          )}
                        </p>
                        <div className="flex flex-wrap justify-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setNewOrderOpen(true)}
                            className="rounded-xl bg-[#143e34] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e5749]"
                          >
                            + {t("立即录入第一笔真实订单", "Create First Real Order")}
                          </button>
                          <a
                            href="/trade"
                            className="rounded-xl border border-[#c99d46] bg-[#fdf8ec] px-4 py-2 text-xs font-bold text-[#8c6419] hover:bg-[#f6ead0]"
                          >
                            ⚡ {t("打开批发极速批单网格", "Open Trade Bulk Grid")}
                          </a>
                        </div>
                      </div>
                    ) : (
                      t("未找到匹配的云端订单。请尝试清空搜索关键词或筛选条件。", "No matching D1 orders for current filters.")
                    )}
                  </div>
                )}
              </div>
            </div>
              </>
            )}
          </div>
        )}

        {/* ==================== TAB 3: CATALOG & PRICE EXPLORER ==================== */}
        {activeTab === "catalog" && (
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
              <div className="flex flex-wrap rounded-xl border border-[#d6ddd9] bg-white p-1 text-xs font-semibold">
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
                <button
                  type="button"
                  onClick={() => setCatalogView("d1-catalog")}
                  className={`rounded-lg px-3.5 py-2 ${catalogView === "d1-catalog" ? "bg-[#143e34] text-white" : "text-[#475851]"}`}
                >
                  {t(`云端产品与电机五金库 (${d1Products.length + d1Hardware.length})`, `Live D1 Products & Hardware (${d1Products.length + d1Hardware.length})`)}
                </button>
              </div>
            </div>

            {catalogView === "visual-110" ? (
              <div className="overflow-hidden rounded-2xl border border-[#dfe6e1]">
                <VisualFabricGallery lang={lang} />
              </div>
            ) : catalogView === "d1-catalog" ? (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="overflow-hidden rounded-2xl border border-[#dfe6e1] bg-white shadow-xs">
                  <div className="flex items-center justify-between border-b border-[#e4eae6] bg-[#f8faf8] px-5 py-3.5">
                    <h3 className="font-serif text-lg text-[#143e34]">{t(`主力窗帘产品目录 (${d1Products.length})`, `Active Product Catalog (${d1Products.length})`)}</h3>
                    <a href="/catalog" className="text-xs font-bold text-[#1f5b49] underline">{t("编辑目录 →", "Edit →")}</a>
                  </div>
                  <div className="divide-y divide-[#edf1ee] text-xs">
                    {d1Products.map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                        <div>
                          <div className="font-bold text-[#143e34]">{isZh ? p.nameZh : p.nameEn}</div>
                          <div className="text-[11px] text-[#6d7b75]">
                            <span className="font-mono">{p.sku}</span> · {isZh ? p.categoryNameZh : p.categoryNameEn} · {p.defaultUom}
                          </div>
                        </div>
                        <span className="rounded-full bg-[#e8f2ee] px-2.5 py-0.5 text-[10px] font-bold text-[#1b5a47]">{p.status}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-[#dfe6e1] bg-white shadow-xs">
                  <div className="flex items-center justify-between border-b border-[#e4eae6] bg-[#f8faf8] px-5 py-3.5">
                    <h3 className="font-serif text-lg text-[#143e34]">{t(`电机、轨道与智能配件 (${d1Hardware.length})`, `Motors, Tracks & Hardware (${d1Hardware.length})`)}</h3>
                    <a href="/hardware" className="text-xs font-bold text-[#1f5b49] underline">{t("管理五金 →", "Manage →")}</a>
                  </div>
                  <div className="divide-y divide-[#edf1ee] text-xs">
                    {d1Hardware.map((h) => (
                      <div key={h.id} className="flex items-center justify-between gap-3 px-5 py-3">
                        <div>
                          <div className="font-bold text-[#143e34]">{isZh ? h.nameZh : h.nameEn}</div>
                          <div className="text-[11px] text-[#6d7b75]">
                            <span className="font-mono">{h.sku}</span> · {h.brand || "Braun"} {h.motorProtocol ? `· ${h.motorProtocol}` : ""} {h.voltage ? `(${h.voltage})` : ""}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          {h.salesReferencePrice != null && <div className="font-bold text-[#143e34]">${Number(h.salesReferencePrice).toFixed(0)}</div>}
                          {h.supplierCost != null && <div className="text-[10px] text-[#7c8a84]">Cost ${Number(h.supplierCost).toFixed(0)}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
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
        {activeTab === "supply" && (
          <div className="space-y-6">
            {/* Factory Master Directory Banner */}
            <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#9b7630]">
                    {t("合作工厂档案库 · 订单多厂拆单一键调用", "FACTORY MASTER DIRECTORY")}
                  </div>
                  <h2 className="mt-0.5 font-serif text-xl text-[#143e34]">
                    🏭 {t(`合作工厂档案 (${d1Factories.length} 家)`, `Partner Factories (${d1Factories.length})`)}
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setNewFactoryOpen(true)}
                    className="rounded-xl bg-[#143e34] px-4 py-2 font-bold text-white hover:bg-[#1e5749]"
                  >
                    + {t("新建工厂档案", "New Factory Profile")}
                  </button>
                  <a
                    href="/factories"
                    className="rounded-xl border border-[#c99d46] bg-[#fdf8ec] px-3.5 py-2 font-bold text-[#8c6419] hover:bg-[#f6ead0]"
                  >
                    {t("管理全部工厂档案 →", "Manage Directory →")}
                  </a>
                </div>
              </div>
              {d1Factories.length > 0 ? (
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {d1Factories.slice(0, 8).map((f) => (
                    <div key={f.id} className="rounded-xl border border-[#e3eae6] bg-[#fafbfa] p-3 text-xs">
                      <div className="flex items-center justify-between gap-1">
                        <strong className="truncate text-[#143e34]">{f.name}</strong>
                        <span className="shrink-0 rounded bg-[#143e34] px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                          {f.factoryCode}
                        </span>
                      </div>
                      {f.specialties && <div className="mt-1 truncate text-[11px] font-semibold text-[#8c6419]">{f.specialties}</div>}
                      <div className="mt-1 text-[10px] text-[#6d7b75]">
                        {f.city || "—"} {f.contactName ? `· ${f.contactName}` : ""} {f.wechat ? `· 微信 ${f.wechat}` : ""}
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#6d7b75]">
                        {f.defaultLeadTime || "—"} · {f.defaultCurrency || "CNY"} · {f.defaultCarrier || "DHL"}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#798781]">
                  {t("暂无合作工厂档案，点击右上角「+ 新建工厂档案」添加您的布艺厂、卷帘厂、电机厂或窗帘盒厂，建档后每个订单拆单时可直接一键选用。", "No factories saved yet. Click '+ New Factory Profile' to add partner factories.")}
                </p>
              )}
            </div>

            {/* China & US Logistics Companies Directory Banner */}
            <div className="rounded-2xl border border-[#dfe6e1] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#9b7630]">
                    {t("中国物流 + 美国物流档案库 · 订单多票发货一键选用", "CHINA & US LOGISTICS COMPANIES DIRECTORY")}
                  </div>
                  <h2 className="mt-0.5 font-serif text-xl text-[#143e34]">
                    🚚 {t(`合作物流公司档案 (${d1LogisticsCompanies.length} 家)`, `Logistics Companies (${d1LogisticsCompanies.length})`)}
                    <span className="ml-2 font-sans text-xs font-semibold text-[#64736c]">
                      🇨🇳 {d1LogisticsCompanies.filter((c) => c.region === "china").length} · 🇺🇸{" "}
                      {d1LogisticsCompanies.filter((c) => c.region === "us").length} · 🌏{" "}
                      {d1LogisticsCompanies.filter((c) => c.region === "cross_border").length}
                    </span>
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setNewCarrierOpen(true)}
                    className="rounded-xl bg-[#143e34] px-4 py-2 font-bold text-white hover:bg-[#1e5749]"
                  >
                    + {t("新建物流公司", "New Logistics Company")}
                  </button>
                  <a
                    href="/logistics-companies"
                    className="rounded-xl border border-[#c99d46] bg-[#fdf8ec] px-3.5 py-2 font-bold text-[#8c6419] hover:bg-[#f6ead0]"
                  >
                    {t("管理全部物流公司 →", "Manage Carriers →")}
                  </a>
                </div>
              </div>
              {d1LogisticsCompanies.length > 0 ? (
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {d1LogisticsCompanies.slice(0, 8).map((c) => {
                    const flag = c.region === "us" ? "🇺🇸" : c.region === "cross_border" ? "🌏" : "🇨🇳";
                    const regionText =
                      c.region === "us" ? t("美国物流", "US") : c.region === "cross_border" ? t("跨境专线", "Cross-Border") : t("中国物流", "China");
                    return (
                      <div key={c.id} className="rounded-xl border border-[#e3eae6] bg-[#fafbfa] p-3 text-xs">
                        <div className="flex items-center justify-between gap-1">
                          <strong className="truncate text-[#143e34]">
                            {flag} {c.name}
                          </strong>
                          <span className="shrink-0 rounded bg-[#eef5f1] px-1.5 py-0.5 text-[9px] font-bold text-[#143e34]">
                            {regionText}
                          </span>
                        </div>
                        {c.serviceModes && <div className="mt-1 truncate text-[11px] font-semibold text-[#8c6419]">{c.serviceModes}</div>}
                        <div className="mt-1 text-[10px] text-[#6d7b75]">
                          {c.contactName || "—"} {c.wechat ? `· 微信 ${c.wechat}` : c.phone ? `· ${c.phone}` : ""}
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#6d7b75]">
                          {c.defaultTransitDays || "—"} · {c.defaultCurrency || "USD"} {c.accountNumber ? `· #${c.accountNumber}` : ""}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#798781]">
                  {t("暂无合作物流公司档案，点击右上角「+ 新建物流公司」添加中国空/海运货代、中美双清专线或美国本地快递/卡车公司。", "No logistics companies saved yet. Click '+ New Logistics Company' to add China or US carriers.")}
                </p>
              )}
            </div>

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
                    ["/ai-render", t("效果图 AI 设计工作台（客户实景图）", "AI Room Rendering Studio")],
                    ["/admin-monitor", t("后台监控（客户登录/查询/提醒）", "Owner Monitor & Alerts")],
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
                    ["/factories", t("合作工厂档案库（新建与管理）", "Factory Master Directory")],
                    ["/logistics-companies", t("中国/美国物流公司档案库", "China & US Logistics Directory")],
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

            {/* Live D1 Guangzhou Factory Work Orders & SoCal Installations */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-xl text-[#143e34]">
                      🏭 {t(`广州工厂生产单 (${workOrders.length})`, `Live Factory Work Orders (${workOrders.length})`)}
                    </h2>
                    <p className="text-xs text-[#64736c]">
                      {t("直接切换生产进度并写入云端 D1，关联 DHL 运费与工厂单号。", "Update live D1 factory production stages directly here.")}
                    </p>
                  </div>
                  <a href="/factory-work-orders" className="text-xs font-bold text-[#1f5b49] underline">
                    {t("完整工单 →", "Full View →")}
                  </a>
                </div>
                {workOrders.length === 0 ? (
                  <p className="mt-4 text-xs text-[#798781]">{t("暂无云端工厂生产单。", "No D1 factory work orders yet.")}</p>
                ) : (
                  <div className="mt-4 space-y-3 text-xs">
                    {workOrders.map((wo) => (
                      <div key={wo.id} className="rounded-xl border border-[#e3eae6] bg-[#fafbfa] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-mono font-bold text-[#143e34]">{wo.factoryOrderNumber || `WO-${wo.id}`}</span>
                            <span className="ml-2 text-[#64736c]">{wo.factoryName}</span>
                          </div>
                          <select
                            value={wo.status}
                            onChange={(e) => void updateWorkOrderStatus(wo.id, e.target.value)}
                            className="rounded-lg border border-[#cfd9d3] bg-white px-2.5 py-1 text-[11px] font-bold text-[#143e34]"
                          >
                            {FACTORY_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                        {wo.notes && <div className="mt-1 text-[11px] text-[#55665f]">{wo.notes}</div>}
                        {wo.freight && wo.freight.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                            {wo.freight.map((fr) => (
                              <span key={fr.id} className="rounded-md bg-[#eef5f1] px-2 py-0.5 font-mono text-[#1c5748]">
                                {fr.carrier} #{fr.trackingNumber} · ${(fr.amountCents / 100).toFixed(2)} ({fr.status})
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#dfe6e1] bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-xl text-[#143e34]">
                      🔧 {t(`南加州安装排期 (${installJobs.length})`, `SoCal Installation Schedule (${installJobs.length})`)}
                    </h2>
                    <p className="text-xs text-[#64736c]">
                      {t("实时读取云端安装工单，支持在此直接给师傅派单。", "Live D1 installation jobs — assign an installer right below.")}
                    </p>
                  </div>
                  <a href="/installations" className="text-xs font-bold text-[#1f5b49] underline">
                    {t("排期中心 →", "Schedule →")}
                  </a>
                </div>
                <form onSubmit={scheduleInstallJob} className="mt-3 grid gap-2 rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-3 text-xs sm:grid-cols-2">
                  <select
                    required
                    value={installForm.orderNumber}
                    onChange={(e) => setInstallForm({ ...installForm, orderNumber: e.target.value })}
                    className="rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5"
                  >
                    <option value="">{t("选择云端订单...", "Select order...")}</option>
                    {orders.map((o) => (
                      <option key={o.id} value={o.orderNumber}>
                        #{o.orderNumber} · {o.projectName || o.customerCompany}
                      </option>
                    ))}
                  </select>
                  <select
                    required
                    value={installForm.installerUserId}
                    onChange={(e) => setInstallForm({ ...installForm, installerUserId: e.target.value })}
                    className="rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5"
                  >
                    <option value="">{t("选择安装师傅...", "Select installer...")}</option>
                    {installers.map((ins) => (
                      <option key={ins.id} value={ins.id}>
                        {ins.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    required
                    value={installForm.date}
                    onChange={(e) => setInstallForm({ ...installForm, date: e.target.value })}
                    className="rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="time"
                      value={installForm.startTime}
                      onChange={(e) => setInstallForm({ ...installForm, startTime: e.target.value })}
                      className="w-1/2 rounded-lg border border-[#d6ddd9] bg-white px-2 py-1.5"
                    />
                    <input
                      type="time"
                      value={installForm.endTime}
                      onChange={(e) => setInstallForm({ ...installForm, endTime: e.target.value })}
                      className="w-1/2 rounded-lg border border-[#d6ddd9] bg-white px-2 py-1.5"
                    />
                  </div>
                  <input
                    value={installForm.instructions}
                    onChange={(e) => setInstallForm({ ...installForm, instructions: e.target.value })}
                    placeholder={t("施工说明（梯子/尾款/门禁密码）", "Notes (ladder, balance due, gate code)")}
                    className="rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5 sm:col-span-2"
                  />
                  <button
                    type="submit"
                    disabled={schedulingInstall}
                    className="rounded-lg bg-[#143e34] px-3 py-1.5 font-bold text-white hover:bg-[#1e5749] sm:col-span-2"
                  >
                    {schedulingInstall ? t("派单中...", "Scheduling...") : `+ ${t("立即派单给安装师傅 (写入 D1)", "Schedule & Assign Installer (D1)")}`}
                  </button>
                </form>
                <div className="mt-3 space-y-2.5 text-xs">
                  {installJobs.map((job) => (
                    <div key={job.id} className="rounded-xl border border-[#e3eae6] bg-white p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#143e34]">#{job.orderNumber} · {job.projectName || "Install"}</span>
                        <span className="rounded-full bg-[#e8f2ee] px-2 py-0.5 text-[10px] font-bold text-[#1b5a47]">{job.status}</span>
                      </div>
                      <div className="mt-1 text-[11px] text-[#55665f]">
                        👷 {job.installerName} · 📅 {job.scheduledStart.slice(0, 16).replace("T", " ")}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#75837d]">{job.address}</div>
                      {Number(job.balanceDue) > 0 && (
                        <div className="mt-1 text-[11px] font-bold text-[#b45439]">
                          💰 {t(`现场待收尾款: $${Number(job.balanceDue).toFixed(2)}`, `Collect Balance: $${Number(job.balanceDue).toFixed(2)}`)}
                        </div>
                      )}
                    </div>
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
        {activeTab === "finance" && (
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
                  onClick={async () => {
                    const unpaid = orders.filter((o) => Number(o.balanceDue || 0) > 0.01);
                    if (!unpaid.length) {
                      notify(t("太棒了！目前没有未收尾款订单", "All orders are paid in full!"));
                      return;
                    }
                    const lines = [
                      `Braun International LLC — Unpaid Receivables (${new Date().toISOString().slice(0, 10)})`,
                      ...unpaid.map(
                        (o, i) =>
                          `${i + 1}. #${o.orderNumber} | ${o.customerCompany || o.customerName} | ${o.projectName || "—"} | Balance: $${Number(o.balanceDue).toFixed(2)} (${o.status})`,
                      ),
                      `Total AR Due: $${unpaid.reduce((s, o) => s + Number(o.balanceDue || 0), 0).toFixed(2)} USD`,
                    ];
                    await navigator.clipboard.writeText(lines.join("\n"));
                    notify(t(`已复制 ${unpaid.length} 笔待催款清单`, `Copied ${unpaid.length} unpaid orders summary`));
                  }}
                  className="rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-3 py-2 font-bold text-[#8c6419] hover:bg-[#f6ead0]"
                >
                  📋 {t("复制待催款汇总", "Copy AR Watchlist")}
                </button>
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#143e34]">
                      {t("＋ 录入订单业财核算（自动计算单笔毛利 & 佣金释放状态）", "+ Log Order Financials (Auto-Computes Margin & Commission Release)")}
                    </div>
                    {orders.length > 0 && (
                      <button
                        type="button"
                        onClick={syncOrdersToMarginLedger}
                        className="rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-3 py-1.5 text-[11px] font-bold text-[#8c6419] hover:bg-[#f6ead0]"
                      >
                        ⚡ {t(`从云端订单一键导入 (${orders.length} 笔)`, `Auto-Import ${orders.length} D1 Orders`)}
                      </button>
                    )}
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
              <div className="space-y-5">
                {/* Live D1 Customer Billing Invoices with Direct Payment Recording */}
                <div className="overflow-hidden rounded-2xl border border-[#dfe6e1] bg-white shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4eae6] bg-[#f8faf8] px-5 py-3.5">
                    <div>
                      <h3 className="font-serif text-lg text-[#143e34]">
                        💳 {t(`正式账单与收款流水 (${billingInvoices.length})`, `Live Billing Invoices & Payments (${billingInvoices.length})`)}
                      </h3>
                      <p className="text-[11px] text-[#64736c]">
                        {t("支持直接登记 Zelle / Chase Wire / 支票收款并自动重算未付余额。", "Record Zelle, Wire, or Check payments directly into D1.")}
                      </p>
                    </div>
                    <a href="/billing-admin" className="text-xs font-bold text-[#1f5b49] underline">
                      {t("打开完整账单后台 →", "Full Billing Admin →")}
                    </a>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#e4eae6] bg-[#fbfcfb] text-[10px] uppercase text-[#77857f]">
                          <th className="px-4 py-3">Invoice #</th>
                          <th className="px-4 py-3">{t("客户 / 项目", "Client / Project")}</th>
                          <th className="px-4 py-3">{t("状态 / 到期日", "Status / Due")}</th>
                          <th className="px-4 py-3 text-right">{t("总额 / 已付 / 余额", "Total / Paid / Balance")}</th>
                          <th className="px-4 py-3 text-right">{t("收款操作", "Action")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#edf1ee]">
                        {billingInvoices.map((bi) => (
                          <tr key={bi.id}>
                            <td className="px-4 py-3 font-mono font-bold text-[#143e34]">{bi.invoiceNumber}</td>
                            <td className="px-4 py-3">
                              <div className="font-semibold">{bi.customerSnapshot?.customer || bi.customerSnapshot?.quoteNumber || "Client"}</div>
                              <div className="text-[11px] text-[#7c8a84]">{bi.customerSnapshot?.project || "—"}</div>
                            </td>
                            <td className="px-4 py-3">
                              <span className="rounded-full bg-[#e8f2ee] px-2 py-0.5 text-[10px] font-bold text-[#1b5a47]">{bi.status}</span>
                              <div className="mt-0.5 text-[11px] text-[#7c8a84]">Due {bi.dueDate}</div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <strong>${Number(bi.total || 0).toFixed(2)}</strong>
                              <div className="text-[11px] text-[#1c6b4e]">{t("已收", "Paid")} ${Number(bi.paid || 0).toFixed(2)}</div>
                              {Number(bi.balance || 0) > 0 && (
                                <div className="text-[11px] font-bold text-[#b45439]">{t("余额", "Bal")} ${Number(bi.balance || 0).toFixed(2)}</div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setPayInvoice(bi);
                                  setPayForm({
                                    amount: String(Math.max(0, Number(bi.balance || 0)).toFixed(2)),
                                    reference: `ZELLE-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`,
                                    transactionType: "credit",
                                  });
                                }}
                                className="rounded-lg bg-[#143e34] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1e5749]"
                              >
                                + {t("登记收款", "Record Payment")}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {billingInvoices.length === 0 && (
                      <div className="p-6 text-center text-xs text-[#798781]">
                        {t("暂无正式账单，可前往报价签发后自动生成。", "No billing invoices yet.")}
                      </div>
                    )}
                  </div>
                </div>

                {/* Legacy Order Invoices & E-Signatures */}
                <div className="overflow-hidden rounded-2xl border border-[#dfe6e1] bg-white shadow-xs">
                  <div className="border-b border-[#e4eae6] bg-[#f8faf8] px-5 py-3 text-xs font-bold text-[#143e34]">
                    ✍️ {t(`批发/订单 Invoice 电子签字记录 (${invoices.length})`, `Order Invoices & E-Signatures (${invoices.length})`)}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#e4eae6] bg-[#fbfcfb] text-[10px] uppercase text-[#77857f]">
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
                  [
                    "factory",
                    t(
                      `4. 工厂${selectedOrder.factoryCount ? ` (${selectedOrder.factoryCount})` : ""}`,
                      `4. Factory${selectedOrder.factoryCount ? ` (${selectedOrder.factoryCount})` : ""}`,
                    ),
                  ],
                  [
                    "shipping",
                    t(
                      `5. 物流${selectedOrder.shipmentCount ? ` (${selectedOrder.shipmentCount})` : ""}`,
                      `5. Logistics${selectedOrder.shipmentCount ? ` (${selectedOrder.shipmentCount})` : ""}`,
                    ),
                  ],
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
                  {/* Live Order Stage Switcher */}
                  <div className="rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#143e34]">{t("当前订单进度（实时写入 D1）", "Order Stage (Live D1 Sync)")}</span>
                      <select
                        disabled={updatingStage}
                        value={selectedOrder.status}
                        onChange={(e) => void updateOrderStage(selectedOrder.orderNumber, e.target.value)}
                        className="rounded-lg border border-[#143e34] bg-white px-3 py-1.5 text-xs font-bold text-[#143e34]"
                      >
                        {ORDER_STAGE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {isZh ? opt.zh : opt.en}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#f5f8f6] p-3">
                      <span className="text-[10px] text-[#7c8a84]">{t("订单总额", "Grand Total")}</span>
                      <div className="mt-1 font-serif text-lg text-[#143e34]">
                        {selectedOrder.grandTotal === undefined
                          ? t("未授权", "Hidden")
                          : `$${Number(selectedOrder.grandTotal || 0).toFixed(2)}`}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#f5f8f6] p-3">
                      <span className="text-[10px] text-[#7c8a84]">{t("已收金额", "Paid")}</span>
                      <div className="mt-1 font-serif text-lg text-[#2c7a5b]">
                        {selectedOrder.amountPaid === undefined
                          ? t("未授权", "Hidden")
                          : `$${Number(selectedOrder.amountPaid || 0).toFixed(2)}`}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#fdf3f0] p-3">
                      <span className="text-[10px] text-[#9b5b47]">{t("待收尾款", "Balance Due")}</span>
                      <div className="mt-1 font-serif text-lg text-[#b45439]">
                        {selectedOrder.balanceDue === undefined
                          ? t("未授权", "Hidden")
                          : `$${Number(selectedOrder.balanceDue || 0).toFixed(2)}`}
                      </div>
                    </div>
                  </div>

                  {/* Real Window Line Items from D1 */}
                  <div className="rounded-xl border border-[#dfe6e1] bg-white p-3.5">
                    <div className="font-bold text-[#143e34]">
                      {t(`窗位产品明细 (${selectedOrderItems.length} 项)`, `Window Line Items (${selectedOrderItems.length})`)}
                    </div>
                    {loadingOrderItems ? (
                      <div className="py-4 text-center text-[#7c8a84]">{t("正在读取云端明细...", "Loading items...")}</div>
                    ) : selectedOrderItems.length === 0 ? (
                      <div className="py-3 text-[#7c8a84]">{t("暂无窗位明细，可在下方直接添加。", "No line items yet — add one below.")}</div>
                    ) : (
                      <div className="mt-2 divide-y divide-[#edf1ee]">
                        {selectedOrderItems.map((it) => (
                          <div key={it.id} className="flex items-start justify-between gap-2 py-2.5">
                            <div>
                              <div className="font-semibold text-[#143e34]">
                                {it.productType} · {it.fabricCode || "TBD"} {it.style ? `(${it.style})` : ""}
                              </div>
                              <div className="text-[11px] text-[#64736c]">
                                {it.width || "—"}&quot;W × {it.height || "—"}&quot;H · {it.mountType || "Inside"} · {it.controlType || "Manual"}
                                {it.lining && it.lining !== "Unlined" ? ` · ${it.lining}` : ""} · Qty {it.quantity}
                              </div>
                              {it.notes && <div className="text-[10px] text-[#8a9791]">{it.notes}</div>}
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5 text-right">
                              <span className="font-bold text-[#143e34]">
                                {it.lineTotal === undefined
                                  ? t("已隐藏", "Hidden")
                                  : `$${Number(it.lineTotal || 0).toFixed(2)}`}
                              </span>
                              {(selectedOrder.status === "draft" || selectedOrder.status === "quoted") && (
                                <>
                                  <button
                                    type="button"
                                    title={t("编辑此窗位", "Edit item")}
                                    onClick={() => {
                                      setEditingItemId(it.id);
                                      setNewItemForm({
                                        productType: it.productType || "Custom Drapery",
                                        style: it.style || "Standard",
                                        fabricCode: it.fabricCode || "",
                                        fabricGrade: "",
                                        width: it.width ? String(it.width) : "",
                                        height: it.height ? String(it.height) : "",
                                        quantity: String(it.quantity || 1),
                                        mountType: it.mountType || "Inside",
                                        controlType: it.controlType || "Manual",
                                        lining: it.lining || "Unlined",
                                        remoteId: "none",
                                        remoteChannel: "unassigned",
                                        hubId: "none",
                                        leadTime: LEAD_TIME_PRESETS[2],
                                        unitPrice: String(Number(it.unitPrice || 0)),
                                        notes: it.notes || "",
                                      });
                                    }}
                                    className="rounded px-1.5 py-0.5 text-[11px] font-bold text-[#143e34] hover:bg-[#e8f2ee]"
                                  >
                                    ✎
                                  </button>
                                  <button
                                    type="button"
                                    title={t("删除此窗位", "Delete item")}
                                    onClick={() => void deleteOrderLineItem(it.id)}
                                    className="rounded px-1.5 py-0.5 text-[11px] font-bold text-[#b4432a] hover:bg-[#fdeee9]"
                                  >
                                    ×
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Inline Add / Edit Window Line Item (allowed when draft/quoted) */}
                    {(selectedOrder.status === "draft" || selectedOrder.status === "quoted") && (
                      <form onSubmit={addOrderLineItem} className="mt-3 grid grid-cols-2 gap-2 border-t border-[#edf1ee] pt-3">
                        <div className="col-span-2 flex items-center justify-between text-[11px] font-bold text-[#9b7630]">
                          <span>
                            {editingItemId
                              ? `✎ ${t(`正在编辑窗位 #${editingItemId}`, `Editing Line Item #${editingItemId}`)}`
                              : `+ ${t("直接新增窗位 / 窗帘杆 / 电动轨道", "Add Window / Rod / Motorized Track")}`}
                          </span>
                          {editingItemId && (
                            <button
                              type="button"
                              onClick={resetItemForm}
                              className="text-[11px] font-semibold text-[#64736c] underline"
                            >
                              {t("取消编辑", "Cancel edit")}
                            </button>
                          )}
                        </div>
                        <select
                          value={newItemForm.productType}
                          onChange={(e) => setNewItemForm({ ...newItemForm, productType: e.target.value })}
                          className="rounded-lg border border-[#d6ddd9] bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="Custom Drapery">Custom Drapery / 定制布艺帘</option>
                          <option value="Z-Series Roman Shade">Roman Shade / 罗马帘</option>
                          <option value="Roller Shade">Roller Shade / 卷帘</option>
                          <option value="Zebra Dual-Sheer Shade">Zebra Shade / 斑马帘</option>
                          <option value="Honeycomb Cellular Shade">Honeycomb / 蜂巢帘</option>
                          <option value="Cornice Box">Cornice Box / 窗帘盒</option>
                          <option value="Drapery Rod">Drapery Rod / 单独手动窗帘杆 ($0.70/in)</option>
                          <option value="Motorized Track">Motorized Track / 单独电动轨道 ($1.00/in)</option>
                        </select>
                        {newItemForm.productType === "Cornice Box" && (
                          <div className="col-span-2 flex items-center justify-between rounded-lg border border-[#dce4df] bg-white px-2.5 py-1.5 text-[11px] text-[#143e34]">
                            <span>{t("需画弧形轮廓、算拼缝及用料？", "Need silhouette CAD, splice & yardage?")}</span>
                            <a
                              href="/cornice"
                              className="font-semibold text-[#2c7a5b] underline underline-offset-2 hover:text-[#143e34]"
                            >
                              {t("打开窗帘盒 CAD 工作室 →", "Open Cornice Studio →")}
                            </a>
                          </div>
                        )}
                        <div className="flex gap-1.5">
                          <input
                            value={newItemForm.fabricCode}
                            onChange={(e) => setNewItemForm({ ...newItemForm, fabricCode: e.target.value })}
                            placeholder={t("面料型号 (手填)", "Fabric SKU")}
                            className="min-w-0 flex-1 rounded-lg border border-[#d6ddd9] px-2 py-1.5 text-xs"
                          />
                          <select
                            value={newItemForm.fabricGrade}
                            onChange={(e) => setNewItemForm({ ...newItemForm, fabricGrade: e.target.value })}
                            className="w-20 rounded-lg border border-[#d6ddd9] bg-white px-1.5 py-1.5 text-xs"
                          >
                            <option value="">{t("级别", "Grade")}</option>
                            {FABRIC_PRICE_GRADES.map((g) => (
                              <option key={g.grade} value={g.grade}>
                                {g.grade}
                              </option>
                            ))}
                          </select>
                        </div>
                        <input
                          value={newItemForm.width}
                          onChange={(e) => setNewItemForm({ ...newItemForm, width: e.target.value })}
                          placeholder={t("宽度 W (in)", "Width (in)")}
                          className="rounded-lg border border-[#d6ddd9] px-2 py-1.5 text-xs"
                        />
                        <input
                          value={newItemForm.height}
                          onChange={(e) => setNewItemForm({ ...newItemForm, height: e.target.value })}
                          placeholder={t("高度 H (in)", "Height (in)")}
                          className="rounded-lg border border-[#d6ddd9] px-2 py-1.5 text-xs"
                        />
                        <select
                          value={newItemForm.lining}
                          onChange={(e) => setNewItemForm({ ...newItemForm, lining: e.target.value })}
                          className="rounded-lg border border-[#d6ddd9] bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="Unlined">{t("衬布：无衬 / Unlined", "Lining: Unlined")}</option>
                          <option value="Privacy Lining">{t("衬布：透光防晒衬 (+12%)", "Lining: Privacy (+12%)")}</option>
                          <option value="Blackout Lining">{t("衬布：全遮光衬 (+20%)", "Lining: Blackout (+20%)")}</option>
                          <option value="Thermal Interlining">{t("衬布：加厚隔热三层衬 (+28%)", "Lining: Thermal (+28%)")}</option>
                        </select>
                        <select
                          value={newItemForm.controlType}
                          onChange={(e) => setNewItemForm({ ...newItemForm, controlType: e.target.value })}
                          className="rounded-lg border border-[#d6ddd9] bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="Manual">{t("控制：手动 / Manual", "Control: Manual")}</option>
                          <option value="Cordless">{t("控制：无绳 / Cordless", "Control: Cordless")}</option>
                          <option value="Motorized (AOK/NOVO +$70)">{t("控制：电动电机 (+$70/台)", "Control: Motorized (+$70)")}</option>
                        </select>
                        <select
                          value={newItemForm.remoteId}
                          onChange={(e) => setNewItemForm({ ...newItemForm, remoteId: e.target.value })}
                          className="rounded-lg border border-[#d6ddd9] bg-white px-2 py-1.5 text-xs"
                        >
                          {REMOTE_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {isZh ? opt.labelZh : opt.labelEn}
                            </option>
                          ))}
                        </select>
                        <select
                          value={newItemForm.remoteChannel}
                          onChange={(e) => setNewItemForm({ ...newItemForm, remoteChannel: e.target.value })}
                          className="rounded-lg border border-[#d6ddd9] bg-white px-2 py-1.5 text-xs"
                        >
                          {REMOTE_CHANNEL_OPTIONS.map((ch) => (
                            <option key={ch.id} value={ch.id}>
                              {isZh ? ch.labelZh : ch.labelEn}
                            </option>
                          ))}
                        </select>
                        <select
                          value={newItemForm.hubId}
                          onChange={(e) => setNewItemForm({ ...newItemForm, hubId: e.target.value })}
                          className="rounded-lg border border-[#d6ddd9] bg-white px-2 py-1.5 text-xs"
                        >
                          {SMART_HUB_OPTIONS.map((hub) => (
                            <option key={hub.id} value={hub.id}>
                              {isZh ? hub.labelZh : hub.labelEn}
                            </option>
                          ))}
                        </select>
                        <input
                          list="erp-lead-time-presets"
                          value={newItemForm.leadTime}
                          onChange={(e) => setNewItemForm({ ...newItemForm, leadTime: e.target.value })}
                          placeholder={t("工期 (可手填)", "Lead Time")}
                          className="rounded-lg border border-[#d6ddd9] px-2 py-1.5 text-xs"
                        />
                        <datalist id="erp-lead-time-presets">
                          {LEAD_TIME_PRESETS.map((lt) => (
                            <option key={lt} value={lt} />
                          ))}
                        </datalist>
                        <input
                          type="number"
                          min={1}
                          value={newItemForm.quantity}
                          onChange={(e) => setNewItemForm({ ...newItemForm, quantity: e.target.value })}
                          placeholder={t("数量 Qty", "Qty")}
                          className="rounded-lg border border-[#d6ddd9] px-2 py-1.5 text-xs"
                        />
                        <div className="flex gap-1">
                          <input
                            type="number"
                            step="0.01"
                            value={newItemForm.unitPrice}
                            onChange={(e) => setNewItemForm({ ...newItemForm, unitPrice: e.target.value })}
                            placeholder={t("单价 $ (手填)", "Unit Price $")}
                            className="min-w-0 flex-1 rounded-lg border border-[#d6ddd9] px-2 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            title={t("按杆/轨道/电机/遥控/Hub 批发标准价试算", "Calculate wholesale hardware price")}
                            onClick={estimateWholesaleHardwarePrice}
                            className="shrink-0 rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-2 py-1 text-[11px] font-bold text-[#8c6419] hover:bg-[#f6ead0]"
                          >
                            ⚡算价
                          </button>
                        </div>
                        <input
                          value={newItemForm.notes}
                          onChange={(e) => setNewItemForm({ ...newItemForm, notes: e.target.value })}
                          placeholder={t("房间名 / 款式 / 备注", "Room / Style / Notes")}
                          className="col-span-2 rounded-lg border border-[#d6ddd9] px-2 py-1.5 text-xs"
                        />
                        <button
                          type="submit"
                          disabled={addingItem}
                          className="col-span-2 rounded-lg bg-[#143e34] py-2 font-bold text-white hover:bg-[#1e5749]"
                        >
                          {addingItem
                            ? t("写入中...", "Saving...")
                            : editingItemId
                              ? t("保存修改并重算总价", "Save Item Changes & Recalculate")
                              : t("添加到订单并重算总价", "Add Line Item & Recalculate")}
                        </button>
                      </form>
                    )}
                  </div>

                  {/* Quick Customer E-Signature Status Banner */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d6e0da] bg-[#f7faf8] px-3.5 py-2.5">
                    <div>
                      <div className="font-bold text-[#143e34]">
                        ✍️{" "}
                        {selectedOrderSignature?.signature
                          ? t(
                              `客户已电子签署 (${selectedOrderSignature.signature.signerName})`,
                              `Signed by ${selectedOrderSignature.signature.signerName}`,
                            )
                          : selectedOrderSignature?.latestRequest &&
                              ["pending", "viewed"].includes(selectedOrderSignature.latestRequest.status)
                            ? t("已发出远程签字链接，等待客户签字", "Signature link sent — awaiting client")
                            : t("新订单尚未取得客户签名", "Invoice not signed by customer yet")}
                      </div>
                      {selectedOrderSignature?.signature && (
                        <div className="font-mono text-[10px] text-[#4d6b5d]">
                          {t("存证码", "Code")}: {selectedOrderSignature.signature.verificationCode} ·{" "}
                          {new Date(selectedOrderSignature.signature.signedAtUtc).toLocaleString()}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawerTab("quote")}
                      className="rounded-lg bg-[#143e34] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1e5749]"
                    >
                      {selectedOrderSignature?.signature
                        ? t("查看签名存证", "View Signature")
                        : t("✍️ 发签字链接 / 现场签字", "✍️ E-Sign Invoice")}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => printOrderDocument("invoice")}
                      className="rounded-lg bg-[#d6aa58] px-3 py-2 font-bold text-[#143e34] hover:bg-[#e5bc6f]"
                    >
                      📄 {t("打印正式发票 PDF", "Print Invoice PDF")}
                    </button>
                    <button
                      type="button"
                      onClick={() => printOrderDocument("install")}
                      className="rounded-lg border border-[#143e34] bg-[#eef5f1] px-3 py-2 font-bold text-[#143e34] hover:bg-[#dcebe3]"
                    >
                      🔧 {t("打印双语施工单 PDF", "Print Install Sheet PDF")}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const stageLabel =
                          ORDER_STAGE_OPTIONS.find((x) => x.value === selectedOrder.status)?.en || selectedOrder.status;
                        const bal = Number(selectedOrder.balanceDue || 0);
                        const payUrl = `${window.location.origin}/pay/${encodeURIComponent(selectedOrder.orderNumber)}`;
                        const msg = `Hi ${selectedOrder.customerName || selectedOrder.customerCompany || "there"}, quick update from Braun International (Sun Shades) on Order #${selectedOrder.orderNumber} (${selectedOrder.projectName || "Custom Window Treatments"}): Current status is "${stageLabel}".${bal > 0 ? ` Remaining balance is $${bal.toFixed(2)}. View invoice & pay online / via Zelle: ${payUrl}` : " Balance is paid in full."} Feel free to reply here or visit our Ontario, CA showroom!`;
                        await navigator.clipboard.writeText(msg);
                        notify(t("客户进度通知短信（含付款链接）已复制！", "Client status & payment SMS copied!"));
                      }}
                      className="rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-3 py-2 font-bold text-[#8c6419] hover:bg-[#f6ead0]"
                    >
                      💬 {t("复制客户进度短信", "Copy Client Status SMS")}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const payUrl = `${window.location.origin}/pay/${encodeURIComponent(selectedOrder.orderNumber)}`;
                        await navigator.clipboard.writeText(payUrl);
                        notify(t(`付款链接已复制：${payUrl}`, `Payment link copied: ${payUrl}`));
                      }}
                      className="rounded-lg border border-[#143e34] bg-white px-3 py-2 font-bold text-[#143e34] hover:bg-[#f2f6f4]"
                    >
                      💳 {t("复制客户付款链接", "Copy Payment Link")}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-2">
                      <a href={`/orders/${selectedOrder.orderNumber}`} className="rounded-lg bg-[#143e34] px-4 py-2 font-bold text-white">
                        {t("打开完整云端订单页 →", "Open Full Order Page →")}
                      </a>
                      <a href={`/customers/${selectedOrder.customerId}`} className="rounded-lg border border-[#d6ddd9] px-4 py-2 font-semibold text-[#143e34]">
                        {t("查看客户档案", "Customer Profile")}
                      </a>
                    </div>
                    {user?.role === "owner" &&
                      ["draft", "quoted", "cancelled"].includes(selectedOrder.status) &&
                      Number(selectedOrder.amountPaid || 0) <= 0.01 && (
                        <button
                          type="button"
                          onClick={() => void deleteDraftOrder(selectedOrder.orderNumber)}
                          className="rounded-lg border border-[#e7b7ab] bg-[#fdf0ec] px-3 py-2 font-bold text-[#a53b2a] hover:bg-[#fae2db]"
                        >
                          🗑 {t("删除草稿订单", "Delete Order")}
                        </button>
                      )}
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
                <div className="space-y-4">
                  {/* Live Retail & Wholesale Invoice E-Signature Panel */}
                  <OrderSignaturePanel
                    orderNumber={selectedOrder.orderNumber}
                    isZh={isZh}
                    onNotify={notify}
                    onSigned={(sigData) => {
                      setSelectedOrderSignature(sigData);
                      void refreshAllD1();
                    }}
                  />

                  {/* Direct Record Payment on Unified Order */}
                  <form onSubmit={recordDirectOrderPayment} className="rounded-xl border border-[#dfe6e1] bg-[#f4f9f6] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#143e34]">💳 {t("直接登记订单收款（定金 / 尾款）", "Record Order Payment (Deposit / Balance)")}</span>
                      <span className="font-mono text-[11px] font-bold text-[#b45439]">
                        {t("待收", "Due")} ${Number(selectedOrder.balanceDue || 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        required
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={drawerPayAmount}
                        onChange={(e) => setDrawerPayAmount(e.target.value)}
                        placeholder={t("输入本次实收金额 ($)", "Payment amount ($)")}
                        className="flex-1 rounded-lg border border-[#cfd9d3] bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={savingOrderFin}
                        className="rounded-lg bg-[#143e34] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e5749]"
                      >
                        {savingOrderFin ? t("入账中...", "Posting...") : t("确认入账", "Post Payment")}
                      </button>
                    </div>
                  </form>

                  {/* Adjust Discount, Tax, Install & Shipping */}
                  <form onSubmit={saveOrderFinancials} className="rounded-xl border border-[#dfe6e1] bg-white p-4 space-y-2.5">
                    <div className="font-bold text-[#143e34]">
                      🧮 {t("调整订单折扣、税费、安装费与运费", "Adjust Discount, Tax, Install & Shipping")}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] text-[#55665f]">
                        {t("折扣金额 ($)", "Discount ($)")}
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={drawerFees.discountAmount}
                          onChange={(e) => setDrawerFees({ ...drawerFees, discountAmount: e.target.value })}
                          className="mt-0.5 w-full rounded-lg border border-[#d6ddd9] px-2.5 py-1.5 text-xs text-[#172420]"
                        />
                      </label>
                      <label className="text-[11px] text-[#55665f]">
                        {t("销售税 ($)", "Sales Tax ($)")}
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={drawerFees.taxAmount}
                          onChange={(e) => setDrawerFees({ ...drawerFees, taxAmount: e.target.value })}
                          className="mt-0.5 w-full rounded-lg border border-[#d6ddd9] px-2.5 py-1.5 text-xs text-[#172420]"
                        />
                      </label>
                      <label className="text-[11px] text-[#55665f]">
                        {t("上门安装费 ($)", "Install Fee ($)")}
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={drawerFees.installationFee}
                          onChange={(e) => setDrawerFees({ ...drawerFees, installationFee: e.target.value })}
                          className="mt-0.5 w-full rounded-lg border border-[#d6ddd9] px-2.5 py-1.5 text-xs text-[#172420]"
                        />
                      </label>
                      <label className="text-[11px] text-[#55665f]">
                        {t("跨境运费 ($)", "Shipping ($)")}
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={drawerFees.shippingCharge}
                          onChange={(e) => setDrawerFees({ ...drawerFees, shippingCharge: e.target.value })}
                          className="mt-0.5 w-full rounded-lg border border-[#d6ddd9] px-2.5 py-1.5 text-xs text-[#172420]"
                        />
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={savingOrderFin}
                      className="w-full rounded-lg border border-[#143e34] bg-[#eef5f1] py-2 text-xs font-bold text-[#143e34] hover:bg-[#dcebe3]"
                    >
                      {t("保存费用并重算订单总额", "Save Fees & Recalculate Grand Total")}
                    </button>
                  </form>

                  <div className="grid gap-2">
                    <a href="/invoices" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">
                      ✍️ {t("查看全部零售/批发 Invoice 签名总表 →", "Open All Retail & Wholesale Invoice Signatures →")}
                    </a>
                  </div>
                </div>
              )}

              {(drawerTab === "factory" || drawerTab === "shipping") && (
                <div className="space-y-3">
                  {drawerTab === "factory" && (
                    <button
                      type="button"
                      onClick={async () => {
                        const txt = buildChinaFactoryPoText({
                          orderNumber: selectedOrder.orderNumber,
                          sidemark: selectedOrder.projectName || "TBD",
                          customerName: selectedOrder.customerCompany || selectedOrder.customerName || "Client",
                          shippingMode: "air",
                          lines:
                            selectedOrderItems.length > 0
                              ? selectedOrderItems.map((it, idx) => ({
                                  room: it.notes || `Window ${idx + 1}`,
                                  category: it.productType,
                                  fabricCode: it.fabricCode || "Confirm SKU",
                                  style: it.style || "Standard",
                                  width: Number(it.width || 0),
                                  height: Number(it.height || 0),
                                  mount: it.mountType || "Inside",
                                  control: it.controlType || "Manual",
                                  qty: it.quantity || 1,
                                  notes: it.notes || `Order #${selectedOrder.orderNumber}`,
                                }))
                              : [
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
                  )}

                  <OrderMultiLogisticsPanel
                    orderNumber={selectedOrder.orderNumber}
                    sidemark={selectedOrder.projectName}
                    mode={drawerTab === "factory" ? "factory" : "shipping"}
                    isZh={isZh}
                    isOwner={user?.role === "owner"}
                    userRole={user?.role}
                    onNotify={notify}
                    onSwitchToShipping={() => setDrawerTab("shipping")}
                    onChanged={() => void refreshAllD1()}
                  />

                  {drawerTab === "factory" ? (
                    <div className="grid gap-2">
                      <a href="/manufacturing-drawing" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">📐 {t("双语加工图制作 →", "Bilingual Drawings →")}</a>
                      <a href="/factory-work-orders" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">🏭 {t("工厂生产单与运费记录 →", "Factory Work Orders →")}</a>
                    </div>
                  ) : (
                    <div className="grid gap-2">
                      <a href="/fulfillment-admin" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">📦 {t("DHL 物流追踪与仓库自提签收 →", "Fulfillment, DHL & Warehouse Pickup →")}</a>
                      <a href="/shipping" className="rounded-xl border border-[#dfe6e1] p-3 font-semibold text-[#143e34] hover:bg-[#f2f7f4]">🚚 {t("多箱运费报价与面单 →", "Shipping Rates & Labels →")}</a>
                    </div>
                  )}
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
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-xl text-[#143e34]">{t("新建云端正式订单 (D1)", "Create New Cloud Order")}</h3>
              {customers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setNewOrderQuickCustomer((v) => !v)}
                  className="rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-2.5 py-1 text-[11px] font-bold text-[#8c6419]"
                >
                  {newOrderQuickCustomer ? t("选已有客户", "Pick Existing") : t("+ 快速新建客户", "+ New Customer")}
                </button>
              )}
            </div>
            {newOrderQuickCustomer || customers.length === 0 ? (
              <div className="space-y-2.5 rounded-xl border border-[#e6d5a9] bg-[#fdfaf1] p-3">
                <div className="text-[11px] font-bold text-[#8c6419]">
                  {t("一步新建客户并创建订单", "Create Customer & Order in One Step")}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    value={newOrderForm.quickCustomerName}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, quickCustomerName: e.target.value })}
                    placeholder={t("客户姓名 / 公司名 *", "Customer / Company Name *")}
                    className="col-span-2 rounded-lg border border-[#dec996] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    value={newOrderForm.quickCustomerPhone}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, quickCustomerPhone: e.target.value })}
                    placeholder={t("手机号", "Phone")}
                    className="rounded-lg border border-[#dec996] bg-white px-3 py-2 text-xs"
                  />
                  <select
                    value={newOrderForm.quickCustomerType}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, quickCustomerType: e.target.value })}
                    className="rounded-lg border border-[#dec996] bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="retail">Retail / 零售业主</option>
                    <option value="wholesale">Wholesale / 批发商</option>
                    <option value="designer">Designer / 设计师</option>
                    <option value="contractor">Contractor / 建筑商</option>
                  </select>
                  <input
                    type="email"
                    value={newOrderForm.quickCustomerEmail}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, quickCustomerEmail: e.target.value })}
                    placeholder={t("邮箱（选填，留空自动生成）", "Email (optional)")}
                    className="col-span-2 rounded-lg border border-[#dec996] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>
            ) : (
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
            )}
            <div className="grid grid-cols-3 gap-2">
              <label className="col-span-2 block text-xs font-semibold text-[#3a4d45]">
                {t("项目名称 / Sidemark *", "Project Name / Sidemark *")}
                <input
                  required
                  value={newOrderForm.projectName}
                  onChange={(e) => setNewOrderForm({ ...newOrderForm, projectName: e.target.value })}
                  placeholder="e.g. IRVINE RESIDENCE"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <label className="block text-xs font-semibold text-[#3a4d45]">
                {t("单号前缀", "Prefix")}
                <select
                  value={newOrderForm.externalPrefix}
                  onChange={(e) => setNewOrderForm({ ...newOrderForm, externalPrefix: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-2 py-2 text-xs font-normal"
                >
                  <option value="SO">SO (零售)</option>
                  <option value="WH">WH (批发)</option>
                  <option value="PO">PO (工程)</option>
                </select>
              </label>
            </div>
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

      {/* ==================== NEW D1 CUSTOMER MODAL ==================== */}
      {newCustomerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setNewCustomerOpen(false)}
        >
          <form
            onSubmit={createD1Customer}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-serif text-xl text-[#143e34]">{t("新建云端客户档案 (D1)", "Create New Cloud Customer")}</h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 block text-xs font-semibold text-[#3a4d45]">
                {t("客户显示名称 *", "Display Name *")}
                <input
                  required
                  value={newCustomerForm.displayName}
                  onChange={(e) => setNewCustomerForm({ ...newCustomerForm, displayName: e.target.value })}
                  placeholder="e.g. Irvine Design Studio / 王女士"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <label className="block text-xs font-semibold text-[#3a4d45]">
                {t("公司名", "Company")}
                <input
                  value={newCustomerForm.companyName}
                  onChange={(e) => setNewCustomerForm({ ...newCustomerForm, companyName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <label className="block text-xs font-semibold text-[#3a4d45]">
                {t("客户类型", "Type")}
                <select
                  value={newCustomerForm.customerType}
                  onChange={(e) => setNewCustomerForm({ ...newCustomerForm, customerType: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] bg-white px-3 py-2 text-xs font-normal"
                >
                  <option value="retail">Retail / 零售业主</option>
                  <option value="wholesale">Wholesale / 批发商</option>
                  <option value="designer">Designer / 设计师</option>
                  <option value="contractor">Contractor / 建筑商</option>
                  <option value="commercial">Commercial / 商业工程</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#3a4d45]">
                {t("邮箱 *", "Email *")}
                <input
                  required
                  type="email"
                  value={newCustomerForm.email}
                  onChange={(e) => setNewCustomerForm({ ...newCustomerForm, email: e.target.value })}
                  placeholder="client@example.com"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
              <label className="block text-xs font-semibold text-[#3a4d45]">
                {t("电话", "Phone")}
                <input
                  value={newCustomerForm.phone}
                  onChange={(e) => setNewCustomerForm({ ...newCustomerForm, phone: e.target.value })}
                  placeholder="626-555-0100"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewCustomerOpen(false)} className="rounded-lg border border-[#d6ddd9] px-4 py-2 text-xs">
                {t("取消", "Cancel")}
              </button>
              <button type="submit" disabled={creatingCustomer} className="rounded-lg bg-[#143e34] px-5 py-2 text-xs font-bold text-white">
                {creatingCustomer ? t("保存中...", "Saving...") : t("保存客户", "Save Customer")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== NEW D1 FACTORY PROFILE MODAL ==================== */}
      {newFactoryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setNewFactoryOpen(false)}
        >
          <form
            onSubmit={createD1Factory}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-serif text-xl text-[#143e34]">🏭 {t("新建合作工厂档案 (D1)", "Create Partner Factory Profile")}</h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="col-span-2 block font-semibold text-[#3a4d45]">
                {t("工厂名称 *", "Factory Name *")}
                <input
                  required
                  value={newFactoryForm.name}
                  onChange={(e) => setNewFactoryForm({ ...newFactoryForm, name: e.target.value })}
                  placeholder={t("例如：广州臻品布艺窗帘厂 / 佛山卷帘厂", "e.g. Guangzhou Zhenp Drapery")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-semibold text-[#3a4d45]">
                {t("工厂编号（选填）", "Factory Code")}
                <input
                  value={newFactoryForm.factoryCode}
                  onChange={(e) => setNewFactoryForm({ ...newFactoryForm, factoryCode: e.target.value })}
                  placeholder="GZ-ZP / FS-01"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-mono font-normal uppercase"
                />
              </label>
              <label className="block font-semibold text-[#3a4d45]">
                {t("所在城市", "City")}
                <input
                  value={newFactoryForm.city}
                  onChange={(e) => setNewFactoryForm({ ...newFactoryForm, city: e.target.value })}
                  placeholder={t("广州 / 佛山 / 深圳 / 宁波", "Guangzhou / Foshan")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
              <label className="col-span-2 block font-semibold text-[#3a4d45]">
                {t("主营品类 / Specialties", "Specialties")}
                <input
                  value={newFactoryForm.specialties}
                  onChange={(e) => setNewFactoryForm({ ...newFactoryForm, specialties: e.target.value })}
                  placeholder={t("布艺帘 / 罗马帘 / 卷帘 / 斑马帘 / 电机轨道 / 窗帘盒", "Drapery / Roman / Roller / Motors / Cornice")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-semibold text-[#3a4d45]">
                {t("对接人", "Contact")}
                <input
                  value={newFactoryForm.contactName}
                  onChange={(e) => setNewFactoryForm({ ...newFactoryForm, contactName: e.target.value })}
                  placeholder={t("张经理", "Manager")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-semibold text-[#3a4d45]">
                {t("微信 / 电话", "WeChat / Phone")}
                <input
                  value={newFactoryForm.wechat}
                  onChange={(e) => setNewFactoryForm({ ...newFactoryForm, wechat: e.target.value })}
                  placeholder="WeChat / +86 ..."
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-semibold text-[#3a4d45]">
                {t("默认工期", "Default Lead Time")}
                <input
                  list="erp-factory-modal-lead"
                  value={newFactoryForm.defaultLeadTime}
                  onChange={(e) => setNewFactoryForm({ ...newFactoryForm, defaultLeadTime: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
                <datalist id="erp-factory-modal-lead">
                  {LEAD_TIME_PRESETS.map((lt) => (
                    <option key={lt} value={lt} />
                  ))}
                </datalist>
              </label>
              <label className="block font-semibold text-[#3a4d45]">
                {t("默认币种 / 常用物流", "Currency & Carrier")}
                <div className="mt-1 flex gap-1.5">
                  <select
                    value={newFactoryForm.defaultCurrency}
                    onChange={(e) => setNewFactoryForm({ ...newFactoryForm, defaultCurrency: e.target.value })}
                    className="w-20 rounded-lg border border-[#d6ddd9] bg-white px-2 py-2 font-normal"
                  >
                    <option value="CNY">CNY</option>
                    <option value="USD">USD</option>
                  </select>
                  <input
                    value={newFactoryForm.defaultCarrier}
                    onChange={(e) => setNewFactoryForm({ ...newFactoryForm, defaultCarrier: e.target.value })}
                    placeholder="DHL / 海运"
                    className="min-w-0 flex-1 rounded-lg border border-[#d6ddd9] px-2.5 py-2 font-normal"
                  />
                </div>
              </label>
              <label className="col-span-2 block font-semibold text-[#3a4d45]">
                {t("备注", "Notes")}
                <input
                  value={newFactoryForm.notes}
                  onChange={(e) => setNewFactoryForm({ ...newFactoryForm, notes: e.target.value })}
                  placeholder={t("打包要求、质检说明、打款方式等", "Packaging, QC, or billing notes")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewFactoryOpen(false)} className="rounded-lg border border-[#d6ddd9] px-4 py-2 text-xs">
                {t("取消", "Cancel")}
              </button>
              <button type="submit" disabled={creatingFactory} className="rounded-lg bg-[#143e34] px-5 py-2 text-xs font-bold text-white">
                {creatingFactory ? t("保存中...", "Saving...") : t("保存工厂档案", "Save Factory")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== NEW D1 LOGISTICS COMPANY MODAL ==================== */}
      {newCarrierOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setNewCarrierOpen(false)}
        >
          <form
            onSubmit={createD1LogisticsCompany}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-serif text-xl text-[#143e34]">🚚 {t("新建合作物流公司（中国 / 美国）", "Create China / US Logistics Company")}</h3>
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {(
                [
                  ["china", "🇨🇳 中国物流", "CNY"],
                  ["us", "🇺🇸 美国物流", "USD"],
                  ["cross_border", "🌏 跨境专线", "USD"],
                ] as const
              ).map(([rk, lbl, curr]) => (
                <button
                  key={rk}
                  type="button"
                  onClick={() => setNewCarrierForm({ ...newCarrierForm, region: rk, defaultCurrency: curr })}
                  className={`rounded-xl border py-2 font-bold transition ${
                    newCarrierForm.region === rk
                      ? "border-[#143e34] bg-[#143e34] text-white"
                      : "border-[#d6ddd9] bg-[#f8faf8] text-[#45564f]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="col-span-2 block font-semibold text-[#3a4d45]">
                {t("物流公司名称 *", "Logistics Company Name *")}
                <input
                  required
                  value={newCarrierForm.name}
                  onChange={(e) => setNewCarrierForm({ ...newCarrierForm, name: e.target.value })}
                  placeholder={
                    newCarrierForm.region === "us"
                      ? t("例如：UPS Ground / FedEx / 南加州本地卡车", "e.g. UPS / FedEx / SoCal LTL")
                      : t("例如：广州空运货代 / 美森海运专线 / DHL 代理", "e.g. Guangzhou Air Forwarder / Matson Ocean")
                  }
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
              <label className="col-span-2 block font-semibold text-[#3a4d45]">
                {t("服务渠道 / Service Modes", "Service Modes")}
                <input
                  value={newCarrierForm.serviceModes}
                  onChange={(e) => setNewCarrierForm({ ...newCarrierForm, serviceModes: e.target.value })}
                  placeholder={t("空运快递 / 海运双清包税 / 美国本土快递 / 卡车零担", "Air Express / Ocean DDP / US Ground / LTL")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-semibold text-[#3a4d45]">
                {t("业务对接人", "Contact")}
                <input
                  value={newCarrierForm.contactName}
                  onChange={(e) => setNewCarrierForm({ ...newCarrierForm, contactName: e.target.value })}
                  placeholder={t("王经理", "Rep name")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-semibold text-[#3a4d45]">
                {t("微信 / 电话", "WeChat / Phone")}
                <input
                  value={newCarrierForm.wechat}
                  onChange={(e) => setNewCarrierForm({ ...newCarrierForm, wechat: e.target.value })}
                  placeholder="WeChat / +86 / +1"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-semibold text-[#3a4d45]">
                {t("月结账号 / 唛头代码", "Account #")}
                <input
                  value={newCarrierForm.accountNumber}
                  onChange={(e) => setNewCarrierForm({ ...newCarrierForm, accountNumber: e.target.value })}
                  placeholder="Account / Mark"
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-mono font-normal"
                />
              </label>
              <label className="block font-semibold text-[#3a4d45]">
                {t("默认币种 / 参考时效", "Currency & Transit")}
                <div className="mt-1 flex gap-1.5">
                  <select
                    value={newCarrierForm.defaultCurrency}
                    onChange={(e) => setNewCarrierForm({ ...newCarrierForm, defaultCurrency: e.target.value })}
                    className="w-20 rounded-lg border border-[#d6ddd9] bg-white px-2 py-2 font-normal"
                  >
                    <option value="USD">USD</option>
                    <option value="CNY">CNY</option>
                  </select>
                  <input
                    value={newCarrierForm.defaultTransitDays}
                    onChange={(e) => setNewCarrierForm({ ...newCarrierForm, defaultTransitDays: e.target.value })}
                    placeholder={t("5-7天 / 25天", "5-7d")}
                    className="min-w-0 flex-1 rounded-lg border border-[#d6ddd9] px-2.5 py-2 font-normal"
                  />
                </div>
              </label>
              <label className="col-span-2 block font-semibold text-[#3a4d45]">
                {t("集运仓 / 提货地址（选填）", "Warehouse Address")}
                <input
                  value={newCarrierForm.warehouseAddress}
                  onChange={(e) => setNewCarrierForm({ ...newCarrierForm, warehouseAddress: e.target.value })}
                  placeholder={t("广州集运仓 / LA 仓库地址", "Guangzhou / LA warehouse")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
              <label className="col-span-2 block font-semibold text-[#3a4d45]">
                {t("备注", "Notes")}
                <input
                  value={newCarrierForm.notes}
                  onChange={(e) => setNewCarrierForm({ ...newCarrierForm, notes: e.target.value })}
                  placeholder={t("带电池电机渠道、超长管材费、清关说明等", "Battery rules, oversized tube fee, customs notes")}
                  className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 font-normal"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewCarrierOpen(false)} className="rounded-lg border border-[#d6ddd9] px-4 py-2 text-xs">
                {t("取消", "Cancel")}
              </button>
              <button type="submit" disabled={creatingCarrier} className="rounded-lg bg-[#143e34] px-5 py-2 text-xs font-bold text-white">
                {creatingCarrier ? t("保存中...", "Saving...") : t("保存物流公司", "Save Logistics Company")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== RECORD BILLING PAYMENT MODAL ==================== */}
      {payInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPayInvoice(null)}
        >
          <form
            onSubmit={recordBillingPayment}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-serif text-xl text-[#143e34]">
              {t(`登记收款 · ${payInvoice.invoiceNumber}`, `Record Payment · ${payInvoice.invoiceNumber}`)}
            </h3>
            <p className="text-xs text-[#64736c]">
              {t(`当前余额：$${Number(payInvoice.balance || 0).toFixed(2)}`, `Current Balance: $${Number(payInvoice.balance || 0).toFixed(2)}`)}
            </p>
            <label className="block text-xs font-semibold text-[#3a4d45]">
              {t("入账金额 (USD) *", "Amount (USD) *")}
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
              />
            </label>
            <label className="block text-xs font-semibold text-[#3a4d45]">
              {t("凭证编号（Zelle / 支票 / 转账流水号）*", "Payment Reference (Zelle / Wire / Check #) *")}
              <input
                required
                value={payForm.reference}
                onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs font-normal"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayInvoice(null)} className="rounded-lg border border-[#d6ddd9] px-4 py-2 text-xs">
                {t("取消", "Cancel")}
              </button>
              <button type="submit" disabled={recordingPay} className="rounded-lg bg-[#143e34] px-5 py-2 text-xs font-bold text-white">
                {recordingPay ? t("入账中...", "Posting...") : t("确认入账 (写入 D1)", "Post Payment (D1)")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== OWNER TEAM & STAFF ACCOUNTS MODAL ==================== */}
      {teamOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setTeamOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#9b7630]">
                  {t("老板专属授权中心 · 登录管控与自定义权限", "OWNER ACCESS CONTROL · LOGIN & CUSTOM PERMISSIONS")}
                </div>
                <h3 className="mt-1 font-serif text-2xl text-[#143e34]">
                  {t("员工 / 工厂 / 安装师傅 账号与权限管理", "Team Accounts & Granular Permissions")}
                </h3>
                <p className="mt-1 text-xs text-[#5d6c65]">
                  {t(
                    "系统不开放外部注册：其他人必须由老板在此创建并「授权允许登录」，且只能使用老板勾选的模块。点击「停用登录」会立即强制踢出下线。",
                    "No open self-signup: others can sign in ONLY after you create & authorize them here, with exact permissions you choose. Disabling revokes active sessions immediately.",
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTeamOpen(false)}
                className="rounded-full border border-[#d6ddd9] px-2.5 py-1 text-sm hover:bg-[#f4f6f5]"
              >
                ×
              </button>
            </div>

            {lastCreatedAccount && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#b7dcc8] bg-[#eef8f2] px-4 py-3 text-xs text-[#154d35]">
                <div>
                  <div className="font-bold">
                    ✓ {t("账号已创建", "Account Created")} · {lastCreatedAccount.displayName} (
                    {lastCreatedAccount.status === "active" ? t("已允许登录", "Login Authorized") : t("暂未开放登录", "Login Blocked Until Approved")})
                  </div>
                  <div className="mt-0.5 font-mono text-[11px]">
                    {t("账号", "Login")}: {lastCreatedAccount.username} / {lastCreatedAccount.email} · {t("密码", "Password")}: {lastCreatedAccount.password}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const text = `Braun Blinds ERP\nURL: ${window.location.origin}/login\n账号 / Login: ${lastCreatedAccount.username} (${lastCreatedAccount.email})\n密码 / Password: ${lastCreatedAccount.password}`;
                      void navigator.clipboard?.writeText(text);
                      notify(t("登录账号与密码已复制，可直接微信发给对方", "Login credentials copied to clipboard"));
                    }}
                    className="rounded-lg bg-[#143e34] px-3 py-1.5 text-[11px] font-bold text-white"
                  >
                    📋 {t("复制登录信息", "Copy Login")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLastCreatedAccount(null)}
                    className="rounded-lg border border-[#b7dcc8] px-2 py-1 text-[11px]"
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={createTeamUser} className="mt-4 space-y-3 rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#143e34]">+ {t("开通新账号并勾选权限", "Create Account & Choose Permissions")}</span>
                <label className="flex items-center gap-2 text-[11px] font-semibold text-[#2d453b]">
                  <span>{t("登录授权状态：", "Login Access:")}</span>
                  <select
                    value={teamForm.status}
                    onChange={(e) => setTeamForm({ ...teamForm, status: e.target.value as "active" | "pending" })}
                    className="rounded-lg border border-[#cfd8d3] bg-white px-2.5 py-1 text-[11px]"
                  >
                    <option value="active">{t("✅ 立即允许登录 (active)", "✅ Allow Login Now")}</option>
                    <option value="pending">{t("🔒 暂不开放登录，待老板审批 (pending)", "🔒 Hold Login Until Approved")}</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  required
                  value={teamForm.displayName}
                  onChange={(e) => setTeamForm({ ...teamForm, displayName: e.target.value })}
                  placeholder={t("显示姓名 *", "Display Name *")}
                  className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2"
                />
                <input
                  required
                  value={teamForm.username}
                  onChange={(e) => setTeamForm({ ...teamForm, username: e.target.value })}
                  placeholder={t("登录用户名 *", "Username *")}
                  className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2"
                />
                <select
                  value={teamForm.role}
                  onChange={(e) => {
                    const nextRole = e.target.value as AppRole;
                    setTeamForm({
                      ...teamForm,
                      role: nextRole,
                      permissions: defaultGrantablePermissionsForRole(nextRole),
                    });
                  }}
                  className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2"
                >
                  <option value="sales">Sales / 销售顾问（默认仅看自己订单）</option>
                  <option value="customer">Customer / 批发客户（仅看自己订单）</option>
                  <option value="factory">Factory / 合作工厂（填报单号/货号/金额）</option>
                  <option value="logistics">Logistics / 合作物流（上传单号/运费）</option>
                  <option value="installer">Installer / 安装师傅</option>
                  <option value="owner">Owner / 老板管理员（全权限）</option>
                </select>
                {teamForm.role === "customer" && (
                  <select
                    value={teamForm.customerId}
                    onChange={(e) => setTeamForm({ ...teamForm, customerId: e.target.value })}
                    className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2 sm:col-span-3"
                  >
                    <option value="">{t("绑定客户档案（必选，仅能查看该客户订单）", "Bind Customer Account (own orders only)")}</option>
                    {customers.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.companyName || c.contactName} ({c.customerType})
                      </option>
                    ))}
                  </select>
                )}
                <input
                  required
                  type="email"
                  value={teamForm.email}
                  onChange={(e) => setTeamForm({ ...teamForm, email: e.target.value })}
                  placeholder={t("邮箱 *", "Email *")}
                  className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2"
                />
                <input
                  value={teamForm.phone}
                  onChange={(e) => setTeamForm({ ...teamForm, phone: e.target.value })}
                  placeholder={t("手机号（选填）", "Phone (optional)")}
                  className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2"
                />
                <input
                  required
                  minLength={6}
                  type="password"
                  value={teamForm.password}
                  onChange={(e) => setTeamForm({ ...teamForm, password: e.target.value })}
                  placeholder={t("初始密码 (至少6位) *", "Password (min 6 chars) *")}
                  className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-2"
                />
              </div>

              {teamForm.role !== "owner" ? (
                <div className="rounded-xl border border-[#e0e7e2] bg-white p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#143e34]">
                      🔐 {t("由老板勾选给此人的具体权限", "Select Exact Permissions for This Person")} ({teamForm.permissions.length}/{GRANTABLE_PERMISSIONS.length})
                    </span>
                    <div className="flex gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setTeamForm({ ...teamForm, permissions: GRANTABLE_PERMISSIONS.map((p) => p.key) })}
                        className="rounded-md border border-[#d6ddd9] px-2 py-0.5 text-[#143e34] hover:bg-[#f2f6f4]"
                      >
                        {t("全选", "Select All")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTeamForm({ ...teamForm, permissions: [] })}
                        className="rounded-md border border-[#d6ddd9] px-2 py-0.5 text-[#64736c] hover:bg-[#f2f6f4]"
                      >
                        {t("清空", "Clear")}
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {GRANTABLE_PERMISSIONS.map((perm) => {
                      const checked = teamForm.permissions.includes(perm.key);
                      return (
                        <label
                          key={perm.key}
                          className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 transition ${
                            checked ? "border-[#143e34] bg-[#eef6f2]" : "border-[#e6ece8] bg-[#fafbfa] hover:border-[#b7c7bf]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setTeamForm({
                                ...teamForm,
                                permissions: togglePermissionInList(teamForm.permissions, perm.key),
                              })
                            }
                            className="mt-0.5 h-3.5 w-3.5 accent-[#143e34]"
                          />
                          <div className="leading-tight">
                            <div className="font-bold text-[#143e34]">{isZh ? perm.zh : perm.en}</div>
                            <div className="mt-0.5 text-[10px] text-[#64736c]">{isZh ? perm.descZh : perm.descEn}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-[#ead9af] bg-[#fff9eb] px-3 py-2 text-[11px] font-semibold text-[#7a5814]">
                  👑 {t("Owner / 老板管理员默认拥有系统全部最高权限（含账号审批与财务毛利）。", "Owner role has full system permissions including user access control and finance.")}
                </div>
              )}

              <button
                type="submit"
                disabled={savingTeam}
                className="w-full rounded-lg bg-[#143e34] py-2.5 font-bold text-white hover:bg-[#1e5749] disabled:opacity-60"
              >
                {savingTeam ? t("创建中...", "Creating...") : t("确认创建账号并应用勾选权限 (写入 D1)", "Create Account with Selected Permissions")}
              </button>
            </form>

            <div className="mt-5">
              <div className="mb-2 text-xs font-bold text-[#143e34]">
                {t(`已登记账号列表 (${teamUsers.length})`, `Registered Accounts (${teamUsers.length})`)}
              </div>
              <div className="divide-y divide-[#edf1ee] rounded-xl border border-[#e3eae5] text-xs">
                {teamUsers.map((u) => {
                  const isEditing = editingUserId === u.id;
                  const statusLabel =
                    u.status === "active"
                      ? t("已授权登录", "Authorized")
                      : u.status === "pending"
                        ? t("待老板授权", "Pending")
                        : t("已停用", "Disabled");
                  const statusClass =
                    u.status === "active"
                      ? "bg-[#e4f3eb] text-[#1a6244]"
                      : u.status === "pending"
                        ? "bg-[#fef4db] text-[#8f6011]"
                        : "bg-[#fdeee9] text-[#a53b2a]";
                  const grantedSpecs = GRANTABLE_PERMISSIONS.filter((p) => u.permissions?.includes(p.key));

                  return (
                    <div key={u.id} className="p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#143e34]">
                            <span>{u.displayName}</span>
                            <span className="rounded-full bg-[#eef5f1] px-2 py-0.5 text-[10px] uppercase text-[#1b5a47]">{u.role}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusClass}`}>{statusLabel}</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#6d7b75]">
                            {u.username ? `@${u.username} · ` : ""}
                            {u.email} {u.phone ? `· ${u.phone}` : ""}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1">
                            {u.role === "owner" ? (
                              <span className="rounded-md bg-[#fdf4df] px-2 py-0.5 text-[10px] font-semibold text-[#8c6115]">
                                👑 {t("全部最高权限", "All Owner Permissions")}
                              </span>
                            ) : grantedSpecs.length > 0 ? (
                              grantedSpecs.map((p) => (
                                <span
                                  key={p.key}
                                  className="rounded-md border border-[#dce6e0] bg-[#f6faf7] px-2 py-0.5 text-[10px] font-medium text-[#224e3f]"
                                >
                                  ✓ {isZh ? p.zh : p.en}
                                </span>
                              ))
                            ) : (
                              <span className="rounded-md bg-[#fdeee9] px-2 py-0.5 text-[10px] font-medium text-[#a53b2a]">
                                {t("未勾选任何业务权限（仅基础工作台）", "No module permissions granted")}
                              </span>
                            )}
                          </div>
                        </div>

                        {u.id !== user?.id && (
                          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => (isEditing ? setEditingUserId(null) : startEditUser(u))}
                              className="rounded-lg border border-[#143e34] bg-[#eef5f1] px-2.5 py-1 text-[11px] font-bold text-[#143e34] hover:bg-[#dfece5]"
                            >
                              {isEditing ? t("收起", "Close") : t("✎ 改权限/改密", "✎ Permissions")}
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleTeamUserStatus(u)}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                                u.status === "active"
                                  ? "border-[#e7c2ba] text-[#a53b2a] hover:bg-[#fff3f0]"
                                  : "border-[#9bcab2] bg-[#e9f6ee] text-[#175e3e] hover:bg-[#daf0e3]"
                              }`}
                            >
                              {u.status === "active" ? t("停用登录", "Revoke") : t("授权登录", "Authorize")}
                            </button>
                            {u.role !== "owner" && (
                              <button
                                type="button"
                                onClick={() => void deleteTeamUser(u)}
                                className="rounded-lg border border-[#e5d5d1] px-2 py-1 text-[11px] text-[#9b3d2c] hover:bg-[#fff3f0]"
                              >
                                {t("删除", "Del")}
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {isEditing && (
                        <form onSubmit={saveEditUser} className="mt-3 space-y-3 rounded-xl border border-[#cfdcd5] bg-[#f7faf8] p-3.5">
                          <div className="grid gap-2 sm:grid-cols-4">
                            <input
                              required
                              value={editUserForm.displayName}
                              onChange={(e) => setEditUserForm({ ...editUserForm, displayName: e.target.value })}
                              placeholder={t("姓名", "Name")}
                              className="rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5"
                            />
                            <input
                              value={editUserForm.phone}
                              onChange={(e) => setEditUserForm({ ...editUserForm, phone: e.target.value })}
                              placeholder={t("手机号", "Phone")}
                              className="rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5"
                            />
                            <select
                              value={editUserForm.role}
                              onChange={(e) => {
                                const nextRole = e.target.value as AppRole;
                                setEditUserForm({
                                  ...editUserForm,
                                  role: nextRole,
                                  permissions: defaultGrantablePermissionsForRole(nextRole),
                                });
                              }}
                              className="rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5"
                            >
                              <option value="sales">Sales / 销售顾问</option>
                              <option value="installer">Installer / 安装师傅</option>
                              <option value="factory">Factory / 合作工厂</option>
                              <option value="customer">Customer / 客户</option>
                              <option value="owner">Owner / 管理员</option>
                            </select>
                            <select
                              value={editUserForm.status}
                              onChange={(e) =>
                                setEditUserForm({
                                  ...editUserForm,
                                  status: e.target.value as "active" | "pending" | "disabled",
                                })
                              }
                              className="rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5"
                            >
                              <option value="active">{t("✅ 允许登录", "✅ Authorized")}</option>
                              <option value="pending">{t("🔒 待授权（禁登录）", "🔒 Pending")}</option>
                              <option value="disabled">{t("⛔ 已停用（强制下线）", "⛔ Disabled")}</option>
                            </select>
                          </div>

                          <input
                            type="password"
                            minLength={6}
                            value={editUserForm.newPassword}
                            onChange={(e) => setEditUserForm({ ...editUserForm, newPassword: e.target.value })}
                            placeholder={t("重置密码（至少6位，留空则不修改密码）", "Reset password (min 6 chars, optional)")}
                            className="w-full rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5"
                          />

                          {editUserForm.role !== "owner" && (
                            <div>
                              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                                <span className="font-bold text-[#143e34]">
                                  {t("勾选权限项", "Granted Permissions")} ({editUserForm.permissions.length}/{GRANTABLE_PERMISSIONS.length})
                                </span>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditUserForm({ ...editUserForm, permissions: GRANTABLE_PERMISSIONS.map((p) => p.key) })
                                    }
                                    className="rounded border border-[#d6ddd9] bg-white px-2 py-0.5 text-[#143e34]"
                                  >
                                    {t("全选", "All")}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditUserForm({ ...editUserForm, permissions: [] })}
                                    className="rounded border border-[#d6ddd9] bg-white px-2 py-0.5 text-[#64736c]"
                                  >
                                    {t("清空", "None")}
                                  </button>
                                </div>
                              </div>
                              <div className="grid gap-1.5 sm:grid-cols-2">
                                {GRANTABLE_PERMISSIONS.map((perm) => {
                                  const checked = editUserForm.permissions.includes(perm.key);
                                  return (
                                    <label
                                      key={perm.key}
                                      className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-1.5 ${
                                        checked ? "border-[#143e34] bg-[#eef6f2]" : "border-[#e4eae6] bg-white"
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() =>
                                          setEditUserForm({
                                            ...editUserForm,
                                            permissions: togglePermissionInList(editUserForm.permissions, perm.key),
                                          })
                                        }
                                        className="mt-0.5 h-3.5 w-3.5 accent-[#143e34]"
                                      />
                                      <div className="leading-tight">
                                        <div className="font-bold text-[#143e34]">{isZh ? perm.zh : perm.en}</div>
                                        <div className="text-[10px] text-[#64736c]">{isZh ? perm.descZh : perm.descEn}</div>
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingUserId(null)}
                              className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 text-[11px]"
                            >
                              {t("取消", "Cancel")}
                            </button>
                            <button
                              type="submit"
                              disabled={savingEditUser}
                              className="rounded-lg bg-[#143e34] px-4 py-1.5 text-[11px] font-bold text-white"
                            >
                              {savingEditUser ? t("保存中...", "Saving...") : t("保存权限设置", "Save Permissions")}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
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
