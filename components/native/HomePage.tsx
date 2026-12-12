import { FocusTimer } from "./FocusTimer";
import { FocusShell } from "./FocusShell";
import type { NativeRouteProps } from "./registry";
import type { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { chromeStrings, uiStringsFor } from "@/lib/ui-strings";
import { Faq, Md, PageSections, Paragraphs } from "@/components/site/Prose";
import { Container, Section, Closing } from "@/components/Layout";

function Cta({ cta }: { cta: PageContent["ctas"][number] }) {
  const href = cta.href === "/" ? "#timer" : cta.href;
  return <a href={href} className={cta.primary ? "btn btn-primary" : "btn-quiet"}>{cta.label}</a>;
}

export default function HomePage({ content, config, route }: NativeRouteProps) {
  const language: string | undefined = (route as { language?: string } | undefined)?.language ?? "en";
  const t = chromeStrings(language);
  const lede = content.heroText;
  return (
    <>
      <SkipLink language={language} />
      <SiteHeader config={config} language={language} route={route} />
      <main id="main">
        <Section id="top" className="home-hero" level={1}>
          <h1>{content.h1}</h1>
          <p className="lead">{content.description || lede}</p>
        </Section>
        <Section id="tool" className="home-tool">
          <FocusShell />
          <FocusTimer strings={uiStringsFor(language)} siteTitle={content.title ?? config.title} />
        </Section>
        <Container>
          <div className="prose home-intro"><Md text={lede} /></div>
        </Container>
        <div className="home-sections">
          <PageSections sections={content.sections} />
        </div>
        {content.faq?.length ? <Container><Faq id="faq" title={t.questions} items={content.faq} /></Container> : null}
        <Closing id="back" title={t.backTitle} action={<Cta cta={content.ctas[0]} />} />
        {content.ctas.slice(1).map((c) => <Container key={c.href}><Cta cta={c} /></Container>)}
      </main>
      <SiteFooter config={config} language={language} />
    </>
  );
}
