"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { LEAD_TIME_PRESETS } from "@/lib/us-storefront-catalog";

export type OrderFactoryDispatch = {
  id: number;
  orderId: number;
  orderNumber: string;
  factoryName: string;
  factoryCode: string;
  factoryOrderNumber: string;
  productScope: string;
  status: string;
  leadTime: string;
  expectedCompletionAt: string | null;
  factoryCostAmount: number;
  factoryCostCurrency: string;
  notes: string;
  createdAt: string;
};

export type OrderShipment = {
  id: number;
  orderId: number;
  orderNumber: string;
  dispatchId: number | null;
  factoryName: string;
  carrier: string;
  trackingNumber: string;
  shippingMode: string;
  boxCount: number;
  packageContents: string;
  freightCost: number;
  dutyCost: number;
  currency: string;
  status: string;
  shippedAt: string | null;
  eta: string | null;
  receivedAt: string | null;
  notes: string;
  createdAt: string;
};

type SavedFactoryProfile = {
  id: number;
  factoryCode: string;
  name: string;
  specialties: string;
  contactName: string;
  phone: string;
  wechat: string;
  city: string;
  defaultLeadTime: string;
  defaultCurrency: string;
  defaultCarrier: string;
};

type SavedLogisticsCompany = {
  id: number;
  companyCode: string;
  name: string;
  region: string;
  serviceModes: string;
  contactName: string;
  phone: string;
  wechat: string;
  trackingUrlTemplate: string;
  defaultCurrency: string;
  defaultTransitDays: string;
};

type LogisticsSummary = {
  factoryCount: number;
  completedFactories: number;
  shipmentCount: number;
  arrivedShipments: number;
  totalBoxes: number;
  factoryCostUsd: number;
  factoryCostCny: number;
  freightDutyUsd: number;
  freightDutyCny: number;
};

const FACTORY_STATUS_OPTIONS = [
  { value: "queued", zh: "待排产", en: "Queued" },
  { value: "in_production", zh: "生产中", en: "In Production" },
  { value: "qc", zh: "质检 QC", en: "QC" },
  { value: "completed", zh: "已完工", en: "Completed" },
  { value: "shipped", zh: "已发货", en: "Shipped" },
  { value: "received", zh: "已到仓", en: "Received" },
  { value: "cancelled", zh: "已取消", en: "Cancelled" },
] as const;

const SHIPMENT_STATUS_OPTIONS = [
  { value: "planned", zh: "计划发货", en: "Planned" },
  { value: "shipped", zh: "已发出", en: "Shipped" },
  { value: "in_transit", zh: "跨境在途", en: "In Transit" },
  { value: "customs", zh: "清关中", en: "Customs" },
  { value: "arrived_warehouse", zh: "已到 Ontario 仓", en: "Arrived Warehouse" },
  { value: "delivered", zh: "已签收交付", en: "Delivered" },
  { value: "exception", zh: "物流异常", en: "Exception" },
] as const;

const FACTORY_PRESETS = [
  { name: "广州臻品布艺/罗马帘厂", scope: "布艺帘 / 罗马帘" },
  { name: "佛山卷帘/斑马帘/蜂巢帘厂", scope: "卷帘 / 斑马帘 / 蜂巢帘" },
  { name: "AOK/NOVO 电机与轨道厂", scope: "电动轨道 / 手动杆 / 电机 / 遥控器 / Hub" },
  { name: "定制窗帘盒加工厂", scope: "定制窗帘盒 Cornice" },
];

const CARRIER_PRESETS = [
  "DHL Express",
  "UPS",
  "FedEx",
  "Ocean Freight / 海运",
  "Air Freight / 空运专线",
  "SF Express / 顺丰国际",
  "Local Delivery / 本地派送",
];

function carrierTrackUrl(carrier: string, tracking: string, customTemplate?: string): string | null {
  const tr = tracking.trim();
  if (!tr) return null;
  if (customTemplate && customTemplate.trim()) {
    return customTemplate.includes("{tracking}")
      ? customTemplate.replaceAll("{tracking}", encodeURIComponent(tr))
      : `${customTemplate}${encodeURIComponent(tr)}`;
  }
  const c = carrier.toLowerCase();
  if (c.includes("dhl")) return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${encodeURIComponent(tr)}`;
  if (c.includes("ups")) return `https://www.ups.com/track?tracknum=${encodeURIComponent(tr)}`;
  if (c.includes("fedex")) return `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(tr)}`;
  if (c.includes("usps")) return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encodeURIComponent(tr)}`;
  return null;
}

export function OrderMultiLogisticsPanel({
  orderNumber,
  sidemark,
  mode = "both",
  isZh = true,
  isOwner = true,
  userRole,
  onNotify,
  onSwitchToShipping,
  onChanged,
}: {
  orderNumber: string;
  sidemark?: string;
  mode?: "factory" | "shipping" | "both";
  isZh?: boolean;
  isOwner?: boolean;
  userRole?: string;
  onNotify?: (msg: string) => void;
  onSwitchToShipping?: () => void;
  onChanged?: () => void;
}) {
  const canEditFactoryCost = isOwner || userRole === "factory";
  const canEditShippingCost = isOwner || userRole === "logistics" || userRole === "factory";
  const t = (zh: string, en: string) => (isZh ? zh : en);
  const [dispatches, setDispatches] = useState<OrderFactoryDispatch[]>([]);
  const [shipments, setShipments] = useState<OrderShipment[]>([]);
  const [savedFactories, setSavedFactories] = useState<SavedFactoryProfile[]>([]);
  const [savedCarriers, setSavedCarriers] = useState<SavedLogisticsCompany[]>([]);
  const [editingFactoryId, setEditingFactoryId] = useState<number | null>(null);
  const [editingShipmentId, setEditingShipmentId] = useState<number | null>(null);
  const [quickNewFactoryOpen, setQuickNewFactoryOpen] = useState(false);
  const [quickNewCarrierOpen, setQuickNewCarrierOpen] = useState(false);
  const [quickCarrier, setQuickCarrier] = useState({
    name: "",
    region: "china",
    serviceModes: "",
    contactName: "",
    wechat: "",
    defaultCurrency: "CNY",
    defaultTransitDays: "",
  });
  const [quickFactory, setQuickFactory] = useState({
    name: "",
    specialties: "",
    contactName: "",
    phone: "",
    wechat: "",
    city: "",
    defaultLeadTime: LEAD_TIME_PRESETS[2],
    defaultCurrency: "CNY",
    defaultCarrier: "DHL Express",
  });
  const [summary, setSummary] = useState<LogisticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [factoryForm, setFactoryForm] = useState({
    factoryName: "",
    factoryCode: "",
    factoryOrderNumber: "",
    productScope: "",
    leadTime: LEAD_TIME_PRESETS[2],
    expectedCompletionAt: "",
    factoryCostAmount: "",
    factoryCostCurrency: "CNY",
    notes: "",
  });

  const [shipForm, setShipForm] = useState({
    dispatchId: "",
    factoryName: "",
    carrier: "DHL Express",
    trackingNumber: "",
    shippingMode: "air",
    boxCount: "1",
    packageContents: "",
    freightCost: "",
    dutyCost: "",
    currency: "USD",
    status: "in_transit",
    eta: "",
    notes: "",
  });

  const emit = (msg: string) => {
    if (onNotify) onNotify(msg);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, facRes, carRes] = await Promise.all([
        fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/logistics`, { cache: "no-store" }),
        fetch("/api/v4/factories?status=active", { cache: "no-store" }),
        fetch("/api/v4/logistics-companies?status=active", { cache: "no-store" }),
      ]);
      if (res.ok) {
        const data = await res.json();
        setDispatches(data.dispatches || []);
        setShipments(data.shipments || []);
        setSummary(data.summary || null);
      }
      if (facRes.ok) {
        const fd = await facRes.json();
        setSavedFactories(fd.factories || []);
      }
      if (carRes.ok) {
        const cd = await carRes.json();
        setSavedCarriers(cd.companies || []);
      }
    } finally {
      setLoading(false);
    }
  }, [orderNumber]);

  const createQuickCarrierProfile = async () => {
    if (!quickCarrier.name.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/v4/logistics-companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(quickCarrier),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("新建物流公司失败", "Failed to create carrier"));
      const c = data.company as SavedLogisticsCompany;
      setSavedCarriers((prev) => [c, ...prev]);
      const modeGuess = /ocean|海运|美森/i.test(`${c.name} ${c.serviceModes}`)
        ? "ocean"
        : c.region === "us" && /local|同城|专车|ground|卡车/i.test(`${c.name} ${c.serviceModes}`)
          ? "local"
          : "air";
      setShipForm((prev) => ({
        ...prev,
        carrier: c.name,
        shippingMode: modeGuess,
        currency: c.defaultCurrency || prev.currency,
      }));
      setQuickCarrier({
        name: "",
        region: "china",
        serviceModes: "",
        contactName: "",
        wechat: "",
        defaultCurrency: "CNY",
        defaultTransitDays: "",
      });
      setQuickNewCarrierOpen(false);
      emit(t(`新物流公司「${c.name}」已建档并自动填入运单`, `Carrier "${c.name}" saved & selected`));
    } catch (err) {
      emit(err instanceof Error ? err.message : t("建档失败", "Error"));
    } finally {
      setBusy(false);
    }
  };

  const createQuickFactoryProfile = async () => {
    if (!quickFactory.name.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/v4/factories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(quickFactory),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("新建工厂档案失败", "Failed to create factory"));
      const f = data.factory as SavedFactoryProfile;
      setSavedFactories((prev) => [f, ...prev]);
      setFactoryForm((prev) => ({
        ...prev,
        factoryName: f.name,
        factoryCode: f.factoryCode || "",
        productScope: prev.productScope || f.specialties || "",
        leadTime: f.defaultLeadTime || prev.leadTime,
        factoryCostCurrency: f.defaultCurrency || prev.factoryCostCurrency,
      }));
      setQuickFactory({
        name: "",
        specialties: "",
        contactName: "",
        phone: "",
        wechat: "",
        city: "",
        defaultLeadTime: LEAD_TIME_PRESETS[2],
        defaultCurrency: "CNY",
        defaultCarrier: "DHL Express",
      });
      setQuickNewFactoryOpen(false);
      emit(t(`新工厂档案「${f.name}」已建档并自动填入拆单表`, `Factory "${f.name}" saved & selected`));
    } catch (err) {
      emit(err instanceof Error ? err.message : t("建档失败", "Error"));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const frame = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(frame);
  }, [load]);

  const resetFactoryForm = () => {
    setEditingFactoryId(null);
    setFactoryForm({
      factoryName: "",
      factoryCode: "",
      factoryOrderNumber: "",
      productScope: "",
      leadTime: LEAD_TIME_PRESETS[2],
      expectedCompletionAt: "",
      factoryCostAmount: "",
      factoryCostCurrency: "CNY",
      notes: "",
    });
  };

  const resetShipForm = () => {
    setEditingShipmentId(null);
    setShipForm({
      dispatchId: "",
      factoryName: "",
      carrier: "DHL Express",
      trackingNumber: "",
      shippingMode: "air",
      boxCount: "1",
      packageContents: "",
      freightCost: "",
      dutyCost: "",
      currency: "USD",
      status: "in_transit",
      eta: "",
      notes: "",
    });
  };

  const addFactory = async (e: FormEvent) => {
    e.preventDefault();
    if (!factoryForm.factoryName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/logistics`, {
        method: editingFactoryId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "factory",
          ...(editingFactoryId ? { id: editingFactoryId } : {}),
          ...factoryForm,
          factoryCostAmount: Number(factoryForm.factoryCostAmount) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("保存工厂失败", "Failed to save factory"));
      const wasEdit = Boolean(editingFactoryId);
      resetFactoryForm();
      emit(
        wasEdit
          ? t(`工厂拆单「${data.dispatch?.factoryName}」已更新`, `Updated factory ${data.dispatch?.factoryName}`)
          : t(`已为订单 #${orderNumber} 添加拆单工厂：${data.dispatch?.factoryName}`, `Added factory ${data.dispatch?.factoryName}`),
      );
      await load();
      if (onChanged) onChanged();
    } catch (err) {
      emit(err instanceof Error ? err.message : t("保存失败", "Failed"));
    } finally {
      setBusy(false);
    }
  };

  const updateFactoryStatus = async (id: number, status: string) => {
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/logistics`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "factory", id, status }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed");
      setDispatches((prev) => prev.map((d) => (d.id === id ? { ...d, status } : d)));
      emit(t("工厂生产进度已更新", "Factory status updated"));
      if (onChanged) onChanged();
    } catch (err) {
      emit(err instanceof Error ? err.message : t("更新失败", "Error"));
    }
  };

  const deleteFactory = async (id: number, name: string) => {
    if (!window.confirm(t(`确认删除工厂拆单「${name}」？`, `Delete factory dispatch "${name}"?`))) return;
    const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/logistics?type=factory&id=${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      if (editingFactoryId === id) resetFactoryForm();
      emit(t("工厂拆单已删除", "Factory dispatch deleted"));
      await load();
      if (onChanged) onChanged();
    }
  };

  const addShipment = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/logistics`, {
        method: editingShipmentId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "shipment",
          ...(editingShipmentId ? { id: editingShipmentId } : {}),
          ...shipForm,
          dispatchId: shipForm.dispatchId ? Number(shipForm.dispatchId) : null,
          boxCount: Number(shipForm.boxCount) || 1,
          freightCost: Number(shipForm.freightCost) || 0,
          dutyCost: Number(shipForm.dutyCost) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("保存物流失败", "Failed to save shipment"));
      const wasEdit = Boolean(editingShipmentId);
      resetShipForm();
      emit(
        wasEdit
          ? t(`物流单 ${data.shipment?.carrier} ${data.shipment?.trackingNumber || ""} 已更新`, `Updated shipment`)
          : t(`已添加物流单：${data.shipment?.carrier} ${data.shipment?.trackingNumber || ""}`, `Added shipment ${data.shipment?.trackingNumber || ""}`),
      );
      await load();
      if (onChanged) onChanged();
    } catch (err) {
      emit(err instanceof Error ? err.message : t("保存失败", "Failed"));
    } finally {
      setBusy(false);
    }
  };

  const updateShipmentStatus = async (id: number, status: string) => {
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/logistics`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "shipment", id, status }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed");
      setShipments((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
      emit(t("物流包裹状态已更新", "Shipment status updated"));
      if (onChanged) onChanged();
    } catch (err) {
      emit(err instanceof Error ? err.message : t("更新失败", "Error"));
    }
  };

  const deleteShipment = async (id: number) => {
    if (!window.confirm(t("确认删除该条物流包裹记录？", "Delete this shipment record?"))) return;
    const res = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}/logistics?type=shipment&id=${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      if (editingShipmentId === id) resetShipForm();
      emit(t("物流记录已删除", "Shipment deleted"));
      await load();
      if (onChanged) onChanged();
    }
  };

  const showFactory = mode === "factory" || mode === "both";
  const showShipping = mode === "shipping" || mode === "both";

  return (
    <div className="space-y-4 text-xs">
      {/* Live Rollup Summary Strip */}
      {summary && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-2.5">
            <div className="text-[10px] text-[#6d7b75]">{t("拆单工厂数", "Factories")}</div>
            <div className="mt-0.5 font-serif text-lg font-bold text-[#143e34]">
              {summary.completedFactories}/{summary.factoryCount} <span className="font-sans text-[10px] font-normal text-[#6d7b75]">{t("已完工/发", "done")}</span>
            </div>
          </div>
          <div className="rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-2.5">
            <div className="text-[10px] text-[#6d7b75]">{t("跨境物流票数", "Shipments")}</div>
            <div className="mt-0.5 font-serif text-lg font-bold text-[#143e34]">
              {summary.arrivedShipments}/{summary.shipmentCount} <span className="font-sans text-[10px] font-normal text-[#6d7b75]">{t("已到仓", "arrived")}</span>
            </div>
          </div>
          <div className="rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-2.5">
            <div className="text-[10px] text-[#6d7b75]">{t("总包裹箱数", "Total Boxes")}</div>
            <div className="mt-0.5 font-serif text-lg font-bold text-[#143e34]">{summary.totalBoxes}</div>
          </div>
          {isOwner && (
            <div className="rounded-xl border border-[#e6d5a9] bg-[#fdfaf1] p-2.5">
              <div className="text-[10px] text-[#876a2a]">{t("工厂+物流总成本", "Factory + Freight")}</div>
              <div className="mt-0.5 font-mono text-xs font-bold text-[#143e34]">
                ${(summary.factoryCostUsd + summary.freightDutyUsd).toFixed(2)}
                {summary.factoryCostCny + summary.freightDutyCny > 0 && (
                  <span className="ml-1 text-[#8c6419]">+ ¥{(summary.factoryCostCny + summary.freightDutyCny).toFixed(0)}</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className={mode === "both" ? "grid gap-5 lg:grid-cols-2" : "space-y-4"}>
        {/* ==================== MULTI-FACTORY DISPATCHES ==================== */}
        {showFactory && (
          <section className="space-y-3 rounded-2xl border border-[#dfe6e1] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-base font-bold text-[#143e34]">
                  🏭 {t(`多工厂拆单生产 (${dispatches.length} 家)`, `Multi-Factory Dispatches (${dispatches.length})`)}
                </h3>
                <p className="text-[11px] text-[#6d7b75]">
                  {t("同一订单可按品类拆给多家工厂分别排产、记录独立单号、工期与出厂成本。", "Split one order across multiple factories with independent POs, lead times, and statuses.")}
                </p>
              </div>
            </div>

            {loading ? (
              <div className="py-4 text-center text-[#7c8a84]">{t("读取工厂拆单中…", "Loading factories…")}</div>
            ) : dispatches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#cfd7d2] bg-[#fafbfa] p-4 text-center text-[#7c8a84]">
                {t("暂未分配工厂。可在下方点快捷标签或手填工厂名，添加第 1 家、第 2 家…工厂。", "No factories assigned yet. Add one or more factories below.")}
              </div>
            ) : (
              <div className="space-y-2.5">
                {dispatches.map((d, idx) => {
                  const linkedShipments = shipments.filter((s) => s.dispatchId === d.id);
                  return (
                    <div key={d.id} className="rounded-xl border border-[#e3eae6] bg-[#fafbfa] p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-[#143e34] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                              F{idx + 1}
                            </span>
                            <strong className="text-sm text-[#143e34]">{d.factoryName}</strong>
                            {d.factoryOrderNumber && (
                              <span className="rounded bg-[#fdf4df] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#8c6115]">
                                PO: {d.factoryOrderNumber}
                              </span>
                            )}
                          </div>
                          {d.productScope && (
                            <div className="mt-1 font-semibold text-[#354c43]">📦 {d.productScope}</div>
                          )}
                          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#6d7b75]">
                            {d.leadTime && <span>⏱ {d.leadTime}</span>}
                            {d.expectedCompletionAt && <span>📅 {t("预计完工", "Est.")} {d.expectedCompletionAt}</span>}
                            {canEditFactoryCost && Number(d.factoryCostAmount) > 0 && (
                              <span className="font-mono font-bold text-[#143e34]">
                                {d.factoryCostCurrency === "CNY" ? "¥" : "$"}
                                {Number(d.factoryCostAmount).toFixed(2)}
                              </span>
                            )}
                            <span>🚚 {t(`关联 ${linkedShipments.length} 票物流`, `${linkedShipments.length} shipments`)}</span>
                          </div>
                          {d.notes && <div className="mt-1 text-[11px] text-[#7c8a84]">{d.notes}</div>}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={d.status}
                            onChange={(e) => void updateFactoryStatus(d.id, e.target.value)}
                            className="rounded-lg border border-[#cfd7d2] bg-white px-2 py-1 text-[11px] font-bold text-[#143e34]"
                          >
                            {FACTORY_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {isZh ? opt.zh : opt.en}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            title={t("编辑此工厂拆单（单号/成本/工期/备注）", "Edit factory dispatch")}
                            onClick={() => {
                              setEditingFactoryId(d.id);
                              setFactoryForm({
                                factoryName: d.factoryName,
                                factoryCode: d.factoryCode || "",
                                factoryOrderNumber: d.factoryOrderNumber || "",
                                productScope: d.productScope || "",
                                leadTime: d.leadTime || LEAD_TIME_PRESETS[2],
                                expectedCompletionAt: d.expectedCompletionAt || "",
                                factoryCostAmount: d.factoryCostAmount ? String(d.factoryCostAmount) : "",
                                factoryCostCurrency: d.factoryCostCurrency || "CNY",
                                notes: d.notes || "",
                              });
                            }}
                            className="rounded px-1.5 py-1 font-bold text-[#143e34] hover:bg-[#e8f2ee]"
                          >
                            ✎
                          </button>
                          <button
                            type="button"
                            title={t("删除此工厂拆单", "Delete factory")}
                            onClick={() => void deleteFactory(d.id, d.factoryName)}
                            className="rounded px-1.5 py-1 font-bold text-[#b4432a] hover:bg-[#fdeee9]"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2 border-t border-[#e8eeea] pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShipForm((prev) => ({
                              ...prev,
                              dispatchId: String(d.id),
                              factoryName: d.factoryName,
                              packageContents: d.productScope || prev.packageContents,
                            }));
                            if (onSwitchToShipping) onSwitchToShipping();
                          }}
                          className="rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-2.5 py-1 text-[11px] font-bold text-[#8c6419] hover:bg-[#f6ead0]"
                        >
                          + {t("为该工厂录入一票物流", "Add Shipment for This Factory")}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick Add Factory Form */}
            <form onSubmit={addFactory} className="space-y-2 border-t border-[#edf1ee] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#9b7630]">
                <span>
                  {editingFactoryId
                    ? `✎ ${t(`正在编辑工厂拆单 #${editingFactoryId}`, `Editing Factory #${editingFactoryId}`)}`
                    : `+ ${t("新增拆单工厂（可无限添加多家）", "Add Factory Dispatch")}`}
                </span>
                <div className="flex items-center gap-2">
                  {editingFactoryId && (
                    <button type="button" onClick={resetFactoryForm} className="text-[10px] font-semibold text-[#64736c] underline">
                      {t("取消编辑", "Cancel")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setQuickNewFactoryOpen((v) => !v)}
                    className="rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-2 py-0.5 text-[10px] font-bold text-[#8c6419] hover:bg-[#f6ead0]"
                  >
                    {quickNewFactoryOpen ? t("收起建档", "Close") : t("+ 新建工厂档案", "+ New Factory Profile")}
                  </button>
                  <a href="/factories" className="text-[10px] font-semibold text-[#143e34] underline">
                    {t("工厂档案库 →", "Directory →")}
                  </a>
                </div>
              </div>

              {quickNewFactoryOpen && (
                <div className="space-y-2 rounded-xl border border-[#e6d5a9] bg-[#fdfaf1] p-3">
                  <div className="text-[11px] font-bold text-[#6e5114]">
                    🏭 {t("新建永久合作工厂档案（保存后全局可复用）", "Create Permanent Factory Profile")}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={quickFactory.name}
                      onChange={(e) => setQuickFactory({ ...quickFactory, name: e.target.value })}
                      placeholder={t("工厂名称 *", "Factory Name *")}
                      className="col-span-2 rounded-lg border border-[#dec996] bg-white px-2.5 py-1.5"
                    />
                    <input
                      value={quickFactory.specialties}
                      onChange={(e) => setQuickFactory({ ...quickFactory, specialties: e.target.value })}
                      placeholder={t("主营品类（如 布艺/罗马帘）", "Specialties")}
                      className="col-span-2 rounded-lg border border-[#dec996] bg-white px-2.5 py-1.5"
                    />
                    <input
                      value={quickFactory.contactName}
                      onChange={(e) => setQuickFactory({ ...quickFactory, contactName: e.target.value })}
                      placeholder={t("对接人", "Contact")}
                      className="rounded-lg border border-[#dec996] bg-white px-2.5 py-1.5"
                    />
                    <input
                      value={quickFactory.wechat}
                      onChange={(e) => setQuickFactory({ ...quickFactory, wechat: e.target.value })}
                      placeholder={t("微信号 / 电话", "WeChat / Phone")}
                      className="rounded-lg border border-[#dec996] bg-white px-2.5 py-1.5"
                    />
                    <input
                      value={quickFactory.city}
                      onChange={(e) => setQuickFactory({ ...quickFactory, city: e.target.value })}
                      placeholder={t("城市（广州/佛山/深圳）", "City")}
                      className="rounded-lg border border-[#dec996] bg-white px-2.5 py-1.5"
                    />
                    <select
                      value={quickFactory.defaultCurrency}
                      onChange={(e) => setQuickFactory({ ...quickFactory, defaultCurrency: e.target.value })}
                      className="rounded-lg border border-[#dec996] bg-white px-2 py-1.5"
                    >
                      <option value="CNY">CNY (¥)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={busy || !quickFactory.name.trim()}
                    onClick={() => void createQuickFactoryProfile()}
                    className="w-full rounded-lg bg-[#d6aa58] py-1.5 font-bold text-[#143e34] hover:bg-[#e5be6d] disabled:opacity-45"
                  >
                    {t("保存至工厂档案库并选用", "Save Factory Profile & Select")}
                  </button>
                </div>
              )}

              {/* Saved D1 Factory Directory Chips */}
              {savedFactories.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold text-[#5e6e67]">
                    {t("从已建工厂档案一键选用：", "Select from saved factory profiles:")}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {savedFactories.map((sf) => (
                      <button
                        key={sf.id}
                        type="button"
                        onClick={() =>
                          setFactoryForm((prev) => ({
                            ...prev,
                            factoryName: sf.name,
                            factoryCode: sf.factoryCode || "",
                            productScope: prev.productScope || sf.specialties || "",
                            leadTime: sf.defaultLeadTime || prev.leadTime,
                            factoryCostCurrency: sf.defaultCurrency || prev.factoryCostCurrency,
                          }))
                        }
                        className="rounded-full border border-[#c99d46] bg-[#fdf8ec] px-2.5 py-1 text-[10px] font-bold text-[#6e5114] hover:bg-[#f6ead0]"
                      >
                        🏭 {sf.name} {sf.city ? `(${sf.city})` : ""}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {FACTORY_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() =>
                      setFactoryForm((prev) => ({
                        ...prev,
                        factoryName: preset.name,
                        productScope: prev.productScope || preset.scope,
                      }))
                    }
                    className="rounded-full border border-[#d6ddd9] bg-[#f4f7f5] px-2.5 py-1 text-[10px] font-semibold text-[#143e34] hover:border-[#143e34]"
                  >
                    + {preset.name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={factoryForm.factoryName}
                  onChange={(e) => setFactoryForm({ ...factoryForm, factoryName: e.target.value })}
                  placeholder={t("工厂名称 *", "Factory Name *")}
                  className="rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                />
                <input
                  value={factoryForm.factoryOrderNumber}
                  onChange={(e) => setFactoryForm({ ...factoryForm, factoryOrderNumber: e.target.value })}
                  placeholder={t("工厂生产单号 / PO#", "Factory PO #")}
                  className="rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                />
                <input
                  value={factoryForm.productScope}
                  onChange={(e) => setFactoryForm({ ...factoryForm, productScope: e.target.value })}
                  placeholder={t("负责品类/窗位（如 客厅布艺+主卧罗马帘）", "Assigned products / windows")}
                  className="col-span-2 rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                />
                <input
                  list="multi-factory-lead-times"
                  value={factoryForm.leadTime}
                  onChange={(e) => setFactoryForm({ ...factoryForm, leadTime: e.target.value })}
                  placeholder={t("该厂工期（可手填）", "Lead Time")}
                  className="rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                />
                <datalist id="multi-factory-lead-times">
                  {LEAD_TIME_PRESETS.map((lt) => (
                    <option key={lt} value={lt} />
                  ))}
                </datalist>
                <input
                  type="date"
                  value={factoryForm.expectedCompletionAt}
                  onChange={(e) => setFactoryForm({ ...factoryForm, expectedCompletionAt: e.target.value })}
                  title={t("预计完工日", "Expected completion date")}
                  className="rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                />
                {canEditFactoryCost && (
                  <div className="col-span-2 flex gap-1.5">
                    <select
                      value={factoryForm.factoryCostCurrency}
                      onChange={(e) => setFactoryForm({ ...factoryForm, factoryCostCurrency: e.target.value })}
                      className="w-20 rounded-lg border border-[#cfd7d2] bg-white px-2 py-1.5"
                    >
                      <option value="USD">USD</option>
                      <option value="CNY">CNY</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={factoryForm.factoryCostAmount}
                      onChange={(e) => setFactoryForm({ ...factoryForm, factoryCostAmount: e.target.value })}
                      placeholder={t("工厂出厂成本（选填）", "Factory Cost (optional)")}
                      className="flex-1 rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                    />
                  </div>
                )}
                <input
                  value={factoryForm.notes}
                  onChange={(e) => setFactoryForm({ ...factoryForm, notes: e.target.value })}
                  placeholder={t("工厂对接人 / 备注", "Factory contact / notes")}
                  className="col-span-2 rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#143e34] py-2 font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
              >
                {busy
                  ? t("保存中…", "Saving…")
                  : editingFactoryId
                    ? t("保存工厂拆单修改", "Save Factory Changes")
                    : `+ ${t("添加工厂拆单 (写入 D1)", "Add Factory Dispatch (D1)")}`}
              </button>
            </form>
          </section>
        )}

        {/* ==================== MULTI-SHIPMENT LOGISTICS ==================== */}
        {showShipping && (
          <section className="space-y-3 rounded-2xl border border-[#dfe6e1] bg-white p-4">
            <div>
              <h3 className="font-serif text-base font-bold text-[#143e34]">
                ✈️ {t(`多票跨境与本地物流 (${shipments.length} 票)`, `Multi-Shipment Logistics (${shipments.length})`)}
              </h3>
              <p className="text-[11px] text-[#6d7b75]">
                {t("同一订单可录入多票 DHL / UPS / FedEx / 海运单号，分别追踪到仓状态、箱数与运费关税。", "Track multiple DHL, UPS, FedEx, or Ocean shipments per order with box counts, freight, and duty.")}
              </p>
            </div>

            {loading ? (
              <div className="py-4 text-center text-[#7c8a84]">{t("读取物流记录中…", "Loading shipments…")}</div>
            ) : shipments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#cfd7d2] bg-[#fafbfa] p-4 text-center text-[#7c8a84]">
                {t("暂未录入物流运单。可在下方添加第 1 票、第 2 票…运单。", "No shipments recorded yet. Add one or more shipments below.")}
              </div>
            ) : (
              <div className="space-y-2.5">
                {shipments.map((s, idx) => {
                  const matchedCarrier = savedCarriers.find(
                    (c) => c.name.toLowerCase() === (s.carrier || "").toLowerCase(),
                  );
                  const trackUrl = carrierTrackUrl(s.carrier, s.trackingNumber, matchedCarrier?.trackingUrlTemplate);
                  return (
                    <div key={s.id} className="rounded-xl border border-[#e3eae6] bg-[#fafbfa] p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-[#d6aa58] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#143e34]">
                              S{idx + 1}
                            </span>
                            <strong className="text-sm text-[#143e34]">{s.carrier}</strong>
                            <span className="rounded bg-[#eef5f1] px-1.5 py-0.5 text-[10px] font-semibold text-[#17603f]">
                              {s.shippingMode === "ocean" ? t("海运", "Ocean") : s.shippingMode === "local" ? t("本地", "Local") : t("空运", "Air")} · {s.boxCount}{t("箱", " box")}
                            </span>
                          </div>
                          {s.trackingNumber && (
                            <div className="mt-1 font-mono text-xs font-bold text-[#143e34]">
                              {trackUrl ? (
                                <a href={trackUrl} target="_blank" rel="noreferrer" className="text-[#1f5b49] underline">
                                  #{s.trackingNumber} ({t("官网查件", "Track")} ↗)
                                </a>
                              ) : (
                                `#${s.trackingNumber}`
                              )}
                            </div>
                          )}
                          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#6d7b75]">
                            {s.factoryName && <span>🏭 {s.factoryName}</span>}
                            {s.packageContents && <span>📦 {s.packageContents}</span>}
                            {s.eta && <span>📅 ETA {s.eta}</span>}
                            {canEditShippingCost && (Number(s.freightCost) > 0 || Number(s.dutyCost) > 0) && (
                              <span className="font-mono font-bold text-[#143e34]">
                                {t("运费", "Freight")} {s.currency === "CNY" ? "¥" : "$"}
                                {Number(s.freightCost).toFixed(2)}
                                {Number(s.dutyCost) > 0
                                  ? ` + ${t("关税", "Duty")} ${s.currency === "CNY" ? "¥" : "$"}${Number(s.dutyCost).toFixed(2)}`
                                  : ""}
                              </span>
                            )}
                          </div>
                          {s.notes && <div className="mt-1 text-[11px] text-[#7c8a84]">{s.notes}</div>}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <select
                            value={s.status}
                            onChange={(e) => void updateShipmentStatus(s.id, e.target.value)}
                            className="rounded-lg border border-[#cfd7d2] bg-white px-2 py-1 text-[11px] font-bold text-[#143e34]"
                          >
                            {SHIPMENT_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {isZh ? opt.zh : opt.en}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            title={t("编辑此物流单（运单号/运费/关税/ETA）", "Edit shipment")}
                            onClick={() => {
                              setEditingShipmentId(s.id);
                              setShipForm({
                                dispatchId: s.dispatchId ? String(s.dispatchId) : "",
                                factoryName: s.factoryName || "",
                                carrier: s.carrier || "DHL Express",
                                trackingNumber: s.trackingNumber || "",
                                shippingMode: s.shippingMode || "air",
                                boxCount: String(s.boxCount || 1),
                                packageContents: s.packageContents || "",
                                freightCost: s.freightCost ? String(s.freightCost) : "",
                                dutyCost: s.dutyCost ? String(s.dutyCost) : "",
                                currency: s.currency || "USD",
                                status: s.status || "in_transit",
                                eta: s.eta || "",
                                notes: s.notes || "",
                              });
                            }}
                            className="rounded px-1.5 py-1 font-bold text-[#143e34] hover:bg-[#e8f2ee]"
                          >
                            ✎
                          </button>
                          <button
                            type="button"
                            title={t("删除此物流单", "Delete shipment")}
                            onClick={() => void deleteShipment(s.id)}
                            className="rounded px-1.5 py-1 font-bold text-[#b4432a] hover:bg-[#fdeee9]"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2 border-t border-[#e8eeea] pt-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const txt = `Hi! Update on Order #${orderNumber}${sidemark ? ` (${sidemark})` : ""}: Shipment ${s.carrier}${s.trackingNumber ? ` #${s.trackingNumber}` : ""} (${s.boxCount} box${s.boxCount > 1 ? "es" : ""}${s.packageContents ? ` - ${s.packageContents}` : ""}) is currently "${s.status.replaceAll("_", " ")}"${s.eta ? ` (ETA ${s.eta})` : ""}.`;
                            await navigator.clipboard.writeText(txt);
                            emit(t("该票物流进度通知已复制", "Shipment update copied!"));
                          }}
                          className="rounded-lg bg-[#fdf8ec] px-2.5 py-1 text-[11px] font-semibold text-[#8c6419] hover:bg-[#f6ead0]"
                        >
                          📋 {t("复制物流通知", "Copy Update SMS")}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick Add Shipment Form */}
            <form onSubmit={addShipment} className="space-y-2 border-t border-[#edf1ee] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#9b7630]">
                <span>
                  {editingShipmentId
                    ? `✎ ${t(`正在编辑物流运单 #${editingShipmentId}`, `Editing Shipment #${editingShipmentId}`)}`
                    : `+ ${t("新增一票物流运单（可无限添加多票）", "Add Shipment / Tracking #")}`}
                </span>
                <div className="flex items-center gap-2">
                  {editingShipmentId && (
                    <button type="button" onClick={resetShipForm} className="text-[10px] font-semibold text-[#64736c] underline">
                      {t("取消编辑", "Cancel")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setQuickNewCarrierOpen((v) => !v)}
                    className="rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-2 py-0.5 text-[10px] font-bold text-[#8c6419] hover:bg-[#f6ead0]"
                  >
                    {quickNewCarrierOpen ? t("收起建档", "Close") : t("+ 新建物流公司", "+ New Carrier")}
                  </button>
                  <a href="/logistics-companies" className="text-[10px] font-semibold text-[#143e34] underline">
                    {t("物流公司库 →", "Carriers →")}
                  </a>
                </div>
              </div>

              {quickNewCarrierOpen && (
                <div className="space-y-2 rounded-xl border border-[#e6d5a9] bg-[#fdfaf1] p-3">
                  <div className="text-[11px] font-bold text-[#6e5114]">
                    🚚 {t("新建合作物流公司（中国物流 / 美国物流）", "Create China / US Logistics Company")}
                  </div>
                  <div className="grid grid-cols-3 gap-1">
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
                        onClick={() => setQuickCarrier({ ...quickCarrier, region: rk, defaultCurrency: curr })}
                        className={`rounded-lg border py-1 text-[10px] font-bold ${
                          quickCarrier.region === rk
                            ? "border-[#143e34] bg-[#143e34] text-white"
                            : "border-[#dec996] bg-white text-[#6e5114]"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={quickCarrier.name}
                      onChange={(e) => setQuickCarrier({ ...quickCarrier, name: e.target.value })}
                      placeholder={t("物流公司名称 *", "Logistics Company Name *")}
                      className="col-span-2 rounded-lg border border-[#dec996] bg-white px-2.5 py-1.5"
                    />
                    <input
                      value={quickCarrier.serviceModes}
                      onChange={(e) => setQuickCarrier({ ...quickCarrier, serviceModes: e.target.value })}
                      placeholder={t("渠道（空运/海运/美国快递/卡车）", "Service modes")}
                      className="col-span-2 rounded-lg border border-[#dec996] bg-white px-2.5 py-1.5"
                    />
                    <input
                      value={quickCarrier.contactName}
                      onChange={(e) => setQuickCarrier({ ...quickCarrier, contactName: e.target.value })}
                      placeholder={t("对接人", "Contact")}
                      className="rounded-lg border border-[#dec996] bg-white px-2.5 py-1.5"
                    />
                    <input
                      value={quickCarrier.wechat}
                      onChange={(e) => setQuickCarrier({ ...quickCarrier, wechat: e.target.value })}
                      placeholder={t("微信 / 电话", "WeChat / Phone")}
                      className="rounded-lg border border-[#dec996] bg-white px-2.5 py-1.5"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy || !quickCarrier.name.trim()}
                    onClick={() => void createQuickCarrierProfile()}
                    className="w-full rounded-lg bg-[#d6aa58] py-1.5 font-bold text-[#143e34] hover:bg-[#e5be6d] disabled:opacity-45"
                  >
                    {t("保存至物流公司库并选用", "Save Carrier & Select")}
                  </button>
                </div>
              )}

              {savedCarriers.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold text-[#5e6e67]">
                    {t("从已建物流公司一键选用（中国 / 美国）：", "Select from saved China / US carriers:")}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {savedCarriers.map((sc) => {
                      const flag = sc.region === "us" ? "🇺🇸" : sc.region === "cross_border" ? "🌏" : "🇨🇳";
                      const modeGuess = /ocean|海运|美森/i.test(`${sc.name} ${sc.serviceModes}`)
                        ? "ocean"
                        : sc.region === "us" && /local|同城|专车|ground|卡车/i.test(`${sc.name} ${sc.serviceModes}`)
                          ? "local"
                          : "air";
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() =>
                            setShipForm((prev) => ({
                              ...prev,
                              carrier: sc.name,
                              shippingMode: modeGuess,
                              currency: sc.defaultCurrency || prev.currency,
                            }))
                          }
                          className="rounded-full border border-[#c99d46] bg-[#fdf8ec] px-2.5 py-1 text-[10px] font-bold text-[#6e5114] hover:bg-[#f6ead0]"
                        >
                          {flag} {sc.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={shipForm.dispatchId}
                  onChange={(e) => {
                    const id = e.target.value;
                    const found = dispatches.find((d) => String(d.id) === id);
                    setShipForm({
                      ...shipForm,
                      dispatchId: id,
                      factoryName: found ? found.factoryName : shipForm.factoryName,
                      packageContents: found && !shipForm.packageContents ? found.productScope : shipForm.packageContents,
                    });
                  }}
                  className="col-span-2 rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5"
                >
                  <option value="">{t("关联发货工厂（可选，默认整单/手动填）", "Link to Factory (optional)")}</option>
                  {dispatches.map((d, idx) => (
                    <option key={d.id} value={d.id}>
                      F{idx + 1} · {d.factoryName} {d.productScope ? `(${d.productScope})` : ""}
                    </option>
                  ))}
                </select>
                <input
                  list="multi-carrier-presets"
                  required
                  value={shipForm.carrier}
                  onChange={(e) => setShipForm({ ...shipForm, carrier: e.target.value })}
                  placeholder={t("物流承运商 *", "Carrier *")}
                  className="rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                />
                <datalist id="multi-carrier-presets">
                  {CARRIER_PRESETS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                <input
                  value={shipForm.trackingNumber}
                  onChange={(e) => setShipForm({ ...shipForm, trackingNumber: e.target.value })}
                  placeholder={t("Tracking 运单号", "Tracking Number")}
                  className="rounded-lg border border-[#cfd7d2] px-2.5 py-1.5 font-mono"
                />
                <select
                  value={shipForm.shippingMode}
                  onChange={(e) => setShipForm({ ...shipForm, shippingMode: e.target.value })}
                  className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5"
                >
                  <option value="air">{t("空运 Air Express", "Air Express")}</option>
                  <option value="ocean">{t("海运 Ocean Freight", "Ocean Freight")}</option>
                  <option value="local">{t("本地配送 Local", "Local Delivery")}</option>
                </select>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={shipForm.boxCount}
                    onChange={(e) => setShipForm({ ...shipForm, boxCount: e.target.value })}
                    placeholder={t("箱数", "Boxes")}
                    className="w-20 rounded-lg border border-[#cfd7d2] px-2 py-1.5"
                  />
                  <input
                    type="date"
                    value={shipForm.eta}
                    onChange={(e) => setShipForm({ ...shipForm, eta: e.target.value })}
                    title="ETA"
                    className="min-w-0 flex-1 rounded-lg border border-[#cfd7d2] px-2 py-1.5"
                  />
                </div>
                <input
                  value={shipForm.packageContents}
                  onChange={(e) => setShipForm({ ...shipForm, packageContents: e.target.value })}
                  placeholder={t("本票货物清单（如 电动轨道 1管 + 电机 4台）", "Package contents (e.g. Tracks + 4 Motors)")}
                  className="col-span-2 rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                />
                {canEditShippingCost && (
                  <div className="col-span-2 flex gap-1.5">
                    <select
                      value={shipForm.currency}
                      onChange={(e) => setShipForm({ ...shipForm, currency: e.target.value })}
                      className="w-20 rounded-lg border border-[#cfd7d2] bg-white px-2 py-1.5"
                    >
                      <option value="USD">USD</option>
                      <option value="CNY">CNY</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={shipForm.freightCost}
                      onChange={(e) => setShipForm({ ...shipForm, freightCost: e.target.value })}
                      placeholder={t("运费", "Freight")}
                      className="flex-1 rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={shipForm.dutyCost}
                      onChange={(e) => setShipForm({ ...shipForm, dutyCost: e.target.value })}
                      placeholder={t("关税/清关", "Duty")}
                      className="flex-1 rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                    />
                  </div>
                )}
                <input
                  value={shipForm.notes}
                  onChange={(e) => setShipForm({ ...shipForm, notes: e.target.value })}
                  placeholder={t("清关 / 到仓 / 备注", "Customs / arrival notes")}
                  className="col-span-2 rounded-lg border border-[#cfd7d2] px-2.5 py-1.5"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#d6aa58] py-2 font-bold text-[#143e34] hover:bg-[#e5be6d] disabled:opacity-45"
              >
                {busy
                  ? t("保存中…", "Saving…")
                  : editingShipmentId
                    ? t("保存物流运单修改", "Save Shipment Changes")
                    : `+ ${t("添加物流单 (写入 D1)", "Add Shipment (D1)")}`}
              </button>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
