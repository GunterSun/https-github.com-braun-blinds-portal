"use client";

import { FormEvent, useEffect, useState } from "react";
import { formatSixteenths } from "@/lib/measurement-sixteenths";
import { FABRIC_PRICE_GRADES } from "@/lib/us-storefront-catalog";

type Fabric = {
  id: number;
  sku: string;
  status: string;
  version: number;
  nameEn: string;
  nameZh: string;
  color: string;
  collection: string;
  brand: string;
  supplier: string;
  composition: string;
  usableWidthSixteenths: number;
  patternRepeatSixteenths: number;
  direction: string;
  railroadable: boolean;
  opacityClass: string;
  currency: string;
  supplierCost?: number;
  sellingPriceReference?: number;
  swatchUrl: string;
  recommendedFamilies: string[];
  restrictions: string[];
};

const makeInitial = () => ({
  sku: "",
  priceGrade: "",
  nameEn: "",
  nameZh: "",
  aliases: "",
  collection: "",
  brand: "Braun",
  supplier: "Guangzhou Zhenp",
  description: "",
  color: "",
  pattern: "",
  composition: "100% Polyester",
  weightGsm: "",
  usableWidthSixteenths: "1760",
  direction: "up_the_roll",
  railroadable: false,
  patternRepeatSixteenths: "0",
  matchType: "none",
  opacityClass: "light_filtering",
  recommendedFamilies: "drapery, roman_shade",
  restrictions: "",
  swatchUrl: "",
  sourceFileUrl: "",
  supplierCost: "",
  sellingPriceReference: "",
  currency: "USD",
  effectiveFrom: new Date().toISOString().slice(0, 10),
  effectiveTo: "",
  status: "active",
});

export default function FabricsPage() {
  const [items, setItems] = useState<Fabric[]>([]);
  const [form, setForm] = useState(makeInitial);
  const [show, setShow] = useState(false);
  const [manage, setManage] = useState(false);
  const [q, setQ] = useState("");
  const [opacityFilter, setOpacityFilter] = useState("ALL");
  const [preview, setPreview] = useState<Fabric | null>(null);
  const [message, setMessage] = useState("");

  const load = async (query = q) => {
    const r = await fetch(`/api/v4/fabrics?q=${encodeURIComponent(query)}`, { cache: "no-store" });
    if (r.status === 401) {
      location.href = "/login";
      return;
    }
    const d = await r.json();
    setItems(d.fabrics || []);
    setManage(Boolean(d.capabilities?.manage));
  };

  useEffect(() => {
    const id = setTimeout(() => {
      void load("");
    }, 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const gradeTag = form.priceGrade.trim().toUpperCase();
    const collectionWithGrade = gradeTag
      ? [form.collection.trim(), `Grade ${gradeTag}`].filter(Boolean).join(" · ")
      : form.collection.trim();
    const r = await fetch("/api/v4/fabrics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        collection: collectionWithGrade,
        usableWidthSixteenths: Number(form.usableWidthSixteenths),
        patternRepeatSixteenths: Number(form.patternRepeatSixteenths),
        weightGsm: form.weightGsm ? Number(form.weightGsm) : null,
        supplierCost: form.supplierCost ? Number(form.supplierCost) : null,
        sellingPriceReference: form.sellingPriceReference ? Number(form.sellingPriceReference) : null,
      }),
    });
    const d = await r.json();
    if (!r.ok) {
      setMessage(d.error || "保存失败");
      return;
    }
    setMessage(`已保存面料 ${form.sku} V${d.version}`);
    setForm(makeInitial());
    setShow(false);
    await load();
  };

  const visible = opacityFilter === "ALL" ? items : items.filter((f) => f.opacityClass === opacityFilter);

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · FABRIC LIBRARY
            </div>
            <h1 className="mt-1 font-serif text-3xl">云端面料主数据库 · Fabrics ({items.length})</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              权威面料 SKU、门幅、遮光等级、实拍高清色卡与供应商成本管理。点击色卡可放大查看真实肌理。
            </p>
          </div>
          {manage && (
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="rounded-lg bg-[#d6aa58] px-4 py-2 text-xs font-bold text-[#143e34] hover:bg-[#e5bc6f]"
            >
              {show ? "收起表单" : "+ 新增面料版本"}
            </button>
          )}
        </header>

        {show && (
          <form onSubmit={submit} className="rounded-2xl border border-[#c9d8d1] bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl text-[#143e34]">新增权威面料版本</h2>
            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-4">
              {(
                [
                  ["sku", "面料型号 SKU（可手动填写）*"],
                  ["nameZh", "中文名称 *"],
                  ["nameEn", "英文名称 *"],
                  ["color", "颜色 *"],
                  ["collection", "所属系列"],
                  ["supplier", "供应商"],
                  ["composition", "面料成分"],
                  ["usableWidthSixteenths", "可用门幅 (1/16\") *"],
                  ["swatchUrl", "色卡图片路径 (/media/...)"],
                  ["supplierCost", "工厂采购价 (USD，可手填)"],
                  ["sellingPriceReference", "参考零售价 (USD，可手填)"],
                  ["effectiveFrom", "生效日期 *"],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className="font-bold">
                  {l}
                  <input
                    required={l.includes("*")}
                    type={k === "effectiveFrom" ? "date" : "text"}
                    value={String(form[k])}
                    onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                  />
                </label>
              ))}
              <label className="font-bold">
                定位级别 (A–N 可选/手填)
                <input
                  list="fabrics-grade-list"
                  value={form.priceGrade}
                  onChange={(e) => setForm({ ...form, priceGrade: e.target.value.toUpperCase() })}
                  placeholder="A, B, C ... N"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-mono font-normal"
                />
                <datalist id="fabrics-grade-list">
                  {FABRIC_PRICE_GRADES.map((g) => (
                    <option key={g.grade} value={g.grade}>
                      {g.labelZh}
                    </option>
                  ))}
                </datalist>
              </label>
              <label className="font-bold">
                遮光等级
                <select value={form.opacityClass} onChange={(e) => setForm({ ...form, opacityClass: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal">
                  {["sheer", "light_filtering", "dimout", "room_darkening", "blackout"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-4 flex justify-end">
              <button className="rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white">保存面料版本</button>
            </div>
          </form>
        )}

        <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
              {[
                ["ALL", `全部 (${items.length})`],
                ["blackout", "全遮光 Blackout"],
                ["dimout", "高遮光 Dimout"],
                ["light_filtering", "柔光 Light Filtering"],
                ["sheer", "透景纱 Sheer"],
              ].map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setOpacityFilter(k)}
                  className={`rounded-full px-3 py-1 ${opacityFilter === k ? "bg-[#143e34] text-white" : "border border-[#d6ddd9] text-[#45564f]"}`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void load();
              }}
              className="flex gap-2"
            >
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="搜索色号、名称或颜色..."
                className="rounded-xl border border-[#cfd7d2] px-3 py-1.5 text-xs"
              />
              <button type="submit" className="rounded-xl bg-[#143e34] px-3.5 py-1.5 text-xs font-bold text-white">
                搜索
              </button>
            </form>
          </div>

          {message && <div className="mt-3 rounded-xl bg-[#eef5f1] px-4 py-2 text-xs font-semibold text-[#17603f]">{message}</div>}

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((f) => (
              <article key={f.id} className="flex gap-4 rounded-2xl border border-[#e3ded3] bg-[#faf8f4] p-4 transition hover:border-[#143e34]">
                <button
                  type="button"
                  onClick={() => setPreview(f)}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-black/10 bg-[#eae5da]"
                >
                  {f.swatchUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={f.swatchUrl} alt={f.nameEn} className="h-full w-full object-cover transition hover:scale-110" />
                  ) : (
                    <span className="text-xs font-bold text-[#64736c]">{f.color}</span>
                  )}
                </button>
                <div className="min-w-0 flex-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#9b7630]">{f.sku} · V{f.version}</span>
                    <span className="rounded-full bg-[#e8f2ee] px-2 py-0.5 text-[10px] font-bold text-[#1b5a47]">{f.opacityClass}</span>
                  </div>
                  <h2 className="mt-1 truncate font-bold text-[#143e34]">{f.nameZh}</h2>
                  <div className="truncate text-[11px] text-[#64736c]">{f.nameEn}</div>
                  <div className="mt-2 grid grid-cols-2 gap-1 border-t border-[#e5e0d5] pt-2 text-[11px] text-[#55665f]">
                    <div>门幅: {formatSixteenths(f.usableWidthSixteenths)}</div>
                    <div>系列: {f.collection || "—"}</div>
                    {f.sellingPriceReference != null && <div className="font-bold text-[#143e34]">参考价: ${f.sellingPriceReference}</div>}
                    {f.supplierCost != null && <div>采购价: ${f.supplierCost}</div>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setPreview(null)}>
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {preview.swatchUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={preview.swatchUrl} alt={preview.nameEn} className="h-72 w-full object-cover" />
            )}
            <div className="p-5 text-xs">
              <div className="font-mono font-bold text-[#9b7630]">{preview.sku} · {preview.collection}</div>
              <div className="mt-1 font-serif text-xl text-[#143e34]">{preview.nameZh}</div>
              <div className="text-[#64736c]">{preview.nameEn} · {preview.composition}</div>
              <div className="mt-4 flex justify-end">
                <button type="button" onClick={() => setPreview(null)} className="rounded-lg bg-[#143e34] px-4 py-2 font-bold text-white">
                  关闭
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
