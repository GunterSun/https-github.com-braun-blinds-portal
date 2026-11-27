"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { StorefrontConfigurator, type StorefrontConfiguratorHandle } from "@/components/StorefrontConfigurator";
import { VisualFabricGallery } from "@/components/VisualFabricGallery";
import type { PortalLocale, ProductCategoryKey } from "@/lib/us-storefront-catalog";

type AuthSnapshot = {
  authenticated: boolean;
  user?: {
    displayName: string;
    email: string;
    role: "owner" | "sales" | "factory" | "installer" | "customer";
    preferredLocale?: string;
  };
};

export default function HomePage() {
  const configuratorRef = useRef<StorefrontConfiguratorHandle>(null);
  const [lang, setLang] = useState<PortalLocale>("en");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [auth, setAuth] = useState<AuthSnapshot | null>(null);
  const [measureOpen, setMeasureOpen] = useState(false);
  const [measureNotes, setMeasureNotes] = useState("");
  const [measureSaved, setMeasureSaved] = useState(false);
  const [measureForm, setMeasureForm] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    preferredDate: "",
    customerType: "Homeowner",
  });

  const isZh = lang === "zh-CN";
  const t = (en: string, zh: string) => (isZh ? zh : en);

  useEffect(() => {
    fetch("/api/v4/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AuthSnapshot | null) => {
        if (data?.authenticated) {
          setAuth(data);
        }
      })
      .catch(() => {
        // Public storefront remains accessible even without auth session
      });
  }, []);

  const openMeasure = (prefill?: string) => {
    if (prefill) setMeasureNotes(prefill);
    setMeasureSaved(false);
    setMeasureOpen(true);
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
            notes: measureNotes,
            status: "Pending Confirmation",
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]),
      );
    } catch {
      // ignore storage errors
    }
    setMeasureSaved(true);
  };

  return (
    <div className="min-h-screen bg-[#faf8f4] text-[#172420]">
      {/* Announcement Strip */}
      <div className="bg-[#102f28] px-4 py-2 text-center text-[11px] font-medium text-[#dce8e2]">
        <span>
          {t(
            "Direct Factory-to-SoCal Custom Window Treatments · Free Swatches · Trade Wholesale & White-Glove Installation · Ontario, CA Showroom",
            "工厂直供南加州定制窗饰 · 免费邮寄色卡 · 面向窗帘公司/设计师批发与终端上门测量安装 · 加州安大略展厅",
          )}
        </span>
      </div>

      {/* Main Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#e5dfd4] bg-[#faf8f4]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3 no-underline">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/media/showcase/studio-render-2.jpg"
              alt="Sun Shades · Braun International"
              className="h-10 w-10 rounded-xl border border-[#e3ded3] bg-white object-cover"
            />
            <div>
              <div className="font-serif text-lg font-bold tracking-wider text-[#143e34]">BRAUN BLINDS</div>
              <div className="text-[9px] uppercase tracking-[0.22em] text-[#7a8983]">
                {t("Sun Shades · Custom Drapery", "博朗国际窗饰 · Sun Shades")}
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-semibold text-[#31453e] md:flex">
            <a href="#configure" className="hover:text-[#143e34]">
              {t("Shop & Price", "选品报价")}
            </a>
            <a href="#swatches" className="hover:text-[#143e34]">
              {t("Free Swatches", "免费色卡")}
            </a>
            <a href="/trade" className="text-[#9b7630] hover:text-[#78591e]">
              {t("Trade / Wholesale", "批发经销商门户")}
            </a>
            <a href="/customer-portal" className="hover:text-[#143e34]">
              {t("Track Order", "客户查单")}
            </a>
            <a href="/erp" className="rounded-full bg-[#e9f1ed] px-3 py-1.5 text-[#143e34] hover:bg-[#d8e7e0]">
              {t("Staff ERP", "员工 ERP 后台")}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(isZh ? "en" : "zh-CN")}
              className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 text-xs font-semibold text-[#143e34] hover:bg-[#f2f6f4]"
            >
              {isZh ? "EN" : "中文"}
            </button>
            <button
              type="button"
              onClick={() => openMeasure()}
              className="hidden rounded-lg bg-[#143e34] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1f594b] sm:inline-block"
            >
              {t("Book Measure", "预约测量")}
            </button>
            {auth?.authenticated ? (
              <a
                href={auth.user?.role === "customer" ? "/customer-portal" : "/erp"}
                className="rounded-lg border border-[#143e34] px-3 py-1.5 text-xs font-semibold text-[#143e34]"
              >
                {auth.user?.displayName || t("My Account", "我的账号")}
              </a>
            ) : (
              <a
                href="/login"
                className="rounded-lg border border-[#d6ddd9] bg-white px-3 py-1.5 text-xs font-semibold text-[#31453e] hover:border-[#143e34]"
              >
                {t("Sign In", "登录")}
              </a>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="rounded-lg border border-[#d6ddd9] bg-white px-2.5 py-1.5 text-sm font-bold text-[#143e34] md:hidden"
            >
              {mobileMenuOpen ? "×" : "☰"}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-[#e5dfd4] bg-white px-4 py-3 text-xs font-semibold text-[#143e34] md:hidden">
            <div className="grid grid-cols-2 gap-2">
              <a href="#configure" onClick={() => setMobileMenuOpen(false)} className="rounded-lg bg-[#f5f8f6] px-3 py-2.5">
                {t("Shop & Price", "选品与实时报价")}
              </a>
              <a href="#swatches" onClick={() => setMobileMenuOpen(false)} className="rounded-lg bg-[#f5f8f6] px-3 py-2.5">
                {t("Free Swatches", "免费色卡")}
              </a>
              <a href="/trade" className="rounded-lg bg-[#fdf8ec] px-3 py-2.5 text-[#8c6419]">
                {t("Trade / Wholesale", "批发极速批单")}
              </a>
              <a href="/customer-portal" className="rounded-lg bg-[#f5f8f6] px-3 py-2.5">
                {t("Track Order", "客户查单")}
              </a>
              <a href="/erp" className="rounded-lg bg-[#143e34] px-3 py-2.5 text-white">
                {t("Staff 5-Module ERP", "员工 5 大 ERP")}
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openMeasure();
                }}
                className="rounded-lg bg-[#d6aa58] px-3 py-2.5 text-left font-bold text-[#143e34]"
              >
                {t("Book Measure", "预约上门测量")}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section — Everhem & The Shade Store Aesthetic */}
      <section className="relative overflow-hidden border-b border-[#e5dfd4] bg-gradient-to-br from-[#133930] via-[#194c40] to-[#235e4f] text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-7">
            <span className="inline-block rounded-full border border-[#d6aa58]/40 bg-[#d6aa58]/15 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              {t("BRAUN INTERNATIONAL, LLC · SOUTHERN CALIFORNIA", "博朗国际窗饰 · 南加州展厅与工厂直供")}
            </span>
            <h1 className="mt-5 font-serif text-4xl font-normal leading-tight tracking-tight sm:text-5xl">
              {t(
                "Architectural Shades & Drapery. Built for Homeowners, Designers & Dealers.",
                "美式定制窗帘与智能遮阳系统，让客户选得轻松、经销商下单极速、公司管理高效。",
              )}
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#cfe0d8] sm:text-base">
              {t(
                "Configure custom drapery, Z-Series Roman shades, rollers, zebra shades, and Alexa-ready motorized systems with real-time pricing, built-in measurement error checks, and direct factory tracking.",
                "覆盖高端布艺窗帘、Z 系列 800 规格罗马帘、卷帘/斑马帘、梦幻帘、天然编织帘与窗帘盒。在线选品自动防呆校验尺寸，一键直连广州工厂生产、DHL 物流与上门安装。",
              )}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#configure"
                className="rounded-xl bg-[#d6aa58] px-6 py-3.5 text-sm font-bold text-[#143e34] shadow-lg transition hover:bg-[#e5bc6f]"
              >
                {t("Start Configuring & Pricing", "立即选品与实时报价")}
              </a>
              <a
                href="/trade"
                className="rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                {t("Trade / Wholesale Portal →", "进入批发经销商门户 →")}
              </a>
              <button
                type="button"
                onClick={() => openMeasure()}
                className="rounded-xl border border-white/20 px-5 py-3.5 text-sm font-semibold text-[#e6efe9] transition hover:bg-white/10"
              >
                {t("Book Free SoCal Measure", "预约免费上门测量")}
              </button>
            </div>
          </div>

          {/* Right: 3-Portal Role Selector Cards */}
          <div className="grid gap-3.5 lg:col-span-5">
            <a
              href="#configure"
              className="group rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur transition hover:bg-white/15"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#ecd091]">
                  {t("FOR HOMEOWNERS", "零售客户入口")}
                </span>
                <span className="text-sm transition group-hover:translate-x-1">→</span>
              </div>
              <div className="mt-1.5 font-serif text-xl">{t("5-Step Custom Builder & Free Swatches", "5 步自助选品 · 免费色卡 · 预约安装")}</div>
              <p className="mt-1 text-xs text-[#cde0d7]">
                {t(
                  "Instant transparent quotes, interactive mount checks, and white-glove Southern California installation.",
                  "透明实时报价、防错尺寸指导、电子签字与南加州专业上门测量安装。",
                )}
              </p>
            </a>

            <a
              href="/trade"
              className="group rounded-2xl border border-[#d6aa58]/40 bg-[#0f2e27]/80 p-5 backdrop-blur transition hover:border-[#d6aa58]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#ecd091]">
                  {t("FOR WINDOW DEALERS & DESIGNERS", "B2B 批发商与设计师入口")}
                </span>
                <span className="text-sm transition group-hover:translate-x-1">→</span>
              </div>
              <div className="mt-1.5 font-serif text-xl">{t("Rapid Grid Ordering & Client Proposal PDF", "极速网格批单 · 自动折扣 · 对外报价单")}</div>
              <p className="mt-1 text-xs text-[#cde0d7]">
                {t(
                  "Order 20+ windows in minutes by Sidemark, apply wholesale tier discounts, and generate white-label client quotes.",
                  "按 Sidemark 一表连续录多扇窗，自动扣批发折扣，一键隐藏底价生成给终端业主的报价 PDF。",
                )}
              </p>
            </a>

            <a
              href="/erp"
              className="group rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur transition hover:bg-white/15"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#a8d4c1]">
                  {t("FOR BRAUN STAFF & INSTALLERS", "公司内部员工与安装师傅入口")}
                </span>
                <span className="text-sm transition group-hover:translate-x-1">→</span>
              </div>
              <div className="mt-1.5 font-serif text-xl">{t("5-Module Unified ERP, Factory & Finance", "5 大极简 ERP：订单 · 工厂 · 安装 · 财务")}</div>
              <p className="mt-1 text-xs text-[#cde0d7]">
                {t(
                  "One-order end-to-end tracking from measure to Guangzhou factory PO, DHL receiving, installation & QuickBooks finance.",
                  "把 52 个旧页面收口为 5 大菜单：今日待办、一单到底订单、产品价格库、广州工厂与安装、财务毛利与 QuickBooks 导出。",
                )}
              </p>
            </a>
          </div>
        </div>
      </section>

      {/* Value Props Strip */}
      <section className="border-b border-[#e5dfd4] bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4 lg:px-8">
          {[
            [
              t("800+ Z-Series & Designer Fabrics", "800+ 官方 Z 系列与精选面料"),
              t("Exact 1/16\" sizing & min/max error protection", "1/16 英寸精度校验，自动拦截超宽超重错误"),
            ],
            [
              t("Alexa-Ready AOK & NOVO Motors", "AOK / NOVO 智能静音电机"),
              t("Rechargeable battery, solar panel & smart hub options", "支持锂电、太阳能充电板及 Alexa 语音联动"),
            ],
            [
              t("Air Express or Economy Ocean", "DHL 空运直发 / 海运省钱双通道"),
              t("2–3 wk express air or save $50/unit on ocean freight", "急单空运 2–3 周，预算单海运每套立省 $50"),
            ],
            [
              t("Ontario, CA Warehouse & Showroom", "加州安大略展厅与仓储自提"),
              t("2115 S. Hellman Ave, Unit E · SoCal measure & install", "支持批发商预约取样/自提与南加州上门施工"),
            ],
          ].map(([title, desc]) => (
            <div key={title}>
              <div className="text-sm font-bold text-[#143e34]">{title}</div>
              <p className="mt-1 text-xs leading-relaxed text-[#64736c]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive 5-Step Product Configurator */}
      <StorefrontConfigurator ref={configuratorRef} lang={lang} onOpenMeasureModal={openMeasure} />

      {/* 2026 Real Collections & Interactive Tools Showcase */}
      <section className="border-t border-[#e5dfd4] bg-[#f4f1ea] py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#9b7630]">
                {t("2026 CURATED COLLECTIONS & TOOLS", "2026 博朗实拍系列与专用工具")}
              </span>
              <h2 className="mt-2 font-serif text-3xl text-[#143e34]">
                {t("Explore Real 2026 Catalog Photography", "2026 真实产品画册与专业计算工具")}
              </h2>
            </div>
            <a href="/z-series-quote" className="text-xs font-bold text-[#143e34] underline">
              {t("Browse All 800 Z-Series SKUs →", "浏览全部 800 个 Z 系列规格 →")}
            </a>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                {
                  key: "drapery" as ProductCategoryKey,
                  img: "/media/showcase/drapery-concept-hero.jpg",
                  title: t("Custom Linen & Blackout Drapery", "高端亚麻与全遮光布艺窗帘"),
                  desc: t("Tailored double pinch pleat, ripplefold & two-layer sheer drapery.", "定制双褶、S 折蛇形帘与双层布纱，手工高温定型。"),
                  extraHref: null,
                  extraLabel: null,
                },
                {
                  key: "z-series" as ProductCategoryKey,
                  img: "/media/categories/cat-roman-kitchen.jpg",
                  title: t("Z-Series Roman Shades (800 SKUs)", "Z 系列罗马帘（800 规格）"),
                  desc: t("Square & dual-layer MF Roman shades with 58 real linen swatches.", "方形与双层魔方罗马帘，58 款实拍原厂亚麻/遮光色卡。"),
                  extraHref: "/z-series-quote",
                  extraLabel: t("800-SKU Sheet ↗", "800 规格表 ↗"),
                },
                {
                  key: "roller-zebra" as ProductCategoryKey,
                  img: "/media/categories/cat-roller.jpg",
                  title: t("Architectural Roller Shades", "阳光与全遮光卷帘"),
                  desc: t("Solar screen & JL blackout rollers with curved fabric-wrapped cassettes.", "高透景阳光布与 JL 全遮光卷帘，配弧形包布罩壳与 AOK 电机。"),
                  extraHref: null,
                  extraLabel: null,
                },
                {
                  key: "sheer-vertical" as ProductCategoryKey,
                  img: "/media/categories/cat-zebra.jpg",
                  title: t("Dual-Sheer Zebra Shades", "双层调光斑马帘"),
                  desc: t("LYNY & MF dual-band zebra blinds for effortless daylight control.", "LYNY / MF 系列双层斑马帘，自由切换柔光与隐私遮光。"),
                  extraHref: null,
                  extraLabel: null,
                },
                {
                  key: "woven-roman" as ProductCategoryKey,
                  img: "/media/categories/cat-honeycomb.jpg",
                  title: t("Cordless Honeycomb Cellular Shades", "隔热降噪无绳蜂巢帘"),
                  desc: t("38/45mm Top-Down Bottom-Up (TDBU) thermal & acoustic cellular shades.", "38/45mm 上下开合（TDBU）与日夜双层蜂巢，隔热静音。"),
                  extraHref: null,
                  extraLabel: null,
                },
                {
                  key: "drapery-rod" as ProductCategoryKey,
                  img: "/media/showcase/rod-hardware-showcase.jpg",
                  title: t("Custom Drapery Rods & Manual Tracks", "高定窗帘杆与手动轨道（独立选配）"),
                  desc: t("Brushed brass, matte black & satin nickel rods, double rod sets & heavy-duty silent manual tracks.", "拉丝金/哑光黑/拉丝镍艺术罗马杆、双层杆套装与重型静音手动滑轨，按长度英寸单独计价。"),
                  extraHref: null,
                  extraLabel: null,
                },
                {
                  key: "motorized-track" as ProductCategoryKey,
                  img: "/media/showcase/drapery-concept-hero.jpg",
                  title: t("Smart Motorized Drapery Tracks", "智能电动窗帘轨道（独立选配）"),
                  desc: t("AOK battery/AC & NOVO Matter motorized straight/curved/dual tracks with remote channels & Hub.", "奥科锂电/插电与诺沃 Matter 智能直轨、弯轨与双层电动轨，配遥控频道与网关 Hub。"),
                  extraHref: null,
                  extraLabel: null,
                },
                {
                  key: "cornice" as ProductCategoryKey,
                  img: "/media/showcase/studio-render-2.jpg",
                  title: t("Upholstered Cornice Box (7 Profiles)", "软包窗帘盒（7 款造型出图）"),
                  desc: t("Linear, Arch, Casual, Deco, Wide Scallop, Scallop & Partial Arch with live production drawing tool.", "支持直线、拱形、休闲凹口、阶梯、波浪等 7 大造型，在线实时出正/侧视图并核算报价。"),
                  extraHref: "/cornice.html",
                  extraLabel: t("Cornice Tool ↗", "窗帘盒工具 ↗"),
                },
              ] as const
            ).map((card) => (
              <div
                key={card.title}
                onClick={() => configuratorRef.current?.jumpToCategory(card.key)}
                className="group cursor-pointer overflow-hidden rounded-2xl border border-[#e3ded3] bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-[#143e34] hover:shadow-md"
              >
                <div className="h-52 w-full overflow-hidden bg-[#eae5da]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={card.img}
                    alt={card.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-4">
                  <div className="font-serif text-lg text-[#143e34]">{card.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-[#5c6b64]">{card.desc}</p>
                  <div className="mt-3 flex items-center justify-between text-xs font-bold">
                    <span className="text-[#9b7630] group-hover:text-[#143e34]">
                      {t("Configure & Price →", "立即选配报价 →")}
                    </span>
                    {card.extraHref && card.extraLabel && (
                      <a
                        href={card.extraHref}
                        onClick={(e) => e.stopPropagation()}
                        className="rounded-md bg-[#eef5f1] px-2 py-0.5 text-[11px] text-[#143e34] hover:bg-[#dcebe3]"
                      >
                        {card.extraLabel}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Real Factory Quality & Supply Chain Strip */}
          <div className="mt-8 overflow-hidden rounded-2xl border border-[#e3ded3] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#edf1ee] px-5 py-3">
              <div className="text-xs font-bold text-[#143e34]">
                {t("Direct Factory Craftsmanship · 100% Pre-Shipment QC · Express Air & Ocean Logistics", "广州工厂直供 · 出厂 100% 质检 · 空运/海运直达南加州")}
              </div>
              <a href="/trade" className="text-xs font-semibold text-[#9b7630] hover:underline">
                {t("Apply for Trade Pricing →", "申请经销商批发折扣 →")}
              </a>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/z-roman/system_images/our_collections/collection_roller_2026.jpg"
              alt="Braun Direct Factory Quality Control"
              className="h-auto w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Visual 110-Swatch Real Fabric Library */}
      <VisualFabricGallery lang={lang} />

      {/* How Our End-to-End Service Works */}
      <section className="border-t border-[#e5dfd4] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#9b7630]">
              {t("SEAMLESS WORKFLOW", "透明省心的定制流程")}
            </span>
            <h2 className="mt-2 font-serif text-3xl text-[#143e34]">
              {t("From Swatch to Installation — Tracked in One System", "从选色卡到上门安装，全程在线可查")}
            </h2>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [
                "01",
                t("Select & Price Online", "在线选品与免费色卡"),
                t("Compare fabrics, check dimensions & receive complimentary swatches at your doorstep.", "自助试算价格，勾选免费色卡邮寄看实物。"),
              ],
              [
                "02",
                t("Measure & E-Sign", "专业复尺与电子签字"),
                t("Submit dealer sizes or book our SoCal technician; approve your exact quote digitally.", "批发商直接提交尺寸或预约上门测量，在线签字付定金。"),
              ],
              [
                "03",
                t("Direct Factory Craft", "广州工厂直产与质检"),
                t("Bilingual factory specs & QC checklist ensure handles, tracks, motors & brackets arrive complete.", "中英文双语生产单与配件防漏清单，直发加州仓库。"),
              ],
              [
                "04",
                t("Pickup or White-Glove Install", "仓库自提或上门安装"),
                t("Real-time arrival alerts, scheduled installation, photo sign-off & warranty tracking.", "到货自动通知自提或预约施工，完工拍照留档保修。"),
              ],
            ].map(([num, title, desc]) => (
              <div key={num} className="rounded-2xl border border-[#e6e1d7] bg-[#faf8f4] p-6">
                <div className="font-serif text-3xl font-bold text-[#c99d46]">{num}</div>
                <h3 className="mt-3 font-serif text-lg text-[#143e34]">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#5c6b64]">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SoCal Service Coverage, Warranty & FAQ (The Shade Store / Everhem Trust Pattern) */}
      <section className="border-t border-[#e5dfd4] bg-[#f4f1ea] py-14">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="rounded-2xl border border-[#e3ded3] bg-white p-6 shadow-xs lg:col-span-5">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b7630]">
              {t("SOUTHERN CALIFORNIA COVERAGE & WARRANTY", "南加州服务范围与售后质保")}
            </span>
            <h2 className="mt-2 font-serif text-2xl text-[#143e34]">
              {t("Showroom, Warehouse & White-Glove Service", "本地展厅仓储 + 专业测量安装")}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#5c6b64]">
              {t(
                "Visit our Ontario, CA showroom to compare 800+ fabrics in person, or schedule on-site laser measurement & installation across Los Angeles, Orange County, and the Inland Empire.",
                "欢迎预约莅临加州安大略展厅查看 800+ 实拍布版，或预约我们专业师傅上门激光复尺与安装，服务覆盖大洛杉矶、橙县与内陆帝国。",
              )}
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5 text-[11px] font-semibold text-[#143e34]">
              {["Irvine", "Newport Beach", "Arcadia", "Pasadena", "Claremont", "Rancho Cucamonga", "Ontario", "Chino Hills", "Yorba Linda", "Beverly Hills"].map((city) => (
                <span key={city} className="rounded-full border border-[#dce4df] bg-[#f7faf8] px-2.5 py-1">
                  📍 {city}
                </span>
              ))}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#edf1ee] pt-4 text-xs">
              <div>
                <div className="font-bold text-[#143e34]">🛡 {t("5-Year Motor Warranty", "5 年电机质保")}</div>
                <div className="mt-0.5 text-[11px] text-[#64736c]">{t("AOK & NOVO certified quiet motors", "奥科 / 诺沃静音智能电机")}</div>
              </div>
              <div>
                <div className="font-bold text-[#143e34]">👶 {t("ANSI Child-Safe", "美国儿童安全标准")}</div>
                <div className="mt-0.5 text-[11px] text-[#64736c]">{t("Cordless & motorized options", "全系支持安全无绳与电动")}</div>
              </div>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b7630]">
              {t("FREQUENTLY ASKED QUESTIONS", "客户与批发商常见问题")}
            </div>
            {[
              [
                t("How long does custom production and delivery take?", "定制生产和跨境配送需要多久？"),
                t(
                  "Express Air (DHL) orders typically arrive at our Ontario, CA warehouse in 2–3 weeks. Economy Ocean Freight saves $50/unit and arrives in 6–8 weeks.",
                  "DHL 空运直发通常 2–3 周抵达安大略仓库；海运经济渠道每套立省 $50，约 6–8 周到仓。",
                ),
              ],
              [
                t("How do interior designers and window dealers get wholesale pricing?", "窗帘公司、设计师和建筑商如何获得批发价？"),
                t(
                  "Open our Trade Portal (/trade) to paste multi-window lists, toggle CA Resale Permit tax exemption, export 2026 Excel sheets, and generate white-label Client Proposal PDFs with your markup.",
                  "直接进入「批发经销商门户（/trade）」，支持一键粘贴短信/微信尺寸清单、开启加州 Resale Permit 免税、导出 2026 订单表并生成不带批发底价的白标客户报价 PDF。",
                ),
              ],
              [
                t("Do motorized shades work with Alexa, Google Home & Apple Home?", "电动窗帘支持 Alexa 和苹果 HomeKit 吗？"),
                t(
                  "Yes. AOK rechargeable motors pair with our AC520 Wi-Fi bridge for Alexa & Google Home, and NOVO N28 Matter motors connect natively to Apple Home, Alexa & Google.",
                  "全部支持。奥科锂电电机配合 AC520 小黑盒可接入 Alexa 与 Google Home；诺沃 N28 Matter 电机原生支持苹果 HomeKit 与全屋智能。",
                ),
              ],
              [
                t("What if I'm not sure about inside vs. outside mount measurements?", "自己不会量内装/外装尺寸怎么办？"),
                t(
                  "Use our interactive Inside/Outside Mount guide in Step 3 above, or click 'Book Measure' — our SoCal technician verifies every window to 1/16\" precision before production.",
                  "上方第 3 步内置了内装/外装深度防呆图示与超宽提醒；南加州客户也可直接点「预约测量」，由专业师傅上门激光复尺至 1/16 英寸精度。",
                ),
              ],
            ].map(([q, a]) => (
              <details key={q} className="group rounded-2xl border border-[#e3ded3] bg-white p-4 shadow-xs">
                <summary className="cursor-pointer list-none font-serif text-base font-semibold text-[#143e34] flex items-center justify-between gap-3">
                  <span>{q}</span>
                  <span className="text-[#9b7630] transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 border-t border-[#f0ede6] pt-2 text-xs leading-relaxed text-[#5c6b64]">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#1e4b3f] bg-[#102f28] text-[#c7d8d0]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="md:col-span-2">
            <div className="font-serif text-xl font-bold tracking-wider text-white">BRAUN INTERNATIONAL, LLC</div>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-[#a8bfb5]">
              {t(
                "2115 S. Hellman Avenue, Unit E, Ontario, CA 91761 · Tel: (626) 658-5002 · Email: sundagang91709@gmail.com",
                "地址：2115 S. Hellman Avenue, Unit E, Ontario, CA 91761 · 电话：(626) 658-5002 · 邮箱：sundagang91709@gmail.com",
              )}
            </p>
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#e1c073]">
              {t("Customer & Trade", "客户与批发")}
            </div>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <a href="#configure" className="hover:text-white">
                  {t("Product Configurator", "在线选品配置器")}
                </a>
              </li>
              <li>
                <a href="/trade" className="hover:text-white">
                  {t("B2B Trade Portal", "B2B 批发极速下单")}
                </a>
              </li>
              <li>
                <a href="/customer-portal" className="hover:text-white">
                  {t("Customer Order Portal", "客户查单与付款")}
                </a>
              </li>
              <li>
                <a href="/z-series-quote" className="hover:text-white">
                  {t("Z-Series Full Price Sheet", "Z 系列完整价格表")}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#e1c073]">
              {t("Internal ERP & Tools", "公司内部系统")}
            </div>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <a href="/erp" className="hover:text-white">
                  {t("5-Module Staff ERP", "员工 5 大模块 ERP")}
                </a>
              </li>
              <li>
                <a href="/field-today" className="hover:text-white">
                  {t("Installer Field Today", "安装师傅今日任务")}
                </a>
              </li>
              <li>
                <a href="/hub" className="hover:text-white">
                  {t("All Modules Directory", "全部 42 个底层模块索引")}
                </a>
              </li>
              <li>
                <a href="/workspace-legacy" className="hover:text-white">
                  {t("Legacy Local Workspace", "经典本地工作台")}
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-[11px] text-[#8da79c]">
          © 2026 Braun International, LLC · All Rights Reserved
        </div>
      </footer>

      {/* SoCal Measure Booking Modal */}
      {measureOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setMeasureOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9b7630]">
                  {t("SOUTHERN CALIFORNIA SERVICE", "南加州上门测量与咨询")}
                </div>
                <h3 className="mt-1 font-serif text-2xl text-[#143e34]">
                  {t("Book an On-Site Measurement", "预约专业上门测量 / 选布")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMeasureOpen(false)}
                className="rounded-full border border-[#d6ddd9] px-2.5 py-1 text-sm text-[#586761]"
              >
                ×
              </button>
            </div>

            {measureSaved ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl bg-[#e7f3ec] p-4 text-sm text-[#18543f]">
                  ✓{" "}
                  {t(
                    "Your measurement request has been recorded! Our team will text or call you shortly to confirm your appointment window. For urgent scheduling, text (626) 658-5002.",
                    "预约已登记！我们会尽快短信或电话与您确认上门时间。如有急单可直接短信联系 (626) 658-5002。",
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setMeasureOpen(false)}
                  className="w-full rounded-xl bg-[#143e34] py-2.5 text-xs font-bold text-white"
                >
                  {t("Done", "完成")}
                </button>
              </div>
            ) : (
              <form onSubmit={submitMeasureBooking} className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={measureForm.name}
                    onChange={(e) => setMeasureForm({ ...measureForm, name: e.target.value })}
                    placeholder={t("Full Name / Company *", "姓名 / 公司名 *")}
                    className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                  />
                  <input
                    required
                    value={measureForm.phone}
                    onChange={(e) => setMeasureForm({ ...measureForm, phone: e.target.value })}
                    placeholder={t("Mobile Phone *", "手机号码 *")}
                    className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="email"
                    value={measureForm.email}
                    onChange={(e) => setMeasureForm({ ...measureForm, email: e.target.value })}
                    placeholder={t("Email Address", "电子邮箱")}
                    className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                  />
                  <select
                    value={measureForm.customerType}
                    onChange={(e) => setMeasureForm({ ...measureForm, customerType: e.target.value })}
                    className="rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                  >
                    <option value="Homeowner">{t("Homeowner (Retail)", "终端业主（零售定制）")}</option>
                    <option value="Dealer / Designer">{t("Dealer / Interior Designer (Trade)", "窗帘公司 / 设计师（批发合作）")}</option>
                    <option value="Commercial">{t("Commercial / Storefront", "商业门店 / 办公室")}</option>
                  </select>
                </div>
                <input
                  required
                  value={measureForm.address}
                  onChange={(e) => setMeasureForm({ ...measureForm, address: e.target.value })}
                  placeholder={t("Project Street Address & City *", "上门测量地址与城市 *")}
                  className="w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                />
                <input
                  type="date"
                  value={measureForm.preferredDate}
                  onChange={(e) => setMeasureForm({ ...measureForm, preferredDate: e.target.value })}
                  className="w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                />
                <textarea
                  rows={4}
                  value={measureNotes}
                  onChange={(e) => setMeasureNotes(e.target.value)}
                  placeholder={t("Window details, preferred fabrics, or estimated project scope...", "窗位数量、偏好产品或您刚才生成的报价清单...")}
                  className="w-full rounded-lg border border-[#d6ddd9] px-3 py-2 text-xs"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setMeasureOpen(false)}
                    className="rounded-lg border border-[#d6ddd9] px-4 py-2 text-xs font-semibold text-[#586761]"
                  >
                    {t("Cancel", "取消")}
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#143e34] px-5 py-2 text-xs font-bold text-white hover:bg-[#1e5749]"
                  >
                    {t("Confirm Measure Request", "提交测量预约")}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
