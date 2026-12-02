"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import SignaturePadCanvas from "@/components/SignaturePadCanvas";
import { generateRodAccessories } from "@/lib/rod-accessories-engine";

type DocTab =
  | "quote"
  | "order_sheet"
  | "invoice"
  | "factory_po"
  | "qc"
  | "pickup"
  | "install"
  | "payments";

interface OrderDetail {
  id: number;
  order_no: string;
  customer_id: number;
  discount_rate: number;
  subtotal_usd: number;
  tax_usd: number;
  shipping_usd: number;
  payment_method: string;
  cc_surcharge_rate: number;
  cc_surcharge_amount: number;
  grand_total_usd: number;
  overall_status: string;
  created_at: string;
  paid_usd: number;
  balance_due_usd: number;
  total_cost_rmb?: number;
}

interface OrderItemRow {
  id: number;
  room_label: string;
  fabric_code: string;
  width_in: number;
  height_in: number;
  control_type: string;
  assigned_factory_id: number | null;
  assigned_factory_name: string;
  item_price_usd: number;
  item_cost_rmb?: number;
}

interface FactoryPoRow {
  id: number;
  po_no: string;
  order_id: number;
  factory_id: number;
  factory_name: string;
  factory_payable_rmb?: number;
  status: string;
  updated_at: string;
}

interface FulfillmentDocRow {
  id: number;
  order_id: number;
  doc_type: "qc" | "pickup" | "install";
  status: string;
  notes: string;
  signature_data: string;
  created_at: string;
}

interface PaymentRow {
  id: number;
  direction: "in_customer" | "out_factory" | "out_logistics";
  related_id: number;
  amount: number;
  currency: string;
  method: string;
  created_at: string;
}

interface CustomerInfo {
  id: number;
  displayName: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
}

const DOC_TABS: Array<{ key: DocTab; zh: string; en: string }> = [
  { key: "quote", zh: "1. 客户报价单", en: "Customer Quote" },
  { key: "order_sheet", zh: "2. 下单表", en: "Internal Order Sheet" },
  { key: "invoice", zh: "3. 批发 Invoice", en: "Wholesale Invoice" },
  { key: "factory_po", zh: "4. 工厂单独订货单", en: "Factory PO" },
  { key: "qc", zh: "5. 到货查验单", en: "Receiving QC Sheet" },
  { key: "pickup", zh: "6. 客户提货单", en: "Customer Pick-up Slip" },
  { key: "install", zh: "7. 安装单", en: "Installation Work Order" },
  { key: "payments", zh: "8. 钱款记录", en: "Payment Ledger" },
];

function money(n: number | undefined | null) {
  return `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function MasterOrderDocumentsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const orderId = params?.id || "";

  const [activeTab, setActiveTab] = useState<DocTab>("quote");
  const [selectedPoId, setSelectedPoId] = useState<number | null>(null);
  const [userRole, setUserRole] = useState<string>("");
  const [customer, setCustomer] = useState<CustomerInfo | null>(null);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [items, setItems] = useState<OrderItemRow[]>([]);
  const [factoryPos, setFactoryPos] = useState<FactoryPoRow[]>([]);
  const [docs, setDocs] = useState<FulfillmentDocRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Fulfillment form states
  const [qcCartons, setQcCartons] = useState("1");
  const [qcLabelMatch, setQcLabelMatch] = useState(true);
  const [qcHardwareIntact, setQcHardwareIntact] = useState(true);
  const [qcNotes, setQcNotes] = useState("");

  const [pickupReceiver, setPickupReceiver] = useState("");
  const [pickupNotes, setPickupNotes] = useState("");

  const [installAddress, setInstallAddress] = useState("");
  const [installNotes, setInstallNotes] = useState("");
  const [installSignature, setInstallSignature] = useState("");
  const [savingDoc, setSavingDoc] = useState(false);

  // Payment ledger form
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("zelle");
  const [payDirection, setPayDirection] = useState<"in_customer" | "out_factory" | "out_logistics">("in_customer");
  const [savingPayment, setSavingPayment] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load order");

      setUserRole(data.user?.role || "");
      setCustomer(data.customer || null);
      setOrder(data.order || null);
      setItems(Array.isArray(data.items) ? data.items : []);
      const posList: FactoryPoRow[] = Array.isArray(data.factory_pos) ? data.factory_pos : [];
      setFactoryPos(posList);
      setSelectedPoId((prev) => (prev !== null ? prev : posList[0]?.id ?? null));
      const docList: FulfillmentDocRow[] = Array.isArray(data.fulfillment_docs) ? data.fulfillment_docs : [];
      setDocs(docList);
      setPayments(Array.isArray(data.payment_records) ? data.payment_records : []);

      const qcDoc = docList.find((d) => d.doc_type === "qc");
      if (qcDoc) setQcNotes(qcDoc.notes || "");
      const pickupDoc = docList.find((d) => d.doc_type === "pickup");
      if (pickupDoc) setPickupNotes(pickupDoc.notes || "");
      const installDoc = docList.find((d) => d.doc_type === "install");
      if (installDoc) {
        setInstallNotes(installDoc.notes || "");
        setInstallSignature(installDoc.signature_data || "");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [orderId, router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const tabParam = new URLSearchParams(window.location.search).get("tab") as DocTab | null;
      if (tabParam && DOC_TABS.some((t) => t.key === tabParam)) {
        setActiveTab(tabParam);
      }
      void loadOrder();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadOrder]);

  const activePo = useMemo(() => {
    if (factoryPos.length === 0) return null;
    return factoryPos.find((po) => po.id === selectedPoId) || factoryPos[0];
  }, [factoryPos, selectedPoId]);

  const activePoItems = useMemo(() => {
    if (!activePo) return [];
    return items.filter((it) => it.assigned_factory_id === activePo.factory_id);
  }, [activePo, items]);

  const orderRodBom = useMemo(
    () =>
      generateRodAccessories(
        items.map((it) => ({
          room_label: it.room_label,
          category: it.fabric_code.startsWith("DRP-")
            ? "Drapery"
            : it.fabric_code.startsWith("ROD-") || it.fabric_code.startsWith("TRK-")
              ? "Track"
              : undefined,
          fabric_code: it.fabric_code,
          width_in: it.width_in,
          qty: 1,
          control_type: it.control_type,
        })),
      ),
    [items],
  );

  const activePoRodBom = useMemo(
    () =>
      generateRodAccessories(
        activePoItems.map((it) => ({
          room_label: it.room_label,
          category: it.fabric_code.startsWith("DRP-")
            ? "Drapery"
            : it.fabric_code.startsWith("ROD-") || it.fabric_code.startsWith("TRK-")
              ? "Track"
              : undefined,
          fabric_code: it.fabric_code,
          width_in: it.width_in,
          qty: 1,
          control_type: it.control_type,
        })),
      ),
    [activePoItems],
  );

  const saveFulfillmentDoc = async (docType: "qc" | "pickup" | "install", notes: string, signatureData = "") => {
    if (!order) return;
    setSavingDoc(true);
    setToast("");
    setError("");
    try {
      const res = await fetch(`/api/orders/${order.id}/docs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc_type: docType,
          status: "completed",
          notes,
          signature_data: signatureData,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save document");
      setToast(`Saved ${docType.toUpperCase()} document successfully.`);
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingDoc(false);
    }
  };

  const handleRecordPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setSavingPayment(true);
    setToast("");
    setError("");
    try {
      const res = await fetch(`/api/orders/${order.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          direction: payDirection,
          amount: Number(payAmount),
          currency: payDirection === "out_factory" ? "RMB" : "USD",
          method: payMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Payment recording failed");
      setPayAmount("");
      setToast("Payment recorded in ledger.");
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment recording failed");
    } finally {
      setSavingPayment(false);
    }
  };

  const canEditDocs = userRole === "admin" || userRole === "staff";
  const isPaidInFull = order ? order.balance_due_usd <= 0.01 : false;
  const discountAmount = order ? Math.round(order.subtotal_usd * order.discount_rate * 100) / 100 : 0;
  const subtotalAfterDiscount = order ? Math.round((order.subtotal_usd - discountAmount) * 100) / 100 : 0;

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f4f2ed] p-8 text-center text-sm text-[#5a6c65]">
        Loading Master Order &amp; 8-Document Center...
      </main>
    );
  }

  if (!order) {
    return (
      <main className="min-h-screen bg-[#f4f2ed] p-8 text-center">
        <div className="mx-auto max-w-md rounded-2xl border border-[#e7b5ac] bg-white p-6 text-sm text-[#963c31]">
          {error || "Order not found"}
        </div>
        <Link href="/dashboard/orders/new" className="mt-4 inline-block text-xs font-bold text-[#143e34] underline">
          ← Create New Order
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f2ed] px-4 py-6 text-[#18352c] print:bg-white print:p-0 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Top Action Bar (hidden when printing) */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#143e34] p-5 text-white shadow-sm print:hidden">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL LLC · 8-DOCUMENT CENTER
            </div>
            <h1 className="mt-1 font-serif text-2xl">
              Master Order {order.order_no}
            </h1>
            <p className="mt-0.5 text-xs text-[#cde0d8]">
              {customer?.companyName || customer?.displayName} · {items.length} Window Items ·{" "}
              {factoryPos.length} Auto-Split Factory PO(s)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl bg-[#d6aa58] px-4 py-2 font-extrabold text-[#143e34] hover:bg-[#c89a45]"
            >
              🖨 Print / Export PDF
            </button>
            <Link
              href="/dashboard/orders/new"
              className="rounded-xl border border-white/25 px-3.5 py-2 font-bold text-white hover:bg-white/10"
            >
              + 新建订单
            </Link>
            <Link
              href="/erp"
              className="rounded-xl border border-white/25 px-3.5 py-2 font-bold text-white hover:bg-white/10"
            >
              ERP
            </Link>
          </div>
        </header>

        {/* 8-Tab Switcher (hidden when printing) */}
        <nav className="grid grid-cols-2 gap-2 sm:grid-cols-4 print:hidden">
          {DOC_TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? "border-[#143e34] bg-[#143e34] text-white shadow-xs"
                    : "border-[#d6ddd9] bg-white text-[#18352c] hover:border-[#143e34]"
                }`}
              >
                <div className="text-xs font-bold">{tab.zh}</div>
                <div className={`text-[10px] ${active ? "text-[#ecd091]" : "text-[#687871]"}`}>
                  {tab.en}
                </div>
              </button>
            );
          })}
        </nav>

        {error && (
          <div className="rounded-xl border border-[#e7b5ac] bg-[#fff0ec] px-4 py-2.5 text-xs font-semibold text-[#963c31] print:hidden">
            {error}
          </div>
        )}
        {toast && (
          <div className="rounded-xl border border-[#b9dfc7] bg-[#edf9f1] px-4 py-2.5 text-xs font-semibold text-[#17603f] print:hidden">
            {toast}
          </div>
        )}

        {/* Printable Document Surface */}
        <article className="rounded-2xl border border-[#dedbd3] bg-white p-6 shadow-xs print:rounded-none print:border-0 print:p-2 print:shadow-none sm:p-8">
          {/* Shared Letterhead */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#143e34] pb-4">
            <div>
              <div className="font-serif text-xl font-bold text-[#143e34]">
                BRAUN INTERNATIONAL LLC
              </div>
              <div className="text-[11px] font-semibold text-[#687871]">
                Sun Shades / Braun Blinds · Custom Window Treatments · Southern California
              </div>
            </div>
            <div className="text-right text-xs">
              <div className="font-bold text-[#143e34]">
                {DOC_TABS.find((t) => t.key === activeTab)?.zh} ·{" "}
                {DOC_TABS.find((t) => t.key === activeTab)?.en}
              </div>
              <div className="font-mono text-[11px] text-[#5a6c65]">
                Order No: {order.order_no}
              </div>
              <div className="text-[11px] text-[#687871]">
                Date: {new Date(order.created_at).toLocaleDateString("en-US")}
              </div>
            </div>
          </div>

          {/* TAB 1: Customer Quote */}
          {activeTab === "quote" && (
            <div className="mt-5 space-y-5 text-xs">
              <div className="grid gap-3 rounded-xl bg-[#f8faf8] p-4 sm:grid-cols-2">
                <div>
                  <div className="text-[10px] font-bold uppercase text-[#687871]">Prepared For</div>
                  <div className="mt-1 font-bold text-[#143e34]">
                    {customer?.companyName || customer?.displayName}
                  </div>
                  <div className="text-[#5a6c65]">{customer?.email} {customer?.phone ? `· ${customer.phone}` : ""}</div>
                </div>
                <div className="sm:text-right">
                  <div className="text-[10px] font-bold uppercase text-[#687871]">Payment Method</div>
                  <div className="mt-1 font-bold uppercase text-[#143e34]">{order.payment_method.replace("_", " ")}</div>
                  <div className="text-[#5a6c65]">Quote valid for 14 days</div>
                </div>
              </div>

              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#cfd7d2] text-[11px] uppercase text-[#5a6c65]">
                    <th className="py-2">#</th>
                    <th className="py-2">Room / Window</th>
                    <th className="py-2">Fabric Code</th>
                    <th className="py-2">Dimensions (W × H)</th>
                    <th className="py-2">Control</th>
                    <th className="py-2 text-right">Amount (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ef]">
                  {items.map((it, idx) => (
                    <tr key={it.id}>
                      <td className="py-2.5 font-mono">{idx + 1}</td>
                      <td className="py-2.5 font-semibold">{it.room_label || `Window ${idx + 1}`}</td>
                      <td className="py-2.5 font-mono">{it.fabric_code}</td>
                      <td className="py-2.5 font-mono">
                        {it.width_in}&quot; × {it.height_in}&quot;
                      </td>
                      <td className="py-2.5">{it.control_type}</td>
                      <td className="py-2.5 text-right font-mono font-bold">{money(it.item_price_usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="ml-auto max-w-xs space-y-1.5 border-t border-[#cfd7d2] pt-3">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-mono">{money(order.subtotal_usd)}</span>
                </div>
                <div className="flex justify-between text-[#17603f]">
                  <span>Tier Discount ({(order.discount_rate * 100).toFixed(1)}% Locked)</span>
                  <span className="font-mono">-{money(discountAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax</span>
                  <span className="font-mono">{money(order.tax_usd)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span className="font-mono">{money(order.shipping_usd)}</span>
                </div>
                {order.cc_surcharge_amount > 0 && (
                  <div className="flex justify-between font-bold text-[#9b5516]">
                    <span>Credit Card Surcharge (3.5%)</span>
                    <span className="font-mono">+{money(order.cc_surcharge_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t-2 border-[#143e34] pt-2 text-base font-extrabold text-[#143e34]">
                  <span>Grand Total</span>
                  <span className="font-mono">{money(order.grand_total_usd)}</span>
                </div>
              </div>

              <div className="rounded-xl border border-[#efd7b6] bg-[#fff9eb] p-3.5 text-[11px] text-[#7a4615]">
                <strong>Payment Policy Notice:</strong> Credit Card payments incur a mandatory{" "}
                <strong>3.5% processing surcharge</strong>. Payments made via{" "}
                <strong>Zelle, Check, Wire Transfer, or RMB carry a 0% fee</strong>.
              </div>
            </div>
          )}

          {/* TAB 2: Internal Order Sheet */}
          {activeTab === "order_sheet" && (
            <div className="mt-5 space-y-5 text-xs">
              <div className="rounded-xl bg-[#f8faf8] p-4">
                <div className="font-bold text-[#143e34]">Internal Technical Verification Sheet (下单表)</div>
                <p className="mt-1 text-[#5a6c65]">
                  Verify all dimensions, valances, mounting brackets, motor power sources, and factory assignments prior to releasing production POs.
                </p>
              </div>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#cfd7d2] text-[11px] uppercase text-[#5a6c65]">
                    <th className="py-2">#</th>
                    <th className="py-2">Room</th>
                    <th className="py-2">Fabric</th>
                    <th className="py-2">W × H (in)</th>
                    <th className="py-2">Control / Motor</th>
                    <th className="py-2">Valance &amp; Brackets</th>
                    <th className="py-2">Assigned Factory</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ef]">
                  {items.map((it, idx) => (
                    <tr key={it.id}>
                      <td className="py-2.5 font-mono">{idx + 1}</td>
                      <td className="py-2.5 font-semibold">{it.room_label}</td>
                      <td className="py-2.5 font-mono">{it.fabric_code}</td>
                      <td className="py-2.5 font-mono">
                        {it.width_in}&quot; × {it.height_in}&quot;
                      </td>
                      <td className="py-2.5">{it.control_type}</td>
                      <td className="py-2.5 text-[#5a6c65]">Standard Cassette + L-Brackets</td>
                      <td className="py-2.5 font-semibold text-[#143e34]">{it.assigned_factory_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="rounded-xl border border-[#dfe6e1] p-4">
                <div className="font-bold text-[#143e34]">Workshop Verification Checklist</div>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[#45564f]">
                  <li>Confirm inside/outside mount deductions match window frame depth.</li>
                  <li>Verify motor charging port / hardwired power location for motorized units.</li>
                  <li>Cross-check auto-split Factory POs ({factoryPos.map((p) => p.po_no).join(", ") || "None"}).</li>
                </ul>
              </div>
              {orderRodBom.rows.length > 0 && (
                <div className="rounded-xl border border-[#cfd7d2] bg-[#f8faf8] p-4">
                  <div className="font-bold text-[#143e34]">
                    🔩 五金轨道主杆切割及配件装配清单 (Auto-Generated Rod &amp; Hardware BOM)
                  </div>
                  <table className="mt-2 w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#cfd7d2] text-[10px] uppercase text-[#5a6c65]">
                        <th className="py-1.5">配件名称 / Accessory</th>
                        <th className="py-1.5">规格</th>
                        <th className="py-1.5 text-right">数量</th>
                        <th className="py-1.5 pl-3">备注</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e4e8e5]">
                      {orderRodBom.rows.map((r) => (
                        <tr key={r.key}>
                          <td className="py-1.5 font-semibold">
                            {r.nameZh} ({r.nameEn})
                          </td>
                          <td className="py-1.5 text-[#5a6c65]">{r.spec}</td>
                          <td className="py-1.5 text-right font-mono font-bold">
                            {r.qty} {r.unit}
                          </td>
                          <td className="py-1.5 pl-3 text-[#687871]">{r.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Wholesale Invoice */}
          {activeTab === "invoice" && (
            <div className="mt-5 space-y-5 text-xs">
              <div className="flex flex-wrap justify-between gap-4 rounded-xl bg-[#f8faf8] p-4">
                <div>
                  <div className="text-[10px] font-bold uppercase text-[#687871]">Bill To</div>
                  <div className="mt-1 text-sm font-bold text-[#143e34]">
                    {customer?.companyName || customer?.displayName}
                  </div>
                  <div className="text-[#5a6c65]">{customer?.email}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase text-[#687871]">Commercial Invoice</div>
                  <div className="mt-1 font-mono text-sm font-bold text-[#143e34]">INV-{order.order_no}</div>
                  <div className="font-bold text-[#9b5516]">
                    Balance Due: {money(order.balance_due_usd)}
                  </div>
                </div>
              </div>

              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#cfd7d2] text-[11px] uppercase text-[#5a6c65]">
                    <th className="py-2">Description</th>
                    <th className="py-2">Fabric</th>
                    <th className="py-2">Size</th>
                    <th className="py-2 text-right">Line Total (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ef]">
                  {items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2.5 font-semibold">
                        {it.room_label} ({it.control_type})
                      </td>
                      <td className="py-2.5 font-mono">{it.fabric_code}</td>
                      <td className="py-2.5 font-mono">
                        {it.width_in}&quot; × {it.height_in}&quot;
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold">{money(it.item_price_usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="ml-auto max-w-xs space-y-1.5 border-t border-[#cfd7d2] pt-3">
                <div className="flex justify-between">
                  <span>Subtotal After Discount</span>
                  <span className="font-mono">{money(subtotalAfterDiscount)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax + Shipping</span>
                  <span className="font-mono">{money(order.tax_usd + order.shipping_usd)}</span>
                </div>
                {order.cc_surcharge_amount > 0 && (
                  <div className="flex justify-between font-semibold text-[#9b5516]">
                    <span>Credit Card Fee (3.5%)</span>
                    <span className="font-mono">{money(order.cc_surcharge_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t-2 border-[#143e34] pt-2 text-base font-extrabold text-[#143e34]">
                  <span>Grand Total</span>
                  <span className="font-mono">{money(order.grand_total_usd)}</span>
                </div>
                <div className="flex justify-between text-[#17603f]">
                  <span>Amount Paid</span>
                  <span className="font-mono">-{money(order.paid_usd)}</span>
                </div>
                <div className="flex justify-between font-extrabold text-[#963c31]">
                  <span>Balance Due</span>
                  <span className="font-mono">{money(order.balance_due_usd)}</span>
                </div>
              </div>

              <div className="rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-4 text-[11px] text-[#45564f]">
                <div className="font-bold text-[#143e34]">Remittance / Payment Instructions</div>
                <p className="mt-1">
                  • <strong>Zelle (0% Fee):</strong> accounting@braunblinds.com (Reference: {order.order_no})
                </p>
                <p>• <strong>Check (0% Fee):</strong> Payable to BRAUN INTERNATIONAL LLC</p>
                <p>• <strong>Wire Transfer (0% Fee):</strong> Contact accounting for ABA/SWIFT instructions</p>
                <p>• <strong>Credit Card (+3.5% Surcharge):</strong> Online payment link issued upon request</p>
              </div>
            </div>
          )}

          {/* TAB 4: Factory PO (STRICTLY HIDES CUSTOMER PRICING) */}
          {activeTab === "factory_po" && (
            <div className="mt-5 space-y-5 text-xs">
              {factoryPos.length === 0 ? (
                <div className="rounded-xl bg-[#f8faf8] p-6 text-center text-[#5a6c65]">
                  No Factory POs were generated for this order.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 print:hidden">
                    <span className="font-bold text-[#5a6c65]">Select Factory PO:</span>
                    {factoryPos.map((po) => (
                      <button
                        key={po.id}
                        type="button"
                        onClick={() => setSelectedPoId(po.id)}
                        className={`rounded-xl border px-3 py-1.5 font-bold ${
                          activePo?.id === po.id
                            ? "border-[#143e34] bg-[#143e34] text-white"
                            : "border-[#cfd7d2] bg-white text-[#143e34]"
                        }`}
                      >
                        {po.po_no} · {po.factory_name}
                      </button>
                    ))}
                  </div>

                  {activePo && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap justify-between gap-4 rounded-xl border border-[#cfd7d2] bg-[#f8faf8] p-4">
                        <div>
                          <div className="text-[10px] font-bold uppercase text-[#687871]">
                            Manufacturing Purchase Order (工厂单独订货单)
                          </div>
                          <div className="mt-1 font-mono text-base font-extrabold text-[#143e34]">
                            {activePo.po_no}
                          </div>
                          <div className="font-semibold text-[#45564f]">
                            Factory: #{activePo.factory_id} · {activePo.factory_name}
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="inline-block rounded-full bg-[#e5f1ea] px-3 py-1 font-bold text-[#17603f]">
                            Status: {activePo.status}
                          </span>
                          <div className="mt-1 text-[11px] text-[#687871]">
                            Master Ref: {order.order_no}
                          </div>
                        </div>
                      </div>

                      {/* STRICTLY NO CUSTOMER PRICING COLUMNS */}
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="border-b border-[#cfd7d2] text-[11px] uppercase text-[#5a6c65]">
                            <th className="py-2">#</th>
                            <th className="py-2">Room / Label</th>
                            <th className="py-2">Fabric Code</th>
                            <th className="py-2">Width (in)</th>
                            <th className="py-2">Height (in)</th>
                            <th className="py-2">Control / Spec</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#eef1ef]">
                          {activePoItems.map((it, idx) => (
                            <tr key={it.id}>
                              <td className="py-2.5 font-mono">{idx + 1}</td>
                              <td className="py-2.5 font-semibold">{it.room_label}</td>
                              <td className="py-2.5 font-mono font-bold">{it.fabric_code}</td>
                              <td className="py-2.5 font-mono">{it.width_in}&quot;</td>
                              <td className="py-2.5 font-mono">{it.height_in}&quot;</td>
                              <td className="py-2.5">{it.control_type}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <div className="rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-3 text-[11px] text-[#5a6c65]">
                        * Customer retail/wholesale pricing is intentionally omitted from all Factory Purchase Orders. Pack each window labeled with Room Name and Master Order #{order.order_no}.
                      </div>

                      {activePoRodBom.rows.length > 0 && (
                        <div className="rounded-xl border border-[#cfd7d2] bg-white p-4">
                          <div className="font-bold text-[#143e34]">
                            🔩 本工厂配发五金轨道及配件清单 (Factory Hardware Packing List — No Pricing)
                          </div>
                          <table className="mt-2 w-full border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-[#cfd7d2] text-[10px] uppercase text-[#5a6c65]">
                                <th className="py-1.5">配件名称</th>
                                <th className="py-1.5">规格</th>
                                <th className="py-1.5 text-right">打包数量</th>
                                <th className="py-1.5 pl-3">车间备注</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#eef1ef]">
                              {activePoRodBom.rows.map((r) => (
                                <tr key={r.key}>
                                  <td className="py-1.5 font-semibold">
                                    {r.nameZh} ({r.nameEn})
                                  </td>
                                  <td className="py-1.5 text-[#5a6c65]">{r.spec}</td>
                                  <td className="py-1.5 text-right font-mono font-bold">
                                    {r.qty} {r.unit}
                                  </td>
                                  <td className="py-1.5 pl-3 text-[#687871]">{r.note}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 5: Receiving QC Sheet */}
          {activeTab === "qc" && (
            <div className="mt-5 space-y-4 text-xs">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-bold text-[#5a6c65]">Carton Count Received</label>
                  <input
                    type="number"
                    min={1}
                    value={qcCartons}
                    onChange={(e) => setQcCartons(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2"
                  />
                </div>
                <label className="flex items-center gap-2 rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-3 font-semibold">
                  <input
                    type="checkbox"
                    checked={qcLabelMatch}
                    onChange={(e) => setQcLabelMatch(e.target.checked)}
                  />
                  Shipping Labels Match Order #{order.order_no}
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-3 font-semibold">
                  <input
                    type="checkbox"
                    checked={qcHardwareIntact}
                    onChange={(e) => setQcHardwareIntact(e.target.checked)}
                  />
                  No Outer Carton / Hardware Damage
                </label>
              </div>
              <div>
                <label className="block font-bold text-[#5a6c65]">Damage / QC Inspection Notes</label>
                <textarea
                  rows={4}
                  value={qcNotes}
                  onChange={(e) => setQcNotes(e.target.value)}
                  placeholder="Record carton condition, missing remotes/brackets, or fabric inspection observations..."
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] p-3"
                />
              </div>
              {canEditDocs && (
                <button
                  type="button"
                  disabled={savingDoc}
                  onClick={() =>
                    void saveFulfillmentDoc(
                      "qc",
                      `Cartons: ${qcCartons} | Labels Match: ${qcLabelMatch ? "YES" : "NO"} | Hardware Intact: ${qcHardwareIntact ? "YES" : "NO"} | Notes: ${qcNotes}`,
                    )
                  }
                  className="rounded-xl bg-[#143e34] px-4 py-2.5 font-bold text-white hover:bg-[#1e5749] disabled:opacity-50 print:hidden"
                >
                  {savingDoc ? "Saving..." : "Save Receiving QC Sheet"}
                </button>
              )}
              {docs.find((d) => d.doc_type === "qc") && (
                <div className="rounded-xl bg-[#edf9f1] p-3 text-[#17603f]">
                  <strong>Latest Saved QC Record:</strong> {docs.find((d) => d.doc_type === "qc")?.notes}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: Customer Pick-up Slip */}
          {activeTab === "pickup" && (
            <div className="mt-5 space-y-5 text-xs">
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                  isPaidInFull
                    ? "border-[#b9dfc7] bg-[#edf9f1] text-[#17603f]"
                    : "border-[#e7b5ac] bg-[#fff0ec] text-[#963c31]"
                }`}
              >
                <div>
                  <div className="text-sm font-extrabold">
                    {isPaidInFull
                      ? "✅ BALANCE VERIFIED — CLEARED FOR WAREHOUSE RELEASE"
                      : `⚠️ UNPAID BALANCE DUE: ${money(order.balance_due_usd)} — HOLD RELEASE UNTIL PAID`}
                  </div>
                  <div className="mt-0.5 text-[11px]">
                    Grand Total: {money(order.grand_total_usd)} · Paid: {money(order.paid_usd)} · Balance:{" "}
                    {money(order.balance_due_usd)}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-[#5a6c65]">Picked Up By (Name / Driver ID)</label>
                  <input
                    type="text"
                    value={pickupReceiver}
                    onChange={(e) => setPickupReceiver(e.target.value)}
                    placeholder="Full name of customer or courier"
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#5a6c65]">Release Notes</label>
                  <input
                    type="text"
                    value={pickupNotes}
                    onChange={(e) => setPickupNotes(e.target.value)}
                    placeholder="Loaded carton count, vehicle plate, etc."
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2"
                  />
                </div>
              </div>

              {canEditDocs && (
                <button
                  type="button"
                  disabled={savingDoc}
                  onClick={() =>
                    void saveFulfillmentDoc(
                      "pickup",
                      `Receiver: ${pickupReceiver || "Customer"} | Balance Verified: ${isPaidInFull ? "PAID" : `DUE ${money(order.balance_due_usd)}`} | ${pickupNotes}`,
                    )
                  }
                  className="rounded-xl bg-[#143e34] px-4 py-2.5 font-bold text-white hover:bg-[#1e5749] disabled:opacity-50 print:hidden"
                >
                  {savingDoc ? "Saving..." : "Confirm Warehouse Pick-up Release"}
                </button>
              )}
              {docs.find((d) => d.doc_type === "pickup") && (
                <div className="rounded-xl bg-[#f8faf8] p-3 text-[#45564f]">
                  <strong>Saved Pick-up Release:</strong> {docs.find((d) => d.doc_type === "pickup")?.notes}
                </div>
              )}
            </div>
          )}

          {/* TAB 7: Installation Work Order + Canvas Signature Pad */}
          {activeTab === "install" && (
            <div className="mt-5 space-y-5 text-xs">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-[#5a6c65]">Customer Installation Address</label>
                  <input
                    type="text"
                    value={installAddress}
                    onChange={(e) => setInstallAddress(e.target.value)}
                    placeholder="Street Address, City, CA ZIP"
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#5a6c65]">Installer / Hardware Notes</label>
                  <input
                    type="text"
                    value={installNotes}
                    onChange={(e) => setInstallNotes(e.target.value)}
                    placeholder="Ladder height, drywall anchors, motor limit programming..."
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2"
                  />
                </div>
              </div>

              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#cfd7d2] text-[11px] uppercase text-[#5a6c65]">
                    <th className="py-2">#</th>
                    <th className="py-2">Room / Window Mapping</th>
                    <th className="py-2">Fabric</th>
                    <th className="py-2">Size</th>
                    <th className="py-2">Hardware / Control Checklist</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ef]">
                  {items.map((it, idx) => (
                    <tr key={it.id}>
                      <td className="py-2 font-mono">{idx + 1}</td>
                      <td className="py-2 font-semibold">{it.room_label}</td>
                      <td className="py-2 font-mono">{it.fabric_code}</td>
                      <td className="py-2 font-mono">
                        {it.width_in}&quot; × {it.height_in}&quot;
                      </td>
                      <td className="py-2">☐ Brackets &nbsp; ☐ Level Check &nbsp; ☐ {it.control_type}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {orderRodBom.rows.length > 0 && (
                <div className="rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-4">
                  <div className="font-bold text-[#143e34]">
                    🔩 随车携带窗帘杆与五金配件核对表 (Installer Hardware Checklist)
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {orderRodBom.rows.map((r) => (
                      <div key={r.key} className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 border border-[#e4e8e5]">
                        <span>☐ {r.nameZh} ({r.nameEn})</span>
                        <span className="font-mono font-bold text-[#143e34]">
                          {r.qty} {r.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-4">
                <div className="font-bold text-[#143e34]">
                  Customer Completion Sign-Off (客户完工签收)
                </div>
                <p className="text-[11px] text-[#5a6c65]">
                  I confirm all custom window treatments listed above have been installed and tested to my satisfaction.
                </p>
                <SignaturePadCanvas
                  initialDataUrl={installSignature}
                  onSaveSignature={(dataUrl) => setInstallSignature(dataUrl)}
                  disabled={!canEditDocs}
                />
                {canEditDocs && (
                  <button
                    type="button"
                    disabled={savingDoc}
                    onClick={() =>
                      void saveFulfillmentDoc(
                        "install",
                        `Address: ${installAddress || "On file"} | Notes: ${installNotes}`,
                        installSignature,
                      )
                    }
                    className="mt-2 rounded-xl bg-[#143e34] px-4 py-2.5 font-bold text-white hover:bg-[#1e5749] disabled:opacity-50 print:hidden"
                  >
                    {savingDoc ? "Saving..." : "Save Installation Work Order & Signature"}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 8: Payment Ledger */}
          {activeTab === "payments" && (
            <div className="mt-5 space-y-5 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#dfe6e1] bg-[#f8faf8] p-4">
                  <div className="text-[11px] text-[#5a6c65]">Grand Total (Locked)</div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-[#143e34]">
                    {money(order.grand_total_usd)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#b9dfc7] bg-[#edf9f1] p-4">
                  <div className="text-[11px] text-[#17603f]">Total Customer Payments</div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-[#17603f]">
                    {money(order.paid_usd)}
                  </div>
                </div>
                <div
                  className={`rounded-xl border p-4 ${
                    isPaidInFull
                      ? "border-[#b9dfc7] bg-[#edf9f1] text-[#17603f]"
                      : "border-[#e7b5ac] bg-[#fff0ec] text-[#963c31]"
                  }`}
                >
                  <div className="text-[11px]">Unpaid Balance</div>
                  <div className="mt-1 font-mono text-xl font-extrabold">
                    {isPaidInFull ? "$0.00 (PAID)" : money(order.balance_due_usd)}
                  </div>
                </div>
              </div>

              {!isPaidInFull && (
                <div className="rounded-xl border border-[#efd7b6] bg-[#fff9eb] px-4 py-3 font-bold text-[#9b5516]">
                  ⚠️ Outstanding Unpaid Balance: {money(order.balance_due_usd)} USD remaining on Order {order.order_no}.
                </div>
              )}

              {canEditDocs && (
                <form
                  onSubmit={handleRecordPayment}
                  className="grid gap-3 rounded-xl border border-[#cfd7d2] bg-[#f8faf8] p-4 sm:grid-cols-4 print:hidden"
                >
                  <select
                    value={payDirection}
                    onChange={(e) =>
                      setPayDirection(e.target.value as "in_customer" | "out_factory" | "out_logistics")
                    }
                    className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-semibold"
                  >
                    <option value="in_customer">Customer Deposit / Balance (IN)</option>
                    {userRole === "admin" && <option value="out_factory">Factory Payout (OUT - RMB)</option>}
                    {userRole === "admin" && <option value="out_logistics">Logistics Payout (OUT - USD)</option>}
                  </select>
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="Amount"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-mono"
                  />
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-semibold"
                  >
                    <option value="zelle">Zelle</option>
                    <option value="check">Check</option>
                    <option value="wire">Wire Transfer</option>
                    <option value="rmb">RMB</option>
                    <option value="credit_card">Credit Card</option>
                  </select>
                  <button
                    type="submit"
                    disabled={savingPayment}
                    className="rounded-xl bg-[#143e34] px-4 py-2 font-bold text-white hover:bg-[#1e5749] disabled:opacity-50"
                  >
                    {savingPayment ? "Recording..." : "+ Record Payment"}
                  </button>
                </form>
              )}

              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#cfd7d2] text-[11px] uppercase text-[#5a6c65]">
                    <th className="py-2">Date</th>
                    <th className="py-2">Direction</th>
                    <th className="py-2">Method</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1ef]">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-[#687871]">
                        No payments recorded yet.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 text-[#5a6c65]">
                          {new Date(p.created_at).toLocaleString("en-US")}
                        </td>
                        <td className="py-2.5 font-semibold">{p.direction}</td>
                        <td className="py-2.5 uppercase">{p.method.replace("_", " ")}</td>
                        <td className="py-2.5 text-right font-mono font-bold">
                          {p.currency === "RMB" ? `¥${p.amount.toFixed(2)}` : money(p.amount)} {p.currency}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </div>
    </main>
  );
}
