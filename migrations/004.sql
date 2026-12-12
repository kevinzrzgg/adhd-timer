-- Measurement contract (owner-accounts.md, Analytics): each event has a session id.
-- The table already has id, name, path, props, occurred_at and ts. sid is the visit
-- id the beacon sends; aggregate mode sends an empty string.
ALTER TABLE shipsite_events ADD COLUMN sid TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS shipsite_events_sid ON shipsite_events (sid);
