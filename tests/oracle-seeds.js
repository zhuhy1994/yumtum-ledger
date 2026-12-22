/* Builds the audit seeds: .audit/seed-scen-*.json  (node tests/oracle-seeds.js). Deterministic: same files every run.
   Scenario seeds copy Jun-Oct 2026 from seed-live.json and replace/add months after it. */
const fs = require("fs"), path = require("path");
const AUD = path.resolve(__dirname, "../.audit"), live = JSON.parse(fs.readFileSync(path.join(AUD, "seed-live.json"), "utf8"));
let seedN = 7; const rnd = () => (seedN = (seedN * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const r2 = (x) => Math.round(x * 100) / 100;
const pad = (n) => String(n).padStart(2, "0");
const write = (name, docs) => fs.writeFileSync(path.join(AUD, name), JSON.stringify(docs));
const base = () => { const d = JSON.parse(JSON.stringify(live)); d["months/2026-11"] = { entries: [], schema: 46 }; return d; };

// ---- a month like October (day numbers kept, amounts wobbled +-8%, ~8% of entries dropped), for any target month ----
let idn = 0; const nid = () => "o" + (++idn).toString(36);
function likeOct(ym, { keepDay = () => true } = {}) {
  const lenOf = new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate(), out = [];
  for (const e of live["months/2026-10"].entries) {
    const day = +e.d.slice(8); if (day > lenOf || !keepDay(day) || rnd() < 0.08) continue;
    const x = { ...e, id: nid(), d: ym + "-" + pad(day), a: r2(e.a * (0.92 + rnd() * 0.16)) };
    delete x.u; delete x.by; out.push(x);
  }
  return out;
}
const ent = (ym, day, extra) => ({ c: "fnb", d: ym + "-" + pad(day), id: nid(), o: 9, vt: null, w: "both", ...extra });
const withNov = (list) => { const d = base(); d["months/2026-11"] = { entries: list, schema: 46 }; return d; };

// 2: a usual month
const usual = likeOct("2026-11");
write("seed-scen-usual.json", withNov(usual));

// 3: work burst: client dinners (named places) in the first two weeks
const burst = usual.concat([[2, "Willow Grain", 168], [3, "Copper Jade", 112.4], [5, "Orchard Fig", 175], [6, "Jetty Seafood", 96.8], [8, "Pear Garden", 124], [9, "Ivory Treasure", 138.6], [11, "Dan Wok Farm", 88.2], [13, "Summer Terrace", 149]]
  .map(([d, pl, a]) => ent("2026-11", d, { a, n: "Dinner (" + pl + ")", pl, t: "dinner" })));
write("seed-scen-burst.json", withNov(burst));

// 4: sudden food switch: coffee stops after day 3, specialty drinks jump from day 4
const sw = usual.filter((e) => !(e.t === "drinks" && e.sub === "coffee" && +e.d.slice(8) > 3));
for (let d = 4; d <= 30; d++) for (let k = 0; k < 2; k++) sw.push(ent("2026-11", d, { a: r2(6.2 + rnd() * 2.4), n: "Specialty drink", t: "drinks", sub: "tea", pl: pick(["Otter Sugar", "ClayMade", "Gilt Cha"]) }));
write("seed-scen-switch.json", withNov(sw));

// 5: travel: 12 days away (8-19) with nothing logged, then December as usual
const trav = likeOct("2026-11", { keepDay: (d) => d < 8 || d > 19 });
const d5 = withNov(trav); d5["months/2026-12"] = { entries: likeOct("2026-12"), schema: 46 }; write("seed-scen-travel.json", d5);

// 6: almost empty month (3 days logged), then December as usual
const sparse = likeOct("2026-11", { keepDay: (d) => d <= 3 });
const d6 = withNov(sparse); d6["months/2026-12"] = { entries: likeOct("2026-12"), schema: 46 }; write("seed-scen-sparse.json", d6);

// ---- 7: boundaries. 16 months (Jun 2026 - Sep 2027); each group walks along the edges of every rule, chosen from the previous month ----
const KEYS = ["every", "rest", "coffee", "tea", "drinks", "bakery", "desserts", "bites"];
const SPEC = { every: { t: "lunch" }, rest: { t: "dinner", pl: "Edge Place" }, coffee: { t: "drinks", sub: "coffee" }, tea: { t: "drinks", sub: "tea" }, drinks: { t: "drinks" }, bakery: { t: "bakery" }, desserts: { t: "desserts" }, bites: { t: "bites" } };
const DAYS = [20, 20, 14, 6, 7, 7, 14, 14, 21, 21, 10, 10, 15, 15, 22, 22];
const band = (p) => (p <= 10 ? Math.floor(Math.sqrt(p)) : Math.max(3, Math.floor(p / 10)));
const ymOf = (k) => { const m = 5 + k; return (2026 + Math.floor(m / 12)) + "-" + pad((m % 12) + 1); };
function boundary(name, rs) {
  seedN = rs; idn = 0;
  const bdocs = base(); delete bdocs["months/2026-11"]; ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10"].forEach((m) => delete bdocs["months/" + m]);
  bdocs["config/settings"].budgets = {};
  const state = {}; // per group: [{n, S}] by month
  for (let k = 0; k < DAYS.length; k++) {
    const ym = ymOf(k), D = DAYS[k], dP = DAYS[k - 1], entries = [], ids = (g) => "b" + k + g;
    KEYS.forEach((g, gi) => {
      const prev = k ? state[g][k - 1] : null; let n, S;
      if (!prev) { n = g === "every" ? D : [9, 12, 5, 4, 10, 6, 11][gi - 1]; S = n * pick([450, 700, 1000, 1250, 2900]); }
      else {
        if (g === "every") n = D;
        else {
          const p = prev.n, c = [p + band(p), p - band(p), p + band(p) + 1, Math.max(0, p - band(p) - 1), p + 5, Math.max(0, p - 5), p + 4, Math.max(0, p - 4),
            Math.ceil(1.5 * p * D / dP), Math.floor(1.5 * p * D / dP), Math.ceil(2 / 3 * p * D / dP), Math.floor(2 / 3 * p * D / dP), 4, 5, 10, 11, 0, 9, 12];
          n = pick(c.filter((x) => x >= 0 && x <= 40));
          if (rnd() < 0.3) n = prev.n;
        }
        const p = prev.S, pA = prev.n ? p / prev.n : 0, sc = [];
        sc.push(p + 2000, Math.max(0, p - 2000), p + 1999, Math.max(0, p - 1999), p + 1, p - 1, 999, 1000, 1001);
        if (p % 20 === 0) sc.push(p * 1.05, p * 1.05 - 1, p * 1.05 + 1, p * 0.95, p * 0.95 + 1, p * 0.95 - 1);
        sc.push(Math.ceil(1.5 * p * D / dP), Math.floor(1.5 * p * D / dP), Math.ceil(2 / 3 * p * D / dP), Math.floor(2 / 3 * p * D / dP), Math.round(p * 1.5), Math.round(p * 2 / 3));
        if (n && pA) { sc.push(Math.round(n * (pA + 200)), Math.max(n, Math.round(n * (pA - 200))), Math.round(n * (pA + 200)) + n, Math.round(n * pA * 1.2), Math.round(n * pA * 1.2) + n, Math.round(n * pA * 0.8), Math.round(n * pA * 0.8) - n, Math.round(n * pA * 0.8) + n); }
        S = pick(sc.filter((x) => x >= 0).map(Math.round));
      }
      if (!n) S = 0; else S = Math.max(k % 3 ? Math.round(S / 20) * 20 : S, n);
      (state[g] = state[g] || []).push({ n, S });
      // spread S over n entries: equal, the remainder cents on the first ones; spread over days 1..D
      for (let i = 0; i < n; i++) {
        const cents = Math.floor(S / n) + (i < S % n ? 1 : 0), day = g === "every" ? i + 1 : ((i * 3 + gi) % D) + 1;
        const w = g === "every" ? (i % 5 < 3 ? "both" : i % 2 ? "alex" : "sam") : "both";
        entries.push({ c: "fnb", d: ym + "-" + pad(day), id: ids(g) + i, n: g, o: i + 1, vt: null, w, a: cents / 100, ...SPEC[g] });
      }
    });
    // the float trap: 0.1 + 0.2 as a literal, in Bites, one month; an unsorted entry in a few months
    if (k === 7) entries.push({ c: "fnb", d: ym + "-02", id: "b7trap", n: "trap", o: 20, vt: null, w: "both", t: "bites", a: 0.1 + 0.2 }), state.bites[k].S += 30, state.bites[k].n += 1;
    if (k % 4 === 2) entries.push({ c: "fnb", d: ym + "-01", id: "b" + k + "uns", n: "No type", o: 21, vt: null, w: "both", a: 5 });
    // Supermarket (counted) and Friends (excluded) alongside
    const gprev = k ? state.groc[k - 1] : null; state.groc = state.groc || [];
    let gn, gS; if (!gprev) { gn = 3; gS = 5400; } else { const p = gprev.n, q = gprev.S, gA = [Math.max(0, p - band(p)), p + band(p), p + band(p) + 1, p, 0, 2]; gn = pick(gA);
      const gs = [q, Math.round(q * 1.05), Math.round(q * 1.05) - 1, Math.round(q * 0.95), Math.ceil(1.5 * q), Math.ceil(1.5 * q) - 1, Math.floor(1.5 * q * D / dP), Math.ceil(1.5 * q * D / dP), Math.floor(2 / 3 * q), 800, 1500, 2999, 1];
      gS = pick(gs); if (!gn) gS = 0; else gS = Math.max(gS, gn); }
    state.groc[k] = { n: gn, S: gS };
    for (let i = 0; i < gn; i++) entries.push({ c: "grocery", d: ym + "-" + pad(((i * 5) % 28) + 1), id: "g" + k + "_" + i, n: "Green Basket", o: 30 + i, vt: null, w: "both", a: (Math.floor(gS / gn) + (i < gS % gn ? 1 : 0)) / 100 });
    entries.push({ c: "social", d: ym + "-03", id: "s" + k, n: "Games night", o: 40, vt: null, w: "both", a: 90 });
    bdocs["months/" + ym] = { entries, schema: 46 };
  }
  
  write(name, bdocs);
}
boundary("seed-scen-boundary.json", 7); boundary("seed-scen-boundary2.json", 1234); boundary("seed-scen-boundary3.json", 98765); boundary("seed-scen-boundary4.json", 424242);

console.log("seeds written to", AUD);

// ---- 7e: hand-made edges: shares exactly 2 points apart, a tiny new spend, a half-cent average, 0.1+0.2, a total within 50 cents ----
(function () {
  const d = base(); ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"].forEach((m) => delete d["months/" + m]);
  const SP = { every: { t: "lunch" }, rest: { t: "dinner", pl: "Edge Place" }, coffee: { t: "drinks", sub: "coffee" }, tea: { t: "drinks", sub: "tea" }, bakery: { t: "bakery" }, desserts: { t: "desserts" }, bites: { t: "bites" } };
  const mk = (ym, spec) => { const out = []; let i = 0; for (const g of Object.keys(spec)) spec[g].forEach((a, j) => out.push({ c: "fnb", d: ym + "-" + pad((j % 10) + 1), id: "e" + ym + g + j, n: g, o: ++i, vt: null, w: g === "every" ? ["both", "both", "both", "alex", "sam"][j % 5] : "both", a, ...SP[g] })); return out; };
  const rep = (n, v) => Array(n).fill(v);
  d["months/2026-06"] = { entries: mk("2026-06", { every: rep(10, 40), coffee: [20, 20, 20, 20, 10, 10], rest: [100, 100, 100], tea: rep(5, 10), bakery: rep(5, 10), desserts: rep(5, 10), bites: rep(5, 10) }), schema: 46 };
  d["months/2026-07"] = { entries: mk("2026-07", { every: rep(10, 42), coffee: [20, 20, 20, 10, 10], rest: [100, 100, 90], tea: rep(5, 10), bakery: rep(6, 10), bites: rep(5, 20) }), schema: 46 };
  d["months/2026-08"] = { entries: mk("2026-08", { every: rep(10, 40), coffee: [20, 20, 20, 20, 10, 10], rest: [100, 100, 90], tea: [3.34, 3.34, 3.34, 3.34, 3.34, 3.37], bakery: [0.1 + 0.2, 59.7], desserts: [0.2], bites: [26.04, 26.04, 26.04, 26.05, 26.05] }), schema: 46 };
  write("seed-scen-edges.json", d);
})();

// ---- 7p: month in progress. Three (full month, month so far) pairs per seed: Jun->Jul, Aug->Sep, Oct->Nov, read at day 7 of the second month.
//         Each group's "so far" visits and spend sit on the edges of the expected pace (1.5x, +5 visits, +$20, just under each). ----
function pace(name, rs) {
  seedN = rs; idn = 0;
  const d = base(); delete d["months/2026-11"]; ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10"].forEach((m) => delete d["months/" + m]);
  const PAIRS = [["2026-06", 14, "2026-07", 7], ["2026-08", 7, "2026-09", 7], ["2026-10", 10, "2026-11", 7]];
  const put = (ym, D, g, n, S, entries, gi) => { if (!n) return; S = Math.max(S, n); for (let i = 0; i < n; i++) { const day = g === "every" ? i + 1 : ((i * 3 + gi) % D) + 1;
    entries.push({ c: "fnb", d: ym + "-" + pad(day), id: "p" + ym + g + i, n: g, o: i + 1, vt: null, w: "both", a: (Math.floor(S / n) + (i < S % n ? 1 : 0)) / 100, ...SPEC[g] }); } };
  for (const [pm, dP, cm, dC] of PAIRS) {
    const pe = [], ce = [];
    KEYS.forEach((g, gi) => {
      let pn, pS, cn, cS;
      pn = g === "every" ? dP : pick([5, 6, 8, 10, 12, 14, 20, 24, 3, 4]); pS = pick([400, 800, 1600, 2000, 4000, 8000, 9990, 12000, 16000]);
      const eN = pn * dC / dP, eS = pS * dC / dP;
      cn = g === "every" ? dC : pick([Math.ceil(1.5 * eN), Math.floor(1.5 * eN), Math.ceil(eN + 5), Math.floor(eN + 5), Math.ceil(eN + 5) - 1, Math.ceil(eN + 4.5), Math.round(eN), 0, Math.ceil(2 * eN)]);
      cS = pick([Math.ceil(1.5 * eS), Math.floor(1.5 * eS), Math.round(1.5 * eS), Math.round(eS + 2000), Math.round(eS + 2000) - 1, Math.round(eS + 2000) + 1, Math.round(eS), Math.round(0.5 * eS), 5, Math.round(3 * eS)]);
      if (pn >= 5 && rnd() < 0.5) { const p5 = pn; cn = g === "every" ? dC : Math.ceil(1.5 * p5 * dC / dP); }
      put(pm, dP, g, pn, pS, pe, gi); put(cm, dC, g, cn, cS, ce, gi);
    });
    // other counted category + an unsorted entry, to be sure they stay out of the "so far" card
    pe.push({ c: "grocery", d: pm + "-02", id: "pg" + pm, n: "Green Basket", o: 30, vt: null, w: "both", a: 60 }); ce.push({ c: "grocery", d: cm + "-02", id: "pg" + cm, n: "Green Basket", o: 30, vt: null, w: "both", a: 200 });
    d["months/" + pm] = { entries: pe, schema: 46 }; d["months/" + cm] = { entries: ce, schema: 46 };
  }
  write(name, d);
}
pace("seed-scen-pace1.json", 11); pace("seed-scen-pace2.json", 222); pace("seed-scen-pace3.json", 3333); pace("seed-scen-pace4.json", 44444); pace("seed-scen-pace5.json", 555);
