-- Funnel events already exist as shipsite_events (id, name, path, props, occurred_at),
-- created with the site. This migration only records that the table is the one the
-- Worker writes page_view into. CREATE is a no-op when the table is already there.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shipsite_events_name_at ON shipsite_events (name, occurred_at);
