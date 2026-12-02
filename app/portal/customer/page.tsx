"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface ProgressStage {
  key: string;
  label: string;
  zh: string;
  completed: boolean;
  active: boolean;
}

interface CustomerOrderItem {
  id: number;
  room_label: string;
  fabric_code: string;
  width_in: number;
  height_in: number;
  control_type: string;
  item_price_usd: number;
}

interface CustomerOrderSummary {
  id: number;
  order_no: string;
  created_at: string;
  payment_method: string;
  grand_total_usd: number;
  paid_usd: number;
  balance_due_usd: number;
  progress: {
    stepIndex: number;
    stageKey: string;
    stageLabel: string;
    stageZh: string;
    stages: ProgressStage[];
  };
  items: CustomerOrderItem[];
  documents: {
    quote: string;
    invoice: string;
    pickup: string;
    install: string;
  };
}

const money = (n: number) =>
  `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function CustomerTrackingPortalPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<CustomerOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/portal/customer", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to load orders");
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadOrders();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL LLC · CLIENT SELF-SERVICE PORTAL
            </div>
            <h1 className="mt-1 font-serif text-2xl sm:text-3xl">
              我的订单与进度追踪 / My Custom Window Orders
            </h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              Track live production &amp; delivery milestones and download your Quotes, Invoices, Pick-up Slips, and Install Orders.
            </p>
          </div>
          <Link
            href="/portal"
            className="rounded-xl border border-white/25 px-4 py-2 text-xs font-bold text-white hover:bg-white/10"
          >
            Account Home
          </Link>
        </header>

        {error && (
          <div className="rounded-xl border border-[#e7b5ac] bg-[#fff0ec] px-4 py-3 text-xs font-semibold text-[#963c31]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl bg-white p-10 text-center text-xs text-[#64736c]">
            Loading your orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-10 text-center text-xs text-[#64736c]">
            You do not have any active custom window treatment orders yet.
          </div>
        ) : (
          <div className="space-y-5">
            {orders.map((order) => (
              <article
                key={order.id}
                className="rounded-2xl border border-[#dedbd3] bg-white p-6 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#edf1ee] pb-4">
                  <div>
                    <div className="font-mono text-lg font-extrabold text-[#143e34]">
                      Order {order.order_no}
                    </div>
                    <div className="mt-0.5 text-xs text-[#687871]">
                      Placed {new Date(order.created_at).toLocaleDateString("en-US")} ·{" "}
                      {order.items.length} Window(s)
                    </div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-mono text-base font-extrabold text-[#143e34]">
                      Total: {money(order.grand_total_usd)}
                    </div>
                    <div
                      className={`mt-0.5 font-bold ${
                        order.balance_due_usd <= 0.01 ? "text-[#17603f]" : "text-[#9b5516]"
                      }`}
                    >
                      {order.balance_due_usd <= 0.01
                        ? "✅ Paid in Full"
                        : `Balance Due: ${money(order.balance_due_usd)}`}
                    </div>
                  </div>
                </div>

                {/* 5-Stage Visual Progress Stepper */}
                <div className="mt-5">
                  <div className="mb-3 flex items-center justify-between text-xs">
                    <span className="font-bold text-[#143e34]">
                      Current Stage: {order.progress.stageLabel} ({order.progress.stageZh})
                    </span>
                    <span className="text-[11px] font-semibold text-[#687871]">
                      Step {order.progress.stepIndex + 1} of 5
                    </span>
                  </div>
                  <ol className="grid gap-2 sm:grid-cols-5">
                    {order.progress.stages.map((stage, idx) => (
                      <li
                        key={stage.key}
                        className={`rounded-xl border p-3 text-xs transition ${
                          stage.active
                            ? "border-[#143e34] bg-[#143e34] text-white shadow-xs"
                            : stage.completed
                              ? "border-[#b9dfc7] bg-[#edf9f1] text-[#17603f]"
                              : "border-[#e4e8e5] bg-[#fafaf8] text-[#7a8a83]"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase">
                          <span>{stage.completed ? "✓" : idx + 1}</span>
                          <span>{stage.active ? "In Progress" : stage.completed ? "Done" : "Upcoming"}</span>
                        </div>
                        <div className="mt-1 font-bold leading-snug">{stage.label}</div>
                        <div
                          className={`mt-0.5 text-[10px] ${
                            stage.active ? "text-[#ecd091]" : "opacity-80"
                          }`}
                        >
                          {stage.zh}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Sanitized Window Items (no factory/supplier/forwarder info) */}
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#e4e8e5] text-[11px] uppercase text-[#5a6c65]">
                        <th className="py-2">Room / Window</th>
                        <th className="py-2">Fabric</th>
                        <th className="py-2">Dimensions</th>
                        <th className="py-2">Control</th>
                        <th className="py-2 text-right">Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef1ef]">
                      {order.items.map((it) => (
                        <tr key={it.id}>
                          <td className="py-2 font-semibold">{it.room_label}</td>
                          <td className="py-2 font-mono">{it.fabric_code}</td>
                          <td className="py-2 font-mono">
                            {it.width_in}&quot; × {it.height_in}&quot;
                          </td>
                          <td className="py-2">{it.control_type}</td>
                          <td className="py-2 text-right font-mono font-bold">
                            {money(it.item_price_usd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Document Download Links */}
                <div className="mt-5 flex flex-wrap gap-2 border-t border-[#edf1ee] pt-4 text-xs">
                  <Link
                    href={order.documents.quote}
                    className="rounded-xl border border-[#143e34] bg-[#eef5f1] px-3.5 py-2 font-bold text-[#143e34] hover:bg-[#dcebe3]"
                  >
                    📄 Customer Quote
                  </Link>
                  <Link
                    href={order.documents.invoice}
                    className="rounded-xl border border-[#143e34] bg-[#eef5f1] px-3.5 py-2 font-bold text-[#143e34] hover:bg-[#dcebe3]"
                  >
                    🧾 Wholesale Invoice
                  </Link>
                  <Link
                    href={order.documents.pickup}
                    className="rounded-xl border border-[#cfd7d2] bg-white px-3.5 py-2 font-bold text-[#18352c] hover:border-[#143e34]"
                  >
                    📦 Pick-up Slip
                  </Link>
                  <Link
                    href={order.documents.install}
                    className="rounded-xl border border-[#cfd7d2] bg-white px-3.5 py-2 font-bold text-[#18352c] hover:border-[#143e34]"
                  >
                    🛠 Install Order
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
