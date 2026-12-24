// Builds everything from the sources, with no dependencies: node build.mjs (or npm run build)
//   index.html            the app in one file: app.html with insights.js, core.js and web.js put in
//   public/               the site Firebase Hosting serves, with the demo at public/demo/ (demo.js in place of web.js)
//   .audit/index-*.html, .audit/site/   the same pages for the tests, with stand-ins for the databases
//   firestore.deploy.rules              the rules with the members' real emails (only if members.json is here)
// It stops, before writing anything, if a script doesn't parse or a core test fails.
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(here, f), "utf8");
if (!existsSync(join(here, "node_modules", "firebase", "package.json"))) { console.log("The packages aren't installed yet: run `npm ci` in this folder first, then build again."); process.exit(1); }
// the web layer (V13): Firebase's public web config and the SDK version, filled in here. The project's id in that file
// also decides where the page asks for a sign-in: on the project's own addresses (web.app and firebaseapp.com).
const fbCfg = (() => { try { const c = JSON.parse(read("firebase.config.json")); delete c.version; delete c.measurementId; return c; } catch (e) { return null; } })();
if (!fbCfg || !/^[a-z0-9-]+$/.test(fbCfg.projectId || "")) { console.log("firebase.config.json is missing, isn't valid JSON or has no projectId: copy your project's web config into it (Firebase console, Project settings, Your apps)."); process.exit(1); }
const PROJECT = fbCfg.projectId;
const fbSdk = JSON.parse(read("node_modules/firebase/package.json")).version;
const webBase = read("web.js").replace("/*HOSTED*/false", () => `/(^|\\.)${PROJECT}\\.(web\\.app|firebaseapp\\.com)$/.test(host)`).replace("/*FIREBASE_CONFIG*/null", () => JSON.stringify(fbCfg)).replace("/*FIREBASE_SDK*/", () => `https://www.gstatic.com/firebasejs/${fbSdk}`);
const web = webBase.replace("/*TEST_HOOK*/", () => "");                       // what the site serves: the real Firebase only
const webTest = webBase.replace("/*TEST_HOOK*/", () => "window.__fbMock ||"); // the web test page: the stand-in if present
// the description and link-preview tags; the address comes from the project's id. The demo gets a description only.
const ABOUT = "A food and drinks budget app, used every day.";
const tags = (text, url) => [`<meta name="description" content="${text}">`, ...(url ? [`<meta property="og:type" content="website">`, `<meta property="og:site_name" content="YumTum">`, `<meta property="og:title" content="YumTum">`,
  `<meta property="og:description" content="${text}">`, `<meta property="og:url" content="${url}">`, `<meta property="og:image" content="${url}og.png">`, `<meta property="og:image:width" content="1200">`, `<meta property="og:image:height" content="630">`,
  `<meta property="og:image:alt" content="The YumTum log on a phone, with sample data">`, `<meta name="twitter:card" content="summary_large_image">`] : [])].join("\n");
const built = read("app.html").replace("<!--TAGS-->", () => tags(ABOUT + " Try the demo with sample data.", `https://${PROJECT}.web.app/`)).replace("/*CORE*/", () => read("insights.js") + "\n" + read("core.js")).replace("/*WEB*/", () => web);
// the people a ledger starts with, until its saved settings arrive: made-up names here, and the members' own in the site
// the owners use, from members.json (never in the repo). Without members.json the site keeps the made-up ones.
const PEOPLE = '{id:"alex", name:"Alex"}, {id:"sam", name:"Sam"}';
if (built.split(PEOPLE).length !== 2) { console.log("app.html's default people have changed: update PEOPLE in build.mjs"); process.exit(1); }
const members = existsSync(join(here, "members.json")) ? JSON.parse(read("members.json")).members : null;
if (members && (!members.length || members.some((m) => !/^[a-z0-9]+$/.test(m.person || "") || !m.name || /[<>]/.test(m.name)))) { console.log("members.json: every member needs a person (the id their entries carry) and a name (see members.example.json)"); process.exit(1); }
const live = members ? built.replace(PEOPLE, () => members.map((m) => `{id:${JSON.stringify(m.person)}, name:${JSON.stringify(m.name)}}`).join(", ")) : built;
let bad = 0;
[...built.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m, i) => {
  try { new vm.Script("function __parseOnly(){\n" + m[1] + "\n}", { filename: `script-${i}.js` }); }
  catch (e) { bad++; console.log(`script ${i}: PARSE ERROR\n`, String(e.stack || e).slice(0, 400)); }
});
if (bad) process.exit(1);
// The site must tell Firebase which site a request comes from: the web key is limited to the site's own addresses, and saves
// follow the page's Referrer-Policy. With "no-referrer" they name no site, and Google could refuse them (22 Dec 2026).
{
  const policy = JSON.parse(read("firebase.json")).hosting.headers.filter((h) => h.source === "**").flatMap((h) => h.headers).filter((h) => h.key.toLowerCase() === "referrer-policy").map((h) => h.value);
  if (policy.length !== 1 || !["strict-origin", "strict-origin-when-cross-origin"].includes(policy[0])) { console.log(`firebase.json: Referrer-Policy is "${policy.join(", ")}", which hides the site from Firebase, so a key limited to the site could refuse saves`); process.exit(1); }
}
// the core tests must pass before anything is written (tests/core.test.js, run here in Node)
{
  const out = [], ctx = { print: (x) => out.push(String(x)), globalThis: null, console };
  ctx.globalThis = ctx; ctx.load = (f) => vm.runInContext(read(f), ctx, { filename: f });
  vm.createContext(ctx);
  vm.runInContext(read("tests/core.test.js"), ctx, { filename: "core.test.js" });
  const summary = out.find((l) => /passed, \d+ failed/.test(l)) || "no summary";
  if (!/ 0 failed/.test(summary)) { console.log(out.join("\n")); process.exit(1); }
  console.log(summary);
}
writeFileSync(join(here, "index.html"), built);
// the test page: the fake db (.audit/fake-db.js) first, then the real page (standards mode, as the artifact host serves it).
// Always written, so a fresh clone can run the browser suites straight after its first build.
writeFileSync(join(here, ".audit", "index-db.html"), "<!doctype html>\n<script>\n" + read(".audit/fake-db.js") + "</script>\n" + built);
// the web test page: the Firebase stand-in (.audit/fb-mock.js) first, then the page as Firebase Hosting serves it
writeFileSync(join(here, ".audit", "index-web.html"), "<!doctype html>\n<script>\n" + read(".audit/fb-mock.js") + "</script>\n" + built.replace(web, () => webTest));
// the apps' page with a pretend phone (.audit/fake-native.js) in front of the real native/shell.js, for what only the apps do (V15)
if (existsSync(join(here, "native", "shell.js"))) writeFileSync(join(here, ".audit", "index-app.html"), "<!doctype html>\n<script>\n" + read(".audit/fake-native.js") + read("native/shell.js") + "</script>\n<script>\n" + read(".audit/fb-mock.js") + "</script>\n" + built.replace(web, () => webTest));
if (/__fbMock/.test(built)) { console.log("the site build contains the test hook"); process.exit(1); }
// the copy for the Claude app once YumTum lives on Firebase (V13): closed, pointing to the web address
const moved = built.replace("/*MOVED*/null", () => JSON.stringify(`https://${PROJECT}.web.app`));
writeFileSync(join(here, "claude-moved.html"), moved);
writeFileSync(join(here, ".audit", "index-moved.html"), "<!doctype html>\n<script>\n" + read(".audit/fake-db.js") + "</script>\n" + moved);
// the site Firebase Hosting serves (V13): the same page; V14 adds the tab icon and the screenshots for the welcome card
const pub = (...p) => join(here, "public", ...p), SHOTS = join(here, "web", "shots");
mkdirSync(pub(), { recursive: true });
// V14.6: with the doctype, like the demo and every test page. Without it browsers fall back to their oldest layout rules.
writeFileSync(pub("index.html"), "<!doctype html>\n" + live);
for (const f of ["manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "favicon.svg", "og.png"]) copyFileSync(join(here, "web", f), pub(f));
const shots = existsSync(SHOTS) ? readdirSync(SHOTS).filter((f) => /\.(jpg|png)$/.test(f)) : [];
mkdirSync(pub("shots"), { recursive: true });
for (const f of shots) copyFileSync(join(SHOTS, f), pub("shots", f));
for (const m of built.matchAll(/src: "shots\/([^"]+)"/g)) if (!shots.includes(m[1])) console.log(`warning: the welcome card's gallery names shots/${m[1]}, which isn't in web/shots/`);
// V14 demo, served at /demo/ (public/demo/): the same app on a pretend database in the browser, seeded with made-up
// spending (demo.js in place of web.js). No Firebase, no sign-in, nothing of the real ledger; its storage keys are its own.
const SYNCED = ': "Synced";'; // the pill's last case: the demo syncs with nothing, so it says where things are kept
if (read("app.html").split(SYNCED).length !== 2) { console.log("app.html's Synced pill has changed: update SYNCED in build.mjs"); process.exit(1); }
const demo = read("app.html").replace(SYNCED, () => ': "Saved in this browser";').replace("<!--TAGS-->", () => tags("The YumTum demo: the whole app with sample data, kept only in your browser.")).replace("/*CORE*/", () => read("insights.js") + "\n" + read("core.js")).replace("/*WEB*/", () => read("demo.js"))
  .replace("<title>YumTum</title>", "<title>YumTum Demo</title>").replace('content="YumTum">', 'content="YumTum Demo">');
{
  const leak = new RegExp(`gstatic|firebase(app|io)?\\.com|initializeApp|getAuth|${PROJECT}\\.web\\.app|@gmail\\.com|admin-key|__fbMock|__fake`, "i").exec(demo);
  if (!demo.includes(PEOPLE)) { console.log("the demo build doesn't have the made-up default people"); process.exit(1); }
  if (leak) { console.log("the demo build contains " + leak[0]); process.exit(1); }
  if (/yumtum-demo-db|YumTumDemo/.test(built)) { console.log("the site build contains the demo"); process.exit(1); }
  const man = JSON.parse(read("web/manifest.webmanifest"));
  mkdirSync(pub("demo"), { recursive: true });
  writeFileSync(pub("demo", "index.html"), "<!doctype html>\n" + demo);
  writeFileSync(pub("demo", "manifest.webmanifest"), JSON.stringify({ ...man, name: "YumTum Demo", short_name: "YumTum Demo", start_url: "./" }, null, 2));
  for (const f of ["icon-180.png", "icon-192.png", "icon-512.png", "favicon.svg"]) copyFileSync(join(here, "web", f), pub("demo", f));
  writeFileSync(join(here, ".audit", "index-demo.html"), "<!doctype html>\n" + demo); // the demo's test page (tests/demo.test.js)
}
// the test copy of the whole site (.audit/site/, never deployed): the same files, with the Firebase stand-in, for the web
// tests and the local preview. ?open= opens a screen without a tap (for iOS Simulator screenshots): shots[&shot=n] on
// the welcome card; add, summary, months or settings in the demo.
{
  const OPEN = `<script>/* test copy only */ addEventListener("load", () => setTimeout(() => { const q = new URLSearchParams(location.search), o = q.get("open"), $ = (s) => document.querySelector(s);
  if (o === "shots") { $('[data-g="shots"]').click(); for (let i = 1; i < +(q.get("shot") || 1); i++) $('[data-s="next"]').click(); }
  else if (o === "log") $('[data-tab="log"]').click();
  else if (o === "add") { $('[data-tab="log"]').click(); $("#fab").click(); }
  else if (o === "summary" || o === "months") { $('[data-tab="summary"]').click(); if (o === "months") setTimeout(() => $('[data-act="sumtab"][data-v="budget"]').click(), 300); }
  else if (o === "settings") $('[data-tab="settings"]').click(); }, 1500));</script>`;
  const site = (...p) => join(here, ".audit", "site", ...p);
  mkdirSync(site("demo"), { recursive: true }); mkdirSync(site("shots"), { recursive: true });
  writeFileSync(site("index.html"), "<!doctype html>\n<script>\n" + read(".audit/fb-mock.js") + "</script>\n" + built.replace(web, () => webTest) + OPEN);
  writeFileSync(site("demo", "index.html"), "<!doctype html>\n" + demo + OPEN);
  for (const f of ["manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "favicon.svg"]) { copyFileSync(join(here, "web", f), site(f)); copyFileSync(join(here, "web", f), site("demo", f)); }
  copyFileSync(join(here, "web", "og.png"), site("og.png"));
  for (const f of shots) copyFileSync(join(SHOTS, f), site("shots", f));
}
// the rules Firebase deploys (firestore.deploy.rules, never in the repo): firestore.rules with the members' real emails
// from members.json in place of the example ones the tests use. Without members.json nothing is written, so a deploy
// fails instead of locking the owners out.
{
  const rules = read("firestore.rules"), slot = /\[[^\]]*\] \/\*MEMBERS\*\//;
  if (!slot.test(rules)) { console.log("firestore.rules has no /*MEMBERS*/ list"); process.exit(1); }
  if (members) {
    const emails = members.map((m) => m.email);
    if (!emails.length || emails.some((e) => !/^[^@\s']+@[^@\s']+$/.test(e) || /@example\./.test(e))) { console.log("members.json needs the members' real emails"); process.exit(1); }
    writeFileSync(join(here, "firestore.deploy.rules"), rules.replace(slot, () => "[" + emails.map((e) => `'${e}'`).join(", ") + "] /*MEMBERS*/"));
  } else console.log("no members.json: firestore.deploy.rules not written (see members.example.json)");
}
for (const f of ["index.html", "demo/index.html"]) if (!/^<!doctype html>\n<meta charset/i.test(readFileSync(pub(f), "utf8"))) { console.log(`public/${f} must start with <!doctype html>, then the charset`); process.exit(1); }
console.log(`built index.html (${Math.floor(Buffer.byteLength(built) / 1024)} KB), all scripts parse`);
