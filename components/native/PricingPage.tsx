import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { chromeStrings } from "@/lib/ui-strings";
import { Faq, PageSections, Paragraphs } from "@/components/site/Prose";
import { Container, Section } from "@/components/Layout";
import { OfferProof } from "./OfferProof";

// Pricing: four plan cards (Free, Pro, Studio, Credit pack) with the owner's numbers.
// Pro and Studio bill monthly or yearly — the yearly price sits in the card's note.
// Pro leads with the $1 first month; the Credit pack is one payment, no renewal.
const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    unit: "always",
    note: "No account, no sign-up.",
    features: ["Every timer, work/break cycle, sound and visual style", "Keeps up to 5 presets and 7 days of history on this device"],
    primary: false,
  },
  {
    id: "pro",
    name: "Pro",
    price: "$1",
    unit: "first month, then $2.99/mo",
    note: "Monthly billing: $2.99 a month, $1 for your first month as a new customer. Yearly instead: $59 a year, two months free. Cancel anytime.",
    features: [
      "Your presets and history follow you across up to 5 devices",
      "Keep up to 50 presets instead of 5",
      "Look back over 12 months of focus, not 7 days",
    ],
    primary: true,
  },
  {
    id: "studio",
    name: "Studio",
    price: "$9.99",
    unit: "per month",
    note: "Monthly billing. Yearly instead: $99 a year, two months free.",
    features: [
      "Everything in Pro",
      "Keep up to 200 presets",
      "Look back over 5 years of focus",
      "Sync on all your signed-in devices",
    ],
    primary: false,
  },
  {
    id: "credit-pack",
    name: "Credit pack",
    price: "$9",
    unit: "once",
    note: "One payment, never renews.",
    features: [
      "3 months of Pro on a single payment",
      "No subscription to cancel",
      "Drops back to Free when the 3 months end",
    ],
    primary: false,
  },
] as const;

const COMPARE: { label: string; free: string; pro: string; studio: string }[] = [
  { label: "Timers, cycles, sounds, styles", free: "All of them", pro: "All of them", studio: "All of them" },
  { label: "Account required", free: "No", pro: "Yes, sign-in", studio: "Yes, sign-in" },
  { label: "Saved presets", free: "5, on this device", pro: "50, synced", studio: "200, synced" },
  { label: "Focus history", free: "7 days, on this device", pro: "12 months, synced", studio: "5 years, synced" },
  { label: "Devices", free: "1", pro: "5", studio: "All your signed-in devices" },
  { label: "Billing", free: "—", pro: "Monthly or yearly", studio: "Monthly or yearly" },
];

export default function PricingPage({ content, config, route }: NativeRouteProps) {
  const language: string | undefined = (route as { language?: string } | undefined)?.language ?? "en";
  const chrome = chromeStrings(language);
  const [plansSection, comparison, faqSection, ...rest] = content.sections;
  return (
    <>
      <SkipLink language={language} />
      <SiteHeader config={config} language={language} route={route} />
      <main id="main">
        <Section id="doc" level={1} className="legal-head">
          <h1>{content.h1}</h1>
          <div className="prose"><Paragraphs text={content.heroText} /></div>
        </Section>
        <Section id={plansSection.id} title={plansSection.title}>
          <p className="prose-lede">{plansSection.body}</p>
          <div className="plans-grid">
            {PLANS.map((p) => (
              <div className={`plan-card${p.primary ? " plan-primary" : ""}`} key={p.id}>
                <div className="plan-name">{p.name}</div>
                <div className="plan-price">
                  <span className="plan-amount">{p.price}</span>
                  <span className="plan-unit">{p.unit}</span>
                </div>
                <p className="plan-note">{p.note}</p>
                {p.id !== "free" ? <OfferProof /> : null}
                <ul className="plan-list">
                  {p.features.map((f) => (<li key={f}>{f}</li>))}
                </ul>
                {p.id === "free" ? (
                  <a href="/" className="btn btn-ghost">Use the free timer</a>
                ) : (
                  <span className="btn btn-primary plan-soon" aria-disabled="true">Coming soon</span>
                )}
              </div>
            ))}
          </div>
        </Section>
        <Section id={comparison.id} title={comparison.title}>
          <p className="prose-lede">{comparison.body}</p>
          <div className="tbl-wrap">
            <table className="tbl compare-tbl">
              <thead><tr><th scope="col">What you get</th><th scope="col">Free</th><th scope="col">Pro</th><th scope="col">Studio</th></tr></thead>
              <tbody>
                {COMPARE.map((row) => (
                  <tr key={row.label}><th scope="row">{row.label}</th><td>{row.free}</td><td>{row.pro}</td><td>{row.studio}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
        <div className="home-sections"><PageSections sections={rest} /></div>
        {content.faq?.length ? (
          <Container>
            <Faq
              id={faqSection?.id ?? "faq"}
              title={faqSection?.title ?? chrome.questions}
              lede={faqSection?.body}
              items={content.faq}
            />
          </Container>
        ) : null}
        <Section id="back" title={chrome.backTitle} band>
          <a href="/#timer" className="btn btn-primary">{content.ctas[0]?.label ?? chrome.backTitle}</a>
        </Section>
      </main>
      <SiteFooter config={config} language={language} />
    </>
  );
}
