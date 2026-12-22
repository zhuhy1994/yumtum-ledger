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
// BUG: trendCard treats a month with only Travel entries (a trip) as "logged" and counts it as a real $0 F&B month in the
// average; the report card says "Nothing logged in <month>" for the same month (it looks at F&B only).
// Run: node .audit/run.mjs --script tests/hunt-entries-trip-avg.js --query 'seed=seed-live.json&now=2026-11-14' --w 402 --h 874
await tab("summary", "food");
$("#splitcard .li[data-trend]").click(); await wait(200);
const avg = () => +/Average \$([\d,.]+)/.exec(tx(".trend-facts"))[1].replace(",", "");
await setMonth("2026-09", []);                     // a gap month: left out of the average
const gap = avg();
const trip = E("2026-09-10", 900, { c: "travel", n: "Flights" }); delete trip.t;
await setMonth("2026-09", [trip]);                 // a trip month: no F&B at all
const out = { gapAvg: gap, tripAvg: avg() };
out.pass = out.gapAvg === out.tripAvg;
return JSON.stringify(out);
})()
