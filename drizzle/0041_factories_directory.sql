CREATE TABLE IF NOT EXISTS factories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  factory_code TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  english_name TEXT NOT NULL DEFAULT '',
  specialties TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  wechat TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  default_lead_time TEXT NOT NULL DEFAULT '',
  default_currency TEXT NOT NULL DEFAULT 'CNY',
  default_carrier TEXT NOT NULL DEFAULT 'DHL Express',
  bank_info TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS factories_status_idx ON factories (status, name);
