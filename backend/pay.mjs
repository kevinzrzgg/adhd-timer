// Stripe checkout, webhook and plan lookup for ADHD Timer (backend contract, section 5).
import { currentUser } from "./auth.mjs";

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
  if (plan === "pro" || plan === "pro-monthly") return { tier: "pro", period: "monthly", priceVar: "PRICE_PRO_MONTHLY" };
  if (plan === "pro-annual") return { tier: "pro", period: "annual", priceVar: "PRICE_PRO_ANNUAL" };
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
  const user = await currentUser(request, env);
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
  const user = await currentUser(request, env);
  if (!user) {
    const back = new URL("/api/auth/google/start", url.origin);
    back.searchParams.set("next", url.toString());
    // Buyer sign-in before checkout (P25): send the browser to the sign-in step,
    // scripts an explicit error.
    if (browser(request)) return Response.redirect(back.toString(), 302);
    return json({ error: "auth_required" }, 401);
  }
  const priceId = env[mapping.priceVar];
  if (!priceId) return json({ error: "price_not_configured" }, 503);
  const projectId = env.SHIPSITE_PROJECT_ID || "";
  // Intro offer: the approved first-period price for first-time customers
  // only. Applied by the checkout itself when this user has never paid; the
  // coupon's amount lives in the payment platform (COUPON_PRO_INTRO).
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
    "subscription_data[metadata][shipsite_project_id]": projectId,
    "subscription_data[metadata][shipsite_tier_id]": mapping.tier,
    "subscription_data[metadata][order_id]": orderId,
    "subscription_data[metadata][period]": mapping.period,
    "metadata[shipsite_project_id]": projectId,
    "metadata[shipsite_tier_id]": mapping.tier,
    "metadata[order_id]": orderId,
    "metadata[period]": mapping.period,
    "metadata[user_id]": user.userId,
    "metadata[next]": url.searchParams.get("next") || "/",
    success_url: `${url.origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${url.origin}/pricing/?checkout=cancelled`,
    // payment_intent_data carries the same metadata in a one-time (payment)
    // checkout; this checkout sells subscriptions, where Stripe rejects
    // payment_intent_data, so the metadata rides on subscription_data.
  });
  if (!created.ok) {
    const code = created.status === 503 || !stripeKey(env) ? "payment_not_connected" : "checkout_failed";
    return json({ error: code }, stripeKey(env) ? 502 : 503);
  }
  // Persist the opaque order before redirecting: the buyer leaves with a row
  // bound to the buyer, project, tier, period and approved amount that only
  // a verified fulfillment moves out of 'pending'. A session id is never an
  // order id.
  if (env.DB) {
    let amount = null;
    const price = await stripe(env, `prices/${priceId}`);
    if (price.ok && typeof price.body?.unit_amount === "number") amount = price.body.unit_amount / 100;
    await env.DB
      .prepare("INSERT OR IGNORE INTO orders (id, user_id, stripe_session_id, tier, amount_usd, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
      .bind(orderId, user.userId, created.body.id, mapping.tier, amount, "pending")
      .run();
  }
  return json({ url: created.body.url });
}

// Grant the plan locally from a completed Stripe session. Idempotent by
// order/business effect: the same order replays into the same single paid
// row, and a refunded order is never flipped back to paid. Called by the
// shared fulfillStripeEvent (webhook + relay) and by /api/pay/return, which
// retrieves the exact session server-side first.
async function grantFromSession(env, session) {
  if (!env.DB || !session) return false;
  const userId = session.client_reference_id || session.metadata?.user_id;
  const tier = session.metadata?.shipsite_tier_id || session.metadata?.tier_id || "pro";
  if (!userId) return false;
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
    `INSERT INTO orders (id, user_id, stripe_session_id, tier, amount_usd, status, currency, livemode, period)
     VALUES (?1, ?2, ?3, ?4, ?5, 'paid', ?6, ?7, ?8)
     ON CONFLICT(id) DO UPDATE SET
       user_id = excluded.user_id,
       stripe_session_id = excluded.stripe_session_id,
       tier = excluded.tier,
       amount_usd = excluded.amount_usd,
       currency = excluded.currency,
       livemode = excluded.livemode,
       period = excluded.period,
       status = CASE WHEN orders.status = 'refunded' THEN 'refunded' ELSE 'paid' END`
  )
    .bind(
      session.metadata?.order_id || `cs_${session.id}`,
      userId,
      session.id,
      tier,
      (session.amount_total || 0) / 100,
      session.currency || null,
      session.livemode ? 1 : 0,
      session.metadata?.period || null
    )
    .run();
  return true;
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

// Shared Stripe fulfillment for both entry points: POST /api/pay/webhook
// verifies STRIPE_WEBHOOK_SECRET and then calls this; POST /api/pay/relay is
// verified by lib/shipsite-relay.mjs (relay HMAC and project tag) and then
// calls this. The event arrives ALREADY VERIFIED — no signature or
// relay-secret check here. Returns { received: true } only after the
// database writes commit; returns false (or throws) on failure so the
// caller never acknowledges a fulfillment it did not record. Deduped by
// Stripe event id across both entry points (shipsite_relay_events) and by
// order/business effect (the orders/plans upserts are idempotent).
export async function fulfillStripeEvent(event, env) {
  const db = env.DB;
  if (!db) return false;
  const type = typeof event?.type === "string" ? event.type : "";
  const obj = event?.data?.object;
  if (!type || !obj || typeof obj !== "object") return { received: true };
  // A session tagged for another project never touches this site's data.
  const tagged = obj.metadata?.shipsite_project_id ?? obj.metadata?.project_id;
  if (tagged != null && tagged !== "" && String(tagged) !== (env.SHIPSITE_PROJECT_ID || "")) return { received: true };
  try {
    await db
      .prepare("CREATE TABLE IF NOT EXISTS shipsite_relay_events (event_id TEXT PRIMARY KEY, event_type TEXT, processed_at_ms INTEGER)")
      .run();
  } catch (error) {
    console.error("fulfill_dedupe_table_unavailable", error?.message ?? error);
    return false;
  }
  const eventId = typeof event?.id === "string" && event.id ? event.id : null;
  if (eventId) {
    try {
      const seen = await db.prepare("SELECT event_id FROM shipsite_relay_events WHERE event_id = ?1").bind(eventId).first();
      if (seen) return { received: true, duplicate: true };
    } catch (error) {
      console.error("fulfill_dedupe_read_failed", error?.message ?? error);
      return false;
    }
  }

  if (type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded") {
    if (obj.payment_status !== "paid" && obj.payment_status !== "no_payment_required") {
      // An unpaid session stays pending: only async_payment_succeeded (or a
      // later paid replay) grants it.
      await recordReceipt(db, event, eventId);
      return { received: true, pending: true };
    }
    if (!(await grantFromSession(env, obj))) return false;
    await recordReceipt(db, event, eventId);
    return { received: true };
  }
  if (type === "customer.subscription.updated" || type === "customer.subscription.deleted") {
    const status = ["active", "trialing", "past_due"].includes(obj.status) ? "active" : "canceled";
    await db
      .prepare("UPDATE plans SET status = ?1, current_period_end = ?2 WHERE stripe_subscription_id = ?3")
      .bind(status, obj.current_period_end ? new Date(obj.current_period_end * 1000).toISOString() : null, obj.id)
      .run();
    await recordReceipt(db, event, eventId);
    return { received: true };
  }
  if (type === "charge.refunded") {
    await db
      .prepare("UPDATE orders SET status = 'refunded' WHERE stripe_session_id = ?1")
      .bind(obj.checkout_session?.session_id || obj.metadata?.session_id || "unknown")
      .run();
    await recordReceipt(db, event, eventId);
    return { received: true };
  }
  // Unrelated notification: acknowledged without side effects.
  await recordReceipt(db, event, eventId);
  return { received: true };
}

// One receipt per Stripe event id, shared by the webhook and the relay so a
// replayed event is answered as a duplicate by either path.
async function recordReceipt(db, event, eventId) {
  if (!eventId) return;
  await db
    .prepare("INSERT OR IGNORE INTO shipsite_relay_events (event_id, event_type, processed_at_ms) VALUES (?1, ?2, ?3)")
    .bind(eventId, String(event.type || "").slice(0, 120), Date.now())
    .run();
}

async function webhook(request, env) {
  const rawBody = await request.text();
  if (!(await verifyStripeSignature(request, env, rawBody))) return json({ error: "invalid signature" }, 400);
  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const result = await fulfillStripeEvent(event, env);
  if (!result) return json({ error: "fulfillment_failed" }, 500);
  return json(result);
}

async function portal(request, env) {
  const user = await currentUser(request, env);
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
