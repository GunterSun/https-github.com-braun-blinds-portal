"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";

export default function LoginPage() {
  const [locale, setLocale] = useState<"en" | "zh-CN">("zh-CN");
  const isZh = locale === "zh-CN";
  const t = (zh: string, en: string) => (isZh ? zh : en);

  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/v4/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t("登录失败，请检查账号和密码", "Sign in failed. Please check your credentials."));
      }
      await fetch("/api/v4/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredLocale: locale }),
      }).catch(() => {});
      const r = data.user?.role;
      const nextParam = new URLSearchParams(window.location.search).get("next") || "";
      const safeNext = nextParam.startsWith("/") && !nextParam.startsWith("//") && !nextParam.startsWith("/login") ? nextParam : "";
      location.href = safeNext || (r === "customer" ? "/customer-portal" : r === "factory" || r === "logistics" ? "/partner" : "/erp");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("登录失败", "Sign in failed"));
      setSaving(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f1ea] px-4 py-10 text-[#172420]">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[#dfd8ca] bg-white shadow-2xl md:grid-cols-12">
        {/* Left Brand Panel */}
        <section className="flex flex-col justify-between bg-gradient-to-br from-[#102f28] via-[#153f34] to-[#1f594a] p-8 text-white md:col-span-5">
          <div>
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/media/showcase/studio-render-2.jpg"
                alt="Braun International LLC"
                className="h-11 w-11 rounded-xl border border-white/20 bg-white object-cover"
              />
              <div>
                <div className="font-serif text-lg font-bold tracking-wider">BRAUN BLINDS</div>
                <div className="text-[10px] uppercase tracking-[0.2em] text-[#ecd091]">Sun Shades · SoCal</div>
              </div>
            </div>

            <h2 className="mt-8 font-serif text-2xl leading-snug">
              {t("博朗国际窗饰 · 统一智能门户", "Braun International Unified Portal")}
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-[#cde0d8]">
              {t(
                "一站式管理客户选品报价、批发商极速批单、广州工厂双语加工单、DHL 物流追踪、南加州安装排期与财务毛利对账。",
                "One unified workspace for custom estimates, trade wholesale orders, Guangzhou factory POs, DHL freight tracking, SoCal installations & finance.",
              )}
            </p>
          </div>

          <div className="mt-8 space-y-2.5 border-t border-white/15 pt-5 text-[11px] text-[#cde0d8]">
            <div>📍 2115 S. Hellman Ave, Unit E, Ontario, CA 91761</div>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/" className="font-semibold text-[#ecd091] hover:underline">
                ← {t("返回公开官网", "Public Storefront")}
              </Link>
              <Link href="/trade" className="font-semibold text-white/90 hover:underline">
                {t("批发门户", "Trade Portal")}
              </Link>
            </div>
          </div>
        </section>

        {/* Right Form Panel */}
        <form onSubmit={submit} className="relative flex flex-col justify-center p-8 sm:p-10 md:col-span-7">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9b7630]">
              {t("账号安全登录", "SECURE SIGN IN")}
            </span>
            <button
              type="button"
              onClick={() => setLocale(isZh ? "en" : "zh-CN")}
              className="rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-3 py-1 text-xs font-semibold text-[#143e34] hover:bg-[#eef4f1]"
            >
              {isZh ? "English" : "中文"}
            </button>
          </div>

          <h1 className="mt-3 font-serif text-3xl text-[#143e34]">{t("欢迎回来", "Welcome Back")}</h1>
          <p className="mt-1 text-xs text-[#64736c]">
            {t(
              "仅限老板授权开通的账号登录（不开放外部自助注册）。支持邮箱、用户名或手机号登录。",
              "Access is granted by the Owner only (no self-registration). Sign in with email, username, or phone.",
            )}
          </p>

          <div className="mt-6 space-y-4">
            <label className="block text-xs font-bold text-[#2b3f37]">
              {t("账号（邮箱 / 用户名 / 手机号）", "Email, Username, or Phone")}
              <input
                autoComplete="username"
                required
                value={login}
                onChange={(event) => setLogin(event.target.value)}
                placeholder={t("例如 admin 或 admin@braunblinds.local", "e.g. admin or your@email.com")}
                className="mt-1.5 w-full rounded-xl border border-[#cfd9d3] bg-[#fafbfa] px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#143e34] focus:bg-white"
              />
            </label>

            <label className="block text-xs font-bold text-[#2b3f37]">
              {t("密码", "Password")}
              <div className="mt-1.5 flex gap-2">
                <input
                  autoComplete="current-password"
                  required
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••••"
                  className="w-full rounded-xl border border-[#cfd9d3] bg-[#fafbfa] px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#143e34] focus:bg-white"
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((value) => !value)}
                  className="shrink-0 rounded-xl border border-[#d6ddd9] bg-[#f4f7f5] px-3.5 text-xs font-semibold text-[#143e34] hover:bg-[#e7efea]"
                >
                  {showPassword ? t("隐藏", "Hide") : t("显示", "Show")}
                </button>
              </div>
            </label>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-[#e7b5ab] bg-[#fff2ef] px-4 py-2.5 text-xs font-semibold text-[#a53b2a]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="mt-6 w-full rounded-xl bg-[#143e34] px-4 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#1e5749] disabled:opacity-50"
          >
            {saving ? t("正在验证登录…", "Signing in…") : t("登录进入系统 →", "Sign In →")}
          </button>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#ece8df] pt-4 text-xs">
            <Link href="/setup-owner" className="font-semibold text-[#1f5b49] hover:underline">
              {t("首次部署？建立老板账号", "First-time setup? Create Owner")}
            </Link>
            <Link href="/" className="text-[#64736c] hover:text-[#143e34]">
              {t("免登录浏览官网选品 →", "Browse Storefront →")}
            </Link>
          </div>
        </form>
      </div>
    </main>
  );
}
