"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { formatSixteenths } from "@/lib/measurement-sixteenths";

type Value = { fieldKey: string; wholeInches: number; fractionSixteenths: number; totalSixteenths: number };
type Version = {
  id: number;
  version: number;
  productType: string;
  mountType: string;
  controlSide: string;
  status: string;
  obstacleNotes: string;
  notes: string;
  createdAt: string;
  values: Value[];
};
type WindowItem = { id: number; propertyId: number; roomId: number; code: string; versions: Version[] };
type Room = { id: number; propertyId: number; name: string; windows: WindowItem[] };
type Property = { id: number; name: string; address: string; rooms: Room[] };

const fieldLabels: Record<string, [string, string]> = {
  width_left: ["宽度左", "Width Left"],
  width_center: ["宽度中", "Width Center"],
  width_right: ["宽度右", "Width Right"],
  height_left: ["高度左", "Height Left"],
  height_center: ["高度中", "Height Center"],
  height_right: ["高度右", "Height Right"],
  depth: ["窗框深度", "Frame Depth"],
  ceiling_height: ["层高 / 天花", "Ceiling Height"],
  sill_height: ["窗台高度", "Sill Height"],
  floor_clearance: ["离地间隙", "Floor Clearance"],
  return_left: ["左 Return", "Left Return"],
  return_right: ["右 Return", "Right Return"],
  overlap_left: ["左 Overlap", "Left Overlap"],
  overlap_right: ["右 Overlap", "Right Overlap"],
  stack_back_left: ["左 Stack Back", "Left Stack Back"],
  stack_back_right: ["右 Stack Back", "Right Stack Back"],
  handle_projection: ["把手突出", "Handle Projection"],
};

const keys = Object.keys(fieldLabels);
const initial = Object.fromEntries(keys.map((key) => [key, { whole: "", fraction: "" }])) as Record<
  string,
  { whole: string; fraction: string }
>;
const products = [
  "drapery",
  "roman",
  "roller",
  "zebra",
  "honeycomb",
  "shutter",
  "blind",
  "track_rod",
  "cornice_valance",
  "motorized",
];

export default function MeasurePage() {
  const [lang, setLang] = useState<"zh-CN" | "en">("zh-CN");
  const [properties, setProperties] = useState<Property[]>([]);
  const [propertyId, setPropertyId] = useState(0);
  const [roomId, setRoomId] = useState(0);
  const [windowId, setWindowId] = useState(0);
  const [dimensions, setDimensions] = useState(initial);
  const [productType, setProductType] = useState("roller");
  const [mountType, setMountType] = useState("inside");
  const [controlSide, setControlSide] = useState("right");
  const [notes, setNotes] = useState("");
  const [obstacles, setObstacles] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const t = (zh: string, en: string) => (lang === "zh-CN" ? zh : en);

  const load = async () => {
    const response = await fetch("/api/v4/measure/workspace", { cache: "no-store" });
    if (response.status === 401) {
      location.href = "/login";
      return;
    }
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error);
      return;
    }
    setProperties(data.properties || []);
  };

  useEffect(() => {
    const frame = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(frame);
  }, []);

  const selectedPropertyId = properties.some((item) => item.id === propertyId) ? propertyId : properties[0]?.id || 0;
  const property = properties.find((item) => item.id === selectedPropertyId);
  const rooms = property?.rooms || [];
  const selectedRoomId = rooms.some((item) => item.id === roomId) ? roomId : rooms[0]?.id || 0;
  const room = rooms.find((item) => item.id === selectedRoomId);
  const windows = room?.windows || [];
  const selectedWindowId = windows.some((item) => item.id === windowId) ? windowId : windows[0]?.id || 0;
  const currentWindow = windows.find((item) => item.id === selectedWindowId);
  const latest = currentWindow?.versions?.[0];

  const canSave =
    selectedWindowId > 0 &&
    keys.some((key) => key.startsWith("width_") && dimensions[key].whole !== "") &&
    keys.some((key) => key.startsWith("height_") && dimensions[key].whole !== "");

  const action = async (body: Record<string, unknown>) => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/v4/measure/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      await load();
      return data;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("保存失败", "Save failed"));
    } finally {
      setBusy(false);
    }
  };

  const promptCreate = async (kind: "property" | "room" | "window") => {
    const label =
      kind === "property"
        ? t("项目名称 / Property Name", "Property name")
        : kind === "room"
          ? t("房间名称 / Room Name", "Room name")
          : t("窗位编号，例如 LR-1", "Window code, e.g. LR-1");
    const name = prompt(label);
    if (!name) return;
    if (kind === "property") {
      const address = prompt(t("地址（可留空）", "Address (optional)")) || "";
      const data = await action({ action: "create_property", name, address });
      if (data?.property) setPropertyId(data.property.id);
    } else if (kind === "room") {
      if (!selectedPropertyId) return;
      const data = await action({ action: "create_room", propertyId: selectedPropertyId, name });
      if (data?.room) setRoomId(data.room.id);
    } else {
      if (!selectedPropertyId || !selectedRoomId) return;
      const data = await action({ action: "create_window", propertyId: selectedPropertyId, roomId: selectedRoomId, code: name });
      if (data?.window) setWindowId(data.window.id);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    const values = keys
      .filter((key) => dimensions[key].whole !== "")
      .map((fieldKey) => ({
        fieldKey,
        wholeInches: Number(dimensions[fieldKey].whole),
        fractionSixteenths: Number(dimensions[fieldKey].fraction || 0),
      }));
    const data = await action({
      action: "save_measurement",
      propertyId: selectedPropertyId,
      windowId: selectedWindowId,
      productType,
      mountType,
      controlSide,
      notes,
      obstacleNotes: obstacles,
      values,
    });
    if (data?.measurement) {
      setMessage(t(`✓ 已保存测量版本 V${data.measurement.version}`, `✓ Saved measurement version V${data.measurement.version}`));
      setDimensions(initial);
      setNotes("");
      setObstacles("");
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-6 text-[#1a332b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-6 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · SMART MEASURE (1/16&quot;)
            </div>
            <h1 className="mt-1 font-serif text-3xl">{t("智能三点测量中心", "Smart Measure Center")}</h1>
            <p className="mt-1 text-xs text-[#cde0d8]">
              {t(
                "Property → Room → Window 永久编号；每次保存生成不可变测量版本，精确到 1/16 英寸。",
                "Permanent Property → Room → Window identity. Every save creates an immutable 1/16-inch revision.",
              )}
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setLang(lang === "zh-CN" ? "en" : "zh-CN")}
              className="rounded-xl border border-white/25 px-3.5 py-2 text-white hover:bg-white/10"
            >
              {lang === "zh-CN" ? "English" : "中文"}
            </button>
            <Link href="/measure-qa" className="rounded-xl bg-[#d6aa58] px-3.5 py-2 text-[#143e34] hover:bg-[#e5be6d]">
              ✓ {t("离场 QA 检查", "Measure QA")}
            </Link>
            <Link href="/erp" className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-white hover:bg-white/20">
              ← {t("返回 ERP", "ERP")}
            </Link>
          </nav>
        </header>

        {/* Property -> Room -> Window Selector */}
        <section className="grid gap-4 rounded-2xl border border-[#ddd7ca] bg-white p-5 text-xs shadow-xs sm:grid-cols-3">
          <div>
            <label className="font-bold text-[#143e34]">{t("1. 项目 / Property", "1. Property")}</label>
            <div className="mt-1.5 flex gap-2">
              <select
                value={selectedPropertyId}
                onChange={(e) => {
                  setPropertyId(Number(e.target.value));
                  setRoomId(0);
                  setWindowId(0);
                }}
                className="flex-1 rounded-xl border border-[#cfd7d2] bg-white px-3 py-2"
              >
                <option value={0}>{t("选择项目...", "Select property...")}</option>
                {properties.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void promptCreate("property")}
                className="rounded-xl bg-[#d6aa58] px-3.5 font-bold text-[#143e34]"
              >
                ＋
              </button>
            </div>
          </div>

          <div>
            <label className="font-bold text-[#143e34]">{t("2. 房间 / Room", "2. Room")}</label>
            <div className="mt-1.5 flex gap-2">
              <select
                value={selectedRoomId}
                onChange={(e) => {
                  setRoomId(Number(e.target.value));
                  setWindowId(0);
                }}
                className="flex-1 rounded-xl border border-[#cfd7d2] bg-white px-3 py-2"
              >
                <option value={0}>{t("选择房间...", "Select room...")}</option>
                {rooms.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedPropertyId}
                onClick={() => void promptCreate("room")}
                className="rounded-xl bg-[#d6aa58] px-3.5 font-bold text-[#143e34] disabled:opacity-40"
              >
                ＋
              </button>
            </div>
          </div>

          <div>
            <label className="font-bold text-[#143e34]">{t("3. 窗位编号 / Window", "3. Window")}</label>
            <div className="mt-1.5 flex gap-2">
              <select
                value={selectedWindowId}
                onChange={(e) => setWindowId(Number(e.target.value))}
                className="flex-1 rounded-xl border border-[#cfd7d2] bg-white px-3 py-2"
              >
                <option value={0}>{t("选择窗位...", "Select window...")}</option>
                {windows.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!selectedRoomId}
                onClick={() => void promptCreate("window")}
                className="rounded-xl bg-[#d6aa58] px-3.5 font-bold text-[#143e34] disabled:opacity-40"
              >
                ＋
              </button>
            </div>
          </div>
        </section>

        {currentWindow ? (
          <div className="grid items-start gap-5 lg:grid-cols-12">
            <form onSubmit={submit} className="space-y-4 rounded-2xl border border-[#ddd7ca] bg-white p-6 text-xs shadow-xs lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#edf1ee] pb-3">
                <div>
                  <div className="text-[11px] text-[#7a8780]">
                    {property?.name} / {room?.name}
                  </div>
                  <h2 className="font-serif text-2xl text-[#143e34]">{currentWindow.code}</h2>
                </div>
                <span className="rounded-full bg-[#e6f3ec] px-3 py-1 font-bold text-[#17603f]">
                  {t("新测量版本", "New Revision")}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="font-bold">
                  {t("产品类型", "Product Type")}
                  <select
                    value={productType}
                    onChange={(e) => setProductType(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
                  >
                    {products.map((item) => (
                      <option key={item} value={item}>
                        {item.replaceAll("_", " / ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="font-bold">
                  {t("安装方式", "Mount Type")}
                  <select
                    value={mountType}
                    onChange={(e) => setMountType(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
                  >
                    <option value="inside">Inside / 框内</option>
                    <option value="outside">Outside / 框外</option>
                    <option value="ceiling">Ceiling / 顶装</option>
                  </select>
                </label>
                <label className="font-bold">
                  {t("控制/电源侧", "Control Side")}
                  <select
                    value={controlSide}
                    onChange={(e) => setControlSide(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] bg-white px-3 py-2 font-normal"
                  >
                    <option value="left">Left / 左侧</option>
                    <option value="right">Right / 右侧</option>
                    <option value="center">Center / 居中</option>
                    <option value="unspecified">N/A</option>
                  </select>
                </label>
              </div>

              <h3 className="font-serif text-lg text-[#143e34]">{t("三点测量与现场净尺寸（1/16\" 精度）", "Three-Point & Site Dimensions (1/16\")")}</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {keys.map((key) => (
                  <label key={key} className="block font-bold">
                    <span className="text-[#354c43]">{lang === "zh-CN" ? fieldLabels[key][0] : fieldLabels[key][1]}</span>
                    <div className="mt-1 flex items-center overflow-hidden rounded-xl border border-[#cfd7d2] bg-white">
                      <input
                        min="0"
                        step="1"
                        inputMode="numeric"
                        placeholder="0"
                        value={dimensions[key].whole}
                        onChange={(e) => setDimensions({ ...dimensions, [key]: { ...dimensions[key], whole: e.target.value } })}
                        className="w-full px-3 py-2 font-mono text-sm font-normal outline-none"
                      />
                      <span className="px-1 text-[11px] font-bold text-[#7c8a84]">in</span>
                      <select
                        aria-label={`${fieldLabels[key][1]} fraction`}
                        value={dimensions[key].fraction}
                        onChange={(e) => setDimensions({ ...dimensions, [key]: { ...dimensions[key], fraction: e.target.value } })}
                        className="w-24 border-l border-[#e3eae6] bg-[#f8faf8] px-2 py-2 font-mono text-xs font-normal outline-none"
                      >
                        <option value="">0/16</option>
                        {Array.from({ length: 15 }, (_, index) => (
                          <option key={index + 1} value={index + 1}>
                            {index + 1}/16
                          </option>
                        ))}
                      </select>
                    </div>
                  </label>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="font-bold">
                  {t("障碍物 / 把手 / 电源说明", "Obstacles, Handles & Power")}
                  <textarea
                    rows={3}
                    value={obstacles}
                    onChange={(e) => setObstacles(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                  />
                </label>
                <label className="font-bold">
                  {t("现场备注", "Site Notes")}
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#cfd7d2] px-3 py-2 font-normal"
                  />
                </label>
              </div>

              {message && (
                <div role="status" className="rounded-xl border border-[#b9d6c8] bg-[#e6f3ec] px-4 py-3 font-semibold text-[#17603f]">
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !canSave}
                className="w-full rounded-xl bg-[#143e34] py-3 text-sm font-bold text-white hover:bg-[#1e5749] disabled:opacity-45"
              >
                {busy ? t("保存中…", "Saving…") : t("保存为新测量版本", "Save New Measurement Version")}
              </button>
            </form>

            <aside className="rounded-2xl border border-[#ddd7ca] bg-white p-5 text-xs shadow-xs lg:col-span-4">
              <h2 className="font-serif text-xl text-[#143e34]">{t("测量版本历史", "Revision History")}</h2>
              {!latest && <p className="mt-3 text-[#7c8a84]">{t("该窗位尚无测量记录。", "No measurements yet.")}</p>}
              <div className="mt-3 divide-y divide-[#edf1ee]">
                {currentWindow.versions.map((version) => (
                  <article key={version.id} className="space-y-2 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[#143e34]">
                        V{version.version} · {version.productType}
                      </strong>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          version.status === "approved" ? "bg-[#e3f3eb] text-[#17603f]" : "bg-[#fdf4df] text-[#8c6115]"
                        }`}
                      >
                        {version.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#7c8a84]">
                      {version.mountType} · {version.controlSide} · {new Date(version.createdAt).toLocaleString()}
                    </div>
                    <dl className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#f8faf8] p-2.5">
                      {version.values.map((val) => (
                        <div key={val.fieldKey} className="flex justify-between gap-1 text-[11px]">
                          <dt className="text-[#6d7b75]">{lang === "zh-CN" ? fieldLabels[val.fieldKey]?.[0] : fieldLabels[val.fieldKey]?.[1]}</dt>
                          <dd className="font-mono font-bold text-[#143e34]">{formatSixteenths(val.totalSixteenths)}</dd>
                        </div>
                      ))}
                    </dl>
                    {version.obstacleNotes && <p className="text-[11px] text-[#5c6d66]">{version.obstacleNotes}</p>}
                    {version.status === "draft" && (
                      <button
                        type="button"
                        onClick={async () => {
                          const response = await fetch(`/api/v4/measure/measurement-versions/${version.id}/approve`, {
                            method: "POST",
                          });
                          if (response.ok) await load();
                          else setMessage((await response.json()).error);
                        }}
                        className="w-full rounded-lg bg-[#d6aa58] py-1.5 font-bold text-[#143e34] hover:bg-[#e5be6d]"
                      >
                        ✓ {t("老板批准此测量版本", "Owner Approve Version")}
                      </button>
                    )}
                  </article>
                ))}
              </div>
            </aside>
          </div>
        ) : (
          <section className="rounded-2xl border border-[#ddd7ca] bg-white p-12 text-center text-sm text-[#64736c]">
            {t("请先在上方点击「＋」新建或选择项目（Property）、房间（Room）和窗位（Window）。", "Create or select a Property, Room, and Window above to begin.")}
          </section>
        )}
      </div>
    </main>
  );
}
