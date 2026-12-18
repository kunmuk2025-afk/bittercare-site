CREATE TABLE IF NOT EXISTS shop_orders (
id TEXT PRIMARY KEY, sku TEXT NOT NULL CHECK(sku IN ('5','10')), qty INTEGER NOT NULL CHECK(qty BETWEEN 1 AND 5),
unit_price INTEGER NOT NULL, shipping INTEGER NOT NULL, amount INTEGER NOT NULL,
name TEXT NOT NULL, tel TEXT NOT NULL, zip TEXT NOT NULL, address TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
status TEXT NOT NULL CHECK(status IN ('pending','approving','paid','review','cancelled','failed','preparing','shipped')),
tid TEXT UNIQUE, tracking TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, paid_at INTEGER, policy_revision TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS shop_orders_status_date ON shop_orders(status,created_at DESC);

-- Durable fulfillment outbox; no external request or duplicate recipient data.
CREATE TABLE IF NOT EXISTS shop_fulfillment (
 order_id TEXT PRIMARY KEY REFERENCES shop_orders(id),
 provider TEXT NOT NULL CHECK(provider='balgs'),
 provider_sku TEXT NOT NULL CHECK(provider_sku IN ('BC5M01','BC10M01')),
 state TEXT NOT NULL CHECK(state IN ('queued','manual_confirmed')),
 queued_at INTEGER NOT NULL,
 confirmed_at INTEGER,
 external_ref TEXT
);
CREATE INDEX IF NOT EXISTS shop_fulfillment_state_date ON shop_fulfillment(state,queued_at);
