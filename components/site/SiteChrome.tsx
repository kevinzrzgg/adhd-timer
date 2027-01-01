"use client";

import type { SiteConfig } from "@/lib/site-config";
import type { Route } from "@/lib/content";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Container, Footer, Header } from "@/components/Layout";
import { AccountArea } from "@/components/AccountArea";
import { chromeStrings, uiStringsFor } from "@/lib/ui-strings";

export type ChromeProps = { config: SiteConfig; route?: Route; language?: string; currentPath?: string };

type Link = { label: string; href: string };

function NavLinks({ links, current }: { links: Link[]; current?: string }) {
  return links.map((l) => (
    <a key={l.href} href={l.href} className="navlink" aria-current={current && current.replace(/\/$/, "") === l.href.replace(/\/$/, "") ? "page" : undefined}>
      {l.label}
    </a>
  ));
}

function BrandMark() {
  // The mark: a disc with its upper-right quarter drained, the timer itself at three quarters.
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" fill="none">
      <path d="M16 3a13 13 0 1 0 13 13H16Z" fill="var(--accent)" />
      <path d="M18 3a13 13 0 0 1 11 11H18Z" fill="var(--secondary)" />
    </svg>
  );
}

export function SiteHeader({ config, route, language, currentPath }: ChromeProps) {
  const pathname = usePathname();
  const t = chromeStrings(language);
  const brand = config.brandName;
  const all: Link[] = [...(config.nav ?? []), ...(config.navMore ?? [])];
  return (
    <Header
      brand={
        <a href="/" className="brand" aria-label={brand}>
          {config.brandLogo ? <img src={config.brandLogo} alt="" className="brand-logo" /> : <BrandMark />}
          {brand}
        </a>
      }
      links={<NavLinks links={all} current={currentPath ?? pathname} />}
      group={undefined}
      actions={<AccountArea />}
      menuLabel={t.menu}
    />
  );
}

export function SiteFooter({ config, language }: ChromeProps) {
  const t = chromeStrings(language);
  const groups: ReactNode[] = [
    ...(config.footerGroups ?? []).map((g) => (
      <div key={g.title}>
        <p className="foot-title">{g.title}</p>
        {g.links.map((l: Link) => <a key={l.href} href={l.href} className="foot-link">{l.label}</a>)}
      </div>
    )),
    <div key="replies">
      <p className="foot-title">{t.replies}</p>
      {config.contactEmail ? <a href={`mailto:${config.contactEmail}`} className="foot-link">{config.contactEmail}</a> : <a href="/contact/" className="foot-link">{t.contactLink}</a>}
    </div>,
  ];
  return (
    <Footer smallprint={<><span>{config.footerNote}</span></>}>
      {groups}
    </Footer>
  );
}

export function SkipLink({ language }: { language?: string }) {
  return <a className="skip" href="#timer">{chromeStrings(language).skip}</a>;
}

export const siteStrings = uiStringsFor;
