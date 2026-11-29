"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";

interface ChatMessage {
  role: "bot" | "user";
  text: string;
}

const HIDDEN_PREFIXES = ["/sign-invoice", "/pay", "/payment", "/accept-customer-invite", "/login", "/setup-owner"];

export function WebChatWidget() {
  const pathname = usePathname() || "";
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [phoneLast4, setPhoneLast4] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "bot",
      text: "您好！我是 Braun Blinds 智能助手。\n发送订单号可查单，发送「报价 卷帘 48x72」可快速估价，或点击下方快捷提问。",
    },
  ]);

  if (HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) {
    return null;
  }

  const sendMessage = async (textToSend?: string) => {
    const msg = (textToSend ?? input).trim();
    if (!msg || sending) return;
    if (!textToSend) setInput("");
    setMessages((prev) => [...prev, { role: "user", text: msg }]);
    setSending(true);
    try {
      const res = await fetch("/api/v4/bots/web-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, phoneLast4: phoneLast4.trim() }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "bot", text: data.reply || data.error || "暂时无法响应，请稍后再试。" },
      ]);
    } catch {
      setMessages((prev) => [...prev, { role: "bot", text: "网络异常，请稍后重试。" }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-[#1c1917] px-4 py-2.5 text-xs font-medium tracking-wide text-white shadow-lg transition hover:bg-[#292524]"
        >
          <span>💬</span>
          <span>{pathname === "/" ? "Ask Braun · 咨询查单" : "Braun AI 助手"}</span>
        </button>
      ) : (
        <div className="flex h-[460px] w-[340px] flex-col overflow-hidden rounded-2xl border border-[#d6d3d1] bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-[#1c1917] px-4 py-3 text-white">
            <div>
              <div className="text-xs font-bold">Braun Blinds 智能助手</div>
              <div className="text-[10px] text-[#b9d9c8]">24/7 查单 · 估价 · 预约量尺</div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg px-2 py-1 text-xs hover:bg-white/10"
            >
              ✕
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 border-b border-[#edf2ef] bg-[#f7faf8] px-3 py-2">
            {["报价 卷帘 48x72", "报价 窗帘盒 72x18", "预约量尺", "/help"].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void sendMessage(q)}
                className="rounded-full border border-[#d2dcd7] bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#143e34] hover:bg-[#eef5f1]"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`whitespace-pre-wrap rounded-xl px-3 py-2 leading-relaxed ${
                  m.role === "user"
                    ? "ml-8 bg-[#143e34] text-white"
                    : "mr-6 border border-[#e3ebe7] bg-[#f7faf8] text-[#143e34]"
                }`}
              >
                {m.text}
              </div>
            ))}
          </div>

          <div className="border-t border-[#e5ece8] bg-white p-2.5">
            <div className="mb-1.5 flex items-center gap-1.5">
              <input
                value={phoneLast4}
                onChange={(e) => setPhoneLast4(e.target.value)}
                maxLength={4}
                placeholder="客户查单可选填手机后4位"
                className="w-full rounded-lg border border-[#d9e2dd] px-2.5 py-1 text-[11px]"
              />
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="flex gap-1.5"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="输入单号、尺寸或问题..."
                className="min-w-0 flex-1 rounded-xl border border-[#cfd9d4] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={sending}
                className="rounded-xl bg-[#143e34] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e5246] disabled:opacity-50"
              >
                发送
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
