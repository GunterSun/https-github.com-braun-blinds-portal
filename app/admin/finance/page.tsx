"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface FinanceTotals {
  fx_rate_usd_cny: number;
  total_revenue_usd: number;
  total_factory_payable_rmb: number;
  total_factory_balance_rmb: number;
  total_freight_usd: number;
  total_freight_balance_usd: number;
  total_net_profit_usd: number;
}

interface FactoryPayableRow {
  factory_id: number;
  factory_name: string;
  po_count: number;
  total_payable_rmb: number;
  paid_rmb: number;
  balance_due_rmb: number;
}

interface LogisticsPayableRow {
  logistics_id: number;
  provider_name: string;
  shipment_count: number;
  total_freight_usd: number;
  paid_usd: number;
  balance_due_usd: number;
}

interface OrderMarginRow {
  order_id: number;
  order_no: string;
  overall_status: string;
  revenue_usd: number;
  factory_cost_rmb: number;
  factory_cost_usd: number;
  freight_cost_usd: number;
  net_profit_usd: number;
  margin_pct: number;
  created_at: string;
}

const usd = (n: number) =>
  `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const rmb = (n: number) =>
  `¥${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function AdminFinanceDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [totals, setTotals] = useState<FinanceTotals | null>(null);
  const [factoryPayables, setFactoryPayables] = useState<FactoryPayableRow[]>([]);
  const [logisticsPayables, setLogisticsPayables] = useState<LogisticsPayableRow[]>([]);
  const [orderMargins, setOrderMargins] = useState<OrderMarginRow[]>([]);
  const [payoutAmounts, setPayoutAmounts] = useState<Record<string, string>>({});
  const [submittingKey, setSubmittingKey] = useState<string | null>(null);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/finance", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load finance dashboard");
      setTotals(data.totals || null);
      setFactoryPayables(Array.isArray(data.factory_payables) ? data.factory_payables : []);
      setLogisticsPayables(Array.isArray(data.logistics_payables) ? data.logistics_payables : []);
      setOrderMargins(Array.isArray(data.order_margins) ? data.order_margins : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadFinance();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadFinance]);

  const recordPayout = async (direction: "out_factory" | "out_logistics", relatedId: number) => {
    const key = `${direction}-${relatedId}`;
    const amount = Number(payoutAmounts[key]);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Please enter a positive payout amount.");
      return;
    }
    setSubmittingKey(key);
    setError("");
    setToast("");
    try {
      const res = await fetch("/api/admin/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction, related_id: relatedId, amount }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Payout failed");
      setPayoutAmounts((prev) => ({ ...prev, [key]: "" }));
      setToast("Outbound payout recorded.");
      await loadFinance();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payout failed");
    } finally {
      setSubmittingKey(null);
    }
  };

  if (forbidden) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f2ed] p-6">
        <div className="max-w-md rounded-2xl border border-[#e7b5ac] bg-white p-8 text-center shadow-sm">
          <div className="text-3xl">🔒</div>
          <h1 className="mt-2 font-serif text-2xl font-bold text-[#963c31]">403 Forbidden</h1>
          <p className="mt-2 text-xs text-[#5a6c65]">
            This financial payables and profit margin dashboard is strictly restricted to{" "}
            <strong>admin (Owner)</strong> accounts.
          </p>
          <Link
            href="/erp"
            className="mt-5 inline-block rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white"
          >
            Return to Workspace
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL LLC · OWNER ONLY FINANCIAL LEDGER
            </div>
            <h1 className="mt-1 font-serif text-2xl sm:text-3xl">
              应付账款与毛利总览 / Admin Payables &amp; Cost Dashboard
            </h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              Factory RMB payables, Logistics USD payables, and per-order net margin analysis (FX{" "}
              {totals?.fx_rate_usd_cny ?? 7.2} RMB/USD).
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/dashboard/orders/new"
              className="rounded-xl bg-[#d6aa58] px-4 py-2 font-extrabold text-[#143e34]"
            >
              + New Order
            </Link>
            <Link
              href="/erp"
              className="rounded-xl border border-white/25 px-4 py-2 font-bold text-white hover:bg-white/10"
            >
              ERP
            </Link>
          </div>
        </header>

        {error && (
          <div className="rounded-xl border border-[#e7b5ac] bg-[#fff0ec] px-4 py-3 text-xs font-semibold text-[#963c31]">
            {error}
          </div>
        )}
        {toast && (
          <div className="rounded-xl border border-[#b9dfc7] bg-[#edf9f1] px-4 py-3 text-xs font-semibold text-[#17603f]">
            {toast}
          </div>
        )}

        {/* KPI Cards */}
        {totals && (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-[#5a6c65]">Total Revenue (USD)</div>
              <div className="mt-2 font-mono text-2xl font-extrabold text-[#143e34]">
                {usd(totals.total_revenue_usd)}
              </div>
            </div>
            <div className="rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-[#5a6c65]">Factory Balance Due (RMB)</div>
              <div className="mt-2 font-mono text-2xl font-extrabold text-[#9b5516]">
                {rmb(totals.total_factory_balance_rmb)}
              </div>
              <div className="mt-1 text-[11px] text-[#687871]">
                Total Payable: {rmb(totals.total_factory_payable_rmb)}
              </div>
            </div>
            <div className="rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-[#5a6c65]">Logistics Balance Due (USD)</div>
              <div className="mt-2 font-mono text-2xl font-extrabold text-[#963c31]">
                {usd(totals.total_freight_balance_usd)}
              </div>
              <div className="mt-1 text-[11px] text-[#687871]">
                Total Freight: {usd(totals.total_freight_usd)}
              </div>
            </div>
            <div className="rounded-2xl border border-[#d6aa58] bg-[#143e34] p-5 text-white shadow-xs">
              <div className="text-[11px] font-bold uppercase text-[#ecd091]">Total Net Profit (USD)</div>
              <div className="mt-2 font-mono text-2xl font-extrabold text-[#ecd091]">
                {usd(totals.total_net_profit_usd)}
              </div>
            </div>
          </section>
        )}

        {/* Factory & Logistics Payables Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* 1. Factory Payables Summary */}
          <section className="rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#143e34]">
              🏭 工厂应付账款汇总 / Factory Payables Summary (RMB)
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e4e8e5] text-[11px] uppercase text-[#5a6c65]">
                    <th className="py-2">Factory</th>
                    <th className="py-2 text-right">POs</th>
                    <th className="py-2 text-right">Payable</th>
                    <th className="py-2 text-right">Paid</th>
                    <th className="py-2 text-right">Balance</th>
                    <th className="py-2 text-right">Record Payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ef]">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-[#687871]">
                        Loading...
                      </td>
                    </tr>
                  ) : factoryPayables.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-[#687871]">
                        No factory POs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    factoryPayables.map((f) => {
                      const key = `out_factory-${f.factory_id}`;
                      return (
                        <tr key={f.factory_id}>
                          <td className="py-2.5 font-semibold">
                            #{f.factory_id} · {f.factory_name}
                          </td>
                          <td className="py-2.5 text-right font-mono">{f.po_count}</td>
                          <td className="py-2.5 text-right font-mono">{rmb(f.total_payable_rmb)}</td>
                          <td className="py-2.5 text-right font-mono text-[#17603f]">{rmb(f.paid_rmb)}</td>
                          <td className="py-2.5 text-right font-mono font-bold text-[#9b5516]">
                            {rmb(f.balance_due_rmb)}
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min={1}
                                step="0.01"
                                placeholder="RMB"
                                value={payoutAmounts[key] || ""}
                                onChange={(e) =>
                                  setPayoutAmounts((prev) => ({ ...prev, [key]: e.target.value }))
                                }
                                className="w-20 rounded-lg border border-[#cfd7d2] px-2 py-1 font-mono text-[11px]"
                              />
                              <button
                                type="button"
                                disabled={submittingKey === key}
                                onClick={() => void recordPayout("out_factory", f.factory_id)}
                                className="rounded-lg bg-[#143e34] px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40"
                              >
                                Pay
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 2. Logistics Payables Summary */}
          <section className="rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#143e34]">
              🚢 物流应付账款汇总 / Logistics Payables Summary (USD)
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e4e8e5] text-[11px] uppercase text-[#5a6c65]">
                    <th className="py-2">Provider</th>
                    <th className="py-2 text-right">Shipments</th>
                    <th className="py-2 text-right">Freight</th>
                    <th className="py-2 text-right">Paid</th>
                    <th className="py-2 text-right">Balance</th>
                    <th className="py-2 text-right">Record Payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ef]">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-[#687871]">
                        Loading...
                      </td>
                    </tr>
                  ) : logisticsPayables.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-[#687871]">
                        No logistics shipments recorded yet.
                      </td>
                    </tr>
                  ) : (
                    logisticsPayables.map((l) => {
                      const key = `out_logistics-${l.logistics_id}`;
                      return (
                        <tr key={l.logistics_id}>
                          <td className="py-2.5 font-semibold">
                            #{l.logistics_id} · {l.provider_name}
                          </td>
                          <td className="py-2.5 text-right font-mono">{l.shipment_count}</td>
                          <td className="py-2.5 text-right font-mono">{usd(l.total_freight_usd)}</td>
                          <td className="py-2.5 text-right font-mono text-[#17603f]">{usd(l.paid_usd)}</td>
                          <td className="py-2.5 text-right font-mono font-bold text-[#963c31]">
                            {usd(l.balance_due_usd)}
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min={1}
                                step="0.01"
                                placeholder="USD"
                                value={payoutAmounts[key] || ""}
                                onChange={(e) =>
                                  setPayoutAmounts((prev) => ({ ...prev, [key]: e.target.value }))
                                }
                                className="w-20 rounded-lg border border-[#cfd7d2] px-2 py-1 font-mono text-[11px]"
                              />
                              <button
                                type="button"
                                disabled={submittingKey === key}
                                onClick={() => void recordPayout("out_logistics", l.logistics_id)}
                                className="rounded-lg bg-[#143e34] px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40"
                              >
                                Pay
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* 3. Order Margin Overview */}
        <section className="rounded-2xl border border-[#dedbd3] bg-white p-5 shadow-xs">
          <h2 className="text-sm font-bold text-[#143e34]">
            📊 单票订单毛利总览 / Order Margin Overview
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e4e8e5] text-[11px] uppercase text-[#5a6c65]">
                  <th className="py-2">Order No</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Revenue (USD)</th>
                  <th className="py-2 text-right">Factory Cost (RMB → USD)</th>
                  <th className="py-2 text-right">Freight Cost (USD)</th>
                  <th className="py-2 text-right">Net Profit (USD)</th>
                  <th className="py-2 text-right">Margin %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1ef]">
                {orderMargins.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[#687871]">
                      No orders created yet.
                    </td>
                  </tr>
                ) : (
                  orderMargins.map((o) => (
                    <tr key={o.order_id}>
                      <td className="py-2.5 font-mono font-bold text-[#143e34]">
                        <Link href={`/dashboard/orders/${o.order_id}`} className="underline">
                          {o.order_no}
                        </Link>
                      </td>
                      <td className="py-2.5">
                        <span className="rounded-full bg-[#eef5f1] px-2.5 py-0.5 text-[11px] font-semibold text-[#17603f]">
                          {o.overall_status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold">{usd(o.revenue_usd)}</td>
                      <td className="py-2.5 text-right font-mono text-[#5a6c65]">
                        {rmb(o.factory_cost_rmb)} ({usd(o.factory_cost_usd)})
                      </td>
                      <td className="py-2.5 text-right font-mono text-[#5a6c65]">
                        {usd(o.freight_cost_usd)}
                      </td>
                      <td
                        className={`py-2.5 text-right font-mono font-extrabold ${
                          o.net_profit_usd >= 0 ? "text-[#17603f]" : "text-[#963c31]"
                        }`}
                      >
                        {usd(o.net_profit_usd)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold">{o.margin_pct}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
