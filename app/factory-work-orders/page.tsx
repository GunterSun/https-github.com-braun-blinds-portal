"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { dhlTrackingUrl } from "@/lib/erp-ui-helpers";

type Freight = {
  id: number;
  carrier: string;
  trackingNumber: string;
  currency: string;
  amountCents: number;
  status: string;
  shippedAt?: string | null;
  receivedAt?: string | null;
  notes?: string;
};

type WO = {
  id: number;
  assignmentId: number;
  drawingId: number;
  windowId: number;
  measurementVersionId: number;
  drawingVersion: number;
  drawingSha256: string;
  factoryName: string;
  factoryCode: string;
  factoryOrderNumber: string;
  status: string;
  expectedCompletionAt: string | null;
  completedAt: string | null;
  notes: string;
  freight: Freight[];
};

type Assignment = { id: number; drawingId: number; factoryName: string; factoryCode: string; status: string; notes: string };
type Drawing = { id: number; windowId: number; measurementVersionId: number; version: number; status: string; assignments: Assignment[] };
type FreightDraft = { carrier: string; trackingNumber: string; currency: string; amount: string; status: string; shippedAt: string; receivedAt: string; notes: string };

const labels: Record<string, string> = {
  queued: "待生产",
  in_production: "生产中",
  qc: "质检 QC",
  completed: "已完工",
  shipped: "已发货",
  received: "已到仓",
  cancelled: "已取消",
};

const freightLabels: Record<string, string> = {
  planned: "计划发货",
  shipped: "已揽收",
  in_transit: "跨境运输中",
  received: "已签收",
  cancelled: "已取消",
};

const emptyFreight = (): FreightDraft => ({
  carrier: "DHL Express",
  trackingNumber: "",
  currency: "USD",
  amount: "",
  status: "in_transit",
  shippedAt: "",
  receivedAt: "",
  notes: "",
});

export default function FactoryWorkOrdersPage() {
  const [rows, setRows] = useState<WO[]>([]);
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [po, setPo] = useState<Record<number, string>>({});
  const [expected, setExpected] = useState<Record<number, string>>({});
  const [freight, setFreight] = useState<Record<number, FreightDraft>>({});

  const load = useCallback(async () => {
    try {
      const [wr, dr] = await Promise.all([
        fetch("/api/v4/factory-work-orders", { cache: "no-store" }),
        fetch("/api/v4/manufacturing-drawings", { cache: "no-store" }),
      ]);
      if (wr.status === 401 || dr.status === 401) {
        location.href = "/login";
        return;
      }
      const [w, d] = await Promise.all([wr.json(), dr.json()]);
      if (!wr.ok) throw new Error(w.error || "工厂生产单加载失败");
      if (!dr.ok) throw new Error(d.error || "加工图加载失败");
      setRows(w.workOrders || []);
      setDrawings(d.drawings || []);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "加载失败");
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  const existingAssignments = useMemo(() => new Set(rows.map((x) => x.assignmentId)), [rows]);
  const readyAssignments = useMemo(
    () => drawings.filter((d) => d.status === "approved").flatMap((d) => d.assignments.map((a) => ({ drawing: d, assignment: a }))).filter((x) => !existingAssignments.has(x.assignment.id)),
    [drawings, existingAssignments],
  );

  const createWO = async (assignmentId: number) => {
    setBusy(`create-${assignmentId}`);
    setMsg("");
    try {
      const r = await fetch("/api/v4/factory-work-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId, factoryOrderNumber: po[assignmentId] || "", expectedCompletionAt: expected[assignmentId] || "" }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "创建失败");
      setMsg(d.reused ? "生产单已存在，已刷新" : "✓ 广州工厂生产单已创建");
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "创建失败");
    } finally {
      setBusy("");
    }
  };

  const setStatus = async (id: number, status: string) => {
    setBusy(`status-${id}`);
    setMsg("");
    try {
      const r = await fetch("/api/v4/factory-work-orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workOrderId: id, action: "status", status }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "状态更新失败");
      setMsg(`✓ 生产单 #${id} 状态已更新为 ${labels[status] || status}`);
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "状态更新失败");
    } finally {
      setBusy("");
    }
  };

  const addFreight = async (id: number) => {
    const f = freight[id] || emptyFreight();
    if (!f.carrier && !f.trackingNumber) {
      setMsg("请至少填写承运商或 Tracking 单号");
      return;
    }
    setBusy(`freight-${id}`);
    setMsg("");
    try {
      const r = await fetch("/api/v4/factory-work-orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workOrderId: id, action: "freight", ...f, amount: Number(f.amount || 0) }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "物流保存失败");
      setFreight((v) => ({ ...v, [id]: emptyFreight() }));
      setMsg("✓ 物流与运费记录已保存");
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "物流保存失败");
    } finally {
      setBusy("");
    }
  };

  return (
    <main className="min-h-screen bg-[#f3f0e9] px-4 py-6 text-[#173c31] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · FACTORY WORK ORDERS &amp; FREIGHT
            </div>
            <h1 className="mt-1 font-serif text-3xl">广州工厂生产单与跨境运费 ({rows.length})</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              已批准加工图 → 分配广州工厂 → 跟踪排产/质检/发货 → 录入 DHL/海运单号与实际运费。
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs print:hidden">
            <Link href="/manufacturing-drawing-admin" className="rounded-lg bg-[#d6aa58] px-3.5 py-2 font-bold text-[#143e34]">
              加工图审批 →
            </Link>
            <button type="button" onClick={() => window.print()} className="rounded-lg border border-white/25 px-3.5 py-2 font-semibold text-white">
              🖨 打印本页
            </button>
          </div>
        </header>

        {msg && <div className="rounded-xl border border-[#b9dcc9] bg-[#e5efe9] px-4 py-3 text-xs font-semibold text-[#17603f]">{msg}</div>}

        {/* Ready to create */}
        {readyAssignments.length > 0 && (
          <section className="rounded-2xl border border-[#ded7ca] bg-white p-5 shadow-xs print:hidden">
            <h2 className="font-serif text-lg text-[#143e34]">待下发工厂生产单 ({readyAssignments.length})</h2>
            <div className="mt-3 divide-y divide-[#edf1ee]">
              {readyAssignments.map(({ drawing, assignment }) => (
                <div key={assignment.id} className="grid items-center gap-2 py-3 text-xs sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <div className="font-bold text-[#143e34]">
                      {assignment.factoryName} {assignment.factoryCode && `(${assignment.factoryCode})`}
                    </div>
                    <div className="text-[11px] text-[#697873]">
                      Drawing #{drawing.id} V{drawing.version} · Window #{drawing.windowId}
                    </div>
                  </div>
                  <input
                    placeholder="工厂单号 Factory PO"
                    value={po[assignment.id] || ""}
                    onChange={(e) => setPo((v) => ({ ...v, [assignment.id]: e.target.value }))}
                    className="rounded-lg border border-[#cfd7d2] px-2.5 py-1.5 sm:col-span-3"
                  />
                  <input
                    type="date"
                    value={expected[assignment.id] || ""}
                    onChange={(e) => setExpected((v) => ({ ...v, [assignment.id]: e.target.value }))}
                    className="rounded-lg border border-[#cfd7d2] px-2.5 py-1.5 sm:col-span-2"
                  />
                  <button
                    type="button"
                    disabled={busy === `create-${assignment.id}`}
                    onClick={() => void createWO(assignment.id)}
                    className="rounded-lg bg-[#143e34] px-3 py-2 font-bold text-white sm:col-span-2"
                  >
                    创建生产单
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Active Work Orders */}
        {rows.map((x) => {
          const f = freight[x.id] || emptyFreight();
          return (
            <section key={x.id} className="rounded-2xl border border-[#ddd7ca] bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf1ee] pb-4">
                <div>
                  <div className="font-mono text-[11px] font-bold text-[#9b7630]">
                    WO #{x.id} · PO: {x.factoryOrderNumber || "待填"} · Drawing #{x.drawingId} V{x.drawingVersion}
                  </div>
                  <h2 className="mt-1 font-serif text-xl text-[#143e34]">
                    {x.factoryName} {x.factoryCode && `(${x.factoryCode})`}
                  </h2>
                  <div className="mt-1 text-xs text-[#55665f]">{x.notes || `Window #${x.windowId}`}</div>
                </div>
                <div className="text-right text-xs">
                  <span className="inline-block rounded-full bg-[#e8f2ee] px-3 py-1 font-bold text-[#143e34]">{labels[x.status] || x.status}</span>
                  <div className="mt-1 text-[11px] text-[#6d7b75]">预计完工: {x.expectedCompletionAt || "—"}</div>
                </div>
              </div>

              {/* Stage Pills */}
              <div className="mt-4 flex flex-wrap gap-1.5 text-xs print:hidden">
                {["queued", "in_production", "qc", "completed", "shipped", "received"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={x.status === s || busy === `status-${x.id}`}
                    onClick={() => void setStatus(x.id, s)}
                    className={`rounded-lg px-3 py-1.5 font-bold transition ${
                      x.status === s
                        ? "bg-[#143e34] text-white"
                        : "border border-[#d6ddd9] bg-[#f8faf8] text-[#45564f] hover:border-[#143e34]"
                    }`}
                  >
                    {labels[s]}
                  </button>
                ))}
              </div>

              {/* Freight Records */}
              <div className="mt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#9b7630]">跨境物流与运费记录 ({x.freight.length})</h3>
                {x.freight.length > 0 ? (
                  <div className="mt-2 divide-y divide-[#edf1ee] text-xs">
                    {x.freight.map((r) => (
                      <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <div>
                          <span className="font-bold text-[#143e34]">{r.carrier || "—"}</span>
                          <span className="ml-2 font-mono">
                            {r.trackingNumber && /dhl/i.test(r.carrier) ? (
                              <a href={dhlTrackingUrl(r.trackingNumber)} target="_blank" rel="noreferrer" className="font-bold text-[#1f5b49] underline">
                                #{r.trackingNumber} (DHL查件 ↗)
                              </a>
                            ) : (
                              r.trackingNumber || "—"
                            )}
                          </span>
                          {r.notes && <div className="text-[11px] text-[#6d7b75]">{r.notes}</div>}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-[#143e34]">
                            {r.currency} {(r.amountCents / 100).toFixed(2)}
                          </span>
                          <span className="rounded-full bg-[#eef5f1] px-2.5 py-0.5 text-[10px] font-bold text-[#1b5a47]">
                            {freightLabels[r.status] || r.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-[#7c8a84]">尚无物流发货记录</p>
                )}

                <div className="mt-3 grid gap-2 rounded-xl bg-[#f4f7f5] p-3 text-xs sm:grid-cols-6 print:hidden">
                  <input placeholder="承运商 (DHL/海运)" value={f.carrier} onChange={(e) => setFreight((v) => ({ ...v, [x.id]: { ...f, carrier: e.target.value } }))} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                  <input placeholder="Tracking 单号" value={f.trackingNumber} onChange={(e) => setFreight((v) => ({ ...v, [x.id]: { ...f, trackingNumber: e.target.value } }))} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                  <input type="number" min="0" step="0.01" placeholder="运费 (USD)" value={f.amount} onChange={(e) => setFreight((v) => ({ ...v, [x.id]: { ...f, amount: e.target.value } }))} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                  <select value={f.status} onChange={(e) => setFreight((v) => ({ ...v, [x.id]: { ...f, status: e.target.value } }))} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5">
                    {Object.entries(freightLabels).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                  <input placeholder="备注 (箱数/清关)" value={f.notes} onChange={(e) => setFreight((v) => ({ ...v, [x.id]: { ...f, notes: e.target.value } }))} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                  <button
                    type="button"
                    disabled={busy === `freight-${x.id}`}
                    onClick={() => void addFreight(x.id)}
                    className="rounded-lg bg-[#143e34] px-3 py-1.5 font-bold text-white hover:bg-[#1e5749]"
                  >
                    + 记录运费
                  </button>
                </div>
              </div>
            </section>
          );
        })}

        {!rows.length && <div className="rounded-2xl border border-[#ddd7ca] bg-white p-10 text-center text-xs text-[#7c8a84]">尚无工厂生产单</div>}
      </div>
    </main>
  );
}
