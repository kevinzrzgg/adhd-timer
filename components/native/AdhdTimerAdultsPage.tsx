import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { chromeStrings } from "@/lib/ui-strings";
import { Faq, PageSections, Paragraphs } from "@/components/site/Prose";
import { Container, Section } from "@/components/Layout";

// A guide page (/adhd-timer-for-adults/): a document in the same family as the
// pricing and legal pages — same header, footer, container, type and section
// components. The head opens with the h1 and the hero prose; the sections read
// in content order; the questions close the page and a band returns to the
// tool. All words come from the frozen copy; nothing here rewrites them.
export default function AdhdTimerAdultsPage({ content, config, route }: NativeRouteProps) {
  const language: string | undefined = (route as { language?: string } | undefined)?.language ?? "en";
  const cta = content.ctas?.[0];
  const href = cta?.href === "/" ? "/#timer" : cta?.href ?? "/";
  const ctaLabel = cta?.label ?? chromeStrings(language).backTitle;
  return (
    <>
      <SkipLink language={language} />
      <SiteHeader config={config} language={language} route={route} />
      <main id="main">
        <Section id="guide-head" level={1} className="legal-head">
          <h1>{content.h1}</h1>
          <div className="prose"><Paragraphs text={content.heroText} /></div>
        </Section>
        <div className="home-sections"><PageSections sections={content.sections} /></div>
        {content.faq?.length ? <Container><Faq id="faq" title={chromeStrings(language).questions} items={content.faq} /></Container> : null}
        <Section id="back" title={chromeStrings(language).backTitle} band>
          <a href={href} className="btn btn-primary">{ctaLabel}</a>
        </Section>
      </main>
      <SiteFooter config={config} language={language} />
    </>
  );
}
