import { and, desc, eq, gte, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { botChannels, botMessageLogs } from "@/db/bot-schema";
import { installationAssignments, installationJobs } from "@/db/installation-schema";
import { orderFactoryDispatches, orderShipments } from "@/db/order-logistics-schema";
import { orders } from "@/db/order-schema";
import { appUsers, customers } from "@/db/schema";

export type BotChannelType = "telegram" | "wecom" | "whatsapp" | "web_chat";

export type BotEventType =
  | "order_created"
  | "signature_completed"
  | "payment_received"
  | "shipment_updated"
  | "installation_updated";

export interface BotChannelRecord {
  id?: number;
  channelType: BotChannelType;
  name: string;
  enabled: boolean;
  webhookSecret: string;
  config: Record<string, string>;
  notifyEvents: BotEventType[];
  updatedAt?: string;
}

export const ALL_BOT_EVENTS: Array<{ key: BotEventType; zh: string; en: string }> = [
  { key: "order_created", zh: "新订单创建", en: "Order Created" },
  { key: "signature_completed", zh: "客户完成签字", en: "Customer Signed" },
  { key: "payment_received", zh: "收到客户付款", en: "Payment Received" },
  { key: "shipment_updated", zh: "物流/工厂发货更新", en: "Shipment Updated" },
  { key: "installation_updated", zh: "安装状态更新", en: "Installation Updated" },
];

export const DEFAULT_BOT_CHANNELS: BotChannelRecord[] = [
  {
    channelType: "telegram",
    name: "Telegram 老板与员工通知 Bot",
    enabled: false,
    webhookSecret: "",
    config: {
      botToken: "",
      chatId: "",
      allowedChatIds: "",
    },
    notifyEvents: [
      "order_created",
      "signature_completed",
      "payment_received",
      "shipment_updated",
      "installation_updated",
    ],
  },
  {
    channelType: "wecom",
    name: "企业微信群机器人 / 通知 Bot",
    enabled: false,
    webhookSecret: "",
    config: {
      webhookUrl: "",
    },
    notifyEvents: [
      "order_created",
      "signature_completed",
      "payment_received",
      "shipment_updated",
      "installation_updated",
    ],
  },
  {
    channelType: "whatsapp",
    name: "WhatsApp / Twilio 短信通知 Bot",
    enabled: false,
    webhookSecret: "",
    config: {
      provider: "meta",
      phoneNumberId: "",
      accessToken: "",
      defaultRecipient: "",
      verifyToken: "braun-blinds-whatsapp-verify",
      twilioAccountSid: "",
      twilioAuthToken: "",
      twilioFromNumber: "",
    },
    notifyEvents: ["order_created", "signature_completed", "payment_received", "installation_updated"],
  },
  {
    channelType: "web_chat",
    name: "官网与客户门户 AI 客服 Bot",
    enabled: true,
    webhookSecret: "",
    config: {
      welcomeZh: "您好！我是 Braun Blinds 智能助手，可帮您查单、快速估价或预约南加州免费上门量尺。",
      welcomeEn: "Hi! I am the Braun Blinds Assistant. Ask me to check an order, estimate pricing, or book a free SoCal measure.",
    },
    notifyEvents: [],
  },
];

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function listBotChannels(): Promise<BotChannelRecord[]> {
  const db = await getDb();
  const rows = await db.select().from(botChannels);
  const byType = new Map(rows.map((r) => [r.channelType, r]));
  return DEFAULT_BOT_CHANNELS.map((def) => {
    const row = byType.get(def.channelType);
    if (!row) return def;
    const cfg = safeParseJson<Record<string, string>>(row.configJson, {});
    const events = safeParseJson<BotEventType[]>(row.notifyEventsJson, def.notifyEvents);
    return {
      id: row.id,
      channelType: def.channelType,
      name: row.name || def.name,
      enabled: Boolean(row.enabled),
      webhookSecret: row.webhookSecret || "",
      config: { ...def.config, ...cfg },
      notifyEvents: events,
      updatedAt: row.updatedAt,
    };
  });
}

export async function logBotMessage(entry: {
  channelType: BotChannelType;
  direction: "inbound" | "outbound";
  recipientOrSender: string;
  commandOrEvent: string;
  payloadPreview: string;
  status: "sent" | "failed" | "received" | "skipped";
  errorMessage?: string;
}) {
  try {
    const db = await getDb();
    await db.insert(botMessageLogs).values({
      channelType: entry.channelType,
      direction: entry.direction,
      recipientOrSender: entry.recipientOrSender.slice(0, 120),
      commandOrEvent: entry.commandOrEvent.slice(0, 80),
      payloadPreview: entry.payloadPreview.slice(0, 600),
      status: entry.status,
      errorMessage: (entry.errorMessage || "").slice(0, 400),
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Non-blocking audit log
  }
}

function estimateQuickQuote(text: string): string | null {
  const match = text.match(/(\d+(?:\.\d+)?)\s*[xX×*]\s*(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const w = Math.max(12, Math.min(300, Number(match[1]) || 48));
  const h = Math.max(12, Math.min(240, Number(match[2]) || 72));
  const lower = text.toLowerCase();

  let productLabel = "Custom Drapery / 定制布艺帘";
  let estimate = 180 + (w * h) / 48;
  let link = "https://braun-blinds-portal.braunblinds.workers.dev/calculators";

  if (lower.includes("cornice") || text.includes("窗帘盒")) {
    productLabel = "Upholstered Cornice Box / 软包窗帘盒";
    estimate = 90 + Math.max(0, w - 30) * 3;
    link = "https://braun-blinds-portal.braunblinds.workers.dev/cornice";
  } else if (lower.includes("roller") || text.includes("卷帘")) {
    productLabel = "Roller Shade / 卷帘";
    estimate = 85 + (w * h) / 72;
  } else if (lower.includes("zebra") || text.includes("斑马")) {
    productLabel = "Zebra Dual-Sheer Shade / 斑马帘";
    estimate = 110 + (w * h) / 65;
  } else if (lower.includes("roman") || text.includes("罗马")) {
    productLabel = "Roman Shade / 罗马帘";
    estimate = 145 + (w * h) / 56;
  } else if (lower.includes("honeycomb") || lower.includes("cellular") || text.includes("蜂巢")) {
    productLabel = "Honeycomb Cellular Shade / 蜂巢帘";
    estimate = 105 + (w * h) / 68;
  }

  const low = Math.round(estimate * 0.9);
  const high = Math.round(estimate * 1.15);
  return [
    `📐 快速估价参考 | Quick Estimate`,
    `产品 / Product: ${productLabel}`,
    `尺寸 / Size: ${w}" W × ${h}" H`,
    `参考区间 / Est. Range: $${low} – $${high}（含常规五金参考，最终以实测面料等级为准）`,
    `精准算价与出图: ${link}`,
  ].join("\n");
}

export async function handleBotQuery(
  rawText: string,
  options: {
    mode: "staff" | "customer";
    customerVerifyPhoneLast4?: string;
    isAuthenticatedStaff?: boolean;
  },
): Promise<string> {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const db = await getDb();

  // 1. Help
  if (!text || lower === "/start" || lower === "/help" || lower === "help" || text.includes("帮助") || text.includes("菜单")) {
    if (options.mode === "staff" || options.isAuthenticatedStaff) {
      return [
        "🤖 Braun Blinds 内部指令中心",
        "• /order SO-2026-0001 或 WH-... — 查询订单、收款、签字与物流",
        "• /today — 今日待办（活跃订单、待收尾款、今日安装）",
        "• /install — 查看近期安装排期",
        "• /quote drapery 72x96 — 快速估算窗帘/卷帘/窗帘盒价格",
        "• 管理台: https://braun-blinds-portal.braunblinds.workers.dev/erp",
      ].join("\n");
    }
    return [
      "👋 欢迎使用 Braun Blinds 智能助手！您可以这样问我：",
      "• 查单：发送您的订单号（例如 SO-2026-0001）",
      "• 估价：发送品类 + 宽高，例如「报价 卷帘 48x72」或「quote cornice 72x18」",
      "• 预约量尺：发送「预约」获取南加州免费上门测量通道",
    ].join("\n");
  }

  // 2. Order lookup
  const orderMatch = text.match(/\b((?:SO|WH|QT|INV)-[A-Z0-9-]{3,24})\b/i);
  if (lower.startsWith("/order") || text.startsWith("查单") || orderMatch) {
    const orderNumber = (orderMatch?.[1] || text.replace(/^\/order\s*|^查单\s*/i, "").trim()).toUpperCase();
    if (!orderNumber) {
      return "请提供订单号，例如：/order SO-2026-0001";
    }
    const found = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        orderType: orders.orderType,
        status: orders.status,
        projectName: orders.projectName,
        grandTotal: orders.grandTotal,
        amountPaid: orders.amountPaid,
        balanceDue: orders.balanceDue,
        paymentStatus: orders.paymentStatus,
        customerSignedAt: orders.customerSignedAt,
        customerSignedName: orders.customerSignedName,
        customerName: customers.companyName,
        contactName: customers.contactName,
        phone: customers.phone,
      })
      .from(orders)
      .innerJoin(customers, eq(orders.customerId, customers.id))
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (!found[0]) {
      return `未找到订单 ${orderNumber}，请核对单号后重试。`;
    }
    const o = found[0];

    // If public web guest, verify phone last 4 digits if not staff
    if (options.mode === "customer" && !options.isAuthenticatedStaff) {
      const digits = (o.phone || "").replace(/\D/g, "");
      const verify = (options.customerVerifyPhoneLast4 || "").replace(/\D/g, "");
      if (digits.length >= 4 && (!verify || !digits.endsWith(verify))) {
        return `已找到订单 ${o.orderNumber}（当前状态：${o.status}）。为保护隐私，请输入下单手机号后 4 位后再查看金额与物流详情。`;
      }
    }

    const dispatches = await db
      .select({ factoryName: orderFactoryDispatches.factoryName, status: orderFactoryDispatches.status })
      .from(orderFactoryDispatches)
      .where(eq(orderFactoryDispatches.orderId, o.id))
      .limit(5);
    const shipments = await db
      .select({ carrier: orderShipments.carrier, trackingNumber: orderShipments.trackingNumber, status: orderShipments.status })
      .from(orderShipments)
      .where(eq(orderShipments.orderId, o.id))
      .limit(5);

    const lines = [
      `📦 订单 ${o.orderNumber} (${o.orderType.toUpperCase()})`,
      `客户: ${o.customerName || o.contactName || "—"} | 项目: ${o.projectName || "—"}`,
      `状态: ${o.status} | 签字: ${o.customerSignedAt ? `已签 (${o.customerSignedName})` : "待签字"}`,
      `金额: $${Number(o.grandTotal || 0).toFixed(2)} | 已收: $${Number(o.amountPaid || 0).toFixed(2)} | 待收: $${Number(o.balanceDue || 0).toFixed(2)} (${o.paymentStatus})`,
    ];
    if (dispatches.length > 0) {
      lines.push(`工厂生产: ${dispatches.map((d) => `${d.factoryName}(${d.status})`).join(", ")}`);
    }
    if (shipments.length > 0) {
      lines.push(`物流单号: ${shipments.map((s) => `${s.carrier} ${s.trackingNumber || "待出单"}(${s.status})`).join(", ")}`);
    }
    lines.push(`付款链接: https://braun-blinds-portal.braunblinds.workers.dev/pay/${encodeURIComponent(o.orderNumber)}`);
    return lines.join("\n");
  }

  // 3. Today KPIs (staff only)
  if (lower.startsWith("/today") || text.includes("今日")) {
    if (options.mode === "customer" && !options.isAuthenticatedStaff) {
      return "今日运营汇总仅限内部员工查询；如需查单请直接发送您的订单号（如 SO-2026-0001）。";
    }
    const allOrders = await db
      .select({
        status: orders.status,
        balanceDue: orders.balanceDue,
      })
      .from(orders)
      .limit(200);
    const activeCount = allOrders.filter((o) => !["completed", "cancelled"].includes(o.status)).length;
    const totalBalance = allOrders
      .filter((o) => !["cancelled"].includes(o.status))
      .reduce((s, o) => s + Number(o.balanceDue || 0), 0);

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();
    const todayInstalls = await db
      .select({ id: installationJobs.id })
      .from(installationJobs)
      .where(and(gte(installationJobs.scheduledStart, todayStart), lt(installationJobs.scheduledStart, tomorrowStart)))
      .limit(50);

    return [
      "📊 Braun Blinds 今日经营速览",
      `• 进行中订单: ${activeCount} 笔`,
      `• 累计待收尾款: $${totalBalance.toFixed(2)}`,
      `• 今日安排安装: ${todayInstalls.length} 场`,
      "打开 ERP: https://braun-blinds-portal.braunblinds.workers.dev/erp",
    ].join("\n");
  }

  // 4. Upcoming installations (staff only)
  if (lower.startsWith("/install") || text.includes("安装排期") || text === "安装") {
    if (options.mode === "customer" && !options.isAuthenticatedStaff) {
      return "请发送您的订单号（例如 SO-2026-0001）查询专属安装进度。";
    }
    const jobs = await db
      .select({
        orderNumber: orders.orderNumber,
        status: installationJobs.status,
        scheduledStart: installationJobs.scheduledStart,
        address: installationJobs.addressSnapshot,
        installerName: appUsers.displayName,
      })
      .from(installationJobs)
      .innerJoin(orders, eq(installationJobs.orderId, orders.id))
      .innerJoin(installationAssignments, eq(installationAssignments.installationJobId, installationJobs.id))
      .innerJoin(appUsers, eq(appUsers.id, installationAssignments.installerUserId))
      .orderBy(desc(installationJobs.scheduledStart))
      .limit(6);

    if (!jobs.length) return "近期暂无已排期安装任务。";
    return [
      "🔧 近期安装排期 (Top 6):",
      ...jobs.map(
        (j) =>
          `• ${j.orderNumber} | ${j.status} | ${j.installerName} | ${(j.scheduledStart || "").slice(0, 16).replace("T", " ")} | ${j.address || ""}`,
      ),
    ].join("\n");
  }

  // 5. Quick quote estimation
  const quoteReply = estimateQuickQuote(text);
  if (quoteReply) return quoteReply;
  if (lower.startsWith("/quote") || text.includes("报价") || text.includes("估价") || text.includes("多少钱")) {
    return [
      "💡 请发送「品类 + 宽x高（英寸）」，我立即为您估算：",
      "• 示例：报价 布艺帘 72x96",
      "• 示例：quote cornice 84x18",
      "• 示例：报价 卷帘 48x72",
      "或打开专业算价中心：https://braun-blinds-portal.braunblinds.workers.dev/calculators",
    ].join("\n");
  }

  // 6. Measure booking
  if (lower.startsWith("/book") || text.includes("预约") || text.includes("量尺") || text.includes("测量") || lower.includes("measure")) {
    return [
      "📏 南加州免费上门量尺预约",
      "1. 打开官网首页：https://braun-blinds-portal.braunblinds.workers.dev/",
      "2. 点击「免费预约量尺 / Book Free Measure」，填写地址与窗户数量即可。",
      "3. 如已有账号，也可直接进入客户门户查看进度：https://braun-blinds-portal.braunblinds.workers.dev/customer-portal",
    ].join("\n");
  }

  return [
    "收到您的消息！您可以发送：",
    "• 订单号（如 SO-2026-0001）查询进度",
    "• 「报价 卷帘 48x72」快速估价",
    "• 「预约」了解上门量尺",
    "• 「/help」查看完整指令列表",
  ].join("\n");
}

export async function sendChannelMessage(
  channel: BotChannelRecord,
  text: string,
  overrideRecipient?: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (channel.channelType === "telegram") {
      const token = (channel.config.botToken || "").trim();
      const chatId = (overrideRecipient || channel.config.chatId || "").trim();
      if (!token || !chatId) return { ok: false, error: "Missing Telegram botToken or chatId" };
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      });
      if (!res.ok) {
        const err = await res.text().catch(() => String(res.status));
        return { ok: false, error: err.slice(0, 300) };
      }
      return { ok: true };
    }

    if (channel.channelType === "wecom") {
      const webhookUrl = (channel.config.webhookUrl || "").trim();
      if (!webhookUrl) return { ok: false, error: "Missing WeCom webhookUrl" };
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ msgtype: "text", text: { content: text } }),
      });
      if (!res.ok) {
        const err = await res.text().catch(() => String(res.status));
        return { ok: false, error: err.slice(0, 300) };
      }
      return { ok: true };
    }

    if (channel.channelType === "whatsapp") {
      const provider = channel.config.provider || "meta";
      const to = (overrideRecipient || channel.config.defaultRecipient || "").trim();
      if (!to) return { ok: false, error: "Missing recipient phone number" };
      if (provider === "twilio") {
        const sid = (channel.config.twilioAccountSid || "").trim();
        const auth = (channel.config.twilioAuthToken || "").trim();
        const from = (channel.config.twilioFromNumber || "").trim();
        if (!sid || !auth || !from) return { ok: false, error: "Missing Twilio credentials" };
        const form = new URLSearchParams({ To: to, From: from, Body: text });
        const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
          method: "POST",
          headers: {
            Authorization: `Basic ${btoa(`${sid}:${auth}`)}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form.toString(),
        });
        if (!res.ok) {
          const err = await res.text().catch(() => String(res.status));
          return { ok: false, error: err.slice(0, 300) };
        }
        return { ok: true };
      }

      const phoneNumberId = (channel.config.phoneNumberId || "").trim();
      const accessToken = (channel.config.accessToken || "").trim();
      if (!phoneNumberId || !accessToken) return { ok: false, error: "Missing Meta WhatsApp phoneNumberId or accessToken" };
      const res = await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: to.replace(/[^\d]/g, ""),
          type: "text",
          text: { body: text },
        }),
      });
      if (!res.ok) {
        const err = await res.text().catch(() => String(res.status));
        return { ok: false, error: err.slice(0, 300) };
      }
      return { ok: true };
    }

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Send failed" };
  }
}

export async function dispatchBotNotification(
  eventType: BotEventType,
  title: string,
  details: string[],
) {
  try {
    const channels = await listBotChannels();
    const message = [`🔔 ${title}`, ...details].join("\n");
    await Promise.all(
      channels
        .filter((ch) => ch.enabled && ch.channelType !== "web_chat" && ch.notifyEvents.includes(eventType))
        .map(async (ch) => {
          const result = await sendChannelMessage(ch, message);
          await logBotMessage({
            channelType: ch.channelType,
            direction: "outbound",
            recipientOrSender: ch.config.chatId || ch.config.defaultRecipient || "group-webhook",
            commandOrEvent: eventType,
            payloadPreview: message,
            status: result.ok ? "sent" : "failed",
            errorMessage: result.error,
          });
        }),
    );
  } catch {
    // Never fail primary business operation due to bot dispatch
  }
}
