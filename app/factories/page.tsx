"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { LEAD_TIME_PRESETS } from "@/lib/us-storefront-catalog";

type FactoryProfile = {
  id: number;
  factoryCode: string;
  name: string;
  englishName: string;
  specialties: string;
  contactName: string;
  phone: string;
  wechat: string;
  email: string;
  city: string;
  address: string;
  defaultLeadTime: string;
  defaultCurrency: string;
  defaultCarrier: string;
  bankInfo: string;
  notes: string;
  status: string;
  createdAt: string;
};

const EMPTY_FORM = {
  factoryCode: "",
  name: "",
  englishName: "",
  specialties: "",
  contactName: "",
  phone: "",
  wechat: "",
  email: "",
  city: "",
  address: "",
  defaultLeadTime: LEAD_TIME_PRESETS[2],
  defaultCurrency: "CNY",
  defaultCarrier: "DHL Express",
  bankInfo: "",
  notes: "",
};

const SPECIALTY_CHIPS = [
  "布艺帘 / Custom Drapery",
  "罗马帘 / Roman Shades",
  "卷帘 / 斑马帘 / 蜂巢帘",
  "电机 / 遥控器 / 智能网关 Hub",
  "窗帘杆 / 电动轨道",
  "定制窗帘盒 / Cornice",
  "实木百叶窗 / Shutters",
];

export default function FactoriesDirectoryPage() {
  const [rows, setRows] = useState<FactoryProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v4/factories", { cache: "no-store" });
      if (res.status === 401) {
        location.href = "/login";
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "加载工厂档案失败");
      setRows(data.factories || []);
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
    if (!q) return rows;
    return rows.filter((f) =>
      `${f.factoryCode} ${f.name} ${f.englishName} ${f.specialties} ${f.contactName} ${f.city} ${f.phone} ${f.wechat}`
        .toLowerCase()
        .includes(q),
    );
  }, [rows, search]);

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
      const res = await fetch("/api/v4/factories", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存失败");
      setMessage(editingId ? `✓ 工厂档案「${data.factory?.name}」已更新` : `✓ 新工厂档案「${data.factory?.name}」已建立并同步至云端 D1`);
      resetForm();
      await load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (f: FactoryProfile) => {
    const nextStatus = f.status === "active" ? "inactive" : "active";
    const res = await fetch("/api/v4/factories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: f.id, status: nextStatus }),
    });
    if (res.ok) {
      setMessage(`✓ 工厂「${f.name}」已设为 ${nextStatus === "active" ? "合作中" : "停用"}`);
      await load();
    }
  };

  const removeFactory = async (f: FactoryProfile) => {
    if (!window.confirm(`确认删除工厂档案「${f.name}」？已下发的历史订单记录不受影响。`)) return;
    const res = await fetch(`/api/v4/factories?id=${f.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error || "删除失败");
      return;
    }
    setMessage(`✓ 工厂档案「${f.name}」已删除`);
    if (editingId === f.id) resetForm();
    await load();
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · FACTORY MASTER DIRECTORY
            </div>
            <h1 className="mt-1 font-serif text-3xl">合作工厂档案库 ({rows.length})</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              集中维护布艺厂、卷帘/斑马帘厂、电机轨道厂、窗帘盒厂的联系方式、默认工期、结算币种与常用物流；订单拆单时一键调用。
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold">
            <Link href="/erp?tab=supply" className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34] hover:bg-[#e5be6d]">
              ← 返回供应链工作台
            </Link>
            <Link href="/orders" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white hover:bg-white/20">
              订单中心
            </Link>
          </nav>
        </header>

        {message && (
          <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 text-xs font-semibold text-[#17603f]">
            {message}
          </div>
        )}

        <div className="grid items-start gap-5 lg:grid-cols-12">
          {/* Create / Edit Factory Form */}
          <form onSubmit={submit} className="space-y-3.5 rounded-2xl border border-[#ddd7ca] bg-white p-6 text-xs shadow-xs lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-xl text-[#143e34]">
                {editingId ? "✎ 编辑工厂档案" : "+ 新建合作工厂档案"}
              </h2>
              {editingId && (
                <button type="button" onClick={resetForm} className="text-[11px] font-semibold text-[#64736c] underline">
                  取消编辑
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="col-span-2 block font-bold">
                工厂中文名称 / Factory Name *
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="例如：广州臻品窗饰厂"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-bold">
                工厂编号 / Code
                <input
                  value={form.factoryCode}
                  onChange={(e) => setForm({ ...form, factoryCode: e.target.value })}
                  placeholder="留空自动生成 如 GZ-ZP"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-mono font-normal uppercase"
                />
              </label>
              <label className="block font-bold">
                英文名 / English Name
                <input
                  value={form.englishName}
                  onChange={(e) => setForm({ ...form, englishName: e.target.value })}
                  placeholder="e.g. Guangzhou Zhenp"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>

              <div className="col-span-2 space-y-1.5">
                <label className="block font-bold">
                  主营品类 / Specialties
                  <input
                    value={form.specialties}
                    onChange={(e) => setForm({ ...form, specialties: e.target.value })}
                    placeholder="点击下方标签快捷填入或手填"
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                  />
                </label>
                <div className="flex flex-wrap gap-1">
                  {SPECIALTY_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          specialties: prev.specialties.includes(chip)
                            ? prev.specialties
                            : prev.specialties
                              ? `${prev.specialties} · ${chip}`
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
                对接人 / Contact
                <input
                  value={form.contactName}
                  onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                  placeholder="张经理 / 李厂长"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-bold">
                微信 / WeChat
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
                  placeholder="+86 138-xxxx-xxxx"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-bold">
                邮箱 / Email
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="factory@example.com"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-bold">
                所在城市 / City
                <input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="广州 / 佛山 / 深圳 / 宁波"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="block font-bold">
                默认结算币种
                <select
                  value={form.defaultCurrency}
                  onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
                >
                  <option value="CNY">CNY (人民币 ¥)</option>
                  <option value="USD">USD (美元 $)</option>
                </select>
              </label>
              <label className="block font-bold">
                默认工期 / Lead Time
                <input
                  list="factory-dir-lead-times"
                  value={form.defaultLeadTime}
                  onChange={(e) => setForm({ ...form, defaultLeadTime: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
                <datalist id="factory-dir-lead-times">
                  {LEAD_TIME_PRESETS.map((lt) => (
                    <option key={lt} value={lt} />
                  ))}
                </datalist>
              </label>
              <label className="block font-bold">
                常用物流 / Carrier
                <input
                  value={form.defaultCarrier}
                  onChange={(e) => setForm({ ...form, defaultCarrier: e.target.value })}
                  placeholder="DHL Express / 海运拼箱"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="col-span-2 block font-bold">
                工厂地址 / Address
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="广东省广州市..."
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="col-span-2 block font-bold">
                打款/结算账户信息（仅老板可见）
                <input
                  value={form.bankInfo}
                  onChange={(e) => setForm({ ...form, bankInfo: e.target.value })}
                  placeholder="开户行 / 账号 / 支付宝 / Zelle"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="col-span-2 block font-bold">
                备注 / Notes
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="发货习惯、包装要求、质检注意事项等"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-[#143e34] py-3 text-sm font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
            >
              {saving ? "保存中…" : editingId ? "保存工厂档案修改" : "建立新工厂档案 (写入 D1)"}
            </button>
          </form>

          {/* Factory List */}
          <section className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#ddd7ca] bg-white p-4 shadow-xs">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="🔍 搜索工厂名称、编号、城市、主营品类、联系人..."
                className="flex-1 rounded-xl border border-[#cfd7d2] px-3.5 py-2 text-xs outline-none focus:border-[#143e34]"
              />
              <span className="text-xs font-semibold text-[#64736c]">共 {filtered.length} 家</span>
            </div>

            {loading ? (
              <div className="rounded-2xl border border-[#ddd7ca] bg-white p-10 text-center text-xs text-[#64736c]">
                正在读取云端工厂档案…
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#ddd7ca] bg-white p-10 text-center text-xs text-[#64736c]">
                {rows.length === 0
                  ? "尚无合作工厂档案。请在左侧填写您的第一家合作工厂（如布艺厂、卷帘厂、电机厂），建立后可在任意订单中一键拆单调用！"
                  : "未找到匹配的工厂档案。"}
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((f) => (
                  <article key={f.id} className="rounded-2xl border border-[#ddd7ca] bg-white p-5 text-xs shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#143e34] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                            {f.factoryCode}
                          </span>
                          <h3 className="font-serif text-xl font-bold text-[#143e34]">{f.name}</h3>
                          {f.englishName && <span className="text-[#6d7b75]">({f.englishName})</span>}
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              f.status === "active" ? "bg-[#e3f3eb] text-[#17603f]" : "bg-[#f1f3f2] text-[#6d7b75]"
                            }`}
                          >
                            {f.status === "active" ? "合作中" : "已停用"}
                          </span>
                        </div>
                        {f.specialties && <div className="mt-1.5 font-semibold text-[#8c6419]">🏭 {f.specialties}</div>}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(f.id);
                            setForm({
                              factoryCode: f.factoryCode,
                              name: f.name,
                              englishName: f.englishName,
                              specialties: f.specialties,
                              contactName: f.contactName,
                              phone: f.phone,
                              wechat: f.wechat,
                              email: f.email,
                              city: f.city,
                              address: f.address,
                              defaultLeadTime: f.defaultLeadTime || LEAD_TIME_PRESETS[2],
                              defaultCurrency: f.defaultCurrency || "CNY",
                              defaultCarrier: f.defaultCarrier || "DHL Express",
                              bankInfo: f.bankInfo,
                              notes: f.notes,
                            });
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="rounded-lg border border-[#cfd7d2] bg-[#f8faf8] px-2.5 py-1 font-bold text-[#143e34] hover:bg-[#e8f2ee]"
                        >
                          ✎ 编辑
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleStatus(f)}
                          className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1 font-semibold text-[#55665f]"
                        >
                          {f.status === "active" ? "停用" : "启用"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeFactory(f)}
                          className="rounded-lg border border-[#e7b7ab] bg-[#fdf0ec] px-2.5 py-1 font-bold text-[#a53b2a]"
                        >
                          删除
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid gap-2 border-t border-[#edf1ee] pt-3 text-[11px] text-[#45564f] sm:grid-cols-2">
                      <div>👤 对接人：{f.contactName || "—"} {f.phone ? `· ${f.phone}` : ""}</div>
                      <div>💬 微信 / 邮箱：{f.wechat || "—"} {f.email ? `· ${f.email}` : ""}</div>
                      <div>📍 城市与地址：{f.city || "—"} {f.address ? `· ${f.address}` : ""}</div>
                      <div>⏱ 默认工期与物流：{f.defaultLeadTime || "—"} · {f.defaultCarrier} · {f.defaultCurrency}</div>
                    </div>
                    {f.bankInfo && (
                      <div className="mt-2 rounded-xl bg-[#fdfaf1] px-3 py-2 text-[11px] text-[#6e5114]">
                        💳 <strong>结算信息：</strong> {f.bankInfo}
                      </div>
                    )}
                    {f.notes && <div className="mt-2 text-[11px] text-[#6d7b75]">备注：{f.notes}</div>}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
