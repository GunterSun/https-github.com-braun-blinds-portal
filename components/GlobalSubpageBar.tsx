"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const HIDDEN_EXACT = new Set(["/", "/trade", "/erp", "/login", "/setup-owner", "/customer-portal"]);
const HIDDEN_PREFIXES = ["/sign-invoice", "/pay", "/payment", "/accept-customer-invite"];

const STAFF_LINKS = [
  { href: "/trade", label: "批发批单", accent: true },
  { href: "/cornice", label: "窗帘盒" },
  { href: "/orders", label: "订单" },
  { href: "/invoices", label: "Invoice 签名" },
  { href: "/customers", label: "客户" },
  { href: "/factories", label: "合作工厂" },
  { href: "/logistics-companies", label: "物流公司" },
  { href: "/installations", label: "安装排期" },
  { href: "/hub", label: "模块中心", outlined: true },
];

export function GlobalSubpageBar() {
  const pathname = usePathname();
  if (!pathname || HIDDEN_EXACT.has(pathname) || HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  return (
    <div className="print:hidden sticky top-0 z-40 border-b border-[#1d4c40] bg-[#102f28] text-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
        <div className="flex items-center gap-2">
          <Link
            href="/erp"
            className="rounded-lg bg-[#d6aa58] px-3 py-1 font-bold text-[#102f28] transition hover:bg-[#e5bc6f]"
          >
            ← 返回 ERP 工作台
          </Link>
          <span className="hidden text-[#9ec0b2] sm:inline">|</span>
          <span className="hidden font-mono text-[11px] text-[#cde0d8] sm:inline">{pathname}</span>
        </div>

        <nav className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          {STAFF_LINKS.map((item) => {
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded px-2 py-1 transition ${
                  active
                    ? "bg-white/20 text-white"
                    : item.outlined
                      ? "border border-white/25 text-[#d5e5de] hover:bg-white/10"
                      : item.accent
                        ? "text-[#ecd091] hover:bg-white/10"
                        : "text-[#d5e5de] hover:bg-white/10"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
