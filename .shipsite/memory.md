# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
_(none yet)_

## Lessons
- 2026-12-10 · PageRenderer links components/site/site-styles.ts after the recipe styles and Next never injects app/globals.css, so site-styles.ts wins every conflict: layout fixes (skip link, .tbl padding, --max, .ss-body margin-inlin — why: Turns 8–13: globals-only fixes were silently overridden and findings returned; the .ss-body margin:auto change reproduced the 168px alignment finding, measured at 1440px, and the fix cleared it. (from run_3e2c8ede-fd7)
- 2026-12-10 · 首页渲染量出的问题已写进契约：圆盘用 SVG 平涂扇形（conic-gradient 会被判 design-tell），手机 390 需页眉菜单按钮与 2×2 预设芯片，状态选择器须写成 #timer[data-state=…]。 — why: 渲染 measured_broken 的八项，工程师照文档建，质检照文档量 (from run_1a94416c-a31-design)
