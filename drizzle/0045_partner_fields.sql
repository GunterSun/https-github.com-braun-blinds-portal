ALTER TABLE order_factory_dispatches ADD COLUMN factory_sku TEXT NOT NULL DEFAULT '';
ALTER TABLE order_factory_dispatches ADD COLUMN shipping_method TEXT NOT NULL DEFAULT '';
ALTER TABLE order_factory_dispatches ADD COLUMN shipping_amount REAL NOT NULL DEFAULT 0;
