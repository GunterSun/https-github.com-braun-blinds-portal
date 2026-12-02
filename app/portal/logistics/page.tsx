"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type ShipmentStatus =
  | "Picked_Up"
  | "In_Transit"
  | "Customs"
  | "Delivered_To_Warehouse";

interface LogisticsShipmentRecord {
  id: number;
  tracking_no: string;
  order_id: number;
  order_no: string;
  po_id: number | null;
  logistics_id: number;
  status: ShipmentStatus;
  eta_date: string | null;
}

const SHIPMENT_STEPS: Array<{ value: ShipmentStatus; label: string; zh: string }> = [
  { value: "Picked_Up", label: "Picked Up", zh: "已揽收" },
  { value: "In_Transit", label: "In Transit", zh: "跨境运输中" },
  { value: "Customs", label: "Customs", zh: "美国清关中" },
  { value: "Delivered_To_Warehouse", label: "Delivered to Ontario Warehouse", zh: "已送达安大略仓库" },
];

export default function LogisticsCrowdsourcedPortalPage() {
  const router = useRouter();
  const [shipments, setShipments] = useState<LogisticsShipmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, { tracking_no: string; eta_date: string }>>({});

  const loadShipments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/portal/logistics", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load shipments");
      const list: LogisticsShipmentRecord[] = Array.isArray(data.shipments) ? data.shipments : [];
      setShipments(list);
      const nextDrafts: Record<number, { tracking_no: string; eta_date: string }> = {};
      for (const s of list) {
        nextDrafts[s.id] = {
          tracking_no: s.tracking_no || "",
          eta_date: s.eta_date || "",
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadShipments();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadShipments]);

  const updateShipment = async (shipmentId: number, status?: ShipmentStatus) => {
    setBusyId(shipmentId);
    setError("");
    setToast("");
    const draft = drafts[shipmentId] || { tracking_no: "", eta_date: "" };
    try {
      const res = await fetch("/api/portal/logistics", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shipment_id: shipmentId,
          tracking_no: draft.tracking_no,
          eta_date: draft.eta_date,
          ...(status ? { status } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setToast("Shipment tracking & timeline updated.");
      await loadShipments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
            BRAUN INTERNATIONAL LLC · FREIGHT &amp; LOGISTICS PORTAL
          </div>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl">
            跨境物流协同追踪门户 / Logistics Shipments
          </h1>
          <p className="mt-1 text-xs text-[#cde0d8]">
            Isolated view showing only shipments assigned to your logistics provider. Update carrier tracking, ETA, and Ontario Warehouse delivery status.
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
            Loading assigned shipments...
          </div>
        ) : shipments.length === 0 ? (
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-10 text-center text-xs text-[#64736c]">
            No shipments are currently assigned to your logistics provider account.
          </div>
        ) : (
          <div className="space-y-5">
            {shipments.map((s) => {
              const draft = drafts[s.id] || { tracking_no: s.tracking_no, eta_date: s.eta_date || "" };
              return (
                <article
                  key={s.id}
                  className="rounded-2xl border border-[#dedbd3] bg-white p-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf1ee] pb-4">
                    <div>
                      <div className="font-mono text-lg font-extrabold text-[#143e34]">
                        Shipment #{s.id} · Order {s.order_no}
                      </div>
                      <div className="mt-0.5 text-xs text-[#687871]">
                        Logistics Provider #{s.logistics_id}
                        {s.po_id ? ` · Linked PO #${s.po_id}` : ""}
                      </div>
                    </div>
                    <span className="rounded-full bg-[#e5f1ea] px-3 py-1 text-xs font-bold text-[#17603f]">
                      {SHIPMENT_STEPS.find((st) => st.value === s.status)?.label || s.status}
                    </span>
                  </div>

                  {/* Tracking Number & ETA Inputs */}
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#5a6c65]">
                        Carrier Tracking Number
                      </label>
                      <input
                        type="text"
                        value={draft.tracking_no}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [s.id]: { ...draft, tracking_no: e.target.value },
                          }))
                        }
                        placeholder="e.g. DHL1234567890 / UPS..."
                        className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#5a6c65]">
                        Estimated Arrival Date (ETA)
                      </label>
                      <input
                        type="date"
                        value={draft.eta_date}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [s.id]: { ...draft, eta_date: e.target.value },
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => void updateShipment(s.id)}
                        className="w-full rounded-xl bg-[#d6aa58] px-4 py-2 text-xs font-extrabold text-[#143e34] hover:bg-[#c89a45] disabled:opacity-50"
                      >
                        Save Tracking &amp; ETA
                      </button>
                    </div>
                  </div>

                  {/* One-Click Logistics Status Buttons */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {SHIPMENT_STEPS.map((step) => {
                      const isCurrent = s.status === step.value;
                      return (
                        <button
                          key={step.value}
                          type="button"
                          disabled={busyId === s.id || isCurrent}
                          onClick={() => void updateShipment(s.id, step.value)}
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
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
