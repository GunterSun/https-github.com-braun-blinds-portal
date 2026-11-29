import { NextRequest, NextResponse } from "next/server";
import { dispatchBotNotification, logBotMessage } from "@/lib/bot-engine";

const clean = (v: unknown, max = 300) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const type = clean(body.type, 30);
  const name = clean(body.name, 120);
  const email = clean(body.email, 160);
  const phone = clean(body.phone, 50);
  const address = clean(body.address, 300);
  const details = clean(body.details, 1000);

  if (!name || (!email && !phone)) {
    return NextResponse.json({ error: "Name and contact info required" }, { status: 400 });
  }

  const label =
    type === "swatch"
      ? "官网免费色卡申领"
      : type === "measure"
        ? "官网免费上门量尺预约"
        : "官网报价单提交";

  await logBotMessage({
    channelType: "web_chat",
    direction: "inbound",
    recipientOrSender: `${name} (${email || phone})`,
    commandOrEvent: `storefront_${type || "inquiry"}`,
    payloadPreview: `${address} | ${details}`,
    status: "received",
  });

  await dispatchBotNotification("order_created", label, [
    `客户: ${name} | 电话: ${phone || "—"} | 邮箱: ${email || "—"}`,
    `地址: ${address || "—"}`,
    `明细: ${details || "—"}`,
  ]);

  return NextResponse.json({ ok: true });
}
