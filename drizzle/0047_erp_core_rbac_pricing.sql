CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'staff', 'customer', 'factory', 'logistics')),
  company_name TEXT NOT NULL DEFAULT '',
  linked_entity_id INTEGER,
  discount_rate REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS users_role_entity_idx
  ON users (role, linked_entity_id);

CREATE TABLE IF NOT EXISTS pricing_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL CHECK (category IN ('Roller', 'Zebra', 'Roman', 'Drapery', 'Track')),
  fabric_code TEXT NOT NULL,
  unit_price_usd REAL NOT NULL,
  cost_price_rmb REAL NOT NULL,
  min_sqft REAL NOT NULL DEFAULT 10
);

CREATE UNIQUE INDEX IF NOT EXISTS pricing_rules_category_fabric_unique
  ON pricing_rules (category, fabric_code);

CREATE INDEX IF NOT EXISTS pricing_rules_fabric_idx
  ON pricing_rules (fabric_code);

CREATE TABLE IF NOT EXISTS erp_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL,
  discount_rate REAL NOT NULL DEFAULT 0,
  subtotal_usd REAL NOT NULL DEFAULT 0,
  tax_usd REAL NOT NULL DEFAULT 0,
  shipping_usd REAL NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'zelle' CHECK (payment_method IN ('zelle', 'check', 'wire', 'rmb', 'credit_card')),
  cc_surcharge_rate REAL NOT NULL DEFAULT 0.035,
  cc_surcharge_amount REAL NOT NULL DEFAULT 0,
  grand_total_usd REAL NOT NULL DEFAULT 0,
  overall_status TEXT NOT NULL DEFAULT 'draft',
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS erp_orders_customer_idx
  ON erp_orders (customer_id, created_at);

CREATE INDEX IF NOT EXISTS erp_orders_status_idx
  ON erp_orders (overall_status);

CREATE TABLE IF NOT EXISTS erp_order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  room_label TEXT NOT NULL DEFAULT '',
  fabric_code TEXT NOT NULL,
  width_in REAL NOT NULL,
  height_in REAL NOT NULL,
  control_type TEXT NOT NULL DEFAULT 'manual',
  assigned_factory_id INTEGER,
  item_price_usd REAL NOT NULL,
  item_cost_rmb REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS erp_order_items_order_idx
  ON erp_order_items (order_id);

CREATE INDEX IF NOT EXISTS erp_order_items_factory_idx
  ON erp_order_items (assigned_factory_id);

CREATE TABLE IF NOT EXISTS factory_pos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  po_no TEXT NOT NULL UNIQUE,
  order_id INTEGER NOT NULL,
  factory_id INTEGER NOT NULL,
  factory_payable_rmb REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Accepted' CHECK (status IN ('Accepted', 'Cutting', 'Assembling', 'QC_Passed', 'Shipped_To_Forwarder')),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS factory_pos_order_idx
  ON factory_pos (order_id);

CREATE INDEX IF NOT EXISTS factory_pos_factory_idx
  ON factory_pos (factory_id, status);

CREATE TABLE IF NOT EXISTS logistics_shipments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tracking_no TEXT NOT NULL DEFAULT '',
  order_id INTEGER NOT NULL,
  po_id INTEGER,
  logistics_id INTEGER NOT NULL,
  shipping_fee REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Picked_Up' CHECK (status IN ('Picked_Up', 'In_Transit', 'Customs', 'Delivered_To_Warehouse')),
  eta_date TEXT
);

CREATE INDEX IF NOT EXISTS logistics_shipments_order_idx
  ON logistics_shipments (order_id);

CREATE INDEX IF NOT EXISTS logistics_shipments_logistics_idx
  ON logistics_shipments (logistics_id, status);

CREATE INDEX IF NOT EXISTS logistics_shipments_tracking_idx
  ON logistics_shipments (tracking_no);

CREATE TABLE IF NOT EXISTS fulfillment_docs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  doc_type TEXT NOT NULL CHECK (doc_type IN ('qc', 'pickup', 'install')),
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT NOT NULL DEFAULT '',
  signature_data TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS fulfillment_docs_order_type_idx
  ON fulfillment_docs (order_id, doc_type);

CREATE TABLE IF NOT EXISTS payment_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  direction TEXT NOT NULL CHECK (direction IN ('in_customer', 'out_factory', 'out_logistics')),
  related_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  method TEXT NOT NULL DEFAULT 'zelle',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS payment_records_direction_related_idx
  ON payment_records (direction, related_id);
