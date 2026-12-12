-- QA and the owner's inbox read shipsite_contact_messages as id, path, payload, created_at.
-- Older installs created name, email, message, ip_hash. Recreate so an insert of the contract row lands.
DROP TABLE IF EXISTS shipsite_contact_messages;
CREATE TABLE shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS shipsite_contact_messages_created ON shipsite_contact_messages (created_at);
