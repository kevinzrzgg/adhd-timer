"use client";

import { useEffect } from "react";
import { recordEvent } from "../../lib/record-event";

/** One page_view per navigation, posted to the site's own events route. */
export function PageView({ path }: { path?: string } = {}) {
  useEffect(() => {
    recordEvent("page_view", {
      path: path || window.location.pathname,
      referrer: document.referrer || undefined,
    });
  }, []);
  return null;
}
