// Google sign-in and session handling for ADHD Timer (backend contract, section 1).
const COOKIE = "adht_sid";
const SESSION_DAYS = 30;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

export function sessionCookie(id, clear = false) {
  const maxAge = clear ? 0 : SESSION_DAYS * 86400;
  return `${COOKIE}=${id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function readSessionId(request) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]+)`));
  return m ? m[1] : null;
}

export function authReady(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

// Returns the signed-in user row for the request, or null.
export async function userFromRequest(request, env) {
  const sid = readSessionId(request);
  if (!sid || !env.DB) return null;
  const row = await env.DB
    .prepare(
      "SELECT s.id AS sid, s.expires_at, u.id AS user_id, u.email, u.name, u.picture FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?1"
    )
    .bind(sid)
    .first();
  if (!row) return null;
  if (Date.parse(row.expires_at + "Z") < Date.now()) {
    await env.DB.prepare("DELETE FROM sessions WHERE id = ?1").bind(sid).run();
    return null;
  }
  return { sid: row.sid, userId: row.user_id, email: row.email, name: row.name, picture: row.picture };
}

function redirect_uri(request) {
  return new URL("/api/auth/google/callback", request.url).toString();
}

async function start(request, env) {
  if (!authReady(env)) return json({ error: "google_auth_not_configured" }, 409);
  const url = new URL(request.url);
  const next = url.searchParams.get("next") || "/";
  const state = new URLSearchParams({ next }).toString();
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirect_uri(request),
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return Response.redirect("https://accounts.google.com/o/oauth2/v2/auth?" + params.toString(), 302);
}

async function callback(request, env) {
  if (!authReady(env)) return json({ error: "google_auth_not_configured" }, 409);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (!code) return json({ error: "invalid code" }, 400);
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirect_uri(request),
      grant_type: "authorization_code",
    }),
  });
  const token = await tokenRes.json().catch(() => ({}));
  if (!token.access_token) return json({ error: "invalid code" }, 400);
  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  const info = await infoRes.json().catch(() => ({}));
  if (!info.sub || !info.email) return json({ error: "invalid code" }, 400);

  const db = env.DB;
  await db
    .prepare(
      "INSERT INTO users (id, email, name, picture) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name, picture = excluded.picture"
    )
    .bind(info.sub, info.email, info.name || null, info.picture || null)
    .run();
  // Sliding 30-day session.
  const sid = crypto.randomUUID().replace(/-/g, "");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();
  await db.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?1, ?2, ?3)").bind(sid, info.sub, expires).run();
  const headers = { "Set-Cookie": sessionCookie(sid) };
  return json({ ok: true, email: info.email }, 200, headers);
}

function readCookieToken(request, name) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1].trim()) : null;
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function clearCookie(name) {
  return `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

// Unified broker sessions live in shipsite_sessions, written by
// lib/shipsite-auth.mjs (token_hash is the SHA-256 hex of the
// shipsite_session cookie token, expires_at an ISO timestamp). Existing
// rows written by the module stay valid here. Legacy direct Google sign-ins
// keep their adht_sid -> sessions/users rows beside them.
async function brokerSession(request, env) {
  const token = readCookieToken(request, "shipsite_session");
  if (!token) return null;
  try {
    const hash = await sha256Hex(token);
    const row = await env.DB
      .prepare("SELECT user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash = ?1")
      .bind(hash)
      .first();
    if (!row) return null;
    if (Date.parse(row.expires_at) > Date.now()) return row;
    await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash = ?1").bind(hash).run();
  } catch {
    return null;
  }
  return null;
}

// The signed-in user for gated routes (checkout, plan): a broker session
// (shipsite_sessions, written by lib/shipsite-auth.mjs) first, then the
// legacy direct-Google session. Both return the same { userId, email, ... }.
export async function currentUser(request, env) {
  if (!env.DB) return null;
  const broker = await brokerSession(request, env);
  if (broker) {
    return { userId: broker.user_sub, email: broker.user_email, name: null, picture: null };
  }
  return userFromRequest(request, env);
}

function planFor(env, userId) {
  return env.DB
    .prepare("SELECT tier FROM plans WHERE user_id = ?1 AND status IN ('active','trialing')")
    .bind(userId)
    .first();
}

async function me(request, env) {
  if (!env.DB) return json({ signedIn: false }, 401);
  const broker = await brokerSession(request, env);
  if (broker) {
    const profile = await env.DB
      .prepare("SELECT name, picture FROM users WHERE id = ?1")
      .bind(broker.user_sub)
      .first()
      .catch(() => null);
    const plan = await planFor(env, broker.user_sub);
    return json({
      signedIn: true,
      user: { email: broker.user_email, name: profile?.name ?? null, picture: profile?.picture ?? null },
      plan: plan ? plan.tier : "free",
      subscription: Boolean(plan),
    });
  }
  const user = await userFromRequest(request, env);
  if (!user) return json({ signedIn: false }, 401);
  const plan = await planFor(env, user.userId);
  return json({
    signedIn: true,
    user: { email: user.email, name: user.name, picture: user.picture },
    plan: plan ? plan.tier : "free",
    subscription: Boolean(plan),
  });
}

// Browser navigation (a link or a redirect) leaves with a 303 to /; a fetch
// gets JSON. Both clear the broker cookie pair and the legacy session cookie.
function logoutHeaders() {
  return [clearCookie("shipsite_session"), clearCookie("shipsite_session_hint"), clearCookie(COOKIE)];
}

async function logout(request, env) {
  if (env.DB) {
    const token = readCookieToken(request, "shipsite_session");
    if (token) {
      try {
        const hash = await sha256Hex(token);
        await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash = ?1").bind(hash).run();
      } catch {}
    }
    const sid = readSessionId(request);
    if (sid) {
      try {
        await env.DB.prepare("DELETE FROM sessions WHERE id = ?1").bind(sid).run();
      } catch {}
    }
  }
  const accept = request.headers.get("Accept") || "";
  const browserNavigation = request.method === "GET" || request.headers.get("Sec-Fetch-Mode") === "navigate" || accept.includes("text/html");
  if (browserNavigation) return new Response(null, { status: 303, headers: { Location: "/", "Set-Cookie": logoutHeaders() } });
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Set-Cookie": logoutHeaders() },
  });
}

export async function handleAuth(request, env) {
  const path = new URL(request.url).pathname;
  if (path === "/api/auth/config") return json({ sign_in_ready: authReady(env) });
  if (path === "/api/auth/google/start") return start(request, env);
  if (path === "/api/auth/google/callback") return callback(request, env);
  if (path === "/api/auth/me") return me(request, env);
  if (path === "/api/auth/logout") return logout(request, env);
  return json({ error: "not_found" }, 404);
}
