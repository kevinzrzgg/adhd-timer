// POST /api/_site/events — the measurement kit's beacon ({name, path, props, sid}).
// One row per real page event, in the shape owner-accounts.md (Analytics) stores:
// id "evt_" + 16 hex, name, path, props, sid, ts (ISO-8601), occurred_at (unix ms).
// A row with props.probe === 1 is an automated browser and is stored but never
// counted as a visit or a result. A visit is a page_view row.

const NAME = /^[a-z][a-z0-9_]{1,39}$/;
// Worker-only payment rows. A browser POST of one of these names stores nothing
// (owner-accounts.md, Analytics): the webhook writes them, never the page.
const WORKER_ONLY = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);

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
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, sid, ts, occurred_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(id, name, path, JSON.stringify(props).slice(0, 4000), sid, ts, now)
      .run();
  } catch (error) {
    console.error("events-insert", error?.message ?? error);
    return new Response(JSON.stringify({ error: "storage_unavailable" }), {
      status: 503,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }
  return new Response(null, { status: 204 });
}
