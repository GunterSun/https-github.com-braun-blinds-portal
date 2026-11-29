CREATE TABLE IF NOT EXISTS bot_channels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_type TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0,
  webhook_secret TEXT NOT NULL DEFAULT '',
  config_json TEXT NOT NULL DEFAULT '{}',
  notify_events_json TEXT NOT NULL DEFAULT '["order_created","signature_completed","payment_received","shipment_updated","installation_updated"]',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bot_message_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_type TEXT NOT NULL,
  direction TEXT NOT NULL,
  recipient_or_sender TEXT NOT NULL DEFAULT '',
  command_or_event TEXT NOT NULL DEFAULT '',
  payload_preview TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'sent',
  error_message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS bot_message_logs_created_idx
  ON bot_message_logs (created_at DESC);
