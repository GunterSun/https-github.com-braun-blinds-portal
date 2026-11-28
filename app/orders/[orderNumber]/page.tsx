"use client";

import Link from "next/link";
import { FormEvent, use, useCallback, useEffect, useState } from "react";
import { OrderMultiLogisticsPanel } from "@/components/OrderMultiLogisticsPanel";
import { OrderSignaturePanel } from "@/components/OrderSignaturePanel";
import { googleMapsUrl, ORDER_STAGES, paymentBadge, stageBadge } from "@/lib/erp-ui-helpers";
import { formatSixteenths } from "@/lib/measurement-sixteenths";
import {
  FABRIC_PRICE_GRADES,
  LEAD_TIME_PRESETS,
  REMOTE_CHANNEL_OPTIONS,
  REMOTE_OPTIONS,
  SMART_HUB_OPTIONS,
  WHOLESALE_HARDWARE_PRICING,
} from "@/lib/us-storefront-catalog";

type Order = {
  orderNumber: string;
  externalPrefix: string;
  projectName: string;
  projectAddress: string;
  status: string;
  paymentStatus?: string;
  currency: string;
  subtotal?: number;
  discountAmount?: number;
  taxAmount?: number;
  installationFee?: number;
  shippingCharge?: number;
  grandTotal?: number;
  amountPaid?: number;
  balanceDue?: number;
  updatedAt: string;
};

type Customer = { id?: number; companyName: string; contactName: string; email: string; phone: string };

type Item = {
  id: number;
  productType: string;
  style: string;
  fabricCode: string;
  width: number | null;
  height: number | null;
  widthSixteenths: number | null;
  heightSixteenths: number | null;
  quantity: number;
  mountType: string;
  controlType: string;
  lining: string;
  unitPrice?: number;
  lineTotal?: number;
  costEstimateUsd?: number | null;
  notes: string;
};

export default function OrderWorkspacePage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = use(params);
  const [order, setOrder] = useState<Order | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [newItem, setNewItem] = useState({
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

  const resetNewItem = () => {
    setEditingItemId(null);
    setNewItem({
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

  const calcHardwarePrice = () => {
    const w = Math.max(0, Number(newItem.width) || 0);
    let total = 0;
    if (newItem.productType === "Drapery Rod") total += w * WHOLESALE_HARDWARE_PRICING.manualRodPerInch;
    else if (newItem.productType === "Motorized Track") total += w * WHOLESALE_HARDWARE_PRICING.motorizedTrackPerInch;
    if (newItem.controlType.toLowerCase().includes("motor") || newItem.productType === "Motorized Track") {
      total += WHOLESALE_HARDWARE_PRICING.motorPerUnit;
    }
    const rOpt = REMOTE_OPTIONS.find((r) => r.id === newItem.remoteId);
    if (rOpt) total += rOpt.addPerOrderLine;
    const hOpt = SMART_HUB_OPTIONS.find((h) => h.id === newItem.hubId);
    if (hOpt) total += hOpt.addOneTime;
    const rounded = Math.round(total * 100) / 100;
    setNewItem((prev) => ({ ...prev, unitPrice: String(rounded) }));
    notify(`已按批发五金标准核算 $${rounded.toFixed(2)}（可继续手改）`);
  };

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/v4/orders/${encodeURIComponent(orderNumber)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load order");
      setOrder(data.order);
      setCustomer(data.customer);
      setItems(data.items || []);
      if (data.order?.balanceDue > 0) setPayAmount(Number(data.order.balanceDue).toFixed(2));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load order");
    } finally {
      setLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  const updateStage = async (nextStatus: string) => {
    if (!order) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(order.orderNumber)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "更新失败");
      notify("订单状态已实时同步至云端 D1");
      await load();
    } catch (e) {
      notify(e instanceof Error ? e.message : "更新失败");
    } finally {
      setSaving(false);
    }
  };

  const recordPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!order || !payAmount) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(order.orderNumber)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addPayment: Number(payAmount) }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "入账失败");
      notify(`已登记收款 $${Number(payAmount).toFixed(2)}`);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "入账失败");
    } finally {
      setSaving(false);
    }
  };

  const addItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setSaving(true);
    try {
      const rOpt = REMOTE_OPTIONS.find((r) => r.id === newItem.remoteId);
      const hOpt = SMART_HUB_OPTIONS.find((h) => h.id === newItem.hubId);
      const specBits: string[] = [];
      if (newItem.fabricGrade) specBits.push(`Grade ${newItem.fabricGrade}`);
      if (rOpt && rOpt.id !== "none") specBits.push(`Remote: ${rOpt.labelZh}`);
      if (newItem.remoteChannel && newItem.remoteChannel !== "unassigned") specBits.push(`Ch: ${newItem.remoteChannel}`);
      if (hOpt && hOpt.id !== "none") specBits.push(`Hub: ${hOpt.labelZh}`);
      if (newItem.leadTime.trim()) specBits.push(`Lead Time: ${newItem.leadTime.trim()}`);
      const composedNotes = [newItem.notes.trim(), specBits.join(" | ")].filter(Boolean).join(" · ");
      const url = editingItemId
        ? `/api/v4/orders/${encodeURIComponent(order.orderNumber)}/items/${editingItemId}`
        : `/api/v4/orders/${encodeURIComponent(order.orderNumber)}/items`;
      const res = await fetch(url, {
        method: editingItemId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceCalculator: "Braun",
          productType: newItem.productType,
          style: newItem.style,
          fabricCode: newItem.fabricCode
            ? `${newItem.fabricCode}${newItem.fabricGrade ? ` [Grade ${newItem.fabricGrade}]` : ""}`
            : newItem.fabricGrade
              ? `Grade ${newItem.fabricGrade}`
              : "",
          width: newItem.width,
          height: newItem.height,
          quantity: Number(newItem.quantity) || 1,
          mountType: newItem.mountType,
          controlType: newItem.controlType,
          lining: newItem.lining,
          unitPrice: Number(newItem.unitPrice) || 0,
          notes: composedNotes,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "保存失败");
      notify(editingItemId ? "窗位明细已修改并重算总价" : "窗位明细已添加并重算总价");
      resetNewItem();
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const deleteItem = async (itemId: number) => {
    if (!order) return;
    try {
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(order.orderNumber)}/items/${itemId}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "删除失败");
      }
      notify("明细已删除并重算总价");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "删除失败");
    }
  };

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#f4f2ed] text-sm text-[#64736c]">正在读取云端订单…</main>;
  if (error || !order) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f4f2ed] p-6 text-center">
        <div className="space-y-3 rounded-2xl border border-[#dedbd3] bg-white p-8">
          <p className="text-sm font-semibold text-[#95392e]">{error || "未找到该订单"}</p>
          <Link href="/orders" className="inline-block rounded-xl bg-[#143e34] px-4 py-2 text-xs font-bold text-white">
            ← 返回订单中心
          </Link>
        </div>
      </main>
    );
  }

  const st = stageBadge(order.status);
  const pay = paymentBadge(order.paymentStatus);
  const canEditItems = order.status === "draft" || order.status === "quoted";

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · ORDER WORKSPACE
            </div>
            <h1 className="mt-1 font-serif text-3xl">
              #{order.externalPrefix ? `${order.externalPrefix}-` : ""}
              {order.orderNumber} · {order.projectName || "未命名项目"}
            </h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {customer?.companyName || customer?.contactName || "—"} {order.projectAddress ? `· 📍 ${order.projectAddress}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              disabled={saving}
              value={order.status}
              onChange={(e) => void updateStage(e.target.value)}
              className="rounded-lg bg-[#d6aa58] px-3 py-2 font-bold text-[#143e34]"
            >
              {ORDER_STAGES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.zh} ({opt.en})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg border border-white/25 px-3 py-2 font-semibold text-white hover:bg-white/10"
            >
              🖨 打印本页
            </button>
            <Link href="/orders" className="rounded-lg bg-white/10 px-3 py-2 font-semibold text-white hover:bg-white/20">
              ← 订单列表
            </Link>
          </div>
        </header>

        {/* Financial Overview Cards */}
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4">
            <div className="text-[11px] text-[#687871]">当前进度</div>
            <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-bold ${st.badge}`}>{st.label}</span>
          </div>
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4">
            <div className="text-[11px] text-[#687871]">付款状态</div>
            <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-bold ${pay.badge}`}>{pay.label}</span>
          </div>
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4">
            <div className="text-[11px] text-[#687871]">订单总额 / 已付</div>
            <div className="mt-1 font-serif text-2xl text-[#143e34]">
              {order.grandTotal === undefined ? "受权限保护" : `$${order.grandTotal.toFixed(2)}`}
            </div>
            {order.amountPaid !== undefined && <div className="text-[11px] text-[#1c6b4e]">已收 ${order.amountPaid.toFixed(2)}</div>}
          </div>
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4">
            <div className="text-[11px] text-[#687871]">待收尾款 (Balance Due)</div>
            <div className="mt-1 font-serif text-2xl text-[#b45439]">
              {order.balanceDue === undefined ? "受权限保护" : `$${order.balanceDue.toFixed(2)}`}
            </div>
          </div>
        </section>

        {/* Customer Info + Quick Record Payment */}
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#dedbd3] bg-white p-5">
            <h2 className="font-serif text-lg text-[#143e34]">客户与施工地址 · Client & Site</h2>
            <dl className="mt-3 divide-y divide-[#edf1ee] text-xs">
              <div className="flex justify-between py-2">
                <dt className="text-[#687871]">客户公司</dt>
                <dd className="font-bold">{customer?.companyName || "—"}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#687871]">联系人</dt>
                <dd className="font-semibold">{customer?.contactName || "—"}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#687871]">联系电话</dt>
                <dd>
                  {customer?.phone ? (
                    <a href={`tel:${customer.phone}`} className="font-bold text-[#143e34] underline">
                      {customer.phone}
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-[#687871]">电子邮箱</dt>
                <dd>{customer?.email || "—"}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="shrink-0 text-[#687871]">施工地址</dt>
                <dd className="text-right">
                  {order.projectAddress ? (
                    <a href={googleMapsUrl(order.projectAddress)} target="_blank" rel="noreferrer" className="font-semibold text-[#1f5b49] underline">
                      📍 {order.projectAddress} ↗
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-[#dedbd3] bg-white p-5">
            <h2 className="font-serif text-lg text-[#143e34]">快捷收款入账 · Record Payment</h2>
            <p className="mt-1 text-xs text-[#687871]">录入 Zelle / Chase Wire / 支票定金或尾款，系统自动重算剩余余额。</p>
            <form onSubmit={recordPayment} className="mt-4 flex flex-wrap gap-2">
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="输入收款金额 (USD)"
                className="flex-1 rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-xs"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1e5749]"
              >
                确认入账
              </button>
            </form>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#edf1ee] pt-3 text-xs text-[#64736c]">
              <div>商品小计：${Number(order.subtotal || 0).toFixed(2)}</div>
              <div>折扣减免：-${Number(order.discountAmount || 0).toFixed(2)}</div>
              <div>税费：${Number(order.taxAmount || 0).toFixed(2)}</div>
              <div>安装+运费：${(Number(order.installationFee || 0) + Number(order.shippingCharge || 0)).toFixed(2)}</div>
            </div>
          </section>
        </div>

        {/* Window Line Items Table */}
        <section className="overflow-hidden rounded-2xl border border-[#dedbd3] bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e8e5de] bg-[#f8faf8] px-5 py-3.5">
            <h2 className="font-serif text-lg text-[#143e34]">窗位产品明细 ({items.length} 项)</h2>
            <span className="text-[11px] text-[#687871]">
              {canEditItems ? "草稿/报价阶段可直接增删窗位" : "订单已确认锁定，如需改动请先切回报价阶段"}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e8e5de] bg-[#fbfcfb] text-[10px] uppercase text-[#6b7a74]">
                  <th className="px-4 py-3">品类</th>
                  <th className="px-4 py-3">款式 / 面料号</th>
                  <th className="px-4 py-3">尺寸 (1/16&quot;)</th>
                  <th className="px-4 py-3 text-center">数量</th>
                  <th className="px-4 py-3">安装 / 控制</th>
                  <th className="px-4 py-3 text-right">小计</th>
                  <th className="px-4 py-3">房间与备注</th>
                  {canEditItems && <th className="px-4 py-3 text-right">操作</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-bold text-[#143e34]">{item.productType}</td>
                    <td className="px-4 py-3">
                      <div>{item.style || "—"}</div>
                      <div className="font-mono text-[11px] text-[#9b7630]">{item.fabricCode || "—"}</div>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {item.widthSixteenths === null || item.heightSixteenths === null
                        ? item.width === null || item.height === null
                          ? "—"
                          : `${item.width}" × ${item.height}"`
                        : `${formatSixteenths(item.widthSixteenths)} × ${formatSixteenths(item.heightSixteenths)}`}
                    </td>
                    <td className="px-4 py-3 text-center font-bold">{item.quantity}</td>
                    <td className="px-4 py-3">
                      <div>{item.mountType || "—"}</div>
                      <div className="text-[11px] text-[#6b7a74]">
                        {item.controlType || "Manual"}
                        {item.lining && item.lining !== "Unlined" ? ` · ${item.lining}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#143e34]">
                      {item.lineTotal === undefined ? "受保护" : `$${item.lineTotal.toFixed(2)}`}
                    </td>
                    <td className="px-4 py-3 text-[#55665f]">{item.notes || "—"}</td>
                    {canEditItems && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="编辑此窗位"
                            onClick={() => {
                              setEditingItemId(item.id);
                              setNewItem({
                                productType: item.productType || "Custom Drapery",
                                style: item.style || "Standard",
                                fabricCode: item.fabricCode || "",
                                fabricGrade: "",
                                width: item.width ? String(item.width) : "",
                                height: item.height ? String(item.height) : "",
                                quantity: String(item.quantity || 1),
                                mountType: item.mountType || "Outside",
                                controlType: item.controlType || "Manual",
                                lining: item.lining || "Unlined",
                                remoteId: "none",
                                remoteChannel: "unassigned",
                                hubId: "none",
                                leadTime: LEAD_TIME_PRESETS[2],
                                unitPrice: item.unitPrice !== undefined ? String(item.unitPrice) : "",
                                notes: item.notes || "",
                              });
                            }}
                            className="rounded px-2 py-0.5 font-bold text-[#143e34] hover:bg-[#e8f2ee]"
                          >
                            ✎
                          </button>
                          <button
                            type="button"
                            title="删除此窗位"
                            onClick={() => void deleteItem(item.id)}
                            className="rounded px-2 py-0.5 font-bold text-[#b4432a] hover:bg-[#fdeee9]"
                          >
                            ×
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {!items.length && <div className="p-8 text-center text-xs text-[#75817c]">暂无窗位产品明细</div>}
          </div>

          {canEditItems && (
            <form onSubmit={addItem} className="space-y-2.5 border-t border-[#e8e5de] bg-[#f8faf8] p-4 text-xs">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#9b7630]">
                <span>{editingItemId ? `✎ 正在编辑窗位 #${editingItemId}` : "+ 新增窗位 / 窗帘杆 / 电动轨道"}</span>
                {editingItemId && (
                  <button type="button" onClick={resetNewItem} className="text-[#64736c] underline">
                    取消编辑
                  </button>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
                <select
                  value={newItem.productType}
                  onChange={(e) => setNewItem({ ...newItem, productType: e.target.value })}
                  className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-2"
                >
                  <option value="Custom Drapery">Custom Drapery / 布艺帘</option>
                  <option value="Z-Series Roman Shade">Roman Shade / 罗马帘</option>
                  <option value="Roller Shade">Roller Shade / 卷帘</option>
                  <option value="Zebra Dual-Sheer Shade">Zebra Shade / 斑马帘</option>
                  <option value="Honeycomb Cellular Shade">Honeycomb / 蜂巢帘</option>
                  <option value="Cornice Box">Cornice Box / 窗帘盒</option>
                  <option value="Drapery Rod">Drapery Rod / 手动杆 ($0.70/in)</option>
                  <option value="Motorized Track">Motorized Track / 电动轨道 ($1.00/in)</option>
                </select>
                <div className="flex gap-1">
                  <input
                    value={newItem.fabricCode}
                    onChange={(e) => setNewItem({ ...newItem, fabricCode: e.target.value })}
                    placeholder="面料型号 (手填)"
                    className="min-w-0 flex-1 rounded-lg border border-[#cfd7d2] bg-white px-2 py-2"
                  />
                  <select
                    value={newItem.fabricGrade}
                    onChange={(e) => setNewItem({ ...newItem, fabricGrade: e.target.value })}
                    className="w-16 rounded-lg border border-[#cfd7d2] bg-white px-1 py-2"
                  >
                    <option value="">级</option>
                    {FABRIC_PRICE_GRADES.map((g) => (
                      <option key={g.grade} value={g.grade}>
                        {g.grade}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  value={newItem.width}
                  onChange={(e) => setNewItem({ ...newItem, width: e.target.value })}
                  placeholder="宽 W (in)"
                  className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-2"
                />
                <input
                  value={newItem.height}
                  onChange={(e) => setNewItem({ ...newItem, height: e.target.value })}
                  placeholder="高 H (in)"
                  className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-2"
                />
                <select
                  value={newItem.lining}
                  onChange={(e) => setNewItem({ ...newItem, lining: e.target.value })}
                  className="rounded-lg border border-[#cfd7d2] bg-white px-2 py-2"
                >
                  <option value="Unlined">无衬 / Unlined</option>
                  <option value="Privacy Lining">透光防晒衬 (+12%)</option>
                  <option value="Blackout Lining">全遮光衬 (+20%)</option>
                  <option value="Thermal Interlining">隔热三层衬 (+28%)</option>
                </select>
                <select
                  value={newItem.controlType}
                  onChange={(e) => setNewItem({ ...newItem, controlType: e.target.value })}
                  className="rounded-lg border border-[#cfd7d2] bg-white px-2 py-2"
                >
                  <option value="Manual">手动 / Manual</option>
                  <option value="Cordless">无绳 / Cordless</option>
                  <option value="Motorized (AOK/NOVO +$70)">电动电机 (+$70/台)</option>
                </select>
                <select
                  value={newItem.remoteId}
                  onChange={(e) => setNewItem({ ...newItem, remoteId: e.target.value })}
                  className="rounded-lg border border-[#cfd7d2] bg-white px-2 py-2"
                >
                  {REMOTE_OPTIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.labelZh}
                    </option>
                  ))}
                </select>
                <select
                  value={newItem.remoteChannel}
                  onChange={(e) => setNewItem({ ...newItem, remoteChannel: e.target.value })}
                  className="rounded-lg border border-[#cfd7d2] bg-white px-2 py-2"
                >
                  {REMOTE_CHANNEL_OPTIONS.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.labelZh}
                    </option>
                  ))}
                </select>
                <select
                  value={newItem.hubId}
                  onChange={(e) => setNewItem({ ...newItem, hubId: e.target.value })}
                  className="rounded-lg border border-[#cfd7d2] bg-white px-2 py-2"
                >
                  {SMART_HUB_OPTIONS.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.labelZh}
                    </option>
                  ))}
                </select>
                <input
                  list="order-page-lead-times"
                  value={newItem.leadTime}
                  onChange={(e) => setNewItem({ ...newItem, leadTime: e.target.value })}
                  placeholder="工期 (可手填)"
                  className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-2"
                />
                <datalist id="order-page-lead-times">
                  {LEAD_TIME_PRESETS.map((lt) => (
                    <option key={lt} value={lt} />
                  ))}
                </datalist>
                <div className="flex gap-1">
                  <input
                    type="number"
                    min={1}
                    value={newItem.quantity}
                    onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value })}
                    placeholder="Qty"
                    className="w-16 rounded-lg border border-[#cfd7d2] bg-white px-2 py-2"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={newItem.unitPrice}
                    onChange={(e) => setNewItem({ ...newItem, unitPrice: e.target.value })}
                    placeholder="单价 $"
                    className="min-w-0 flex-1 rounded-lg border border-[#cfd7d2] bg-white px-2 py-2"
                  />
                  <button
                    type="button"
                    onClick={calcHardwarePrice}
                    title="按杆/轨道/电机/遥控/Hub 批发标准试算"
                    className="shrink-0 rounded-lg border border-[#c99d46] bg-[#fdf8ec] px-2 font-bold text-[#8c6419]"
                  >
                    ⚡
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#143e34] px-3 py-2 font-bold text-white hover:bg-[#1e5749]"
                >
                  {editingItemId ? "保存修改" : "+ 新增窗位"}
                </button>
                <input
                  value={newItem.notes}
                  onChange={(e) => setNewItem({ ...newItem, notes: e.target.value })}
                  placeholder="房间名 / 款式 / 特殊要求备注"
                  className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-2 sm:col-span-2 lg:col-span-6"
                />
              </div>
            </form>
          )}
        </section>

        {/* Retail & Wholesale Invoice Customer E-Signature */}
        <section className="space-y-3 rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs print:hidden">
          <div>
            <h2 className="font-serif text-xl text-[#143e34]">客户电子签字确认 · Retail / Wholesale Invoice E-Signature</h2>
            <p className="mt-0.5 text-xs text-[#687871]">
              支持一键生成远程签字链接发给客户微信/短信签署，或门店/上门现场在平板与手机上直接手写签名存证（签字后自动确认订单）。
            </p>
          </div>
          <OrderSignaturePanel
            orderNumber={order.orderNumber}
            isZh={true}
            onNotify={notify}
            onSigned={() => void load()}
          />
        </section>

        {/* Multi-Factory Dispatches & Multi-Shipment Logistics */}
        <section className="space-y-3 rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs">
          <div>
            <h2 className="font-serif text-xl text-[#143e34]">多工厂拆单与多票物流追踪 · Multi-Factory &amp; Multi-Shipment</h2>
            <p className="mt-0.5 text-xs text-[#687871]">
              同一笔订单可同时分派给多家工厂（如布艺厂、卷帘厂、电机轨道厂、窗帘盒厂），并分别录入多票 DHL / UPS / FedEx / 海运单号与运费关税。
            </p>
          </div>
          <OrderMultiLogisticsPanel
            orderNumber={order.orderNumber}
            sidemark={order.projectName}
            mode="both"
            isZh={true}
            isOwner={order.grandTotal !== undefined}
            onNotify={notify}
          />
        </section>

        <footer className="text-center text-[11px] text-[#718078]">
          最后更新：{new Date(order.updatedAt).toLocaleString()} · Braun International, LLC Unified D1 Database
        </footer>
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-[#143e34] px-5 py-3 text-xs font-semibold text-white shadow-2xl">
          ✓ {toast}
        </div>
      )}
    </main>
  );
}
