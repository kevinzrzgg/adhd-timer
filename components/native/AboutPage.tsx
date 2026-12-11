import type { NativeRouteProps } from "./registry";
import { PageView } from "./PageView";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { chromeStrings, uiStringsFor } from "@/lib/ui-strings";
import { PageSections, Paragraphs } from "@/components/site/Prose";
import { Container, Section } from "@/components/Layout";
import { FocusTimer } from "./FocusTimer";

// About: the timer itself runs on this page too (the visitor who wants to see the disc
// works here), then how it works, what it leaves out, who runs it.
export default function AboutPage({ content, config, route }: NativeRouteProps) {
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
          <div id="timer" data-timer-page="about">
            <FocusTimer strings={uiStringsFor(language)} siteTitle={content.title ?? config.title} />
          </div>
        </Container>
        <div className="home-sections"><PageSections sections={content.sections} /></div>
        <Section id="back" title={chrome.backTitle} band>
          <a href="/#timer" className="btn btn-primary">{content.ctas[0]?.label ?? chrome.backTitle}</a>
        </Section>
      </main>
      <SiteFooter config={config} language={language} />
    </>
  );
}
