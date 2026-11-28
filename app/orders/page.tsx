"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ORDER_STAGES, paymentBadge, stageBadge } from "@/lib/erp-ui-helpers";

type OrderRow = {
  id: number;
  orderNumber: string;
  externalPrefix: string;
  customerCompany: string;
  customerName: string;
  projectName: string;
  projectAddress: string;
  status: string;
  paymentStatus: string;
  currency: string;
  grandTotal?: number;
  amountPaid?: number;
  balanceDue?: number;
  itemCount?: number;
  factoryCount?: number;
  completedFactories?: number;
  shipmentCount?: number;
  arrivedShipments?: number;
  totalBoxes?: number;
  orderType?: "retail" | "wholesale";
  signatureStatus?: string | null;
  signerName?: string | null;
  updatedAt: string;
};

type CustomerOption = { id: number; companyName: string; contactName: string; email: string; phone: string };

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [canCreate, setCanCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState("");
  const [form, setForm] = useState({ customerId: "", projectName: "", projectAddress: "", externalPrefix: "SO" });
  const pageSize = 25;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (submittedQuery) params.set("q", submittedQuery);
      if (status) params.set("status", status);
      const response = await fetch(`/api/v4/orders?${params}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load orders");
      setOrders(data.orders || []);
      setTotal(Number(data.total) || 0);
      setCanCreate(Boolean(data.capabilities?.create));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load orders");
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [page, status, submittedQuery]);

  useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  const search = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSubmittedQuery(query.trim());
  };

  const openCreate = async () => {
    setCreating(true);
    setCreateError("");
    try {
      const response = await fetch("/api/v4/customers?pageSize=100", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load customers");
      setCustomers(data.customers || []);
    } catch (reason) {
      setCreateError(reason instanceof Error ? reason.message : "Unable to load customers");
    }
  };

  const createOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setCreateError("");
    try {
      const response = await fetch("/api/v4/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, customerId: Number(form.customerId) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to create order");
      location.href = `/orders/${data.order.orderNumber}`;
    } catch (reason) {
      setCreateError(reason instanceof Error ? reason.message : "Unable to create order");
      setSaving(false);
    }
  };

  const totalRev = orders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
  const totalBal = orders.reduce((s, o) => s + Number(o.balanceDue || 0), 0);

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · UNIFIED ORDERS
            </div>
            <h1 className="mt-1 font-serif text-3xl">统一云端订单中心 · Orders</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              订单、客户、窗位明细、收款余额与工厂进度均实时同步自云端 D1 数据库。
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg border border-white/25 px-3.5 py-2 font-semibold text-white hover:bg-white/10"
            >
              刷新
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={() => void openCreate()}
                className="rounded-lg bg-[#d6aa58] px-4 py-2 font-bold text-[#143e34] hover:bg-[#e5bc6f]"
              >
                + 新建正式订单
              </button>
            )}
          </div>
        </header>

        {/* Summary Strip */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4">
            <div className="text-[11px] font-semibold text-[#6b7a74]">当前筛选订单数</div>
            <div className="mt-1 font-serif text-2xl text-[#143e34]">{total} 单</div>
          </div>
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4">
            <div className="text-[11px] font-semibold text-[#6b7a74]">本页订单总额</div>
            <div className="mt-1 font-serif text-2xl text-[#143e34]">${totalRev.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
          </div>
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4">
            <div className="text-[11px] font-semibold text-[#6b7a74]">本页待收尾款 (AR)</div>
            <div className="mt-1 font-serif text-2xl text-[#b45439]">${totalBal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
          </div>
        </div>

        {/* Search & Filter */}
        <form onSubmit={search} className="grid gap-2.5 rounded-2xl border border-[#dedbd3] bg-white p-4 sm:grid-cols-12">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索订单号、前缀、客户公司、电话、邮箱或项目地址..."
            className="rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-xs outline-none focus:border-[#143e34] sm:col-span-7"
          />
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5 text-xs sm:col-span-3"
          >
            <option value="">全部阶段 (All Stages)</option>
            {ORDER_STAGES.map((st) => (
              <option key={st.value} value={st.value}>
                {st.zh} ({st.en})
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-xl bg-[#143e34] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1e5749] sm:col-span-2"
          >
            搜索订单
          </button>
        </form>

        {/* Inline Create Order Form */}
        {creating && (
          <form onSubmit={createOrder} className="rounded-2xl border border-[#c9d8d1] bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl text-[#143e34]">新建正式订单 · Create Order</h2>
                <p className="text-xs text-[#687871]">订单号由云端自动生成，建单后自动跳转进入窗位明细与报价页。</p>
              </div>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-lg border border-[#d6ddd9] px-3 py-1 text-xs font-semibold text-[#55665f]"
              >
                关闭
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-bold text-[#2f453d]">
                选择客户 *
                <select
                  required
                  value={form.customerId}
                  onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5 font-normal"
                >
                  <option value="">请选择客户...</option>
                  {customers.map((customer) => (
                    <option value={customer.id} key={customer.id}>
                      {customer.companyName || customer.contactName || customer.email} · {customer.phone || customer.email}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold text-[#2f453d]">
                项目名称 / Sidemark
                <input
                  value={form.projectName}
                  onChange={(e) => setForm({ ...form, projectName: e.target.value })}
                  placeholder="例如 LILY CLAREMONT"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2.5 font-normal"
                />
              </label>
              <label className="text-xs font-bold text-[#2f453d]">
                施工地址 / Project Address
                <input
                  value={form.projectAddress}
                  onChange={(e) => setForm({ ...form, projectAddress: e.target.value })}
                  placeholder="Street, City, CA"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2.5 font-normal"
                />
              </label>
              <label className="text-xs font-bold text-[#2f453d]">
                单据前缀 (SO / WH / CM / CWF)
                <input
                  value={form.externalPrefix}
                  onChange={(e) => setForm({ ...form, externalPrefix: e.target.value.toUpperCase() })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2.5 font-normal"
                />
              </label>
            </div>
            {createError && <div className="mt-3 rounded-xl bg-[#fff0ec] p-3 text-xs font-semibold text-[#95392e]">{createError}</div>}
            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                disabled={saving || !form.customerId}
                className="rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-45"
              >
                {saving ? "正在创建…" : "创建并打开订单工作区 →"}
              </button>
            </div>
          </form>
        )}

        {error && <div className="rounded-2xl bg-[#fff0ec] p-4 text-xs font-semibold text-[#95392e]">{error}</div>}

        <section className="overflow-hidden rounded-2xl border border-[#dedbd3] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e8e5de] bg-[#f8faf8] text-[10px] uppercase text-[#6b7a74]">
                  <th className="px-4 py-3">订单号</th>
                  <th className="px-4 py-3">客户 / 项目地址</th>
                  <th className="px-4 py-3">进度 / 多厂多物流</th>
                  <th className="px-4 py-3">付款状态</th>
                  <th className="px-4 py-3 text-right">总额 / 尾款</th>
                  <th className="px-4 py-3 text-right">最后更新</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {orders.map((order) => {
                  const st = stageBadge(order.status);
                  const pay = paymentBadge(order.paymentStatus);
                  return (
                    <tr key={order.id} className="hover:bg-[#f6faf7]">
                      <td className="px-4 py-3 font-mono font-bold">
                        <Link href={`/orders/${order.orderNumber}`} className="text-[#143e34] hover:underline">
                          {order.externalPrefix ? `${order.externalPrefix}-` : ""}
                          {order.orderNumber}
                        </Link>
                        <div>
                          <span
                            className={`mt-0.5 inline-block rounded-full px-1.5 py-0.5 font-sans text-[9px] font-bold ${
                              order.orderType === "wholesale" || order.externalPrefix?.toUpperCase() === "WH"
                                ? "bg-[#fdf3db] text-[#8c6115]"
                                : "bg-[#e7f1fb] text-[#1c5286]"
                            }`}
                          >
                            {order.orderType === "wholesale" || order.externalPrefix?.toUpperCase() === "WH" ? "批发 WH" : "零售 SO"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#143e34]">{order.customerCompany || order.customerName || "—"}</div>
                        <div className="text-[11px] text-[#6b7a74]">
                          {order.projectName || "—"} {order.projectAddress ? `· ${order.projectAddress}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${st.badge}`}>{st.zh}</span>
                          {order.signatureStatus === "signed" ? (
                            <span className="rounded-full bg-[#dff3e7] px-2 py-0.5 text-[10px] font-bold text-[#17603f]">
                              ✍️ 已签字
                            </span>
                          ) : order.signatureStatus === "pending" || order.signatureStatus === "viewed" ? (
                            <span className="rounded-full bg-[#fef3d6] px-2 py-0.5 text-[10px] font-bold text-[#8c6115]">
                              ⏳ 待签字
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                          {(order.itemCount || 0) > 0 && (
                            <span className="rounded bg-[#f1f4f2] px-1.5 py-0.5 font-semibold text-[#354c43]">
                              🪟 {order.itemCount} 窗
                            </span>
                          )}
                          {(order.factoryCount || 0) > 0 && (
                            <span className="rounded bg-[#fdf4df] px-1.5 py-0.5 font-semibold text-[#8c6115]">
                              🏭 {order.completedFactories || 0}/{order.factoryCount} 厂
                            </span>
                          )}
                          {(order.shipmentCount || 0) > 0 && (
                            <span className="rounded bg-[#e7f1fb] px-1.5 py-0.5 font-semibold text-[#1c5286]">
                              🚚 {order.arrivedShipments || 0}/{order.shipmentCount} 票
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${pay.badge}`}>{pay.label}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {order.grandTotal === undefined ? (
                          <span className="text-[#7c8a84]">受权限保护</span>
                        ) : (
                          <>
                            <div className="font-bold text-[#143e34]">${order.grandTotal.toFixed(2)}</div>
                            {Number(order.balanceDue || 0) > 0 && (
                              <div className="text-[11px] font-semibold text-[#b45439]">欠 ${Number(order.balanceDue).toFixed(2)}</div>
                            )}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-[11px] text-[#6b7a74]">
                        {new Date(order.updatedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!loading && !orders.length && <div className="p-10 text-center text-xs text-[#74817b]">暂无匹配订单</div>}
            {loading && <div className="p-10 text-center text-xs text-[#74817b]">正在读取云端订单…</div>}
          </div>

          <div className="flex items-center justify-center gap-3 border-t border-[#edf1ee] p-3 text-xs">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => value - 1)}
              className="rounded-lg border border-[#d6ddd9] px-3 py-1.5 font-semibold text-[#143e34] disabled:opacity-40"
            >
              上一页
            </button>
            <span className="text-[#64736c]">第 {page} 页</span>
            <button
              type="button"
              disabled={page * pageSize >= total || loading}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-lg border border-[#d6ddd9] px-3 py-1.5 font-semibold text-[#143e34] disabled:opacity-40"
            >
              下一页
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
