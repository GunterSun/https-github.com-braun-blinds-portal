"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";

type WindowItem = {
  id: number;
  code: string;
  warranty?: { status: string; coverageStart?: string; coverageEnd?: string; termsEn: string; termsZh: string };
};
type RoomItem = { id: number; name: string; windows: WindowItem[] };
type PropertyItem = { id: number; name: string; rooms: RoomItem[] };
type CaseItem = {
  id: number;
  propertyId: number;
  roomId: number;
  windowId: number;
  windowCode: string;
  roomName: string;
  category: string;
  description: string;
  status: string;
  appointmentStart?: string;
  appointmentEnd?: string;
  customerResolution: string;
  messages: { id: number; body: string; createdAt: string }[];
  media: { id: number; fileName: string }[];
};

const CAT_LABELS: Record<string, [string, string]> = {
  operation: ["操作调节问题", "Operation"],
  fabric: ["面料问题", "Fabric"],
  hardware: ["轨道与五金", "Hardware"],
  motor_remote: ["电机 / 遥控器 / 网关", "Motor / Remote / Hub"],
  installation: ["安装微调", "Installation"],
  damage: ["运输或使用破损", "Damage"],
  other: ["其他问题", "Other"],
};

export default function CustomerServicePage() {
  const [data, setData] = useState<{
    properties: PropertyItem[];
    cases: CaseItem[];
    documents: { id: number; titleEn: string; titleZh: string; url: string; documentType: string }[];
  }>({ properties: [], cases: [], documents: [] });
  const [lang, setLang] = useState<"zh" | "en">("zh");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ propertyId: 0, roomId: 0, windowId: 0, category: "operation", description: "" });
  const [reply, setReply] = useState<Record<number, string>>({});

  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);

  const load = () =>
    fetch("/api/v4/customer-service", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setData({ properties: d.properties || [], cases: d.cases || [], documents: d.documents || [] });
        setForm((f) => ({ ...f, propertyId: f.propertyId || d.properties?.[0]?.id || 0 }));
      });

  useEffect(() => {
    void load();
  }, []);

  const property = data.properties.find((p) => p.id === form.propertyId);
  const rooms = property?.rooms || [];
  const room = rooms.find((r) => r.id === form.roomId) || rooms[0];
  const windows = room?.windows || [];

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/v4/customer-service", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        ...form,
        roomId: room?.id,
        windowId: windows.find((w) => w.id === form.windowId)?.id || windows[0]?.id,
        action: "create_case",
      }),
    });
    const d = await r.json();
    setMsg(r.ok ? t("✓ 售后保修工单已提交", "✓ Service case submitted") : d.error || t("提交失败", "Submit failed"));
    if (r.ok) {
      setForm((prev) => ({ ...prev, description: "" }));
      await load();
    }
  };

  const sendMessage = async (e: FormEvent, id: number) => {
    e.preventDefault();
    const r = await fetch("/api/v4/customer-service", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "message", caseId: id, body: reply[id] }),
    });
    const d = await r.json();
    setMsg(r.ok ? t("✓ 回复已发送", "✓ Message sent") : d.error || t("发送失败", "Send failed"));
    if (r.ok) {
      setReply((x) => ({ ...x, [id]: "" }));
      await load();
    }
  };

  const upload = async (e: ChangeEvent<HTMLInputElement>, id: number) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.set("caseId", String(id));
    fd.set("file", file);
    const r = await fetch("/api/v4/customer-service/media", { method: "POST", body: fd });
    const d = await r.json();
    setMsg(r.ok ? t("✓ 照片/附件已上传", "✓ Attachment uploaded") : d.error || t("上传失败", "Upload failed"));
    if (r.ok) await load();
    e.target.value = "";
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · WARRANTY &amp; AFTERCARE
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("客户保修与售后服务台", "Warranty & Service Center")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t("每个服务工单永久精准关联对应的房产、房间与窗位编号，支持照片/视频取证与售后预约。", "Every service case stays linked to your exact Property, Room, and Window with photo/video uploads.")}
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setLang(lang === "zh" ? "en" : "zh")}
              className="rounded-xl border border-white/25 px-3.5 py-2 text-white hover:bg-white/10"
            >
              {lang === "zh" ? "English" : "中文"}
            </button>
            <Link href="/customer-portal" className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34] hover:bg-[#e5be6d]">
              ← {t("客户门户", "Customer Portal")}
            </Link>
          </nav>
        </header>

        {msg && (
          <div className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 text-xs font-semibold text-[#17603f]">
            {msg}
          </div>
        )}

        <section className="rounded-2xl border border-[#ddd7ca] bg-white p-6 shadow-xs">
          <h2 className="font-serif text-xl text-[#143e34]">{t("提交新的售后 / 保修工单", "Open a Service / Warranty Case")}</h2>
          <form onSubmit={create} className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
            <select
              value={form.propertyId}
              onChange={(e) => setForm({ ...form, propertyId: +e.target.value, roomId: 0, windowId: 0 })}
              className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5"
            >
              {data.properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={room?.id || 0}
              onChange={(e) => setForm({ ...form, roomId: +e.target.value, windowId: 0 })}
              className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <select
              value={form.windowId || windows[0]?.id || 0}
              onChange={(e) => setForm({ ...form, windowId: +e.target.value })}
              className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5"
            >
              {windows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.code} · {w.warranty?.status || t("待激活保修", "Warranty pending")}
                </option>
              ))}
            </select>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="rounded-xl border border-[#cfd7d2] bg-white px-3 py-2.5"
            >
              {Object.entries(CAT_LABELS).map(([k, [zh, en]]) => (
                <option key={k} value={k}>
                  {lang === "zh" ? zh : en}
                </option>
              ))}
            </select>
            <textarea
              required
              rows={3}
              placeholder={t("请描述具体问题（如电机无响应、需补下拉手柄、面料微调等）...", "Describe the issue (e.g., motor pairing, missing pull handle, alignment)...")}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="rounded-xl border border-[#cfd7d2] px-3.5 py-2.5 sm:col-span-2"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#143e34] py-2.5 font-bold text-white hover:bg-[#1e5749] sm:col-span-2"
            >
              {t("提交售后工单", "Submit Service Case")}
            </button>
          </form>

          {windows.some((w) => w.warranty) && (
            <div className="mt-4 space-y-2 border-t border-[#edf1ee] pt-4 text-xs">
              {windows.map(
                (w) =>
                  w.warranty && (
                    <div key={w.id} className="rounded-xl bg-[#f6f4ee] p-3">
                      <strong className="text-[#143e34]">
                        {w.code} · {w.warranty.status}
                      </strong>{" "}
                      <span className="text-[#6d7b75]">
                        ({w.warranty.coverageStart || "—"} – {w.warranty.coverageEnd || "—"})
                      </span>
                      <p className="mt-1 text-[#4f5f58]">{lang === "zh" ? w.warranty.termsZh : w.warranty.termsEn}</p>
                    </div>
                  ),
              )}
            </div>
          )}
        </section>

        <section className="space-y-4">
          {data.cases.map((c) => (
            <article key={c.id} className="space-y-3 rounded-2xl border border-[#ddd7ca] bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="rounded-full bg-[#fdf4df] px-2.5 py-0.5 text-[10px] font-bold text-[#8c6115]">
                    {CAT_LABELS[c.category]?.[lang === "zh" ? 0 : 1] || c.category}
                  </span>
                  <h2 className="mt-1 font-serif text-xl text-[#143e34]">
                    #{c.id} · {c.roomName} / {c.windowCode}
                  </h2>
                </div>
                <span className="rounded-full bg-[#e8f2ee] px-3 py-1 text-xs font-bold text-[#143e34]">{c.status}</span>
              </div>
              <p className="text-xs leading-relaxed text-[#45564f]">{c.description}</p>
              {c.appointmentStart && (
                <div className="rounded-xl border border-[#e6d5a9] bg-[#fdfaf1] px-3.5 py-2 text-xs font-semibold text-[#6e5114]">
                  📅 {t("预约上门时间", "Service Appointment")}: {new Date(c.appointmentStart).toLocaleString()}
                  {c.appointmentEnd ? ` – ${new Date(c.appointmentEnd).toLocaleString()}` : ""}
                </div>
              )}
              {c.customerResolution && (
                <div className="rounded-xl bg-[#e6f3ec] px-3.5 py-2 text-xs font-semibold text-[#17603f]">{c.customerResolution}</div>
              )}
              {c.messages.length > 0 && (
                <div className="space-y-2 text-xs">
                  {c.messages.map((m) => (
                    <div key={m.id} className="rounded-xl bg-[#eef5f1] px-3.5 py-2.5 text-[#174636]">
                      <div>{m.body}</div>
                      <div className="mt-1 text-[10px] text-[#6d7b75]">{new Date(m.createdAt).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              )}
              {c.media.length > 0 && (
                <div className="flex flex-wrap gap-2 text-xs">
                  {c.media.map((m) => (
                    <a
                      key={m.id}
                      href={`/api/v4/customer-service/media?id=${m.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-[#d6ddd9] bg-[#f8faf8] px-3 py-1.5 font-semibold text-[#143e34] hover:bg-[#eef5f1]"
                    >
                      📎 {m.fileName}
                    </a>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 border-t border-[#edf1ee] pt-3 text-xs">
                <label className="cursor-pointer rounded-xl bg-[#d6aa58] px-3.5 py-2 font-bold text-[#143e34] hover:bg-[#e5be6d]">
                  📷 {t("上传照片/视频/PDF", "Upload Media")}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,application/pdf"
                    onChange={(e) => void upload(e, c.id)}
                    className="hidden"
                  />
                </label>
                <form onSubmit={(e) => void sendMessage(e, c.id)} className="flex flex-1 gap-2">
                  <input
                    required
                    placeholder={t("补充留言或回复客服...", "Write a reply...")}
                    value={reply[c.id] || ""}
                    onChange={(e) => setReply({ ...reply, [c.id]: e.target.value })}
                    className="min-w-[180px] flex-1 rounded-xl border border-[#cfd7d2] px-3 py-2"
                  />
                  <button type="submit" className="rounded-xl bg-[#143e34] px-4 py-2 font-bold text-white hover:bg-[#1e5749]">
                    {t("发送", "Send")}
                  </button>
                </form>
              </div>
            </article>
          ))}
        </section>

        {data.documents.length > 0 && (
          <section className="rounded-2xl border border-[#ddd7ca] bg-white p-6 shadow-xs">
            <h2 className="font-serif text-xl text-[#143e34]">{t("保修手册与使用文档", "Care & Warranty Documents")}</h2>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {data.documents.map((d) => (
                <a
                  key={d.id}
                  href={d.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-[#d6ddd9] bg-[#f8faf8] px-3.5 py-2 font-semibold text-[#143e34] hover:bg-[#eef5f1]"
                >
                  📄 {lang === "zh" ? d.titleZh : d.titleEn} · {d.documentType}
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
