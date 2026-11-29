"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type BotChannelType = "telegram" | "wecom" | "whatsapp" | "web_chat";
type BotEventType =
  | "order_created"
  | "signature_completed"
  | "payment_received"
  | "shipment_updated"
  | "installation_updated";

interface BotChannel {
  channelType: BotChannelType;
  name: string;
  enabled: boolean;
  webhookSecret: string;
  config: Record<string, string>;
  notifyEvents: BotEventType[];
  updatedAt?: string;
}

interface BotLog {
  id: number;
  channelType: string;
  direction: string;
  recipientOrSender: string;
  commandOrEvent: string;
  payloadPreview: string;
  status: string;
  errorMessage: string;
  createdAt: string;
}

const EVENT_LABELS: Array<{ key: BotEventType; label: string }> = [
  { key: "order_created", label: "新订单创建" },
  { key: "signature_completed", label: "客户完成签字" },
  { key: "payment_received", label: "收到客户付款" },
  { key: "shipment_updated", label: "物流/工厂更新" },
  { key: "installation_updated", label: "安装状态更新" },
];

export default function BotsHubPage() {
  const [channels, setChannels] = useState<BotChannel[]>([]);
  const [logs, setLogs] = useState<BotLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [savingType, setSavingType] = useState<string>("");
  const [testingType, setTestingType] = useState<string>("");
  const [origin, setOrigin] = useState("https://braun-blinds-portal.braunblinds.workers.dev");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v4/bots/config");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "加载失败");
      setChannels(data.channels || []);
      setLogs(data.logs || []);
      if (typeof window !== "undefined") {
        setOrigin(window.location.origin);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "加载失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/v4/bots/config")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "加载失败");
        if (!active) return;
        setChannels(data.channels || []);
        setLogs(data.logs || []);
        if (typeof window !== "undefined") {
          setOrigin(window.location.origin);
        }
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "加载失败");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4500);
  };

  const updateChannelField = (
    channelType: BotChannelType,
    patch: Partial<BotChannel>,
  ) => {
    setChannels((prev) =>
      prev.map((c) => (c.channelType === channelType ? { ...c, ...patch } : c)),
    );
  };

  const updateConfigField = (
    channelType: BotChannelType,
    key: string,
    value: string,
  ) => {
    setChannels((prev) =>
      prev.map((c) =>
        c.channelType === channelType
          ? { ...c, config: { ...c.config, [key]: value } }
          : c,
      ),
    );
  };

  const toggleEvent = (channelType: BotChannelType, ev: BotEventType) => {
    setChannels((prev) =>
      prev.map((c) => {
        if (c.channelType !== channelType) return c;
        const exists = c.notifyEvents.includes(ev);
        return {
          ...c,
          notifyEvents: exists
            ? c.notifyEvents.filter((x) => x !== ev)
            : [...c.notifyEvents, ev],
        };
      }),
    );
  };

  const saveChannel = async (ch: BotChannel) => {
    setSavingType(ch.channelType);
    try {
      const res = await fetch("/api/v4/bots/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存失败");
      setChannels(data.channels || []);
      showToast(`✅ 已保存「${ch.name}」配置`);
    } catch (e) {
      showToast(`❌ ${e instanceof Error ? e.message : "保存失败"}`);
    } finally {
      setSavingType("");
    }
  };

  const runAction = async (
    channelType: BotChannelType,
    action: "test" | "register_telegram_webhook",
  ) => {
    setTestingType(`${channelType}:${action}`);
    try {
      const res = await fetch("/api/v4/bots/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelType, action, origin }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "执行失败");
      if (action === "register_telegram_webhook") {
        showToast(`✅ Telegram Webhook 已绑定至 ${data.webhookUrl}`);
      } else {
        showToast("✅ 测试消息已发送，请查看对应终端与下方日志");
      }
      await loadData();
    } catch (e) {
      showToast(`❌ ${e instanceof Error ? e.message : "执行失败"}`);
    } finally {
      setTestingType("");
    }
  };

  return (
    <main className="min-h-screen bg-[#f6f8f7] px-4 py-8 text-[#143e34] md:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d9e2dd] bg-white p-6 shadow-sm">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#2c7a5b]">
              Braun Blinds Multi-Channel Bot Hub
            </div>
            <h1 className="mt-1 font-serif text-2xl font-bold text-[#143e34]">
              多渠道 Bot 部署与消息调度中心
            </h1>
            <p className="mt-1 text-sm text-[#5c6d66]">
              已直接运行在 Cloudflare Workers 边缘节点，支持 Telegram、企业微信、WhatsApp / Twilio 短信通知与官网 AI 客服。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/erp"
              className="rounded-xl border border-[#cfd9d4] bg-white px-4 py-2 text-xs font-semibold text-[#143e34] hover:bg-[#f2f6f4]"
            >
              返回 ERP 主台
            </Link>
            <button
              type="button"
              onClick={() => void loadData()}
              className="rounded-xl bg-[#143e34] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e5246]"
            >
              刷新状态与日志
            </button>
          </div>
        </div>

        {toast && (
          <div className="rounded-xl border border-[#b9d9c8] bg-[#eef8f2] px-4 py-3 text-sm font-medium text-[#143e34]">
            {toast}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[#e7c3ba] bg-[#fdf3f0] px-4 py-3 text-sm text-[#a13c24]">
            {error}（提示：仅老板账号可管理 Bot 配置，请先在{" "}
            <Link href="/login" className="underline">
              登录页
            </Link>{" "}
            使用老板账号登录）
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#d9e2dd] bg-white p-10 text-center text-sm text-[#64736c]">
            正在读取云端 Bot 渠道配置...
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {channels.map((ch) => {
              const webhookPath =
                ch.channelType === "telegram"
                  ? `${origin}/api/v4/bots/telegram/webhook`
                  : ch.channelType === "wecom"
                    ? `${origin}/api/v4/bots/wecom/webhook`
                    : ch.channelType === "whatsapp"
                      ? `${origin}/api/v4/bots/whatsapp/webhook`
                      : `${origin}/api/v4/bots/web-chat`;

              return (
                <section
                  key={ch.channelType}
                  className="flex flex-col justify-between rounded-2xl border border-[#d9e2dd] bg-white p-5 shadow-sm"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-block rounded-full bg-[#edf3f0] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2c7a5b]">
                          {ch.channelType}
                        </span>
                        <h2 className="mt-1 text-base font-bold text-[#143e34]">{ch.name}</h2>
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={ch.enabled}
                          onChange={(e) =>
                            updateChannelField(ch.channelType, { enabled: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#143e34]"
                        />
                        {ch.enabled ? "已启用" : "未启用"}
                      </label>
                    </div>

                    <div className="rounded-xl bg-[#f7faf8] px-3 py-2 text-[11px] text-[#566760]">
                      <div className="font-semibold text-[#143e34]">Webhook / 接口地址：</div>
                      <div className="mt-0.5 break-all font-mono">{webhookPath}</div>
                    </div>

                    {ch.channelType === "telegram" && (
                      <div className="space-y-2.5 text-xs">
                        <div>
                          <label className="mb-1 block font-semibold">Bot Token（来自 @BotFather）</label>
                          <input
                            type="password"
                            value={ch.config.botToken || ""}
                            onChange={(e) => updateConfigField("telegram", "botToken", e.target.value)}
                            placeholder="123456789:AAH..."
                            className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="mb-1 block font-semibold">默认推送 Chat ID</label>
                            <input
                              value={ch.config.chatId || ""}
                              onChange={(e) => updateConfigField("telegram", "chatId", e.target.value)}
                              placeholder="-100123456789"
                              className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block font-semibold">允许指令的 Chat IDs（逗号分隔）</label>
                            <input
                              value={ch.config.allowedChatIds || ""}
                              onChange={(e) => updateConfigField("telegram", "allowedChatIds", e.target.value)}
                              placeholder="留空则默认仅限默认 Chat ID"
                              className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold">Webhook Secret Token（可选）</label>
                          <input
                            value={ch.webhookSecret}
                            onChange={(e) => updateChannelField("telegram", { webhookSecret: e.target.value })}
                            placeholder="自定义随机密钥，防止外部伪造请求"
                            className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                          />
                        </div>
                      </div>
                    )}

                    {ch.channelType === "wecom" && (
                      <div className="space-y-2.5 text-xs">
                        <div>
                          <label className="mb-1 block font-semibold">企业微信群机器人 Webhook URL</label>
                          <input
                            value={ch.config.webhookUrl || ""}
                            onChange={(e) => updateConfigField("wecom", "webhookUrl", e.target.value)}
                            placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..."
                            className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold">入站回调密钥（可选）</label>
                          <input
                            value={ch.webhookSecret}
                            onChange={(e) => updateChannelField("wecom", { webhookSecret: e.target.value })}
                            placeholder="用于外部转发提问时校验 x-wecom-secret"
                            className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                          />
                        </div>
                      </div>
                    )}

                    {ch.channelType === "whatsapp" && (
                      <div className="space-y-2.5 text-xs">
                        <div>
                          <label className="mb-1 block font-semibold">通道提供商</label>
                          <select
                            value={ch.config.provider || "meta"}
                            onChange={(e) => updateConfigField("whatsapp", "provider", e.target.value)}
                            className="w-full rounded-lg border border-[#d2dcd7] bg-white px-3 py-2 text-xs"
                          >
                            <option value="meta">Meta WhatsApp Cloud API</option>
                            <option value="twilio">Twilio WhatsApp / SMS</option>
                          </select>
                        </div>
                        {(ch.config.provider || "meta") === "meta" ? (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="mb-1 block font-semibold">Phone Number ID</label>
                              <input
                                value={ch.config.phoneNumberId || ""}
                                onChange={(e) => updateConfigField("whatsapp", "phoneNumberId", e.target.value)}
                                className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block font-semibold">Verify Token</label>
                              <input
                                value={ch.config.verifyToken || ""}
                                onChange={(e) => updateConfigField("whatsapp", "verifyToken", e.target.value)}
                                className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                              />
                            </div>
                            <div className="col-span-2">
                              <label className="mb-1 block font-semibold">Meta Access Token</label>
                              <input
                                type="password"
                                value={ch.config.accessToken || ""}
                                onChange={(e) => updateConfigField("whatsapp", "accessToken", e.target.value)}
                                className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="mb-1 block font-semibold">Twilio Account SID</label>
                              <input
                                value={ch.config.twilioAccountSid || ""}
                                onChange={(e) => updateConfigField("whatsapp", "twilioAccountSid", e.target.value)}
                                className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block font-semibold">Twilio From Number</label>
                              <input
                                value={ch.config.twilioFromNumber || ""}
                                onChange={(e) => updateConfigField("whatsapp", "twilioFromNumber", e.target.value)}
                                placeholder="+1626... 或 whatsapp:+1415..."
                                className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                              />
                            </div>
                            <div className="col-span-2">
                              <label className="mb-1 block font-semibold">Twilio Auth Token</label>
                              <input
                                type="password"
                                value={ch.config.twilioAuthToken || ""}
                                onChange={(e) => updateConfigField("whatsapp", "twilioAuthToken", e.target.value)}
                                className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                              />
                            </div>
                          </div>
                        )}
                        <div>
                          <label className="mb-1 block font-semibold">默认接收号码（国际区号，如 +16265550100）</label>
                          <input
                            value={ch.config.defaultRecipient || ""}
                            onChange={(e) => updateConfigField("whatsapp", "defaultRecipient", e.target.value)}
                            className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 font-mono text-xs"
                          />
                        </div>
                      </div>
                    )}

                    {ch.channelType === "web_chat" && (
                      <div className="space-y-2.5 text-xs">
                        <div>
                          <label className="mb-1 block font-semibold">中文欢迎语</label>
                          <textarea
                            rows={2}
                            value={ch.config.welcomeZh || ""}
                            onChange={(e) => updateConfigField("web_chat", "welcomeZh", e.target.value)}
                            className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-semibold">英文欢迎语</label>
                          <textarea
                            rows={2}
                            value={ch.config.welcomeEn || ""}
                            onChange={(e) => updateConfigField("web_chat", "welcomeEn", e.target.value)}
                            className="w-full rounded-lg border border-[#d2dcd7] px-3 py-2 text-xs"
                          />
                        </div>
                      </div>
                    )}

                    {ch.channelType !== "web_chat" && (
                      <div>
                        <div className="mb-1.5 text-xs font-semibold">订阅推送事件</div>
                        <div className="flex flex-wrap gap-2">
                          {EVENT_LABELS.map((ev) => {
                            const active = ch.notifyEvents.includes(ev.key);
                            return (
                              <button
                                key={ev.key}
                                type="button"
                                onClick={() => toggleEvent(ch.channelType, ev.key)}
                                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                                  active
                                    ? "border-[#143e34] bg-[#143e34] text-white"
                                    : "border-[#d2dcd7] bg-white text-[#5c6d66]"
                                }`}
                              >
                                {ev.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#edf2ef] pt-3">
                    <button
                      type="button"
                      disabled={savingType === ch.channelType}
                      onClick={() => void saveChannel(ch)}
                      className="rounded-xl bg-[#143e34] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e5246] disabled:opacity-50"
                    >
                      {savingType === ch.channelType ? "保存中..." : "保存配置"}
                    </button>
                    {ch.channelType !== "web_chat" && (
                      <button
                        type="button"
                        disabled={testingType === `${ch.channelType}:test`}
                        onClick={() => void runAction(ch.channelType, "test")}
                        className="rounded-xl border border-[#2c7a5b] px-3 py-2 text-xs font-semibold text-[#2c7a5b] hover:bg-[#eef7f3] disabled:opacity-50"
                      >
                        {testingType === `${ch.channelType}:test` ? "发送中..." : "发送测试通知"}
                      </button>
                    )}
                    {ch.channelType === "telegram" && (
                      <button
                        type="button"
                        disabled={testingType === "telegram:register_telegram_webhook"}
                        onClick={() => void runAction("telegram", "register_telegram_webhook")}
                        className="rounded-xl border border-[#143e34] px-3 py-2 text-xs font-semibold text-[#143e34] hover:bg-[#f0f4f2] disabled:opacity-50"
                      >
                        {testingType === "telegram:register_telegram_webhook"
                          ? "绑定中..."
                          : "一键注册 Telegram Webhook"}
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        <section className="rounded-2xl border border-[#d9e2dd] bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-[#143e34]">Bot 收发与推送日志（最近 40 条）</h2>
          {logs.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#7c8a84]">暂无消息记录。</div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#e5ece8] text-[11px] text-[#64736c]">
                  <tr>
                    <th className="py-2 pr-3">时间</th>
                    <th className="py-2 pr-3">渠道</th>
                    <th className="py-2 pr-3">方向 / 事件</th>
                    <th className="py-2 pr-3">对象</th>
                    <th className="py-2 pr-3">状态</th>
                    <th className="py-2">内容摘要</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f4f2]">
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap py-2 pr-3 font-mono text-[11px] text-[#64736c]">
                        {(log.createdAt || "").slice(0, 19).replace("T", " ")}
                      </td>
                      <td className="py-2 pr-3 font-semibold uppercase">{log.channelType}</td>
                      <td className="py-2 pr-3">
                        {log.direction} · {log.commandOrEvent}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px]">{log.recipientOrSender}</td>
                      <td className="py-2 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            log.status === "failed"
                              ? "bg-[#fdecea] text-[#a93b2a]"
                              : "bg-[#eaf6ef] text-[#1e6a4a]"
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="max-w-md truncate py-2 text-[#45564f]">
                        {log.errorMessage ? `${log.errorMessage} | ` : ""}
                        {log.payloadPreview}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
