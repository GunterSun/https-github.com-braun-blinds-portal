"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { encryptedGet } from "@/lib/offline-measure-device";
import { requiredMeasureFields } from "@/lib/measure-product-requirements";
import { googleMapsUrl } from "@/lib/erp-ui-helpers";

type User = { role: string; displayName: string; preferredLocale: string };
type V = { productType: string; mountType: string; mediaCount: number; values: { fieldKey: string }[] };
type P = { id: number; name: string; address: string; rooms: { windows: { id: number; versions: V[] }[] }[] };
type Job = {
  id: number;
  status: string;
  scheduledStart: string;
  scheduledEnd: string;
  address: string;
  projectName: string;
  orderNumber: string;
  installerName: string;
  jobType: string;
};
type Draft = { propertyId: number };
type Fulfillment = {
  id: number;
  propertyId: number;
  reference: string;
  mode: string;
  status: string;
  pickupAppointmentAt: string | null;
  pickupReadyAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  packages: { id: number }[];
};
type PropertySummary = { id: number; name: string; address: string };
type ServiceCase = {
  id: number;
  propertyId: number;
  roomName: string;
  windowCode: string;
  category: string;
  description: string;
  status: string;
  appointmentStart: string | null;
  createdAt: string;
};
type TaskGroup = "overdue" | "today" | "upcoming" | "unscheduled" | "completed";
type Task = {
  key: string;
  kind: "measure" | "install" | "service" | "fulfillment";
  group: TaskGroup;
  title: string;
  subtitle: string;
  address: string;
  status: string;
  time: string;
  warning: string;
  href: string;
  sort: number;
};

const LABELS: Record<string, [string, string]> = {
  attention: ["需处理", "Needs attention"],
  ready: ["就绪", "Ready"],
  assigned: ["已分配", "Assigned"],
  scheduled: ["已排期", "Scheduled"],
  en_route: ["在途中", "En route"],
  arrived: ["已到达", "Arrived"],
  in_progress: ["进行中", "In progress"],
  paused: ["已暂停", "Paused"],
  incomplete: ["未完成", "Incomplete"],
  follow_up_required: ["需要跟进", "Follow-up required"],
  completed: ["已完成", "Completed"],
  submitted: ["已提交", "Submitted"],
  under_review: ["审核中", "Under review"],
  appointment_needed: ["需要预约", "Appointment needed"],
  parts_ordered: ["配件已订购", "Parts ordered"],
  resolved: ["已解决", "Resolved"],
  closed: ["已关闭", "Closed"],
  not_covered_needs_approval: ["不在保修范围，待批准", "Not covered — approval needed"],
  preparing: ["准备中", "Preparing"],
  ready_for_pickup: ["可自提", "Ready for pickup"],
  shipped: ["已发货", "Shipped"],
  in_transit: ["运输中", "In transit"],
  delivered: ["已送达", "Delivered"],
  partially_released: ["部分交付", "Partially released"],
  exception: ["异常", "Exception"],
  operation: ["操作问题", "Operation"],
  fabric: ["面料", "Fabric"],
  hardware: ["五金", "Hardware"],
  motor_remote: ["电机或遥控器", "Motor or remote"],
  installation: ["安装", "Installation"],
  damage: ["损坏", "Damage"],
  other: ["其他", "Other"],
  shipment: ["发货", "Shipment"],
  local_delivery: ["本地配送", "Local delivery"],
  installer_pickup: ["安装工自提", "Installer pickup"],
  customer_pickup: ["客户自提", "Customer pickup"],
  initial: ["首次安装", "Initial installation"],
  follow_up: ["跟进安装", "Follow-up installation"],
};

export default function FieldTodayPage() {
  const [user, setUser] = useState<User | null>(null);
  const [properties, setProperties] = useState<P[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [serviceCases, setServiceCases] = useState<ServiceCase[]>([]);
  const [fulfillments, setFulfillments] = useState<Fulfillment[]>([]);
  const [fulfillmentProperties, setFulfillmentProperties] = useState<PropertySummary[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [online, setOnline] = useState(true);
  const [lang, setLang] = useState<"zh" | "en">("zh");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState("");

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    Promise.all([fetch("/api/v4/auth/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)), encryptedGet<Draft[]>("drafts")]).then(
      async ([me, local]) => {
        if (!me?.authenticated) {
          location.href = "/login";
          return;
        }
        setUser(me.user);
        setLang(me.user.preferredLocale === "en" ? "en" : "zh");
        setDrafts(local || []);
        if (["owner", "sales"].includes(me.user.role)) {
          const r = await fetch("/api/v4/measure/workspace", { cache: "no-store" });
          if (r.ok) setProperties((await r.json()).properties || []);
        }
        if (["owner", "sales", "installer"].includes(me.user.role)) {
          const r = await fetch("/api/v4/installations", { cache: "no-store" });
          if (r.ok) setJobs((await r.json()).jobs || []);
        }
        if (["owner", "sales"].includes(me.user.role)) {
          const r = await fetch("/api/v4/customer-service", { cache: "no-store" });
          if (r.ok) setServiceCases((await r.json()).cases || []);
        }
        if (me.user.role === "owner") {
          const r = await fetch("/api/v4/customer-fulfillment", { cache: "no-store" });
          if (r.ok) {
            const d = await r.json();
            setFulfillments(d.fulfillments || []);
            setFulfillmentProperties(d.properties || []);
          }
        }
        setLoading(false);
      },
    );
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setSelected(new URLSearchParams(location.search).get("task") || ""));
    return () => cancelAnimationFrame(frame);
  }, []);

  const t = (zh: string, en: string) => (lang === "zh" ? zh : en);
  const localize = (value: string) => (LABELS[value] ? t(...LABELS[value]) : t("未知状态", "Unknown status"));

  const tasks: Task[] = (() => {
    const measure = properties.map((property) => {
      const windows = property.rooms.flatMap((room) => room.windows);
      const blocked = windows.filter((window) => {
        const latest = window.versions[0];
        if (!latest) return true;
        const keys = new Set(latest.values.map((value) => value.fieldKey));
        return requiredMeasureFields(latest.productType, latest.mountType).some((key) => !keys.has(key)) || !latest.mediaCount;
      }).length;
      const pending = drafts.filter((draft) => draft.propertyId === property.id).length;
      return {
        key: `measure-${property.id}`,
        kind: "measure" as const,
        title: property.name,
        subtitle: `${windows.length} ${t("个窗位", "Window(s)")}`,
        address: property.address || t("未记录地址", "Address not recorded"),
        status: blocked || pending ? localize("attention") : localize("ready"),
        time: t("未排期", "Unscheduled"),
        group: "unscheduled" as const,
        warning: [blocked ? `${blocked} ${t("项阻断", "blocker(s)")}` : "", pending ? `${pending} ${t("项待同步", "pending sync")}` : ""]
          .filter(Boolean)
          .join(" · "),
        href: `/field-measure-audit?property=${property.id}`,
        sort: pending ? -2 : blocked ? -1 : 2,
      };
    });

    const install = jobs.map((job) => {
      const when = new Date(job.scheduledStart);
      const today = new Date();
      const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const tomorrow = new Date(day.getTime() + 86400_000);
      const completed = job.status === "completed";
      const group: TaskGroup = completed ? "completed" : when < day ? "overdue" : when < tomorrow ? "today" : "upcoming";
      const rank = { overdue: 0, today: 1, upcoming: 2, unscheduled: 3, completed: 4 }[group];
      return {
        key: `install-${job.id}`,
        kind: "install" as const,
        title: `${job.orderNumber} · ${job.projectName}`,
        subtitle: `${localize(job.jobType)} · ${job.installerName}`,
        address: job.address,
        status: localize(job.status),
        time: when.toLocaleString(),
        group,
        warning: group === "overdue" ? t("已逾期", "Overdue") : "",
        href: `/field-today?task=install-${job.id}`,
        sort: rank * 1e13 + when.getTime(),
      };
    });

    const service = serviceCases.map((item) => {
      const when = new Date(item.appointmentStart || item.createdAt);
      const today = new Date();
      const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const tomorrow = new Date(day.getTime() + 86400_000);
      const completed = ["resolved", "closed"].includes(item.status);
      const unscheduled = !item.appointmentStart;
      const group: TaskGroup = completed ? "completed" : unscheduled ? "unscheduled" : when < day ? "overdue" : when < tomorrow ? "today" : "upcoming";
      const rank = { overdue: 0, today: 1, upcoming: 2, unscheduled: 3, completed: 4 }[group];
      return {
        key: `service-${item.id}`,
        kind: "service" as const,
        title: `#${item.id} · ${item.roomName}/${item.windowCode}`,
        subtitle: localize(item.category),
        address: item.description,
        status: localize(item.status),
        time: item.appointmentStart ? when.toLocaleString() : t("未排期", "Unscheduled"),
        group,
        warning: group === "overdue" ? t("已逾期", "Overdue") : "",
        href: `/service-admin?case=${item.id}`,
        sort: rank * 1e13 + when.getTime(),
      };
    });

    const fulfillment = fulfillments.map((item) => {
      const property = fulfillmentProperties.find((p) => p.id === item.propertyId);
      const raw = item.pickupAppointmentAt || item.pickupReadyAt || item.shippedAt || item.deliveredAt || item.createdAt;
      const when = new Date(raw);
      const today = new Date();
      const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const tomorrow = new Date(day.getTime() + 86400_000);
      const completed = ["delivered", "completed"].includes(item.status);
      const scheduled = Boolean(item.pickupAppointmentAt);
      const group: TaskGroup = completed
        ? "completed"
        : scheduled && when < day
          ? "overdue"
          : scheduled && when < tomorrow
            ? "today"
            : scheduled
              ? "upcoming"
              : "unscheduled";
      const rank = { overdue: 0, today: 1, upcoming: 2, unscheduled: 3, completed: 4 }[group];
      return {
        key: `fulfillment-${item.id}`,
        kind: "fulfillment" as const,
        title: `${item.reference} · ${property?.name || t("未知房产", "Unknown property")}`,
        subtitle: `${localize(item.mode)} · ${item.packages.length} ${t("个包裹", "package(s)")}`,
        address: property?.address || t("未记录地址", "Address not recorded"),
        status: localize(item.status),
        time: scheduled ? when.toLocaleString() : t("未排期", "Unscheduled"),
        group,
        warning: item.status === "exception" ? t("需要处理异常", "Exception requires attention") : group === "overdue" ? t("已逾期", "Overdue") : "",
        href: `/fulfillment-admin?fulfillment=${item.id}`,
        sort: rank * 1e13 + when.getTime(),
      };
    });

    return [...measure, ...install, ...service, ...fulfillment].sort((a, b) => a.sort - b.sort);
  })();

  const exact = selected ? tasks.find((task) => task.key === selected) : null;
  const invalid = Boolean(selected && !exact);

  const kindLabel = (k: Task["kind"]) =>
    k === "measure" ? t("测量", "MEASURE") : k === "install" ? t("安装", "INSTALL") : k === "service" ? t("售后", "SERVICE") : t("配送自提", "FULFILLMENT");

  return (
    <main className="min-h-screen bg-[#f4f1ea] px-4 py-5 text-[#18352c]">
      <div className="mx-auto max-w-4xl space-y-4">
        <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-[#143e34] p-5 text-white shadow-sm">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ecd091]">
              BRAUN INTERNATIONAL · FIELD TODAY
            </div>
            <h1 className="mt-1 font-serif text-2xl sm:text-3xl">{t("今日现场与外勤任务", "Today’s Field Tasks")}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#cde0d8]">
              <span>{user?.displayName || "—"}</span>
              <span>·</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${online ? "bg-[#236a54] text-[#c8f5e0]" : "bg-[#8c4333] text-white"}`}>
                {online ? t("在线同步", "Online") : t("离线缓存模式", "Offline")}
              </span>
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setLang(lang === "zh" ? "en" : "zh")}
              className="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-white"
            >
              {lang === "zh" ? "EN" : "中文"}
            </button>
            <Link href="/field-window-scan" className="rounded-lg bg-[#d6aa58] px-3 py-1.5 text-[#143e34]">
              📷 Scan
            </Link>
            <Link href="/installations" className="rounded-lg border border-white/25 px-3 py-1.5 text-white">
              {t("安装排班", "Installs")}
            </Link>
          </nav>
        </header>

        {invalid && (
          <section className="rounded-2xl border-l-4 border-[#9e3622] bg-white p-5 shadow-xs">
            <h2 className="font-serif text-lg text-[#9e3622]">{t("任务不可用", "Task unavailable")}</h2>
            <p className="mt-1 text-xs text-[#64736c]">
              {t("任务不存在、未分配给当前账号或权限已撤销。", "The task is missing, unassigned, or revoked.")}
            </p>
            <Link href="/field-today" className="mt-3 inline-block rounded-lg bg-[#143e34] px-4 py-2 text-xs font-bold text-white">
              {t("返回今日任务", "Back to Today")}
            </Link>
          </section>
        )}

        {exact && (
          <section className="space-y-3 rounded-2xl border border-[#ded9ce] bg-white p-5 shadow-xs">
            <span className="rounded-full bg-[#eef5f1] px-2.5 py-0.5 text-[10px] font-bold text-[#143e34]">{kindLabel(exact.kind)}</span>
            <h2 className="font-serif text-2xl text-[#143e34]">{exact.title}</h2>
            <p className="text-xs text-[#55665f]">{exact.subtitle}</p>
            <p className="text-xs font-semibold text-[#18352c]">📍 {exact.address}</p>
            <div className="text-xs font-bold text-[#143e34]">
              {exact.time} · {exact.status}
              {exact.warning && <span className="ml-2 text-[#9e3622]">⚠ {exact.warning}</span>}
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                href={exact.kind === "install" ? "/installations" : exact.href}
                className="rounded-xl bg-[#143e34] px-4 py-2 text-xs font-bold text-white"
              >
                {t("打开完整工作流 →", "Open Authoritative Workflow →")}
              </Link>
              {exact.address && (
                <a
                  href={googleMapsUrl(exact.address)}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-[#d6ddd9] bg-[#f8faf8] px-4 py-2 text-xs font-bold text-[#143e34]"
                >
                  🗺 Google Maps 导航 ↗
                </a>
              )}
              <Link href="/field-today" className="rounded-xl border border-[#d6ddd9] px-3 py-2 text-xs font-semibold text-[#55665f]">
                ← {t("返回列表", "All Tasks")}
              </Link>
            </div>
          </section>
        )}

        {!selected && (
          <section className="space-y-5">
            {loading ? (
              <div className="rounded-2xl border border-[#ded9ce] bg-white p-8 text-center text-xs text-[#64736c]">
                {t("正在读取授权任务…", "Loading authorized tasks…")}
              </div>
            ) : (
              (
                [
                  { key: "overdue", zh: "逾期需优先处理", en: "Overdue", pill: "bg-[#fbece8] text-[#9e3622]" },
                  { key: "today", zh: "今日现场", en: "Today", pill: "bg-[#fef3d6] text-[#8c6115]" },
                  { key: "upcoming", zh: "即将到来", en: "Upcoming", pill: "bg-[#e3effd] text-[#1d4e89]" },
                  { key: "unscheduled", zh: "待排期", en: "Unscheduled", pill: "bg-[#eef2f0] text-[#45564f]" },
                  { key: "completed", zh: "已完成", en: "Completed", pill: "bg-[#dff3e7] text-[#17603f]" },
                ] as const
              ).map((section) => {
                const items = tasks.filter((task) => task.group === section.key);
                if (!items.length) return null;
                return (
                  <div key={section.key} className="space-y-2.5">
                    <h2 className="flex items-center gap-2 text-sm font-bold text-[#143e34]">
                      <span>{t(section.zh, section.en)}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] ${section.pill}`}>{items.length}</span>
                    </h2>
                    <div className="space-y-2.5">
                      {items.map((task) => (
                        <div key={task.key} className="rounded-2xl border border-[#ded9ce] bg-white p-4 shadow-xs transition hover:border-[#143e34]">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <span className="rounded bg-[#eef5f1] px-2 py-0.5 text-[10px] font-bold text-[#143e34]">{kindLabel(task.kind)}</span>
                              <Link href={task.href} className="mt-1 block font-serif text-lg font-bold text-[#143e34] hover:underline">
                                {task.title}
                              </Link>
                              <div className="text-xs text-[#64736c]">{task.subtitle}</div>
                            </div>
                            <div className="text-right text-xs">
                              <div className="font-mono text-[11px] text-[#64736c]">{task.time}</div>
                              <div className="mt-0.5 font-bold text-[#143e34]">{task.status}</div>
                              {task.warning && <div className="mt-0.5 font-bold text-[#9e3622]">⚠ {task.warning}</div>}
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ede6] pt-2.5 text-xs">
                            <span className="text-[#55665f]">📍 {task.address}</span>
                            <div className="flex gap-2">
                              {task.address && !task.address.includes("未记录") && (
                                <a
                                  href={googleMapsUrl(task.address)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="rounded-lg bg-[#eef5f1] px-2.5 py-1 text-[11px] font-bold text-[#143e34]"
                                >
                                  🗺 导航 ↗
                                </a>
                              )}
                              <Link href={task.href} className="rounded-lg bg-[#143e34] px-2.5 py-1 text-[11px] font-bold text-white">
                                {t("查看 →", "Open →")}
                              </Link>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
            {!loading && !tasks.length && (
              <div className="rounded-2xl border border-[#ded9ce] bg-white p-10 text-center text-xs text-[#64736c]">
                {t("今天没有当前账号可访问的现场任务。", "No authorized field tasks for today.")}
              </div>
            )}
          </section>
        )}

        <p className="text-center text-[11px] text-[#7a8780]">
          {t("此页面只汇总权威系统中当前账号可访问的数据；查看任务不会改变任何业务状态。", "Read-only summary of authorized records; viewing does not alter state.")}
        </p>
      </div>
    </main>
  );
}
