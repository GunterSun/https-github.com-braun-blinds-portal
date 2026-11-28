"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Value = { fieldKey: string; wholeInches: number; fractionSixteenths: number };
type Version = {
  id: number;
  version: number;
  productType: string;
  mountType: string;
  controlSide: string;
  status: string;
  values: Value[];
  mediaCount: number;
  notes: string;
  obstacleNotes: string;
};
type Win = { id: number; code: string; versions: Version[] };
type Room = { id: number; name: string; windows: Win[] };
type Property = { id: number; name: string; address: string; rooms: Room[] };

const f = (v: Value) => (v.fractionSixteenths ? `${v.wholeInches} ${v.fractionSixteenths}/16"` : `${v.wholeInches}"`);

const field: Record<string, string> = {
  width_left: "左宽 / Width L",
  width_center: "中宽 / Width C",
  width_right: "右宽 / Width R",
  height_left: "左高 / Height L",
  height_center: "中高 / Height C",
  height_right: "右高 / Height R",
  depth: "深度 / Depth",
  ceiling_height: "天花高度 / Ceiling",
  sill_height: "窗台高度 / Sill",
  floor_clearance: "离地 / Floor clearance",
  handle_projection: "把手突出 / Handle projection",
  return_left: "左回位 / Left return",
  return_right: "右回位 / Right return",
  overlap_left: "左重叠 / Left overlap",
  overlap_right: "右重叠 / Right overlap",
  stack_back_left: "左收帘 / Left stack",
  stack_back_right: "右收帘 / Right stack",
};

export default function ManufacturingDrawingPage() {
  const [ps, setPs] = useState<Property[]>([]);
  const [pid, setPid] = useState(0);
  const [rid, setRid] = useState(0);
  const [wid, setWid] = useState(0);
  const [vid, setVid] = useState(0);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [fabric, setFabric] = useState("");
  const [productCode, setProductCode] = useState("");
  const [qty, setQty] = useState(1);
  const [direction, setDirection] = useState("standard");
  const [seam, setSeam] = useState("none");
  const [lining, setLining] = useState("privacy");
  const [hardware, setHardware] = useState("");
  const [motor, setMotor] = useState("");
  const [special, setSpecial] = useState("");

  useEffect(() => {
    fetch("/api/v4/measure/workspace", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) {
          location.href = "/login";
          return;
        }
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setPs(d.properties || []);
      })
      .catch((e) => setMessage(e instanceof Error ? e.message : "无法加载 / Unable to load"));
  }, []);

  const propertyId = ps.some((x) => x.id === pid) ? pid : ps[0]?.id || 0;
  const p = ps.find((x) => x.id === propertyId);
  const rooms = p?.rooms || [];
  const roomId = rooms.some((x) => x.id === rid) ? rid : rooms[0]?.id || 0;
  const r = rooms.find((x) => x.id === roomId);
  const windows = r?.windows || [];
  const windowId = windows.some((x) => x.id === wid) ? wid : windows[0]?.id || 0;
  const w = windows.find((x) => x.id === windowId);
  const versions = w?.versions || [];
  const versionId = versions.some((x) => x.id === vid) ? vid : versions[0]?.id || 0;
  const v = versions.find((x) => x.id === versionId);
  const [generated] = useState(() => new Date().toLocaleString());

  const saveDraft = async () => {
    if (!w || !v) {
      setMessage("必须选择真实窗位和测量版本 / Real Window and Measurement Version required");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/v4/manufacturing-drawings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          windowId: w.id,
          measurementVersionId: v.id,
          fabricCode: fabric,
          productCode,
          quantity: qty,
          direction,
          seam,
          lining,
          hardware,
          motor,
          specialInstructions: special,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "保存失败 / Save failed");
      setMessage(`✓ 加工图草稿 V${d.drawing?.version || ""} 已保存 / Manufacturing Drawing Draft saved`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "保存失败 / Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] print:bg-white print:p-0 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm print:border print:border-[#bbb] print:bg-white print:text-[#143e34]">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · WINDOW-LINKED FACTORY DRAWING
            </div>
            <h1 className="mt-1 font-serif text-3xl">双语工厂加工制作图纸 / Manufacturing Drawing</h1>
            <p className="mt-1 text-xs text-[#cde0d8] print:text-[#555]">
              直连精确窗位与 1/16&quot; 测量版本；广州工厂加工与南加州安装全程共享同一 Window ID。
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34] hover:bg-[#e5be6d]"
            >
              🖨 打印 / 保存 PDF
            </button>
            <Link href="/manufacturing-drawing-admin" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white">
              审批与分厂
            </Link>
            <Link href="/measure" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white">
              测量
            </Link>
            <Link href="/erp" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white">
              ← ERP
            </Link>
          </nav>
        </header>

        {message && (
          <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 text-xs font-semibold text-[#17603f] print:hidden">
            {message}
          </div>
        )}

        <section className="grid gap-3 rounded-2xl border border-[#ddd7ca] bg-white p-5 text-xs shadow-xs print:hidden sm:grid-cols-2 lg:grid-cols-4">
          <label className="font-bold">
            房屋 / 项目 (Property)
            <select
              value={propertyId}
              onChange={(e) => {
                setPid(+e.target.value);
                setRid(0);
                setWid(0);
                setVid(0);
              }}
              className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
            >
              {ps.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label className="font-bold">
            房间 (Room)
            <select
              value={roomId}
              onChange={(e) => {
                setRid(+e.target.value);
                setWid(0);
                setVid(0);
              }}
              className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
            >
              {rooms.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <label className="font-bold">
            窗位 (Window)
            <select
              value={windowId}
              onChange={(e) => {
                setWid(+e.target.value);
                setVid(0);
              }}
              className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
            >
              {windows.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.code}
                </option>
              ))}
            </select>
          </label>
          <label className="font-bold">
            测量版本 (Version)
            <select
              value={versionId}
              onChange={(e) => setVid(+e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
            >
              {versions.map((x) => (
                <option key={x.id} value={x.id}>
                  V{x.version} · {x.status}
                </option>
              ))}
            </select>
          </label>
        </section>

        {v ? (
          <>
            <section className="grid gap-3 rounded-2xl border border-[#ddd7ca] bg-white p-5 text-xs shadow-xs sm:grid-cols-5">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#7a8780]">项目 / Project</div>
                <div className="mt-0.5 text-sm font-bold text-[#143e34]">{p?.name}</div>
                <div className="text-[11px] text-[#6d7b75]">{p?.address || "—"}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#7a8780]">房间 / Room</div>
                <div className="mt-0.5 text-sm font-bold text-[#143e34]">{r?.name}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#7a8780]">窗位 / Window</div>
                <div className="mt-0.5 text-sm font-bold text-[#143e34]">{w?.code}</div>
                <div className="font-mono text-[11px] text-[#6d7b75]">ID #{w?.id}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#7a8780]">测量版本 / Measure</div>
                <div className="mt-0.5 text-sm font-bold text-[#143e34]">V{v.version}</div>
                <div className="text-[11px] text-[#6d7b75]">{v.status}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#7a8780]">生成时间 / Generated</div>
                <div className="mt-0.5 font-semibold text-[#143e34]">{generated}</div>
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-[#ddd7ca] bg-white p-6 shadow-xs">
              <h2 className="font-serif text-xl text-[#143e34]">现场实测尺寸 / Field Measurement</h2>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {v.values.map((x) => (
                  <div key={x.fieldKey} className="rounded-xl bg-[#eef4f0] px-3.5 py-2.5">
                    <div className="text-[10px] text-[#5e6e67]">{field[x.fieldKey] || x.fieldKey}</div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-[#143e34]">{f(x)}</div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-4 border-t border-[#edf1ee] pt-3 text-xs">
                <span>产品 / Product: <strong className="text-[#143e34]">{v.productType}</strong></span>
                <span>安装 / Mount: <strong className="text-[#143e34]">{v.mountType}</strong></span>
                <span>控制侧 / Control: <strong className="text-[#143e34]">{v.controlSide}</strong></span>
                <span>现场照片 / Photos: <strong className="text-[#143e34]">{v.mediaCount || 0}</strong></span>
              </div>
              {(v.obstacleNotes || v.notes) && (
                <p className="rounded-xl bg-[#f8faf8] p-3 text-xs text-[#45564f]">
                  <strong>现场备注 / Site notes:</strong> {v.obstacleNotes} {v.notes}
                </p>
              )}
            </section>

            <section className="space-y-4 rounded-2xl border border-[#ddd7ca] bg-white p-6 text-xs shadow-xs">
              <h2 className="font-serif text-xl text-[#143e34]">广州工厂生产加工要求 / Production Requirements</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="font-bold">
                  面料代码 + 级别 / Fabric &amp; Grade
                  <input
                    value={fabric}
                    onChange={(e) => setFabric(e.target.value)}
                    placeholder="如 BZM22 [Grade C]"
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                  />
                </label>
                <label className="font-bold">
                  产品代码 / Product Code
                  <input
                    value={productCode}
                    onChange={(e) => setProductCode(e.target.value)}
                    placeholder="如 DRP-RF / ROM-BK"
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                  />
                </label>
                <label className="font-bold">
                  数量 / Quantity
                  <input
                    type="number"
                    min="1"
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, +e.target.value || 1))}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                  />
                </label>
                <label className="font-bold">
                  面料裁向 / Direction
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
                  >
                    <option value="standard">标准 / Standard</option>
                    <option value="reverse">反向 / Reverse</option>
                    <option value="railroad">横裁 / Railroad</option>
                  </select>
                </label>
                <label className="font-bold">
                  拼接 / Seam
                  <select
                    value={seam}
                    onChange={(e) => setSeam(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
                  >
                    <option value="none">无 / None</option>
                    <option value="center">中拼 / Center seam</option>
                    <option value="balanced">对称拼接 / Balanced seams</option>
                  </select>
                </label>
                <label className="font-bold">
                  衬布选项 / Lining
                  <select
                    value={lining}
                    onChange={(e) => setLining(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
                  >
                    <option value="none">无衬布 / Unlined</option>
                    <option value="privacy">透光防晒衬 / Privacy Lining</option>
                    <option value="blackout">全遮光衬 / Blackout Lining</option>
                    <option value="thermal">加厚隔热三层衬 / Thermal Interlining</option>
                    <option value="standard">标准衬布 / Standard Liner</option>
                  </select>
                </label>
                <label className="font-bold">
                  轨道 / 杆 / 五金 / Track &amp; Rod
                  <input
                    value={hardware}
                    onChange={(e) => setHardware(e.target.value)}
                    placeholder="如 手动杆 / 电动轨道 / 拼接件"
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                  />
                </label>
                <label className="font-bold">
                  电机 / 遥控器 / 频道 / Hub
                  <input
                    value={motor}
                    onChange={(e) => setMotor(e.target.value)}
                    placeholder="如 AOK 电机 · 15CH · CH-1 · AC520 Hub"
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                  />
                </label>
                <label className="font-bold sm:col-span-2 lg:col-span-4">
                  特殊加工说明 / Special Manufacturing Instructions
                  <textarea
                    rows={3}
                    value={special}
                    onChange={(e) => setSpecial(e.target.value)}
                    placeholder="褶型、包边、拼接位置、避障、下拉手柄数量、工期要求等..."
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 font-normal"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#eef4f0] p-3.5 print:hidden">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveDraft()}
                  className="rounded-xl bg-[#143e34] px-5 py-2.5 font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
                >
                  {saving ? "保存中… / Saving…" : "保存加工图草稿 / Save Manufacturing Draft"}
                </button>
                <span className="text-[11px] text-[#45564f]">
                  保存后会生成新的 Drawing Version，随后在「审批与分厂」页批准并分配给广州工厂。
                </span>
              </div>
            </section>

            <section className="rounded-2xl border-2 border-[#d6aa58] bg-[#fffaf0] p-5 text-xs">
              <strong className="text-sm text-[#6e5114]">⚠ 生产防错核对 / Production Verification</strong>
              <p className="mt-1 leading-relaxed text-[#5c481c]">
                加工前必须核对 Window ID #{w?.id}、{w?.code}、Measurement V{v.version} 与现场照片。严禁从其他窗位复制尺寸直接裁剪。<br />
                Before production, verify Window ID #{w?.id}, {w?.code}, Measurement V{v.version}, and site photos. Never manufacture from dimensions copied from another window.
              </p>
            </section>
          </>
        ) : (
          <section className="rounded-2xl border border-[#ddd7ca] bg-white p-12 text-center text-sm text-[#64736c]">
            该窗位尚无测量版本，暂无法生成加工图。请先前往 <Link href="/measure" className="font-bold text-[#143e34] underline">智能测量中心</Link> 录入尺寸。
          </section>
        )}
      </div>
    </main>
  );
}
