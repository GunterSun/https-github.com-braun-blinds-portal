"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EditorialHeroStudio, type EditorialBagItem } from "@/components/EditorialHeroStudio";
import { VisualFabricGallery } from "@/components/VisualFabricGallery";
import type { PortalLocale } from "@/lib/us-storefront-catalog";

type AuthSnapshot = {
  authenticated: boolean;
  user?: {
    displayName: string;
    email: string;
    role: "owner" | "sales" | "factory" | "installer" | "customer";
  };
};

type SwatchItem = {
  code: string;
  name: string;
  category: string;
  colorHex: string;
};

export default function HomePage() {
  const [lang, setLang] = useState<PortalLocale>("en");
  const [auth, setAuth] = useState<AuthSnapshot | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [swatchOpen, setSwatchOpen] = useState(false);
  const [measureOpen, setMeasureOpen] = useState(false);
  const [measureSaved, setMeasureSaved] = useState(false);
  const [swatchSubmitted, setSwatchSubmitted] = useState(false);
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);

  const [bag, setBag] = useState<EditorialBagItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = JSON.parse(localStorage.getItem("braun-editorial-bag-v1") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const [swatches, setSwatches] = useState<SwatchItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = JSON.parse(localStorage.getItem("braun-storefront-swatches-v1") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  const [measureForm, setMeasureForm] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    preferredDate: "",
    notes: "",
  });

  const [swatchAddress, setSwatchAddress] = useState({
    name: "",
    email: "",
    address: "",
  });

  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);

  useEffect(() => {
    fetch("/api/v4/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AuthSnapshot | null) => {
        if (data?.authenticated) setAuth(data);
      })
      .catch(() => {
        // Public storefront remains accessible
      });
  }, []);

  const addToBag = (item: EditorialBagItem) => {
    const next = [item, ...bag];
    setBag(next);
    try {
      localStorage.setItem("braun-editorial-bag-v1", JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
    setQuoteSubmitted(false);
    setBagOpen(true);
  };

  const removeFromBag = (id: string) => {
    const next = bag.filter((x) => x.id !== id);
    setBag(next);
    try {
      localStorage.setItem("braun-editorial-bag-v1", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const addSwatch = (sw: SwatchItem) => {
    if (!swatches.some((x) => x.code === sw.code)) {
      const next = [sw, ...swatches].slice(0, 8);
      setSwatches(next);
      try {
        localStorage.setItem("braun-storefront-swatches-v1", JSON.stringify(next));
      } catch {
        // ignore
      }
    }
    setSwatchSubmitted(false);
    setSwatchOpen(true);
  };

  const submitMeasureBooking = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const prev = JSON.parse(localStorage.getItem("braun-measure-bookings-v1") || "[]");
      localStorage.setItem(
        "braun-measure-bookings-v1",
        JSON.stringify([
          {
            id: `MSR-${Date.now().toString().slice(-6)}`,
            ...measureForm,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]),
      );
    } catch {
      // ignore
    }
    void fetch("/api/v4/public/inquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "measure",
        name: measureForm.name,
        phone: measureForm.phone,
        email: measureForm.email,
        address: measureForm.address,
        details: measureForm.notes,
      }),
    }).catch(() => {});
    setMeasureSaved(true);
  };

  const bagTotal = bag.reduce((s, x) => s + x.lineTotal, 0);

  return (
    <div className="min-h-screen bg-white text-[#1c1917]">
      {/* Slim Dark Announcement Bar */}
      <div className="bg-[#1c1917] px-4 py-1.5 text-center text-[10px] font-medium uppercase tracking-[0.2em] text-[#e7e5e4]">
        {t(
          "COMPLIMENTARY SWATCHES · FACTORY DIRECT CUSTOM SIZING · SOCAL MEASURE & INSTALL",
          "免费邮寄实物色卡 · 工厂直供高精度定制 · 南加州专业上门测量安装",
        )}
      </div>

      {/* Minimalist Centered Editorial Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#e7e5e4] bg-white/95 backdrop-blur">
        <div className="mx-auto grid h-16 max-w-[1280px] grid-cols-3 items-center px-4 sm:px-8">
          <nav className="hidden items-center gap-6 text-[11px] font-medium uppercase tracking-[0.16em] text-[#57534e] lg:flex">
            <a href="#studio" className="hover:text-[#1c1917]">
              {t("SHADES", "定制窗饰")}
            </a>
            <a href="#gallery" className="hover:text-[#1c1917]">
              {t("FABRICS", "面料图库")}
            </a>
            <button type="button" onClick={() => setSwatchOpen(true)} className="hover:text-[#1c1917]">
              {t("SWATCHES", "免费色卡")}
            </button>
            <button type="button" onClick={() => setMeasureOpen(true)} className="hover:text-[#1c1917]">
              {t("MEASURING", "预约量尺")}
            </button>
            <Link href="/ai-render" className="hover:text-[#1c1917]">
              {t("AI DESIGN", "AI 效果图")}
            </Link>
          </nav>

          <div className="col-span-2 lg:col-span-1 lg:text-center">
            <Link href="/" className="font-serif text-xl tracking-[0.26em] text-[#1c1917] no-underline">
              BRAUN
            </Link>
          </div>

          <div className="flex items-center justify-end gap-4 text-[11px] font-medium text-[#57534e]">
            <button
              type="button"
              onClick={() => setSwatchOpen(true)}
              className="hidden hover:text-[#1c1917] sm:inline-block"
            >
              {t(`Swatches (${swatches.length})`, `色卡 (${swatches.length})`)}
            </button>
            <button
              type="button"
              onClick={() => setLang(isZh ? "en" : "zh-CN")}
              className="hover:text-[#1c1917]"
            >
              {isZh ? "EN" : "中文"}
            </button>
            {auth?.authenticated ? (
              <Link
                href={auth.user?.role === "customer" ? "/customer-portal" : "/erp"}
                className="text-[#1c1917] underline underline-offset-4"
              >
                {auth.user?.role === "customer" ? t("Portal", "客户中心") : "ERP"}
              </Link>
            ) : (
              <Link href="/customer-portal" className="hidden hover:text-[#1c1917] sm:inline-block">
                {t("Track Order", "查单")}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="font-semibold text-[#1c1917] hover:opacity-75"
            >
              {t(`Bag (${bag.length})`, `报价单 (${bag.length})`)}
            </button>
          </div>
        </div>
      </header>

      {/* Above-the-Fold 2-Column Editorial Studio */}
      <EditorialHeroStudio lang={lang} onAddToBag={addToBag} onOrderSwatch={addSwatch} />

      {/* Minimalist Trust & Craftsmanship Strip */}
      <section className="border-y border-[#e7e5e4] bg-[#faf9f7]">
        <div className="mx-auto grid max-w-[1280px] gap-8 px-4 py-12 sm:grid-cols-3 sm:px-8">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#78716c]">01 / SWATCHES</div>
            <h2 className="mt-2 font-serif text-lg text-[#1c1917]">
              {t("Complimentary Fabric Samples", "免费邮寄实物面料小样")}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#57534e]">
              {t(
                "Compare Belgian linens, solar weaves, and blackout linings in your own natural light before ordering.",
                "下单前先在家中自然光线下对比亚麻、阳光卷帘与遮光里布的真实质感。",
              )}
            </p>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#78716c]">02 / TAILORING</div>
            <h2 className="mt-2 font-serif text-lg text-[#1c1917]">
              {t("Measure & White-Glove Install", "南加州专业上门测量与安装")}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#57534e]">
              {t(
                "Precision 1/8\" laser measurement and motor programming across Los Angeles, Orange County & Inland Empire.",
                "覆盖大洛杉矶、橙县与内陆帝国的 1/8 英寸精准测量及智能电动调试。",
              )}
            </p>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#78716c]">03 / TRADE</div>
            <h2 className="mt-2 font-serif text-lg text-[#1c1917]">
              {t("Designers & Trade Partners", "设计师与批发合作伙伴通道")}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#57534e]">
              {t(
                "Dedicated wholesale pricing, CAD cornice engineering, and rapid multi-window quoting.",
                "提供批发专属阶梯价、窗帘盒 CAD 工程出图与批量快速报价服务。",
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Visual Fabric & Hardware Gallery */}
      <section id="gallery" className="mx-auto max-w-[1280px] px-4 py-12 sm:px-8">
        <VisualFabricGallery lang={lang} />
      </section>

      {/* Clean Editorial Footer */}
      <footer className="border-t border-[#e7e5e4] bg-[#faf9f7] px-4 py-10 sm:px-8">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-6 text-xs text-[#78716c] sm:flex-row sm:items-center">
          <div>
            <div className="font-serif text-sm tracking-[0.22em] text-[#1c1917]">BRAUN BLINDS</div>
            <div className="mt-1">
              Ontario, CA Showroom · sales@braunblinds.com
            </div>
          </div>
          <div className="flex flex-wrap gap-5 text-[11px] uppercase tracking-[0.14em]">
            <Link href="/customer-portal" className="hover:text-[#1c1917]">
              {t("Client Portal", "客户门户")}
            </Link>
            <Link href="/trade" className="hover:text-[#1c1917]">
              {t("Trade Portal", "批发门户")}
            </Link>
            <Link href="/calculators" className="hover:text-[#1c1917]">
              {t("Calculators", "算价工具")}
            </Link>
            <Link href="/ai-render" className="hover:text-[#1c1917]">
              {t("AI Render", "AI 效果图")}
            </Link>
            <Link href="/login" className="hover:text-[#1c1917]">
              {t("Staff Login", "员工登录")}
            </Link>
          </div>
        </div>
      </footer>

      {/* Quote Bag Slide-over Drawer */}
      {bagOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="flex h-full w-full max-w-md flex-col bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e7e5e4] pb-4">
              <h3 className="font-serif text-xl text-[#1c1917]">
                {t(`Quote Bag (${bag.length})`, `我的报价单 (${bag.length})`)}
              </h3>
              <button type="button" onClick={() => setBagOpen(false)} className="text-lg text-[#78716c]">
                ✕
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto py-4">
              {bag.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#78716c]">
                  {t("Your quote bag is empty. Configure a window to begin.", "暂无已选窗位，请在页面上方配置尺寸后加入报价单。")}
                </p>
              ) : (
                bag.map((item) => (
                  <div key={item.id} className="border-b border-[#f0eeea] pb-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#1c1917]">{item.title}</div>
                        <div className="mt-0.5 text-[#78716c]">
                          {item.roomLabel} · {item.swatchCode} {item.swatchName}
                        </div>
                        <div className="text-[#78716c]">
                          {item.widthIn}&quot; × {item.heightIn}&quot; · {item.mount} · {item.controlLabel} · Qty {item.qty}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-[#1c1917]">${item.lineTotal.toFixed(2)}</div>
                        <button
                          type="button"
                          onClick={() => removeFromBag(item.id)}
                          className="mt-1 text-[10px] text-[#a8a29e] underline hover:text-[#1c1917]"
                        >
                          {t("Remove", "移除")}
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {bag.length > 0 && (
              <div className="border-t border-[#e7e5e4] pt-4">
                <div className="flex items-center justify-between text-sm font-semibold text-[#1c1917]">
                  <span>{t("Estimated Subtotal", "预估总计")}</span>
                  <span>${bagTotal.toFixed(2)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-[#78716c]">
                  <span>
                    {t(
                      `Est. Weight: ~${bag.reduce((s, x) => s + (x.weightKg || 0), 0).toFixed(1)} kg`,
                      `预估总重：约 ${bag.reduce((s, x) => s + (x.weightKg || 0), 0).toFixed(1)} kg`,
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setBag([]);
                      try {
                        localStorage.removeItem("braun-editorial-bag-v1");
                      } catch {}
                    }}
                    className="underline hover:text-[#1c1917]"
                  >
                    {t("Clear bag", "清空清单")}
                  </button>
                </div>
                {quoteSubmitted ? (
                  <div className="mt-3 bg-[#f4f2ee] p-3 text-xs text-[#1c1917]">
                    {t(
                      "Quote saved! Please book a complimentary measure or email sales@braunblinds.com for formal invoicing.",
                      "已记录您的窗位清单！您可以点击预约量尺，或联系 sales@braunblinds.com 生成正式订单。",
                    )}
                  </div>
                ) : (
                  <div className="mt-3 grid gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBagOpen(false);
                        setMeasureForm((prev) => ({
                          ...prev,
                          notes: bag
                            .map(
                              (b) =>
                                `${b.roomLabel}: ${b.title} (${b.swatchCode}) ${b.widthIn}x${b.heightIn} Qty ${b.qty}`,
                            )
                            .join("\n"),
                        }));
                        setMeasureOpen(true);
                      }}
                      className="w-full bg-[#1c1917] py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-white"
                    >
                      {t("Book Measure & Submit Quote", "提交清单并预约免费量尺")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuoteSubmitted(true)}
                      className="w-full border border-[#d6d3d1] py-2.5 text-[11px] font-medium text-[#1c1917]"
                    >
                      {t("Save Estimate Reference", "暂存估价参考")}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Free Swatches Modal */}
      {swatchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e7e5e4] pb-3">
              <h3 className="font-serif text-xl text-[#1c1917]">{t("Order Free Swatches", "免费申领实物色卡")}</h3>
              <button type="button" onClick={() => setSwatchOpen(false)} className="text-lg text-[#78716c]">
                ✕
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {swatches.length === 0 ? (
                <p className="text-xs text-[#78716c]">{t("No swatches added yet.", "暂未选择色卡。")}</p>
              ) : (
                swatches.map((sw) => (
                  <span
                    key={sw.code}
                    className="inline-flex items-center gap-1.5 border border-[#e7e5e4] px-2.5 py-1 text-xs"
                  >
                    <span className="h-3 w-3 border border-black/10" style={{ backgroundColor: sw.colorHex }} />
                    {sw.code}
                  </span>
                ))
              )}
            </div>
            {swatchSubmitted ? (
              <div className="mt-4 bg-[#f4f2ee] p-3 text-xs text-[#1c1917]">
                {t("Swatches requested! We ship within 1 business day.", "色卡申请已提交！我们将在 1 个工作日内寄出。")}
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void fetch("/api/v4/public/inquiries", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      type: "swatch",
                      name: swatchAddress.name,
                      email: swatchAddress.email,
                      address: swatchAddress.address,
                      details: swatches.map((s) => `${s.code} (${s.name})`).join(", "),
                    }),
                  }).catch(() => {});
                  setSwatchSubmitted(true);
                }}
                className="mt-4 space-y-2.5 text-xs"
              >
                <input
                  required
                  placeholder={t("Full Name", "您的姓名")}
                  value={swatchAddress.name}
                  onChange={(e) => setSwatchAddress({ ...swatchAddress, name: e.target.value })}
                  className="w-full border border-[#d6d3d1] px-3 py-2"
                />
                <input
                  required
                  type="email"
                  placeholder={t("Email Address", "电子邮箱")}
                  value={swatchAddress.email}
                  onChange={(e) => setSwatchAddress({ ...swatchAddress, email: e.target.value })}
                  className="w-full border border-[#d6d3d1] px-3 py-2"
                />
                <input
                  required
                  placeholder={t("US Shipping Address", "美国收件地址")}
                  value={swatchAddress.address}
                  onChange={(e) => setSwatchAddress({ ...swatchAddress, address: e.target.value })}
                  className="w-full border border-[#d6d3d1] px-3 py-2"
                />
                <button
                  type="submit"
                  className="w-full bg-[#1c1917] py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-white"
                >
                  {t("Ship Free Swatches", "免费寄送色卡")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Measure Booking Modal */}
      {measureOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e7e5e4] pb-3">
              <h3 className="font-serif text-xl text-[#1c1917]">
                {t("Book Complimentary Measure", "预约南加州免费上门量尺")}
              </h3>
              <button type="button" onClick={() => setMeasureOpen(false)} className="text-lg text-[#78716c]">
                ✕
              </button>
            </div>
            {measureSaved ? (
              <div className="mt-4 bg-[#f4f2ee] p-4 text-xs leading-relaxed text-[#1c1917]">
                {t(
                  "Thank you! Your measure request has been recorded. Our team at sales@braunblinds.com will confirm your appointment shortly.",
                  "预约已登记！我们的客服团队将很快与您确认上门测量时间。",
                )}
              </div>
            ) : (
              <form onSubmit={submitMeasureBooking} className="mt-4 space-y-2.5 text-xs">
                <input
                  required
                  placeholder={t("Name", "姓名")}
                  value={measureForm.name}
                  onChange={(e) => setMeasureForm({ ...measureForm, name: e.target.value })}
                  className="w-full border border-[#d6d3d1] px-3 py-2"
                />
                <input
                  required
                  placeholder={t("Phone", "电话")}
                  value={measureForm.phone}
                  onChange={(e) => setMeasureForm({ ...measureForm, phone: e.target.value })}
                  className="w-full border border-[#d6d3d1] px-3 py-2"
                />
                <input
                  required
                  type="email"
                  placeholder={t("Email", "邮箱")}
                  value={measureForm.email}
                  onChange={(e) => setMeasureForm({ ...measureForm, email: e.target.value })}
                  className="w-full border border-[#d6d3d1] px-3 py-2"
                />
                <input
                  required
                  placeholder={t("Project Address (City / ZIP)", "项目地址（城市与邮编）")}
                  value={measureForm.address}
                  onChange={(e) => setMeasureForm({ ...measureForm, address: e.target.value })}
                  className="w-full border border-[#d6d3d1] px-3 py-2"
                />
                <textarea
                  rows={3}
                  placeholder={t("Window count or notes (optional)", "窗户数量或需求备注（选填）")}
                  value={measureForm.notes}
                  onChange={(e) => setMeasureForm({ ...measureForm, notes: e.target.value })}
                  className="w-full border border-[#d6d3d1] px-3 py-2"
                />
                <button
                  type="submit"
                  className="w-full bg-[#1c1917] py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-white"
                >
                  {t("Confirm Appointment Request", "提交免费预约")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
