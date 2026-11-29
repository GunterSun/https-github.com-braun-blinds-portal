import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const botChannels = sqliteTable("bot_channels", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  channelType: text("channel_type").notNull().unique(),
  name: text("name").notNull(),
  enabled: integer("enabled").notNull().default(0),
  webhookSecret: text("webhook_secret").notNull().default(""),
  configJson: text("config_json").notNull().default("{}"),
  notifyEventsJson: text("notify_events_json")
    .notNull()
    .default('["order_created","signature_completed","payment_received","shipment_updated","installation_updated"]'),
  updatedAt: text("updated_at").notNull().default(""),
});

export const botMessageLogs = sqliteTable("bot_message_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  channelType: text("channel_type").notNull(),
  direction: text("direction").notNull(),
  recipientOrSender: text("recipient_or_sender").notNull().default(""),
  commandOrEvent: text("command_or_event").notNull().default(""),
  payloadPreview: text("payload_preview").notNull().default(""),
  status: text("status").notNull().default("sent"),
  errorMessage: text("error_message").notNull().default(""),
  createdAt: text("created_at").notNull().default(""),
});
