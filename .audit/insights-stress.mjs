// Stress test for the insight rules: synthetic months built from real days, so habits stay real while the story changes.
//   node .audit/insights-stress.mjs backups/<folder> [runs]
// A "usual" month resamples logged days from the made-up ledger. Each scenario then bends a usual month (a work burst, a trip, a food switch).
// Reported: what a month-end card says, and whether mid-month alerts catch it early, or cry wolf. Seeded, so runs repeat.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const I = require("../insights.js");
const dir = process.argv[2], RUNS = +(process.argv[3] || 400);
if (!dir) { console.error("usage: node .audit/insights-stress.mjs backups/<folder> [runs]"); process.exit(1); }

let seed = 20261102;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

const MEALS = ["breakfast", "brunch", "lunch", "dinner"];
const group = (e) => (MEALS.includes(e.t) ? (e.pl ? "Non-everyday" : "Everyday") : e.t === "drinks" ? (e.sub === "coffee" ? "Coffee" : e.sub === "tea" ? "Specialty" : "Other drinks") : e.t);
const KEYS = ["Everyday", "Non-everyday", "Coffee", "Specialty", "Other drinks", "bakery", "desserts", "bites"];

const real = readdirSync(join(dir, "months")).filter((f) => /^\d{4}-\d{2}\.json$/.test(f)).sort().map((f) => JSON.parse(readFileSync(join(dir, "months", f), "utf8")).entries || []);
const dayPool = Object.values(real.flat().filter((e) => e.c === "fnb").reduce((o, e) => { (o[e.d] = o[e.d] || []).push(e); return o; }, {})).filter((l) => l.length > 1 || real.length < 6);
const byGroup = Object.fromEntries(KEYS.map((k) => [k, real.flat().filter((e) => e.c === "fnb" && group(e) === k)]));

// a month: 30 days, each logged or not; a logged day is one real day's entries
const usual = (pLog = 0.9) => { const days = []; for (let d = 1; d <= 30; d++) days.push(rnd() < pLog ? pick(dayPool).map((e) => ({ ...e, day: d })) : []); return days; };
const add = (days, from, to, k, perDay, mul = 1) => { for (let d = from; d <= to; d++) { let n = perDay; while (n > 0) { if (rnd() < n && byGroup[k].length) days[d - 1].push({ ...pick(byGroup[k]), day: d, a: pick(byGroup[k]).a * mul }); n -= 1; } } return days; };
const drop = (days, from, to, test, keep = 0) => { for (let d = from; d <= to; d++) days[d - 1] = days[d - 1].filter((e) => !test(e) || rnd() < keep); return days; };
const isG = (k) => (e) => group(e) === k;

const SCENARIOS = {
  "Usual month, usual month": { cur: () => usual(), expect: [] },
  "Usual, with a logging gap (70% of days)": { cur: () => usual(0.7), expect: [] },
  "Work: client dinners all month": { cur: () => add(usual(), 1, 30, "Non-everyday", 0.6), expect: [["Non-everyday", "more"]] },
  "Work: a burst in the first 2 weeks only": { cur: () => add(usual(), 1, 14, "Non-everyday", 0.9), expect: [["Non-everyday", "more"]] },
  "Work: a burst in the last 10 days only": { cur: () => add(usual(), 21, 30, "Non-everyday", 1.2), expect: [["Non-everyday", "more"]] },
  "Work: a coffee habit starts": { cur: () => add(usual(), 1, 30, "Coffee", 0.8), expect: [["Coffee", "more"]] },
  "Work from home: cafes stop": { cur: () => drop(usual(), 1, 30, (e) => ["Coffee", "Non-everyday"].includes(group(e)), 0.15), expect: [["Non-everyday", "less"]] },
  "Food switch: coffee to specialty drinks": { cur: () => { const m = drop(usual(), 1, 30, isG("Coffee"), 0.1); return add(m, 1, 30, "Specialty", 0.6); }, expect: [["Specialty", "more"]] },
  "Food switch: eating out replaces everyday": { cur: () => { const m = drop(usual(), 1, 30, isG("Everyday"), 0.3); return add(m, 1, 30, "Non-everyday", 0.8); }, expect: [["Everyday", "less"], ["Non-everyday", "more"]] },
  "Travel: 12 days away, nothing logged": { cur: () => { const m = usual(); for (let d = 9; d <= 20; d++) m[d - 1] = []; return m; }, expect: [] },
  "Travel: 10 days away, meals logged as named": { cur: () => { const m = usual(); for (let d = 11; d <= 20; d++) m[d - 1] = []; return add(m, 11, 20, "Non-everyday", 2, 1.3); }, expect: [["Non-everyday", "more"]] },
  "The month after a trip (base had 12 days away)": { prev: () => { const m = usual(); for (let d = 9; d <= 20; d++) m[d - 1] = []; return m; }, cur: () => usual(), expect: [] },
  "The month after a whole month away (3 days logged)": { prev: () => { const m = usual(); for (let d = 4; d <= 30; d++) m[d - 1] = []; return m; }, cur: () => usual(), expect: [] },
  "A whole month away (3 days logged)": { cur: () => { const m = usual(); for (let d = 4; d <= 30; d++) m[d - 1] = []; return m; }, expect: [] },
};

const stat = (l, k) => { const x = l.filter((e) => group(e) === k); return { n: x.length, a: x.reduce((t, e) => t + e.a, 0) }; };
const logged = (days) => days.filter((d) => d.length).length;

// Month-in-progress rule sets. expected = what the month before would have reached by now, per day logged.
const paced = (o) => (kind, p, c, eP, eC) => {
  if (!p || !eP || !eC || eC < o.warmup) return null;
  if (kind === "count" && p < 5) return null;
  const expected = p * eC / eP, rate = expected ? c / expected : 0, gap = o.projected ? (c - expected) * eP / eC : c - expected, min = kind === "count" ? (o.minCount ?? 5) : (o.minAmount ?? 20);
  if (Math.abs(gap) < min) return null;
  if (gap > 0) return rate >= o.ratio ? "more" : null;
  return rate <= 1 / o.ratio && (o.falls ?? true) ? "less" : null;
};
const SETS = {
  "Old rule (30%, $30 over a month, 5 visits so far)": (kind, p, c, eP, eC) => { if (eC < 7 || c < 5 && kind === "count" || !p || !eP) return null; const r = (c / eC) / (p / eP); if (Math.abs(r - 1) < 0.3) return null; const w = Math.abs(c / eC - p / eP) * eP; if (w < (kind === "count" ? 3 : 30)) return null; return r > 1 ? "more" : "less"; },
  "A: 1.5x, projected gap 5 visits / $20": paced({ warmup: 7, ratio: 1.5, projected: true }),
  "B: 1.5x, already 5 visits / $20 past normal": paced({ warmup: 7, ratio: 1.5 }),
  "C: 1.5x, already 3 visits / $15 past normal": paced({ warmup: 7, ratio: 1.5, minCount: 3, minAmount: 15 }),
  "D: 1.75x, already 3 visits / $15 past normal": paced({ warmup: 7, ratio: 1.75, minCount: 3, minAmount: 15 }),
  "E: as B, but rises only": paced({ warmup: 7, ratio: 1.5, falls: false }),
  "F: as E, from 5 days logged": paced({ warmup: 5, ratio: 1.5, falls: false }),
};
const CUTS = [5, 7, 10, 14, 21];

// what the month-end card says
function monthEnd(prevDays, curDays, keys = KEYS) {
  const P = prevDays.flat(), C = curDays.flat(), eP = logged(prevDays), eC = logged(curDays), out = {};
  for (const k of keys) { const p = stat(P, k), c = stat(C, k); out[k] = { v: I.alert("count", p.n, c.n, eP, eC, I.classifyCount(p.n, c.n)), s: I.alert("amount", p.a, c.a, eP, eC, I.classifyAmount(p.a, c.a)), line: I.classifyCount(p.n, c.n).state, spend: I.classifyAmount(p.a, c.a).state }; }
  return out;
}

const pct = (x, n) => (n ? `${Math.round(x / n * 100)}%` : "-");
const rows = [];
for (const [name, sc] of Object.entries(SCENARIOS)) {
  const tally = { end: 0, endHit: 0, kept: 0, lines: 0 }, mid = Object.fromEntries(Object.keys(SETS).map((s) => [s, { hits: CUTS.map(() => 0), noise: CUTS.map(() => 0), first: 0, sumDay: 0, wrong: 0, flagged: 0 }]));
  for (let run = 0; run < RUNS; run++) {
    const prev = (sc.prev || usual)(), cur = sc.cur(), end = monthEnd(prev, cur);
    for (const k of KEYS) { const r = end[k]; tally.end += !!r.v + !!r.s; tally.lines += 1; tally.kept += r.line === "kept"; }
    if (sc.expect.length && sc.expect.every(([k, d]) => (end[k].v && end[k].v.dir === d) || (end[k].s && end[k].s.dir === d))) tally.endHit++;
    const P = prev.flat(), eP = logged(prev);
    for (const [s, rule] of Object.entries(SETS)) {
      const m = mid[s]; const seen = new Set(); let firstDay = null;
      CUTS.forEach((cut, ci) => {
        const so = cur.slice(0, cut), C = so.flat(), eC = logged(so); let hit = 0, other = 0;
        for (const k of KEYS) { const p = stat(P, k), c = stat(C, k); for (const [kind, x, y] of [["count", p.n, c.n], ["amount", p.a, c.a]]) { const dir = rule(kind, x, y, eP, eC); if (!dir) continue; const want = sc.expect.some(([a, b]) => a === k && b === dir); if (want) hit = 1; else other++; seen.add(`${k}|${kind}|${dir}`); } }
        if (hit) { m.hits[ci]++; if (firstDay === null) firstDay = cut; }
        m.noise[ci] += other;
      });
      if (firstDay !== null) { m.first++; m.sumDay += firstDay; }
      // a flag that the finished month doesn't back up
      for (const f of seen) { const [k, kind, dir] = f.split("|"), r = end[k][kind === "count" ? "v" : "s"]; m.flagged++; const fp = stat(P, k), fc = stat(cur.flat(), k), ratio = kind === "count" ? (fc.n / logged(cur)) / ((fp.n || 1) / eP) : (fc.a / logged(cur)) / ((fp.a || 1) / eP); if (!(r && r.dir === dir) && !(dir === "more" ? ratio >= 1.25 : ratio <= 0.8)) m.wrong++; }
    }
  }
  rows.push({ name, sc, tally, mid });
}

console.log(`${RUNS} runs a scenario, ${dayPool.length} real days in the pool\n`);
console.log("MONTH-END CARD");
console.log("scenario".padEnd(48), "alerts/month".padEnd(13), "story caught".padEnd(13), "visits Maintained");
for (const { name, sc, tally } of rows) console.log(name.padEnd(48), (tally.end / RUNS).toFixed(1).padEnd(13), (sc.expect.length ? pct(tally.endHit, RUNS) : "n/a").padEnd(13), pct(tally.kept, tally.lines));

for (const s of Object.keys(SETS)) {
  console.log(`\nMID-MONTH: ${s}`);
  console.log("scenario".padEnd(48), "caught by day 5/7/10/14/21".padEnd(28), "other flags at 5/7/10/14/21".padEnd(29), "unbacked");
  for (const { name, sc, mid } of rows) { const m = mid[s]; console.log(name.padEnd(48), (sc.expect.length ? m.hits.map((h) => pct(h, RUNS)).join(" ") : "n/a").padEnd(28), m.noise.map((n) => (n / RUNS).toFixed(1)).join(" ").padEnd(29), pct(m.wrong, m.flagged)); }
}

// Where month-end noise comes from when nothing has changed
{ const by = {}; for (let run = 0; run < RUNS; run++) { const end = monthEnd(usual(), usual()); for (const k of KEYS) { by[k] = by[k] || { v: 0, s: 0 }; by[k].v += !!end[k].v; by[k].s += !!end[k].s; } }
  console.log("\nUSUAL vs USUAL, alerts per month by group (visits / spend)"); for (const k of KEYS) console.log(`  ${k.padEnd(14)} ${(by[k].v / RUNS).toFixed(2)} / ${(by[k].s / RUNS).toFixed(2)}`); }

// How the month-end minimums trade noise for catching a real story
{ console.log("\nMONTH-END SENSITIVITY (alerts in a usual month | a burst caught | a switch caught)");
  for (const [ratio, amt] of [[1.5, 20], [1.5, 30], [1.5, 40], [1.75, 20], [1.75, 30], [2, 20], [2, 30]]) {
    const Q = I.policy({ alert: { ratio, count: { minBase: 5, minDelta: 5 }, amount: { minDelta: amt, ratioBase: 10 } } }); let noise = 0, burst = 0, swap = 0;
    const fire = (prev, cur, k, dir) => { const a = stat(prev.flat(), k), c = stat(cur.flat(), k), e = logged(prev), f = logged(cur), v = I.alert("count", a.n, c.n, e, f, I.classifyCount(a.n, c.n, Q), Q), m = I.alert("amount", a.a, c.a, e, f, I.classifyAmount(a.a, c.a, Q), Q); return (v && v.dir === dir) || (m && m.dir === dir); };
    for (let r = 0; r < RUNS; r++) {
      const a = usual(), b = usual(); for (const k of KEYS) { const x = stat(a.flat(), k), y = stat(b.flat(), k), e = logged(a), f = logged(b); noise += !!I.alert("count", x.n, y.n, e, f, I.classifyCount(x.n, y.n, Q), Q) + !!I.alert("amount", x.a, y.a, e, f, I.classifyAmount(x.a, y.a, Q), Q); }
      if (fire(usual(), add(usual(), 1, 14, "Non-everyday", 0.9), "Non-everyday", "more")) burst++;
      if (fire(usual(), add(drop(usual(), 1, 30, isG("Coffee"), 0.1), 1, 30, "Specialty", 0.6), "Specialty", "more")) swap++;
    }
    console.log(`  ${ratio}x, $${amt}`.padEnd(14), (noise / RUNS).toFixed(1).padEnd(6), pct(burst, RUNS).padEnd(6), pct(swap, RUNS));
  } }

// The visits band: how it reads across sizes
console.log("\nVISITS BAND");
for (const [name, f] of Object.entries({ "floor(sqrt) everywhere": (n) => Math.floor(Math.sqrt(n)), "sqrt to 10, then max(3, 10%)": (n) => (n <= 10 ? Math.floor(Math.sqrt(n)) : Math.max(3, Math.floor(n * 0.1))), "sqrt to 10, then max(3, 15%)": (n) => (n <= 10 ? Math.floor(Math.sqrt(n)) : Math.max(3, Math.floor(n * 0.15))), "sqrt to 10, then max(3, 20%)": (n) => (n <= 10 ? Math.floor(Math.sqrt(n)) : Math.max(3, Math.floor(n * 0.2))), "sqrt to 10, then plain 10% (the jump)": (n) => (n <= 10 ? Math.floor(Math.sqrt(n)) : Math.floor(n * 0.1)) })) {
  const fnb = real.map((l) => l.filter((e) => e.c === "fnb")).filter((l) => new Set(l.map((e) => e.d)).size >= 7), kept = [], total = [];
  for (let i = 1; i < fnb.length; i++) for (const k of KEYS) { const p = stat(fnb[i - 1], k).n, c = stat(fnb[i], k).n; if (p < 5) continue; total.push(1); if (Math.abs(c - p) <= f(p)) kept.push(`${p}>${c}`); }
  const shrinks = [...Array(100).keys()].slice(5).some((n) => f(n + 1) < f(n));
  console.log(`  ${name.padEnd(38)} band at 5/10/11/20/30/50/70: ${[5, 10, 11, 20, 30, 50, 70].map(f).join("/")}  ${kept.length} of ${total.length} real rows${shrinks ? "  SHRINKS as the base grows" : ""}: ${kept.join(" ")}`);
}
