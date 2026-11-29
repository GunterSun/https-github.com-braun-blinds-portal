import { NextRequest, NextResponse } from "next/server";
import {
  handleBotQuery,
  listBotChannels,
  logBotMessage,
  sendChannelMessage,
} from "@/lib/bot-engine";

export async function POST(request: NextRequest) {
  const channels = await listBotChannels();
  const wecom = channels.find((c) => c.channelType === "wecom");
  if (!wecom || !wecom.enabled) {
    return NextResponse.json({ ok: true, skipped: "wecom_disabled" });
  }

  if (wecom.webhookSecret) {
    const token = request.nextUrl.searchParams.get("secret") || request.headers.get("x-wecom-secret") || "";
    if (token !== wecom.webhookSecret) {
      return NextResponse.json({ error: "Invalid secret" }, { status: 403 });
    }
  }

  let body: { text?: string; content?: string; sender?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const text = String(body.text || body.content || "").trim();
  const sender = String(body.sender || "wecom-user");
  if (!text) return NextResponse.json({ ok: true });

  await logBotMessage({
    channelType: "wecom",
    direction: "inbound",
    recipientOrSender: sender,
    commandOrEvent: text.split(/\s+/)[0] || "query",
    payloadPreview: text,
    status: "received",
  });

  const reply = await handleBotQuery(text, { mode: "staff", isAuthenticatedStaff: true });
  const sent = await sendChannelMessage(wecom, reply);
  await logBotMessage({
    channelType: "wecom",
    direction: "outbound",
    recipientOrSender: "group-webhook",
    commandOrEvent: "reply",
    payloadPreview: reply,
    status: sent.ok ? "sent" : "failed",
    errorMessage: sent.error,
  });

  return NextResponse.json({ ok: true, reply });
}
