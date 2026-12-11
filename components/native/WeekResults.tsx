"use client";

import { useEffect, useState } from "react";

/** This week's finished rounds, counted from shipsite_events, never invented. */
export function WeekResults() {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let gone = false;
    void fetch("/api/_site/events?summary=week", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { results?: number } | null) => {
        if (!gone && body && typeof body.results === "number") setCount(body.results);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, []);
  if (count === null) return null;
  const noun = count === 1 ? "round" : "rounds";
  return (
    <p className="week-results" data-week-results={count}>
      {count} {noun} finished on this timer in the last 7 days.
    </p>
  );
}
