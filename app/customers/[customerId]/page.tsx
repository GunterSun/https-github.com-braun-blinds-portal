"use client";

import Link from "next/link";
import { FormEvent, use, useCallback, useEffect, useState } from "react";
import { googleMapsUrl, stageBadge } from "@/lib/erp-ui-helpers";

type Customer = {
  id: number;
  customerNumber: string | null;
  customerType: string;
  displayName: string;
  legalName: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  status: string;
  source: string;
  paymentTerms?: string;
  taxExemptStatus?: string;
  defaultDiscountValue?: number;
  preferredLanguage: string;
  createdAt: string;
  archivedAt: string | null;
};

type Contact = {
  id: number;
  name: string;
  title: string;
  phoneRaw: string;
  emailRaw: string;
  preferredChannel: string;
  isPrimary: boolean;
  customerVisible: boolean;
};

type Address = {
  id: number;
  addressType: string;
  label: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  accessNotes: string;
  isDefault: boolean;
};

type Order = {
  id: number;
  orderNumber: string;
  projectName: string;
  status: string;
  currency: string;
  grandTotal?: number;
  balanceDue?: number;
  updatedAt: string;
};

export default function CustomerWorkspace({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = use(params);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [contactOpen, setContactOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");

  const [contact, setContact] = useState({
    name: "",
    title: "",
    phone: "",
    email: "",
    preferredChannel: "email",
    isPrimary: false,
    customerVisible: true,
  });
  const [address, setAddress] = useState({
    addressType: "shipping",
    label: "",
    line1: "",
    line2: "",
    city: "",
    state: "CA",
    postalCode: "",
    country: "US",
    accessNotes: "",
    isDefault: false,
  });
  const [newOrder, setNewOrder] = useState({ projectName: "", projectAddress: "", externalPrefix: "SO" });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/v4/customers/${encodeURIComponent(customerId)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load customer");
      setCustomer(data.customer);
      setContacts(data.contacts || []);
      setAddresses(data.addresses || []);
      setOrders(data.orders || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load customer");
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  const submit = async (url: string, body: object, done: () => void) => {
    if (saving) return;
    setSaving(true);
    setFeedback("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save");
      done();
      setFeedback("已保存至云端数据库");
      await load();
    } catch (reason) {
      setFeedback(reason instanceof Error ? reason.message : "Unable to save");
    } finally {
      setSaving(false);
    }
  };

  const submitContact = async (event: FormEvent) => {
    event.preventDefault();
    await submit(`/api/v4/customers/${customerId}/contacts`, contact, () => {
      setContactOpen(false);
      setContact({ name: "", title: "", phone: "", email: "", preferredChannel: "email", isPrimary: false, customerVisible: true });
    });
  };

  const submitAddress = async (event: FormEvent) => {
    event.preventDefault();
    await submit(`/api/v4/customers/${customerId}/addresses`, address, () => {
      setAddressOpen(false);
      setAddress({ ...address, label: "", line1: "", line2: "", city: "", postalCode: "", accessNotes: "", isDefault: false });
    });
  };

  const submitNewOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (!customer || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/v4/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newOrder, customerId: customer.id }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "建单失败");
      location.href = `/orders/${d.order.orderNumber}`;
    } catch (reason) {
      setFeedback(reason instanceof Error ? reason.message : "建单失败");
      setSaving(false);
    }
  };

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#f4f2ed] text-sm text-[#64736c]">正在读取客户全景档案…</main>;
  if (error || !customer) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f4f2ed] p-6 text-center">
        <div className="space-y-3 rounded-2xl border border-[#dedbd3] bg-white p-8">
          <p className="text-sm font-semibold text-[#95392e]">{error || "未找到该客户"}</p>
          <Link href="/customers" className="inline-block rounded-xl bg-[#143e34] px-4 py-2 text-xs font-bold text-white">
            ← 返回客户中心
          </Link>
        </div>
      </main>
    );
  }

  const usdTotal = orders.filter((o) => o.currency === "USD").reduce((s, o) => s + Number(o.grandTotal || 0), 0);
  const usdBalance = orders.filter((o) => o.currency === "USD").reduce((s, o) => s + Number(o.balanceDue || 0), 0);

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · CUSTOMER 360 PROFILE
            </div>
            <h1 className="mt-1 font-serif text-3xl">{customer.displayName || customer.companyName || customer.contactName}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {customer.customerNumber || `#${customer.id}`} · {customer.customerType} · {customer.status}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => setOrderOpen((v) => !v)}
              className="rounded-lg bg-[#d6aa58] px-4 py-2 font-bold text-[#143e34] hover:bg-[#e5bc6f]"
            >
              + 给该客户建新订单
            </button>
            <Link href="/customers" className="rounded-lg bg-white/10 px-3.5 py-2 font-semibold text-white hover:bg-white/20">
              ← 客户列表
            </Link>
          </div>
        </header>

        {feedback && <div className="rounded-xl border border-[#b9dcc9] bg-[#edf7f0] px-4 py-3 text-xs font-semibold text-[#17603f]">{feedback}</div>}

        {orderOpen && (
          <form onSubmit={submitNewOrder} className="grid gap-3 rounded-2xl border border-[#c9d8d1] bg-white p-5 text-xs sm:grid-cols-4">
            <div className="font-bold text-[#143e34] sm:col-span-4">快速为 {customer.displayName} 创建新云端订单</div>
            <input
              required
              value={newOrder.projectName}
              onChange={(e) => setNewOrder({ ...newOrder, projectName: e.target.value })}
              placeholder="项目名称 / Sidemark *"
              className="rounded-xl border border-[#cfd7d2] px-3 py-2"
            />
            <input
              value={newOrder.projectAddress}
              onChange={(e) => setNewOrder({ ...newOrder, projectAddress: e.target.value })}
              placeholder="施工地址 (City, CA)"
              className="rounded-xl border border-[#cfd7d2] px-3 py-2"
            />
            <input
              value={newOrder.externalPrefix}
              onChange={(e) => setNewOrder({ ...newOrder, externalPrefix: e.target.value.toUpperCase() })}
              placeholder="单据前缀 SO / WH"
              className="rounded-xl border border-[#cfd7d2] px-3 py-2"
            />
            <button type="submit" disabled={saving} className="rounded-xl bg-[#143e34] font-bold text-white">
              {saving ? "创建中..." : "立即建单 →"}
            </button>
          </form>
        )}

        {/* KPIs */}
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4">
            <div className="text-[11px] text-[#687871]">累计订单数</div>
            <div className="mt-1 font-serif text-2xl text-[#143e34]">{orders.length} 单</div>
          </div>
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4">
            <div className="text-[11px] text-[#687871]">累计交易总额 (USD)</div>
            <div className="mt-1 font-serif text-2xl text-[#143e34]">${usdTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
          </div>
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4">
            <div className="text-[11px] text-[#687871]">当前待收尾款 (USD)</div>
            <div className={`mt-1 font-serif text-2xl ${usdBalance > 0 ? "text-[#b45439]" : "text-[#1c6b4e]"}`}>
              ${usdBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4">
            <div className="text-[11px] text-[#687871]">联系人 / 地址记录</div>
            <div className="mt-1 font-serif text-2xl text-[#143e34]">
              {contacts.length} / {addresses.length}
            </div>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#dedbd3] bg-white p-5">
            <h2 className="font-serif text-lg text-[#143e34]">客户主档 · Profile</h2>
            <dl className="mt-3 divide-y divide-[#edf1ee] text-xs">
              <Row label="法律名称" value={customer.legalName} />
              <Row label="公司名" value={customer.companyName} />
              <Row label="主联系人" value={customer.contactName} />
              <Row label="电话" value={customer.phone} />
              <Row label="邮箱" value={customer.email} />
              <Row label="默认折扣" value={customer.defaultDiscountValue ? `${customer.defaultDiscountValue}%` : "标准牌价"} />
              <Row label="付款条款" value={customer.paymentTerms} />
              <Row label="税务状态" value={customer.taxExemptStatus} />
            </dl>
          </section>

          <section className="rounded-2xl border border-[#dedbd3] bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg text-[#143e34]">联系人 · Contacts</h2>
              <button
                type="button"
                onClick={() => setContactOpen((v) => !v)}
                className="rounded-lg bg-[#143e34] px-3 py-1.5 text-xs font-bold text-white"
              >
                + 添加联系人
              </button>
            </div>
            {contactOpen && (
              <form onSubmit={submitContact} className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#f4f2ed] p-3 text-xs">
                <input required placeholder="姓名 *" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                <input placeholder="职位" value={contact.title} onChange={(e) => setContact({ ...contact, title: e.target.value })} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                <input placeholder="电话" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                <input type="email" placeholder="邮箱" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
                <select value={contact.preferredChannel} onChange={(e) => setContact({ ...contact, preferredChannel: e.target.value })} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5">
                  {["email", "phone", "sms", "wechat"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 font-semibold">
                  <input type="checkbox" checked={contact.isPrimary} onChange={(e) => setContact({ ...contact, isPrimary: e.target.checked })} /> 主联系人
                </label>
                <button disabled={saving} className="col-span-2 rounded-lg bg-[#143e34] py-1.5 font-bold text-white">
                  保存联系人
                </button>
              </form>
            )}
            <div className="mt-3 space-y-2 text-xs">
              {contacts.map((item) => (
                <div key={item.id} className="rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-3">
                  <div className="font-bold text-[#143e34]">
                    {item.name} {item.isPrimary && <span className="ml-1 rounded bg-[#fdf4df] px-1.5 py-0.5 text-[10px] text-[#8c6115]">主要</span>}
                  </div>
                  <div className="text-[11px] text-[#64736c]">{item.title || item.preferredChannel}</div>
                  <div className="mt-1 text-[11px]">
                    {item.phoneRaw ? <a href={`tel:${item.phoneRaw}`} className="font-semibold text-[#143e34] underline">{item.phoneRaw}</a> : "—"} · {item.emailRaw || "—"}
                  </div>
                </div>
              ))}
              {!contacts.length && <p className="text-xs text-[#7c8a84]">暂无联系人</p>}
            </div>
          </section>
        </div>

        {/* Addresses */}
        <section className="rounded-2xl border border-[#dedbd3] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg text-[#143e34]">收货与施工地址 · Addresses</h2>
            <button
              type="button"
              onClick={() => setAddressOpen((v) => !v)}
              className="rounded-lg bg-[#143e34] px-3 py-1.5 text-xs font-bold text-white"
            >
              + 添加地址
            </button>
          </div>
          {addressOpen && (
            <form onSubmit={submitAddress} className="mt-3 grid gap-2 rounded-xl bg-[#f4f2ed] p-3 text-xs sm:grid-cols-4">
              <select value={address.addressType} onChange={(e) => setAddress({ ...address, addressType: e.target.value })} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5">
                {["shipping", "project", "billing", "other"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <input placeholder="标签 (如 Irvine 工地)" value={address.label} onChange={(e) => setAddress({ ...address, label: e.target.value })} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
              <input required placeholder="街道地址 *" value={address.line1} onChange={(e) => setAddress({ ...address, line1: e.target.value })} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5 sm:col-span-2" />
              <input required placeholder="城市 *" value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
              <input placeholder="州 (CA)" value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
              <input placeholder="邮编 ZIP" value={address.postalCode} onChange={(e) => setAddress({ ...address, postalCode: e.target.value })} className="rounded-lg border border-[#cfd7d2] bg-white px-2.5 py-1.5" />
              <button disabled={saving} className="rounded-lg bg-[#143e34] py-1.5 font-bold text-white">
                保存地址
              </button>
            </form>
          )}
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {addresses.map((item) => {
              const full = `${item.line1}${item.line2 ? ` ${item.line2}` : ""}, ${item.city}, ${item.state} ${item.postalCode}`;
              return (
                <div key={item.id} className="rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-3 text-xs">
                  <div className="font-bold text-[#143e34]">
                    {item.label || item.addressType} {item.isDefault ? "· 默认" : ""}
                  </div>
                  <a href={googleMapsUrl(full)} target="_blank" rel="noreferrer" className="mt-1 block text-[#1f5b49] hover:underline">
                    📍 {full} ↗
                  </a>
                </div>
              );
            })}
            {!addresses.length && <p className="text-xs text-[#7c8a84]">暂无保存地址</p>}
          </div>
        </section>

        {/* Order History */}
        <section className="overflow-hidden rounded-2xl border border-[#dedbd3] bg-white shadow-xs">
          <div className="border-b border-[#e8e5de] bg-[#f8faf8] px-5 py-3.5 font-serif text-lg text-[#143e34]">
            关联历史订单 ({orders.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e8e5de] bg-[#fbfcfb] text-[10px] uppercase text-[#6b7a74]">
                  <th className="px-4 py-3">订单号</th>
                  <th className="px-4 py-3">项目名称</th>
                  <th className="px-4 py-3">阶段</th>
                  <th className="px-4 py-3 text-right">总额</th>
                  <th className="px-4 py-3 text-right">待收尾款</th>
                  <th className="px-4 py-3 text-right">更新日期</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {orders.map((order) => {
                  const st = stageBadge(order.status);
                  return (
                    <tr key={order.id} className="hover:bg-[#f6faf7]">
                      <td className="px-4 py-3 font-mono font-bold text-[#143e34]">
                        <Link href={`/orders/${order.orderNumber}`} className="hover:underline">
                          #{order.orderNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-semibold">{order.projectName || "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${st.badge}`}>{st.zh}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {order.grandTotal === undefined ? "受保护" : `${order.currency} ${order.grandTotal.toFixed(2)}`}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#b45439]">
                        {order.balanceDue === undefined ? "受保护" : `${order.currency} ${order.balanceDue.toFixed(2)}`}
                      </td>
                      <td className="px-4 py-3 text-right text-[#6b7a74]">{new Date(order.updatedAt).toLocaleDateString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!orders.length && <div className="p-8 text-center text-xs text-[#7c8a84]">暂无关联订单</div>}
          </div>
        </section>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-[#687871]">{label}</dt>
      <dd className="text-right font-semibold text-[#143e34]">{String(value || "—")}</dd>
    </div>
  );
}
