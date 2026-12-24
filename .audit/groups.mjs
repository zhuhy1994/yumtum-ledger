// Which suites to run for which change, so nobody runs all of them for a small one. Used by run.mjs:
//   node .audit/run.mjs quick            after any change: about a minute, a little of everything
//   node .audit/run.mjs add saving       the areas you worked on
//   node .audit/run.mjs --changed        works the areas out from what differs from main, and says which phone runs are worth it
//   node .audit/run.mjs --all            every suite: before a release
// Any of these works on a phone too: add --android, --webkit, --app or --app-ios. Suites that can't run there are left out.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Every suite has one home: the part of the app it would mostly catch a mistake in.
export const AREAS = {
  log: { about: "the Log: entries, weeks, budget card, dragging, the dock", suites: ["ui", "ui8b", "ui99", "h1", "h2", "v113-320", "v113-402", "v117-320", "v117-402"] },
  add: { about: "Add and Edit: the form, its bubbles, the keyboard, double taps", suites: ["e2e", "ui9", "sheet-402", "sheet-840", "h5", "h6", "v132-402", "v132-320", "v135-402", "v135-320", "v137-402", "v137-390", "v137-320", "bubbles-440", "bubbles-411", "bubbles-393", "bubbles-375", "bubbles-360", "late-keyboard", "late-keyboard-side", "real-keys", "late-keyboard-low", "draft-402", "back"] },
  summary: { about: "Summary: charts, the monthly report, Repeat visits, the figures", suites: ["v15", "ui95", "layout-320", "layout-402", "v125-320", "v125-402", "v126b-402", "accuracy", "regress-future-trend", "regress-ghost-person", "regress-sort-week", "regress-travel-flag", "regress-trip-avg", "regress-unsorted-note"] },
  settings: { about: "Settings: names, groupings, blocked dates, budgets", suites: ["h4", "v115-320", "v115-402", "v116-320", "v116-402", "v12-320", "v12-402", "v131-402"] },
  search: { about: "Search and its filters", suites: ["ui75", "h3"] },
  saving: { about: "Saving, two phones at once, offline, backup and restore", suites: ["ui8", "v126-320", "v126-402", "v136-402", "v136-320", "v142-402", "waiting-402", "waiting-320", "waiting-held"] },
  welcome: { about: "The welcome page, signing in, the private page", suites: ["web-visitor", "web-visitor-390", "web-visitor-320", "web-visitor-dark", "web-offline", "web-failed", "web-member", "web-kept", "web-private", "back-welcome", "moved"] },
  demo: { about: "The demo", suites: ["demo-390", "demo-320", "demo-bar-320", "demo-bar-320-dark", "demo-bar-360", "demo-bar-360-dark", "demo-bar-440", "demo-bar-440-dark"] },
  look: { about: "Colours, contrast, sizes and nothing sideways, on every screen", suites: ["big-text-316", "big-text-411", "big-text-some", "design-light", "design-dark", "sweep-light", "sweep-dark"] },
  phone: { about: "What only a real phone does: Back, swipes, its keyboard, turning it", suites: ["android", "gestures", "gestures-buttons", "keyboard", "keyboard-360", "keyboard-slow", "keyboard-buttons", "bubbles-phone-360"] },
  apps: { about: "What only the iOS and Android apps do", suites: ["keep", "app-files", "app-signin", "shell"] },
};
export const QUICK = ["h1", "h5", "h6", "sheet-402", "layout-320", "waiting-402", "web-member", "web-visitor-390", "demo-390", "design-light", "sweep-dark", "accuracy"];

// A part of app.html (its "---------- name ----------" headings, by their first words) → the areas it can break
const PARTS = [
  ["older saved data", "saving", "log"], ["storage", "saving"], ["lookups", "log", "summary"], ["weeks", "log"], ["amount box", "add"], ["render", "log", "look"], ["drag to rearrange", "log"],
  ["chart tooltips", "summary"], ["Food habits", "summary"], ["monthly report", "summary"], ["settings", "settings"], ["Repeat visits groupings", "settings", "summary"], ["blocked dates", "settings", "log"],
  ["Settings fields", "settings"], ["dock", "log", "look"], ["midnight", "log"], ["bubbles", "add"], ["iOS and Android", "add", "welcome"], ["confirm", "add", "settings"], ["expense sheet", "add"], ["keyboard", "add", "search"],
  ["week sheet", "log"], ["search", "search"], ["events", "log", "add", "settings", "summary", "search"],
];
const STYLES = ["look", "add"], START = ["log", "summary", "settings"]; // the page's CSS; the helpers and starting settings
// Changes here behave differently on a phone, so they're worth a run on one
const PHONE_PARTS = /^(drag to rearrange|dock|iOS and Android|confirm|expense sheet|keyboard|search|styles)/;
// Other files → areas
const FILES = [
  [/^core\.js$/, "log", "summary", "settings", "saving"], [/^insights\.js$/, "summary"], [/^web\.js$/, "welcome", "saving"], [/^demo\.js$/, "demo"], [/^build\.mjs$|^firebase\.json$|^web\//, "welcome", "demo"],
  [/^\.audit\/fake-db\.js$/, "saving", "log"], [/^\.audit\/fb-mock\.js$/, "welcome", "saving"], [/^\.audit\/(run|groups)\.mjs$/],
];

const git = (root, ...a) => execFileSync("git", a, { cwd: root, encoding: "utf8", maxBuffer: 64e6 });
// What's different from `base` (committed or not): { suites, why: [[what, areas]], notes: [what else to run] }
export function changed(root, suitesOf, base = "main") {
  const from = git(root, "merge-base", base, "HEAD").trim(), names = [...git(root, "diff", "--name-only", from).split("\n"), ...git(root, "ls-files", "--others", "--exclude-standard").split("\n")].filter(Boolean);
  const why = [], notes = new Set(), areas = new Set(), extra = new Set();
  const add = (what, list) => { why.push([what, list]); list.forEach((a) => areas.add(a)); };
  for (const f of names) {
    if (f === "app.html") {
      const text = readFileSync(join(root, f), "utf8").split("\n"), css = [text.indexOf("<style>"), text.indexOf("</style>")], heads = [];
      text.forEach((l, i) => { const m = /^\/\* -{5,} (.+?)(?: -{5,}|:|$)/.exec(l); if (m) heads.push([i + 1, m[1]]); });
      const lines = [...git(root, "diff", "-U0", from, "--", f).matchAll(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/gm)].flatMap((m) => Array.from({ length: Math.max(1, m[2] === undefined ? 1 : +m[2]) }, (_, i) => +m[1] + i));
      const hit = new Set(lines.map((n) => (n > css[0] && n <= css[1] + 1 ? "styles" : (heads.filter((h) => h[0] <= n).pop() || [0, "start"])[1])));
      for (const h of hit) {
        const p = PARTS.find(([k]) => h.toLowerCase().startsWith(k.toLowerCase()));
        add(`app.html, ${h}`, h === "styles" ? STYLES : p ? p.slice(1) : START);
        if (PHONE_PARTS.test(h)) { notes.add("node .audit/run.mjs --android phone"); notes.add("node .audit/run.mjs --webkit " + (h === "styles" ? STYLES : p.slice(1)).join(" ")); }
      }
    } else if (/^tests\/.*\.(test\.)?js$/.test(f)) suitesOf(f).forEach((n) => extra.add(n));
    else if (/^native\/(?!expert-tests|README)/.test(f)) { notes.add("node .audit/run.mjs --app phone apps"); notes.add("node .audit/run.mjs --app-ios"); }
    else if (/^firestore\.rules$|^scripts\/|^tests\/.*\.mjs$/.test(f)) notes.add("the rules and real Firebase tests (tests/README.md)");
    else { const m = FILES.find(([re]) => re.test(f)); if (m) { if (m.length > 1) add(f, m.slice(1)); } }
  }
  const suites = [...new Set([...QUICK, ...[...areas].flatMap((a) => AREAS[a].suites), ...extra])];
  return { suites: names.some((f) => !/^(docs|design)\/|\.md$/.test(f)) ? suites : [], why, notes: [...notes] };
}
// Names of groups and suites, in any mix → suites, each once
export const expand = (names) => [...new Set(names.flatMap((n) => (n === "quick" ? QUICK : AREAS[n] ? AREAS[n].suites : [n])))];
