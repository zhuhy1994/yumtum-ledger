#!/usr/bin/env node
// One command for the browser suites, in headless Chrome (no dependencies: Node 22+ and Google Chrome). Each suite gets a fresh page
// with its own clock, data and screen. Which to run for which change: .audit/groups.mjs
//   node .audit/run.mjs quick              after any change, about a minute
//   node .audit/run.mjs --changed          what your changes need (against main, or --changed <branch>), and which phone runs to add
//   node .audit/run.mjs add saving ui99    areas and suites, in any mix
//   node .audit/run.mjs --all              everything, before a release (as does no name at all)
//   On the Mac, more than a few suites are shared between 4 Chromes; --one keeps them in one
//   node .audit/run.mjs --script path/to/scenario.js [--query "seed=seed-live.json&now=2026-11-01"] [--w 390 --h 844] [--dark] [--touch]
// A script is evaluated in the page and may be an async IIFE returning JSON text or any value. window.__touch(...) and
// window.__scroll(...) send real input through Chrome (see below). Uncaught page errors and console errors are always reported.
//   node .audit/run.mjs --webkit [suite...]   the same suites in the booted iOS Simulator's Safari (real WebKit, real phone size);
//     each page posts its result back here. No real-touch input there: tests that need it check window.__touch.
// iOS keyboard and frame behaviour still needs hands on the simulator (.audit/frame.html).
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, rmSync, existsSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, extname, resolve, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { AREAS, expand, changed } from "./groups.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Chrome: CHROME=/path/to/chrome if it's set, else the usual places on a Mac, Windows or Linux
const CHROME = process.env.CHROME || ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ...["PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"].filter((k) => process.env[k]).map((k) => join(process.env[k], "Google", "Chrome", "Application", "chrome.exe")),
  "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/snap/bin/chromium"].find((f) => existsSync(f));
const LIVE = "seed=seed-live.json", PHONE = { w: 390, h: 844 }, DESK = { w: 1000, h: 900 };
// each suite's fixture: which data, which screen. (The calendar day comes from fake-db.js: ?now= or its defaults.)
const SUITES = {
  ui: { file: "tests/ui.test.js", w: 480, h: 900 },
  ui75: { file: "tests/ui75.test.js", ...DESK },
  ui8: { file: "tests/ui8.test.js", ...DESK },
  ui8b: { file: "tests/ui8b.test.js", ...DESK },
  ui9: { file: "tests/ui9.test.js", ...DESK },
  ui95: { file: "tests/ui95.test.js", query: LIVE, ...PHONE },
  ui99: { file: "tests/ui99.test.js", query: LIVE, ...PHONE },
  e2e: { file: "tests/e2e.test.js", query: LIVE, ...PHONE, touch: true },
  h2: { file: "tests/h2.test.js", query: "seed=seed-rc.json&now=2026-11-28", ...PHONE },
  "design-light": { file: "tests/design.test.js", ...PHONE },
  "design-dark": { file: "tests/design.test.js", ...PHONE, dark: true },
  h3: { file: "tests/h3.test.js", query: "seed=seed-rc.json&now=2026-11-28", ...PHONE },
  "sheet-402": { file: "tests/sheet.test.js", query: LIVE + "&now=2026-11-08", w: 402, h: 760, touch: true },
  "sheet-840": { file: "tests/sheet.test.js", query: LIVE + "&now=2026-11-08", w: 440, h: 840, touch: true },
  h4: { file: "tests/h4.test.js", query: "seed=seed-rc.json&now=2026-11-28", ...PHONE },
  "layout-320": { file: "tests/layout.test.js", query: LIVE, w: 320, h: 700 },
  "layout-402": { file: "tests/layout.test.js", query: LIVE, w: 402, h: 874 },
  h5: { file: "tests/h5.test.js", query: "seed=seed-rc.json&now=2026-11-28", ...PHONE, touch: true },
  "regress-future-trend": { file: "tests/hunt-entries-future-trend.js", query: LIVE + "&now=2026-11-14", w: 402, h: 874, kind: "regress" },
  "regress-ghost-person": { file: "tests/hunt-entries-ghost-person.js", query: LIVE + "&now=2026-11-14", w: 402, h: 874, kind: "regress" },
  "regress-sort-week": { file: "tests/hunt-entries-sort-week.js", query: LIVE + "&now=2026-11-14", w: 402, h: 874, kind: "regress" },
  "regress-travel-flag": { file: "tests/hunt-entries-travel-flag.js", query: LIVE + "&now=2026-11-14", w: 402, h: 874, kind: "regress" },
  "regress-trip-avg": { file: "tests/hunt-entries-trip-avg.js", query: LIVE + "&now=2026-11-14", w: 402, h: 874, kind: "regress" },
  "regress-unsorted-note": { file: "tests/hunt-entries-unsorted-note.js", query: LIVE + "&now=2026-11-14", w: 402, h: 874, kind: "regress" },
  h6: { file: "tests/h6.test.js", query: "seed=seed-rc.json&now=2026-11-28", ...PHONE, touch: true },
  "v113-320": { file: "tests/v113.test.js", query: LIVE + "&now=2026-11-10", w: 320, h: 700 },
  "v113-402": { file: "tests/v113.test.js", query: LIVE + "&now=2026-11-10", w: 402, h: 874 },
  h1: { file: "tests/h1.test.js", query: "seed=seed-rc.json&now=2026-11-28", ...PHONE },
  "v115-320": { file: "tests/v115.test.js", query: "seed=seed-v115.json&now=2026-11-10", w: 320, h: 700, touch: true },
  "v115-402": { file: "tests/v115.test.js", query: "seed=seed-v115.json&now=2026-11-10", w: 402, h: 874, touch: true },
  "v116-320": { file: "tests/v116.test.js", query: "seed=seed-v116.json&now=2026-11-10", w: 320, h: 700, touch: true },
  "v116-402": { file: "tests/v116.test.js", query: "seed=seed-v116.json&now=2026-11-10", w: 402, h: 874, touch: true },
  "v117-320": { file: "tests/v117.test.js", query: "seed=seed-v117.json&now=2026-11-11", w: 320, h: 700, touch: true },
  "v117-402": { file: "tests/v117.test.js", query: "seed=seed-v117.json&now=2026-11-11", w: 402, h: 874, touch: true },
  "v12-320": { file: "tests/v12.test.js", query: "seed=seed-v12.json&now=2026-11-12", w: 320, h: 700, touch: true },
  "v12-402": { file: "tests/v12.test.js", query: "seed=seed-v12.json&now=2026-11-12", w: 402, h: 874, touch: true },
  "v125-320": { file: "tests/v125.test.js", query: "seed=seed-v125.json&now=2026-11-12", w: 320, h: 700, touch: true },
  "v125-402": { file: "tests/v125.test.js", query: "seed=seed-v125.json&now=2026-11-12", w: 402, h: 874, touch: true },
  "v126-402": { file: "tests/v126.test.js", query: "seed=seed-rc.json&now=2026-11-13", w: 402, h: 874, touch: true },
  moved: { file: "tests/moved.test.js", page: "index-moved.html", query: "seed=seed-rc.json&now=2026-11-13", w: 402, h: 874, touch: true },
  // V14: the web suites run on the test copy of the whole site (.audit/site/), so shots/, favicon.svg and demo/ resolve as live
  "web-visitor": { file: "tests/web.test.js", page: "site/index.html", query: "web=1&seed=../seed-rc.json&now=2026-11-13", w: 402, h: 874, touch: true },
  "web-visitor-390": { file: "tests/web.test.js", page: "site/index.html", query: "web=1&seed=../seed-rc.json&now=2026-11-13", w: 390, h: 844, touch: true },
  "web-visitor-320": { file: "tests/web.test.js", page: "site/index.html", query: "web=1&seed=../seed-rc.json&now=2026-11-13", w: 320, h: 700, touch: true },
  "web-visitor-dark": { file: "tests/web.test.js", page: "site/index.html", query: "web=1&seed=../seed-rc.json&now=2026-11-13", w: 390, h: 844, touch: true, dark: true },
  "web-offline": { file: "tests/web.test.js", page: "site/index.html", query: "web=1&seed=../seed-rc.json&now=2026-11-13&fbuser=alex&fbfail=people", w: 390, h: 844, touch: true },
  "web-failed": { file: "tests/web.test.js", page: "site/index.html", query: "web=1&seed=../seed-rc.json&now=2026-11-13&fbuser=alex&fbsignin=fail", w: 390, h: 844, touch: true },
  "web-member": { file: "tests/web.test.js", page: "site/index.html", query: "web=1&seed=../seed-rc.json&now=2026-11-13&fbuser=alex", w: 402, h: 874, touch: true },
  "web-kept": { file: "tests/web.test.js", page: "site/index.html", query: "web=1&seed=../seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1&fblatency=1500", w: 402, h: 874, touch: true },
  "v135-402": { file: "tests/v135.test.js", query: "seed=seed-rc.json&now=2026-11-28", w: 402, h: 874, touch: true },
  "v135-320": { file: "tests/v135.test.js", query: "seed=seed-rc.json&now=2026-11-28", w: 320, h: 700, touch: true },
  "v137-320": { file: "tests/v137.test.js", query: "seed=seed-catrow.json&now=2026-12-10", w: 320, h: 700, touch: true },
  "v137-390": { file: "tests/v137.test.js", query: "seed=seed-catrow.json&now=2026-12-10", w: 390, h: 844, touch: true },
  "v137-402": { file: "tests/v137.test.js", query: "seed=seed-catrow.json&now=2026-12-10", w: 402, h: 874, touch: true },
  "v132-402": { file: "tests/v132.test.js", query: "seed=seed-rc.json&now=2026-11-13", w: 402, h: 874, touch: true },
  "v132-320": { file: "tests/v132.test.js", query: "seed=seed-rc.json&now=2026-11-13", w: 320, h: 700, touch: true },
  "v131-402": { file: "tests/v131.test.js", query: "seed=seed-rc.json&now=2026-11-13", w: 402, h: 874, touch: true },
  "v136-402": { file: "tests/v136.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 402, h: 874, touch: true },
  "v136-320": { file: "tests/v136.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 320, h: 700, touch: true },
  "waiting-402": { file: "tests/waiting.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1&fbkeep=yes", w: 402, h: 874, touch: true },
  "waiting-320": { file: "tests/waiting.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1&fbkeep=no", w: 320, h: 700, touch: true },
  "waiting-held": { file: "tests/waiting.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1&fbkeep=held", w: 390, h: 844, touch: true, dark: true },
  "back": { file: "tests/back.test.js", keys: true, page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 412, h: 834, touch: true },
  "back-welcome": { file: "tests/back.test.js", keys: true, page: "index-web.html", query: "web=1", w: 412, h: 834, touch: true },
  "bubbles-440": { file: "tests/bubbles.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 440, h: 834, touch: true },
  "bubbles-411": { file: "tests/bubbles.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 411, h: 834, touch: true },
  "bubbles-393": { file: "tests/bubbles.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 393, h: 834, touch: true },
  "bubbles-375": { file: "tests/bubbles.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 375, h: 834, touch: true },
  "bubbles-360": { file: "tests/bubbles.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 360, h: 834, touch: true },
  "shell": { file: "tests/shell.test.js", page: "index-web.html", query: "web=1&now=2026-11-13&fbuser=alex&signedin=1", app: true }, // V15: only inside the apps
  "gestures": { file: "tests/gestures.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", phone: true }, // the Android phone only
  "v15": { file: "tests/v15.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 390, h: 844, touch: true }, // V15: small wording fixes
  "keep": { file: "tests/keep.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 390, h: 844, webOnly: true }, // V15: the apps' files, with a pretend phone that loses answers
  "app-files": { file: "tests/app-files.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 390, h: 844, webOnly: true }, // V15: waiting changes that can't be read or written
  "app-signin": { file: "tests/app-signin.test.js", page: "index-web.html", query: "web=1&now=2026-11-13", w: 390, h: 844, webOnly: true }, // V15: what the app says when sign-in doesn't work
  "big-text-316": { file: "tests/big-text.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 316, h: 700, touch: true, webOnly: true }, // V15: the largest text and display Android has
  "big-text-411": { file: "tests/big-text.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 411, h: 890, touch: true, webOnly: true },
  "big-text-some": { file: "tests/big-text.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1&text=1.4", w: 360, h: 740, touch: true, webOnly: true }, // just past where the rows are stacked
  "draft-402": { file: "tests/draft.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 402, h: 874, touch: true, webOnly: true }, // V14.6. Not in the apps: it opens the page in frames, and their files (V15) answer only the main page
  "real-keys": { file: "tests/real-keys.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 440, h: 796, touch: true, keys: true }, // V15: a physical keyboard, so none of the phone's own keys
  "late-keyboard-low": { file: "tests/late-keyboard.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1&low=1", w: 874, h: 330, touch: true, keys: true }, // V14.6: on its side in a browser with its own bars: 70 px left above the keys (measured in Chrome)
  "late-keyboard-side": { file: "tests/late-keyboard.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 874, h: 402, touch: true, keys: true }, // V14.6: the phone on its side
  "late-keyboard": { file: "tests/late-keyboard.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", w: 440, h: 796, touch: true, keys: true },
  "android": { file: "tests/android.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", phone: true },
  "gestures-buttons": { file: "tests/gestures.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", phone: true, nav: "buttons" },
  "keyboard": { file: "tests/keyboard.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", phone: true }, // the Android phone only
  "keyboard-360": { file: "tests/keyboard.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", phone: true, width: 360 }, // a narrow phone
  "keyboard-slow": { file: "tests/keyboard.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", phone: true, slow: 4 }, // V15: a mid-range phone's speed
  "keyboard-buttons": { file: "tests/keyboard.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", phone: true, nav: "buttons" },
  "bubbles-phone-360": { file: "tests/bubbles.test.js", page: "index-web.html", query: "web=1&seed=seed-rc.json&now=2026-11-13&fbuser=alex&signedin=1", phone: true, width: 360 },
  "web-private": { file: "tests/web.test.js", page: "site/index.html", query: "web=1&seed=../seed-rc.json&now=2026-11-13&fbuser=stranger", w: 402, h: 874, touch: true },
  "v126b-402": { file: "tests/v126b.test.js", query: "seed=seed-rc.json&now=2026-12-02", w: 402, h: 874, touch: true },
  "v142-402": { file: "tests/v142.test.js", query: "seed=seed-rc.json&now=2026-11-13", w: 402, h: 874, touch: true },
  "v126-320": { file: "tests/v126.test.js", query: "seed=seed-rc.json&now=2026-11-13", w: 320, h: 700, touch: true },
  "demo-390": { file: "tests/demo.test.js", page: "index-demo.html", query: "", w: 390, h: 844, touch: true },
  "demo-320": { file: "tests/demo.test.js", page: "index-demo.html", query: "", w: 320, h: 700, touch: true },
  "demo-bar-320": { file: "tests/demo-bar.test.js", page: "index-demo.html", query: "", w: 320, h: 700, touch: true },
  "demo-bar-320-dark": { file: "tests/demo-bar.test.js", page: "index-demo.html", query: "", w: 320, h: 700, touch: true, dark: true },
  "demo-bar-360": { file: "tests/demo-bar.test.js", page: "index-demo.html", query: "", w: 360, h: 740, touch: true },
  "demo-bar-360-dark": { file: "tests/demo-bar.test.js", page: "index-demo.html", query: "", w: 360, h: 740, touch: true, dark: true },
  "demo-bar-440": { file: "tests/demo-bar.test.js", page: "index-demo.html", query: "", w: 440, h: 956, touch: true },
  "demo-bar-440-dark": { file: "tests/demo-bar.test.js", page: "index-demo.html", query: "", w: 440, h: 956, touch: true, dark: true }, // V15: the demo's bar and its credit
  accuracy: { file: ".audit/testcases.js", ...DESK, kind: "accuracy" },
  "sweep-light": { file: ".audit/sweep-v5.js", w: 320, h: 700, kind: "sweep" },
  "sweep-dark": { file: ".audit/sweep-v5.js", w: 320, h: 700, dark: true, kind: "sweep" },
};

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml" };
const posted = { wait: null };
const AUTORUN = (file) => `<script>(() => { const errs = []; addEventListener("error", (e) => errs.push("uncaught: " + e.message));
  addEventListener("load", () => setTimeout(async () => { let value, crash;
    try { value = await (0, eval)(await (await fetch("/${file}?" + Date.now())).text()); } catch (e) { crash = String(e && e.stack || e); }
    fetch("/__result", { method: "POST", body: JSON.stringify({ value, crash, errs }) }); }, 300)); })();</script>`;
const startServer = (host = "127.0.0.1") => new Promise((ok) => {
  const srv = createServer((req, res) => {
    if (req.url === "/__result") { let b = ""; req.on("data", (c) => { b += c; }); req.on("end", () => { res.end("ok"); if (posted.wait) posted.wait(JSON.parse(b)); }); return; }
    const auto = new URL(req.url, "http://x").searchParams.get("autorun");
    const autoPage = auto && ["index-db.html", "index-web.html", "index-moved.html", "index-demo.html", "site/index.html"].find((n) => req.url.startsWith("/.audit/" + n));
    if (autoPage) { res.writeHead(200, { "content-type": "text/html", "cache-control": "no-store" }); res.end(readFileSync(join(ROOT, ".audit/" + autoPage), "utf8") + AUTORUN(auto)); return; }
    const p = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[/\\])+/, ""), f = join(ROOT, p);
    if (!f.startsWith(ROOT) || !existsSync(f) || statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": MIME[extname(f)] || "application/octet-stream", "cache-control": "no-store" }); res.end(readFileSync(f));
  }).listen(0, host, () => ok({ srv, port: srv.address().port }));
});
async function startChrome() {
  const dir = mkdtempSync(join(tmpdir(), "ledger-chrome-"));
  if (!CHROME || !existsSync(CHROME)) { console.error("Google Chrome wasn't found" + (process.env.CHROME ? " at " + CHROME : "") + ". Install it, or set CHROME to its full path, then run this again."); process.exit(2); }
  const proc = spawn(CHROME, ["--headless=new", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--no-default-browser-check", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "about:blank"], { stdio: "ignore" });
  const portFile = join(dir, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await new Promise((r) => setTimeout(r, 100));
  const port = +readFileSync(portFile, "utf8").split("\n")[0];
  return { port, stop: () => { proc.kill(); setTimeout(() => { try { rmSync(dir, { recursive: true, force: true }); } catch (e) { /* a later run tidies its own */ } }, 500); } };
}
// V15: the same suites inside YumTum's own app: its page, or its demo. (Suites on the first test page, index-db.html, stay in the browser.)
const inApp = process.argv.includes("--app"), appPage = (pg) => ({ "index-web.html": "index.html", "site/index.html": "index.html", "index-demo.html": "demo/index.html" })[pg];
const APK = join(ROOT, "native/android/app/build/outputs/apk/debug/app-debug.apk"), ON_APP = ["shell", "back", "back-welcome", "gestures", "gestures-buttons", "keyboard", "keyboard-slow", "keyboard-buttons", "android", "bubbles-411", "web-visitor-390", "web-member", "demo-390"];
async function openPage(cport, phone) {
  // Chrome on Android opens no tabs from here: every suite uses the tab it has
  const t = phone ? (await (await fetch(`http://127.0.0.1:${cport}/json/list`)).json()).find((x) => x.type === "page" && (inApp || /^(about:blank|http:\/\/127\.0\.0\.1:)/.test(x.url))) : await (await fetch(`http://127.0.0.1:${cport}/json/new?about:blank`, { method: "PUT" })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0; const wait = new Map(), errs = [], handlers = {};
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && wait.has(d.id)) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w.no(new Error(d.error.message)) : w.ok(d.result); return; }
    if (d.method === "Runtime.exceptionThrown") { const x = d.params.exceptionDetails; errs.push("uncaught: " + ((x.exception && x.exception.description) || x.text).split("\n").slice(0, 3).join(" | ")); }
    if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errs.push("console.error: " + d.params.args.map((a) => a.value ?? a.description).join(" "));
    if (d.method === "Runtime.bindingCalled" && handlers[d.params.name]) handlers[d.params.name](JSON.parse(d.params.payload));
    if (d.method === "Page.loadEventFired" && handlers.load) handlers.load();
  };
  const send = (method, params = {}) => new Promise((ok, no) => { const n = ++id; wait.set(n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params })); });
  await send("Page.enable"); await send("Runtime.enable");
  return { send, errs, handlers, close: async () => { if (phone) { await send("Page.navigate", { url: "about:blank" }); ws.close(); return; } ws.close(); return fetch(`http://127.0.0.1:${cport}/json/close/${t.id}`).catch(() => {}); } };
}
// Real input for scenario scripts: await __touch([[x,y],[x,y]...], ms) drags a finger along the points; a single point taps.
// await __scroll(x, y, dy) scrolls by a real gesture.
async function wireInput(page) {
  const { send, handlers } = page;
  handlers.__input = async ({ id, kind, pts, ms, x, y, dy }) => {
    try {
      if (kind === "double") { // two quick taps on the runner's own clock: a page that's busy can't slow the second finger down
        const go = (type) => send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] }).catch(() => {});
        go("touchStart"); await new Promise((r) => setTimeout(r, 30)); go("touchEnd"); await new Promise((r) => setTimeout(r, ms || 90));
        go("touchStart"); await new Promise((r) => setTimeout(r, 30)); await go("touchEnd");
      } else if (kind === "touch") {
        await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: pts[0][0], y: pts[0][1] }] });
        for (let i = 1; i < pts.length; i++) { await new Promise((r) => setTimeout(r, (ms || 200) / pts.length)); await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: pts[i][0], y: pts[i][1] }] }); }
        await new Promise((r) => setTimeout(r, pts.length === 1 ? 30 : 10));
        await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } else await send("Input.synthesizeScrollGesture", { x, y, yDistance: -dy, speed: 2400, gestureSourceType: "touch" });
    } finally { await send("Runtime.evaluate", { expression: `window.__inputDone(${id})` }); }
  };
  // V14.5: a key press as the browser itself gets it (Escape is also what closes things on a computer)
  handlers.__keyReq = async ({ id, key }) => {
    for (const type of ["rawKeyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key, code: key, windowsVirtualKeyCode: { Escape: 27 }[key] });
    await send("Runtime.evaluate", { expression: `window.__inputDone(${id})` });
  };
  await send("Runtime.addBinding", { name: "__keyReq" });
  handlers.__shotReq = async ({ id, name }) => {
    const r = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(process.env.SHOTS || tmpdir(), name + ".png"), Buffer.from(r.data, "base64"));
    await send("Runtime.evaluate", { expression: `window.__inputDone(${id})` });
  };
  await send("Runtime.addBinding", { name: "__shotReq" });
  await send("Runtime.addBinding", { name: "__input" });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => { let n = 0; const w = new Map();
    window.__inputDone = (i) => { const r = w.get(i); w.delete(i); if (r) r(); };
    const go = (o) => new Promise((r) => { const id = ++n; w.set(id, r); window.__input(JSON.stringify({ id, ...o })); });
    window.__shot = (name) => new Promise((r) => { const id = ++n; w.set(id, r); window.__shotReq(JSON.stringify({ id, name })); });
    window.__key = (key) => new Promise((r) => { const id = ++n; w.set(id, r); window.__keyReq(JSON.stringify({ id, key })); });
    window.__touch = (pts, ms) => go({ kind: "touch", pts, ms }); window.__double = (x, y, ms) => go({ kind: "double", x, y, ms }); window.__scroll = (x, y, dy) => go({ kind: "scroll", x, y, dy }); })();` });
}
// V14.5, on the Android phone only: window.__phone(what) presses the real Back button, or says whether the keyboard is up and
// which app is in front. A test that finds no window.__phone is on a computer or in Safari.
async function wirePhone({ send, handlers }, phone) {
  // V15, in the app: Back with nothing open puts the app away, and a page that isn't showing can't be touched. A suite asks to
  // "stay" after each Back: if the app was put away it's opened again, and the page is told, as a browser page is, by "popstate"
  const stay = async () => { if (!inApp || !phone.popup()) return false; await phone.frontChrome(); await new Promise((r) => setTimeout(r, 500)); await send("Runtime.evaluate", { expression: 'dispatchEvent(new PopStateEvent("popstate"))' }); return true; };
  handlers.__phoneReq = async ({ id, what, name }) => { // name: a picture's name, or how to swipe
    let v = null; try { v = what === "back" ? phone.pressBack() : what === "swipe" ? await phone.swipeBack(name) : what === "keyboard" ? phone.keyboardUp() : what === "front" ? phone.inFront() : what === "stay" ? await stay() : what === "tap" ? phone.tapScreen(name) : what === "nav" ? phone.navMode() : what === "rotate" ? phone.rotate(name) : what === "nokeys" ? phone.noKeys(name) : what === "ime" ? phone.actionKey() : what === "bar" ? phone.barColour() : what === "night" ? phone.night(name) : what === "enter" ? phone.pressEnter() : what === "top" ? phone.pageTop() : what === "height" ? phone.screenHeight() : what === "shot" ? phone.shot(join(process.env.SHOTS || tmpdir(), name + ".png")) : null; } catch (e) { v = "error: " + e.message; }
    await send("Runtime.evaluate", { expression: `window.__phoneDone(${id}, ${JSON.stringify(v === undefined ? null : v)})` }).catch(() => {});
  };
  await send("Runtime.addBinding", { name: "__phoneReq" });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `(() => { let n = 0; const w = new Map(); window.__phoneDone = (i, v) => { const r = w.get(i); w.delete(i); if (r) r(v); };
    window.__phone = (what, name) => new Promise((r) => { const id = ++n; w.set(id, r); window.__phoneReq(JSON.stringify({ id, what, name })); }); })();` });
}
async function runOne(cport, sport, { file, query = "", w, h, dark, touch, script, slow: times = 1, page: pg = "index-db.html" }, phone) {
  const page = await openPage(cport, phone), { send, errs, handlers } = page;
  if (phone) { await phone.frontChrome(); await send("Page.bringToFront"); await wirePhone(page, phone); } // V14.5: a real phone screen: its own size, its own touch
  else await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: !!touch });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }] });
  if (touch && !phone) await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 });
  await wireInput(page);
  await send("Emulation.setCPUThrottlingRate", { rate: times });
  // V14.5: each suite starts with this browser's storage empty, so suites can run in any order, or split between runs
  await send("Storage.clearDataForOrigin", { origin: inApp ? "https://localhost" : `http://127.0.0.1:${sport}`, storageTypes: "local_storage,indexeddb" });
  const loaded = new Promise((r) => { handlers.load = r; });
  await send("Page.navigate", { url: `${inApp ? "https://localhost/" + appPage(pg) : `http://127.0.0.1:${sport}/.audit/${pg}`}${query ? "?" + query : ""}` });
  await loaded;
  if (process.env.LAB_CSS) await send("Runtime.evaluate", { expression: `document.head.insertAdjacentHTML("beforeend", ${JSON.stringify(`<style>${process.env.LAB_CSS}</style>`)})` }); // try a colour without touching the app
  const src = script || readFileSync(join(ROOT, file), "utf8");
  // a test leaves results as text; keep it simple and robust against long suites
  // on the phone, a page behind another app stands still: say so after a while instead of waiting for it
  let late; const slow = phone ? new Promise((ok, no) => { late = setTimeout(() => no(new Error("no result in 150 s; in front: " + (phone.popup() || "Chrome"))), 150000); }) : new Promise(() => {});
  let res; try { res = await Promise.race([slow, send("Runtime.evaluate", { expression: src, awaitPromise: true, returnByValue: true, timeout: 600000 })]); clearTimeout(late); }
  catch (e) { clearTimeout(late); if (inApp) await phone.frontChrome().catch(() => {}); await Promise.race([page.close().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]); return { crash: "the page was left, closed or put behind during the test: " + e.message, errs }; } // on a phone, Back leaving the app
  const out = res.exceptionDetails ? { crash: (res.exceptionDetails.exception && res.exceptionDetails.exception.description) || res.exceptionDetails.text } : { value: res.result.value };
  await page.close();
  return { ...out, errs };
}
const summarize = (name, kind, r) => {
  if (r.crash) return { name, ok: false, line: `CRASH ${r.crash.split("\n").slice(0, 3).join(" | ")}` };
  let v = r.value; try { if (typeof v === "string") v = JSON.parse(v); } catch (e) { /* plain text */ }
  if (kind === "accuracy") { const a = v.filter((x) => x.pass === true || x.pass === false), f = a.filter((x) => !x.pass); return { name, ok: !f.length, line: `${a.length - f.length}/${a.length}`, fails: f.map((x) => `${x.id} ${x.name}: expected ${x.expected}, got ${x.actual}`) }; }
  if (kind === "regress") return { name, ok: v.pass === true, line: v.pass === true ? "fixed" : "BROKEN", fails: v.pass === true ? [] : [JSON.stringify(v).slice(0, 300)] };
  if (kind === "sweep") {
    const real = (x) => x.error || x.sideways || (x.over || []).length || x.contrastFail || (x.tapSmall || []).some((q) => !/is a meal/.test(q.text)) || (x.unnamed || []).length || (x.tiny || []).length;
    const f = v.filter(real); return { name, ok: !f.length, line: `${v.length - f.length}/${v.length} screens`, fails: f.map((x) => `${x.name}: ${JSON.stringify({ error: x.error, sideways: x.sideways, over: x.over, contrast: x.contrast, tap: (x.tapSmall || []).filter((q) => !/is a meal/.test(q.text)), unnamed: x.unnamed, tiny: x.tiny })}`) };
  }
  const f = v.failed || [];
  return { name, ok: !f.length, line: `${v.passed}/${v.total}`, fails: f.map((x) => `${x.id} ${x.name} :: ${String(JSON.stringify(x.info)).slice(0, 240)}`) };
};

// What --android runs when no suite is named: the ones a real phone can answer differently from Chrome on a computer
// (the Back suites need Chrome 126, so the Android 14 phone, with the Chrome it came with, leaves them out)
const ON_PHONE = ["back", "back-welcome", "android", "gestures", "gestures-buttons", "keyboard", "keyboard-360", "keyboard-slow", "keyboard-buttons", "bubbles-411", "bubbles-phone-360", "web-visitor-390", "web-member", "h1", "e2e", "waiting-402", "demo-390"];
let args = process.argv.slice(2); const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
// The names given, with groups opened up: `picked` (empty: everything that can run there). A group leaves out what can't run on
// the phone or in the app asked for; a suite named by itself is always tried.
const VALUED = ["--device", "--nav", "--width", "--script", "--query", "--w", "--h", "--page", "--changed"];
const given = args.filter((a, i) => !a.startsWith("--") && !VALUED.includes(args[i - 1]));
const stray = given.filter((n) => n !== "quick" && !AREAS[n] && !SUITES[n]); if (stray.length) { console.log(`No suite or group called ${stray.join(", ")}. Groups: quick, ${Object.keys(AREAS).join(", ")}`); process.exit(1); }
{ // every suite has one home in groups.mjs, or --changed would miss it
  const homes = Object.values(AREAS).flatMap((a) => a.suites), odd = [...Object.keys(SUITES).filter((n) => homes.filter((h) => h === n).length !== 1), ...homes.filter((n) => !SUITES[n])];
  if (odd.length) { console.log("groups.mjs: these need exactly one area: " + [...new Set(odd)].join(", ")); process.exit(1); } }
const canRun = (n) => { const s = SUITES[n]; return inApp || args.includes("--app-ios") ? !!appPage(s.page) && !s.webOnly && !(args.includes("--app-ios") && (s.phone || s.keys)) : args.includes("--webkit") ? !n.startsWith("sweep") && !s.phone && !s.keys && !s.app : args.includes("--android") ? !s.app && !/^(sweep|design|layout|regress)/.test(n) : !s.phone && !s.app; };
// A phone has one size, its own: where a suite runs at several sizes on the Mac, once is enough there
const onceOn = (list) => { if (!["--android", "--webkit", "--app", "--app-ios"].some((k) => args.includes(k))) return list; const had = new Set(); return list.filter((n) => { const s = SUITES[n], k = s.file + "|" + s.query + "|" + !!s.dark; if (given.includes(n) || s.phone) return true; if (had.has(k)) return false; had.add(k); return true; }); };
let picked = onceOn(expand(given).filter((n) => given.includes(n) || canRun(n)));
if (args.includes("--changed")) {
  const v = opt("--changed"), c = changed(ROOT, (file) => Object.keys(SUITES).filter((n) => SUITES[n].file === file), v && !v.startsWith("--") ? v : "main");
  c.why.forEach(([what, areas]) => console.log(`${what} → ${areas.join(", ")}`)); picked = onceOn(c.suites.filter(canRun));
  if (!picked.length) { console.log("Only words changed: nothing to run."); process.exit(0); }
  console.log(`${picked.length} suites here.${c.notes.length ? " Worth running too:\n  " + c.notes.join("\n  ") : ""}`);
}
if (opt("--plan") !== undefined || args.includes("--plan")) { console.log(picked.join(" ") || "everything"); process.exit(0); }
const onMac = !["--webkit", "--android", "--app", "--app-ios", "--script"].some((k) => args.includes(k));
// On the Mac, a longer list is shared between 4 runs of this same file, the slowest suites first (how long each took is kept beside it)
if (onMac && !args.includes("--one")) {
  const all = picked.length ? picked : Object.keys(SUITES).filter(canRun), TIMES = join(ROOT, ".audit/.times.json");
  if (all.length > 5) {
    let took = {}; try { took = JSON.parse(readFileSync(TIMES, "utf8")); } catch (e) { /* the first time */ }
    const parts = Array.from({ length: 4 }, () => ({ n: [], t: 0 })), t0 = Date.now(), seen = {}, bad = [];
    [...all].sort((a, b) => (took[b] || 10) - (took[a] || 10)).forEach((n) => { const p = parts.reduce((x, y) => (y.t < x.t ? y : x)); p.n.push(n); p.t += (took[n] || 10) + 1; });
    await Promise.all(parts.filter((p) => p.n.length).map((p) => new Promise((ok) => {
      const c = spawn(process.execPath, [fileURLToPath(import.meta.url), "--one", ...p.n], { cwd: ROOT }); let text = "", cur = null;
      const line = (l) => { const m = /^(ok|FAIL)\s+(\S+) .*\((\d+)s\)/.exec(l); if (m) { cur = m[2]; seen[cur] = m[1]; took[cur] = +m[3]; if (m[1] === "FAIL") bad.push(cur); } if (l && (args.includes("--all") || !given.length || m)) console.log(l); else if (l) console.log(l); };
      c.stdout.on("data", (d) => { text += d; const L = text.split("\n"); text = L.pop(); L.forEach(line); }); c.stderr.on("data", (d) => console.log(String(d).trim())); c.on("close", () => { if (text) line(text); ok(); });
    })));
    writeFileSync(TIMES, JSON.stringify(took));
    const lost = all.filter((n) => !seen[n]); // a suite that said nothing isn't a pass
    if (!picked.length) { // everything: say so by the numbers, so a suite that's listed but never runs can't hide
      const names = Object.keys(SUITES), later = names.filter((n) => !all.includes(n)), ran = Object.keys(seen).length;
      console.log(`Listed: ${names.length} suites. Run here: ${ran} of the ${all.length} that can run on a computer. Only on a phone or in the apps: ${later.length} (${later.join(", ")}): add --android, --app or --app-ios`);
    }
    console.log(`${all.length - bad.length - lost.length} of ${all.length} suites pass, in ${Math.round((Date.now() - t0) / 1000)} s${bad.length ? `. Failed: ${bad.join(", ")}` : ""}${lost.length ? `. No result: ${lost.join(", ")}` : ""}`);
    process.exit(bad.length || lost.length ? 1 : 0);
  }
}
if (args.includes("--webkit")) {
  const { execFileSync } = await import("node:child_process");
  const { srv, port } = await startServer();
  const list = picked.length ? picked : onceOn(Object.keys(SUITES).filter(canRun));
  let bad = 0;
  for (const n of list) {
    const s = SUITES[n]; if (!s) { console.log(`no suite ${n}`); bad = 1; continue; }
    const t0 = Date.now(), got = new Promise((ok) => { posted.wait = ok; setTimeout(() => ok({ crash: "no result in 240 s" }), 240000); });
    execFileSync("xcrun", ["simctl", "openurl", "booted", `http://localhost:${port}/.audit/${s.page || "index-db.html"}?${s.query ? s.query + "&" : ""}autorun=${encodeURIComponent(s.file)}&t=${Date.now()}`]);
    const r = await got, o = summarize(n, s.kind, r);
    console.log(`${o.ok ? "ok  " : "FAIL"} ${n.padEnd(12)} ${o.line}  (${((Date.now() - t0) / 1000).toFixed(0)}s, WebKit)`);
    (o.fails || []).forEach((f) => console.log("     " + f)); [...new Set(r.errs || [])].forEach((e) => console.log("     page: " + e));
    if (!o.ok) bad = 1;
  }
  srv.close(); process.exit(bad);
}
// V15: --app-ios runs suites inside the iPhone app on the booted simulator: the suite is put beside the app's page, and its
// result comes back through the app's console. No real touches there, as with --webkit.
if (args.includes("--app-ios")) {
  const { execFileSync } = await import("node:child_process"), ID = "io.github.zhuhy1994.yumtum", sim = (...a) => execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8" }).trim();
  sim("install", "booted", join(ROOT, "native/ios/DerivedData/Build/Products/Debug-iphonesimulator/App.app"));
  const names = picked, www = join(sim("get_app_container", "booted", ID), "public"); let bad = 0;
  for (const n of names.length ? names : ON_APP.filter((x) => !SUITES[x].phone && !SUITES[x].keys)) {
    const s = SUITES[n]; if (!s || !appPage(s.page)) { console.log(`no suite ${n} for the app`); bad = 1; continue; }
    writeFileSync(join(www, "run.js"), readFileSync(join(ROOT, s.file))); writeFileSync(join(www, "run.json"), JSON.stringify({ page: appPage(s.page), q: (s.query ? s.query + "&" : "") + "autorun=1" }));
    const t0 = Date.now(), proc = spawn("xcrun", ["simctl", "launch", "--console-pty", "--terminate-running-process", "booted", ID]), parts = [];
    const r = await new Promise((ok) => { let text = ""; const end = setTimeout(() => ok({ crash: "no result in 150 s" }), 150000);
      proc.stdout.on("data", (d) => { text += d; const lines = text.split(/\r?\n/); text = lines.pop();
        for (const l of lines) { const m = /@@run (\d+) (\d+) (\S+)/.exec(l); if (!m) continue; parts[+m[1]] = m[3]; if (parts.filter(Boolean).length === +m[2]) { clearTimeout(end); ok(JSON.parse(parts.map(decodeURIComponent).join(""))); } } }); });
    proc.kill(); const o = summarize(n, s.kind, r);
    console.log(`${o.ok ? "ok  " : "FAIL"} ${n.padEnd(12)} ${o.line}  (${((Date.now() - t0) / 1000).toFixed(0)}s, iPhone app)`);
    (o.fails || []).forEach((f) => console.log("     " + f)); [...new Set(r.errs || [])].forEach((e) => console.log("     page: " + e));
    if (!o.ok) bad = 1;
  }
  for (const f of ["run.js", "run.json"]) rmSync(join(www, f), { force: true });
  process.exit(bad);
}
// V14.5: --android runs the same suites in Chrome on the Android test phone (.audit/android.mjs), with real touches, the real
// keyboard and the real Back button. The suite's own width and height are left out: the phone has its own.
const onPhone = args.includes("--android") || inApp, phone = onPhone ? await import("./android.mjs") : null;
const { srv, port: sport } = await startServer();
const info = onPhone ? await phone.startPhone({ device: opt("--device"), window: args.includes("--window"), nav: opt("--nav"), width: +(opt("--width") || 0) }) : null;
const openPhone = () => (inApp ? phone.phoneApp(APK) : phone.phoneChrome(sport));
const chrome = onPhone ? { port: await openPhone(), stop: () => (info.own && !args.includes("--window") && !args.includes("--keep") ? phone.stopPhone() : phone.restore()) } : await startChrome();
if (info) console.log(`${info.name}: Android ${info.android}, ${inApp ? `YumTum's app on web view ${phone.webView()}` : `Chrome ${info.chrome}`}`);
let code = 0;
try {
  if (opt("--script")) {
    const r = await runOne(chrome.port, sport, { script: readFileSync(resolve(opt("--script")), "utf8"), query: opt("--query") || LIVE, w: +(opt("--w") || PHONE.w), h: +(opt("--h") || PHONE.h), dark: args.includes("--dark"), touch: args.includes("--touch"), page: opt("--page") || "index-db.html" }, phone);
    console.log(r.crash ? "CRASH " + r.crash : typeof r.value === "string" ? r.value : JSON.stringify(r.value, null, 1));
    if (r.errs.length) console.log("PAGE ERRORS:\n" + [...new Set(r.errs)].join("\n"));
    code = r.crash ? 1 : 0;
  } else {
    const list = picked.length ? picked : inApp ? ON_APP : onPhone ? ON_PHONE.filter((n) => parseInt(info.chrome) >= 126 || !SUITES[n].keys) : Object.keys(SUITES).filter(canRun);
    for (const n of list) {
      const s = SUITES[n]; if (!s) { console.log(`no suite ${n}`); code = 1; continue; }
      if (onPhone && await phone.shape({ nav: s.nav || opt("--nav"), width: s.width || +(opt("--width") || 0) })) chrome.port = await openPhone();
      const t0 = Date.now(), r = await runOne(chrome.port, sport, s, phone), o = summarize(n, s.kind, r);
      console.log(`${o.ok ? "ok  " : "FAIL"} ${n.padEnd(12)} ${o.line}  (${((Date.now() - t0) / 1000).toFixed(0)}s${onPhone ? ", Android" : ""})`);
      (o.fails || []).forEach((f) => console.log("     " + f));
      [...new Set(r.errs)].forEach((e) => console.log("     page: " + e));
      const over = onPhone && phone.popup(); if (over) { console.log("     in front of Chrome on the phone: " + over); code = 1; }
      if (!o.ok) code = 1;
    }
  }
} finally { await chrome.stop(); srv.close(); }
process.exit(code);
