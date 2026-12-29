import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { chromeStrings } from "@/lib/ui-strings";
import { FaqItems, PageSections, Paragraphs } from "@/components/site/Prose";
import { Container, Section } from "@/components/Layout";
import { OfferProof } from "./OfferProof";

// Pricing: three plan cards (Free, Pro monthly, Pro yearly) with the contract's numbers,
// the comparison table, then the billing FAQ. Pro's card leads with the $1 first month.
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
    note: "For new customers only. Cancel anytime.",
    features: [
      "Your presets and history follow you across up to 5 devices",
      "Keep up to 50 presets instead of 5",
      "Look back over 12 months of focus, not 7 days",
    ],
    primary: true,
  },
  {
    id: "pro-annual",
    name: "Pro",
    price: "$24",
    unit: "a year",
    note: "Two months free compared with paying monthly.",
    features: [
      "Everything in Pro monthly",
      "$24 billed once a year ($2 a month)",
    ],
    primary: false,
  },
] as const;

const COMPARE: { label: string; free: string; pro: string }[] = [
  { label: "Timers, cycles, sounds, styles", free: "All of them", pro: "All of them" },
  { label: "Account required", free: "No", pro: "Yes, sign-in" },
  { label: "Saved presets", free: "5, on this device", pro: "50, synced" },
  { label: "Focus history", free: "7 days, on this device", pro: "12 months, synced" },
  { label: "Devices", free: "1", pro: "5" },
];

export default function PricingPage({ content, config, route }: NativeRouteProps) {
  const language: string | undefined = (route as { language?: string } | undefined)?.language ?? "en";
  const chrome = chromeStrings(language);
  const [plansSection, comparison, ...rest] = content.sections;
  // The approved billing-questions section carries the heading and lead; the questions render
  // beneath it under one #faq anchor (a second id="faq" section is an a11y failure).
  const faqSection = rest.find((s) => s.id === "faq");
  const middle = faqSection ? rest.filter((s) => s.id !== "faq") : rest;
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
              <thead><tr><th scope="col">What you get</th><th scope="col">Free</th><th scope="col">Pro</th></tr></thead>
              <tbody>
                {COMPARE.map((row) => (
                  <tr key={row.label}><th scope="row">{row.label}</th><td>{row.free}</td><td>{row.pro}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
        <div className="home-sections"><PageSections sections={middle} /></div>
        {content.faq?.length ? (
          <Container>
            <section id={faqSection?.id ?? "faq"} aria-labelledby={`${faqSection?.id ?? "faq"}-title`} className="stack faq-plain">
              <h2 id={`${faqSection?.id ?? "faq"}-title`}>{faqSection?.title ?? chrome.questions}</h2>
              {faqSection?.body ? <div className="prose"><Paragraphs text={faqSection.body} /></div> : null}
              <FaqItems items={content.faq} />
            </section>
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
