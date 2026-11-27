"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PortalLocale } from "@/lib/us-storefront-catalog";

type WindowEntry = {
  id: number;
  code: string;
  notes?: string;
  approvedMeasurement: { version: number; productType: string; mountType?: string } | null;
  statuses: Record<string, string>;
};

type RoomEntry = { id: number; name: string; windows: WindowEntry[] };

type PropertyEntry = {
  id: number;
  name: string;
  address: string;
  accessRole: string;
  quotes?: Array<{ id: number; quoteNumber: string; version: number; status: string; total: number; depositRequired: number; validUntil: string; signedAt?: string | null }>;
  invoices?: Array<{ id: number; invoiceNumber: string; status: string; total: number; depositRequired: number; dueDate: string }>;
  fulfillments?: Array<{ id: number; reference: string; mode: string; status: string; carrier: string; trackingNumber: string; trackingUrl: string; warehouseInstructions: string }>;
  serviceCases?: Array<{ id: number; category: string; description: string; status: string; resolution?: string }>;
  rooms: RoomEntry[];
};

const MILESTONES = [
  { key: "measure", zh: "1. 激光复尺", en: "1. Laser Measure" },
  { key: "quote", zh: "2. 报价签字", en: "2. Quote Signed" },
  { key: "invoice", zh: "3. 定金入账", en: "3. Deposit Paid" },
  { key: "shipment", zh: "4. 跨境发运", en: "4. In Transit" },
  { key: "install", zh: "5. 交付安装", en: "5. Delivery & Install" },
];

function computeStageIndex(p: PropertyEntry): number {
  if (p.fulfillments?.some((f) => f.status === "delivered")) return 4;
  if (p.fulfillments?.some((f) => f.status === "in_transit" || f.status === "shipped" || f.status === "preparing")) return 3;
  if (p.invoices?.some((i) => i.status === "paid" || i.status === "partially_paid")) return 2;
  if (p.quotes?.some((q) => q.status === "signed")) return 1;
  return 0;
}

export default function CustomerPortalPage() {
  const [lang, setLang] = useState<PortalLocale>("en");
  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);

  const [properties, setProperties] = useState<PropertyEntry[]>([]);
  const [isOwnerPreview, setIsOwnerPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/v4/customer-portal", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Sign in required");
        setProperties(d.properties || []);
        setIsOwnerPreview(Boolean(d.isOwnerPreview));
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  const signOut = async () => {
    await fetch("/api/v4/auth/logout", { method: "POST" }).catch(() => {});
    location.href = "/login";
  };

  return (
    <div className="min-h-screen bg-[#faf8f4] text-[#172420]">
      <header className="border-b border-[#1c4b3f] bg-[#143e34] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#ecd091]">
              {t("BRAUN INTERNATIONAL · CLIENT ORDER PORTAL", "博朗国际窗饰 · 客户查单与项目进度中心")}
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("My Custom Window Projects", "我的定制窗帘项目与进度")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t(
                "Track laser measurements, approved quotes, invoices, DHL shipments, and 5-year warranty care in one place.",
                "随时查看激光复尺记录、报价签字、账单付款、DHL 跨境物流与 5 年电机质保服务。",
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setLang(isZh ? "en" : "zh-CN")}
              className="rounded-lg border border-white/25 px-3 py-1.5 font-semibold"
            >
              {isZh ? "EN" : "中文"}
            </button>
            <Link href="/" className="rounded-lg bg-white/10 px-3 py-1.5 font-semibold hover:bg-white/20">
              {t("Storefront", "返回官网")}
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="rounded-lg bg-[#d6aa58] px-3.5 py-1.5 font-bold text-[#143e34] hover:bg-[#e5bc6f]"
            >
              {t("Sign Out", "退出登录")}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {isOwnerPreview && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e7d4a5] bg-[#fff9eb] px-5 py-3 text-xs text-[#725314]">
            <span>
              <strong>{t("Owner Preview Mode:", "老板预览模式：")}</strong>{" "}
              {t(
                "You are viewing all active client projects exactly as homeowners & designers see them.",
                "您当前以管理员身份预览全部客户项目的查单视角；客户登录后只会看到被授权的个人房产。",
              )}
            </span>
            <Link href="/erp" className="rounded-lg bg-[#143e34] px-3 py-1.5 font-bold text-white">
              ← {t("Back to Staff ERP", "返回员工 ERP")}
            </Link>
          </div>
        )}

        {loading && (
          <div className="rounded-2xl border border-[#e3ded3] bg-white p-10 text-center text-sm text-[#64736c]">
            {t("Loading your projects…", "正在加载您的项目进度…")}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-[#e5c2b9] bg-white p-8 text-center">
            <h2 className="font-serif text-2xl text-[#143e34]">{t("Sign in to Track Your Order", "请登录查看您的订单进度")}</h2>
            <p className="mt-2 text-xs text-[#64736c]">{error}</p>
            <div className="mt-5 flex justify-center gap-3">
              <Link href="/login" className="rounded-xl bg-[#143e34] px-5 py-2.5 text-xs font-bold text-white">
                {t("Sign In →", "前往登录 →")}
              </Link>
              <Link href="/" className="rounded-xl border border-[#d6ddd9] px-5 py-2.5 text-xs font-semibold text-[#143e34]">
                {t("Configure New Estimate", "返回官网选品")}
              </Link>
            </div>
          </div>
        )}

        {!loading && !error && properties.length === 0 && (
          <div className="rounded-2xl border border-[#e3ded3] bg-white p-10 text-center text-sm text-[#64736c]">
            {t("No authorized properties linked to this account yet.", "当前账号暂未关联房产项目，请联系您的博朗顾问开通。")}
          </div>
        )}

        {properties.map((p) => {
          const stageIdx = computeStageIndex(p);
          return (
            <section key={p.id} className="overflow-hidden rounded-3xl border border-[#e2dcd0] bg-white shadow-sm">
              {/* Property Banner + Visual 5-Step Progress Bar */}
              <div className="border-b border-[#ece7dc] bg-[#f8f6f0] p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="rounded-full bg-[#e8f2ee] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#1b5a47]">
                      {p.accessRole.replaceAll("_", " ")} · Property #{p.id}
                    </span>
                    <h2 className="mt-2 font-serif text-2xl text-[#143e34]">{p.name}</h2>
                    <p className="text-xs text-[#64736c]">📍 {p.address}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Link href="/customer-quotes" className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 font-semibold text-[#143e34]">
                      📄 {t("Quotes", "报价单")} ({p.quotes?.length || 0})
                    </Link>
                    <Link href="/customer-billing" className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 font-semibold text-[#143e34]">
                      💳 {t("Invoices", "账单")} ({p.invoices?.length || 0})
                    </Link>
                    <Link href="/customer-service" className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 font-semibold text-[#143e34]">
                      🛡 {t("Aftercare", "售后保修")}
                    </Link>
                  </div>
                </div>

                {/* 5-Stage Progress Bar */}
                <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {MILESTONES.map((ms, idx) => {
                    const done = idx <= stageIdx;
                    return (
                      <div
                        key={ms.key}
                        className={`rounded-xl border px-3 py-2 text-center text-[11px] font-bold ${
                          done
                            ? "border-[#143e34] bg-[#143e34] text-white"
                            : "border-[#e0dbd0] bg-white text-[#86938d]"
                        }`}
                      >
                        {done ? "✓ " : ""}
                        {isZh ? ms.zh : ms.en}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-6 p-6">
                {/* Summary Strip: Quotes / Invoices / Shipments */}
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-2xl border border-[#e7ece9] bg-[#fafbfa] p-4 text-xs">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#9b7630]">{t("Approved Quotes", "正式报价单")}</div>
                    {p.quotes && p.quotes.length > 0 ? (
                      p.quotes.map((q) => (
                        <div key={q.id} className="mt-2 flex items-center justify-between border-t border-[#eceae4] pt-2">
                          <div>
                            <div className="font-mono font-bold text-[#143e34]">{q.quoteNumber} v{q.version}</div>
                            <div className="text-[11px] text-[#64736c]">{q.status} · Valid {q.validUntil}</div>
                          </div>
                          <strong className="text-[#143e34]">${Number(q.total).toFixed(2)}</strong>
                        </div>
                      ))
                    ) : (
                      <div className="mt-2 text-[#7c8a84]">{t("Quote pending", "报价单准备中")}</div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[#e7ece9] bg-[#fafbfa] p-4 text-xs">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#9b7630]">{t("Billing & Deposit", "账单与定金状态")}</div>
                    {p.invoices && p.invoices.length > 0 ? (
                      p.invoices.map((inv) => (
                        <div key={inv.id} className="mt-2 flex items-center justify-between border-t border-[#eceae4] pt-2">
                          <div>
                            <div className="font-mono font-bold text-[#143e34]">{inv.invoiceNumber}</div>
                            <div className="text-[11px] text-[#64736c]">{inv.status} · Due {inv.dueDate}</div>
                          </div>
                          <strong className="text-[#143e34]">${Number(inv.total).toFixed(2)}</strong>
                        </div>
                      ))
                    ) : (
                      <div className="mt-2 text-[#7c8a84]">{t("Issued after quote approval", "报价签字后自动生成")}</div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[#e7ece9] bg-[#fafbfa] p-4 text-xs">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#9b7630]">{t("DHL Shipping & Pickup", "DHL 物流与自提进度")}</div>
                    {p.fulfillments && p.fulfillments.length > 0 ? (
                      p.fulfillments.map((f) => (
                        <div key={f.id} className="mt-2 border-t border-[#eceae4] pt-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#143e34]">{f.carrier || f.mode}</span>
                            <span className="rounded bg-[#e8f2ee] px-1.5 py-0.5 text-[10px] font-bold text-[#1b5a47]">{f.status}</span>
                          </div>
                          {f.trackingNumber && (
                            <div className="mt-1 font-mono text-[11px]">
                              {f.trackingUrl ? (
                                <a href={f.trackingUrl} target="_blank" rel="noreferrer" className="text-[#1f5b49] underline">
                                  #{f.trackingNumber} ↗
                                </a>
                              ) : (
                                `#${f.trackingNumber}`
                              )}
                            </div>
                          )}
                          {f.warehouseInstructions && <div className="mt-0.5 text-[11px] text-[#64736c]">{f.warehouseInstructions}</div>}
                        </div>
                      ))
                    ) : (
                      <div className="mt-2 text-[#7c8a84]">{t("In factory production", "广州工厂排产中")}</div>
                    )}
                  </div>
                </div>

                {/* Rooms & Windows */}
                <div className="space-y-4">
                  {p.rooms.map((room) => (
                    <div key={room.id}>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#55665f]">🏠 {room.name}</h3>
                      <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {room.windows.map((w) => (
                          <div key={w.id} className="rounded-2xl border border-[#e3eae6] bg-[#f8faf8] p-4 text-xs">
                            <div className="flex items-center justify-between">
                              <strong className="font-mono text-sm text-[#143e34]">{w.code}</strong>
                              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1f5b49]">
                                {w.approvedMeasurement ? `${w.approvedMeasurement.productType} · V${w.approvedMeasurement.version}` : t("Measuring", "待复尺")}
                              </span>
                            </div>
                            {w.notes && <p className="mt-1.5 text-[11px] text-[#55665f]">{w.notes}</p>}
                            <dl className="mt-3 space-y-1 border-t border-[#e1e7e3] pt-2 text-[11px]">
                              {Object.entries(w.statuses).map(([k, v]) => (
                                <div key={k} className="flex justify-between">
                                  <dt className="capitalize text-[#6d7b75]">{k}</dt>
                                  <dd className="font-semibold text-[#143e34]">{v.replaceAll("_", " ")}</dd>
                                </div>
                              ))}
                            </dl>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Aftercare Tickets */}
                {p.serviceCases && p.serviceCases.length > 0 && (
                  <div className="rounded-2xl border border-[#eadcc0] bg-[#fdf9ef] p-4 text-xs">
                    <div className="font-bold text-[#8a6116]">🛡 {t("Active Aftercare & Warranty Cases", "进行中的售后与保修单")}</div>
                    {p.serviceCases.map((sc) => (
                      <div key={sc.id} className="mt-2 border-t border-[#ece0c8] pt-2">
                        <div className="font-semibold text-[#143e34]">
                          [{sc.status}] {sc.description}
                        </div>
                        {sc.resolution && <div className="mt-0.5 text-[#5c6b64]">✓ {sc.resolution}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}
