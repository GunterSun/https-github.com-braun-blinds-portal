import { NextRequest, NextResponse } from "next/server";
import { handleBotQuery, listBotChannels, logBotMessage } from "@/lib/bot-engine";
import { getCurrentAppUser } from "@/lib/v4-auth";

export async function POST(request: NextRequest) {
  const channels = await listBotChannels();
  const webChat = channels.find((c) => c.channelType === "web_chat");
  if (webChat && !webChat.enabled) {
    return NextResponse.json({ error: "在线助手当前已关闭" }, { status: 503 });
  }

  let body: { message?: string; phoneLast4?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
  }

  const message = String(body.message || "").trim();
  if (!message) {
    return NextResponse.json({
      reply:
        webChat?.config.welcomeZh ||
        "您好！我是 Braun Blinds 智能助手，可帮您查单、快速估价或预约上门量尺。",
    });
  }

  const user = await getCurrentAppUser().catch(() => null);
  const isStaff = Boolean(user && user.role !== "customer");

  const reply = await handleBotQuery(message, {
    mode: isStaff ? "staff" : "customer",
    customerVerifyPhoneLast4: body.phoneLast4,
    isAuthenticatedStaff: isStaff,
  });

  await logBotMessage({
    channelType: "web_chat",
    direction: "inbound",
    recipientOrSender: user?.email || "guest",
    commandOrEvent: message.slice(0, 40),
    payloadPreview: message,
    status: "received",
  });

  return NextResponse.json({ reply, isStaff });
}
