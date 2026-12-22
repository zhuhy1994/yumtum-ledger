#!/usr/bin/env node
// Runs the real page (via .audit/run.mjs) for each scenario and compares it with tests/oracle-lib.js.
//   node tests/oracle-run.mjs [scenario-name ...]      scenarios come from tests/oracle-scenarios.js
//   BUBBLES=1 prints, per run, the bubbles the page shows.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."), require = createRequire(import.meta.url);
const { oracle, compare } = require("./oracle-lib.js"), { SCENARIOS } = require("./oracle-scenarios.js");
const want = process.argv.slice(2), results = [];
let bad = 0, runs = 0, months = 0;
for (const sc of SCENARIOS) {
  if (want.length && !want.some((w) => sc.name.startsWith(w))) continue;
  const docs = JSON.parse(readFileSync(resolve(ROOT, ".audit", sc.seed), "utf8"));
  for (const now of sc.nows) {
    const nowYm = now.slice(0, 7), list = (sc.months || Object.keys(docs).filter((k) => k.startsWith("months/")).map((k) => k.slice(7)).sort()).filter((m) => m <= nowYm);
    const q = `seed=${sc.seed}&now=${now}&months=${list.join(",")}`;
    const out = execFileSync("node", [".audit/run.mjs", "--script", "tests/oracle-page.js", "--query", q, "--w", "402", "--h", "874"], { cwd: ROOT, maxBuffer: 1 << 26 }).toString();
    let page; try { page = JSON.parse(out.split("\n").find((l) => l.startsWith("{"))); } catch (e) { console.log("UNPARSEABLE", sc.name, now, out.slice(0, 400)); bad++; continue; }
    if (/PAGE ERRORS|CRASH/.test(out)) console.log("page errors", sc.name, now, out.slice(out.search(/PAGE ERRORS|CRASH/), out.search(/PAGE ERRORS|CRASH/) + 300));
    const O = oracle(docs, now); runs++;
    for (const ym of list) {
      months++;
      const exp = O.expect(ym), diffs = compare(exp, page[ym] || { error: "month missing" });
      const bubbles = [...(page[ym].rows || []).filter((r) => r.badges.length).map((r) => r.name + ": " + r.badges.join(", ")), ...((page[ym].alerts || []).map((r) => r.name + ": " + r.badges.join(", ")))];
      results.push({ scenario: sc.name, now, ym, bubbles, diffs, ties: exp.ties });
      diffs.forEach((d) => { bad++;
        const nm = Object.keys(exp.info || {}).find((n) => d.field.startsWith(n)), I = nm && exp.info[nm], why = [];
        if (I) { const { p, c, dP, dC } = I, x15 = (a, b) => 2 * a * dP === 3 * b * dC, x23 = (a, b) => 3 * a * dP === 2 * b * dC;
          if (/Spend$/.test(d.field) && p.c && 100 * Math.abs(c.c - p.c) === 5 * p.c) why.push("spend change exactly 5%");
          if (/bubbles/.test(d.field)) { if (x15(c.c, p.c) || x23(c.c, p.c)) why.push("spend rate exactly 1.5 or 1/1.5"); if (x15(c.n, p.n) || x23(c.n, p.n)) why.push("visits rate exactly 1.5 or 1/1.5");
            if (Math.abs(c.c - p.c) === 2000) why.push("spend change exactly $20"); if (I.other && p.c < 1000) why.push("other category, base under $10"); }
          if (/bubbles/.test(d.field) && /\d\.\d\u00D7/.test(d.page + d.oracle) && !why.length) why.push("x display tie?"); }
        const tie = exp.ties.some((t) => nm && t.includes(nm)) ? " [display tie]" : "";
        console.log(`MISMATCH ${sc.name} now=${now} ${ym} :: ${d.field}${I ? `   [prev ${I.p.n} visits $${(I.p.c / 100).toFixed(2)}, cur ${I.c.n} visits $${(I.c.c / 100).toFixed(2)}, days ${I.dP}->${I.dC}]` : ""}\n    page:   ${d.page}\n    oracle: ${d.oracle}${tie}${why.length ? "\n    why:    " + why.join("; ") : ""}`); });
    }
  }
}
writeFileSync(resolve(ROOT, ".audit/oracle-results-" + (want.join("_") || "all") + ".json"), JSON.stringify(results, null, 1));
console.log(`\n${runs} page runs, ${months} month-screens checked, ${bad} difference(s).`);
if (process.env.BUBBLES) results.forEach((r) => console.log(r.scenario, r.now, r.ym, "=>", r.bubbles.join(" ; ") || "(no bubbles)"));
process.exit(bad ? 1 : 0);
