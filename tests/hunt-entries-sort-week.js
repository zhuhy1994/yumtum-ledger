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
// BUG: "Sort them" (data-cat-go) switches to the Log without clearing the selected week, so the Log can show
// "Nothing under Unsorted here" while the Summary just said 2 entries have no type.
// Run: node .audit/run.mjs --script tests/hunt-entries-sort-week.js --query 'seed=seed-live.json&now=2026-11-14' --w 402 --h 874
const u = (d, a) => { const e = E(d, a, { n: "Mystery" }); delete e.t; return e; };
await tab("summary", "budget");
$("#prev").click(); await wait(150);
await addEntries("2026-10", [u("2026-10-20", 25), u("2026-10-21", 15)]);        // October Week 4
$$("#weekscard [data-wkpick]")[0].click(); await wait(120);                      // Week 1 selected
$('[data-act="sumtab"][data-v="food"]').click(); await wait(150);
const out = { note: tx("#reportcard .rp-sup") };
$('[data-cat-go="f:unsorted"]').click(); await wait(200);
out.rowsInLog = $$(".entry").length; out.log = tx("#main").slice(0, 120);
out.pass = out.rowsInLog === 2;
return JSON.stringify(out);
})()
