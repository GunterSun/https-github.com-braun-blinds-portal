"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const HIDDEN_PATHS = new Set(["/", "/trade", "/erp", "/login", "/setup-owner", "/customer-portal"]);

export function GlobalSubpageBar() {
  const pathname = usePathname();
  if (!pathname || HIDDEN_PATHS.has(pathname)) return null;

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
          <Link href="/" className="rounded px-2 py-1 text-[#d5e5de] hover:bg-white/10">
            公开官网
          </Link>
          <Link href="/trade" className="rounded px-2 py-1 text-[#ecd091] hover:bg-white/10">
            批发批单
          </Link>
          <Link href="/orders" className="rounded px-2 py-1 text-[#d5e5de] hover:bg-white/10">
            订单
          </Link>
          <Link href="/customers" className="rounded px-2 py-1 text-[#d5e5de] hover:bg-white/10">
            客户
          </Link>
          <Link href="/catalog" className="rounded px-2 py-1 text-[#d5e5de] hover:bg-white/10">
            产品目录
          </Link>
          <Link href="/fabrics" className="rounded px-2 py-1 text-[#d5e5de] hover:bg-white/10">
            面料库
          </Link>
          <Link href="/factory-work-orders" className="rounded px-2 py-1 text-[#d5e5de] hover:bg-white/10">
            工厂单
          </Link>
          <Link href="/billing-admin" className="rounded px-2 py-1 text-[#d5e5de] hover:bg-white/10">
            账单
          </Link>
          <Link href="/installations" className="rounded px-2 py-1 text-[#d5e5de] hover:bg-white/10">
            安装排期
          </Link>
          <Link href="/hub" className="rounded border border-white/20 px-2 py-1 text-[#d5e5de] hover:bg-white/10">
            全部模块
          </Link>
        </nav>
      </div>
    </div>
  );
}

