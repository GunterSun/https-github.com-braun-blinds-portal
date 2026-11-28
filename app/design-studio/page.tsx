"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type MeasurementRef = { id: number; version: number };
type WindowRef = { id: number; code: string; measurements: MeasurementRef[] };
type FabricRef = { id: number; versionId: number; sku: string; nameEn: string; nameZh: string; color: string };
type HardwareRef = { id: number; sku: string; category: string; nameEn: string; nameZh: string };
type DesignRef = { id: number; version: number; combinationType: string; status: string; createdAt: string };

const combos = [
  "drapery",
  "roman",
  "roller",
  "zebra",
  "honeycomb",
  "shutters",
  "blinds",
  "roman_drapery",
  "roller_drapery",
  "shutters_drapery",
  "layered_drapery",
  "cornice_treatment",
];

const SELECT_OPTIONS: Record<string, string[]> = {
  mountType: ["inside", "outside", "ceiling"],
  layerOrder: ["single", "front_back", "double"],
  split: ["left", "right", "center", "pair"],
  stackDirection: ["left", "right", "split", "none"],
  controlSide: ["left", "right", "center", "none"],
  lining: ["none", "privacy", "blackout", "interlining"],
  opacity: ["sheer", "light_filtering", "room_darkening", "blackout", "opaque"],
  trim: ["none", "band", "tape"],
  corniceValance: ["none", "cornice", "valance"],
};

export default function DesignStudioPage() {
  const [windows, setWindows] = useState<WindowRef[]>([]);
  const [fabrics, setFabrics] = useState<FabricRef[]>([]);
  const [hardware, setHardware] = useState<HardwareRef[]>([]);
  const [designs, setDesigns] = useState<DesignRef[]>([]);
  const [windowId, setWindowId] = useState(0);
  const [measurementVersionId, setMeasurement] = useState(0);
  const [fabricIds, setFabricIds] = useState<number[]>([]);
  const [hardwareIds, setHardwareIds] = useState<number[]>([]);
  const [combinationType, setCombo] = useState("drapery");
  const [status, setStatus] = useState("draft");
  const [config, setConfig] = useState({
    mountType: "outside",
    layerOrder: "single",
    panelCount: 2,
    split: "center",
    fullness: 2,
    stackDirection: "split",
    controlSide: "right",
    motor: false,
    lining: "privacy",
    opacity: "light_filtering",
    trim: "none",
    corniceValance: "none",
  });
  const [message, setMessage] = useState("");

  const load = async (id = windowId) => {
    const res = await fetch(`/api/v4/design-studio${id ? `?windowId=${id}` : ""}`, { cache: "no-store" });
    if (res.status === 401) {
      location.href = "/login";
      return;
    }
    const d = await res.json();
    setWindows(d.windows || []);
    setFabrics(d.fabrics || []);
    setHardware(d.hardware || []);
    setDesigns(d.designs || []);
  };

  useEffect(() => {
    const frame = requestAnimationFrame(() => void load(0));
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedWindow = windows.find((w) => w.id === windowId);
  const selectWindow = (id: number) => {
    setWindowId(id);
    const w = windows.find((x) => x.id === id);
    setMeasurement(w?.measurements[0]?.id || 0);
    void load(id);
  };
  const toggle = (list: number[], set: (v: number[]) => void, id: number) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const save = async () => {
    const r = await fetch("/api/v4/design-studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        windowId,
        measurementVersionId,
        fabricVersionIds: fabricIds,
        hardwarePartIds: hardwareIds,
        combinationType,
        status,
        configuration: config,
      }),
    });
    const d = await r.json();
    setMessage(r.ok ? `✓ 设计方案 V${d.design.version} 已保存` : d.error || "保存失败");
    if (r.ok) await load(windowId);
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · DESIGN STUDIO
            </div>
            <h1 className="mt-1 font-serif text-3xl">窗帘搭配设计中心 / Design Studio</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              将已批准的 1/16&quot; 测量版本、面料色卡与电机五金 SKU 组合成可追溯的正式设计版本。
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold">
            <Link href="/measure" className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34]">
              测量
            </Link>
            <Link href="/fabrics" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white">
              面料库
            </Link>
            <Link href="/hardware" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white">
              五金电机库
            </Link>
            <Link href="/erp" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white">
              ← ERP
            </Link>
          </nav>
        </header>

        <div className="grid items-start gap-5 lg:grid-cols-12">
          <aside className="space-y-2 rounded-2xl border border-[#ddd7ca] bg-white p-4 text-xs shadow-xs lg:col-span-3">
            <h2 className="font-serif text-lg text-[#143e34]">1 · 选择窗位 Window</h2>
            {windows.length === 0 && <p className="text-[#7c8a84]">暂无已批准测量的窗位。</p>}
            {windows.map((w) => (
              <button
                key={w.id}
                type="button"
                disabled={!w.measurements.length}
                onClick={() => selectWindow(w.id)}
                className={`block w-full rounded-xl border px-3.5 py-2.5 text-left transition ${
                  windowId === w.id
                    ? "border-[#143e34] bg-[#143e34] text-white"
                    : "border-[#e3eae6] bg-[#f8faf8] text-[#1a332b] hover:border-[#143e34]"
                } disabled:opacity-45`}
              >
                <div className="font-bold">{w.code}</div>
                <div className="mt-0.5 text-[11px] opacity-80">
                  {w.measurements.length ? `已批准 V${w.measurements[0].version}` : "待审批测量"}
                </div>
              </button>
            ))}
          </aside>

          <section className="space-y-5 rounded-2xl border border-[#ddd7ca] bg-white p-5 text-xs shadow-xs lg:col-span-6">
            <div>
              <h2 className="font-serif text-xl text-[#143e34]">2 · 款式与工艺配置</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="font-bold">
                  组合类型 Combination
                  <select
                    value={combinationType}
                    onChange={(e) => setCombo(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-2.5 py-2 font-normal"
                  >
                    {combos.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                {Object.entries(config).map(([k, v]) =>
                  typeof v === "boolean" ? (
                    <label key={k} className="flex items-center gap-2 self-end rounded-xl border border-[#e3eae6] bg-[#f8faf8] px-3 py-2 font-bold">
                      <input
                        type="checkbox"
                        checked={v}
                        onChange={(e) => setConfig({ ...config, [k]: e.target.checked })}
                      />
                      <span>{k === "motor" ? "电动电机 Motor" : k}</span>
                    </label>
                  ) : typeof v === "number" ? (
                    <label key={k} className="font-bold">
                      {k}
                      <input
                        type="number"
                        step={k === "fullness" ? 0.25 : 1}
                        value={v}
                        onChange={(e) => setConfig({ ...config, [k]: Number(e.target.value) })}
                        className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-2.5 py-2 font-normal"
                      />
                    </label>
                  ) : (
                    <label key={k} className="font-bold">
                      {k}
                      <select
                        value={v}
                        onChange={(e) => setConfig({ ...config, [k]: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-2.5 py-2 font-normal"
                      >
                        {(SELECT_OPTIONS[k] || []).map((x) => (
                          <option key={x} value={x}>
                            {x}
                          </option>
                        ))}
                      </select>
                    </label>
                  ),
                )}
              </div>
            </div>

            <div>
              <h3 className="font-serif text-lg text-[#143e34]">3 · 选择面料版本 ({fabricIds.length})</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {fabrics.map((f) => (
                  <button
                    key={f.versionId}
                    type="button"
                    onClick={() => toggle(fabricIds, setFabricIds, f.versionId)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      fabricIds.includes(f.versionId)
                        ? "border-[#143e34] bg-[#143e34] text-white"
                        : "border-[#e3eae6] bg-[#f8faf8] text-[#1a332b] hover:border-[#143e34]"
                    }`}
                  >
                    <div className="font-mono font-bold">{f.sku}</div>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      {f.nameZh} · {f.color}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-serif text-lg text-[#143e34]">4 · 选择电机 / 轨道 / 五金 ({hardwareIds.length})</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {hardware.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => toggle(hardwareIds, setHardwareIds, h.id)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      hardwareIds.includes(h.id)
                        ? "border-[#143e34] bg-[#143e34] text-white"
                        : "border-[#e3eae6] bg-[#f8faf8] text-[#1a332b] hover:border-[#143e34]"
                    }`}
                  >
                    <div className="font-mono font-bold">{h.sku}</div>
                    <div className="mt-0.5 text-[11px] opacity-80">
                      {h.category} · {h.nameZh}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-[#edf1ee] pt-4">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5 font-semibold"
              >
                {["draft", "internal_review", "customer_option", "selected", "approved", "superseded", "rejected"].map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!windowId || !measurementVersionId}
                onClick={() => void save()}
                className="flex-1 rounded-xl bg-[#143e34] px-5 py-2.5 font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
              >
                保存为新设计版本
              </button>
            </div>

            {message && (
              <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 font-semibold text-[#17603f]">
                {message}
              </div>
            )}
          </section>

          <aside className="rounded-2xl border border-[#ddd7ca] bg-white p-4 text-xs shadow-xs lg:col-span-3">
            <h2 className="font-serif text-lg text-[#143e34]">{selectedWindow?.code || "设计版本历史"}</h2>
            {designs.length === 0 ? (
              <p className="mt-3 text-[#7c8a84]">尚无已保存设计版本。</p>
            ) : (
              <div className="mt-3 divide-y divide-[#edf1ee]">
                {designs.map((d) => (
                  <article key={d.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[#143e34]">
                        V{d.version} · {d.combinationType}
                      </strong>
                      <span className="rounded-full bg-[#eef5f1] px-2 py-0.5 text-[10px] font-bold text-[#17603f]">
                        {d.status}
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] text-[#7c8a84]">{new Date(d.createdAt).toLocaleString()}</div>
                  </article>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
