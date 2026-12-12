// GET /api/conversion-proof — the only source the selling page may quote
// (owner-accounts.md, Analytics). usage.results_7d is the count of task_complete
// rows in the last 7 days, probe rows excluded. testimonials stay an empty list:
// nothing is invented. Each block's switch is "live" only when there is a real
// number to show; the page renders a block only when its switch is "live".
// refund_summary is the site's own refund page, not a promise this endpoint makes up.

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export async function handleProof(request, env) {
  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { "content-type": "application/json; charset=utf-8", allow: "GET" },
    });
  }
  const sinceMs = Date.now() - WEEK_MS;
  const since = new Date(sinceMs).toISOString();
  let results = 0;
  let counted = false;
  if (env?.DB) {
    try {
      try {
        await env.DB.prepare(
          "CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL, props TEXT NOT NULL DEFAULT '{}', sid TEXT NOT NULL DEFAULT '', ts TEXT, occurred_at INTEGER NOT NULL)",
        ).run();
      } catch {
        // remote tables already exist; a missing one is created for the local check
      }
      const row = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'task_complete' AND occurred_at >= ? AND COALESCE(json_extract(props, '$.probe'), 0) != 1",
      )
        .bind(sinceMs)
        .first();
      results = Number(row?.n ?? 0);
      counted = Number.isFinite(results);
    } catch (error) {
      console.error("proof-count", error?.message ?? error);
    }
  }
  return new Response(
    JSON.stringify({
      usage: counted ? { switch: "live", results_7d: results, since } : { switch: "off" },
      testimonials: { switch: "off", items: [] },
      showcase: { switch: "off" },
      hidden_outputs: [],
      refund_summary: {
        text: "Cancel any time and keep Pro until the period you paid for ends. A duplicate charge, a charge after you cancelled, or a first payment where Pro never worked is refunded to the same card.",
        href: "/refund/",
      },
    }),
    {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    },
  );
}
