/* Change Insights: turns two periods of numbers into statements a person can trust.
   Domain-free: it knows counts, amounts, unit prices and shares, nothing about meals. All numbers live in a policy (plain
   data), and the words that explain the rules are generated from that same policy, so a legend can't drift from the logic.
   The rules, why, and the reviews owed: docs/insights.md. Unit tests: tests/core.test.js (I*).

   Every measure resolves to exactly one state, first match wins:
     none  nothing in either period
     new   nothing before, something now
     thin  a base too small to compare ("few visits"): no arrow, no percentage
     kept  moved less than this measure's normal swing ("Maintained"): no arrow
     up / down  a real change, with its size
   Alerts are separate and rarer: a rate ratio (adjusted for exposure) plus a minimum absolute change. A measure that reads
   "kept" never alerts. A high base that collapses below the minimum still reads as down and can alert: the base is what's
   judged, never the current period. Neither period can alert on less exposure than the warm-up: rates from a few days lie.
   A period in progress uses pace(): the same ratio and minimums, against what the last period had reached by this point. */
(function (root) {
  const POLICY = {
    count: { minBase: 5, pivot: 10, bandPct: 10 },          // band: √base to the pivot, then a percent, never shrinking
    amount: { minBase: 10, bandPct: 5 },
    unit: { minCount: 5, pivot: 10, bandAbs: 2, bandPct: 20 }, // below the pivot in money, above it in percent; they meet there
    share: { bandPts: 2 },
    alert: { ratio: 1.5, count: { minBase: 5, minDelta: 5 }, amount: { minDelta: 20, ratioBase: 10 } }, // under ratioBase: shown in money
    warmup: { minExposure: 7 },                             // a period says nothing, or can't alert, until this much is logged
    pace: { falls: false },                                 // in progress: catch bursts; a slow start proves little
  };
  // merge a policy's overrides, one level deep (null switches a rule off)
  const policy = (over = {}, base = POLICY) => Object.fromEntries(Object.keys(base).map((k) => [k, over[k] === null ? null : { ...base[k], ...(over[k] || {}) }]));

  const countBand = (n, P = POLICY) => { const C = P.count, root = (x) => Math.floor(Math.sqrt(x)); return n <= C.pivot ? root(n) : Math.max(root(C.pivot), Math.floor(n * C.bandPct / 100)); };
  const pctOf = (c, p) => (p ? (c - p) / p * 100 : null);
  // exact edges must land the same way every time: 85.05 from 81 is 5%, not the 4.9999999999999964 a float says
  const clean = (x) => Math.round(x * 1e8) / 1e8;
  const moved = (p, c) => ({ state: c > p ? "up" : "down", delta: c - p, pct: pctOf(c, p) });

  function classifyCount(p, c, P = POLICY) {
    if (!p && !c) return { state: "none" };
    if (!p) return { state: "new", delta: c };
    if (p < P.count.minBase) return { state: "thin", delta: c - p, thinIn: "prev" };
    return Math.abs(c - p) <= countBand(p, P) ? { state: "kept", delta: c - p } : moved(p, c);
  }
  function classifyAmount(p, c, P = POLICY) {
    if (p < 0.005 && c < 0.005) return { state: "none" };
    if (p < 0.005) return { state: "new", delta: c };
    if (p < P.amount.minBase) return { state: "thin", delta: c - p, thinIn: "prev" };
    return clean(Math.abs(pctOf(c, p))) < P.amount.bandPct ? { state: "kept", delta: c - p } : moved(p, c);
  }
  // A unit price needs enough purchases in BOTH periods. Small prices compare in money (20% of $4 means nothing), larger in percent.
  function classifyUnit(pAvg, cAvg, pN, cN, P = POLICY) {
    if (!cN) return { state: "none" };
    if (pN < P.unit.minCount) return { state: "thin", thinIn: "prev" };
    if (cN < P.unit.minCount) return { state: "thin", thinIn: "cur" };
    const d = cAvg - pAvg, money = pAvg < P.unit.pivot;
    const inBand = money ? clean(Math.abs(d)) <= P.unit.bandAbs : clean(Math.abs(pctOf(cAvg, pAvg))) <= P.unit.bandPct;
    return inBand ? { state: "kept", delta: d, inMoney: money } : { ...moved(pAvg, cAvg), inMoney: money };
  }
  const classifyShare = (p, c, P = POLICY) => (clean(Math.abs(c - p)) < P.share.bandPts ? { state: "kept", delta: c - p } : { state: c > p ? "up" : "down", delta: c - p });

  // A rate ratio over exposure (e.g. days logged), mirrored for falls. `line` is the measure's state: "kept" and "thin" counts stay quiet.
  function alert(kind, p, c, expP, expC, line, P = POLICY) {
    const A = P.alert; if (!A || !A[kind] || !p || !expP || !expC || line.state === "kept" || line.state === "new" || warmingUp(expP, P) || warmingUp(expC, P)) return null;
    const R = A[kind]; if (R.minBase && p < R.minBase) return null;
    const d = clean(c - p); if (Math.abs(d) < (R.minDelta || 0) || !d) return null;
    const rate = clean((c * expP) / (p * expC)), dir = d > 0 ? "more" : "less";
    if (dir === "more" ? rate < A.ratio : rate > clean(1 / A.ratio)) return null;
    if (dir === "less" && !c) return { dir, x: null, delta: d, gone: true };
    return { dir, x: dir === "more" ? rate : clean((p * expC) / (c * expP)), delta: d, inMoney: !!(R.ratioBase && p < R.ratioBase) };
  }
  // A period in progress against what the last one had reached by this point: the gap has already happened, it isn't projected.
  function pace(kind, p, c, expP, expC, P = POLICY) {
    const A = P.alert; if (!A || !A[kind] || !p || !expP || !expC || warmingUp(expP, P) || warmingUp(expC, P)) return null;
    const R = A[kind]; if (R.minBase && p < R.minBase) return null;
    const expected = p * expC / expP, gap = clean(c - expected), rate = clean((c * expP) / (p * expC)), dir = gap > 0 ? "more" : "less";
    if (!gap || Math.abs(gap) < (R.minDelta || 0) || (dir === "less" && !(P.pace && P.pace.falls))) return null;
    if (dir === "more" ? rate < A.ratio : rate > clean(1 / A.ratio)) return null;
    if (dir === "less" && !c) return { dir, x: null, delta: gap, expected, gone: true };
    return { dir, x: dir === "more" ? rate : clean((p * expC) / (c * expP)), delta: gap, expected, inMoney: !!(R.ratioBase && p < R.ratioBase) };
  }
  function warmingUp(exposure, P = POLICY) { return !!P.warmup && exposure < P.warmup.minExposure; }

  // The rules in words, from the policy itself. `w` supplies the domain's nouns and money format.
  function explain(P = POLICY, w) {
    const m = (x) => w.money(x), A = P.alert, swing = [5, 10, 50].map((n) => `±${countBand(n, P)} at ${n}`).join(", ");
    return {
      kept: `${w.count} within the usual swing for their size (${swing}); ${w.amount} within ${P.amount.bandPct}%; share within ${P.share.bandPts} points; average within ${m(P.unit.bandAbs)} under ${m(P.unit.pivot)}, ${P.unit.bandPct}% above.`,
      thin: `Under ${P.count.minBase} ${w.count} or ${m(P.amount.minBase)} that month, too little to compare.`,
      alert: A && `n× the month before, ${w.exposure}, with at least ${A.count.minDelta} more or fewer ${w.count}, or ${m(A.amount.minDelta)} more or less.`,
      warmup: P.warmup && `Shows once ${P.warmup.minExposure} ${w.exposureUnit} are logged.`,
      pace: A && P.pace && `n× what the month before had reached by this point, ${w.exposure}, and already ${A.count.minDelta} more ${w.count} or ${m(A.amount.minDelta)} more.`,
    };
  }

  root.ChangeInsights = { POLICY, policy, countBand, classifyCount, classifyAmount, classifyUnit, classifyShare, alert, pace, warmingUp, explain };
  if (typeof module !== "undefined") module.exports = root.ChangeInsights;
})(typeof window !== "undefined" ? window : globalThis);
