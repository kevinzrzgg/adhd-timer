import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { chromeStrings } from "@/lib/ui-strings";
import { Faq, PageSections, Paragraphs } from "@/components/site/Prose";
import { Container, Section } from "@/components/Layout";

// Sales are paused (publicSalesAllowed is false), so no card carries a checkout
// link. Each paid card names its contract price and sends the visitor to the
// free timer, which is the product they can use today.
const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    unit: "to start now",
    note: "No sign-up.",
    features: ["A visual countdown on this device", "Nothing is uploaded"],
    href: "/",
    label: "Start timing free",
    primary: false,
  },
  {
    id: "plus",
    name: "Plus",
    price: "$1",
    unit: "first month, then $5/mo",
    note: "Recommended. First month for new customers only. Yearly is $50, $4.17 a month.",
    features: ["Your length and sound wait on the next visit", "Up to 3 saved setups", "2 devices", "8 weeks of reports"],
    href: "/",
    label: "Start timing free",
    primary: true,
  },
  {
    id: "keep-1",
    name: "Keep 1 setup",
    price: "$9",
    unit: "once",
    note: "Nothing is charged again.",
    features: ["1 saved setup", "1 device", "No renewal"],
    href: "/",
    label: "Start timing free",
    primary: false,
  },
] as const;

const COMPARE: { label: string; free: string; plus: string; keep: string }[] = [
  { label: "Saved setups", free: "0", plus: "3", keep: "1" },
  { label: "Devices", free: "1", plus: "2", keep: "1" },
  { label: "Report weeks", free: "0", plus: "8", keep: "0" },
];

export default function PricingPage({ content, config, route }: NativeRouteProps) {
  const language: string | undefined = (route as { language?: string } | undefined)?.language ?? "en";
  const chrome = chromeStrings(language);
  const [plansSection, comparison, ...rest] = content.sections;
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
                <ul className="plan-list">
                  {p.features.map((f) => (<li key={f}>{f}</li>))}
                </ul>
                <a href={p.href} className={p.primary ? "btn btn-primary" : "btn btn-ghost"}>{p.label}</a>
              </div>
            ))}
          </div>
        </Section>
        <Section id={comparison.id} title={comparison.title}>
          <p className="prose-lede">{comparison.body}</p>
          <div className="tbl-wrap ss-scroll">
            <table className="tbl compare-tbl">
              <caption>Plan limits</caption>
              <thead><tr><th scope="col">Limit</th><th scope="col">Free</th><th scope="col">Plus</th><th scope="col">Keep 1 setup</th></tr></thead>
              <tbody>
                {COMPARE.map((row) => (
                  <tr key={row.label}><th scope="row">{row.label}</th><td>{row.free}</td><td>{row.plus}</td><td>{row.keep}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
        <div className="home-sections"><PageSections sections={rest} /></div>
        {content.faq?.length ? <Container><Faq id="faq" title={chrome.questions} items={content.faq} /></Container> : null}
        <Section id="back" title={chrome.backTitle} band>
          <a href="/#timer" className="btn btn-primary">{content.ctas[0]?.label ?? chrome.backTitle}</a>
        </Section>
      </main>
      <SiteFooter config={config} language={language} />
    </>
  );
}
