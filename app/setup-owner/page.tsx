"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

export default function SetupOwnerPage() {
  const [form, setForm] = useState({
    bootstrapKey: "",
    displayName: "",
    email: "",
    phone: "",
    username: "",
    password: "",
    confirmPassword: "",
  });
  const [showKey, setShowKey] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [alreadyInitialized, setAlreadyInitialized] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/v4/auth/bootstrap-owner")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.initialized) {
          setAlreadyInitialized(true);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const pwLongEnough = form.password.length >= 10;
  const pwMatches = form.password.length > 0 && form.password === form.confirmPassword;
  const phoneDigits = form.phone.replace(/\D/g, "").length;
  const phoneValid = phoneDigits >= 7 && phoneDigits <= 20;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!form.bootstrapKey.trim()) {
      setError("请输入初始化密钥（Setup Key）");
      return;
    }
    if (!phoneValid) {
      setError("请输入有效手机号（至少 7 位数字）");
      return;
    }
    if (form.password.length < 10) {
      setError("登录密码至少需要 10 位字符");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("两次输入的密码不一致");
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const key = form.bootstrapKey.trim();
      const response = await fetch("/api/v4/auth/bootstrap-owner", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-bootstrap-key": key,
        },
        body: JSON.stringify({
          bootstrapKey: key,
          displayName: form.displayName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          username: form.username.trim(),
          password: form.password,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) {
          setAlreadyInitialized(true);
        }
        throw new Error(data.error || "Owner 初始化失败");
      }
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
          <h1 className="mt-1 font-serif text-3xl">
            {done
              ? "老板管理员账号已就绪"
              : alreadyInitialized
                ? "老板账号已完成初始化"
                : "首次建立老板管理员账号"}
          </h1>
          <p className="mt-1 text-xs text-[#cde0d8]">
            {done
              ? "初始化入口现已自动锁定，系统已为您自动登录。"
              : alreadyInitialized
                ? "当前系统已有老板管理员账号，首次初始化入口已永久关闭。"
                : "仅用于新部署的生产数据库首次初始化（仅可执行一次，成功后自动关闭）。"}
          </p>
        </div>

        <div className="p-7">
          {checkingStatus ? (
            <div className="py-8 text-center text-sm text-[#64736c]">正在检查系统初始化状态…</div>
          ) : done ? (
            <div className="space-y-3 text-center">
              <div className="rounded-2xl border border-[#b9d6c8] bg-[#e6f3ec] p-4 text-sm font-bold text-[#17603f]">
                ✓ Owner 老板账号建立成功，已自动登录！
              </div>
              <Link
                href="/erp"
                className="block w-full rounded-xl bg-[#143e34] py-3 text-sm font-bold text-white hover:bg-[#1e5749]"
              >
                直接进入 ERP 管理后台 →
              </Link>
              <Link
                href="/login"
                className="block w-full rounded-xl border border-[#cfd7d2] bg-[#f8faf8] py-2.5 text-xs font-bold text-[#143e34] hover:bg-[#eef4f1]"
              >
                前往登录门户
              </Link>
            </div>
          ) : alreadyInitialized ? (
            <div className="space-y-4 text-center">
              <div className="rounded-2xl border border-[#ddd7ca] bg-[#f8f6f0] p-4 text-sm font-semibold text-[#18352c]">
                老板管理员账号已经建立，请使用您的用户名、邮箱或手机号登录系统。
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
              <label className="block rounded-2xl border border-[#e6d5a9] bg-[#fdfaf1] p-3.5 font-bold text-[#6e5114]">
                一次性初始化密钥 / Setup Key *
                <div className="mt-1.5 flex gap-2">
                  <input
                    required
                    type={showKey ? "text" : "password"}
                    autoComplete="off"
                    value={form.bootstrapKey}
                    onChange={(e) => setForm({ ...form, bootstrapKey: e.target.value })}
                    placeholder="输入管理员提供的一次性 Setup Key"
                    className="w-full rounded-xl border border-[#dec996] bg-white px-3.5 py-2.5 font-mono text-sm font-normal text-[#18352c] outline-none focus:border-[#143e34]"
                  />
                  <button
                    type="button"
                    aria-pressed={showKey}
                    onClick={() => setShowKey((v) => !v)}
                    className="shrink-0 rounded-xl border border-[#dec996] bg-white px-3.5 font-bold text-[#6e5114]"
                  >
                    {showKey ? "隐藏" : "显示"}
                  </button>
                </div>
                <span className="mt-1 block text-[11px] font-normal text-[#876a2a]">
                  验证通过并建立老板账号后，该初始化通道将立即永久锁定。
                </span>
              </label>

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
                <span className={form.bootstrapKey.trim().length > 0 ? "font-bold text-[#17603f]" : "text-[#7a8780]"}>
                  {form.bootstrapKey.trim().length > 0 ? "✓" : "○"} 已填初始化密钥
                </span>
                <span className={phoneValid ? "font-bold text-[#17603f]" : "text-[#7a8780]"}>
                  {phoneValid ? "✓" : "○"} 手机号有效
                </span>
                <span className={pwLongEnough ? "font-bold text-[#17603f]" : "text-[#7a8780]"}>
                  {pwLongEnough ? "✓" : "○"} 密码 ≥ 10 位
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
