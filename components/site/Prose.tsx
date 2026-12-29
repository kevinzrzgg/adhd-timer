import { Fragment, type ReactNode } from "react";
import type { PageContent, PageSection } from "@/lib/content";

// Inline copy: [link](href) and **bold**, nothing else. The words stay the approved copy's.

const INLINE = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;

export function Md({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    if (m[1]) out.push(<a key={at} href={m[2]}>{m[1]}</a>);
    else out.push(<strong key={at}>{m[3]}</strong>);
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

/** A section's body: paragraphs split on blank lines. */
export function Paragraphs({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n\s*\n/).filter(Boolean).map((p, i) => (
        <p key={i}><Md text={p.trim()} /></p>
      ))}
    </>
  );
}

function DataTable({ table }: { table: NonNullable<PageSection["table"]> }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead><tr>{table.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>
          {table.rows.map((r, i) => (
            <tr key={i}>{r.cells.map((cell, j) => <td key={j}><Md text={cell} /></td>)}</tr>
          ))}
        </tbody>
      </table>
      {table.lastCheckedAt ? <p className="small muted tbl-date"><time dateTime={table.lastCheckedAt}>{new Date(table.lastCheckedAt).toISOString().slice(0, 10)}</time></p> : null}
    </div>
  );
}

function SectionBody({ section }: { section: PageSection }) {
  const s = section;
  return (
    <>
      {s.body ? <div className="prose"><Paragraphs text={s.body} /></div> : null}
      {s.steps ? (
        <ol className="plain-steps">
          {s.steps.map((st) => (
            <li key={st.title}>
              <strong>{st.title}</strong>
              <div className="prose"><Paragraphs text={st.body} /></div>
            </li>
          ))}
        </ol>
      ) : s.items ? (
        <div className="para-grid">
          {s.items.map((it) => (
            <div className="para-card" key={it.title}>
              <h3>{it.title}</h3>
              <div className="prose"><Paragraphs text={it.body} /></div>
            </div>
          ))}
        </div>
      ) : null}
      {s.image ? (
        <figure className="fig">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.image.src} alt={s.image.alt} loading="lazy" />
          {s.image.caption ? <figcaption>{s.image.caption}</figcaption> : null}
        </figure>
      ) : null}
      {s.table ? <DataTable table={s.table} /> : null}
    </>
  );
}

/**
 * The page's sections, in content order. A section with items followed by one with steps shares a row
 * (items 7, steps 5); every other section is one Section from the layout primitives.
 */
export function PageSections({ sections, startTitle }: { sections: PageContent["sections"]; startTitle?: ReactNode }) {
  const used = new Set<string>();
  return (
    <>
      {sections.map((s, i) => {
        if (used.has(s.id)) return null;
        const next = sections[i + 1];
        if (s.items && next?.steps && !s.table && !s.image && !next.table && !next.image) {
          used.add(next.id);
          return (
            <div className="two-col" key={s.id}>
              <section id={s.id} aria-labelledby={`${s.id}-title`} className="stack">
                <h2 id={`${s.id}-title`}>{startTitle ?? s.title}</h2>
                <SectionBody section={s} />
              </section>
              <section id={next.id} aria-labelledby={`${next.id}-title`} className="stack">
                <h2 id={`${next.id}-title`}>{next.title}</h2>
                <SectionBody section={next} />
              </section>
            </div>
          );
        }
        return (
          <section id={s.id} aria-labelledby={`${s.id}-title`} className="stack" key={s.id}>
            <h2 id={`${s.id}-title`}>{s.title}</h2>
            <SectionBody section={s} />
          </section>
        );
      })}
    </>
  );
}

/** The question rows, without a section or heading of their own: for use under a page's own heading. */
export function FaqItems({ items }: { items: { question: string; answer: string }[] }) {
  return (
    <>
      {items.map((q) => (
        <Fragment key={q.question}>
          <h3 className="faq-q">{q.question}</h3>
          <div className="prose faq-a"><Md text={q.answer} /></div>
        </Fragment>
      ))}
    </>
  );
}

/** Questions: question in body-bold, answer in reading text, no boxes. */
export function Faq({ items, id, title }: { items: { question: string; answer: string }[]; id: string; title: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="stack faq-plain">
      <h2 id={`${id}-title`}>{title}</h2>
      <FaqItems items={items} />
    </section>
  );
}
