// Stripe checkout, webhook and plan lookup for ADHD Timer (backend contract, section 5).
import { userFromRequest } from "./auth.mjs";

const LIMITS = {
  free: { presets: 5, history_days: 7, devices: 1 },
  pro: { presets: 50, history_days: 365, devices: 5 },
};

export function limitsFor(tier) {
  return LIMITS[tier] || LIMITS.free;
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

function isProduction(env) {
  return env.SHIPSITE_ENVIRONMENT === "production";
}

function stripeKey(env) {
  return isProduction(env) ? env.PAYMENT_SECRET_KEY : env.PAYMENT_TEST_SECRET_KEY;
}

async function stripe(env, path, method = "GET", params = null) {
  const key = stripeKey(env);
  if (!key) return { ok: false, status: 503, error: "payment_not_connected" };
  const headers = { Authorization: `Bearer ${key}` };
  let body;
  if (params) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(params).toString();
  }
  const res = await fetch(`https://api.stripe.com/v1/${path}`, { method, headers, body });
  const jsonBody = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, body: jsonBody };
}

function planParamToTier(plan) {
  if (plan === "pro" || plan === "pro-monthly") return { tier: "pro", priceVar: "PRICE_PRO_MONTHLY" };
  if (plan === "pro-annual") return { tier: "pro", priceVar: "PRICE_PRO_ANNUAL" };
  return null;
}

async function activePlan(env, userId) {
  if (!userId || !env.DB) return null;
  return env.DB.prepare("SELECT * FROM plans WHERE user_id = ?1 AND status IN ('active','trialing')").bind(userId).first();
}

function browser(request) {
  return (request.headers.get("Accept") || "").includes("text/html");
}

async function plan(request, env) {
  const user = await userFromRequest(request, env);
  const active = user ? await activePlan(env, user.userId) : null;
  const tier = active ? active.tier : "free";
  const limits = limitsFor(tier);
  return json({ tier, presets: limits.presets, history_days: limits.history_days, devices: limits.devices });
}

async function status(request, env) {
  const key = stripeKey(env);
  return json({ keysBound: Boolean(key), mode: key && key.startsWith("sk_live") ? "live" : key ? "test" : "off", project: env.SHIPSITE_PROJECT_ID || "" });
}

async function checkout(request, env) {
  const url = new URL(request.url);
  const planId = url.searchParams.get("plan") || "";
  const mapping = planParamToTier(planId);
  if (!mapping) return json({ error: "unknown_plan" }, 400);
  const user = await userFromRequest(request, env);
  if (!user) {
    const back = new URL("/api/auth/google/start", url.origin);
    back.searchParams.set("next", url.toString());
    // Buyer sign-in before checkout (P25): send the browser to the sign-in step,
    // scripts an explicit error.
    if (browser(request)) return Response.redirect(back.toString(), 302);
    return json({ error: "auth_required" }, 401);
  }
  const priceId = env[mapping.priceVar];
  // Intro offer: $1 first month for monthly, first-time customers only.
  // Applied by the checkout itself when this user has never paid; the coupon's
  // amount_off (1.99) makes the first invoice 1.00 on a 2.99 price.
  let discount = null;
  if (env.COUPON_PRO_INTRO && mapping.priceVar === "PRICE_PRO_MONTHLY") {
    let hasPaid = false;
    if (env.DB) {
      const prior = await env.DB.prepare("SELECT 1 FROM orders WHERE user_id = ?1 AND status = 'paid' LIMIT 1").bind(user.userId).first();
      hasPaid = Boolean(prior);
    }
    if (!hasPaid) discount = { coupon: env.COUPON_PRO_INTRO };
  }
  const created = await stripe(env, "checkout/sessions", "POST", {
    mode: "subscription",
    "line_items[0][price]": priceId,
    "line_items[0][quantity]": "1",
    ...(discount ? { "discounts[0][coupon]": discount.coupon } : {}),
    customer_email: user.email,
    client_reference_id: user.userId,
    "subscription_data[metadata][tier_id]": mapping.tier,
    "metadata[project_id]": env.SHIPSITE_PROJECT_ID || "",
    "metadata[tier_id]": mapping.tier,
    "metadata[user_id]": user.userId,
    "metadata[next]": url.searchParams.get("next") || "/",
    success_url: `${url.origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${url.origin}/pricing/?checkout=cancelled`,
  });
  if (!created.ok) {
    const code = created.status === 503 || !stripeKey(env) ? "payment_not_connected" : "checkout_failed";
    return json({ error: code }, stripeKey(env) ? 502 : 503);
  }
  return json({ url: created.body.url });
}

// Grant the plan locally (idempotent) from a completed Stripe session.
async function grantFromSession(env, session) {
  if (!env.DB || !session) return;
  const userId = session.client_reference_id || session.metadata?.user_id;
  const tier = session.metadata?.tier_id || "pro";
  if (!userId) return;
  let sub = null;
  if (session.subscription) {
    const fetched = await stripe(env, `subscriptions/${session.subscription}`);
    if (fetched.ok) sub = fetched.body;
  }
  await env.DB.prepare(
    "INSERT INTO plans (user_id, tier, stripe_customer_id, stripe_subscription_id, price_id, status, current_period_end) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT(user_id) DO UPDATE SET tier = excluded.tier, stripe_customer_id = excluded.stripe_customer_id, stripe_subscription_id = excluded.stripe_subscription_id, price_id = excluded.price_id, status = excluded.status, current_period_end = excluded.current_period_end"
  )
    .bind(
      userId,
      tier,
      session.customer || null,
      session.subscription || null,
      session.metadata?.price_id || null,
      "active",
      sub?.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null
    )
    .run();
  await env.DB.prepare(
    "INSERT OR IGNORE INTO orders (id, user_id, stripe_session_id, tier, amount_usd, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
  )
    .bind(`cs_${session.id}`, userId, session.id, tier, (session.amount_total || 0) / 100, "paid")
    .run();
}

async function payReturn(request, env) {
  const url = new URL(request.url);
  const sessionId = url.searchParams.get("session_id");
  if (!sessionId) return Response.redirect(new URL("/pricing/", url.origin).toString(), 302);
  const fetched = await stripe(env, `checkout/sessions/${sessionId}`);
  if (fetched.ok && fetched.body.payment_status === "paid") await grantFromSession(env, fetched.body);
  const next = (fetched.ok && fetched.body.metadata?.next) || "/";
  const target = new URL(next, url.origin);
  target.searchParams.set("paid", "1");
  return Response.redirect(target.toString(), 302);
}

async function verifyStripeSignature(request, env, rawBody) {
  const secret = env.STRIPE_WEBHOOK_SECRET;
  const header = request.headers.get("stripe-signature") || "";
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  if (!secret || !parts.t || !parts.v1) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${parts.t}.${rawBody}`));
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === parts.v1;
}

async function webhook(request, env) {
  const rawBody = await request.text();
  if (!(await verifyStripeSignature(request, env, rawBody))) return json({ error: "invalid signature" }, 400);
  const event = JSON.parse(rawBody);
  const db = env.DB;
  if (!db) return json({ received: true });
  const type = event.type || "";
  const obj = event.data?.object || {};
  if (type === "checkout.session.completed") {
    await grantFromSession(env, obj);
  } else if (type === "customer.subscription.updated" || type === "customer.subscription.deleted") {
    const status = ["active", "trialing", "past_due"].includes(obj.status) ? "active" : "canceled";
    await db
      .prepare("UPDATE plans SET status = ?1, current_period_end = ?2 WHERE stripe_subscription_id = ?3")
      .bind(status, obj.current_period_end ? new Date(obj.current_period_end * 1000).toISOString() : null, obj.id)
      .run();
  } else if (type === "charge.refunded") {
    await db
      .prepare("UPDATE orders SET status = 'refunded' WHERE stripe_session_id = ?1")
      .bind(obj.checkout_session?.session_id || obj.metadata?.session_id || "unknown")
      .run();
  }
  return json({ received: true });
}

async function portal(request, env) {
  const user = await userFromRequest(request, env);
  if (!user) return json({ error: "auth_required" }, 401);
  const active = await activePlan(env, user.userId);
  if (!active?.stripe_customer_id) return json({ error: "no_subscription" }, 404);
  const created = await stripe(env, "billing_portal/sessions", "POST", {
    customer: active.stripe_customer_id,
    return_url: new URL("/pricing/", request.url).toString(),
  });
  if (!created.ok) return json({ error: "portal_failed" }, 502);
  return json({ url: created.body.url });
}

export async function handlePay(request, env) {
  const path = new URL(request.url).pathname;
  if (path === "/api/pay/plan") return plan(request, env);
  if (path === "/api/pay/status") return status(request, env);
  if (path === "/api/pay/checkout") return checkout(request, env);
  if (path === "/api/pay/return") return payReturn(request, env);
  if (path === "/api/pay/webhook") return webhook(request, env);
  if (path === "/api/pay/portal") return portal(request, env);
  return json({ error: "not_found" }, 404);
}
