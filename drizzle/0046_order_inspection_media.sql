CREATE TABLE IF NOT EXISTS order_inspection_media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  order_number TEXT NOT NULL,
  dispatch_id INTEGER,
  factory_name TEXT NOT NULL DEFAULT '',
  media_type TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  content_type TEXT NOT NULL DEFAULT '',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  external_url TEXT NOT NULL DEFAULT '',
  created_by INTEGER,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS order_inspection_media_order_idx
  ON order_inspection_media (order_id, created_at);

CREATE INDEX IF NOT EXISTS order_inspection_media_dispatch_idx
  ON order_inspection_media (dispatch_id);

CREATE TABLE IF NOT EXISTS order_inspection_media_chunks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  media_id INTEGER NOT NULL,
  chunk_index INTEGER NOT NULL,
  data_base64 TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS order_inspection_media_chunks_idx
  ON order_inspection_media_chunks (media_id, chunk_index);
