"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type InstallRecord = {
  id: number;
  orderNumber: string;
  projectName: string;
  status: string;
  scheduledStart: string;
  completion: unknown;
};

export default function InstallationCustomerAdminPage() {
  const [items, setItems] = useState<InstallRecord[]>([]);
  const [selected, setSelected] = useState(0);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    teamDisplayName: "",
    showTeam: true,
    preparationNotes: "",
    accessInstructions: "",
    checklist: "Clear access path\nSecure pets",
    showBalanceReminder: true,
    completedItems: "",
    photoUrls: "",
    exceptions: "",
  });

  const load = () =>
    fetch("/api/v4/customer-installations", { cache: "no-store" })
      .then((r) => {
        if (r.status === 401) {
          location.href = "/login";
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (!d) return;
        setItems(d.installations || []);
        setSelected((x: number) => x || d.installations?.[0]?.id || 0);
      });

  useEffect(() => {
    void load();
  }, []);

  const send = async (e: FormEvent, action: string) => {
    e.preventDefault();
    const parse = (v: string) =>
      v
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
    const completedItems = parse(form.completedItems).map((x) => {
      const [roomCode, windowCode] = x.split("/");
      return { roomCode, windowCode };
    });
    const r = await fetch("/api/v4/customer-installations", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        ...form,
        checklist: parse(form.checklist),
        completedItems,
        photoUrls: parse(form.photoUrls),
        exceptions: parse(form.exceptions),
        action,
        installationJobId: selected,
      }),
    });
    const d = await r.json();
    setMessage(r.ok ? "✓ 已成功发布至客户门户 / Published to client portal" : d.error || "保存失败");
    if (r.ok) await load();
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · CUSTOMER INSTALL PUBLISHING
            </div>
            <h1 className="mt-1 font-serif text-3xl">客户安装通知与完工单发布</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              精确控制客户可见的装前准备清单、团队名称、完工窗位、实拍照片与尾款提醒。
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold">
            <Link href="/installations" className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34]">
              安装排期
            </Link>
            <Link href="/erp" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white">
              ← ERP
            </Link>
          </nav>
        </header>

        {message && (
          <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 text-xs font-semibold text-[#17603f]">
            {message}
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={(e) => void send(e, "configure")} className="space-y-3 rounded-2xl border border-[#ddd7ca] bg-white p-6 text-xs shadow-xs">
            <h2 className="font-serif text-xl text-[#143e34]">1 · 发布装前准备与入户通知</h2>
            <label className="block font-bold">
              选择安装任务 / Installation Job
              <select
                value={selected}
                onChange={(e) => setSelected(+e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5 font-normal"
              >
                {items.length === 0 && <option value={0}>暂无已排期安装任务</option>}
                {items.map((i) => (
                  <option value={i.id} key={i.id}>
                    #{i.orderNumber} · {i.projectName} · {i.status}
                  </option>
                ))}
              </select>
            </label>
            <label className="block font-bold">
              客户可见安装团队名称 / Team Display Name
              <input
                value={form.teamDisplayName}
                onChange={(e) => setForm({ ...form, teamDisplayName: e.target.value })}
                placeholder="例如：Braun SoCal Lead Crew"
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2.5 font-normal"
              />
            </label>
            <div className="flex flex-wrap gap-4 py-1">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={form.showTeam}
                  onChange={(e) => setForm({ ...form, showTeam: e.target.checked })}
                />
                展示团队名称
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={form.showBalanceReminder}
                  onChange={(e) => setForm({ ...form, showBalanceReminder: e.target.checked })}
                />
                展示尾款提醒
              </label>
            </div>
            <label className="block font-bold">
              装前准备说明 / Preparation Notes
              <textarea
                rows={2}
                value={form.preparationNotes}
                onChange={(e) => setForm({ ...form, preparationNotes: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
            <label className="block font-bold">
              入户门禁与停车说明 / Access Instructions
              <textarea
                rows={2}
                value={form.accessInstructions}
                onChange={(e) => setForm({ ...form, accessInstructions: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
            <label className="block font-bold">
              准备清单（每行一项）/ Checklist (one per line)
              <textarea
                rows={3}
                value={form.checklist}
                onChange={(e) => setForm({ ...form, checklist: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
            <button
              type="submit"
              disabled={!selected}
              className="w-full rounded-xl bg-[#143e34] py-2.5 font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
            >
              发布装前准备通知
            </button>
          </form>

          <form
            onSubmit={(e) => void send(e, "publish_completion")}
            className="space-y-3 rounded-2xl border border-[#ddd7ca] bg-white p-6 text-xs shadow-xs"
          >
            <h2 className="font-serif text-xl text-[#143e34]">2 · 发布不可变完工验收记录</h2>
            <p className="text-[#64736c]">每行按「房间/窗位」格式填写（如 LR/LR-1），发布后不可覆盖篡改。</p>
            <label className="block font-bold">
              已完工窗位列表 *
              <textarea
                required
                rows={4}
                placeholder={"LR/LR-1\nMBR/MBR-2"}
                value={form.completedItems}
                onChange={(e) => setForm({ ...form, completedItems: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-mono font-normal"
              />
            </label>
            <label className="block font-bold">
              客户可见完工照片链接（每行一条）
              <textarea
                rows={3}
                value={form.photoUrls}
                onChange={(e) => setForm({ ...form, photoUrls: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
            <label className="block font-bold">
              遗留异常 / 待补件项（每行一条）
              <textarea
                rows={2}
                value={form.exceptions}
                onChange={(e) => setForm({ ...form, exceptions: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
              />
            </label>
            <button
              type="submit"
              disabled={!selected}
              className="w-full rounded-xl bg-[#d6aa58] py-2.5 font-bold text-[#143e34] hover:bg-[#e5be6d] disabled:opacity-45"
            >
              发布正式完工记录
            </button>
          </form>
        </div>

        <section className="rounded-2xl border border-[#ddd7ca] bg-white p-6 shadow-xs">
          <h2 className="font-serif text-xl text-[#143e34]">全部安装任务状态 ({items.length})</h2>
          {items.length === 0 ? (
            <p className="mt-3 text-xs text-[#7c8a84]">暂无安装任务记录。</p>
          ) : (
            <div className="mt-3 divide-y divide-[#edf1ee] text-xs">
              {items.map((i) => (
                <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <strong className="font-mono text-[#143e34]">#{i.orderNumber}</strong> · {i.projectName} ·{" "}
                    <span className="text-[#6d7b75]">{new Date(i.scheduledStart).toLocaleString()}</span>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      i.completion ? "bg-[#e3f3eb] text-[#17603f]" : "bg-[#fdf4df] text-[#8c6115]"
                    }`}
                  >
                    {i.completion ? "✓ 已发布完工单" : "待发布完工"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
