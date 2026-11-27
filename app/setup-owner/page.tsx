"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

export default function SetupOwnerPage() {
  const [form, setForm] = useState({
    displayName: "",
    email: "",
    phone: "",
    username: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const pwLongEnough = form.password.length >= 10;
  const pwMatches = form.password.length > 0 && form.password === form.confirmPassword;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("两次输入的密码不一致");
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/v4/auth/bootstrap-owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: form.displayName,
          email: form.email,
          phone: form.phone,
          username: form.username,
          password: form.password,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Owner 初始化失败");
      setDone(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Owner 初始化失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f1ea] px-4 py-10 text-[#18352c]">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#ddd7ca] bg-white shadow-xl">
        <div className="bg-[#143e34] px-7 py-6 text-white">
          <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#ecd091]">
            BRAUN INTERNATIONAL · ONE-TIME OWNER BOOTSTRAP
          </div>
          <h1 className="mt-1 font-serif text-3xl">{done ? "老板管理员账号已就绪" : "首次建立老板管理员账号"}</h1>
          <p className="mt-1 text-xs text-[#cde0d8]">
            {done
              ? "初始化入口现已自动锁定，请立即登录 ERP 系统。"
              : "仅用于新部署的生产数据库首次初始化（仅可执行一次，成功后自动关闭）。"}
          </p>
        </div>

        <div className="p-7">
          {done ? (
            <div className="space-y-4 text-center">
              <div className="rounded-2xl border border-[#b9d6c8] bg-[#e6f3ec] p-4 text-sm font-bold text-[#17603f]">
                ✓ Owner 账号初始化完成！
              </div>
              <Link
                href="/login"
                className="block w-full rounded-xl bg-[#143e34] py-3 text-sm font-bold text-white hover:bg-[#1e5749]"
              >
                前往登录门户 →
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3.5 text-xs">
              <label className="block font-bold">
                显示名称 / Display Name *
                <input
                  required
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                  placeholder="例如：Gunther Sun (Owner)"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#143e34]"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block font-bold">
                  邮箱 / Email *
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="owner@braunblinds.com"
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#143e34]"
                  />
                </label>
                <label className="block font-bold">
                  手机号 / Phone *
                  <input
                    required
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="626-658-5002"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#143e34]"
                  />
                </label>
              </div>
              <label className="block font-bold">
                登录用户名 / Username *
                <input
                  required
                  autoComplete="username"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="例如：admin"
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#143e34]"
                />
              </label>
              <label className="block font-bold">
                登录密码（至少 10 位）*
                <div className="mt-1 flex gap-2">
                  <input
                    required
                    minLength={10}
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#143e34]"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((v) => !v)}
                    className="shrink-0 rounded-xl border border-[#d6ddd9] bg-[#f4f7f5] px-3.5 font-bold text-[#143e34]"
                  >
                    {showPassword ? "隐藏" : "显示"}
                  </button>
                </div>
              </label>
              <label className="block font-bold">
                确认密码 *
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#143e34]"
                />
              </label>

              <div className="flex flex-wrap gap-3 text-[11px]">
                <span className={pwLongEnough ? "font-bold text-[#17603f]" : "text-[#7a8780]"}>
                  {pwLongEnough ? "✓" : "○"} 至少 10 位字符
                </span>
                <span className={pwMatches ? "font-bold text-[#17603f]" : "text-[#7a8780]"}>
                  {pwMatches ? "✓" : "○"} 两次密码一致
                </span>
              </div>

              {error && (
                <div className="rounded-xl border border-[#e7b7ab] bg-[#fdf0ec] p-3 font-semibold text-[#95392e]">
                  ⚠ {error}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-[#143e34] py-3 text-sm font-bold text-white hover:bg-[#1e5749] disabled:opacity-50"
              >
                {saving ? "正在建立 Owner 账号…" : "建立 Owner 管理员账号"}
              </button>
              <Link href="/login" className="block text-center font-semibold text-[#143e34] hover:underline">
                ← 返回登录页面
              </Link>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
