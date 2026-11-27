"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type Category = { id: number; code: string; nameZh: string; nameEn: string };
type Product = {
  id: number;
  sku: string;
  productType: string;
  nameZh: string;
  nameEn: string;
  status: string;
  categoryNameZh: string;
  categoryNameEn: string;
  defaultUom: string;
};

const empty = { categoryId: "", sku: "", productType: "drapery", nameZh: "", nameEn: "", material: "", primary: "", secondary: "", tertiary: "" };

export default function CatalogPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState(empty);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("ALL");

  const load = async (query = q) => {
    const [c, p] = await Promise.all([
      fetch("/api/v4/catalog/categories", { cache: "no-store" }),
      fetch(`/api/v4/catalog/products?q=${encodeURIComponent(query)}`, { cache: "no-store" }),
    ]);
    if (c.status === 401 || p.status === 401) {
      location.href = "/login";
      return;
    }
    const cd = await c.json();
    const pd = await p.json();
    setCategories(cd.categories || []);
    setProducts(pd.products || []);
  };

  useEffect(() => {
    const id = setTimeout(() => {
      void load("");
    }, 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    if (catFilter === "ALL") return products;
    return products.filter((p) => p.categoryNameZh === catFilter || p.categoryNameEn === catFilter);
  }, [products, catFilter]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const shutter = form.productType === "shutter";
    const spec = shutter
      ? { material: form.material, panelConfiguration: form.primary, louverSize: form.secondary, frameType: form.tertiary }
      : { blindType: form.primary, material: form.material, orientation: "horizontal", slatOrVaneSize: form.secondary, liftType: "cordless", tiltType: form.tertiary };
    try {
      const response = await fetch("/api/v4/catalog/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, categoryId: Number(form.categoryId), spec }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "建立失败");
      setForm(empty);
      setCreating(false);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "建立失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · PRODUCT CATALOG
            </div>
            <h1 className="mt-1 font-serif text-3xl">产品与 SKU 主档中心 ({products.length})</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              统一管理布艺窗帘、Z 系列罗马帘、卷帘、斑马帘、蜂巢帘、窗帘盒与五金产品目录。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="rounded-lg bg-[#d6aa58] px-4 py-2 text-xs font-bold text-[#143e34] hover:bg-[#e5bc6f]"
          >
            {creating ? "收起表单" : "+ 新建产品 SKU"}
          </button>
        </header>

        {creating && (
          <form onSubmit={submit} className="rounded-2xl border border-[#c9d8d1] bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl text-[#143e34]">新增产品主档草稿</h2>
            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
              <label className="font-bold">
                所属品类 *
                <select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal">
                  <option value="">请选择品类...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameZh} / {c.nameEn}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-bold">
                产品类型
                <select value={form.productType} onChange={(e) => setForm({ ...form, productType: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal">
                  <option value="drapery">Drapery / 布艺</option>
                  <option value="shade">Shade / 窗帘卷帘</option>
                  <option value="blind">Blind / 百叶</option>
                  <option value="shutter">Shutter / 实木百叶</option>
                  <option value="hardware">Hardware / 轨道杆</option>
                  <option value="service">Service / 安装服务</option>
                </select>
              </label>
              <label className="font-bold">
                产品 SKU *
                <input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })} placeholder="BRN-..." className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
              </label>
              <label className="font-bold">
                中文名称 *
                <input required value={form.nameZh} onChange={(e) => setForm({ ...form, nameZh: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
              </label>
              <label className="font-bold">
                英文名称 *
                <input required value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
              </label>
              <label className="font-bold">
                主要材质
                <input required={form.productType === "shutter" || form.productType === "blind"} value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
              </label>
              {(form.productType === "shutter" || form.productType === "blind") && (
                <>
                  <label className="font-bold">
                    {form.productType === "shutter" ? "Panel 配置 *" : "Blind 类型 *"}
                    <input required value={form.primary} onChange={(e) => setForm({ ...form, primary: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
                  </label>
                  <label className="font-bold">
                    {form.productType === "shutter" ? "Louver 尺寸 *" : "叶片尺寸 *"}
                    <input required value={form.secondary} onChange={(e) => setForm({ ...form, secondary: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
                  </label>
                  <label className="font-bold">
                    {form.productType === "shutter" ? "Frame 类型 *" : "调光方式 *"}
                    <input required value={form.tertiary} onChange={(e) => setForm({ ...form, tertiary: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
                  </label>
                </>
              )}
            </div>
            {error && <div className="mt-3 rounded-xl bg-[#fff0ec] p-3 text-xs font-semibold text-[#95392e]">{error}</div>}
            <div className="mt-4 flex justify-end">
              <button disabled={saving} className="rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white">
                {saving ? "保存中…" : "保存产品主档"}
              </button>
            </div>
          </form>
        )}

        {/* Category Filter Pills + Search */}
        <section className="rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setCatFilter("ALL")}
                className={`rounded-full px-3 py-1 ${catFilter === "ALL" ? "bg-[#143e34] text-white" : "border border-[#d6ddd9] text-[#45564f]"}`}
              >
                全部品类 ({products.length})
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCatFilter(c.nameZh)}
                  className={`rounded-full px-3 py-1 ${catFilter === c.nameZh ? "bg-[#143e34] text-white" : "border border-[#d6ddd9] text-[#45564f]"}`}
                >
                  {c.nameZh}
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
                placeholder="搜索 SKU 或中英文名..."
                className="rounded-xl border border-[#cfd7d2] px-3 py-1.5 text-xs"
              />
              <button type="submit" className="rounded-xl bg-[#143e34] px-3.5 py-1.5 text-xs font-bold text-white">
                搜索
              </button>
            </form>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e8e5de] bg-[#f8faf8] text-[10px] uppercase text-[#6b7a74]">
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">产品中英文名称</th>
                  <th className="px-4 py-3">所属品类</th>
                  <th className="px-4 py-3">类型 / 单位</th>
                  <th className="px-4 py-3">状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#f6faf7]">
                    <td className="px-4 py-3 font-mono font-bold text-[#143e34]">{p.sku}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#143e34]">{p.nameZh}</div>
                      <div className="text-[11px] text-[#6b7a74]">{p.nameEn}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{p.categoryNameZh}</div>
                      <div className="text-[11px] text-[#7c8a84]">{p.categoryNameEn}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      {p.productType} · {p.defaultUom}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          p.status === "active" ? "bg-[#e4f3eb] text-[#17603f]" : "bg-[#fff1d7] text-[#8a5a00]"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && <div className="p-8 text-center text-xs text-[#77837d]">暂无匹配产品</div>}
          </div>
        </section>
      </div>
    </main>
  );
}
