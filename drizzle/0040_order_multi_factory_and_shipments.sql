CREATE TABLE IF NOT EXISTS order_factory_dispatches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  order_number TEXT NOT NULL,
  factory_name TEXT NOT NULL,
  factory_code TEXT NOT NULL DEFAULT '',
  factory_order_number TEXT NOT NULL DEFAULT '',
  product_scope TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'queued',
  lead_time TEXT NOT NULL DEFAULT '',
  expected_completion_at TEXT,
  factory_cost_amount REAL NOT NULL DEFAULT 0,
  factory_cost_currency TEXT NOT NULL DEFAULT 'USD',
  notes TEXT NOT NULL DEFAULT '',
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS order_factory_dispatches_order_idx
  ON order_factory_dispatches (order_id, created_at);

CREATE INDEX IF NOT EXISTS order_factory_dispatches_order_num_idx
  ON order_factory_dispatches (order_number);

CREATE TABLE IF NOT EXISTS order_shipments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  order_number TEXT NOT NULL,
  dispatch_id INTEGER,
  factory_name TEXT NOT NULL DEFAULT '',
  carrier TEXT NOT NULL DEFAULT 'DHL Express',
  tracking_number TEXT NOT NULL DEFAULT '',
  shipping_mode TEXT NOT NULL DEFAULT 'air',
  box_count INTEGER NOT NULL DEFAULT 1,
  package_contents TEXT NOT NULL DEFAULT '',
  freight_cost REAL NOT NULL DEFAULT 0,
  duty_cost REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'planned',
  shipped_at TEXT,
  eta TEXT,
  received_at TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS order_shipments_order_idx
  ON order_shipments (order_id, created_at);

CREATE INDEX IF NOT EXISTS order_shipments_dispatch_idx
  ON order_shipments (dispatch_id);

CREATE INDEX IF NOT EXISTS order_shipments_tracking_idx
  ON order_shipments (tracking_number);
