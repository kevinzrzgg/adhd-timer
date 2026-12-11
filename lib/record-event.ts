// The site's own funnel writer. The measurement kit (lib/shipsite-events.ts) only
// forwards names on its allow-list, so page_view, tool_use and tool_result go
// through this helper to POST /api/_site/events and into D1 shipsite_events.

const ENDPOINT = "/api/_site/events";

export function recordEvent(name: string, props: Record<string, unknown> = {}): void {
  if (typeof window === "undefined") return;
  const body = JSON.stringify({
    name,
    path: window.location.pathname,
    props,
    occurred_at: Date.now(),
  });
  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(ENDPOINT, blob)) return;
    }
  } catch {
    /* fall through to fetch */
  }
  void fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => undefined);
}
