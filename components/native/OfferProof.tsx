"use client";

import { useEffect, useState } from "react";

// Beside the price on each paid offer: the refund and cancel line, and — only
// when GET /api/conversion-proof marks usage "live" — the real count of
// completed timers in the last 7 days. A missing or off block is left unstated.
type Proof = {
  usage?: { switch?: string; results_7d?: number };
  refund_summary?: { text?: string; href?: string };
};

export function OfferProof() {
  const [proof, setProof] = useState<Proof | null>(null);
  useEffect(() => {
    let gone = false;
    fetch("/api/conversion-proof")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: Proof | null) => {
        if (!gone && body) setProof(body);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, []);
  const text = proof?.refund_summary?.text;
  const href = proof?.refund_summary?.href;
  const count = proof?.usage?.switch === "live" && typeof proof.usage.results_7d === "number"
    ? proof.usage.results_7d
    : null;
  if (!text || !href) return null;
  return (
    <div className="plan-proof" data-shipsite-proof="offer">
      <p className="plan-terms">
        {text}{" "}
        <a href={href}>Refunds and cancellation</a>
      </p>
      {count !== null ? (
        <p className="plan-results" data-shipsite-results-7d={count}>
          {count === 1
            ? "1 timer finished in the last 7 days."
            : `${count} timers finished in the last 7 days.`}
        </p>
      ) : null}
    </div>
  );
}
