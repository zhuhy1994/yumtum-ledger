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
// BUG: the "N entries have no type yet ... Sort them" prompt exists only in the finished-month branch of reportCard();
// the month in progress and the no-previous-month branch never show it, and an all-unsorted month shows an empty list.
// Run: node .audit/run.mjs --script tests/hunt-entries-unsorted-note.js --query 'seed=seed-live.json&now=2026-11-14' --w 402 --h 874
const u = (d, a) => { const e = E(d, a, { n: "Mystery" }); delete e.t; return e; };
const out = {};
const n = []; for (let i = 1; i <= 8; i++) n.push(E(day("2026-11", i), 10));
n.push(u("2026-11-09", 100));
await setMonth("2026-11", n);
await tab("summary", "food");
out.inProgress = { hasNote: !!$("#reportcard [data-cat-go]"), text: tx("#reportcard").slice(0, 160) };
await setMonth("2026-10", []);                          // previous month empty -> "first month" branch
await setMonth("2026-11", [u("2026-11-02", 30), u("2026-11-03", 40)]);
out.noPrev = { hasNote: !!$("#reportcard [data-cat-go]"), text: tx("#reportcard"), emptyList: $("#reportcard .rp-list") && $("#reportcard .rp-list").children.length === 0 };
out.pass = out.inProgress.hasNote && out.noPrev.hasNote;
return JSON.stringify(out);
})()
