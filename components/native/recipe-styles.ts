// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#1c2328;--surface:#273036;--text:#f4f1ea;--accent:#f5d90a;--secondary:#d7e7ea;--on-accent:#1a1708;--line:#3c474e;--radius:14px}html{background:var(--background);color:var(--text)}body{font-family:\"Lexend\",system-ui,sans-serif;font-size:18px;line-height:1.65;font-variant-numeric:tabular-nums}h1,h2,h3{font-family:\"Atkinson Hyperlegible\",Georgia,serif;font-weight:600;letter-spacing:0;text-wrap:balance}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid var(--accent);outline-offset:3px}@media (prefers-reduced-motion:reduce){#timer [data-disc]{transition:none}}";
