"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type LogisticsCompany = {
  id: number;
  companyCode: string;
  name: string;
  englishName: string;
  region: "china" | "us" | "cross_border" | string;
  serviceModes: string;
  contactName: string;
  phone: string;
  wechat: string;
  email: string;
  accountNumber: string;
  trackingUrlTemplate: string;
  defaultCurrency: string;
  defaultTransitDays: string;
  warehouseAddress: string;
  billingInfo: string;
  notes: string;
  status: string;
  createdAt: string;
};

const EMPTY_FORM = {
  companyCode: "",
  name: "",
  englishName: "",
  region: "china",
  serviceModes: "",
  contactName: "",
  phone: "",
  wechat: "",
  email: "",
  accountNumber: "",
  trackingUrlTemplate: "",
  defaultCurrency: "CNY",
  defaultTransitDays: "5–8 天空运 / 25–35 天海运",
  warehouseAddress: "",
  billingInfo: "",
  notes: "",
};

const SERVICE_CHIPS = [
  "空运快递 (DHL/UPS/FedEx)",
  "空运双清包税 (Air DDP)",
  "海运美森快船 (Matson Ocean)",
  "海运拼箱双清 (Ocean LCL)",
  "美国本土快递 (US Ground/Air)",
  "美国卡车零担 (US LTL Freight)",
  "南加州同城专车配送",
];

const REGION_META: Record<string, { label: string; badge: string }> = {
  china: { label: "🇨🇳 中国物流 / 货代", badge: "bg-[#fdeee9] text-[#a53b2a]" },
  us: { label: "🇺🇸 美国物流 / 本地派送", badge: "bg-[#e7f1fb] text-[#1c5286]" },
  cross_border: { label: "🌏 中美跨境双清专线", badge: "bg-[#fdf4df] text-[#8c6115]" },
};

export default function LogisticsCompaniesPage() {
  const [rows, setRows] = useState<LogisticsCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [regionFilter, setRegionFilter] = useState<"all" | "china" | "us" | "cross_border">("all");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v4/logistics-companies", { cache: "no-store" });
      if (res.status === 401) {
        location.href = "/login";
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "加载物流公司档案失败");
      setRows(data.companies || []);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(frame);
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((c) => {
      if (regionFilter !== "all" && c.region !== regionFilter) return false;
      if (!q) return true;
      return `${c.companyCode} ${c.name} ${c.englishName} ${c.serviceModes} ${c.contactName} ${c.phone} ${c.wechat} ${c.accountNumber}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, regionFilter, search]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      china: rows.filter((r) => r.region === "china").length,
      us: rows.filter((r) => r.region === "us").length,
      cross_border: rows.filter((r) => r.region === "cross_border").length,
    }),
    [rows],
  );

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || saving) return;
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/v4/logistics-companies", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存失败");
      setMessage(
        editingId
          ? `✓ 物流公司「${data.company?.name}」档案已更新`
          : `✓ 新物流公司「${data.company?.name}」已建档并同步至云端 D1`,
      );
      resetForm();
      await load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (c: LogisticsCompany) => {
    const nextStatus = c.status === "active" ? "inactive" : "active";
    const res = await fetch("/api/v4/logistics-companies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, status: nextStatus }),
    });
    if (res.ok) {
      setMessage(`✓ 物流公司「${c.name}」已设为 ${nextStatus === "active" ? "合作中" : "停用"}`);
      await load();
    }
  };

  const removeCompany = async (c: LogisticsCompany) => {
    if (!window.confirm(`确认删除物流公司档案「${c.name}」？历史订单物流单不受影响。`)) return;
    const res = await fetch(`/api/v4/logistics-companies?id=${c.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error || "删除失败");
      return;
    }
    setMessage(`✓ 物流公司「${c.name}」已删除`);
    if (editingId === c.id) resetForm();
    await load();
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · CHINA &amp; US LOGISTICS DIRECTORY
            </div>
            <h1 className="mt-1 font-serif text-3xl">中国 / 美国合作物流公司档案库 ({rows.length})</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              统一管理中国空运/海运货代、中美双清专线与美国本地快递/卡车派送公司；录单发货时一键调用，自动带入币种、运输方式与查件链接。
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold">
            <Link href="/erp?tab=supply" className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34] hover:bg-[#e5be6d]">
              ← 返回供应链工作台
            </Link>
            <Link href="/factories" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white hover:bg-white/20">
              🏭 合作工厂档案
            </Link>
          </nav>
        </header>

        {message && (
          <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 text-xs font-semibold text-[#17603f]">
            {message}
          </div>
        )}

        <div className="grid items-start gap-5 lg:grid-cols-12">
          {/* Create / Edit Logistics Company Form */}
          <form onSubmit={submit} className="space-y-3.5 rounded-2xl border border-[#ddd7ca] bg-white p-6 text-xs shadow-xs lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-xl text-[#143e34]">
                {editingId ? "✎ 编辑物流公司档案" : "+ 新建物流公司（中国 / 美国）"}
              </h2>
              {editingId && (
                <button type="button" onClick={resetForm} className="text-[11px] font-semibold text-[#64736c] underline">
                  取消编辑
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["china", "🇨🇳 中国物流", "CNY"],
                  ["us", "🇺🇸 美国物流", "USD"],
                  ["cross_border", "🌏 跨境专线", "USD"],
                ] as const
              ).map(([rk, label, defCurr]) => (
                <button
                  key={rk}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      region: rk,
                      defaultCurrency: editingId ? prev.defaultCurrency : defCurr,
                    }))
                  }
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    form.region === rk
                      ? "border-[#143e34] bg-[#143e34] text-white"
                      : "border-[#d6ddd9] bg-[#f8faf8] text-[#45564f] hover:border-[#143e34]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="col-span-2 block font-bold">
                物流公司名称 / Company Name *
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={
                    form.region === "us"
                      ? "例如：UPS Ground / FedEx Freight / 南加州专车"
                      : "例如：广州顺达空运货代 / 美森海运专线 / DHL 代理"
                  }
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-bold">
                公司编号 / Code
                <input
                  value={form.companyCode}
                  onChange={(e) => setForm({ ...form, companyCode: e.target.value })}
                  placeholder="留空自动生成"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-mono font-normal uppercase"
                />
              </label>
              <label className="block font-bold">
                英文名 / English Name
                <input
                  value={form.englishName}
                  onChange={(e) => setForm({ ...form, englishName: e.target.value })}
                  placeholder="e.g. DHL Express / UPS"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>

              <div className="col-span-2 space-y-1.5">
                <label className="block font-bold">
                  服务类型 / Service Modes
                  <input
                    value={form.serviceModes}
                    onChange={(e) => setForm({ ...form, serviceModes: e.target.value })}
                    placeholder="点选下方标签或手动填写"
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                  />
                </label>
                <div className="flex flex-wrap gap-1">
                  {SERVICE_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          serviceModes: prev.serviceModes.includes(chip)
                            ? prev.serviceModes
                            : prev.serviceModes
                              ? `${prev.serviceModes} · ${chip}`
                              : chip,
                        }))
                      }
                      className="rounded-full border border-[#d6ddd9] bg-[#f4f7f5] px-2 py-0.5 text-[10px] font-semibold text-[#143e34] hover:border-[#143e34]"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block font-bold">
                业务对接人 / Contact
                <input
                  value={form.contactName}
                  onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                  placeholder="王经理 / Account Rep"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-bold">
                微信 / WhatsApp
                <input
                  value={form.wechat}
                  onChange={(e) => setForm({ ...form, wechat: e.target.value })}
                  placeholder="微信号"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-bold">
                联系电话 / Phone
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+86 / +1 ..."
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-bold">
                邮箱 / Email
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="ops@carrier.com"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-bold">
                月结账号 / Account #
                <input
                  value={form.accountNumber}
                  onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                  placeholder="DHL/UPS 客户号或唛头代码"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-mono font-normal"
                />
              </label>
              <label className="block font-bold">
                默认结算币种
                <select
                  value={form.defaultCurrency}
                  onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
                >
                  <option value="USD">USD (美元 $)</option>
                  <option value="CNY">CNY (人民币 ¥)</option>
                </select>
              </label>
              <label className="col-span-2 block font-bold">
                参考时效 / Transit Time
                <input
                  value={form.defaultTransitDays}
                  onChange={(e) => setForm({ ...form, defaultTransitDays: e.target.value })}
                  placeholder="如：5–7 天空运 / 25–35 天海运 / 美国本地 1–3 天"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="col-span-2 block font-bold">
                查件网址模板（选填，可用 {"{tracking}"} 占位）
                <input
                  value={form.trackingUrlTemplate}
                  onChange={(e) => setForm({ ...form, trackingUrlTemplate: e.target.value })}
                  placeholder="如 https://www.17track.net/zh-cn/track#nums={tracking}"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-mono text-[11px] font-normal"
                />
              </label>
              <label className="col-span-2 block font-bold">
                国内集运仓 / 美国提货仓地址
                <input
                  value={form.warehouseAddress}
                  onChange={(e) => setForm({ ...form, warehouseAddress: e.target.value })}
                  placeholder="广州白云集运仓 / Los Angeles Warehouse..."
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="col-span-2 block font-bold">
                运费结算账户（仅老板可见）
                <input
                  value={form.billingInfo}
                  onChange={(e) => setForm({ ...form, billingInfo: e.target.value })}
                  placeholder="对公账户 / 微信 / 支付宝 / Zelle"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="col-span-2 block font-bold">
                备注 / Notes
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="超长管材附加费、带电池电机渠道说明、截单时间等"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-[#143e34] py-3 text-sm font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
            >
              {saving ? "保存中…" : editingId ? "保存物流公司修改" : "建立新物流公司档案 (写入 D1)"}
            </button>
          </form>

          {/* Company Directory List */}
          <section className="space-y-4 lg:col-span-7">
            <div className="space-y-3 rounded-2xl border border-[#ddd7ca] bg-white p-4 shadow-xs">
              <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                {(
                  [
                    ["all", `全部 (${counts.all})`],
                    ["china", `🇨🇳 中国物流 (${counts.china})`],
                    ["us", `🇺🇸 美国物流 (${counts.us})`],
                    ["cross_border", `🌏 跨境专线 (${counts.cross_border})`],
                  ] as const
                ).map(([rk, label]) => (
                  <button
                    key={rk}
                    type="button"
                    onClick={() => setRegionFilter(rk)}
                    className={`rounded-full px-3 py-1.5 transition ${
                      regionFilter === rk
                        ? "bg-[#143e34] text-white"
                        : "border border-[#d6ddd9] bg-[#f8faf8] text-[#45564f] hover:border-[#143e34]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="🔍 搜索物流公司名、编号、服务渠道、联系人、月结账号..."
                className="w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2 text-xs outline-none focus:border-[#143e34]"
              />
            </div>

            {loading ? (
              <div className="rounded-2xl border border-[#ddd7ca] bg-white p-10 text-center text-xs text-[#64736c]">
                正在读取云端物流公司档案…
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#ddd7ca] bg-white p-10 text-center text-xs text-[#64736c]">
                {rows.length === 0
                  ? "尚无物流公司档案。请在左侧添加您的中国空/海运货代或美国本地物流公司，建档后每个订单发货时均可一键选用！"
                  : "当前筛选条件下暂无物流公司。"}
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((c) => {
                  const rm = REGION_META[c.region] || REGION_META.china;
                  return (
                    <article key={c.id} className="rounded-2xl border border-[#ddd7ca] bg-white p-5 text-xs shadow-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-[#143e34] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                              {c.companyCode}
                            </span>
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${rm.badge}`}>
                              {rm.label}
                            </span>
                            <h3 className="font-serif text-xl font-bold text-[#143e34]">{c.name}</h3>
                            {c.englishName && <span className="text-[#6d7b75]">({c.englishName})</span>}
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                c.status === "active" ? "bg-[#e3f3eb] text-[#17603f]" : "bg-[#f1f3f2] text-[#6d7b75]"
                              }`}
                            >
                              {c.status === "active" ? "合作中" : "已停用"}
                            </span>
                          </div>
                          {c.serviceModes && <div className="mt-1.5 font-semibold text-[#8c6419]">🚚 {c.serviceModes}</div>}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(c.id);
                              setForm({
                                companyCode: c.companyCode,
                                name: c.name,
                                englishName: c.englishName,
                                region: c.region,
                                serviceModes: c.serviceModes,
                                contactName: c.contactName,
                                phone: c.phone,
                                wechat: c.wechat,
                                email: c.email,
                                accountNumber: c.accountNumber,
                                trackingUrlTemplate: c.trackingUrlTemplate,
                                defaultCurrency: c.defaultCurrency || "USD",
                                defaultTransitDays: c.defaultTransitDays,
                                warehouseAddress: c.warehouseAddress,
                                billingInfo: c.billingInfo,
                                notes: c.notes,
                              });
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                            className="rounded-lg border border-[#cfd7d2] bg-[#f8faf8] px-2.5 py-1 font-bold text-[#143e34] hover:bg-[#e8f2ee]"
                          >
                            ✎ 编辑
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleStatus(c)}
                            className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1 font-semibold text-[#55665f]"
                          >
                            {c.status === "active" ? "停用" : "启用"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeCompany(c)}
                            className="rounded-lg border border-[#e7b7ab] bg-[#fdf0ec] px-2.5 py-1 font-bold text-[#a53b2a]"
                          >
                            删除
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 grid gap-2 border-t border-[#edf1ee] pt-3 text-[11px] text-[#45564f] sm:grid-cols-2">
                        <div>👤 对接人：{c.contactName || "—"} {c.phone ? `· ${c.phone}` : ""}</div>
                        <div>💬 微信 / 邮箱：{c.wechat || "—"} {c.email ? `· ${c.email}` : ""}</div>
                        <div>🧾 月结账号：{c.accountNumber || "—"} · {c.defaultCurrency}</div>
                        <div>⏱ 参考时效：{c.defaultTransitDays || "—"}</div>
                      </div>
                      {c.warehouseAddress && (
                        <div className="mt-1.5 text-[11px] text-[#45564f]">📍 集运/仓库地址：{c.warehouseAddress}</div>
                      )}
                      {c.billingInfo && (
                        <div className="mt-2 rounded-xl bg-[#fdfaf1] px-3 py-2 text-[11px] text-[#6e5114]">
                          💳 <strong>结算信息：</strong> {c.billingInfo}
                        </div>
                      )}
                      {c.notes && <div className="mt-2 text-[11px] text-[#6d7b75]">备注：{c.notes}</div>}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
