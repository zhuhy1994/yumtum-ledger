(async () => {
const F = window.__fake, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const tx = (s) => { const el = typeof s === "string" ? $(s) : s; return el ? el.innerText.replace(/\s+/g, " ").trim() : null; };
let _id = 0; const E = (d, a, o = {}) => ({ id: "h" + (++_id), d, a, c: "fnb", n: o.n || "Lunch", t: "lunch", w: "alex", o: _id, vt: null, ...o });
const setMonth = async (ym, entries) => { F.push("months/" + ym, { entries, schema: 46 }); await wait(150); };
const addEntries = async (ym, more) => { const cur = (F.docs["months/" + ym] || { entries: [] }).entries; await setMonth(ym, [...cur, ...more]); };
const tab = async (name, sub) => { $(`[data-tab="${name}"]`).click(); await wait(80); if (sub) { $(`[data-act="sumtab"][data-v="${sub}"]`).click(); await wait(120); } };
const settings = async (fn) => { const d = JSON.parse(JSON.stringify(F.docs["config/settings"])); fn(d); F.push("config/settings", d); await wait(150); };
const weeksDoc = async (fn) => { const d = JSON.parse(JSON.stringify(F.docs["config/weeks"])); fn(d); F.push("config/weeks", d); await wait(150); };
const day = (ym, i) => ym + "-" + String(i).padStart(2, "0");
await wait(800);
// BUG: notCountedDays() hard-codes c === "travel", so after Travel is switched to "Counts" in Settings its day is still
// reported as "not counted" while its money is in the budget.
// Run: node .audit/run.mjs --script tests/hunt-entries-travel-flag.js --query 'seed=seed-live.json&now=2026-11-14' --w 402 --h 874
await tab("summary", "budget");
$("#prev").click(); await wait(150);
const t = E("2026-10-10", 700, { c: "travel", n: "Flights" }); delete t.t;
await addEntries("2026-10", [t]);
const before = tx("#weekinfo");
await settings((d) => { d.categories.find((c) => c.id === "travel").excluded = false; });
const out = { before, after: tx("#weekinfo"), head: tx("#budget .head") };
out.pass = /\$2,206\.28/.test(out.head) && !/days? not (counted|in a week)/.test(out.after);
return JSON.stringify(out);
})()
