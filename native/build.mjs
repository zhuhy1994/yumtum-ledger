// Apps: makes the files inside them (native/www/) from the website's build: run `node build.mjs` first.
// Why from the build: the apps must be the same page the website's tests have checked. Only what's named here is changed.
//   node native/build.mjs           the real app
//   node native/build.mjs --test    the same app on the tests' stand-in for Firebase, with made-up data. Never the real ledger
// Then `npx cap sync` in native/ copies www/ into both projects.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, cpSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, ".."), www = (...p) => join(here, "www", ...p);
const test = process.argv.includes("--test"), stop = (why) => { console.log(why); process.exit(1); };
const from = (f) => { if (!existsSync(join(root, f))) stop(`${f} isn't there: run node build.mjs first`); return readFileSync(join(root, f), "utf8"); };
// one place in the page, changed exactly once: if the website's build changes, this stops instead of making a broken app
const swap = (page, a, b, what) => { if (page.split(a).length !== 2) stop(`the page has changed: ${what} isn't there once`); return page.replace(a, () => b); };
const project = JSON.parse(from("firebase.config.json")).projectId, version = JSON.parse(from("node_modules/firebase/package.json")).version, cdn = `https://www.gstatic.com/firebasejs/${version}`;
// Google sign-in in the real apps: the two public client ids, and the key the apps use for Firebase (the website's own key only answers the website).
// native/google.json holds them, once the apps are registered (native/README.md). Without it, sign-in says it isn't set up. The tests' app never has it.
const ids = !test && existsSync(join(here, "google.json")) ? JSON.parse(readFileSync(join(here, "google.json"), "utf8")) : {};
const top = `<!doctype html>\n<script>\n${readFileSync(join(here, "node_modules/@capacitor/core/dist/capacitor.js"), "utf8").replace(/\/\/# sourceMappingURL.*/, "")}\n${readFileSync(join(here, "shell.js"), "utf8").replace("/*GOOGLE_IDS*/{}", () => JSON.stringify({ webClientId: ids.webClientId, iosClientId: ids.iosClientId }))}</script>\n`;

// The tests' app starts signed in to the stand-in, on made-up spending; a test can open it with its own address instead
const START = "web=1&now=2026-11-13&fbuser=alex&signedin=1";
// (the iOS runner leaves run.json and run.js beside the page: which suite to open, and the suite. The result goes to the console)
const goTest = `<script>if (!location.search) fetch("run.json").then((r) => r.json()).catch(() => ({})).then(async (r) => { if (r.q) localStorage.clear();
  // iOS app: a page that moves on at once is never told how much space the clock takes (a WebKit bug), so wait for it. The real app opens on its own page, and needn't
  const p = document.createElement("div"); p.style.cssText = "position:fixed;height:env(safe-area-inset-top,0px)"; document.body.appendChild(p); for (let i = 0; i < 40 && !p.offsetHeight; i++) await new Promise((ok) => setTimeout(ok, 50));
  location.replace((r.page || "index.html") + "?" + (r.q || "${START}")); });
window.__fbSeed = ${from(".audit/seed-rc.json").replace(/</g, "\\u003c")};</script>\n`;
let page = (test ? from(".audit/site/index.html") : from("public/index.html")).replace(/^<!doctype html>\n/, "");
page = swap(page, `/(^|\\.)${project}\\.(web\\.app|firebaseapp\\.com)$/.test(host)`, "true", "the check for the site's own address");
page = swap(page, cdn, "./firebase", "the address of Google's files");
if (ids.apiKey) page = swap(page, `"apiKey":${JSON.stringify(JSON.parse(from("firebase.config.json")).apiKey)}`, `"apiKey":${JSON.stringify(ids.apiKey)}`, "the website's Firebase key");
rmSync(www(), { recursive: true, force: true });
mkdirSync(www("demo"), { recursive: true }); mkdirSync(www("firebase"));
const runTest = test ? `<script>if (/[?&]autorun/.test(location.search)) (() => { const errs = []; addEventListener("error", (e) => errs.push("uncaught: " + e.message));
  addEventListener("load", () => setTimeout(async () => { let value, crash; try { value = await (0, eval)(await (await fetch(new URL("run.js", location.origin + "/"))).text()); } catch (e) { crash = String((e && e.stack) || e); }
    const out = JSON.stringify({ value, crash, errs }), n = 1500, all = Math.ceil(out.length / n); for (let i = 0; i < all; i++) console.log("@@run " + i + " " + all + " " + encodeURIComponent(out.slice(i * n, (i + 1) * n))); }, 300)); })();</script>` : "";
// a suite that starts signed out gets a token as if the phone's Google sign-in had given one, and the stand-in takes it
const token = `<script>if (window.YumTumShell && /fbuser=/.test(location.search) && !/signedin=/.test(location.search)) YumTumShell.googleToken = async () => "test-token";</script>\n`;
writeFileSync(www("index.html"), top + (test ? goTest + token : "") + page + runTest);
writeFileSync(www("demo/index.html"), top + swap(from("public/demo/index.html"), '"Saved in this browser"', '"Saved in this app"', "the demo's Synced line").replace(/^<!doctype html>\n/, "") + runTest);
// Google's three files, inside the app, so it opens without a connection
for (const m of ["app", "auth", "firestore"]) writeFileSync(www("firebase", `firebase-${m}.js`), from(`node_modules/firebase/firebase-${m}.js`).replaceAll(`${cdn}/`, "./").replace(/\/\/# sourceMappingURL.*/, ""));
cpSync(join(root, "public/shots"), www("shots"), { recursive: true });
for (const f of ["favicon.svg", "icon-180.png", "icon-192.png", "manifest.webmanifest"]) for (const d of ["", "demo/"]) copyFileSync(join(root, "public", f), www(d + f));
const all = readFileSync(www("index.html"), "utf8");
if (/gstatic\.com\/firebasejs/.test(all)) stop("the app would still fetch Google's files from the web");
if (!test && /__fbMock|fbuser/.test(all)) stop("the real app contains the tests' stand-in");
console.log(`native/www: the ${test ? "tests' app (made-up data)" : "real app"}, ${Math.round(all.length / 1024)} KB page, Firebase ${version} inside`);
