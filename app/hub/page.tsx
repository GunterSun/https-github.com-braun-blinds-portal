"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { GRANTABLE_PERMISSIONS, userHasPermission, type Permission } from "@/lib/permissions";
import { UNIFIED_MODULES, type UnifiedModule } from "@/lib/unified-modules";
import commonEn from "@/locales/en/common.json";
import commonZh from "@/locales/zh-CN/common.json";

type Role = "owner" | "sales" | "factory" | "installer" | "customer";
type CurrentUser = {
  displayName: string;
  email: string;
  phone: string;
  role: Role;
  preferredLocale: "en" | "zh-CN";
  permissions?: Permission[];
};

const roleNames: Record<Role, { zh: string; en: string }> = {
  owner: { zh: "老板 / 管理员", en: "Owner / Admin" },
  sales: { zh: "销售顾问", en: "Sales" },
  factory: { zh: "广州工厂", en: "Factory" },
  installer: { zh: "安装师傅", en: "Installer" },
  customer: { zh: "客户", en: "Customer" },
};

type GroupKey = "all" | "core" | "orders" | "measure" | "factory" | "install" | "finance";

function groupForModule(m: UnifiedModule): Exclude<GroupKey, "all"> {
  if (["erp-hub", "trade-portal", "public-storefront", "dashboard", "search"].includes(m.key)) return "core";
  if (["customers", "customer-portal", "customer-access", "customer-quotes", "quote-issuance", "z-series-estimate", "z-series-quotes", "calculators", "resources", "fabric-library", "hardware-library"].includes(m.key)) return "orders";
  if (["smart-measure", "room-sketch", "wall-elevation", "design-studio", "measure-qa", "workflow-handoff"].includes(m.key)) return "measure";
  if (["factories", "logistics-companies", "manufacturing-drawing", "manufacturing-drawing-admin", "factory-work-orders", "factory", "shipping", "fulfillment-admin", "customer-fulfillment"].includes(m.key)) return "factory";
  if (["field-today", "installation", "field-offline", "customer-installations", "installation-evidence", "installation-customer-admin", "customer-service", "service-admin", "customer-journey-audit"].includes(m.key)) return "install";
  return "finance";
}

export default function UnifiedHubPage() {
  const [lang, setLang] = useState<"zh-CN" | "en">("zh-CN");
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [phone, setPhone] = useState("");
  const [phoneSaving, setPhoneSaving] = useState(false);
  const [phoneMessage, setPhoneMessage] = useState("");
  const [group, setGroup] = useState<GroupKey>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/v4/auth/me", { cache: "no-store" })
      .then(async (response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user?.role) {
          const nextUser: CurrentUser = {
            displayName: data.user.displayName || data.user.username || data.user.email,
            email: data.user.email,
            phone: data.user.phone || "",
            role: data.user.role,
            preferredLocale: data.user.preferredLocale === "en" ? "en" : "zh-CN",
            permissions: Array.isArray(data.user.permissions) ? data.user.permissions : undefined,
          };
          setUser(nextUser);
          setPhone(nextUser.phone);
          setLang(nextUser.preferredLocale);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const roleModules = useMemo(() => {
    if (!user) return [];
    if (user.role === "owner") return UNIFIED_MODULES;
    const has = (p: Permission) => userHasPermission(user, p);
    return UNIFIED_MODULES.filter((m) => {
      if (["public-storefront", "trade-portal", "erp-hub"].includes(m.key)) {
        return user.role !== "customer" || m.key === "public-storefront";
      }
      if (["dashboard", "search"].includes(m.key)) {
        return has("orders.view.all") || has("orders.view.assigned");
      }
      if (["customers", "customer-access"].includes(m.key)) return has("customers.manage") || has("customers.view");
      if (["quote-issuance", "z-series-estimate", "z-series-quotes", "calculators"].includes(m.key)) {
        return has("pricing.view.wholesale") || has("orders.create") || has("orders.edit");
      }
      if (["resources", "fabric-library", "hardware-library"].includes(m.key)) {
        return has("catalog.manage") || has("pricing.view.wholesale");
      }
      if (["smart-measure", "room-sketch", "wall-elevation", "design-studio", "measure-qa", "workflow-handoff"].includes(m.key)) {
        return has("measure.access");
      }
      if (["factories", "manufacturing-drawing", "manufacturing-drawing-admin", "factory-work-orders", "factory"].includes(m.key)) {
        return has("factory.update");
      }
      if (["logistics-companies", "shipping", "fulfillment-admin"].includes(m.key)) {
        return has("shipping.manage");
      }
      if (["field-today", "installation", "field-offline", "installation-evidence", "installation-customer-admin", "service-admin"].includes(m.key)) {
        return has("installation.update");
      }
      if (["billing-admin", "payments"].includes(m.key)) {
        return has("payments.manage") || has("finance.view");
      }
      if (["finance", "reports", "migration-import", "users"].includes(m.key)) {
        return has("finance.view");
      }
      if (user.role === "customer") return m.roles.includes("customer");
      return m.roles.includes(user.role) && (has("orders.view.all") || has("orders.view.assigned"));
    });
  }, [user]);

  const visibleModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roleModules.filter((m) => {
      if (group !== "all" && groupForModule(m) !== group) return false;
      if (!q) return true;
      return `${m.zh} ${m.en} ${m.descriptionZh} ${m.descriptionEn} ${m.href}`.toLowerCase().includes(q);
    });
  }, [roleModules, group, search]);

  const t = (zh: string, en: string) => (lang === "zh-CN" ? zh : en);
  const common = lang === "zh-CN" ? commonZh : commonEn;

  const changeLanguage = async () => {
    const preferredLocale = lang === "zh-CN" ? "en" : "zh-CN";
    setLang(preferredLocale);
    if (user) {
      const response = await fetch("/api/v4/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredLocale }),
      });
      if (response.ok) setUser((current) => (current ? { ...current, preferredLocale } : current));
    }
  };

  const savePhone = async () => {
    if (phoneSaving) return;
    setPhoneSaving(true);
    setPhoneMessage("");
    try {
      const response = await fetch("/api/v4/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t("保存失败", "Save failed"));
      setUser((current) => (current ? { ...current, phone: data.phone } : current));
      setPhone(data.phone);
      setPhoneMessage(t("✓ 手机号已保存", "✓ Phone saved"));
    } catch (reason) {
      setPhoneMessage(reason instanceof Error ? reason.message : t("保存失败", "Save failed"));
    } finally {
      setPhoneSaving(false);
    }
  };

  const groups: Array<{ key: GroupKey; zh: string; en: string }> = [
    { key: "all", zh: `全部模块 (${roleModules.length})`, en: `All (${roleModules.length})` },
    { key: "core", zh: "核心工作台", en: "Core Portals" },
    { key: "orders", zh: "订单·客户·报价", en: "Orders & Pricing" },
    { key: "measure", zh: "测量与设计", en: "Measure & Design" },
    { key: "factory", zh: "广州工厂与物流", en: "Factory & DHL" },
    { key: "install", zh: "安装与售后", en: "Install & Care" },
    { key: "finance", zh: "财务与导入", en: "Finance & Import" },
  ];

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1f2a25] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">BRAUN INTERNATIONAL, LLC</div>
            <h1 className="mt-1 font-serif text-3xl">{t("Braun 全模块索引中心", "Braun Unified Module Directory")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t("所有 45 个专业子模块已全部上线并直连同一云端数据库。日常办公建议首选「5 大极简 ERP」。", "All 45 specialized modules are live on one unified database.")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {user && (
              <span className="rounded-lg bg-white/10 px-3 py-1.5">
                {user.displayName} · {lang === "zh-CN" ? roleNames[user.role].zh : roleNames[user.role].en}
              </span>
            )}
            <button
              aria-label={common.language}
              onClick={() => void changeLanguage()}
              className="rounded-lg border border-white/30 px-3 py-1.5 font-semibold"
            >
              {common.language}
            </button>
          </div>
        </header>

        {/* Flagship 3-Portal Banner */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#c99d46]/50 bg-[#fffdf7] p-5 shadow-xs">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#9b7630]">
              {t("推荐日常主入口 · 三端极简架构", "RECOMMENDED DAILY ENTRY POINTS")}
            </div>
            <h2 className="mt-1 font-serif text-xl text-[#143e34]">
              {t("95% 日常业务在以下 3 个核心入口即可完成", "Handle 95% of daily operations across 3 streamlined portals")}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <Link href="/" className="rounded-xl border border-[#143e34] bg-white px-4 py-2 text-[#143e34] hover:bg-[#eef5f1]">
              {t("公开官网选品", "Public Storefront")}
            </Link>
            <a href="/trade" className="rounded-xl border border-[#c99d46] bg-[#fdf8ec] px-4 py-2 text-[#8c6419] hover:bg-[#f6ead0]">
              {t("B2B 批发批单", "Trade Portal")}
            </a>
            <a href="/erp" className="rounded-xl bg-[#143e34] px-4 py-2 text-white hover:bg-[#1e5749]">
              {t("进入 5 大模块 ERP →", "Open 5-Module ERP →")}
            </a>
          </div>
        </section>

        {/* Owner Profile Phone Quick Edit */}
        {user && (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ded9ce] bg-white p-5 text-xs shadow-xs">
            <div>
              <div className="text-[10px] font-bold uppercase text-[#7a847f]">{t("当前登录账号", "SIGNED IN PROFILE")}</div>
              <div className="mt-0.5 text-sm font-bold text-[#143e34]">
                {user.displayName} <span className="font-normal text-[#69716d]">({user.email})</span>
              </div>
              {user.role !== "owner" && Array.isArray(user.permissions) && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {GRANTABLE_PERMISSIONS.filter((p) => user.permissions?.includes(p.key)).map((p) => (
                    <span key={p.key} className="rounded-full bg-[#eef5f1] px-2 py-0.5 text-[10px] font-semibold text-[#1b5a47]">
                      {lang === "zh-CN" ? p.zh : p.en}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                aria-label={t("手机号", "Phone")}
                type="tel"
                placeholder="626-555-0123"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-44 rounded-xl border border-[#cbd5cf] px-3 py-2"
              />
              <button
                type="button"
                onClick={() => void savePhone()}
                disabled={phoneSaving}
                className="rounded-xl bg-[#143e34] px-4 py-2 font-bold text-white"
              >
                {phoneSaving ? t("保存中…", "Saving…") : t("更新手机号", "Update Phone")}
              </button>
              {phoneMessage && <span className="font-semibold text-[#17603f]">{phoneMessage}</span>}
            </div>
          </section>
        )}

        {/* Filter & Search Bar */}
        {user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ded9ce] bg-white p-4 shadow-xs">
            <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
              {groups.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setGroup(g.key)}
                  className={`rounded-full px-3 py-1.5 transition ${
                    group === g.key ? "bg-[#143e34] text-white" : "border border-[#d6ddd9] bg-[#f8faf8] text-[#45564f] hover:border-[#143e34]"
                  }`}
                >
                  {isZhLabel(lang, g.zh, g.en)}
                </button>
              ))}
            </div>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("🔍 搜索模块名称或关键词...", "🔍 Filter modules...")}
              className="w-56 rounded-xl border border-[#cfd7d2] px-3 py-1.5 text-xs outline-none focus:border-[#143e34]"
            />
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl bg-white p-10 text-center text-xs text-[#64736c]">{t("正在读取账号权限…", "Loading permissions…")}</div>
        ) : !user ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ead39c] bg-[#fff7e4] p-5 text-xs">
            <span>{t("当前未登录员工账号，请登录后查看授权模块。", "Sign in to access authorized staff modules.")}</span>
            <Link href="/login" className="rounded-xl bg-[#143e34] px-4 py-2 font-bold text-white">
              {t("立即登录 →", "Sign In →")}
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleModules.map((module) => (
              <a
                key={module.key}
                href={module.href}
                className="group flex flex-col justify-between rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#143e34] hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-lg font-bold text-[#143e34]">{lang === "zh-CN" ? module.zh : module.en}</h3>
                    <span className="shrink-0 rounded-full bg-[#e4f3eb] px-2.5 py-0.5 text-[10px] font-bold text-[#17603f]">
                      {t("可使用", "Live")}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#64736c]">
                    {lang === "zh-CN" ? module.descriptionZh : module.descriptionEn}
                  </p>
                </div>
                <div className="mt-4 text-xs font-bold text-[#1f5b49] group-hover:text-[#9b7630]">
                  {t("打开模块 →", "Open Module →")}
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function isZhLabel(lang: "zh-CN" | "en", zh: string, en: string) {
  return lang === "zh-CN" ? zh : en;
}
