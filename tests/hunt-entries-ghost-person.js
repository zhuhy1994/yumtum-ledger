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
// BUG: By person silently drops counted spend of a person id that is not in settings (removed on another phone, or a
// stale entry), so the rows no longer add up to the budget's spent figure and the bars do not reach 100%.
// Run: node .audit/run.mjs --script tests/hunt-entries-ghost-person.js --query 'seed=seed-live.json&now=2026-11-14' --w 402 --h 874
await tab("summary", "budget");
$("#prev").click(); await wait(150);
const money = (s) => +String(s).replace(/[^0-9.\-]/g, "");
await addEntries("2026-10", [E("2026-10-22", 100, { w: "ghost" })]);
const spent = money(tx("#budget .head .big"));
const rows = $$("#whocard .row .num").map((x) => money(tx(x)));
const widths = $$("#whocard .track i").map((i) => parseFloat(i.style.width));
const out = { spent, rowsSum: Math.round(rows.reduce((a, b) => a + b, 0) * 100) / 100, widthsSum: Math.round(widths.reduce((a, b) => a + b, 0)) };
out.pass = out.spent === out.rowsSum && out.widthsSum === 100;
return JSON.stringify(out);
})()
