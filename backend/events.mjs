// /api/_site/events — the layout kit's funnel reporter posts beacon events here.
// Each event is one row in D1 shipsite_events (id, name, path, props, occurred_at).
// Nothing from a visitor's timer (minutes, history) is stored; props stay small.

const NAMES = new Set([
  "page_view",
  "tool_use",
  "tool_result",
  "paywall_view",
  "checkout_click",
  "checkout_open",
  "purchase",
  "paid_use",
  "price_view",
  "checkout",
  "checkout_completed",
  "first_paid_use",
  "checkout_expired",
  "contact",
]);

function cleanName(value) {
  const name = String(value || "").slice(0, 64);
  return NAMES.has(name) ? name : "";
}

function cleanPath(value) {
  const path = String(value || "/").slice(0, 200);
  return path.startsWith("/") ? path : "/";
}

function pathnameEndsWeek(pathname) {
  return String(pathname || "").replace(/\/+$/, "").endsWith("/week");
}

/** The smoke worker applies db/schema.sql; a live worker may not have the table yet. */
async function ensureEventsTable(db) {
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL, props TEXT NOT NULL DEFAULT '{}', occurred_at INTEGER NOT NULL)",
  ).run();
}

export async function handleEvents(request, env) {
  if (request.method === "GET") {
    const url = new URL(request.url);
    const week = url.searchParams.get("summary") === "week" || pathnameEndsWeek(url.pathname);
    if (!week) {
      return new Response(JSON.stringify({ error: "method_not_allowed", hint: "POST an event, or GET ?summary=week" }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    const since = Date.now() - 7 * 86400000;
    let results = 0;
    if (env?.DB) {
      try {
        await ensureEventsTable(env.DB);
        const row = await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'tool_result' AND occurred_at >= ?",
        ).bind(since).first();
        results = Number(row?.n || 0);
      } catch {
        results = 0;
      }
    }
    return new Response(JSON.stringify({ results, since }), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  let body = "";
  try {
    body = await request.text();
  } catch {
    body = "";
  }
  let parsed = null;
  try {
    parsed = body ? JSON.parse(body) : null;
  } catch {
    parsed = null;
  }
  const events = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" ? [parsed] : [];
  if (env?.DB && events.length) {
    const stmt = env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at) VALUES (?, ?, ?, ?, ?)",
    );
    const rows = [];
    for (const event of events.slice(0, 20)) {
      const name = cleanName(event?.name);
      if (!name) continue;
      const props = event?.props && typeof event.props === "object" ? JSON.stringify(event.props).slice(0, 2000) : "{}";
      const at = Number(event?.occurred_at);
      rows.push(stmt.bind(
        crypto.randomUUID(),
        name,
        cleanPath(event?.path),
        props,
        Number.isFinite(at) && at > 0 ? at : Date.now(),
      ));
    }
    if (rows.length) {
      try {
        await ensureEventsTable(env.DB);
        await env.DB.batch(rows);
      } catch {
        // a missing table or a busy database never fails the beacon
      }
    }
  }
  return new Response(null, { status: 204 });
}
