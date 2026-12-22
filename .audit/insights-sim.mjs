// Re-runs the insight rules on a backup, with the real engine, so a threshold can be judged on real months instead of a hunch.
//   node .audit/insights-sim.mjs backups/<folder>
// Prints how many rows each candidate band would call "Maintained", the alerts by month, and raw vs adjusted for other categories.
// To try a number: change a candidate below, or pass a policy override to I.policy(). Written for the review in docs/insights.md.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const I = require("../insights.js");
const dir = process.argv[2];
if (!dir) { console.error("usage: node .audit/insights-sim.mjs backups/<folder>"); process.exit(1); }

const monthsDir = join(dir, "months");
const logged = (l) => new Set(l.filter((e) => e.c === "fnb").map((e) => e.d)).size;
// a month still warming up has nothing to say, the same as in the app
const months = readdirSync(monthsDir).filter((f) => /^\d{4}-\d{2}\.json$/.test(f)).sort().map((f) => ({ ym: f.slice(0, 7), entries: JSON.parse(readFileSync(join(monthsDir, f), "utf8")).entries || [] })).filter((m) => !I.warmingUp(logged(m.entries)));
const yms = months.map((m) => m.ym), all = months.map((m) => m.entries);
const fnb = all.map((l) => l.filter((e) => e.c === "fnb"));
const days = all.map(logged);

const MEALS = ["breakfast", "brunch", "lunch", "dinner"];
const group = (e) => (MEALS.includes(e.t) ? (e.pl ? "Non-everyday" : "Everyday") : e.t === "drinks" ? (e.sub === "coffee" ? "Coffee" : e.sub === "tea" ? "Specialty" : "Other drinks") : e.t);
const KEYS = ["Everyday", "Non-everyday", "Coffee", "Specialty", "Other drinks", "bakery", "desserts", "bites"];
const stat = (l) => { const a = l.reduce((t, e) => t + Math.round(e.a * 100), 0) / 100; return { n: l.length, a, avg: l.length ? a / l.length : 0 }; };
const pairs = (fn) => { const out = []; for (let i = 1; i < yms.length; i++) for (const k of KEYS) out.push(fn(i, k, stat(fnb[i - 1].filter((e) => group(e) === k)), stat(fnb[i].filter((e) => group(e) === k)))); return out.filter(Boolean); };
const count = (rows, test) => `${rows.filter(test).length} of ${rows.length}`;

console.log(`months ${yms.join(" ")}\ndays logged ${days.join(" ")}\n`);

// Total spend's Maintained band: the open review item
const spend = pairs((i, k, p, c) => (p.a >= I.POLICY.amount.minBase && c.a ? { m: yms[i], k, pct: Math.abs(c.a - p.a) / p.a * 100 } : null));
console.log("SPEND band, rows reading Maintained");
for (const b of [5, 7.5, 10, 15]) console.log(`  ${String(b).padEnd(4)}% ${count(spend, (r) => r.pct < b)}`);
console.log(`  closest to the line: ${[...spend].sort((a, b) => a.pct - b.pct).slice(0, 6).map((r) => `${r.m.slice(5)} ${r.k} ${r.pct.toFixed(1)}%`).join(", ")}\n`);

// Visits' band
const visits = pairs((i, k, p, c) => (p.n >= I.POLICY.count.minBase ? { p: p.n, c: c.n } : null));
console.log("VISITS band, rows reading Maintained");
console.log(`  5%          ${count(visits, (r) => Math.abs(r.c - r.p) / r.p < 0.05)}`);
console.log(`  max(1, 10%) ${count(visits, (r) => Math.abs(r.c - r.p) <= Math.max(1, r.p * 0.1))}`);
console.log(`  floor(sqrt) ${count(visits, (r) => Math.abs(r.c - r.p) <= Math.floor(Math.sqrt(r.p)))}`);
console.log(`  policy now  ${count(visits, (r) => Math.abs(r.c - r.p) <= I.countBand(r.p))}  <- in use (sqrt to ${I.POLICY.count.pivot}, then ${I.POLICY.count.bandPct}%, never shrinking)\n`);

// Average per visit, above the pivot
const unit = pairs((i, k, p, c) => (["Non-everyday", "Coffee", "Specialty"].includes(k) && p.n >= I.POLICY.unit.minCount && c.n >= I.POLICY.unit.minCount ? { p: p.avg, c: c.avg } : null));
for (let i = 1; i < yms.length; i++) for (const w of ["both", "alex", "sam"]) { // "Everyday" is split by person
  const of = (l) => stat(l.filter((e) => group(e) === "Everyday" && e.w === w)), p = of(fnb[i - 1]), c = of(fnb[i]);
  if (p.n >= I.POLICY.unit.minCount && c.n >= I.POLICY.unit.minCount) unit.push({ p: p.avg, c: c.avg });
}
const hi = unit.filter((r) => r.p >= I.POLICY.unit.pivot), lo = unit.filter((r) => r.p < I.POLICY.unit.pivot);
console.log("AVERAGE, rows reading Maintained");
for (const b of [10, 15, 20, 25]) console.log(`  $${I.POLICY.unit.pivot}+ within ${b}%: ${count(hi, (r) => Math.abs(r.c - r.p) / r.p * 100 <= b)}`);
console.log(`  under $${I.POLICY.unit.pivot} within $${I.POLICY.unit.bandAbs}: ${count(lo, (r) => Math.abs(r.c - r.p) <= I.POLICY.unit.bandAbs)}\n`);

// Alerts as the app raises them
console.log("ALERTS by month");
for (let i = 1; i < yms.length; i++) {
  const lines = [];
  for (const k of KEYS) {
    const p = stat(fnb[i - 1].filter((e) => group(e) === k)), c = stat(fnb[i].filter((e) => group(e) === k));
    const v = I.alert("count", p.n, c.n, days[i - 1], days[i], I.classifyCount(p.n, c.n)), s = I.alert("amount", p.a, c.a, days[i - 1], days[i], I.classifyAmount(p.a, c.a));
    const say = (a, w) => a && `${k} ${w} ${a.dir} ${a.gone ? "none" : a.inMoney ? "$" + Math.round(Math.abs(a.delta)) : a.x.toFixed(1) + "x"}`;
    lines.push(say(v, "visits"), say(s, "spend"));
  }
  const on = lines.filter(Boolean);
  console.log(`  ${yms[i]} ${on.length}  ${on.join(" | ")}`);
}

// Other categories: adjusted or raw ratio
console.log("\nSUPERMARKET spend ratio, adjusted vs raw");
const sup = all.map((l) => stat(l.filter((e) => e.c === "grocery")));
for (let i = 1; i < yms.length; i++) {
  if (!sup[i - 1].a) continue;
  const raw = sup[i].a / sup[i - 1].a, adj = (sup[i].a / days[i]) / (sup[i - 1].a / days[i - 1]);
  console.log(`  ${yms[i]} $${sup[i - 1].a.toFixed(0)} to $${sup[i].a.toFixed(0)}: adjusted ${adj.toFixed(2)}x, raw ${raw.toFixed(2)}x`);
}

// Month in progress, replayed: what the card would have said on each day, against what the month ended up as.
// For the review of the rule (docs/insights.md). Includes a month still running.
{
  const every = readdirSync(monthsDir).filter((f) => /^\d{4}-\d{2}\.json$/.test(f)).sort().map((f) => ({ ym: f.slice(0, 7), entries: (JSON.parse(readFileSync(join(monthsDir, f), "utf8")).entries || []).filter((e) => e.c === "fnb") }));
  console.log("\nMONTH IN PROGRESS, replayed (bubbles the card shows on each day; month-end alerts for comparison)");
  for (let i = 1; i < every.length; i++) {
    const prev = every[i - 1].entries, cur = every[i].entries, eP = new Set(prev.map((e) => e.d)).size, last = cur.reduce((m, e) => Math.max(m, +e.d.slice(8)), 0);
    if (!last) continue;
    const say = (upTo) => { const so = cur.filter((e) => +e.d.slice(8) <= upTo), eC = new Set(so.map((e) => e.d)).size, out = [];
      if (I.warmingUp(eC)) return `warming up (${eC} days logged)`;
      for (const k of KEYS) { const p = stat(prev.filter((e) => group(e) === k)), c = stat(so.filter((e) => group(e) === k));
        const v = I.pace("count", p.n, c.n, eP, eC), s = I.pace("amount", p.a, c.a, eP, eC);
        if (v) out.push(`${k} visits ${v.x.toFixed(1)}x (${c.n} vs ~${Math.round(v.expected)})`); if (s) out.push(`${k} spend ${s.inMoney ? "+$" + Math.round(s.delta) : s.x.toFixed(1) + "x"} ($${Math.round(c.a)} vs ~$${Math.round(s.expected)})`); }
      return out.length ? out.join(" | ") : "nothing worth noting"; };
    console.log(`  ${every[i].ym} (logged to day ${last})`);
    for (const d of [7, 10, 14, 21, 28].filter((d) => d <= last)) console.log(`    day ${String(d).padEnd(3)} ${say(d)}`);
    const eC = new Set(cur.map((e) => e.d)).size, end = [];
    for (const k of KEYS) { const p = stat(prev.filter((e) => group(e) === k)), c = stat(cur.filter((e) => group(e) === k));
      for (const [kind, x, y, w] of [["count", p.n, c.n, "visits"], ["amount", p.a, c.a, "spend"]]) { const a = I.alert(kind, x, y, eP, eC, kind === "count" ? I.classifyCount(x, y) : I.classifyAmount(x, y)); if (a) end.push(`${k} ${w} ${a.dir}`); } }
    console.log(`    so far as a whole month: ${end.length ? end.join(" | ") : "no alerts"}`);
  }
}
