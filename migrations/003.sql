-- The measurement contract stores each event with an ISO-8601 ts and a 7-day index
-- on (name, ts). The table already has id, name, path, props, occurred_at (unix ms).
-- Adding ts keeps both; the Worker writes the same instant into each.
ALTER TABLE shipsite_events ADD COLUMN ts TEXT;
CREATE INDEX IF NOT EXISTS shipsite_events_name_ts ON shipsite_events (name, ts);
