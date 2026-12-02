"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  generateRodAccessories,
  isRodOrTrackCode,
  ROD_ACCESSORIES_CATALOG,
  ROD_ACCESSORIES_SHOWCASE_IMG,
} from "@/lib/rod-accessories-engine";

type PricingCategory = "Roller" | "Zebra" | "Roman" | "Drapery" | "Track";
type PaymentMethod = "zelle" | "check" | "wire" | "rmb" | "credit_card";

interface PricingRule {
  id?: number;
  category: PricingCategory;
  fabric_code: string;
  unit_price_usd: number;
  cost_price_rmb?: number;
  min_sqft: number;
}

interface FactoryOption {
  id: number;
  name: string;
  factoryCode?: string;
}

interface CustomerOption {
  id: number;
  name: string;
  company: string;
  email: string;
}

interface LineItemDraft {
  uid: string;
  room_label: string;
  category: PricingCategory;
  fabric_code: string;
  width_in: string;
  height_in: string;
  control_type: string;
  assigned_factory_id: number;
  motor_qty: number;
  remote_qty: number;
  include_rod?: boolean;
  header_style?: "standard" | "crossover_snake";
}

interface CalculatedItem {
  room_label: string;
  category: PricingCategory;
  fabric_code: string;
  width_in: number;
  height_in: number;
  billable_sqft: number;
  control_type: string;
  assigned_factory_id: number | null;
  unit_price_usd: number;
  item_price_usd: number;
  item_cost_rmb?: number;
}

interface PricingCalculation {
  items: CalculatedItem[];
  discount_rate: number;
  subtotal_usd: number;
  discount_amount_usd: number;
  subtotal_after_discount: number;
  tax_usd: number;
  shipping_usd: number;
  payment_method: PaymentMethod;
  cc_surcharge_rate: number;
  cc_surcharge_amount: number;
  grand_total_usd: number;
  total_cost_rmb?: number;
}

const CATEGORIES: PricingCategory[] = ["Roller", "Zebra", "Roman", "Drapery", "Track"];
const CONTROL_TYPES = [
  "Manual Chain",
  "Cordless Spring",
  "Manual Pair Draw (双开手拉)",
  "Manual Single Draw (单开手拉)",
  "Double Track Pair Draw (双轨双开)",
  "Motorized Battery (AOK)",
  "Motorized Hardwired",
  "Smart Home Hub + Remote",
];
const PAYMENT_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: "zelle", label: "Zelle (0% Fee)" },
  { value: "check", label: "Check (0% Fee)" },
  { value: "wire", label: "Wire Transfer (0% Fee)" },
  { value: "rmb", label: "RMB (0% Fee)" },
  { value: "credit_card", label: "Credit Card (+3.5% Surcharge)" },
];

const DEFAULT_USD_CNY_RATE = 7.2;

function money(n: number | undefined | null) {
  return `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function NewErpOrderPage() {
  const router = useRouter();
  const [userRole, setUserRole] = useState<string>("");
  const [userEmail, setUserEmail] = useState<string>("");
  const [rules, setRules] = useState<PricingRule[]>([]);
  const [factories, setFactories] = useState<FactoryOption[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);

  const [customerId, setCustomerId] = useState<string>("1");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("zelle");
  const [taxUsd, setTaxUsd] = useState<string>("0");
  const [shippingUsd, setShippingUsd] = useState<string>("0");

  const [items, setItems] = useState<LineItemDraft[]>([
    {
      uid: "row-1",
      room_label: "Living Room — Main Window",
      category: "Roller",
      fabric_code: "ROL-101",
      width_in: "60",
      height_in: "84",
      control_type: "Motorized Battery (AOK)",
      assigned_factory_id: 101,
      motor_qty: 1,
      remote_qty: 1,
    },
    {
      uid: "row-2",
      room_label: "Primary Bedroom — Drapery",
      category: "Drapery",
      fabric_code: "DRP-401",
      width_in: "96",
      height_in: "108",
      control_type: "Motorized Hardwired",
      assigned_factory_id: 102,
      motor_qty: 1,
      remote_qty: 0,
    },
  ]);

  const [calc, setCalc] = useState<PricingCalculation | null>(null);
  const [calcError, setCalcError] = useState<string>("");
  const [calculating, setCalculating] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string>("");
  const [showAccessoryGallery, setShowAccessoryGallery] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/pricing/calculate", { cache: "no-store" });
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load workspace");
        if (!active) return;
        setUserRole(data.user?.role || "");
        setUserEmail(data.user?.email || "");
        setRules(Array.isArray(data.rules) ? data.rules : []);
        const loadedFactories: FactoryOption[] = Array.isArray(data.factories) ? data.factories : [];
        setFactories(loadedFactories);
        const loadedCustomers: CustomerOption[] = Array.isArray(data.customers) ? data.customers : [];
        setCustomers(loadedCustomers);
        if (loadedCustomers.length > 0) {
          setCustomerId(String(loadedCustomers[0].id));
        }
        if (loadedFactories.length > 0) {
          setItems((prev) =>
            prev.map((row, idx) => ({
              ...row,
              assigned_factory_id: loadedFactories[idx % loadedFactories.length].id,
            })),
          );
        }
      } catch (err) {
        if (active) setSaveError(err instanceof Error ? err.message : "Failed to initialize");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const runLiveCalculation = useCallback(async () => {
    if (loading || items.length === 0) return;
    setCalculating(true);
    setCalcError("");
    try {
      const payload = {
        customer_id: Number(customerId) || 1,
        payment_method: paymentMethod,
        tax_usd: Number(taxUsd) || 0,
        shipping_usd: Number(shippingUsd) || 0,
        items: items.map((row) => ({
          room_label: row.room_label,
          category: row.category,
          fabric_code: row.fabric_code,
          width_in: Number(row.width_in) || 0,
          height_in: Number(row.height_in) || 0,
          control_type: row.control_type,
          assigned_factory_id: row.assigned_factory_id,
          motor_qty: Number(row.motor_qty) || 0,
          remote_qty: Number(row.remote_qty) || 0,
        })),
      };
      const res = await fetch("/api/pricing/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setCalcError(data.error || "Calculation error");
        return;
      }
      setCalc(data.pricing || null);
    } catch (err) {
      setCalcError(err instanceof Error ? err.message : "Network error");
    } finally {
      setCalculating(false);
    }
  }, [customerId, items, loading, paymentMethod, shippingUsd, taxUsd]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void runLiveCalculation();
    }, 220);
    return () => clearTimeout(timer);
  }, [runLiveCalculation]);

  const factorySplitPreview = useMemo(() => {
    const map = new Map<number, number>();
    for (const row of items) {
      map.set(row.assigned_factory_id, (map.get(row.assigned_factory_id) || 0) + 1);
    }
    return Array.from(map.entries()).map(([fid, count]) => ({
      factoryId: fid,
      factoryName: factories.find((f) => f.id === fid)?.name || `Factory #${fid}`,
      count,
    }));
  }, [factories, items]);

  const rodAccessoriesBom = useMemo(
    () =>
      generateRodAccessories(
        items.map((row) => ({
          room_label: row.room_label,
          category: row.category,
          fabric_code: row.fabric_code,
          width_in: Number(row.width_in) || 0,
          qty: 1,
          control_type: row.control_type,
          include_rod: row.include_rod !== false,
          header_style: row.header_style || "standard",
        })),
      ),
    [items],
  );

  const updateRow = (uid: string, patch: Partial<LineItemDraft>) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.uid !== uid) return row;
        const nextRow = { ...row, ...patch };
        if (patch.category && patch.category !== row.category) {
          const matchedRule = rules.find((r) => r.category === patch.category);
          if (matchedRule) nextRow.fabric_code = matchedRule.fabric_code;
        }
        return nextRow;
      }),
    );
  };

  const addRow = () => {
    const defaultRule = rules[0] || { category: "Roller" as PricingCategory, fabric_code: "ROL-101" };
    setItems((prev) => [
      ...prev,
      {
        uid: `row-${Date.now()}-${prev.length + 1}`,
        room_label: `Window #${prev.length + 1}`,
        category: defaultRule.category,
        fabric_code: defaultRule.fabric_code,
        width_in: "48",
        height_in: "72",
        control_type: "Manual Chain",
        assigned_factory_id: factories[0]?.id || 101,
        motor_qty: 0,
        remote_qty: 0,
        include_rod: true,
        header_style: "standard",
      },
    ]);
  };

  const addStandaloneRodRow = (rodCode: "ROD-STD-SINGLE" | "ROD-STD-DOUBLE" | "ROD-MOTOR-TRACK" = "ROD-STD-SINGLE") => {
    const trackFactory = factories[factories.length - 1]?.id || 103;
    const isMotor = rodCode === "ROD-MOTOR-TRACK";
    setItems((prev) => [
      ...prev,
      {
        uid: `rod-${Date.now()}-${prev.length + 1}`,
        room_label: `Standalone Rod #${prev.length + 1}`,
        category: "Track",
        fabric_code: rodCode,
        width_in: "96",
        height_in: "1",
        control_type:
          isMotor
            ? "Motorized Battery (AOK)"
            : rodCode === "ROD-STD-DOUBLE"
              ? "Double Track Pair Draw (双轨双开)"
              : "Manual Pair Draw (双开手拉)",
        assigned_factory_id: trackFactory,
        motor_qty: isMotor ? 1 : 0,
        remote_qty: isMotor ? 1 : 0,
        include_rod: true,
        header_style: "standard",
      },
    ]);
  };

  const removeRow = (uid: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((r) => r.uid !== uid) : prev));
  };

  const handleSaveOrder = async () => {
    setSaving(true);
    setSaveError("");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: Number(customerId) || 1,
          payment_method: paymentMethod,
          tax_usd: Number(taxUsd) || 0,
          shipping_usd: Number(shippingUsd) || 0,
          items: items.map((row) => ({
            room_label: row.room_label,
            category: row.category,
            fabric_code: row.fabric_code,
            width_in: Number(row.width_in) || 0,
            height_in: Number(row.height_in) || 0,
            control_type: row.control_type,
            assigned_factory_id: row.assigned_factory_id,
            motor_qty: Number(row.motor_qty) || 0,
            remote_qty: Number(row.remote_qty) || 0,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save order");
      router.push(`/dashboard/orders/${data.order.id}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save order");
    } finally {
      setSaving(false);
    }
  };

  const isAdmin = userRole === "admin";
  const estimatedCostUsd =
    isAdmin && calc?.total_cost_rmb !== undefined
      ? Math.round((calc.total_cost_rmb / DEFAULT_USD_CNY_RATE) * 100) / 100
      : 0;
  const estimatedNetProfitUsd =
    isAdmin && calc
      ? Math.round((calc.subtotal_after_discount - estimatedCostUsd) * 100) / 100
      : 0;
  const estimatedMarginPct =
    isAdmin && calc && calc.subtotal_after_discount > 0
      ? Math.round((estimatedNetProfitUsd / calc.subtotal_after_discount) * 1000) / 10
      : 0;

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL LLC · LOCKED PRICING ORDER BUILDER
            </div>
            <h1 className="mt-1 font-serif text-2xl sm:text-3xl">
              新建定制订单与报价器 / Order &amp; Quote Builder
            </h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              Server-verified pricing, automatic 3.5% Credit Card surcharge, and one-click Factory PO splitting.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 font-semibold">
              {userRole ? `${userRole.toUpperCase()} · ${userEmail}` : "Loading session..."}
            </span>
            <Link
              href="/erp"
              className="rounded-xl border border-white/25 px-4 py-2 font-bold text-white hover:bg-white/10"
            >
              ← 返回 ERP
            </Link>
          </div>
        </header>

        {saveError && (
          <div className="rounded-xl border border-[#e7b5ac] bg-[#fff0ec] px-4 py-3 text-xs font-semibold text-[#963c31]">
            {saveError}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          {/* Left: Customer + Line Items Table */}
          <section className="space-y-5">
            {/* Customer & Charges Card */}
            <div className="rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-[#143e34]">1. 客户与订单基础信息 / Order Header</h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#5a6c65]">
                    客户 / Customer
                  </label>
                  {customers.length > 0 ? (
                    <select
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 text-xs font-semibold"
                    >
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.id} · {c.company || c.name} ({c.email})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="number"
                      min={1}
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 text-xs font-semibold"
                      placeholder="Customer ID"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#5a6c65]">
                    税费 / Tax (USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={taxUsd}
                    onChange={(e) => setTaxUsd(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#5a6c65]">
                    运费 / Shipping Charge (USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={shippingUsd}
                    onChange={(e) => setShippingUsd(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 text-xs font-semibold"
                  />
                </div>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#143e34]">
                    2. 窗帘定制明细 / Custom Window Treatment Line Items
                  </h2>
                  <p className="text-[11px] text-[#64736c]">
                    Each line is priced server-side from dimensions &amp; pricing rules and auto-routed to its assigned factory PO.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => addStandaloneRodRow("ROD-STD-SINGLE")}
                    className="rounded-xl border border-[#143e34] bg-[#eef5f1] px-3.5 py-2 text-xs font-bold text-[#143e34] hover:bg-[#dcebe3]"
                  >
                    + 单独添加窗帘杆 / Standalone Rod
                  </button>
                  <button
                    type="button"
                    onClick={addRow}
                    className="rounded-xl bg-[#143e34] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1e5749]"
                  >
                    + 添加窗位 / Add Window
                  </button>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e4e8e5] text-[11px] font-bold uppercase text-[#5a6c65]">
                      <th className="py-2 pr-2">Room Label</th>
                      <th className="py-2 px-2">Product</th>
                      <th className="py-2 px-2">Fabric Code</th>
                      <th className="py-2 px-2">W (in)</th>
                      <th className="py-2 px-2">H (in)</th>
                      <th className="py-2 px-2">Control Type</th>
                      <th className="py-2 px-2">Assigned Factory</th>
                      <th className="py-2 pl-2 text-right">Line Price</th>
                      <th className="py-2 pl-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef1ef]">
                    {items.map((row, idx) => {
                      const pricedRow = calc?.items[idx];
                      const categoryRules = rules.filter((r) => r.category === row.category);
                      const fabricOptions = categoryRules.length > 0 ? categoryRules : rules;
                      return (
                        <tr key={row.uid} className="align-middle">
                          <td className="py-2.5 pr-2">
                            <input
                              type="text"
                              value={row.room_label}
                              onChange={(e) => updateRow(row.uid, { room_label: e.target.value })}
                              className="w-40 rounded-lg border border-[#cfd7d2] px-2.5 py-1.5 text-xs"
                              placeholder="Living Room"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <select
                              value={row.category}
                              onChange={(e) =>
                                updateRow(row.uid, { category: e.target.value as PricingCategory })
                              }
                              className="rounded-lg border border-[#cfd7d2] bg-white px-2 py-1.5 text-xs font-semibold"
                            >
                              {CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-2">
                            <select
                              value={row.fabric_code}
                              onChange={(e) => updateRow(row.uid, { fabric_code: e.target.value })}
                              className="rounded-lg border border-[#cfd7d2] bg-white px-2 py-1.5 font-mono text-xs"
                            >
                              {fabricOptions.map((r) => (
                                <option key={`${r.category}-${r.fabric_code}`} value={r.fabric_code}>
                                  {r.fabric_code} ({money(r.unit_price_usd)}/
                                  {r.fabric_code.startsWith("ROD-") ? "in" : "sf"})
                                </option>
                              ))}
                            </select>
                            {row.category === "Drapery" && (
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px]">
                                <label className="inline-flex items-center gap-1 font-semibold text-[#143e34]">
                                  <input
                                    type="checkbox"
                                    checked={row.include_rod !== false}
                                    onChange={(e) => updateRow(row.uid, { include_rod: e.target.checked })}
                                  />
                                  配窗帘杆
                                </label>
                                {row.include_rod !== false && (
                                  <select
                                    value={row.header_style || "standard"}
                                    onChange={(e) =>
                                      updateRow(row.uid, {
                                        header_style: e.target.value as "standard" | "crossover_snake",
                                      })
                                    }
                                    className="rounded border border-[#cfd7d2] bg-white px-1 py-0.5 text-[10px]"
                                  >
                                    <option value="standard">韩褶/标准滑轮</option>
                                    <option value="crossover_snake">蛇形帘(Ripplefold)</option>
                                  </select>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min={1}
                              max={600}
                              step="0.125"
                              value={row.width_in}
                              onChange={(e) => updateRow(row.uid, { width_in: e.target.value })}
                              className="w-16 rounded-lg border border-[#cfd7d2] px-2 py-1.5 text-xs"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            {isRodOrTrackCode(row.fabric_code, row.category) && row.fabric_code.startsWith("ROD-") ? (
                              <span className="inline-block rounded-lg bg-[#f3f5f4] px-2 py-1.5 font-mono text-[10px] text-[#687871]">
                                仅按宽计价
                              </span>
                            ) : (
                              <input
                                type="number"
                                min={1}
                                max={600}
                                step="0.125"
                                value={row.height_in}
                                onChange={(e) => updateRow(row.uid, { height_in: e.target.value })}
                                className="w-16 rounded-lg border border-[#cfd7d2] px-2 py-1.5 text-xs"
                              />
                            )}
                          </td>
                          <td className="py-2.5 px-2">
                            <select
                              value={row.control_type}
                              onChange={(e) => updateRow(row.uid, { control_type: e.target.value })}
                              className="w-40 rounded-lg border border-[#cfd7d2] bg-white px-2 py-1.5 text-xs"
                            >
                              {CONTROL_TYPES.map((ct) => (
                                <option key={ct} value={ct}>
                                  {ct}
                                </option>
                              ))}
                            </select>
                            <div className="mt-1 flex items-center gap-2 text-[10px] text-[#5a6c65]">
                              <label className="inline-flex items-center gap-1">
                                <span>电机($70):</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={20}
                                  value={row.motor_qty}
                                  onChange={(e) =>
                                    updateRow(row.uid, { motor_qty: Math.max(0, Number(e.target.value) || 0) })
                                  }
                                  className="w-10 rounded border border-[#cfd7d2] px-1 py-0.5 font-mono text-[10px]"
                                />
                              </label>
                              <label className="inline-flex items-center gap-1">
                                <span>遥控($10):</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={20}
                                  value={row.remote_qty}
                                  onChange={(e) =>
                                    updateRow(row.uid, { remote_qty: Math.max(0, Number(e.target.value) || 0) })
                                  }
                                  className="w-10 rounded border border-[#cfd7d2] px-1 py-0.5 font-mono text-[10px]"
                                />
                              </label>
                            </div>
                          </td>
                          <td className="py-2.5 px-2">
                            <select
                              value={row.assigned_factory_id}
                              onChange={(e) =>
                                updateRow(row.uid, { assigned_factory_id: Number(e.target.value) })
                              }
                              className="w-40 rounded-lg border border-[#cfd7d2] bg-white px-2 py-1.5 text-xs"
                            >
                              {factories.map((f) => (
                                <option key={f.id} value={f.id}>
                                  #{f.id} · {f.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 pl-2 text-right font-mono font-bold text-[#143e34]">
                            {pricedRow ? money(pricedRow.item_price_usd) : "—"}
                            {pricedRow && (
                              <div className="text-[10px] font-normal text-[#687871]">
                                {pricedRow.billable_sqft} sqft
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <button
                              type="button"
                              onClick={() => removeRow(row.uid)}
                              disabled={items.length <= 1}
                              className="rounded-lg px-2 py-1 text-xs font-bold text-[#963c31] hover:bg-[#fff0ec] disabled:opacity-30"
                              title="Remove row"
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Auto-Split Factory PO Preview */}
              <div className="mt-4 rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-3 text-xs">
                <div className="font-bold text-[#143e34]">
                  🏭 保存后将自动拆分 {factorySplitPreview.length} 张工厂采购单 (Auto-Split Factory POs):
                </div>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {factorySplitPreview.map((s) => (
                    <span
                      key={s.factoryId}
                      className="rounded-full border border-[#c9d8d1] bg-white px-3 py-1 font-semibold text-[#18352c]"
                    >
                      Factory #{s.factoryId} · {s.factoryName} ({s.count} items)
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Automatic Curtain Rod Accessories BOM + 24-Item Hardware Gallery */}
            <div className="rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#143e34]">
                    3. 窗帘杆自动生成配件清单 / Auto-Generated Rod &amp; Track Accessories BOM
                  </h2>
                  <p className="text-[11px] text-[#64736c]">
                    根据所有布艺窗帘配杆及单独下单窗帘杆宽度，自动生成主杆、堵头、单/双轨墙码支架、静音滑轮、拉杆与超长连接驳器。
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => addStandaloneRodRow("ROD-STD-SINGLE")}
                    className="rounded-lg border border-[#cfd7d2] bg-[#f8faf8] px-2.5 py-1.5 font-bold text-[#143e34] hover:border-[#143e34]"
                  >
                    + 单轨杆 ($7/in)
                  </button>
                  <button
                    type="button"
                    onClick={() => addStandaloneRodRow("ROD-STD-DOUBLE")}
                    className="rounded-lg border border-[#cfd7d2] bg-[#f8faf8] px-2.5 py-1.5 font-bold text-[#143e34] hover:border-[#143e34]"
                  >
                    + 双轨杆 ($14/in)
                  </button>
                  <button
                    type="button"
                    onClick={() => addStandaloneRodRow("ROD-MOTOR-TRACK")}
                    className="rounded-lg border border-[#cfd7d2] bg-[#f8faf8] px-2.5 py-1.5 font-bold text-[#143e34] hover:border-[#143e34]"
                  >
                    + 电动轨 ($20/in)
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAccessoryGallery((v) => !v)}
                    className="rounded-lg bg-[#143e34] px-3 py-1.5 font-bold text-white hover:bg-[#1e5749]"
                  >
                    {showAccessoryGallery ? "收起 24 款五金图库" : "查看 24 款实拍五金图库"}
                  </button>
                </div>
              </div>

              {rodAccessoriesBom.rows.length === 0 ? (
                <div className="mt-4 rounded-xl bg-[#f8faf8] p-4 text-center text-xs text-[#687871]">
                  当前订单暂无需要配杆的布艺窗帘或单独窗帘杆。点击上方「+ 单独添加窗帘杆」或添加 Drapery 窗位即可自动生成全套五金配件清单。
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#e4e8e5] text-[11px] uppercase text-[#5a6c65]">
                        <th className="py-2">图示</th>
                        <th className="py-2">配件名称 / Accessory</th>
                        <th className="py-2">规格 / Spec</th>
                        <th className="py-2 text-right">自动算量 / Qty</th>
                        <th className="py-2 pl-4">配料规则 / Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef1ef]">
                      {rodAccessoriesBom.rows.map((r) => (
                        <tr key={r.key} className="align-middle">
                          <td className="py-2 pr-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={r.img}
                              alt={r.nameEn}
                              className="h-10 w-10 rounded-lg border border-[#e4e8e5] bg-[#f8fafc] object-contain p-0.5"
                            />
                          </td>
                          <td className="py-2 font-bold text-[#143e34]">
                            {r.nameZh}
                            <div className="text-[10px] font-normal text-[#687871]">{r.nameEn}</div>
                          </td>
                          <td className="py-2 text-[#45564f]">{r.spec}</td>
                          <td className="py-2 text-right font-mono text-sm font-extrabold text-[#143e34]">
                            {r.qty} <span className="text-[11px] font-normal">{r.unit}</span>
                          </td>
                          <td className="py-2 pl-4 text-[11px] text-[#687871]">{r.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {showAccessoryGallery && (
                <div className="mt-5 space-y-4 border-t border-[#edf1ee] pt-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ROD_ACCESSORIES_SHOWCASE_IMG}
                    alt="Drapery Rod Accessories Showcase"
                    className="max-h-48 w-full rounded-xl border border-[#e4e8e5] object-cover"
                  />
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {ROD_ACCESSORIES_CATALOG.map((acc) => (
                      <div
                        key={acc.img}
                        className="rounded-xl border border-[#e4e8e5] bg-[#fafaf8] p-2.5 text-center"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={acc.img}
                          alt={acc.name}
                          className="h-20 w-full rounded-lg bg-white object-contain p-1"
                        />
                        <div
                          className="mt-2 truncate text-[11px] font-bold text-[#143e34]"
                          title={acc.name}
                        >
                          {acc.name}
                        </div>
                        <div className="truncate text-[10px] text-[#687871]">{acc.desc}</div>
                        <div className="mt-1 font-mono text-xs font-extrabold text-[#8c6b2a]">
                          {money(acc.price)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Right: Live Locked Calculation Sidebar */}
          <aside className="space-y-4">
            <div className="sticky top-6 space-y-4">
              <div className="rounded-2xl border border-[#cfd7d2] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#143e34]">
                    实时锁定计价 / Live Pricing Engine
                  </h2>
                  {calculating && (
                    <span className="text-[11px] font-semibold text-[#8c6b2a]">Calculating...</span>
                  )}
                </div>

                {calcError && (
                  <div className="mt-3 rounded-xl bg-[#fff0ec] px-3 py-2 text-xs font-semibold text-[#963c31]">
                    {calcError}
                  </div>
                )}

                <div className="mt-4 space-y-3 text-xs">
                  {/* Payment Method Selector */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#5a6c65]">
                      付款方式 / Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="mt-1 w-full rounded-xl border border-[#143e34] bg-[#f8faf8] px-3 py-2.5 text-xs font-bold text-[#143e34]"
                    >
                      {PAYMENT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Subtotal */}
                  <div className="flex items-center justify-between border-t border-[#edf1ee] pt-3">
                    <span className="text-[#5a6c65]">Subtotal (USD)</span>
                    <span className="font-mono font-bold">{money(calc?.subtotal_usd)}</span>
                  </div>

                  {/* Locked Discount Rate */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-[#5a6c65]">
                        Discount Rate (Locked)
                      </label>
                      <span
                        title="Calculated automatically by system rules"
                        className="cursor-help text-[11px] font-semibold text-[#8c6b2a]"
                      >
                        🔒 System Locked
                      </span>
                    </div>
                    <div
                      className="relative mt-1"
                      title="Calculated automatically by system rules"
                    >
                      <input
                        type="text"
                        disabled
                        readOnly
                        value={
                          calc
                            ? `${(calc.discount_rate * 100).toFixed(1)}% (-${money(calc.discount_amount_usd)})`
                            : "0.0%"
                        }
                        className="w-full cursor-not-allowed rounded-xl border border-[#d6ddd9] bg-[#f3f5f4] px-3 py-2 font-mono text-xs font-bold text-[#4a5c55]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#5a6c65]">After Discount</span>
                    <span className="font-mono font-semibold">
                      {money(calc?.subtotal_after_discount)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#5a6c65]">Tax</span>
                    <span className="font-mono">{money(calc?.tax_usd)}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#5a6c65]">Shipping</span>
                    <span className="font-mono">{money(calc?.shipping_usd)}</span>
                  </div>

                  {/* Conditional 3.5% Credit Card Surcharge */}
                  {paymentMethod === "credit_card" && (
                    <div className="flex items-center justify-between rounded-xl border border-[#efd7b6] bg-[#fff9eb] px-3 py-2 font-bold text-[#9b5516]">
                      <span>Credit Card Surcharge (3.5%)</span>
                      <span className="font-mono">+{money(calc?.cc_surcharge_amount)}</span>
                    </div>
                  )}

                  {/* Locked Grand Total */}
                  <div className="border-t border-[#edf1ee] pt-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-[#143e34]">
                        Grand Total (USD)
                      </label>
                      <span
                        title="Calculated automatically by system rules"
                        className="cursor-help text-[11px] font-semibold text-[#8c6b2a]"
                      >
                        🔒 Locked
                      </span>
                    </div>
                    <div
                      className="mt-1"
                      title="Calculated automatically by system rules"
                    >
                      <input
                        type="text"
                        disabled
                        readOnly
                        value={calc ? money(calc.grand_total_usd) : "$0.00"}
                        className="w-full cursor-not-allowed rounded-xl border-2 border-[#143e34] bg-[#eef5f1] px-3 py-2.5 text-right font-mono text-lg font-extrabold text-[#143e34]"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={saving || calculating || !calc}
                    onClick={() => void handleSaveOrder()}
                    className="mt-2 w-full rounded-xl bg-[#d6aa58] px-4 py-3 text-sm font-extrabold text-[#143e34] shadow-xs transition hover:bg-[#c89a45] disabled:opacity-50"
                  >
                    {saving
                      ? "Saving & Splitting POs..."
                      : "保存订单并自动拆分工厂单 / Save & Auto-Split"}
                  </button>
                </div>
              </div>

              {/* Admin-Only Cost & Net Profit Panel */}
              {isAdmin && calc && calc.total_cost_rmb !== undefined && (
                <div className="rounded-2xl border border-[#d6aa58] bg-[#143e34] p-5 text-white shadow-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#ecd091]">
                      🔐 Admin Only · Cost &amp; Net Profit
                    </h3>
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
                      FX 7.2
                    </span>
                  </div>
                  <div className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#cde0d8]">Factory Cost (RMB)</span>
                      <span className="font-mono font-bold">
                        ¥{Number(calc.total_cost_rmb).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#cde0d8]">Est. Cost (USD)</span>
                      <span className="font-mono font-bold">{money(estimatedCostUsd)}</span>
                    </div>
                    <div className="flex justify-between border-t border-white/15 pt-2 text-sm">
                      <span className="font-bold text-[#ecd091]">Est. Net Profit</span>
                      <span className="font-mono font-extrabold text-[#ecd091]">
                        {money(estimatedNetProfitUsd)} ({estimatedMarginPct}%)
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
