/* How many of the rule edges a seed actually exercises (so "no mismatch" means something). node tests/oracle-coverage.js seed-scen-boundary.json ... */
const fs = require("fs"), path = require("path"), { oracle, KEYS, prevYm } = require("./oracle-lib.js");
const files = process.argv.slice(2), tot = {};
const band = (p) => (p <= 10 ? Math.floor(Math.sqrt(p)) : Math.max(3, Math.floor(p / 10)));
for (const f of files) {
  const docs = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../.audit", f), "utf8")), O = oracle(docs, "2030-01-01");
  const yms = Object.keys(docs).filter((k) => k.startsWith("months/")).map((k) => k.slice(7)).sort();
  const hit = (k) => (tot[k] = (tot[k] || 0) + 1);
  for (const ym of yms) {
    const P = prevYm(ym), cur = O.fnbOf(ym), prev = O.fnbOf(P); if (!prev.length) continue;
    const dC = O.days(cur), dP = O.days(prev);
    const gl = [...KEYS.map((k) => ({ k, f: (e) => O.keyOf(e) === k, l: (ym2) => O.fnbOf(ym2) })), { k: "groc", f: () => true, l: (ym2) => (docs["months/" + ym2] ? docs["months/" + ym2].entries.filter((e) => e.c === "grocery").map((e) => ({ ...e, ct: Math.round(e.a * 100) })) : []) }];
    for (const g of gl) {
      const pl = g.l(P).filter(g.f), cl = g.l(ym).filter(g.f), p = pl.length, c = cl.length, pS = pl.reduce((t, e) => t + e.ct, 0), cS = cl.reduce((t, e) => t + e.ct, 0), tag = g.k === "groc" ? "other:" : "fnb:";
      if (p === 4) hit(tag + "visits base 4"); if (p === 5) hit(tag + "visits base 5"); if (p === 10) hit(tag + "visits base 10"); if (p === 11) hit(tag + "visits base 11");
      if (p >= 5 && Math.abs(c - p) === band(p)) hit(tag + "visits change = band (kept)"); if (p >= 5 && Math.abs(c - p) === band(p) + 1) hit(tag + "visits change = band+1 (moved)");
      if (p >= 5 && Math.abs(c - p) === 5) hit(tag + "visits change = 5"); if (p >= 5 && Math.abs(c - p) === 4) hit(tag + "visits change = 4");
      if (pS === 1000) hit(tag + "spend base = $10.00"); if (pS === 999) hit(tag + "spend base = $9.99");
      if (pS && 100 * Math.abs(cS - pS) === 5 * pS) hit(tag + "spend change = exactly 5%"); if (pS && 100 * Math.abs(cS - pS) === 5 * pS - 100 && pS > 99) hit(tag + "spend change = 5% minus a cent");
      if (Math.abs(cS - pS) === 2000) hit(tag + "spend change = exactly $20"); if (Math.abs(cS - pS) === 1999) hit(tag + "spend change = $19.99");
      if (p && dP >= 7 && dC >= 7) {
        if (2 * c * dP === 3 * p * dC) hit(tag + "visits rate = exactly 1.5"); if (3 * c * dP === 2 * p * dC) hit(tag + "visits rate = exactly 1/1.5");
        if (pS && 2 * cS * dP === 3 * pS * dC) hit(tag + "spend rate = exactly 1.5"); if (pS && 3 * cS * dP === 2 * pS * dC) hit(tag + "spend rate = exactly 1/1.5");
        if (pS && 2 * cS * dP === 3 * pS * dC - 1) hit(tag + "spend rate just under 1.5");
      }
      if (g.k !== "groc" && p >= 5 && c >= 5) {
        const num = cS * p - pS * c, den = c * p;
        if (pS < 1000 * p && Math.abs(num) === 200 * den) hit("avg exactly +-$2 (prev avg < $10)"); if (pS < 1000 * p && Math.abs(num) === 200 * den + 1) hit("avg just past $2");
        if (pS >= 1000 * p && 5 * Math.abs(num) === pS * c) hit("avg exactly 20% (prev avg >= $10)"); if (pS >= 1000 * p && pS * p === 1000 * p * p) hit("avg prev exactly $10.00");
        if (pS * c === 1000 * p * c) hit("avg prev exactly $10 (any)");
      }
    }
  }
}
Object.keys(tot).sort().forEach((k) => console.log(String(tot[k]).padStart(4), k));
