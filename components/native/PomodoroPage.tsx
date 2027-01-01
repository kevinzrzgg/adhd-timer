import { PomodoroTimer } from "./PomodoroTimer";
import { PomodoroShell } from "./PomodoroShell";
import type { NativeRouteProps } from "./registry";
import type { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { chromeStrings } from "@/lib/ui-strings";
import { Faq, PageSections } from "@/components/site/Prose";
import { Container, Section, Closing } from "@/components/Layout";

function Cta({ cta }: { cta: PageContent["ctas"][number] }) {
  const href = cta.href === "/pomodoro-timer/" ? "#timer" : cta.href;
  return <a href={href} className={cta.primary ? "btn btn-primary" : "btn-quiet"}>{cta.label}</a>;
}

export default function PomodoroPage({ content, config, route }: NativeRouteProps) {
  const language: string | undefined = (route as { language?: string } | undefined)?.language ?? "en";
  const t = chromeStrings(language);
  return (
    <>
      <SkipLink language={language} />
      <SiteHeader config={config} language={language} route={route} />
      <main id="main">
        <Section id="top" className="home-hero" level={1}>
          <h1>{content.h1}</h1>
          <p className="lead">{content.description || content.heroText}</p>
        </Section>
        <Section id="tool" className="home-tool">
          <PomodoroShell />
          <PomodoroTimer />
        </Section>
        <div className="home-sections">
          <PageSections sections={content.sections} />
        </div>
        {content.faq?.length ? <Container><Faq id="faq" title={t.questions} items={content.faq} /></Container> : null}
        {content.ctas?.[0] ? <Closing id="back" title={t.backTitle} action={<Cta cta={content.ctas[0]} />} /> : null}
      </main>
      <SiteFooter config={config} language={language} />
    </>
  );
}
