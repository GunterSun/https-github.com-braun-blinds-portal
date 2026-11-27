"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Customer = {
  id: number;
  customerNumber: string | null;
  customerType: string;
  displayName: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  status: string;
  archivedAt: string | null;
};

type Duplicate = {
  id: number;
  customerNumber: string | null;
  displayName: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
};

const TYPE_LABELS: Record<string, string> = {
  retail: "零售业主 · Retail",
  wholesale: "批发经销商 · Wholesale",
  designer: "室内设计师 · Designer",
  contractor: "建筑商 · Contractor",
  commercial: "商业工程 · Commercial",
  other: "其他 · Other",
};

const emptyForm = { displayName: "", companyName: "", contactName: "", email: "", phone: "", customerType: "retail" };

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [canCreate, setCanCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [duplicates, setDuplicates] = useState<Duplicate[]>([]);
  const [createError, setCreateError] = useState("");
  const pageSize = 25;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (submitted) params.set("q", submitted);
      if (type) params.set("type", type);
      if (status) params.set("status", status);
      const response = await fetch(`/api/v4/customers?${params}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load customers");
      setCustomers(data.customers || []);
      setTotal(Number(data.total) || 0);
      setCanCreate(Boolean(data.capabilities?.create));
    } catch (reason) {
      setCustomers([]);
      setError(reason instanceof Error ? reason.message : "Unable to load customers");
    } finally {
      setLoading(false);
    }
  }, [page, status, submitted, type]);

  useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  const search = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSubmitted(query.trim());
  };

  const create = async (event: FormEvent, confirmCreate = false) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setCreateError("");
    try {
      const response = await fetch("/api/v4/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, confirmCreate }),
      });
      const data = await response.json();
      if (response.status === 409 && data.requiresConfirmation) {
        setDuplicates(data.duplicateCandidates || []);
        return;
      }
      if (!response.ok) throw new Error(data.error || "Unable to create customer");
      location.href = `/customers/${data.customer.id}`;
    } catch (reason) {
      setCreateError(reason instanceof Error ? reason.message : "Unable to create customer");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · CUSTOMER 360 CRM
            </div>
            <h1 className="mt-1 font-serif text-3xl">客户档案中心 · Customers ({total})</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              统一管理南加州零售业主、B2B 窗帘经销商、室内设计师与商业客户档案、联系人、地址和历史订单。
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg border border-white/25 px-3.5 py-2 font-semibold text-white hover:bg-white/10"
            >
              刷新
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setCreating(true);
                  setDuplicates([]);
                }}
                className="rounded-lg bg-[#d6aa58] px-4 py-2 font-bold text-[#143e34] hover:bg-[#e5bc6f]"
              >
                + 新建客户档案
              </button>
            )}
          </div>
        </header>

        {/* Search & Filters */}
        <form onSubmit={search} className="grid gap-2.5 rounded-2xl border border-[#dedbd3] bg-white p-4 sm:grid-cols-12">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索客户编号、姓名、公司名、电话或邮箱..."
            className="rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-xs outline-none focus:border-[#143e34] sm:col-span-6"
          />
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5 text-xs sm:col-span-2"
          >
            <option value="">全部类型</option>
            {Object.entries(TYPE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5 text-xs sm:col-span-2"
          >
            <option value="">全部状态</option>
            <option value="active">正常 (active)</option>
            <option value="pending">待审核 (pending)</option>
            <option value="archived">已归档 (archived)</option>
          </select>
          <button type="submit" className="rounded-xl bg-[#143e34] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1e5749] sm:col-span-2">
            搜索客户
          </button>
        </form>

        {/* Create Customer Panel */}
        {creating && (
          <form onSubmit={(event) => void create(event)} className="rounded-2xl border border-[#c9d8d1] bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl text-[#143e34]">新建客户档案 · Create Customer</h2>
                <p className="text-xs text-[#687871]">系统会自动按电话/邮箱查重，避免同一客户重复建档。</p>
              </div>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-lg border border-[#d6ddd9] px-3 py-1 text-xs font-semibold text-[#55665f]"
              >
                关闭
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="text-xs font-bold text-[#2f453d]">
                显示名称 *
                <input
                  required
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="text-xs font-bold text-[#2f453d]">
                客户类型
                <select
                  value={form.customerType}
                  onChange={(e) => setForm({ ...form, customerType: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
                >
                  {Object.entries(TYPE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold text-[#2f453d]">
                公司名称
                <input
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="text-xs font-bold text-[#2f453d]">
                主要联系人
                <input
                  value={form.contactName}
                  onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="text-xs font-bold text-[#2f453d]">
                邮箱 *
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
              <label className="text-xs font-bold text-[#2f453d]">
                电话
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                />
              </label>
            </div>
            {duplicates.length > 0 && (
              <div className="mt-3 space-y-2 rounded-xl border border-[#e7d4a5] bg-[#fff9eb] p-4 text-xs text-[#735821]">
                <div className="font-bold">发现潜在重复客户，请核对：</div>
                {duplicates.map((item) => (
                  <div key={item.id}>
                    <Link href={`/customers/${item.id}`} className="font-bold text-[#143e34] underline">
                      {item.customerNumber || `#${item.id}`} · {item.displayName || item.companyName} · {item.email || item.phone}
                    </Link>
                  </div>
                ))}
                <button
                  type="button"
                  disabled={saving}
                  onClick={(event) => void create(event, true)}
                  className="mt-1 rounded-lg bg-[#143e34] px-3.5 py-1.5 font-bold text-white"
                >
                  确认仍创建新客户
                </button>
              </div>
            )}
            {createError && <div className="mt-3 rounded-xl bg-[#fff0ec] p-3 text-xs font-semibold text-[#95392e]">{createError}</div>}
            <div className="mt-4 flex justify-end">
              <button type="submit" disabled={saving} className="rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white">
                {saving ? "正在检查…" : "查重并创建客户"}
              </button>
            </div>
          </form>
        )}

        {error && <div className="rounded-2xl bg-[#fff0ec] p-4 text-xs font-semibold text-[#95392e]">{error}</div>}

        {/* Customer Table */}
        <section className="overflow-hidden rounded-2xl border border-[#dedbd3] bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e8e5de] bg-[#f8faf8] text-[10px] uppercase text-[#6b7a74]">
                  <th className="px-4 py-3">客户编号</th>
                  <th className="px-4 py-3">客户 / 公司</th>
                  <th className="px-4 py-3">客户类型</th>
                  <th className="px-4 py-3">电话 / 邮箱</th>
                  <th className="px-4 py-3">状态</th>
                  <th className="px-4 py-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-[#f6faf7]">
                    <td className="px-4 py-3 font-mono font-bold text-[#143e34]">
                      <Link href={`/customers/${customer.id}`} className="hover:underline">
                        {customer.customerNumber || `#${customer.id}`}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#143e34]">{customer.displayName || customer.companyName || customer.contactName}</div>
                      {customer.companyName && customer.companyName !== customer.displayName && (
                        <div className="text-[11px] text-[#6b7a74]">{customer.companyName}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#eef5f1] px-2.5 py-0.5 text-[10px] font-bold text-[#1b5a47]">
                        {TYPE_LABELS[customer.customerType] || customer.customerType}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {customer.phone ? (
                        <a href={`tel:${customer.phone}`} className="font-semibold text-[#143e34] hover:underline">
                          {customer.phone}
                        </a>
                      ) : (
                        "—"
                      )}
                      <div className="text-[11px] text-[#6b7a74]">{customer.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#e4f3eb] px-2.5 py-0.5 text-[10px] font-bold text-[#1a6244]">
                        {customer.archivedAt ? "archived" : customer.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/customers/${customer.id}`}
                        className="rounded-lg border border-[#d6ddd9] px-3 py-1 text-[11px] font-bold text-[#143e34] hover:bg-[#eef5f1]"
                      >
                        全景档案 →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {loading && <div className="p-10 text-center text-xs text-[#74817b]">正在读取云端客户…</div>}
            {!loading && !customers.length && <div className="p-10 text-center text-xs text-[#74817b]">暂无符合条件的客户</div>}
          </div>

          <div className="flex items-center justify-center gap-3 border-t border-[#edf1ee] p-3 text-xs">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => value - 1)}
              className="rounded-lg border border-[#d6ddd9] px-3 py-1.5 font-semibold text-[#143e34] disabled:opacity-40"
            >
              上一页
            </button>
            <span className="text-[#64736c]">第 {page} 页</span>
            <button
              type="button"
              disabled={page * pageSize >= total || loading}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-lg border border-[#d6ddd9] px-3 py-1.5 font-semibold text-[#143e34] disabled:opacity-40"
            >
              下一页
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
