CREATE TABLE IF NOT EXISTS logistics_companies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_code TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  english_name TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT 'china',
  service_modes TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  wechat TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  account_number TEXT NOT NULL DEFAULT '',
  tracking_url_template TEXT NOT NULL DEFAULT '',
  default_currency TEXT NOT NULL DEFAULT 'USD',
  default_transit_days TEXT NOT NULL DEFAULT '',
  warehouse_address TEXT NOT NULL DEFAULT '',
  billing_info TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS logistics_companies_region_idx
  ON logistics_companies (region, status, name);
