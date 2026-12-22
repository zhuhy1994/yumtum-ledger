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
// BUG: a booked (future-dated) entry counts as "so far" in the trend/donut but not in the report or the on-pace dot.
// Run: node .audit/run.mjs --script tests/hunt-entries-future-trend.js --query 'seed=seed-live.json&now=2026-11-14' --w 402 --h 874
const n = [];
for (let i = 1; i <= 8; i++) n.push(E(day("2026-11", i), 10));
n.push(E("2026-11-25", 500, { n: "Dinner (Fancy)", t: "dinner", pl: "Fancy" }));   // booked, 11 days ahead of "today" (14 Nov)
n.push(E("2026-11-09", 30, { n: "Dinner (Foo)", t: "dinner", pl: "Foo" }));
await setMonth("2026-11", n);
await tab("summary", "food");
const out = { donutShare: tx("#splitcard .li[data-trend]"), reportShare: tx("#reportcard .rp-shares li") };
$$("#splitcard .li[data-trend]").find(x => /Non-everyday/.test(x.textContent)).click(); await wait(200);
const soFar = +$$("#splitcard .trend-svg circle.pt").pop().getAttribute("data-a");
const paceTxt = tx(".trend-facts");
out.soFarPoint = soFar; out.facts = paceTxt;
const m = /on pace for ~\$([\d,]+)/.exec(paceTxt); const pace = m ? +m[1].replace(",", "") : null;
out.pace = pace;
// expected: "on pace" can never be below what the same chart already shows as spent so far
out.pass = !(pace !== null && pace < soFar);
return JSON.stringify(out);
})()
