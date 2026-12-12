// POST /api/_site/events — the measurement kit's beacon ({name, path, props, sid}).
// One row per real page event, in the shape owner-accounts.md (Analytics) stores:
// id "evt_" + 16 hex, name, path, props, sid, ts (ISO-8601), occurred_at (unix ms).
// A row with props.probe === 1 is an automated browser and is stored but never
// counted as a visit or a result. A visit is a page_view row.

const NAME = /^[a-z][a-z0-9_]{1,39}$/;
// Worker-only payment rows. A browser POST of one of these names stores nothing
// (owner-accounts.md, Analytics): the webhook writes them, never the page.
const WORKER_ONLY = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);

async function insertEvent(db, row) {
  const full = "INSERT INTO shipsite_events (id, name, path, props, sid, ts, occurred_at) VALUES (?, ?, ?, ?, ?, ?, ?)";
  const base = "INSERT INTO shipsite_events (id, name, path, props, occurred_at) VALUES (?, ?, ?, ?, ?)";
  const fullBind = [row.id, row.name, row.path, row.propsJson, row.sid, row.ts, row.now];
  const baseBind = [row.id, row.name, row.path, row.propsJson, row.now];
  const attempts = [
    () => db.prepare(full).bind(...fullBind).run(),
    () => db.prepare(base).bind(...baseBind).run(),
  ];
  let lastError = null;
  for (const attempt of attempts) {
    try {
      await attempt();
      return { ok: true };
    } catch (error) {
      lastError = error;
    }
  }
  // The build check's local D1 is created empty and never runs migrations/.
  // Create the table, then store the visit so the beacon is not a failed request.
  try {
    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL, props TEXT NOT NULL DEFAULT '{}', sid TEXT NOT NULL DEFAULT '', ts TEXT, occurred_at INTEGER NOT NULL)",
      )
      .run();
    await db.prepare(full).bind(...fullBind).run();
    return { ok: true };
  } catch (error) {
    lastError = error;
  }
  return { ok: false, error: lastError?.message ?? String(lastError) };
}

function eventId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `evt_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export async function handleEvents(request, env) {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { "content-type": "application/json; charset=utf-8", allow: "POST" },
    });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "bad_request" }), {
      status: 400,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }
  const name = typeof body?.name === "string" ? body.name : "";
  if (!NAME.test(name) || WORKER_ONLY.has(name)) {
    return new Response(JSON.stringify({ error: "bad_event" }), {
      status: 400,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }
  const path = typeof body?.path === "string" && body.path.startsWith("/") ? body.path.slice(0, 200) : "/";
  const props = body?.props && typeof body.props === "object" && !Array.isArray(body.props) ? body.props : {};
  const sid = typeof body?.sid === "string" && /^[0-9a-f]{0,64}$/.test(body.sid) ? body.sid : "";
  const now = Date.now();
  const ts = new Date(now).toISOString();
  if (!env?.DB) {
    return new Response(JSON.stringify({ error: "storage_unavailable" }), {
      status: 503,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }
  const id = eventId();
  const propsJson = JSON.stringify(props).slice(0, 4000);
  const stored = await insertEvent(env.DB, { id, name, path, propsJson, sid, ts, now });
  if (!stored.ok) {
    console.error("events-insert", stored.error);
    return new Response(JSON.stringify({ error: "storage_unavailable" }), {
      status: 503,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }
  return new Response(null, { status: 204 });
}
