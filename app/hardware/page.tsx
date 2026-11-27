"use client";

import { FormEvent, useEffect, useState } from "react";

type Part = {
  id: number;
  sku: string;
  category: string;
  status: string;
  version: number;
  nameEn: string;
  nameZh: string;
  brand: string;
  finishColor: string;
  capacity: number | null;
  motorProtocol: string;
  voltage: string;
  leadTimeDays: number;
  supplierCost?: number;
  salesReferencePrice?: number;
  currency: string;
  productCompatibility: string[];
};

const cats = ["motor", "track", "rod", "controller", "remote", "bracket", "finial", "ring", "hook", "carrier", "power_supply", "accessory"];
const makeInitial = () => ({
  sku: "",
  category: "motor",
  nameEn: "",
  nameZh: "",
  brand: "AOK",
  supplier: "AOK China",
  dimensions: "",
  finishColor: "White",
  capacity: "",
  clearanceSixteenths: "0",
  packQuantity: "1",
  unit: "each",
  installationNotes: "",
  motorProtocol: "RF 433MHz",
  voltage: "12V DC",
  controlCompatibility: "remote, alexa",
  productCompatibility: "roller_shade, zebra_shade",
  supplierCost: "",
  salesReferencePrice: "",
  currency: "USD",
  effectiveFrom: new Date().toISOString().slice(0, 10),
  effectiveTo: "",
  leadTimeDays: "7",
  status: "active",
});

export default function HardwarePage() {
  const [parts, setParts] = useState<Part[]>([]);
  const [form, setForm] = useState(makeInitial);
  const [show, setShow] = useState(false);
  const [manage, setManage] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [issues, setIssues] = useState<string[]>([]);
  const [message, setMessage] = useState("");

  const load = async () => {
    const r = await fetch("/api/v4/hardware", { cache: "no-store" });
    if (r.status === 401) {
      location.href = "/login";
      return;
    }
    const d = await r.json();
    setParts(d.parts || []);
    setManage(Boolean(d.capabilities?.manage));
  };

  useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/v4/hardware", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        capacity: form.capacity ? +form.capacity : null,
        supplierCost: form.supplierCost ? +form.supplierCost : null,
        salesReferencePrice: form.salesReferencePrice ? +form.salesReferencePrice : null,
      }),
    });
    const d = await r.json();
    if (!r.ok) {
      setMessage(d.error || "保存失败");
      return;
    }
    setShow(false);
    setForm(makeInitial());
    setMessage(`已保存五金配件 ${form.sku}`);
    await load();
  };

  const check = async () => {
    const d = await (
      await fetch("/api/v4/hardware/compatibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partIds: selected }),
      })
    ).json();
    setIssues(d.issues || []);
    setMessage(d.compatible ? "✓ 配件组合兼容，可用于正式生产与安装" : "⛔ 检测到不兼容组合，已阻止");
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · HARDWARE &amp; MOTORS
            </div>
            <h1 className="mt-1 font-serif text-3xl">电机、轨道与五金配件库 ({parts.length})</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              管理奥科 AOK / 诺沃 NOVO 智能电机、蛇形轨道、艺术罗马杆与智能网关，支持一键校验电机/控制器兼容性。
            </p>
          </div>
          {manage && (
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="rounded-lg bg-[#d6aa58] px-4 py-2 text-xs font-bold text-[#143e34] hover:bg-[#e5bc6f]"
            >
              {show ? "收起表单" : "+ 新增五金 / 电机"}
            </button>
          )}
        </header>

        {show && (
          <form onSubmit={submit} className="rounded-2xl border border-[#c9d8d1] bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl text-[#143e34]">新增电机 / 五金版本</h2>
            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-4">
              {(
                [
                  ["sku", "SKU *"],
                  ["nameZh", "中文名称 *"],
                  ["nameEn", "英文名称 *"],
                  ["brand", "品牌"],
                  ["finishColor", "颜色/工艺"],
                  ["motorProtocol", "通信协议 (RF / Matter)"],
                  ["voltage", "电压 (12V / 5V)"],
                  ["supplierCost", "采购成本 (USD)"],
                  ["salesReferencePrice", "参考零售价 (USD)"],
                  ["leadTimeDays", "交期 (天)"],
                  ["effectiveFrom", "生效日期 *"],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className="font-bold">
                  {l}
                  <input
                    required={l.includes("*")}
                    type={k === "effectiveFrom" ? "date" : "text"}
                    value={form[k]}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                  />
                </label>
              ))}
              <label className="font-bold">
                配件分类
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal">
                  {cats.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-4 flex justify-end">
              <button className="rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white">保存五金版本</button>
            </div>
          </form>
        )}

        <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f8faf8] p-3.5 text-xs">
            <div>
              <strong className="text-[#143e34]">智能兼容性校验器：</strong>
              <span className="text-[#64736c]">勾选 2 个及以上电机/网关/轨道配件后点击校验</span>
            </div>
            <button
              type="button"
              disabled={selected.length < 2}
              onClick={() => void check()}
              className="rounded-lg bg-[#143e34] px-4 py-2 font-bold text-white disabled:opacity-40"
            >
              校验已选组合 ({selected.length})
            </button>
          </div>

          {message && (
            <div className={`mt-3 rounded-xl p-3 text-xs font-semibold ${issues.length ? "bg-[#fff0ec] text-[#963c31]" : "bg-[#e5f3eb] text-[#17603f]"}`}>
              <div>{message}</div>
              {issues.map((i) => (
                <div key={i} className="mt-1">• {i}</div>
              ))}
            </div>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {parts.map((p) => (
              <article
                key={p.id}
                className={`rounded-2xl border p-4 text-xs transition ${
                  selected.includes(p.id) ? "border-[#143e34] bg-[#f2f7f4] ring-1 ring-[#143e34]" : "border-[#e3ded3] bg-[#faf8f4]"
                }`}
              >
                <label className="flex cursor-pointer items-center justify-between">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selected.includes(p.id)}
                      onChange={(e) => setSelected(e.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id))}
                    />
                    <span className="font-mono font-bold text-[#9b7630]">{p.sku}</span>
                  </span>
                  <span className="rounded-full bg-[#e8f2ee] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#1b5a47]">{p.category}</span>
                </label>
                <h2 className="mt-2 font-bold text-[#143e34]">{p.nameZh}</h2>
                <div className="text-[11px] text-[#64736c]">{p.nameEn}</div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
                  {p.brand && <span className="rounded bg-white px-2 py-0.5 font-semibold text-[#143e34]">{p.brand}</span>}
                  {p.motorProtocol && <span className="rounded bg-[#ede8fb] px-2 py-0.5 font-bold text-[#52309b]">{p.motorProtocol}</span>}
                  {p.voltage && <span className="rounded bg-[#fdf4df] px-2 py-0.5 font-bold text-[#8c6115]">{p.voltage}</span>}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[#e5e0d5] pt-2 text-[11px]">
                  <span className="text-[#64736c]">交期 {p.leadTimeDays} 天 · {p.finishColor || "标准"}</span>
                  <span className="font-bold text-[#143e34]">
                    {p.salesReferencePrice != null ? `$${p.salesReferencePrice}` : ""}
                    {p.supplierCost != null ? ` (成本 $${p.supplierCost})` : ""}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
