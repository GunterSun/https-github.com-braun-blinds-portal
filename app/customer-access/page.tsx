"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";

type Property = { id: number; name: string; address: string; customerId: number | null; customerName: string | null };
type Customer = { id: number; name: string; email: string; customerNumber: string | null; status: string };
type Access = { id: number; userName: string; email: string; propertyId: number; role: string; status: string; revokedAt: string | null };

export default function CustomerAccessPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [access, setAccess] = useState<Access[]>([]);
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const [linkCustomerId, setLinkCustomerId] = useState(0);
  const [form, setForm] = useState({ propertyId: 0, email: "", phone: "", displayName: "", accessRole: "household" });

  const selected = useMemo(() => properties.find((p) => p.id === form.propertyId), [properties, form.propertyId]);

  const load = async () => {
    const response = await fetch("/api/v4/customer-access", { cache: "no-store" });
    if (response.status === 401) {
      location.href = "/login";
      return;
    }
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || "无法加载客户授权数据");
      return;
    }
    setProperties(data.properties || []);
    setCustomers(data.customers || []);
    setAccess(data.access || []);
    setForm((current) => ({ ...current, propertyId: current.propertyId || data.properties?.[0]?.id || 0 }));
    setLinkCustomerId((current) => current || data.customers?.[0]?.id || 0);
  };

  useEffect(() => {
    const frame = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(frame);
  }, []);

  const linkCustomer = async () => {
    if (!form.propertyId || !linkCustomerId) return;
    const response = await fetch("/api/v4/customer-access", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId: form.propertyId, customerId: linkCustomerId }),
    });
    const data = await response.json();
    setMessage(
      response.ok
        ? "✓ 房产已关联现有客户档案，现在可以生成安全邀请链接。"
        : data.error || "关联客户失败",
    );
    if (response.ok) await load();
  };

  const invite = async (event: FormEvent) => {
    event.preventDefault();
    const response = await fetch("/api/v4/customer-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || "生成邀请失败");
      return;
    }
    setUrl(`${location.origin}${data.invitation.url}`);
    setCopied(false);
    setMessage("✓ 安全邀请链接已生成（7 天内有效），请复制发给客户。");
  };

  const revoke = async (id: number) => {
    if (!confirm("确认立即撤销该账号的客户门户权限并下线所有会话？")) return;
    const response = await fetch("/api/v4/customer-access", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessId: id }),
    });
    setMessage(response.ok ? "✓ 已撤销门户访问权限" : "撤销失败");
    await load();
  };

  const removeTestProperty = async () => {
    if (!selected || selected.customerId || form.displayName !== selected.name) {
      setMessage(`请先在「客户姓名」栏输入完整 Property 名称确认清理：${selected?.name || ""}`);
      return;
    }
    const response = await fetch("/api/v4/customer-access", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId: selected.id, confirmation: form.displayName }),
    });
    const data = await response.json();
    setMessage(
      response.ok
        ? `✓ 已清理未关联的测试房产：${data.deleted.name}（${data.deleted.rooms} 房间，${data.deleted.windows} 窗位）`
        : data.error || "无法清理房产",
    );
    if (response.ok) {
      setForm((current) => ({ ...current, propertyId: 0, displayName: "" }));
      await load();
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · CUSTOMER ACCESS
            </div>
            <h1 className="mt-1 font-serif text-3xl">客户门户邀请与权限管理</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              老板为业主或家庭成员生成专属房产门户邀请链接；随时可一键撤销权限并强制登出。
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <Link href="/erp" className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34] hover:bg-[#e5be6d]">
              ← 返回 ERP
            </Link>
            <Link href="/hub" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white hover:bg-white/20">
              全部模块
            </Link>
          </div>
        </header>

        {message && (
          <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 text-xs font-semibold text-[#17603f]">
            {message}
          </div>
        )}

        <form onSubmit={invite} className="grid gap-4 rounded-2xl border border-[#ddd7ca] bg-white p-6 text-xs shadow-xs sm:grid-cols-2">
          <div className="sm:col-span-2">
            <h2 className="font-serif text-xl text-[#143e34]">生成客户 / 家庭成员安全邀请链接</h2>
          </div>

          <label className="block font-bold sm:col-span-2">
            选择房产 / Property *
            <select
              value={form.propertyId}
              onChange={(event) => setForm({ ...form, propertyId: +event.target.value })}
              className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3.5 py-2.5 text-sm font-normal"
            >
              {properties.length === 0 && <option value={0}>暂无房产记录（请先在 /measure 建立房产）</option>}
              {properties.map((property) => (
                <option key={property.id} value={property.id}>
                  {property.name} · {property.customerName || "尚未关联客户"}
                </option>
              ))}
            </select>
          </label>

          {selected && !selected.customerId && (
            <section className="space-y-3 rounded-2xl border border-[#e6d5a9] bg-[#fdfaf1] p-4 sm:col-span-2">
              <h3 className="font-bold text-[#6e5114]">⚠ 请先关联现有客户档案（Link Existing Customer）</h3>
              {customers.length ? (
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label="Existing Customer"
                    value={linkCustomerId}
                    onChange={(event) => setLinkCustomerId(+event.target.value)}
                    className="min-w-[240px] flex-1 rounded-xl border border-[#dec996] bg-white px-3 py-2 text-xs"
                  >
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.customerNumber || `#${customer.id}`} · {customer.name || customer.email} · {customer.status}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void linkCustomer()}
                    className="rounded-xl bg-[#143e34] px-4 py-2 font-bold text-white hover:bg-[#1e5749]"
                  >
                    立即关联客户
                  </button>
                </div>
              ) : (
                <p className="text-[#6e5114]">
                  暂无可关联客户，请先{" "}
                  <Link href="/customers" className="font-bold underline">
                    前往客户库建立客户档案 →
                  </Link>
                </p>
              )}
              <button
                type="button"
                onClick={() => void removeTestProperty()}
                className="rounded-xl border border-[#e7b7ab] bg-[#fdf0ec] px-3.5 py-2 font-bold text-[#a53b2a] hover:bg-[#fae2db]"
              >
                🗑 清理未关联的测试房产
              </button>
            </section>
          )}

          <label className="block font-bold">
            客户姓名 / Display Name *
            <input
              required
              value={form.displayName}
              onChange={(event) => setForm({ ...form, displayName: event.target.value })}
              placeholder="例如：Ms. Wang / Lily"
              className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal"
            />
          </label>
          <label className="block font-bold">
            客户邮箱 / Email *
            <input
              required
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              placeholder="client@example.com"
              className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal"
            />
          </label>
          <label className="block font-bold">
            手机号 / Phone
            <input
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              placeholder="626-555-0100"
              className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal"
            />
          </label>
          <label className="block font-bold">
            门户角色 / Access Role
            <select
              value={form.accessRole}
              onChange={(event) => setForm({ ...form, accessRole: event.target.value })}
              className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3.5 py-2.5 text-sm font-normal"
            >
              <option value="primary">Primary / 主业主</option>
              <option value="co_owner">Co-owner / 共同业主</option>
              <option value="household">Household / 家庭成员</option>
            </select>
          </label>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={!selected?.customerId}
              className="w-full rounded-xl bg-[#143e34] py-3 text-sm font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
            >
              生成客户安全邀请链接（7 天有效）
            </button>
          </div>

          {url && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#b9d6c8] bg-[#eef5f1] p-3 sm:col-span-2">
              <code className="min-w-0 flex-1 break-all font-mono text-xs text-[#143e34]">{url}</code>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                }}
                className="shrink-0 rounded-lg bg-[#d6aa58] px-3.5 py-2 font-bold text-[#143e34]"
              >
                {copied ? "✓ 已复制" : "📋 复制链接"}
              </button>
            </div>
          )}
        </form>

        <section className="rounded-2xl border border-[#ddd7ca] bg-white p-6 shadow-xs">
          <h2 className="font-serif text-xl text-[#143e34]">已授权及已撤销账号 ({access.length})</h2>
          {access.length === 0 ? (
            <p className="mt-3 text-xs text-[#7c8a84]">尚无已授权的客户门户账号。</p>
          ) : (
            <div className="mt-3 divide-y divide-[#edf1ee] text-xs">
              {access.map((item) => (
                <article key={item.id} className="grid items-center gap-2 py-3 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <div className="font-bold text-[#143e34]">{item.userName}</div>
                    <div className="text-[11px] text-[#6d7b75]">{item.email}</div>
                  </div>
                  <span className="font-mono text-[#5e6e67] sm:col-span-2">Property #{item.propertyId}</span>
                  <span className="capitalize sm:col-span-2">{item.role}</span>
                  <span
                    className={`w-max rounded-full px-2.5 py-0.5 text-[10px] font-bold sm:col-span-2 ${
                      item.status === "active" ? "bg-[#e3f3eb] text-[#17603f]" : "bg-[#fdeee9] text-[#a53b2a]"
                    }`}
                  >
                    {item.status}
                  </span>
                  <div className="sm:col-span-2 sm:text-right">
                    {item.status === "active" && (
                      <button
                        type="button"
                        onClick={() => void revoke(item.id)}
                        className="rounded-lg border border-[#e7b7ab] bg-[#fdf0ec] px-3 py-1.5 font-bold text-[#a53b2a] hover:bg-[#fae2db]"
                      >
                        撤销权限
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
