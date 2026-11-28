"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type PackageItem = {
  id: number;
  packageCode: string;
  status: string;
  windowCodesJson: string;
  releasedAt: string | null;
};

type Fulfillment = {
  id: number;
  reference: string;
  mode: string;
  status: string;
  carrier: string;
  trackingNumber: string;
  trackingUrl: string;
  shippedAt: string | null;
  deliveredAt: string | null;
  pickupReadyAt: string | null;
  pickupAppointmentAt: string | null;
  warehouseInstructions: string;
  authorizedPickupPerson: string;
  packages: PackageItem[];
  signatures: { id: number; printedName: string; releasedBy: string; evidenceSha256: string; signedAt: string }[];
};

type Lang = "zh" | "en";

const labels: Record<string, [string, string]> = {
  shipment: ["跨境发货", "Shipment"],
  local_delivery: ["本地配送", "Local Delivery"],
  installer_pickup: ["安装师傅自提", "Installer Pickup"],
  customer_pickup: ["客户仓库自提", "Customer Pickup"],
  preparing: ["备货打包中", "Preparing"],
  ready_for_pickup: ["已到仓可自提", "Ready for Pickup"],
  shipped: ["已发出", "Shipped"],
  in_transit: ["运输在途", "In Transit"],
  delivered: ["已签收送达", "Delivered"],
  exception: ["物流异常", "Exception"],
  partially_released: ["部分交付", "Partially Released"],
  completed: ["已全部交付", "Completed"],
  released: ["已交付", "Released"],
};

export default function CustomerFulfillmentPage() {
  const [items, setItems] = useState<Fulfillment[]>([]);
  const [lang, setLang] = useState<Lang>("zh");
  const [message, setMessage] = useState("");
  const [signing, setSigning] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [form, setForm] = useState({ pickupCode: "", printedName: "", signatureText: "", releasedBy: "" });

  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);
  const label = (value: string) => labels[value]?.[lang === "zh" ? 0 : 1] || value;
  const locale = lang === "zh" ? "zh-CN" : "en-US";

  const load = () =>
    fetch("/api/v4/customer-fulfillment", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setItems(data.fulfillments || []));

  useEffect(() => {
    void load();
  }, []);

  const startSigning = (id: number) => {
    setSigning(id);
    setSelected([]);
    setMessage("");
    setForm({ pickupCode: "", printedName: "", signatureText: "", releasedBy: "" });
  };

  const cancelSigning = () => {
    setSigning(null);
    setSelected([]);
  };

  const sign = async (fulfillment: Fulfillment) => {
    if (submitting || !selected.length || !form.pickupCode || !form.printedName || !form.signatureText || !form.releasedBy) return;
    setSubmitting(true);
    setMessage("");
    try {
      const response = await fetch("/api/v4/customer-fulfillment/pickup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `pickup-${crypto.randomUUID()}-${crypto.randomUUID()}`,
        },
        body: JSON.stringify({ ...form, fulfillmentId: fulfillment.id, packageIds: selected }),
      });
      const data = await response.json();
      setMessage(
        response.ok
          ? t("✓ 自提签收已记录并永久锁定。", "✓ Pickup handoff signed and locked.")
          : data.error || t("无法完成自提签收。", "Unable to complete pickup handoff."),
      );
      if (response.ok) {
        cancelSigning();
        await load();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · DELIVERY &amp; PICKUP
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("物流追踪与仓库自提签收", "Delivery Tracking & Warehouse Pickup")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t("仅显示经核实的发货、DHL 追踪与 Ontario 仓库自提状态，确保每一箱窗位准确交接。", "Displays verified carrier tracking, Ontario warehouse pickup readiness, and signed package handoffs.")}
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setLang(lang === "zh" ? "en" : "zh")}
              className="rounded-xl border border-white/25 px-3.5 py-2 text-white hover:bg-white/10"
            >
              {lang === "zh" ? "English" : "中文"}
            </button>
            <Link
              href="/customer-portal"
              className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34] hover:bg-[#e5be6d]"
            >
              ← {t("返回房产门户", "Properties")}
            </Link>
          </nav>
        </header>

        {message && (
          <div role="status" className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 text-xs font-semibold text-[#17603f]">
            {message}
          </div>
        )}

        {!items.length && (
          <section className="rounded-2xl border border-[#ddd7ca] bg-white p-10 text-center text-sm text-[#64736c]">
            {t("尚无物流与自提记录。", "No fulfillment records yet.")}
          </section>
        )}

        {items.map((fulfillment) => (
          <section key={fulfillment.id} className="space-y-4 rounded-2xl border border-[#ddd7ca] bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf1ee] pb-4">
              <div>
                <div className="font-mono text-[11px] text-[#7a8780]">
                  {fulfillment.reference} · {label(fulfillment.mode)}
                </div>
                <h2 className="mt-1 font-serif text-2xl text-[#143e34]">{label(fulfillment.status)}</h2>
              </div>
              {fulfillment.trackingUrl ? (
                <a
                  href={fulfillment.trackingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-[#d6aa58] px-4 py-2 text-xs font-bold text-[#143e34] hover:bg-[#e5be6d]"
                >
                  {t(`前往 ${fulfillment.carrier} 查件 ↗`, `Track with ${fulfillment.carrier} ↗`)}
                </a>
              ) : (
                <span className="rounded-full bg-[#eef5f1] px-3 py-1 text-xs font-semibold text-[#143e34]">
                  {fulfillment.carrier || t("仓库自提 / 本地交付", "Warehouse / Local")}
                </span>
              )}
            </div>

            <div className="space-y-2 text-xs">
              {fulfillment.trackingNumber && (
                <div>
                  {t("追踪单号", "Tracking #")}: <strong className="font-mono text-[#143e34]">{fulfillment.trackingNumber}</strong>
                </div>
              )}
              {fulfillment.pickupReadyAt && (
                <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-3.5 py-2.5 font-semibold text-[#17603f]">
                  ✓ {t("已确认到仓可自提", "Pickup Ready Confirmed")} · {new Date(fulfillment.pickupReadyAt).toLocaleString(locale)}
                </div>
              )}
              {fulfillment.pickupAppointmentAt && (
                <div>
                  {t("预约自提时间", "Pickup Appointment")}: <strong>{new Date(fulfillment.pickupAppointmentAt).toLocaleString(locale)}</strong>
                </div>
              )}
              {fulfillment.authorizedPickupPerson && (
                <div>
                  {t("授权自提人", "Authorized Pickup Person")}: <strong>{fulfillment.authorizedPickupPerson}</strong>
                </div>
              )}
              {fulfillment.warehouseInstructions && (
                <div className="rounded-xl bg-[#f6f4ee] p-3.5 text-[#45564f]">
                  <strong className="block text-[#143e34]">{t("仓库自提说明", "Warehouse Instructions")}</strong>
                  <span className="mt-1 block">{fulfillment.warehouseInstructions}</span>
                </div>
              )}
            </div>

            <div>
              <h3 className="font-serif text-lg text-[#143e34]">{t("包裹与对应窗位", "Packages & Window Codes")}</h3>
              <div className="mt-2 space-y-2 text-xs">
                {fulfillment.packages.map((pkg) => {
                  let codes = "—";
                  try {
                    const arr = JSON.parse(pkg.windowCodesJson);
                    if (Array.isArray(arr) && arr.length) codes = arr.join(", ");
                  } catch {
                    codes = pkg.windowCodesJson || "—";
                  }
                  return (
                    <label
                      key={pkg.id}
                      className="grid items-center gap-2 rounded-xl border border-[#e3eae6] bg-[#f8faf8] px-3.5 py-2.5 sm:grid-cols-12"
                    >
                      <span className="sm:col-span-1">
                        <input
                          aria-label={t(`选择包裹 ${pkg.packageCode}`, `Select package ${pkg.packageCode}`)}
                          disabled={!!pkg.releasedAt || signing !== fulfillment.id || submitting}
                          type="checkbox"
                          checked={selected.includes(pkg.id)}
                          onChange={(e) =>
                            setSelected(e.target.checked ? [...selected, pkg.id] : selected.filter((x) => x !== pkg.id))
                          }
                        />
                      </span>
                      <strong className="font-mono text-[#143e34] sm:col-span-3">{pkg.packageCode}</strong>
                      <span className="text-[#5e6e67] sm:col-span-5">{codes}</span>
                      <span className="font-bold text-[#17603f] sm:col-span-3 sm:text-right">{label(pkg.status)}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {fulfillment.mode === "customer_pickup" &&
              fulfillment.packages.some((pkg) => !pkg.releasedAt) &&
              (signing === fulfillment.id ? (
                <div className="space-y-3 rounded-2xl border border-[#e6d5a9] bg-[#fdfaf1] p-4 text-xs">
                  <p className="font-semibold text-[#6e5114]">
                    {t("请勾选本次现场领取的包裹，由客户与仓库交付员工当场核对并完成签收。", "Select physically collected packages and complete the handoff with the customer and releasing staff.")}
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      placeholder={t("自提验证码 *", "Pickup Code *")}
                      value={form.pickupCode}
                      onChange={(e) => setForm({ ...form, pickupCode: e.target.value })}
                      className="rounded-xl border border-[#dec996] bg-white px-3.5 py-2.5"
                    />
                    <input
                      placeholder={t("客户姓名 *", "Customer Printed Name *")}
                      value={form.printedName}
                      onChange={(e) => setForm({ ...form, printedName: e.target.value })}
                      className="rounded-xl border border-[#dec996] bg-white px-3.5 py-2.5"
                    />
                    <input
                      placeholder={t("客户完整法律签名 *", "Customer Legal Signature *")}
                      value={form.signatureText}
                      onChange={(e) => setForm({ ...form, signatureText: e.target.value })}
                      className="rounded-xl border border-[#dec996] bg-white px-3.5 py-2.5 font-serif italic"
                    />
                    <input
                      placeholder={t("交付员工姓名 *", "Releasing Employee Name *")}
                      value={form.releasedBy}
                      onChange={(e) => setForm({ ...form, releasedBy: e.target.value })}
                      className="rounded-xl border border-[#dec996] bg-white px-3.5 py-2.5"
                    />
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={cancelSigning}
                      className="rounded-xl border border-[#cfd7d2] bg-white px-4 py-2 font-semibold text-[#45564f]"
                    >
                      {t("取消", "Cancel")}
                    </button>
                    <button
                      type="button"
                      disabled={
                        submitting ||
                        !selected.length ||
                        !form.pickupCode ||
                        !form.printedName ||
                        !form.signatureText ||
                        !form.releasedBy
                      }
                      onClick={() => void sign(fulfillment)}
                      className="rounded-xl bg-[#143e34] px-5 py-2 font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
                    >
                      {submitting ? t("正在锁定…", "Locking…") : t("签署所选包裹交接", "Sign Selected Package Handoff")}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => startSigning(fulfillment.id)}
                  className="rounded-xl bg-[#143e34] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1e5749]"
                >
                  ✍️ {t("选择包裹并签署自提", "Select Packages & Sign Pickup")}
                </button>
              ))}

            {fulfillment.signatures.length > 0 && (
              <div className="space-y-1.5 border-t border-[#edf1ee] pt-3 text-xs">
                {fulfillment.signatures.map((sig) => (
                  <div key={sig.id} className="font-semibold text-[#17603f]">
                    ✓ {t("客户", "Customer")} {sig.printedName} / {t("交付员工", "Released by")} {sig.releasedBy} ·{" "}
                    {new Date(sig.signedAt).toLocaleString(locale)} · SHA {sig.evidenceSha256.slice(0, 12)}…
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
