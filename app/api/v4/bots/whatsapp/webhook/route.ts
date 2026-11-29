import { NextRequest, NextResponse } from "next/server";
import {
  handleBotQuery,
  listBotChannels,
  logBotMessage,
  sendChannelMessage,
} from "@/lib/bot-engine";

export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("hub.mode");
  const token = request.nextUrl.searchParams.get("hub.verify_token");
  const challenge = request.nextUrl.searchParams.get("hub.challenge") || "";
  const channels = await listBotChannels();
  const wa = channels.find((c) => c.channelType === "whatsapp");
  const expected = wa?.config.verifyToken || "braun-blinds-whatsapp-verify";
  if (mode === "subscribe" && token === expected) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

export async function POST(request: NextRequest) {
  const channels = await listBotChannels();
  const wa = channels.find((c) => c.channelType === "whatsapp");
  if (!wa || !wa.enabled) {
    return NextResponse.json({ ok: true, skipped: "whatsapp_disabled" });
  }

  let from = "";
  let text = "";
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/x-www-form-urlencoded")) {
    const form = await request.formData();
    from = String(form.get("From") || "");
    text = String(form.get("Body") || "").trim();
  } else {
    const body = (await request.json().catch(() => ({}))) as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            messages?: Array<{ from?: string; text?: { body?: string } }>;
          };
        }>;
      }>;
    };
    const msg = body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    from = msg?.from || "";
    text = (msg?.text?.body || "").trim();
  }

  if (!from || !text) {
    return NextResponse.json({ ok: true });
  }

  await logBotMessage({
    channelType: "whatsapp",
    direction: "inbound",
    recipientOrSender: from,
    commandOrEvent: "whatsapp_message",
    payloadPreview: text,
    status: "received",
  });

  const phoneLast4 = from.replace(/\D/g, "").slice(-4);
  const reply = await handleBotQuery(text, {
    mode: "customer",
    customerVerifyPhoneLast4: phoneLast4,
    isAuthenticatedStaff: false,
  });
  const sent = await sendChannelMessage(wa, reply, from);
  await logBotMessage({
    channelType: "whatsapp",
    direction: "outbound",
    recipientOrSender: from,
    commandOrEvent: "reply",
    payloadPreview: reply,
    status: sent.ok ? "sent" : "failed",
    errorMessage: sent.error,
  });

  return NextResponse.json({ ok: true });
}
