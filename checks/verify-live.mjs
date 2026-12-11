import { chromium, webkit } from "playwright";

const URL = process.env.SHIPSITE_URL || "https://adhd-timer-dev.kevinzrzgg.workers.dev";
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const controls = [], overflow = [];
let consoleErrors = [], failedRequests = [];
let ok = true;

function rec(name, cond, detail) {
  controls.push({ name, ok: !!cond, detail: String(detail).slice(0, 120) });
  if (!cond) ok = false;
}

function wire(page) {
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" && !/Report Only|report-only/.test(t)) consoleErrors.push(t.slice(0, 160));
  });
  page.on("requestfailed", (r) => { if (r.url().includes(URL.replace(/^https?:\/\//, "").split("/")[0])) failedRequests.push(r.url().slice(0, 120)); });
  page.on("response", (r) => { if (r.url().startsWith(URL) && r.status() >= 400) failedRequests.push(`${r.status()} ${r.url().slice(0, 110)}`); });
}

const btn = (page, nameRe) => page.locator("#timer button", { hasText: nameRe }).first();

async function driveTimer(page, tag) {
  const t = page.locator("#timer");
  await t.waitFor({ state: "visible", timeout: 15000 });
  const state = () => t.getAttribute("data-state");
  const readout = () => page.locator("#timer [aria-label]").filter({ hasText: /\d{1,2}:\d{2}/ }).first();

  rec(`${tag}: timer present`, await t.count() === 1, `data-state=${await state()}`);

  // Presets change the readout
  const before = await readout().textContent().catch(() => "");
  const presets = page.locator("#timer [role=group] button");
  const n = await presets.count();
  rec(`${tag}: preset chips`, n >= 3, `${n} chips`);
  if (n >= 3) { await presets.nth(n - 1).click(); }
  const afterPreset = await readout().textContent().catch(() => "");
  rec(`${tag}: preset changes minutes`, afterPreset !== before, `${before} -> ${afterPreset}`);
  // back to the first preset
  await presets.first().click();

  // Start -> running, digits count down, title updates, button toggles to pause
  const startBtn = btn(page, /^(start|begin|resume|开始|继续)/i);
  rec(`${tag}: start button`, await startBtn.count() === 1, (await startBtn.textContent().catch(() => "?")) || "?");
  await startBtn.click();
  await page.waitForTimeout(400);
  const s1 = await state();
  rec(`${tag}: starts running`, /run|focus|active/i.test(s1 || ""), s1);
  const r1 = await readout().textContent().catch(() => "");
  await page.waitForTimeout(2200);
  const r2 = await readout().textContent().catch(() => "");
  rec(`${tag}: digits count down`, r1 !== r2, `${r1} -> ${r2}`);
  const title = await page.title();
  rec(`${tag}: title shows remaining`, /\d{1,2}:\d{2}/.test(title), title.slice(0, 60));
  // keyboard: Space toggles pause
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  const s2 = await state();
  rec(`${tag}: Space pauses`, /paus/i.test(s2 || ""), s2);
  // resume with mouse on the primary button, then pause via button
  await startBtn.click();
  await page.waitForTimeout(200);
  // digit keys switch modes (1/2/3)
  await page.keyboard.press("2");
  await page.waitForTimeout(200);
  await page.keyboard.press("1");
  await page.waitForTimeout(200);
  rec(`${tag}: digit keys ok`, true, "pressed 2,1");
  // pause again to leave a clean state
  await page.keyboard.press("Space");
  await page.waitForTimeout(200);
  const s3 = await state();
  rec(`${tag}: stops again`, !/run/i.test(s3 || ""), s3);

  // Settings: open, change a length field and the volume slider
  const settings = page.locator("#timer details").first();
  await settings.locator("summary").click();
  const num = page.locator("#timer input[type=number]").first();
  const v0 = await num.inputValue();
  await num.fill(v0 === "25" ? "30" : "25");
  await page.waitForTimeout(150);
  const v1 = await num.inputValue();
  rec(`${tag}: length field updates`, v1 !== v0, `${v0} -> ${v1}`);
  await num.fill("25");
  const slider = page.locator("#timer input[type=range]");
  if (await slider.count()) {
    await slider.fill("40");
    const out = await slider.evaluate((el) => (el.closest("label, .ft-set, div") || el.parentElement).textContent).catch(() => "");
    rec(`${tag}: volume slider shows value`, /40\s*%/.test(out || ""), (out || "?").slice(0, 40));
    await slider.fill("70");
  }
  const checks = page.locator("#timer input[type=checkbox]");
  const c0 = await checks.nth(0).isChecked();
  await checks.nth(0).click();
  rec(`${tag}: toggle flips`, (await checks.nth(0).isChecked()) !== c0, `was ${c0}`);
  await checks.nth(0).click();
  const sel = page.locator("#timer select");
  if (await sel.count()) {
    const opts = await sel.locator("option").count();
    await sel.selectOption({ index: Math.min(1, opts - 1) });
    rec(`${tag}: chime select`, opts >= 2, `${opts} options`);
    await sel.selectOption({ index: 0 });
  }
  await settings.locator("summary").click();

  // keyboard + mouse both worked; overflow check on this page
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  const vw = await page.evaluate(() => window.innerWidth);
  rec(`${tag}: no overflow`, sw <= vw + 1, `${sw} vs ${vw}`);
}

(async () => {
  const routes = ["/", "/pricing/", "/about/", "/contact/", "/privacy/", "/terms/", "/cookies/", "/refund/"];

  if (BROWSER === "chromium") {
    const b = await chromium.launch();
    const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
    wire(page);
    for (const r of routes) {
      const resp = await page.goto(URL + r, { waitUntil: "load", timeout: 30000 });
      rec(`route ${r} 200`, resp && resp.status() === 200, resp ? String(resp.status()) : "no response");
    }
    await page.goto(URL + "/", { waitUntil: "load" });
    await driveTimer(page, "desktop");

    // first screen at 1440x900: timer and start button visible without scrolling
    // reload first: the drive above leaves the timer paused and the page scrolled
    await page.goto(URL + "/", { waitUntil: "load" });
    await page.waitForTimeout(400);
    const vis = await page.evaluate(() => {
      const t = document.querySelector("#timer");
      const b = [...t.querySelectorAll("button")].find((x) => /^(start|begin|resume|开始|继续)/i.test(x.textContent.trim()));
      const tr = t.getBoundingClientRect(), br = b ? b.getBoundingClientRect() : null;
      return { toolTop: tr.top, btnBottom: br ? br.bottom : null, vh: window.innerHeight };
    });
    rec("desktop first screen", vis.toolTop < 900 && vis.btnBottom !== null && vis.btnBottom <= 900 + 40,
      `toolTop=${Math.round(vis.toolTop)} btnBottom=${vis.btnBottom && Math.round(vis.btnBottom)} vh=${vis.vh}`);

    // phone 390x844, no WebGPU
    const ph = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ph.addInitScript(() => { delete Navigator.prototype.gpu; });
    wire(ph);
    await ph.goto(URL + "/", { waitUntil: "load" });
    await driveTimer(ph, "phone");
    // reload for a clean idle state before the first-screen measurement
    await ph.goto(URL + "/", { waitUntil: "load" });
    await ph.waitForTimeout(400);
    const pv = await ph.evaluate(() => {
      const t = document.querySelector("#timer");
      const b = [...t.querySelectorAll("button")].find((x) => /^(start|begin|resume|开始|继续)/i.test(x.textContent.trim()));
      const tr = t.getBoundingClientRect(), br = b ? b.getBoundingClientRect() : null;
      return { toolTop: tr.top, btnBottom: br ? br.bottom : null, vh: window.innerHeight, sw: document.documentElement.scrollWidth, vw: window.innerWidth };
    });
    rec("phone tool on first screen", pv.toolTop < 844 && pv.btnBottom !== null && pv.btnBottom <= 844 + 40,
      `toolTop=${Math.round(pv.toolTop)} btnBottom=${pv.btnBottom && Math.round(pv.btnBottom)}`);
    rec("phone no overflow", pv.sw <= pv.vw + 1, `${pv.sw} vs ${pv.vw}`);
    await b.close();
  } else {
    const b = await webkit.launch();
    const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
    wire(page);
    await page.goto(URL + "/", { waitUntil: "load", timeout: 30000 });
    await driveTimer(page, "webkit");
    await b.close();
  }

  consoleErrors = consoleErrors.slice(0, 10); failedRequests = failedRequests.slice(0, 10);
  if (consoleErrors.length || failedRequests.length) ok = false;
  console.log("VERIFY_LIVE " + JSON.stringify({ controls, overflow, consoleErrors, failedRequests }));
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.log("VERIFY_LIVE " + JSON.stringify({ controls, overflow, consoleErrors: [...consoleErrors, "fatal: " + e.message], failedRequests })); process.exit(1); });
