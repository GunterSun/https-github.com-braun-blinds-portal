import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { botChannels, botMessageLogs } from "@/db/bot-schema";
import {
  listBotChannels,
  logBotMessage,
  sendChannelMessage,
  type BotChannelType,
  type BotEventType,
} from "@/lib/bot-engine";
import { getCurrentAppUser, writeAuditLog } from "@/lib/v4-auth";

const VALID_CHANNELS = new Set<BotChannelType>(["telegram", "wecom", "whatsapp", "web_chat"]);

export async function GET() {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "仅老板账号可管理 Bot 部署配置" }, { status: 403 });
  }
  const db = await getDb();
  const [channels, logs] = await Promise.all([
    listBotChannels(),
    db.select().from(botMessageLogs).orderBy(desc(botMessageLogs.id)).limit(40),
  ]);
  return NextResponse.json({ channels, logs });
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "仅老板账号可修改 Bot 配置" }, { status: 403 });
  }
  let body: {
    channelType?: BotChannelType;
    name?: string;
    enabled?: boolean;
    webhookSecret?: string;
    config?: Record<string, string>;
    notifyEvents?: BotEventType[];
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
  }
  const channelType = body.channelType;
  if (!channelType || !VALID_CHANNELS.has(channelType)) {
    return NextResponse.json({ error: "不支持的 Bot 渠道类型" }, { status: 400 });
  }

  const db = await getDb();
  const now = new Date().toISOString();
  const existing = await db
    .select()
    .from(botChannels)
    .where(eq(botChannels.channelType, channelType))
    .limit(1);

  const values = {
    channelType,
    name: String(body.name || channelType).trim().slice(0, 100),
    enabled: body.enabled ? 1 : 0,
    webhookSecret: String(body.webhookSecret || "").trim().slice(0, 200),
    configJson: JSON.stringify(body.config || {}),
    notifyEventsJson: JSON.stringify(Array.isArray(body.notifyEvents) ? body.notifyEvents : []),
    updatedAt: now,
  };

  if (existing[0]) {
    await db.update(botChannels).set(values).where(eq(botChannels.id, existing[0].id));
  } else {
    await db.insert(botChannels).values(values);
  }

  await writeAuditLog({
    userId: user.id,
    action: "bot_channel_updated",
    entityType: "bot_channel",
    entityId: channelType,
    details: { enabled: Boolean(values.enabled), events: body.notifyEvents || [] },
  });

  const channels = await listBotChannels();
  return NextResponse.json({ ok: true, channels });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  if (user.role !== "owner") {
    return NextResponse.json({ error: "仅老板账号可测试或绑定 Webhook" }, { status: 403 });
  }

  let body: { action?: "test" | "register_telegram_webhook"; channelType?: BotChannelType; origin?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
  }

  const channels = await listBotChannels();
  const target = channels.find((c) => c.channelType === body.channelType);
  if (!target) {
    return NextResponse.json({ error: "未找到渠道配置" }, { status: 404 });
  }

  if (body.action === "register_telegram_webhook") {
    if (target.channelType !== "telegram" || !target.config.botToken) {
      return NextResponse.json({ error: "请先填写 Telegram Bot Token 并保存" }, { status: 400 });
    }
    const baseUrl = (body.origin || request.nextUrl.origin).replace(/\/+$/, "");
    const webhookUrl = `${baseUrl}/api/v4/bots/telegram/webhook`;
    const payload: Record<string, string> = { url: webhookUrl };
    if (target.webhookSecret) payload.secret_token = target.webhookSecret;
    const res = await fetch(`https://api.telegram.org/bot${target.config.botToken}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({ ok: false, description: "Invalid Telegram response" }));
    if (!res.ok || !data.ok) {
      return NextResponse.json({ error: data.description || "Telegram Webhook 绑定失败" }, { status: 502 });
    }
    return NextResponse.json({ ok: true, webhookUrl, telegram: data });
  }

  const testMsg = `✅ Braun Blinds Bot 连通测试成功！\n渠道: ${target.name}\n时间: ${new Date().toISOString()}`;
  const result = await sendChannelMessage(target, testMsg);
  await logBotMessage({
    channelType: target.channelType,
    direction: "outbound",
    recipientOrSender: target.config.chatId || target.config.defaultRecipient || "webhook",
    commandOrEvent: "manual_test",
    payloadPreview: testMsg,
    status: result.ok ? "sent" : "failed",
    errorMessage: result.error,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error || "发送失败" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
