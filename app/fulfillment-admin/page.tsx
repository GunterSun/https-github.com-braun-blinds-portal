"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { dhlTrackingUrl } from "@/lib/erp-ui-helpers";

type P = { id: number; name: string; customerId: number | null };
type W = { id: number; propertyId: number; code: string };
type F = {
  id: number;
  reference: string;
  mode: string;
  status: string;
  carrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  warehouseInstructions?: string;
  packages: { id: number; packageCode: string; status: string; windowCodesJson: string }[];
};

const labels: Record<string, [string, string]> = {
  shipment: ["快递/DHL发货", "Shipment"],
  shipping: ["跨境空运/快递", "Shipping"],
  local_delivery: ["本地配送", "Local Delivery"],
  installer_pickup: ["安装师傅自提", "Installer Pickup"],
  customer_pickup: ["客户仓库自提", "Customer Pickup"],
  warehouse_pickup: ["安大略仓库自提", "Warehouse Pickup"],
  preparing: ["备货打包中", "Preparing"],
  ready_for_pickup: ["可自提", "Ready for Pickup"],
  shipped: ["已发货", "Shipped"],
  in_transit: ["运输中", "In Transit"],
  delivered: ["已送达", "Delivered"],
  exception: ["异常待处理", "Exception"],
  partially_released: ["部分交付", "Partially Released"],
  completed: ["已完成", "Completed"],
  released: ["已交付", "Released"],
};

export default function FulfillmentAdminPage() {
  const [properties, setProperties] = useState<P[]>([]);
  const [windows, setWindows] = useState<W[]>([]);
  const [items, setItems] = useState<F[]>([]);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<"zh" | "en">("zh");
  const [form, setForm] = useState({
    propertyId: 0,
    reference: "",
    mode: "shipment",
    status: "in_transit",
    carrier: "DHL Express",
    trackingNumber: "",
    trackingUrl: "",
    warehouseInstructions: "2115 S. Hellman Ave, Unit E, Ontario, CA 91761 · Mon-Fri 10AM-5PM",
    authorizedPickupPerson: "",
    pickupAppointmentAt: "",
    windowIds: [] as number[],
  });

  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);
  const label = (value: string) => (labels[value] ? t(...labels[value]) : value);

  const load = () =>
    fetch("/api/v4/customer-fulfillment", { cache: "no-store" })
      .then((r) => {
        if (r.status === 401) {
          location.href = "/login";
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (!d) return;
        setProperties(d.properties || []);
        setWindows(d.windows || []);
        setItems(d.fulfillments || []);
        setLoading(false);
        setForm((x) => ({ ...x, propertyId: x.propertyId || d.properties?.[0]?.id || 0 }));
      });

  useEffect(() => {
    const frame = requestAnimationFrame(() => setSelected(Number(new URLSearchParams(location.search).get("fulfillment")) || 0));
    void load();
    return () => cancelAnimationFrame(frame);
  }, []);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const trackingUrl = form.trackingUrl || (form.trackingNumber && /dhl/i.test(form.carrier) ? dhlTrackingUrl(form.trackingNumber) : "");
    const r = await fetch("/api/v4/customer-fulfillment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, trackingUrl, packages: [{ packageCode: `PKG-${form.reference}-1`, windowIds: form.windowIds }] }),
    });
    const d = await r.json();
    setMessage(
      r.ok
        ? `✓ ${t("已建立配送/自提记录", "Fulfillment created")}${d.pickupCode ? ` · ${t("自提码：", "Pickup Code: ")}${d.pickupCode}` : ""}`
        : d.error || t("建立失败，请检查必填字段", "Creation failed."),
    );
    if (r.ok) await load();
  };

  const available = windows.filter((w) => w.propertyId === form.propertyId);

  return (
    <main className="min-h-screen bg-[#f3f0e9] px-4 py-6 text-[#20372f] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · FULFILLMENT &amp; DHL
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("客户物流追踪与仓库自提管理", "Fulfillment, DHL & Warehouse Pickup")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t("发布 DHL 追踪单号、本地送货或安大略仓库自提预约，自动同步到客户查单中心。", "Publish DHL tracking numbers, local delivery, or Ontario warehouse pickup details.")}
            </p>
          </div>
          <button type="button" onClick={() => setLang(lang === "zh" ? "en" : "zh")} className="rounded-lg border border-white/25 px-3.5 py-2 text-xs font-semibold text-white">
            {lang === "zh" ? "English" : "中文"}
          </button>
        </header>

        <form onSubmit={create} className="grid gap-3 rounded-2xl border border-[#ddd7ca] bg-white p-6 text-xs shadow-xs sm:grid-cols-3">
          <div className="font-serif text-xl text-[#143e34] sm:col-span-3">+ {t("新建发货 / 自提记录", "Create Fulfillment / Pickup Record")}</div>
          <label className="font-bold">
            {t("所属房产项目", "Property")}
            <select value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: +e.target.value, windowIds: [] })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal">
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="font-bold">
            {t("物流参考号 *", "Reference # *")}
            <input required placeholder="例如 FUL-2026-10006" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
          </label>
          <label className="font-bold">
            {t("履约方式", "Mode")}
            <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal">
              {["shipment", "local_delivery", "installer_pickup", "customer_pickup"].map((x) => (
                <option key={x} value={x}>
                  {label(x)}
                </option>
              ))}
            </select>
          </label>
          <label className="font-bold">
            {t("承运商", "Carrier")}
            <input value={form.carrier} onChange={(e) => setForm({ ...form, carrier: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
          </label>
          <label className="font-bold">
            {t("追踪单号 (Tracking #)", "Tracking Number")}
            <input value={form.trackingNumber} onChange={(e) => setForm({ ...form, trackingNumber: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
          </label>
          <label className="font-bold">
            {t("状态", "Status")}
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal">
              {["preparing", "ready_for_pickup", "shipped", "in_transit", "delivered", "exception"].map((x) => (
                <option key={x} value={x}>
                  {label(x)}
                </option>
              ))}
            </select>
          </label>
          <label className="font-bold sm:col-span-2">
            {t("仓库自提说明", "Warehouse Pickup Instructions")}
            <input value={form.warehouseInstructions} onChange={(e) => setForm({ ...form, warehouseInstructions: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
          </label>
          <label className="font-bold">
            {t("授权提货人", "Authorized Pickup Person")}
            <input value={form.authorizedPickupPerson} onChange={(e) => setForm({ ...form, authorizedPickupPerson: e.target.value })} className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal" />
          </label>
          {available.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#f8faf8] p-3 sm:col-span-3">
              <span className="font-bold text-[#143e34]">{t("本箱包含窗位：", "Windows in Package:")}</span>
              {available.map((w) => (
                <label key={w.id} className="flex items-center gap-1.5 font-mono">
                  <input
                    type="checkbox"
                    checked={form.windowIds.includes(w.id)}
                    onChange={(e) => setForm({ ...form, windowIds: e.target.checked ? [...form.windowIds, w.id] : form.windowIds.filter((x) => x !== w.id) })}
                  />
                  {w.code}
                </label>
              ))}
            </div>
          )}
          <div className="flex justify-end sm:col-span-3">
            <button type="submit" className="rounded-xl bg-[#143e34] px-5 py-2.5 font-bold text-white hover:bg-[#1e5749]">
              {t("发布物流/自提记录", "Publish Fulfillment Record")}
            </button>
          </div>
        </form>

        {message && <div className="rounded-xl border border-[#b9dcc9] bg-[#eaf2ed] px-4 py-3 text-xs font-semibold text-[#17603f]">{message}</div>}

        {selected > 0 && !loading && (
          <div className="text-xs">
            <Link href="/fulfillment-admin" className="font-bold text-[#143e34] underline">
              ← {t("查看全部配送记录", "View all records")}
            </Link>
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-[#ddd7ca] bg-white shadow-xs">
          <div className="border-b border-[#e8e5de] bg-[#f8faf8] px-5 py-3.5 font-serif text-lg text-[#143e34]">
            {t(`已发布配送与自提记录 (${items.length})`, `Fulfillment Records (${items.length})`)}
          </div>
          <div className="divide-y divide-[#edf1ee] text-xs">
            {items
              .filter((f) => !selected || f.id === selected)
              .map((f) => (
                <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#143e34]">{f.reference}</span>
                      <span className="rounded-full bg-[#eef5f1] px-2.5 py-0.5 text-[10px] font-bold text-[#1b5a47]">{label(f.mode)}</span>
                      <span className="rounded-full bg-[#fdf4df] px-2.5 py-0.5 text-[10px] font-bold text-[#8c6115]">{label(f.status)}</span>
                    </div>
                    {f.trackingNumber && (
                      <div className="mt-1 font-mono text-[11px]">
                        {f.carrier}:{" "}
                        <a href={f.trackingUrl || dhlTrackingUrl(f.trackingNumber)} target="_blank" rel="noreferrer" className="font-bold text-[#1f5b49] underline">
                          #{f.trackingNumber} ↗
                        </a>
                      </div>
                    )}
                    {f.warehouseInstructions && <div className="mt-0.5 text-[11px] text-[#64736c]">{f.warehouseInstructions}</div>}
                  </div>
                  <div className="text-[11px] text-[#64736c]">
                    {f.packages.map((p) => `${p.packageCode} (${JSON.parse(p.windowCodesJson).join(", ") || "All"})`).join(" · ")}
                  </div>
                </div>
              ))}
            {!items.length && <div className="p-8 text-center text-[#7c8a84]">{t("暂无配送记录", "No fulfillment records.")}</div>}
          </div>
        </section>
      </div>
    </main>
  );
}
