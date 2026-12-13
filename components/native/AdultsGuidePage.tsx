import { Fragment } from "react";
import { FocusTimer } from "./FocusTimer";
import type { NativeRouteProps } from "./registry";
import type { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { chromeStrings, uiStringsFor } from "@/lib/ui-strings";
import { Md, PageSections, Paragraphs } from "@/components/site/Prose";
import { Container, Section, Closing } from "@/components/Layout";

function Cta({ cta }: { cta: PageContent["ctas"][number] }) {
  const href = cta.href === "/" ? "#timer" : cta.href;
  return <a href={href} className={cta.primary ? "btn btn-primary" : "btn-quiet"}>{cta.label}</a>;
}

// Questions as rows that open to their answer, with the copy's own intro body
// above them — the site's Faq pattern plus that one paragraph.
function FaqSection({ title, body, items }: { title: string; body?: string; items: NonNullable<PageContent["faq"]> }) {
  return (
    <section id="faq" aria-labelledby="faq-title" className="stack faq-plain">
      <h2 id="faq-title">{title}</h2>
      {body ? <div className="prose"><Paragraphs text={body} /></div> : null}
      {items.map((q) => (
        <Fragment key={q.question}>
          <h3 className="faq-q">{q.question}</h3>
          <div className="prose faq-a"><Md text={q.answer} /></div>
        </Fragment>
      ))}
    </section>
  );
}

const BEFORE_TOOL = new Set(["why-countdowns-fail", "how-the-disc-works", "start-a-session"]);

// Adults guide: why a plain countdown fails grown-ups, then the tool itself (the
// copy says to run it as you read), then the situations, routines and limits.
export default function AdultsGuidePage({ content, config, route }: NativeRouteProps) {
  const language: string | undefined = (route as { language?: string } | undefined)?.language ?? "en";
  const chrome = chromeStrings(language);
  const sections = content.sections ?? [];
  const faqSection = sections.find((s) => s.id === "faq");
  const before = sections.filter((s) => BEFORE_TOOL.has(s.id));
  const after = sections.filter((s) => !BEFORE_TOOL.has(s.id) && s.id !== "faq");
  return (
    <>
      <SkipLink language={language} />
      <SiteHeader config={config} language={language} route={route} />
      <main id="main">
        <Section id="doc" level={1} className="legal-head">
          <h1>{content.h1}</h1>
          <div className="prose"><Paragraphs text={content.heroText} /></div>
        </Section>
        <div className="home-sections"><PageSections sections={before} /></div>
        <Container>
          <div id="timer" data-timer-page="adults-guide">
            <FocusTimer strings={uiStringsFor(language)} siteTitle={content.title ?? config.title} />
          </div>
        </Container>
        <div className="home-sections"><PageSections sections={after} /></div>
        {faqSection ? (
          <Container>
            <FaqSection title={faqSection.title} body={faqSection.body} items={content.faq ?? []} />
          </Container>
        ) : null}
        <Closing id="back" title={chrome.backTitle} action={<Cta cta={content.ctas[0]} />} />
        {content.ctas.slice(1).map((c) => <Container key={c.href}><Cta cta={c} /></Container>)}
      </main>
      <SiteFooter config={config} language={language} />
    </>
  );
}
