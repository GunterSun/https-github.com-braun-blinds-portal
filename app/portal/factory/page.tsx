"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type FactoryPoStatus =
  | "Accepted"
  | "Cutting"
  | "Assembling"
  | "QC_Passed"
  | "Shipped_To_Forwarder";

interface FactoryPoItem {
  id: number;
  room_label: string;
  fabric_code: string;
  width_in: number;
  height_in: number;
  control_type: string;
}

interface FactoryPoRecord {
  id: number;
  po_no: string;
  order_id: number;
  order_no: string;
  factory_id: number;
  status: FactoryPoStatus;
  updated_at: string;
  items: FactoryPoItem[];
}

const PO_STATUS_STEPS: Array<{ value: FactoryPoStatus; label: string; zh: string }> = [
  { value: "Accepted", label: "Accepted", zh: "已接单" },
  { value: "Cutting", label: "Cutting", zh: "裁剪面料" },
  { value: "Assembling", label: "Assembling", zh: "组装成品" },
  { value: "QC_Passed", label: "QC Passed", zh: "质检通过" },
  { value: "Shipped_To_Forwarder", label: "Shipped to Forwarder", zh: "已发往货代" },
];

export default function FactoryCrowdsourcedPortalPage() {
  const router = useRouter();
  const [pos, setPos] = useState<FactoryPoRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busyPoId, setBusyPoId] = useState<number | null>(null);
  const [notesByPo, setNotesByPo] = useState<Record<number, string>>({});

  const loadPos = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/portal/factory", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load factory POs");
      setPos(Array.isArray(data.purchase_orders) ? data.purchase_orders : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPos();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadPos]);

  const updatePoStatus = async (poId: number, status: FactoryPoStatus) => {
    setBusyPoId(poId);
    setError("");
    setToast("");
    try {
      const res = await fetch("/api/portal/factory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          po_id: poId,
          status,
          notes: notesByPo[poId] || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      setToast(`PO updated to ${status}. Master Order timeline refreshed.`);
      await loadPos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyPoId(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
            BRAUN INTERNATIONAL LLC · SUPPLIER FACTORY PORTAL
          </div>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl">
            工厂生产进度协同门户 / Factory Purchase Orders
          </h1>
          <p className="mt-1 text-xs text-[#cde0d8]">
            Isolated view showing only Purchase Orders assigned to your factory. One-click status updates sync automatically to the Master Order timeline.
          </p>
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

        {loading ? (
          <div className="rounded-2xl bg-white p-10 text-center text-xs text-[#64736c]">
            Loading assigned Purchase Orders...
          </div>
        ) : pos.length === 0 ? (
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-10 text-center text-xs text-[#64736c]">
            No Purchase Orders are currently assigned to your factory account.
          </div>
        ) : (
          <div className="space-y-5">
            {pos.map((po) => (
              <article
                key={po.id}
                className="rounded-2xl border border-[#dedbd3] bg-white p-6 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf1ee] pb-4">
                  <div>
                    <div className="font-mono text-lg font-extrabold text-[#143e34]">{po.po_no}</div>
                    <div className="mt-0.5 text-xs text-[#687871]">
                      Master Order Ref: {po.order_no} · Factory #{po.factory_id} · Updated{" "}
                      {new Date(po.updated_at).toLocaleString("zh-CN")}
                    </div>
                  </div>
                  <span className="rounded-full bg-[#e5f1ea] px-3 py-1 text-xs font-bold text-[#17603f]">
                    {po.status}
                  </span>
                </div>

                {/* Production Specs Table (Strictly NO customer prices) */}
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#e4e8e5] text-[11px] uppercase text-[#5a6c65]">
                        <th className="py-2">Room / Label</th>
                        <th className="py-2">Fabric Code</th>
                        <th className="py-2">Width (in)</th>
                        <th className="py-2">Height (in)</th>
                        <th className="py-2">Control Spec</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eef1ef]">
                      {po.items.map((it) => (
                        <tr key={it.id}>
                          <td className="py-2 font-semibold">{it.room_label}</td>
                          <td className="py-2 font-mono font-bold">{it.fabric_code}</td>
                          <td className="py-2 font-mono">{it.width_in}&quot;</td>
                          <td className="py-2 font-mono">{it.height_in}&quot;</td>
                          <td className="py-2">{it.control_type}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Notes / Forwarder Tracking Input */}
                <div className="mt-4">
                  <label className="block text-[11px] font-bold text-[#5a6c65]">
                    生产备注 / 国内物流单号 (Notes / Domestic Tracking to Forwarder)
                  </label>
                  <input
                    type="text"
                    value={notesByPo[po.id] || ""}
                    onChange={(e) => setNotesByPo((prev) => ({ ...prev, [po.id]: e.target.value }))}
                    placeholder="e.g. SF1234567890 sent to Shenzhen forwarder warehouse..."
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 text-xs"
                  />
                </div>

                {/* One-Click Status Progression Buttons */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {PO_STATUS_STEPS.map((step) => {
                    const isCurrent = po.status === step.value;
                    return (
                      <button
                        key={step.value}
                        type="button"
                        disabled={busyPoId === po.id || isCurrent}
                        onClick={() => void updatePoStatus(po.id, step.value)}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                          isCurrent
                            ? "border-[#143e34] bg-[#143e34] text-white"
                            : "border-[#cfd7d2] bg-[#f8faf8] text-[#143e34] hover:border-[#143e34] hover:bg-[#e5f1ea]"
                        } disabled:opacity-60`}
                      >
                        {step.label} ({step.zh})
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
