import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { chromeStrings } from "@/lib/ui-strings";
import { Faq, PageSections, Paragraphs } from "@/components/site/Prose";
import { Container, Section } from "@/components/Layout";

// The adults' guide: the same chrome, type and section family as the legal and
// pricing pages — h1 with the lede, the sections in content order (the copy's
// own cards where it lists), questions, then the way back to the tool. Pure
// content: no pricing, no sign-in, no upload.
export default function GuidePage({ content, config, route }: NativeRouteProps) {
  const language: string | undefined = (route as { language?: string } | undefined)?.language ?? "en";
  const chrome = chromeStrings(language);
  const primary = content.ctas?.[0];
  const secondary = content.ctas?.[1];
  return (
    <>
      <SkipLink language={language} />
      <SiteHeader config={config} language={language} route={route} />
      <main id="main">
        <Section id="doc" level={1} className="legal-head">
          <h1>{content.h1}</h1>
          <div className="prose"><Paragraphs text={content.heroText} /></div>
        </Section>
        <div className="home-sections"><PageSections sections={content.sections} /></div>
        {content.faq?.length ? (
          <Container>
            <Faq id="faq" title={chrome.questions} items={content.faq} />
          </Container>
        ) : null}
        <Section id="back" title={chrome.backTitle} band>
          <a href={primary?.href ?? "/#timer"} className="btn btn-primary">{primary?.label ?? chrome.backTitle}</a>
          {secondary ? <a href={secondary.href} className="btn btn-ghost">{secondary.label}</a> : null}
        </Section>
      </main>
      <SiteFooter config={config} language={language} />
    </>
  );
}
