// Pro preset and focus-history sync for ADHD Timer (backend contract, section 4).
import { userFromRequest } from "./auth.mjs";
import { limitsFor } from "./pay.mjs";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function planOf(request, env) {
  return userFromRequest(request, env);
}

function tierOf(planRow, plan) {
  return planRow ? plan.tier : "free";
}

async function planRowFor(env, userId) {
  return env.DB.prepare("SELECT tier FROM plans WHERE user_id = ?1 AND status IN ('active','trialing')").bind(userId).first();
}

export async function handleSync(request, env) {
  if (!env.DB) return json({ error: "storage_unavailable" }, 503);
  const user = await planOf(request, env);
  if (!user) return json({ error: "auth_required" }, 401);
  const planRow = await planRowFor(env, user.userId);
  const tier = tierOf(planRow, null);
  const limits = limitsFor(tier);
  const path = new URL(request.url).pathname;

  if (path === "/api/sync/presets") {
    if (request.method === "GET") {
      const { results } = await env.DB
        .prepare("SELECT data FROM user_presets WHERE user_id = ?1 ORDER BY position ASC, id ASC LIMIT 200")
        .bind(user.userId)
        .all();
      return json({ presets: results.map((r) => JSON.parse(r.data)) });
    }
    if (request.method === "PUT") {
      const body = await request.json().catch(() => null);
      const presets = Array.isArray(body?.presets) ? body.presets : null;
      if (!presets) return json({ error: "invalid_fields" }, 400);
      if (presets.length > limits.presets) return json({ error: "preset limit reached", limit: limits.presets }, 403);
      await env.DB.prepare("DELETE FROM user_presets WHERE user_id = ?1").bind(user.userId).run();
      const stmt = env.DB.prepare("INSERT INTO user_presets (user_id, minutes, sound, position, data) VALUES (?1, ?2, ?3, ?4, ?5)");
      const batches = presets.slice(0, limits.presets).map((p, i) =>
        stmt.bind(user.userId, Number(p.minutes) || null, String(p.sound ?? "").slice(0, 60) || null, i, JSON.stringify(p))
      );
      await env.DB.batch(batches);
      return json({ presets });
    }
  }

  if (path === "/api/sync/history") {
    if (request.method === "GET") {
      const since = Number(new URL(request.url).searchParams.get("since") || 0);
      const { results } = await env.DB
        .prepare("SELECT id, minutes, completed, ended_at FROM focus_sessions WHERE user_id = ?1 AND id > ?2 ORDER BY id ASC LIMIT 1000")
        .bind(user.userId, since)
        .all();
      return json({
        sessions: results.map((r) => ({ id: `s${r.id}`, minutes: r.minutes, completed: !!r.completed, ended_at: r.ended_at })),
        serverTime: new Date().toISOString(),
        lastPk: results.length ? results[results.length - 1].id : since,
      });
    }
    if (request.method === "POST") {
      const body = await request.json().catch(() => null);
      const sessions = Array.isArray(body?.sessions) ? body.sessions : null;
      if (!sessions) return json({ error: "invalid_fields" }, 400);
      const cutoff = new Date(Date.now() - limits.history_days * 86400 * 1000).toISOString();
      let stored = 0;
      let lastPk = 0;
      const stmt = env.DB.prepare("INSERT INTO focus_sessions (user_id, minutes, completed, ended_at) VALUES (?1, ?2, ?3, ?4)");
      for (const s of sessions) {
        const endedAt = typeof s.ended_at === "string" ? s.ended_at.slice(0, 30) : null;
        if (!endedAt || Date.parse(endedAt) < Date.parse(cutoff)) continue;
        const res = await stmt
          .bind(user.userId, Math.max(1, Math.round(Number(s.minutes) || 25)), s.completed === false ? 0 : 1, endedAt)
          .run();
        stored += res.meta.changes || 1;
        lastPk = res.meta.last_row_id || lastPk;
      }
      // 365-day retention prune.
      await env.DB.prepare("DELETE FROM focus_sessions WHERE user_id = ?1 AND ended_at < ?2").bind(user.userId, cutoff).run();
      return json({ stored, lastPk });
    }
  }

  return json({ error: "not_found" }, 404);
}
