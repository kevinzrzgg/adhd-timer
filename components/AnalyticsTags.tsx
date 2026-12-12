"use client";

// Owner analytics (lib/site-config.json analyticsTags) on the production build
// only. Shipsite keeps the ids current, so nothing here reads the environment
// or writes an id. Returns nothing; the tags are appended to document.head.
import { useEffect } from "react";
import siteConfig from "../lib/site-config.json";

type PlausibleTag = { src?: string; domain?: string };
type AnalyticsTagsConfig = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: PlausibleTag;
};

function appendScript(src: string, attributes?: Record<string, string>): void {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  if (attributes) {
    for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value);
  }
  document.head.appendChild(script);
}

export function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = (siteConfig as { analyticsTags?: AnalyticsTagsConfig }).analyticsTags;
    if (!tags) return;

    const ga4 = tags.ga4;
    if (ga4) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() {
        window.dataLayer.push(arguments);
      };
      window.gtag("js", new Date());
      window.gtag("config", ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${ga4}`);
    }

    const clarity = tags.clarity;
    if (clarity) {
      window.clarity = window.clarity || function clarityQueue() {
        (window.clarity.q = window.clarity.q || []).push(arguments);
      };
      appendScript(`https://www.clarity.ms/tag/${clarity}`);
    }

    const gtm = tags.gtm;
    if (gtm) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${gtm}`);
    }

    const cloudflare = tags.cloudflare;
    if (cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: cloudflare }),
      });
    }

    const plausible = tags.plausible;
    if (plausible?.src) {
      const attributes: Record<string, string> = {};
      if (plausible.domain) attributes["data-domain"] = plausible.domain;
      appendScript(plausible.src, attributes);
    }
  }, []);
  return null;
}

declare global {
  interface Window {
    dataLayer: Array<IArguments | Record<string, unknown>>;
    gtag: (...args: unknown[]) => void;
    clarity: ((...args: unknown[]) => void) & { q?: IArguments[] };
  }
}
