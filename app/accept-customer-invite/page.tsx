"use client";

import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

function AcceptInviteForm() {
  const params = useSearchParams();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [lang, setLang] = useState<"zh-CN" | "en">("zh-CN");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const isZh = lang === "zh-CN";
  const t = (zh: string, en: string) => (isZh ? zh : en);
  const pwLongEnough = password.length >= 10;
  const pwMatches = password.length > 0 && password === confirm;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setMessage(t("两次输入的密码不一致", "Passwords do not match"));
      return;
    }
    if (saving) return;
    setSaving(true);
    setMessage("");
    try {
      const r = await fetch("/api/v4/customer-invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: params.get("token"), password, preferredLocale: lang }),
      });
      const d = await r.json();
      setMessage(r.ok ? t("✓ 客户门户账号已建立，请立即登录", "✓ Account created. Please sign in.") : d.error || t("创建失败", "Unable to accept invite"));
      setDone(r.ok);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f1ea] px-4 py-10 text-[#18352c]">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#ddd7ca] bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 bg-[#143e34] px-7 py-6 text-white">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#ecd091]">
              BRAUN INTERNATIONAL · CUSTOMER PORTAL INVITE
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("激活客户专属门户账号", "Accept Customer Portal Invite")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t("此邀请仅授予您查看所属房产报价、进度、物流与保修的专属权限。", "This secure link grants private access to your property's quotes, deliveries, and warranty records.")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLang(isZh ? "en" : "zh-CN")}
            className="shrink-0 rounded-lg border border-white/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
          >
            {isZh ? "EN" : "中文"}
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 p-7 text-xs">
          {!done && (
            <>
              <label className="block font-bold">
                {t("设置登录密码（至少 10 位）*", "New Password (10+ characters) *")}
                <div className="mt-1 flex gap-2">
                  <input
                    minLength={10}
                    required
                    type={show ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#143e34]"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    className="shrink-0 rounded-xl border border-[#d6ddd9] bg-[#f4f7f5] px-3.5 font-bold text-[#143e34]"
                  >
                    {show ? t("隐藏", "Hide") : t("显示", "Show")}
                  </button>
                </div>
              </label>

              <label className="block font-bold">
                {t("确认密码 *", "Confirm Password *")}
                <input
                  minLength={10}
                  required
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#143e34]"
                />
              </label>

              <div className="flex flex-wrap gap-3 text-[11px]">
                <span className={pwLongEnough ? "font-bold text-[#17603f]" : "text-[#7a8780]"}>
                  {pwLongEnough ? "✓" : "○"} {t("至少 10 位字符", "10+ characters")}
                </span>
                <span className={pwMatches ? "font-bold text-[#17603f]" : "text-[#7a8780]"}>
                  {pwMatches ? "✓" : "○"} {t("两次密码一致", "Passwords match")}
                </span>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-[#143e34] py-3 text-sm font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
              >
                {saving ? t("正在激活…", "Creating account…") : t("建立安全客户账号", "Create Secure Account")}
              </button>
            </>
          )}

          {message && (
            <div
              className={`rounded-xl border px-4 py-3 font-semibold ${
                done
                  ? "border-[#b9d6c8] bg-[#e6f3ec] text-[#17603f]"
                  : "border-[#e7b7ab] bg-[#fdf0ec] text-[#95392e]"
              }`}
            >
              {message}
            </div>
          )}

          {done && (
            <Link
              href="/login"
              className="block w-full rounded-xl bg-[#143e34] py-3 text-center text-sm font-bold text-white hover:bg-[#1e5749]"
            >
              {t("前往登录客户门户 →", "Sign In to Customer Portal →")}
            </Link>
          )}
        </form>
      </div>
    </main>
  );
}

export default function AcceptCustomerInvitePage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f4f1ea] text-xs text-[#64736c]">Loading…</main>}>
      <AcceptInviteForm />
    </Suspense>
  );
}
