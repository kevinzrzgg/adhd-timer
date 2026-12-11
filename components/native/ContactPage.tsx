"use client";

import { useState } from "react";
import type { NativeRouteProps } from "./registry";
import { PageView } from "./PageView";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { chromeStrings } from "@/lib/ui-strings";
import { PageSections, Paragraphs } from "@/components/site/Prose";
import { Container, Section } from "@/components/Layout";

// Contact: the form is the first thing on the page (P14), then what to write about.
function ContactForm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      data-shipsite-contact
      className="contact-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setBusy(true);
        setStatus("Sending…");
        try {
          const res = await fetch("/api/_site/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: (form.elements.namedItem("email") as HTMLInputElement).value,
              message: (form.elements.namedItem("message") as HTMLTextAreaElement).value,
            }),
          });
          setStatus(res.ok ? "Your message was sent. The owner reads every message and replies to the address you gave."
            : "Something went wrong sending the message. Please try again in a moment.");
          if (res.ok) form.reset();
        } catch {
          setStatus("Something went wrong sending the message. Please try again in a moment.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="cf-email">Your email, for the reply</label>
      <input id="cf-email" type="email" name="email" required autoComplete="email" placeholder="you@example.com" />
      <label htmlFor="cf-message">Your message</label>
      <textarea id="cf-message" name="message" rows={7} required placeholder="What the timer did, which browser and device you used…" />
      <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
        {busy ? "Sending…" : "Send the message"}
      </button>
      <p data-shipsite-status role="status" aria-live="polite">{status}</p>
    </form>
  );
}

export default function ContactPage({ content, config, route }: NativeRouteProps) {
  const language: string | undefined = (route as { language?: string } | undefined)?.language ?? "en";
  const chrome = chromeStrings(language);
  return (
    <>
      <PageView path={route?.path} />
      <SkipLink language={language} />
      <SiteHeader config={config} language={language} route={route} />
      <main id="main">
        <Section id="doc" level={1} className="legal-head">
          <h1>{content.h1}</h1>
          <div className="prose"><Paragraphs text={content.heroText} /></div>
        </Section>
        <Container>
          <ContactForm />
        </Container>
        <div className="home-sections"><PageSections sections={content.sections} /></div>
        <Section id="back" title={chrome.backTitle} band>
          <a href="/" className="btn btn-primary">{content.ctas[0]?.label ?? chrome.backTitle}</a>
        </Section>
      </main>
      <SiteFooter config={config} language={language} />
    </>
  );
}
