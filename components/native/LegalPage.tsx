import type { NativeRouteProps } from "./registry";
import { PageView } from "./PageView";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { chromeStrings } from "@/lib/ui-strings";
import { Faq, PageSections, Paragraphs } from "@/components/site/Prose";
import { Container, Section } from "@/components/Layout";

// A legal page (privacy, terms, cookies, refund): a document. Its first section opens as the lede under the h1,
// the rest read in one column the width of the container's measure; a short way into the tool closes it.
export default function LegalPage({ content, config, route }: NativeRouteProps) {
  const language: string | undefined = (route as { language?: string } | undefined)?.language ?? "en";
  const [first, ...rest] = content.sections;
  const href = content.ctas?.[0]?.href ?? "/";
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
        <Section id={first.id}>
          <h2>{first.title}</h2>
          <div className="prose"><Paragraphs text={first.body} /></div>
        </Section>
        <div className="home-sections"><PageSections sections={rest} /></div>
        {content.faq?.length ? <Container><Faq id="faq" title={chromeStrings(language).questions} items={content.faq} /></Container> : null}
        <Section id="back" title={chromeStrings(language).backTitle} band>
          <a href={href === "/" ? "/#timer" : href} className="btn btn-primary">{content.ctas?.[0]?.label ?? chromeStrings(language).backTitle}</a>
        </Section>
      </main>
      <SiteFooter config={config} language={language} />
    </>
  );
}
