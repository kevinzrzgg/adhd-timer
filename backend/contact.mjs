// Contact form storage for ADHD Timer (backend contract, section 6).
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

export async function handleContact(request, env) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!env.DB) return json({ error: "storage_unavailable" }, 503);
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 200) : null;
  if (!email.includes("@") || email.length > 300 || message.length < 1 || message.length > 5000) {
    return json({ error: "invalid_fields" }, 400);
  }
  const ipHash = await hashIp(request, env);
  try {
    // Migrations may not have run on a fresh D1 (e.g. the preview database);
    // create the table on first use so the handler never falls to a 500.
    await env.DB
      .prepare(
        "CREATE TABLE IF NOT EXISTS shipsite_contact_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), ip_hash TEXT)",
      )
      .run();
    const recent = await env.DB
      .prepare("SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE ip_hash = ?1 AND created_at > datetime('now', '-1 hour')")
      .bind(ipHash)
      .first();
    if ((recent?.n || 0) >= 5) return json({ error: "rate_limited" }, 429);
    await env.DB
      .prepare("INSERT INTO shipsite_contact_messages (name, email, message, ip_hash) VALUES (?1, ?2, ?3, ?4)")
      .bind(name, email, message.slice(0, 5000), ipHash)
      .run();
  } catch (err) {
    console.error("contact storage error:", err?.message || err);
    return json({ error: "storage_unavailable" }, 503);
  }
  return json({ ok: true });
}

async function hashIp(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${ip}:${env.SHIPSITE_PROJECT_ID || ""}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
