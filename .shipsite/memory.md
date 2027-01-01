# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
- 2027-01-01 · Free-first rule still enforced by run_build_check (free_first_entry_points): while lib/site-config.json has freeFirstLaunch, SiteHeader must NOT mount AccountArea — a mounted AccountArea (data-shipsite-google-login) fail — why: Turn 5 mounted AccountArea for B1/B2 and the build check failed on free_first_entry_points at SiteChrome.tsx:48; mount reverted in turn 6. B1/B2/B3 records hold the production auth-chain evidence (bridge sign_in_ready:true) but the visible entry point waits fo (from run_0f04efca-e17)

## Product decisions
- 2027-01-01 · Free-first is lifted for real: lib/site-config.json no longer carries a freeFirstLaunch record (its reason "accounts_missing" went false when both Google credentials were verified and the bridge connected). Sign-in runs  — why: run_build_check's free_first_entry_points refuses a mounted AccountArea while freeFirstLaunch exists; owner request orq_r1im1njlk3 ("继续吧") and owner decisions 2027-01-01 lifted free-first; /api/auth/config verified sign_in_ready:true on both production hosts ( (from run_a31f39ee-d9f)
- 2027-01-01 · Sign-in lift applied on-site: SiteHeader mounts AccountArea (Sign in / account menu) on every page at 44px targets; freeFirstLaunch record in lib/site-config.json left untouched as an approved-plan record (nothing in cod — why: Owner decision 2027-01-01 lifted free-first (B1/B2 asked 3+ versions); production /api/auth/config returns sign_in_ready:true over the unified bridge and /api/auth/google/start → broker → accounts.google.com 302s with no redirect_uri_mismatch. (from run_0f04efca-e17)
- 2027-01-01 · Free-first launch lifted 2027-01-01: the platform bridge pair SHIPSITE_SIGN_IN_BROKER/KEY is bound on the production Worker (adhd-timer), GOOGLE_CLIENT_ID saved by the owner, adhdtimer.org live — sign-in is enabled via t — why: Owner asked three versions running to enable sign-in (B1/B2); the platform's bridge binding is the connection event that turns sign-in on. (from run_3492827a-fe3)
- 2026-12-30 · Waffo 手续费为每笔 3.9% + 0.50 美元，定价盈亏按此计算，不用 Stripe 费率。 — why: 业主 2026-12-30 明确告知实际支付通道费率，用于判断 Pro 首月是否亏本。 (from dijiang:turn_832aee6cc76a46379900)

## Open issues
- 2027-01-01 · Sign-in (B1/B2) and the Google redirect_uri_missing credential save (B3) stay owner+platform work: the site launches free first (lib/site-config.json freeFirstLaunch, no sign-in/checkout control, no /sign-in or /account  — why: Owner asked three versions running (登录还没开通 / 做完登录上正式站 / redirect_uri_missing 报错) while the free-first rule forbids a repair from enabling sign-in; next run must not re-derive the boundary or redo the wiring. (from run_ea7a03e7-881)
- 2026-12-13 · QA keeps finding: product-readiness: no executable capability surface — why: it blocked 4 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 4×] (from run_e163e582-da0-infra-qa)
- 2026-12-13 · QA keeps finding: product-readiness: the tool route / renders no interactive control at all (measured on the exported page, not on the contract); the exported page must carry a working tool surface a visitor can operate  — why: it blocked 4 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 4×] (from run_e163e582-da0-infra-qa)

## Lessons
- 2026-12-13 · 首页质检反复失败的根因已定位：components/native/FocusShell.tsx 写好了服务端渲染的计时界面（id="timer"、模式切换、5/15/25/45 预设、分钟输入、Start 按钮），但 HomePage/AboutPage 只渲染 "use client" 的 FocusTimer，没有任何地方引用 FocusShell，客户端组件被静态导出剔除，导致导出页 / 完全没有可操作控件。修法：在 HomePa — why: 下一轮修复可直接照此执行，不必重新排查；此前多轮自动修复都停在同一个问题上。 (from dijiang:turn_26d125096da54d598b7c)
- 2026-12-12 · 首页圆盘在手机上必须排在分、秒、间隔和开始键之后，否则 240px 圆盘会把开始键顶出 844 屏的上半。运行态圆盘要带 progressbar，读数每秒更新，不能停在开始时的时长。下拉箭头用内联 SVG，conic-gradient 和 CSS 渐变都会被判 design-tell。 — why: run_1a94416c 的记忆加上本轮渲染 measured_broken 三项。 (from run_56e7b0c6-996-design)
- 2026-12-12 · The build check's local D1 never runs migrations/, so /api/_site/events and /api/conversion-proof must CREATE TABLE IF NOT EXISTS shipsite_events before insert or count, or the beacon returns 503. — why: tool-smoke failed with storage_unavailable until events.mjs and proof.mjs created the table on first use. (from run_da0cdb3e-4da)
- 2026-12-10 · PageRenderer links components/site/site-styles.ts after the recipe styles and Next never injects app/globals.css, so site-styles.ts wins every conflict: layout fixes (skip link, .tbl padding, --max, .ss-body margin-inlin — why: Turns 8–13: globals-only fixes were silently overridden and findings returned; the .ss-body margin:auto change reproduced the 168px alignment finding, measured at 1440px, and the fix cleared it. (from run_3e2c8ede-fd7)
- 2026-12-10 · 首页渲染量出的问题已写进契约：圆盘用 SVG 平涂扇形（conic-gradient 会被判 design-tell），手机 390 需页眉菜单按钮与 2×2 预设芯片，状态选择器须写成 #timer[data-state=…]。 — why: 渲染 measured_broken 的八项，工程师照文档建，质检照文档量 (from run_1a94416c-a31-design)
