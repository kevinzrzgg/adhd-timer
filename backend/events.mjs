// /api/_site/events — the layout kit's funnel reporter posts beacon events here.
// The client cancels the response body, so this only needs to accept the POST.
// Events are funnel telemetry only; nothing from a visitor's timer is stored.
export async function handleEvents(request) {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  try {
    await request.text();
  } catch {
    // a beacon body is best-effort; an unreadable one still counts as received
  }
  return new Response(null, { status: 204 });
}
