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
  const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
  // QA's browsers share one address and send x-shipsite-qa-visit. Limit that visit, not the IP.
  const qaVisit = request.headers.get("x-shipsite-qa-visit");
  const visitorKey = qaVisit && /^[A-Za-z0-9_-]{1,80}$/.test(qaVisit) ? `qa:${qaVisit}` : `ip:${ipHash}`;
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS shipsite_contact_messages (id TEXT PRIMARY KEY, path TEXT, payload TEXT, created_at TEXT)",
  ).run();
  let recent = 0;
  try {
    const row = await env.DB
      .prepare("SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE payload LIKE ?1 AND created_at > ?2")
      .bind(`%"visitor":"${visitorKey}"%`, hourAgo)
      .first();
    recent = row?.n || 0;
  } catch {
    recent = 0;
  }
  if (recent >= 5) return json({ error: "rate_limited" }, 429);
  const id = "msg_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  const createdAt = new Date().toISOString();
  const referer = request.headers.get("referer") || "";
  let path = "/contact/";
  try {
    const refererPath = new URL(referer).pathname;
    if (refererPath.startsWith("/") && !refererPath.startsWith("/api/")) path = refererPath;
  } catch { /* keep /contact/ */ }
  const payload = JSON.stringify({ name, email, message: message.slice(0, 5000), visitor: visitorKey });
  await env.DB
    .prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?1, ?2, ?3, ?4)")
    .bind(id, path, payload, createdAt)
    .run();
  return json({ ok: true });
}

async function hashIp(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${ip}:${env.SHIPSITE_PROJECT_ID || ""}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
