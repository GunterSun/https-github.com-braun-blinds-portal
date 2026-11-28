"use client";

import Link from "next/link";

const tools = [
  {
    key: "storefront",
    tag: "NEW · US BENCHMARK",
    title: "官网 5 步防呆选品器",
    en: "5-Step Visual Configurator",
    desc: "面向终端业主与设计师：6 大品类实景图、面料透光色卡、内装/外装深度防呆校验与一键 PDF 估算单。",
    href: "/#configure",
    highlight: true,
  },
  {
    key: "trade",
    tag: "NEW · B2B WHOLESALE",
    title: "B2B 批发极速网格批单",
    en: "Trade Wholesale Grid & Smart Paste",
    desc: "一键粘贴微信/短信尺寸自动建单，支持加州免税开关、2026 Excel 导出、白标客户报价 PDF 并直写云端 ERP。",
    href: "/trade",
    highlight: true,
  },
  {
    key: "z",
    tag: "800 SKUS · OFFICIAL USD",
    title: "Z 系列罗马帘 800 规格引擎",
    en: "Z-Series Full Price Explorer",
    desc: "Z 系列正式 USD 价格表、账户折扣、1/16 英寸精确宽高限制、安装费、空/海运费与税费试算。",
    href: "/z-series-quote",
    highlight: false,
  },
  {
    key: "braun",
    tag: "BRAUN COMPLETE V3.0",
    title: "Braun / Jin 经典生产计算器",
    en: "Braun Complete & Jin / CWF Engine",
    desc: "保留原厂生产级计算公式，支持 Roman Shade、Drapery、Rod/Hardware、Invoice 与 Excel 导入。",
    href: "/complete/index.html",
    highlight: false,
  },
  {
    key: "cornice",
    tag: "NEW · CAD & ERP SYNC",
    title: "软包窗帘盒出图与下单中心",
    en: "Upholstered Cornice Drawing & ERP Studio",
    desc: "7 大官方造型实时生成正视+侧剖图纸，自动核算内净深、超长拼接、角码数与用布码数，一键写入云端零售/批发订单。",
    href: "/cornice",
    highlight: true,
  },
  {
    key: "converter",
    tag: "2026 EXCEL AUTOMATION",
    title: "2026 订单表转换工具",
    en: "2026 Order Form Converter",
    desc: "将零散客户尺寸表自动整理并转换为博朗 2026 标准 Drapery / Roman / Shade 下单 Excel。",
    href: "/order-converter.html",
    highlight: false,
  },
];

export default function CalculatorsPage() {
  return (
    <main className="min-h-screen bg-[#f3f0e9] px-4 py-6 text-[#173c31] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · PRICING &amp; QUOTING ENGINES
            </div>
            <h1 className="mt-1 font-serif text-3xl">博朗全套报价与计算工具中心</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              涵盖新版美式 5 步选品器、B2B 批单网格、Z 系列 800 规格表、经典 Braun/Jin 生产引擎与窗帘盒出图器。
            </p>
          </div>
          <Link href="/erp" className="rounded-lg bg-[#d6aa58] px-4 py-2 text-xs font-bold text-[#143e34]">
            进入 5 大模块 ERP →
          </Link>
        </header>

        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((t) => (
            <article
              key={t.key}
              className={`flex flex-col justify-between rounded-2xl border p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md ${
                t.highlight ? "border-[#c99d46] bg-[#fffdf7]" : "border-[#ddd7ca] bg-white"
              }`}
            >
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#9b7630]">{t.tag}</span>
                <h2 className="mt-2 font-serif text-xl text-[#143e34]">{t.title}</h2>
                <div className="text-xs font-semibold text-[#69766f]">{t.en}</div>
                <p className="mt-3 text-xs leading-relaxed text-[#55665f]">{t.desc}</p>
              </div>
              <a
                href={t.href}
                className={`mt-5 block rounded-xl py-2.5 text-center text-xs font-bold transition ${
                  t.highlight
                    ? "bg-[#143e34] text-white hover:bg-[#1e5749]"
                    : "bg-[#eef5f1] text-[#143e34] hover:bg-[#dcebe3]"
                }`}
              >
                立即打开工具 →
              </a>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
