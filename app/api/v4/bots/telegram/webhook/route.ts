import { NextRequest, NextResponse } from "next/server";
import {
  handleBotQuery,
  listBotChannels,
  logBotMessage,
  sendChannelMessage,
} from "@/lib/bot-engine";

export async function POST(request: NextRequest) {
  const channels = await listBotChannels();
  const tg = channels.find((c) => c.channelType === "telegram");
  if (!tg || !tg.enabled) {
    return NextResponse.json({ ok: true, skipped: "telegram_disabled" });
  }

  if (tg.webhookSecret) {
    const headerSecret = request.headers.get("x-telegram-bot-api-secret-token") || "";
    if (headerSecret !== tg.webhookSecret) {
      return NextResponse.json({ error: "Invalid secret token" }, { status: 403 });
    }
  }

  let update: {
    message?: {
      chat?: { id?: number | string };
      from?: { username?: string; first_name?: string };
      text?: string;
    };
  };
  try {
    update = await request.json();
  } catch {
    return NextResponse.json({ ok: true });
  }

  const chatId = update.message?.chat?.id ? String(update.message.chat.id) : "";
  const text = (update.message?.text || "").trim();
  const sender = update.message?.from?.username || update.message?.from?.first_name || chatId;

  if (!chatId || !text) {
    return NextResponse.json({ ok: true });
  }

  const allowed = (tg.config.allowedChatIds || tg.config.chatId || "")
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowed.length > 0 && !allowed.includes(chatId)) {
    await logBotMessage({
      channelType: "telegram",
      direction: "inbound",
      recipientOrSender: `${sender} (${chatId})`,
      commandOrEvent: "unauthorized_chat",
      payloadPreview: text,
      status: "skipped",
      errorMessage: "Chat ID not in allowlist",
    });
    return NextResponse.json({ ok: true });
  }

  await logBotMessage({
    channelType: "telegram",
    direction: "inbound",
    recipientOrSender: `${sender} (${chatId})`,
    commandOrEvent: text.split(/\s+/)[0] || "query",
    payloadPreview: text,
    status: "received",
  });

  const reply = await handleBotQuery(text, { mode: "staff", isAuthenticatedStaff: true });
  const sent = await sendChannelMessage(tg, reply, chatId);
  await logBotMessage({
    channelType: "telegram",
    direction: "outbound",
    recipientOrSender: chatId,
    commandOrEvent: "reply",
    payloadPreview: reply,
    status: sent.ok ? "sent" : "failed",
    errorMessage: sent.error,
  });

  return NextResponse.json({ ok: true });
}
