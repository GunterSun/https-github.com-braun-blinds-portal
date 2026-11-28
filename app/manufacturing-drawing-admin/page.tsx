"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Assignment = { id: number; factoryName: string; factoryCode: string; status: string; notes: string };
type Drawing = {
  id: number;
  windowId: number;
  measurementVersionId: number;
  version: number;
  status: string;
  documentSha256: string;
  approvedAt: string | null;
  createdAt: string;
  source: {
    property: { name: string };
    room: { name: string };
    window: { code: string };
    measurement: { version: number; status: string; productType: string; mountType: string; controlSide: string };
  };
  production: {
    fabricCode: string;
    productCode: string;
    quantity: number;
    direction: string;
    seam: string;
    lining: string;
    hardware: string;
    motor: string;
    specialInstructions: string;
  };
  assignments: Assignment[];
};

const statusLabel = (s: string) =>
  ({
    draft: "草稿待批 / Draft",
    approved: "已批准生产 / Approved",
    superseded: "已作废替代 / Superseded",
    assigned: "已派厂 / Assigned",
  })[s] || s;

export default function ManufacturingDrawingAdminPage() {
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [message, setMessage] = useState("");
  const [factoryName, setFactoryName] = useState("");
  const [factoryCode, setFactoryCode] = useState("");
  const [factoryNotes, setFactoryNotes] = useState("");

  const load = () =>
    fetch("/api/v4/manufacturing-drawings", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) {
          location.href = "/login";
          return;
        }
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setDrawings(d.drawings || []);
      })
      .catch((e) => setMessage(e instanceof Error ? e.message : "无法加载 / Unable to load"));

  useEffect(() => {
    void load();
  }, []);

  const runAction = async (drawingId: number, action: string, extra: Record<string, unknown> = {}) => {
    const r = await fetch("/api/v4/manufacturing-drawings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ drawingId, action, ...extra }),
    });
    const d = await r.json().catch(() => ({}));
    setMessage(r.ok ? "✓ 操作已完成 / Action completed" : d.error || "操作失败 / Action failed");
    if (r.ok) {
      setFactoryName("");
      setFactoryCode("");
      setFactoryNotes("");
      await load();
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · DRAWING APPROVAL &amp; FACTORY ASSIGNMENT
            </div>
            <h1 className="mt-1 font-serif text-3xl">加工图老板审批与多厂派单 ({drawings.length})</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              只有已批准测量版本对应的加工图才能审批放行生产，并支持拆单分配至多家广州/合作工厂。
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold">
            <Link href="/manufacturing-drawing" className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34] hover:bg-[#e5be6d]">
              + 新建加工图
            </Link>
            <Link href="/erp" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white">
              ← ERP
            </Link>
          </nav>
        </header>

        {message && (
          <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 text-xs font-semibold text-[#17603f]">
            {message}
          </div>
        )}

        <section className="space-y-4">
          {drawings.map((d) => (
            <article key={d.id} className="space-y-4 rounded-2xl border border-[#ddd7ca] bg-white p-6 text-xs shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf1ee] pb-3">
                <div>
                  <div className="text-[11px] text-[#7a8780]">
                    {d.source.property.name} / {d.source.room.name}
                  </div>
                  <h2 className="mt-0.5 font-serif text-2xl text-[#143e34]">
                    {d.source.window.code} · Drawing V{d.version}
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-[#6d7b75]">
                    Window ID #{d.windowId} · Measurement V{d.source.measurement.version} ({d.source.measurement.status}) · SHA{" "}
                    {d.documentSha256.slice(0, 12)}…
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 font-bold ${
                    d.status === "approved"
                      ? "bg-[#e3f3eb] text-[#17603f]"
                      : d.status === "superseded"
                        ? "bg-[#f1f3f2] text-[#6d7b75]"
                        : "bg-[#fdf4df] text-[#8c6115]"
                  }`}
                >
                  {statusLabel(d.status)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-xl bg-[#f4f7f5] p-3">
                  <div className="text-[10px] text-[#6d7b75]">产品 / Product</div>
                  <div className="mt-0.5 font-bold text-[#143e34]">{d.source.measurement.productType}</div>
                </div>
                <div className="rounded-xl bg-[#f4f7f5] p-3">
                  <div className="text-[10px] text-[#6d7b75]">面料 / Fabric</div>
                  <div className="mt-0.5 font-bold text-[#143e34]">{d.production.fabricCode || "—"}</div>
                </div>
                <div className="rounded-xl bg-[#f4f7f5] p-3">
                  <div className="text-[10px] text-[#6d7b75]">产品代码 / Code</div>
                  <div className="mt-0.5 font-bold text-[#143e34]">{d.production.productCode || "—"}</div>
                </div>
                <div className="rounded-xl bg-[#f4f7f5] p-3">
                  <div className="text-[10px] text-[#6d7b75]">数量 / Qty</div>
                  <div className="mt-0.5 font-bold text-[#143e34]">{d.production.quantity}</div>
                </div>
                <div className="rounded-xl bg-[#f4f7f5] p-3">
                  <div className="text-[10px] text-[#6d7b75]">安装 / Mount</div>
                  <div className="mt-0.5 font-bold text-[#143e34]">{d.source.measurement.mountType}</div>
                </div>
                <div className="rounded-xl bg-[#f4f7f5] p-3">
                  <div className="text-[10px] text-[#6d7b75]">控制 / Control</div>
                  <div className="mt-0.5 font-bold text-[#143e34]">{d.source.measurement.controlSide}</div>
                </div>
              </div>

              {d.production.specialInstructions && (
                <div className="rounded-xl bg-[#fdfaf1] px-3.5 py-2.5 text-[#5c481c]">
                  <strong>特殊加工 / Special:</strong> {d.production.specialInstructions}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {d.status === "draft" && (
                  <button
                    type="button"
                    onClick={() => void runAction(d.id, "approve")}
                    className="rounded-xl bg-[#143e34] px-4 py-2 font-bold text-white hover:bg-[#1e5749]"
                  >
                    ✓ 批准生产 / Approve for Production
                  </button>
                )}
                {d.status !== "superseded" && (
                  <button
                    type="button"
                    onClick={() => void runAction(d.id, "supersede")}
                    className="rounded-xl border border-[#cfd7d2] bg-[#f8faf8] px-4 py-2 font-semibold text-[#55665f] hover:bg-[#edf1ee]"
                  >
                    作废此版本 / Supersede
                  </button>
                )}
              </div>

              {d.status === "approved" && (
                <section className="space-y-3 border-t border-[#edf1ee] pt-4">
                  <h3 className="font-serif text-lg text-[#143e34]">多工厂分配 / Factory Assignments</h3>
                  {d.assignments.length > 0 && (
                    <div className="space-y-1.5">
                      {d.assignments.map((a) => (
                        <div key={a.id} className="rounded-xl bg-[#eef5f1] px-3.5 py-2 text-[#174636]">
                          <strong>{a.factoryName}</strong> {a.factoryCode && `(${a.factoryCode})`} · {statusLabel(a.status)}{" "}
                          {a.notes && `· ${a.notes}`}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-4">
                    <input
                      placeholder="工厂名称 / Factory name"
                      value={factoryName}
                      onChange={(e) => setFactoryName(e.target.value)}
                      className="rounded-xl border border-[#cfd7d2] px-3 py-2"
                    />
                    <input
                      placeholder="工厂代码 / Code"
                      value={factoryCode}
                      onChange={(e) => setFactoryCode(e.target.value)}
                      className="rounded-xl border border-[#cfd7d2] px-3 py-2"
                    />
                    <input
                      placeholder="生产备注 / Notes"
                      value={factoryNotes}
                      onChange={(e) => setFactoryNotes(e.target.value)}
                      className="rounded-xl border border-[#cfd7d2] px-3 py-2"
                    />
                    <button
                      type="button"
                      disabled={!factoryName.trim()}
                      onClick={() =>
                        void runAction(d.id, "assign_factory", {
                          factoryName,
                          factoryCode,
                          notes: factoryNotes,
                          scope: { type: "drawing" },
                        })
                      }
                      className="rounded-xl bg-[#d6aa58] px-4 py-2 font-bold text-[#143e34] hover:bg-[#e5be6d] disabled:opacity-45"
                    >
                      + 派单给工厂
                    </button>
                  </div>
                </section>
              )}
            </article>
          ))}

          {!drawings.length && (
            <section className="rounded-2xl border border-[#ddd7ca] bg-white p-12 text-center text-sm text-[#64736c]">
              尚无已保存加工图 / No saved manufacturing drawings yet.
            </section>
          )}
        </section>
      </div>
    </main>
  );
}
