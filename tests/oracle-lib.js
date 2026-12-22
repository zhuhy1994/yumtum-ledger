/* Independent oracle for the Summary > Food screen. Written from the rules in the audit brief, NOT from insights.js / core.js
   (it imports neither). All money is whole cents and every comparison is exact integer arithmetic (cross-multiplied), so
   floating-point cannot decide an edge case. Given the seed documents and a frozen "today", expect(ym) returns what the page
   should show for that month, in the same plain-text shape tests/oracle-page.js extracts from the real page.
   Display rounding is exact half-up. Where the page may legitimately differ only by a float tie, the record carries `ties`. */
"use strict";
const START = "2026-06";
const MN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MS = MN.map((m) => m.slice(0, 3));
const MEALS = ["breakfast", "brunch", "lunch", "dinner"], OTHERS = ["bakery", "desserts", "bites"];
const KEYS = ["every", "rest", "coffee", "tea", "drinks", "bakery", "desserts", "bites"];
const GNAME = { every: "“Everyday” meals", rest: "“Non-everyday” meals", coffee: "Coffee", tea: "Specialty drinks", drinks: "Other drinks", bakery: "Bakery", desserts: "Desserts", bites: "Bites" };
const AVG_KEYS = ["rest", "coffee", "tea"];

const rh = (num, den) => Math.floor((2 * num + den) / (2 * den));            // round half up, num >= 0, den > 0
const isqrt = (n) => { let r = 0; while ((r + 1) * (r + 1) <= n) r++; return r; };
const commas = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
function money(cents, dp = 2) {                                                // |cents| as "$1,234.56" / "$1,235"; sign "−" when negative
  const neg = cents < 0, a = Math.abs(cents);
  if (a >= 999999) throw new Error("oracle: >= $10k not modelled");
  const body = dp === 0 ? commas(String(rh(a, 100))) : commas(String(Math.floor(rh(a, 1) / 100))) + "." + String(rh(a, 1) % 100).padStart(2, "0");
  return (neg ? "−" : "") + "$" + body;
}
const signed = (c, dp = 0) => (c < 0 ? "−" : "+") + money(Math.abs(c), dp);          // rpMoney
const count = (d) => (d < 0 ? "−" : "+") + Math.abs(d);
const prevYm = (ym) => { let [y, m] = ym.split("-").map(Number); m--; if (m < 1) { m = 12; y--; } return y + "-" + String(m).padStart(2, "0"); };
const frac = (num, den) => ({ num, den });                                      // an exact ratio
const tenths = (r) => { const t = rh(10 * r.num, r.den); return (Math.floor(t / 10)) + "." + (t % 10); };      // x.toFixed(1), exact half up
const isTie = (r, mult) => (mult * r.num * 2) % r.den === 0 && ((mult * r.num * 2) / r.den) % 2 === 1;      // lands exactly on a .5 of the shown unit

function oracle(docs, now) {
  const nowYm = now.slice(0, 7), settings = docs["config/settings"] || {}, people = settings.people || [], cats = settings.categories || [];
  const catOf = (id) => cats.find((c) => c.id === id) || { id, name: "Uncategorised" };
  const raw = (ym) => ((docs["months/" + ym] || {}).entries || []).map((e) => ({ ...e, ct: Math.round(e.a * 100) }));
  const fnbOf = (ym) => raw(ym).filter((e) => e.c === "fnb");
  const keyOf = (e) => {
    if (MEALS.includes(e.t)) return e.pl ? "rest" : "every";
    if (e.t === "drinks") return e.sub === "coffee" ? "coffee" : e.sub === "tea" ? "tea" : "drinks";
    if (OTHERS.includes(e.t)) return e.t;
    return "unsorted";
  };
  const sumC = (l) => l.reduce((t, e) => t + e.ct, 0);
  const days = (l) => new Set(l.map((e) => e.d)).size;
  const stat = (l) => ({ n: l.length, c: sumC(l) });

  // ---- classification (exact) ----
  const band = (p) => (p <= 10 ? isqrt(p) : Math.max(3, Math.floor(p / 10)));
  function cVisits(p, c, minBase) {
    if (!p && !c) return { s: "none" };
    if (!p) return { s: "new" };
    if (p < minBase) return { s: "thin" };
    if (Math.abs(c - p) <= band(p)) return { s: "kept" };
    return { s: c > p ? "up" : "down", pct: frac(Math.abs(c - p) * 100, p) };
  }
  function cSpend(p, c, minBaseCents) {
    if (!p && !c) return { s: "none" };
    if (!p) return { s: "new" };
    if (p < minBaseCents) return { s: "thin" };
    if (Math.abs(c - p) * 100 < 5 * p) return { s: "kept" };
    return { s: c > p ? "up" : "down", pct: frac(Math.abs(c - p) * 100, p) };
  }
  function cShare(pA, pT, cA, cT) {       // shares as exact fractions; moves under 2 points = kept
    const pn = pT ? pA : 0, pd = pT || 1, cn = cT ? cA : 0, cd = cT || 1;
    const diff = Math.abs(cn * pd - pn * cd);   // |c/cd - p/pd| * cd*pd
    const kept = diff * 100 < 2 * cd * pd;
    return { kept, c: rh(100 * cn, cd), p: rh(100 * pn, pd), tie: isTie(frac(cn, cd), 100) || isTie(frac(pn, pd), 100) };
  }
  function cUnit(pS, pN, cS, cN) {
    if (!cN) return { s: "none" };
    if (pN < 5) return { s: "thin", in: "prev" };
    if (cN < 5) return { s: "thin", in: "cur" };
    const num = cS * pN - pS * cN, den = cN * pN, money_ = pS < 1000 * pN;     // prev average under $10 ?
    const kept = money_ ? Math.abs(num) <= 200 * den : 5 * Math.abs(num) <= pS * cN;
    if (kept) return { s: "kept" };
    return { s: num > 0 ? "up" : "down", inMoney: money_, cents: rh(Math.abs(num), den), pct: frac(Math.abs(num) * 100, pS * cN) };
  }
  const pctTxt = (r) => rh(r.num, r.den) + "%";

  // ---- exposure-adjusted alert (month over month) and pace (month in progress) ----
  // kind "count": prev >= 5, change >= 5.  kind "amount": change >= $20 (F&B) or any change (other categories).  Both months need 7+ days.
  function alertOf(kind, p, c, dP, dC, line, prof) {
    if (!p || dP < 7 || dC < 7 || line === "kept" || line === "new") return null;
    if (kind === "count") { if (prof !== "fnb" || p < 5 || Math.abs(c - p) < 5) return null; }
    else if (prof === "fnb" && Math.abs(c - p) < 2000) return null;
    if (c === p) return null;
    const more = c > p, up = 2 * c * dP >= 3 * p * dC, down = 3 * c * dP <= 2 * p * dC;   // rate >= 1.5 / rate <= 1/1.5
    if (more ? !up : !down) return null;
    const rate = frac(c * dP, p * dC);
    if (!more && !c) return { dir: "less", gone: true };
    const x = more ? rate : frac(p * dC, c * dP);
    return { dir: more ? "more" : "less", x, delta: c - p, inMoney: kind === "amount" && p < 1000, tie: isTie(x, 10) };
  }
  function paceOf(kind, p, c, dP, dC) {
    if (!p || dP < 7 || dC < 7) return null;
    if (kind === "count" && p < 5) return null;
    const expN = p * dC, expD = dP;                           // expected = expN / expD  (counts, or cents)
    const gapN = c * expD - expN;                              // gap * expD
    if (gapN <= 0) return null;                                // falls are never shown
    if (kind === "count" ? gapN < 5 * expD : gapN < 2000 * expD) return null;
    if (!(2 * c * dP >= 3 * p * dC)) return null;
    const x = frac(c * dP, p * dC);
    return { dir: "more", x, expected: frac(expN, expD), delta: frac(gapN, expD), inMoney: kind === "amount" && p < 1000, tie: isTie(x, 10) };
  }
  const badge = (measure, a) => {
    const w = { visits: { more: "More visits", less: "Fewer visits" }, spend: { more: "More spend", less: "Less spend" } }[measure][a.dir];
    if (a.gone) return w + " · none";
    if (a.inMoney) { const d = a.delta.num !== undefined ? rh(Math.abs(a.delta.num), a.delta.den) * Math.sign(a.delta.num) : a.delta; return w + " · " + signed(d, Math.abs(d) < 100 ? 2 : 0); }
    return w + " · " + tenths(a.x) + "×";
  };

  // ---- text of each state, exactly as the page words it ----
  const few = (word, mon) => word + " in " + mon;
  function visitsTxt(v, p, c, Ps) {
    const by = c - p ? count(c - p) : "";
    if (v.s === "none") return "–";
    if (v.s === "new") return "new (" + by + ")";
    if (v.s === "thin") return few("Few visits", Ps) + (by ? " (" + by + ")" : "");
    if (v.s === "kept") return "Maintained (" + c + ")";
    return (v.s === "up" ? "▲ up " : "▼ down ") + pctTxt(v.pct) + " (" + by + ")";
  }
  function spendTxt(v, p, c, Ps) {
    const d = c - p, by = Math.abs(d) >= 50 ? signed(d, 0) : "";
    if (v.s === "none") return "–";
    if (v.s === "new") return by ? "new (" + by + ")" : "new";      // "new ()" would be a defect: the oracle expects the bare word
    if (v.s === "thin") return few("Little spend", Ps) + (by ? " (" + by + ")" : "");
    if (v.s === "kept") return "Maintained";
    return (v.s === "up" ? "▲ up " : "▼ down ") + pctTxt(v.pct) + " (" + by + ")";
  }
  const unitTxt = (u, Ns, Ps) => u.s === "thin" || u.s === "none" ? few("Few visits", u.in === "prev" ? Ps : Ns)
    : u.s === "kept" ? "Maintained" : (u.s === "up" ? "▲ up " : "▼ down ") + (u.inMoney ? money(u.cents) : pctTxt(u.pct));
  const shareTxt = (sh) => (sh.kept ? sh.c + "% · Maintained" : sh.p + "% " + (sh.c > sh.p ? "▲" : "▼") + " " + sh.c + "%");
  const avgC = (s) => rh(s.c, s.n);                                 // average shown in cents (half-up)
  const avgTie = (s) => (s.n ? isTie(frac(s.c, s.n), 1) : false);

  // ---- one month ----
  function expect(ym) {
    const P = prevYm(ym), N = MN[+ym.slice(5) - 1], PN = MN[+P.slice(5) - 1], Ns = MS[+ym.slice(5) - 1], Ps = MS[+P.slice(5) - 1];
    const partial = ym === nowYm;
    const cur = fnbOf(ym).filter((e) => !partial || e.d <= now), prev = P >= START ? fnbOf(P) : [];
    const by = (l, k) => stat(l.filter((e) => keyOf(e) === k));
    const totC = sumC(cur), totP = sumC(prev), dC = days(cur), dP = days(prev), ties = [];
    const rec = { h2: null, tile: null, empty: null, calm: null, rows: [], alerts: [], shares: [], sup: null, ties };
    if (!prev.length) {
      rec.h2 = N + (partial ? " so far" : " report") + (P < START ? "First month: nothing to compare yet" : "Nothing logged in " + PN + " to compare with");
      const rows = KEYS.map((k) => ({ k, s: by(cur, k) })).filter((r) => r.s.n).sort((a, b) => b.s.c - a.s.c);   // stable on KEYS order
      rec.rows = rows.map((r) => { const sh = totC ? rh(100 * r.s.c, totC) : 0; if (totC && isTie(frac(r.s.c, totC), 100)) ties.push("share " + GNAME[r.k]);
        return { name: GNAME[r.k], amt: money(r.s.c), other: false, badges: [], m: [], l: r.s.n + " visit" + (r.s.n === 1 ? "" : "s") + " · " + sh + "% of F&B" + (AVG_KEYS.includes(r.k) || r.k === "every" ? " · avg " + money(avgC(r.s)) : "") }; });
      return rec;
    }
    if (partial && dC < 7) { rec.h2 = N + " so far"; rec.empty = "Your " + N + " report starts once 7 days are logged (" + dC + " so far)."; return rec; }
    const rows = KEYS.map((k) => {
      const c = by(cur, k), p = by(prev, k), v = cVisits(p.n, c.n, 5), sp = cSpend(p.c, c.c, 1000), sh = cShare(p.c, totP, c.c, totC), u = cUnit(p.c, p.n, c.c, c.n);
      return { k, c, p, v, sp, sh, u };
    });
    const dayNo = +now.slice(8);
    if (partial) {
      rec.h2 = N + " so far" + dayNo + " days · " + dC + " logged · compared with " + PN + ", adjusted for days logged";
      rows.forEach((r) => {
        const av = paceOf("count", r.p.n, r.c.n, dP, dC), as = paceOf("amount", r.p.c, r.c.c, dP, dC);
        if (!av && !as) return;
        const m = [], badges = [];
        if (av) { badges.push(badge("visits", av)); m.push(["Visits", r.c.n + " so far, about " + rh(av.expected.num, av.expected.den) + " by now in " + PN]); if (av.tie) ties.push("x " + GNAME[r.k] + " visits"); if (isTie(av.expected, 1)) ties.push("expected " + GNAME[r.k] + " visits"); }
        if (as) { badges.push(badge("spend", { ...as, delta: as.delta })); m.push(["Spend", money(r.c.c, 0) + " so far, about " + money(rh(as.expected.num, as.expected.den), 0) + " by now in " + PN]); if (as.tie) ties.push("x " + GNAME[r.k] + " spend"); }
        rec.alerts.push({ name: GNAME[r.k], badges, m });
      });
      if (!rec.alerts.length) rec.calm = "Nothing worth noting so far.";
      rec.shares = rows.filter((r) => r.c.n || r.p.n).map((r) => { if (r.sh.tie) ties.push("share " + GNAME[r.k]); return [GNAME[r.k], shareTxt(r.sh)]; });
      return rec;
    }
    // a finished month
    const dTot = totC - totP;
    rec.h2 = N + " vs " + PN + money(totC, 0) + " on F&B, " + (totP >= 1000 && Math.abs(dTot) * 100 < 5 * totP ? "Maintained" : (dTot > 0 ? "▲ up " : "▼ down ") + pctTxt(frac(Math.abs(dTot) * 100, totP)) + " (" + signed(dTot, 0) + ")");
    rec.tile = dC !== dP ? dC + " days loggedvs " + dP + " days logged" : null;
    const orderKey = (r) => (r.k === "every" ? 2 : r.k === "rest" ? 1 : 0);
    const live = rows.filter((r) => r.c.n || r.p.n).sort((a, b) => orderKey(b) - orderKey(a) || Math.abs(b.c.c - b.p.c) - Math.abs(a.c.c - a.p.c));
    rec.order = live.map((r) => GNAME[r.k]); rec.orderKey = live.map((r) => orderKey(r) * 1e9 + Math.abs(r.c.c - r.p.c));
    const everyCur = cur.filter((e) => keyOf(e) === "every"), everyPrev = prev.filter((e) => keyOf(e) === "every");
    rec.info = {};
    rec.rows = live.map((r) => {
      rec.info[GNAME[r.k]] = { p: r.p, c: r.c, dP, dC, share: r.sh };
      const m = [["Visits", visitsTxt(r.v, r.p.n, r.c.n, Ps)], ["Spend", spendTxt(r.sp, r.p.c, r.c.c, Ps)], ["Share of F&B", shareTxt(r.sh)]];
      if (r.sh.tie) ties.push("share " + GNAME[r.k]);
      if (r.k === "every") {
        const who = people.map((pp) => ({ pp, c: stat(everyCur.filter((e) => e.w === pp.id)), p: stat(everyPrev.filter((e) => e.w === pp.id)) })).filter((x) => x.c.n || x.p.n);
        if (who.length) m.push(["Avg per visit", who.map((x) => { if (avgTie(x.c)) ties.push("avg " + x.pp.name); return x.pp.name + (x.c.n ? money(avgC(x.c)) : "–") + unitTxt(cUnit(x.p.c, x.p.n, x.c.c, x.c.n), Ns, Ps); }).join("")]);
      } else if (AVG_KEYS.includes(r.k) && r.c.n) { if (avgTie(r.c)) ties.push("avg " + GNAME[r.k]); m.push(["Avg per visit", money(avgC(r.c)) + " " + unitTxt(r.u, Ns, Ps)]); }
      const av = alertOf("count", r.p.n, r.c.n, dP, dC, r.v.s, "fnb"), as = alertOf("amount", r.p.c, r.c.c, dP, dC, r.sp.s, "fnb");
      if (av && av.tie) ties.push("x " + GNAME[r.k] + " visits"); if (as && as.tie) ties.push("x " + GNAME[r.k] + " spend");
      return { name: GNAME[r.k], amt: money(r.c.c), other: false, badges: [av && badge("visits", av), as && badge("spend", as)].filter(Boolean), m, l: null };
    });
    // other counted categories: no minimums, spend alert only, share of everything counted
    const counted = (ym2) => raw(ym2).filter((e) => !catOf(e.c).excluded);
    const cTot = sumC(counted(ym)), pTot = sumC(counted(P));
    cats.filter((c) => c.id !== "fnb" && !c.excluded).forEach((ct) => {
      const c = stat(raw(ym).filter((e) => e.c === ct.id)), p = stat(raw(P).filter((e) => e.c === ct.id));
      if (!c.n && !p.n) return;
      rec.info[ct.name] = { p, c, dP, dC, other: true };
      const v = cVisits(p.n, c.n, 0), sp = cSpend(p.c, c.c, 0), sh = cShare(p.c, pTot, c.c, cTot);
      const as = alertOf("amount", p.c, c.c, dP, dC, sp.s, "other");
      if (sh.tie) ties.push("share " + ct.name); if (as && as.tie) ties.push("x " + ct.name + " spend");
      rec.rows.push({ name: ct.name, amt: money(c.c), other: true, badges: as ? [badge("spend", as)] : [],
        m: [["Visits", visitsTxt(v, p.n, c.n, Ps)], ["Spend", spendTxt(sp, p.c, c.c, Ps)], ["Share of total monthly spend", shareTxt(sh)]], l: null });
    });
    const uns = cur.filter((e) => keyOf(e) === "unsorted").length;
    if (uns) rec.sup = uns + " entr" + (uns === 1 ? "y has" : "ies have") + " no type yet: counted in the total, but not in a group. Sort " + (uns === 1 ? "it" : "them");
    return rec;
  }
  return { expect, keyOf, fnbOf, days };
}

// ---- compare an expected record with the page's, returning readable differences ----
function compare(exp, got) {
  const out = [], eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (got.error) return [{ field: "page", page: got.error, oracle: "" }];
  ["h2", "tile", "empty", "calm", "sup"].forEach((f) => { if (!eq(exp[f], got[f])) out.push({ field: f, page: got[f], oracle: exp[f] }); });
  const gm = new Map(got.rows.map((r) => [r.name, r])), em = new Map(exp.rows.map((r) => [r.name, r]));
  for (const n of new Set([...gm.keys(), ...em.keys()])) {
    const g = gm.get(n), e = em.get(n);
    if (!g || !e) { out.push({ field: "row " + n, page: g ? "present" : "missing", oracle: e ? "present" : "missing" }); continue; }
    ["amt", "l"].forEach((f) => { if (!eq(e[f], g[f])) out.push({ field: n + " " + f, page: g[f], oracle: e[f] }); });
    if (!eq(e.badges, g.badges)) out.push({ field: n + " bubbles", page: g.badges.join(" | ") || "(none)", oracle: e.badges.join(" | ") || "(none)" });
    const keys = new Set([...e.m.map((x) => x[0]), ...g.m.map((x) => x[0])]);
    for (const k of keys) { const a = (e.m.find((x) => x[0] === k) || [])[1], b = (g.m.find((x) => x[0] === k) || [])[1]; if (a !== b) out.push({ field: n + " / " + k, page: b, oracle: a }); }
  }
  if (exp.order && eq([...gm.keys()].filter((n) => em.has(n)), exp.order) === false) {      // order: only a real inversion counts, ties may fall either way
    const key = new Map(exp.order.map((n, i) => [n, exp.orderKey[i]])), pg = got.rows.map((r) => r.name).filter((n) => key.has(n));
    for (let i = 1; i < pg.length; i++) if (key.get(pg[i - 1]) < key.get(pg[i])) { out.push({ field: "row order", page: pg.join(" > "), oracle: exp.order.join(" > ") }); break; }
  }
  const ag = new Map(got.alerts.map((r) => [r.name, r])), ae = new Map(exp.alerts.map((r) => [r.name, r]));
  for (const n of new Set([...ag.keys(), ...ae.keys()])) {
    const g = ag.get(n), e = ae.get(n);
    if (!eq(e, g)) out.push({ field: "in-progress bubble " + n, page: g ? g.badges.join(" | ") + " :: " + g.m.map((x) => x.join(" ")).join(" ; ") : "(none)", oracle: e ? e.badges.join(" | ") + " :: " + e.m.map((x) => x.join(" ")).join(" ; ") : "(none)" });
  }
  if (!eq(exp.shares, got.shares)) {
    const gs = new Map(got.shares), es = new Map(exp.shares);
    for (const n of new Set([...gs.keys(), ...es.keys()])) if (gs.get(n) !== es.get(n)) out.push({ field: "share list " + n, page: gs.get(n), oracle: es.get(n) });
  }
  return out;
}
module.exports = { oracle, compare, START, prevYm, KEYS, GNAME };
