"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface DispatchRow {
  id: number;
  orderNumber: string;
  factoryName: string;
  factoryOrderNumber: string;
  factorySku: string;
  productScope: string;
  factoryCostAmount: number;
  factoryCostCurrency: string;
  shippingMethod: string;
  shippingAmount: number;
  status: string;
  notes: string;
  createdAt: string;
}

interface ShipmentRow {
  id: number;
  orderNumber: string;
  carrier: string;
  trackingNumber: string;
  shippingMode: string;
  boxCount: number;
  freightCost: number;
  currency: string;
  status: string;
  notes: string;
  createdAt: string;
}

export default function PartnerPortalPage() {
  const [user, setUser] = useState<{ id: number; displayName: string; role: string } | null>(null);
  const [dispatches, setDispatches] = useState<DispatchRow[]>([]);
  const [shipments, setShipments] = useState<ShipmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [logisticsForm, setLogisticsForm] = useState({
    orderNumber: "",
    carrier: "",
    trackingNumber: "",
    freightCost: "",
    currency: "USD",
    shippingMode: "air",
    boxCount: "1",
    notes: "",
  });

  const [factoryForm, setFactoryForm] = useState({
    orderNumber: "",
    factoryName: "",
    factoryOrderNumber: "",
    factorySku: "",
    productScope: "",
    factoryCostAmount: "",
    factoryCostCurrency: "CNY",
    shippingMethod: "",
    shippingAmount: "",
    status: "in_production",
    notes: "",
  });

  const loadSubmissions = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v4/partner/submissions", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "加载失败");
      setUser(data.user || null);
      setDispatches(data.dispatches || []);
      setShipments(data.shipments || []);
      if (data.user?.displayName) {
        setLogisticsForm((p) => ({ ...p, carrier: p.carrier || data.user.displayName }));
        setFactoryForm((p) => ({ ...p, factoryName: p.factoryName || data.user.displayName }));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "请先登录合作方账号");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/v4/partner/submissions", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "加载失败");
        if (!active) return;
        setUser(data.user || null);
        setDispatches(data.dispatches || []);
        setShipments(data.shipments || []);
        if (data.user?.displayName) {
          setLogisticsForm((p) => ({ ...p, carrier: p.carrier || data.user.displayName }));
          setFactoryForm((p) => ({ ...p, factoryName: p.factoryName || data.user.displayName }));
        }
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "请先登录合作方账号");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4500);
  };

  const submitLogistics = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/v4/partner/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "logistics", ...logisticsForm }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "提交失败");
      showToast(`✅ 物流运单已上传（订单 ${logisticsForm.orderNumber}）`);
      setLogisticsForm((p) => ({ ...p, orderNumber: "", trackingNumber: "", freightCost: "", notes: "" }));
      await loadSubmissions();
    } catch (e) {
      showToast(`❌ ${e instanceof Error ? e.message : "提交失败"}`);
    } finally {
      setSubmitting(false);
    }
  };

  const submitFactory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/v4/partner/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "factory", ...factoryForm }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "提交失败");
      showToast(`✅ 工厂生产与货运信息已提交（订单 ${factoryForm.orderNumber}）`);
      setFactoryForm((p) => ({
        ...p,
        orderNumber: "",
        factoryOrderNumber: "",
        factorySku: "",
        productScope: "",
        factoryCostAmount: "",
        shippingMethod: "",
        shippingAmount: "",
        notes: "",
      }));
      await loadSubmissions();
    } catch (e) {
      showToast(`❌ ${e instanceof Error ? e.message : "提交失败"}`);
    } finally {
      setSubmitting(false);
    }
  };

  const showLogistics = !user || user.role === "logistics" || user.role === "owner";
  const showFactory = !user || user.role === "factory" || user.role === "owner";

  return (
    <main className="min-h-screen bg-[#f6f8f7] px-4 py-8 text-[#143e34] md:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d9e2dd] bg-white p-6 shadow-sm">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#2c7a5b]">
              Braun Blinds Partner Portal
            </div>
            <h1 className="mt-1 font-serif text-2xl font-bold text-[#143e34]">
              工厂与物流合作方独立填报工作台
            </h1>
            <p className="mt-1 text-sm text-[#5c6d66]">
              {user
                ? `当前登录：${user.displayName}（角色：${user.role}）· 提交后将自动同步至公司订单中心`
                : "请使用老板开通的工厂或物流独立账号登录"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {user?.role === "owner" && (
              <Link
                href="/erp"
                className="rounded-xl border border-[#cfd9d4] px-4 py-2 text-xs font-semibold text-[#143e34]"
              >
                返回 ERP 主台
              </Link>
            )}
            <Link
              href="/login"
              className="rounded-xl bg-[#143e34] px-4 py-2 text-xs font-semibold text-white"
            >
              切换账号
            </Link>
          </div>
        </div>

        {toast && (
          <div className="rounded-xl border border-[#b9d9c8] bg-[#eef8f2] px-4 py-3 text-sm font-medium text-[#143e34]">
            {toast}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[#e7c3ba] bg-[#fdf3f0] px-4 py-3 text-sm text-[#a13c24]">
            {error} — 请先前往{" "}
            <Link href="/login" className="font-bold underline">
              登录页
            </Link>{" "}
            使用您的独立账号登录。
          </div>
        )}

        {!loading && !error && (
          <div className="grid gap-6 lg:grid-cols-2">
            {showLogistics && (
              <section className="space-y-4 rounded-2xl border border-[#d9e2dd] bg-white p-5 shadow-sm">
                <div>
                  <h2 className="text-lg font-bold text-[#143e34]">🚚 物流公司单号与运费上传</h2>
                  <p className="text-xs text-[#64736c]">填写对应订单号、物流号码、运费金额及货运方式</p>
                </div>
                <form onSubmit={submitLogistics} className="grid gap-3 text-xs sm:grid-cols-2">
                  <input
                    required
                    value={logisticsForm.orderNumber}
                    onChange={(e) => setLogisticsForm({ ...logisticsForm, orderNumber: e.target.value })}
                    placeholder="订单号 * (如 00012)"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2"
                  />
                  <input
                    required
                    value={logisticsForm.trackingNumber}
                    onChange={(e) => setLogisticsForm({ ...logisticsForm, trackingNumber: e.target.value })}
                    placeholder="物流号码 / Tracking No. *"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2"
                  />
                  <input
                    value={logisticsForm.carrier}
                    onChange={(e) => setLogisticsForm({ ...logisticsForm, carrier: e.target.value })}
                    placeholder="物流公司名称"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2"
                  />
                  <div className="flex gap-2">
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="0"
                      value={logisticsForm.freightCost}
                      onChange={(e) => setLogisticsForm({ ...logisticsForm, freightCost: e.target.value })}
                      placeholder="运费金额 *"
                      className="min-w-0 flex-1 rounded-xl border border-[#d2dcd7] px-3 py-2"
                    />
                    <select
                      value={logisticsForm.currency}
                      onChange={(e) => setLogisticsForm({ ...logisticsForm, currency: e.target.value })}
                      className="rounded-xl border border-[#d2dcd7] bg-white px-2.5 py-2"
                    >
                      <option value="USD">USD</option>
                      <option value="CNY">CNY</option>
                    </select>
                  </div>
                  <select
                    value={logisticsForm.shippingMode}
                    onChange={(e) => setLogisticsForm({ ...logisticsForm, shippingMode: e.target.value })}
                    className="rounded-xl border border-[#d2dcd7] bg-white px-3 py-2"
                  >
                    <option value="air">空运 / Air Express</option>
                    <option value="ocean">海运 / Ocean Freight</option>
                    <option value="ground">美国本地卡派 / Ground</option>
                    <option value="ups_fedex">UPS / FedEx</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={logisticsForm.boxCount}
                    onChange={(e) => setLogisticsForm({ ...logisticsForm, boxCount: e.target.value })}
                    placeholder="件数 / 箱数"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2"
                  />
                  <input
                    value={logisticsForm.notes}
                    onChange={(e) => setLogisticsForm({ ...logisticsForm, notes: e.target.value })}
                    placeholder="备注（如清关状态、预计到达）"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2 sm:col-span-2"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#143e34] py-2.5 font-semibold text-white hover:bg-[#1e5246] disabled:opacity-50 sm:col-span-2"
                  >
                    提交物流单号与金额
                  </button>
                </form>

                <div className="border-t border-[#edf2ef] pt-3">
                  <div className="mb-2 text-xs font-bold text-[#143e34]">我上传的物流记录 ({shipments.length})</div>
                  <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
                    {shipments.map((s) => (
                      <div key={s.id} className="rounded-xl bg-[#f7faf8] p-3">
                        <div className="flex items-center justify-between font-semibold">
                          <span>
                            订单 {s.orderNumber} · {s.carrier}
                          </span>
                          <span className="text-[#2c7a5b]">
                            {Number(s.freightCost || 0).toFixed(2)} {s.currency}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-[#566760]">
                          物流号：{s.trackingNumber} · {s.shippingMode} · {s.boxCount} 箱
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {showFactory && (
              <section className="space-y-4 rounded-2xl border border-[#d9e2dd] bg-white p-5 shadow-sm">
                <div>
                  <h2 className="text-lg font-bold text-[#143e34]">🏭 工厂单号、产品、货号与货运填报</h2>
                  <p className="text-xs text-[#64736c]">填写对应订单号、货号、产品信息、工厂金额及货运方式与金额</p>
                </div>
                <form onSubmit={submitFactory} className="grid gap-3 text-xs sm:grid-cols-2">
                  <input
                    required
                    value={factoryForm.orderNumber}
                    onChange={(e) => setFactoryForm({ ...factoryForm, orderNumber: e.target.value })}
                    placeholder="公司订单号 * (如 00012)"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2"
                  />
                  <input
                    required
                    value={factoryForm.factoryOrderNumber}
                    onChange={(e) => setFactoryForm({ ...factoryForm, factoryOrderNumber: e.target.value })}
                    placeholder="工厂单号 *"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2"
                  />
                  <input
                    required
                    value={factoryForm.factorySku}
                    onChange={(e) => setFactoryForm({ ...factoryForm, factorySku: e.target.value })}
                    placeholder="货号 / SKU *"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2"
                  />
                  <input
                    value={factoryForm.factoryName}
                    onChange={(e) => setFactoryForm({ ...factoryForm, factoryName: e.target.value })}
                    placeholder="工厂名称"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2"
                  />
                  <input
                    required
                    value={factoryForm.productScope}
                    onChange={(e) => setFactoryForm({ ...factoryForm, productScope: e.target.value })}
                    placeholder="产品信息 * (品类/尺寸/数量)"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2 sm:col-span-2"
                  />
                  <div className="flex gap-2">
                    <input
                      required
                      type="number"
                      step="0.01"
                      min="0"
                      value={factoryForm.factoryCostAmount}
                      onChange={(e) => setFactoryForm({ ...factoryForm, factoryCostAmount: e.target.value })}
                      placeholder="工厂金额 *"
                      className="min-w-0 flex-1 rounded-xl border border-[#d2dcd7] px-3 py-2"
                    />
                    <select
                      value={factoryForm.factoryCostCurrency}
                      onChange={(e) => setFactoryForm({ ...factoryForm, factoryCostCurrency: e.target.value })}
                      className="rounded-xl border border-[#d2dcd7] bg-white px-2.5 py-2"
                    >
                      <option value="CNY">CNY</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>
                  <input
                    value={factoryForm.shippingMethod}
                    onChange={(e) => setFactoryForm({ ...factoryForm, shippingMethod: e.target.value })}
                    placeholder="货运方式 (如 广州空运/美森海派)"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={factoryForm.shippingAmount}
                    onChange={(e) => setFactoryForm({ ...factoryForm, shippingAmount: e.target.value })}
                    placeholder="货运金额"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2"
                  />
                  <select
                    value={factoryForm.status}
                    onChange={(e) => setFactoryForm({ ...factoryForm, status: e.target.value })}
                    className="rounded-xl border border-[#d2dcd7] bg-white px-3 py-2"
                  >
                    <option value="in_production">生产中 / In Production</option>
                    <option value="completed">已完工 / Completed</option>
                    <option value="shipped">已出货 / Shipped</option>
                  </select>
                  <input
                    value={factoryForm.notes}
                    onChange={(e) => setFactoryForm({ ...factoryForm, notes: e.target.value })}
                    placeholder="备注"
                    className="rounded-xl border border-[#d2dcd7] px-3 py-2 sm:col-span-2"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#143e34] py-2.5 font-semibold text-white hover:bg-[#1e5246] disabled:opacity-50 sm:col-span-2"
                  >
                    提交工厂单号与金额
                  </button>
                </form>

                <div className="border-t border-[#edf2ef] pt-3">
                  <div className="mb-2 text-xs font-bold text-[#143e34]">我提交的工厂记录 ({dispatches.length})</div>
                  <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
                    {dispatches.map((d) => (
                      <div key={d.id} className="rounded-xl bg-[#f7faf8] p-3">
                        <div className="flex items-center justify-between font-semibold">
                          <span>
                            订单 {d.orderNumber} · 工厂单 {d.factoryOrderNumber} · 货号 {d.factorySku || "—"}
                          </span>
                          <span className="text-[#2c7a5b]">
                            {Number(d.factoryCostAmount || 0).toFixed(2)} {d.factoryCostCurrency}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-[#566760]">{d.productScope}</div>
                        <div className="mt-0.5 text-[11px] text-[#7c8a84]">
                          货运：{d.shippingMethod || "—"} · 运费 {Number(d.shippingAmount || 0).toFixed(2)} · {d.status}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
