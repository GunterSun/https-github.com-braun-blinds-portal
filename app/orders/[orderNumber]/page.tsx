"use client";

import Link from "next/link";
import { FormEvent, use, useCallback, useEffect, useState } from "react";
import { OrderMultiLogisticsPanel } from "@/components/OrderMultiLogisticsPanel";
import { googleMapsUrl, ORDER_STAGES, paymentBadge, stageBadge } from "@/lib/erp-ui-helpers";
import { formatSixteenths } from "@/lib/measurement-sixteenths";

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

  const [newItem, setNewItem] = useState({
    productType: "Custom Drapery",
    style: "Ripplefold",
    fabricCode: "BZM22",
    width: "96",
    height: "96",
    quantity: "1",
    mountType: "Outside",
    controlType: "Manual",
    unitPrice: "850",
    notes: "",
  });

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
      const res = await fetch(`/api/v4/orders/${encodeURIComponent(order.orderNumber)}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceCalculator: "Braun",
          ...newItem,
          quantity: Number(newItem.quantity) || 1,
          unitPrice: Number(newItem.unitPrice) || 0,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "添加失败");
      setNewItem((prev) => ({ ...prev, notes: "" }));
      notify("窗位明细已添加并重算总价");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "添加失败");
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
                  {canEditItems && <th className="px-4 py-3 text-right">删</th>}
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
                      <div className="text-[11px] text-[#6b7a74]">{item.controlType || item.lining || "—"}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#143e34]">
                      {item.lineTotal === undefined ? "受保护" : `$${item.lineTotal.toFixed(2)}`}
                    </td>
                    <td className="px-4 py-3 text-[#55665f]">{item.notes || "—"}</td>
                    {canEditItems && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void deleteItem(item.id)}
                          className="rounded px-2 py-0.5 font-bold text-[#b4432a] hover:bg-[#fdeee9]"
                        >
                          ×
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {!items.length && <div className="p-8 text-center text-xs text-[#75817c]">暂无窗位产品明细</div>}
          </div>

          {canEditItems && (
            <form onSubmit={addItem} className="grid gap-2.5 border-t border-[#e8e5de] bg-[#f8faf8] p-4 text-xs sm:grid-cols-6">
              <select
                value={newItem.productType}
                onChange={(e) => setNewItem({ ...newItem, productType: e.target.value })}
                className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-2"
              >
                <option value="Custom Drapery">Custom Drapery</option>
                <option value="Z-Series Roman Shade">Z-Series Roman</option>
                <option value="Roller Shade">Roller Shade</option>
                <option value="Zebra Dual-Sheer Shade">Zebra Shade</option>
                <option value="Honeycomb Cellular Shade">Honeycomb Shade</option>
                <option value="Cornice Box">Cornice Box</option>
              </select>
              <input
                value={newItem.fabricCode}
                onChange={(e) => setNewItem({ ...newItem, fabricCode: e.target.value })}
                placeholder="面料 SKU"
                className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-2"
              />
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
              <input
                type="number"
                step="0.01"
                value={newItem.unitPrice}
                onChange={(e) => setNewItem({ ...newItem, unitPrice: e.target.value })}
                placeholder="单价 ($)"
                className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-2"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#143e34] px-3 py-2 font-bold text-white hover:bg-[#1e5749]"
              >
                + 新增窗位
              </button>
            </form>
          )}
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
