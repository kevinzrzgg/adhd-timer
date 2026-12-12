// The site's own look beyond the recipe: the chrome, reading sections, the home's first screen.
// PageRenderer links recipeStyles in every page's head, so this string joins it there.
export const siteStyles: string = `
:root{--measure:72ch;--gap:96px;--pad:24px;--max:1200px}
a{color:var(--accent)}
.skip{--accent-text:#0b2447;position:fixed;inset-inline-start:16px;top:-80px;z-index:100;min-height:44px;display:inline-flex;align-items:center;padding:12px 16px;background:var(--secondary);color:var(--accent-text);border-radius:var(--radius-control);font-weight:600;text-decoration:none}
.skip:focus{top:12px}
main{display:block}
h1{font-size:clamp(30px,4.4vw,54px);line-height:1.08;letter-spacing:-.01em;margin:0 0 12px}
h2{font-size:clamp(23px,2.4vw,32px);line-height:1.2;margin:0 0 12px}
h3{font-size:19px;line-height:1.3;margin:0 0 6px}
.lead{font-size:clamp(17px,1.5vw,21px);line-height:1.5;color:var(--muted);margin:0;max-width:58ch}
.muted,.small{color:var(--muted)}
.small{font-size:14px}
.ss-header{background:var(--surface-2);border-bottom:1px solid rgba(255,255,255,.08)}
.ss-header-row{min-height:64px;display:flex;align-items:center;gap:32px}
.brand{display:inline-flex;align-items:center;gap:10px;color:var(--text);text-decoration:none;font-weight:600;font-size:19px;letter-spacing:.01em}
.brand svg{width:28px;height:28px}
.ss-header-nav{display:flex;align-items:center;gap:28px;margin-left:auto}
.navlink{color:var(--text);text-decoration:none;font-size:16px;padding:20px 0;display:inline-block}
.navlink:hover{color:var(--accent)}
.navlink[aria-current=page]{color:var(--accent);text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:8px}
.ss-header-actions{display:flex;align-items:center;gap:16px;margin-left:auto}
.ss-header-nav+.ss-header-actions{margin-left:0}
.ss-header-actions a,.ss-header-actions button{color:var(--text);text-decoration:none;border:2px solid var(--muted);border-radius:var(--radius-sm);padding:0 16px;min-height:44px;display:inline-flex;align-items:center;background:transparent;font-size:15px}
.ss-header-actions a:hover,.ss-header-actions button:hover{border-color:var(--accent);color:var(--accent)}
.ss-header-menu{display:none}
.ss-header-menu summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:center;width:48px;height:48px;border:2px solid var(--muted);border-radius:var(--radius-sm);color:var(--text)}
.ss-header-menu summary::-webkit-details-marker{display:none}
.ss-header-drawer{display:flex;flex-direction:column;padding:8px 20px 20px}
.ss-header-drawer a{color:var(--text);text-decoration:none;padding:14px 0;font-size:18px;border-bottom:1px solid rgba(255,255,255,.08)}
.ss-footer{background:var(--surface-2);margin-top:var(--gap);padding:56px 0 32px}
.ss-footer-columns{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:32px}
.foot-title{font-family:var(--heading);font-size:19px;margin:0 0 14px}
.foot-link{display:block;color:var(--text);text-decoration:none;padding:6px 0;font-size:16px;overflow-wrap:anywhere}
.foot-link:hover{color:var(--accent);text-decoration:underline}
.ss-footer-small{margin-top:44px;padding-top:24px;border-top:1px solid rgba(255,255,255,.1);color:var(--muted);font-size:14px;max-width:var(--measure)}
.ss-section{padding:var(--gap) 0}
.ss-section:first-child{padding-top:56px}
.ss-band{background:var(--surface);border-radius:var(--radius)}
.ss-head{margin-bottom:32px}
.ss-head h1,.ss-head h2{max-width:22ch}
.ss-flow{display:flex;flex-direction:column;gap:24px;min-width:0}
.ss-body{max-width:var(--max);margin-inline:0}
.ss-body[data-aside]{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:64px}
.prose{max-width:var(--measure);font-size:17px}
.prose p{margin:0 0 16px}
.prose a{text-decoration-thickness:2px;text-underline-offset:3px}
.prose strong{color:var(--secondary)}
.prose ul,.prose ol{padding-left:22px;margin:0 0 16px}
.prose li{margin-bottom:6px}
.stack{width:min(100% - 2*var(--pad),var(--max));margin:0 auto;padding:calc(var(--gap)/2) 0}
.stack h2{max-width:24ch}
.faq-plain{margin-inline:0}
.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:calc(var(--gap)/2);width:min(100% - 2*var(--pad),var(--max));margin:0 auto}
.two-col .stack{width:auto;padding:calc(var(--gap)/2) 0}
.para-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px;margin:8px 0 16px}
.para-card{background:var(--surface);border-radius:var(--radius);padding:24px}
.para-card .prose{font-size:16px}
.plain-steps{list-style:none;padding:0;margin:0;counter-reset:st}
.plain-steps li{counter-increment:st;position:relative;padding:0 0 24px 48px}
.plain-steps li::before{content:counter(st);position:absolute;left:0;top:0;width:32px;height:32px;border-radius:50%;background:var(--secondary);color:var(--accent-text);font-weight:600;display:grid;place-items:center;font-size:15px}
.plain-steps li .prose{font-size:16px}
.faq-q{margin:28px 0 6px;font-family:var(--font);font-weight:600;font-size:18px}
.faq-a{font-size:16px}
.tbl-wrap{overflow-x:auto;margin:8px 0 16px}
.tbl{border-collapse:collapse;width:100%;min-width:520px;font-size:16px;font-variant-numeric:tabular-nums}
.tbl caption{text-align:left;color:var(--muted);padding:0 0 10px}
.tbl th,.tbl td{text-align:left;padding:14px 18px 14px 0;border-bottom:1px solid rgba(255,255,255,.12);vertical-align:top}
.tbl th{font-family:var(--font);font-weight:600;color:var(--secondary);font-size:15px}
.fig{margin:24px 0}
.fig img{display:block;width:100%;height:auto;border-radius:var(--radius);max-width:880px}
.fig figcaption{color:var(--muted);font-size:14px;margin-top:10px;max-width:var(--measure)}
.tbl-date{margin:0}
.home-tool{padding:12px 0 32px;width:min(100% - 32px,760px);margin-inline:auto}
	.home-title{margin:0 0 8px}
	.home-title h1{font-size:clamp(22px,2.4vw,28px);line-height:1.15;margin:0;max-width:28ch}
	.home-intro{margin:8px 0 0}
.home-intro.ss-container,.faq-plain.ss-container{width:100%;max-width:none;margin:0;padding-inline:0}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 26px;font-weight:600;font-size:17px;text-decoration:none;border:2px solid transparent}
.btn-quiet{display:inline-flex;align-items:center;min-height:24px;color:var(--accent);text-decoration:underline;text-underline-offset:4px;font-size:17px}
.btn-quiet:hover{color:var(--secondary)}
.ss-closing{text-align:center}
.ss-closing .ss-head{margin-inline:auto}
.ss-closing .ss-head h2{margin-inline:auto}
.ss-closing-action{display:flex;justify-content:center;flex-wrap:wrap;gap:24px;align-items:center}
.plans-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin:24px 0 8px}
.plan-card{display:flex;flex-direction:column;gap:10px;background:var(--surface);border-radius:var(--radius);padding:26px 24px 24px}
.plan-primary{border:2px solid var(--accent)}
.plan-name{font-family:var(--heading);font-weight:600;font-size:18px}
.plan-price{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px}
.plan-amount{font-size:40px;line-height:1.1;font-weight:700;letter-spacing:-.01em}
.plan-unit{color:var(--muted);font-size:15px}
.plan-note{margin:0;color:var(--muted);font-size:14px}
.plan-proof{display:flex;flex-direction:column;gap:6px}
.plan-terms,.plan-results{margin:0;color:var(--muted);font-size:13px;line-height:1.5}
.plan-terms a{color:var(--accent)}
.plan-list{margin:0;padding-left:22px;display:flex;flex-direction:column;gap:8px}
.plan-list li{font-size:15px;line-height:1.5}
.plan-card .btn{margin-top:auto;width:100%}
.btn-ghost{background:transparent;color:var(--text);border-color:var(--muted)}
.btn-ghost:hover{border-color:var(--accent);color:var(--accent)}
.plan-soon{cursor:default}
.brand-logo{width:28px;height:28px;border-radius:8px;flex:none;object-fit:cover}
@media (max-width:720px){.plans-grid{grid-template-columns:minmax(0,1fr)}.plan-amount{font-size:34px}.plan-card .btn{width:100%}}
.legal-head h1{max-width:22ch}
.legal-head .prose,.home-sections .prose,.contact-form,.legal-page .prose{font-size:19px;color:var(--muted);max-width:65ch;width:100%}
html{scroll-behavior:smooth}
@media (max-width:960px){:root{--gap:64px}.ss-body[data-aside],.two-col{grid-template-columns:1fr}}
@media (max-width:720px){
:root{--gap:48px;--pad:20px}
.ss-header-row{gap:12px;min-height:60px}
.ss-header-nav{display:none}
.ss-header-actions{margin-left:auto;gap:10px}
.ss-header-actions [data-shipsite-account]{display:none!important}
.ss-header-menu{display:block;position:relative;margin-left:auto}
.ss-header-drawer{box-sizing:border-box;max-width:calc(100vw - 40px);position:absolute;right:0;top:calc(100% + 6px);width:min(320px,calc(100vw - 40px));background:var(--surface-2);z-index:40;box-shadow:0 12px 32px rgba(0,0,0,.4);border-radius:0 0 var(--radius) var(--radius)}
.ss-section:first-child{padding-top:32px}
.home-hero{padding:14px 0 0;text-align:left}
.home-hero h1{margin-bottom:8px}
.home-hero h1,.home-hero .lead{margin-inline:0}
.home-hero .lead{font-size:16px}
.home-tool{padding-top:8px}
.legal-head .prose{font-size:17px}
.stack{padding:24px 0}
}
`;
