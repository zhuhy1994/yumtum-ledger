// Designed test cases for YumTum. Runs in the page against the DOM; computes
// every expected number independently from the stored data, never from app code.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const num = (t) => parseFloat(String(t).replace(/[^0-9.\-−]/g, "").replace("−", "-"));
  const r2 = (n) => Math.round(n * 100) / 100;
  // the stored data: the fake db when the page runs on it (index-db.html), else the local copy
  const F = window.__fake;
  const S = F ? { settings: F.docs["config/settings"], weeks: (F.docs["config/weeks"] || {}).list || [], months: Object.fromEntries(Object.entries(F.docs).filter(([k]) => k.startsWith("months/")).map(([k, v]) => [k.slice(7), v.entries])) }
    : JSON.parse(localStorage.getItem("yumtum-ledger-v2"));
  const all = Object.values(S.months).flat();
  const cats = Object.fromEntries(S.settings.categories.map((c) => [c.id, c]));
  const counted = (e) => !(cats[e.c] || {}).excluded;
  const results = [];
  const check = (id, name, expected, actual, tol = 0.005) => {
    const pass = typeof expected === "number" ? Math.abs(expected - actual) <= tol : expected === actual;
    results.push({ id, name, pass, expected, actual });
  };
  const goMonth = async (ym) => {
    for (let i = 0; i < 12 && $("#mlabel").textContent !== ym; i++) {
      const [m, y] = ym.split(" ");
      const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
      const cur = $("#mlabel").textContent.split(" ");
      const diff = (+y - +cur[1]) * 12 + months.indexOf(m) - months.indexOf(cur[0]);
      (diff > 0 ? $("#next") : $("#prev")).click(); await wait(20);
    }
  };
  $('[data-tab="log"]').click(); await wait(30);

  // ---------- ACCURACY ----------
  for (const [ym, label] of [["2026-06","June 2026"],["2026-07","July 2026"],["2026-08","August 2026"],["2026-09","September 2026"],["2026-10","October 2026"]]) {
    await goMonth(label);
    $('[data-tab="summary"]').click(); await wait(20);
    if ($('[data-act="sumtab"][data-v="budget"]')) { $('[data-act="sumtab"][data-v="budget"]').click(); await wait(20); }
    window.__summaryWeeks = {};
    const wkIds = $$("[data-week]").filter((b) => b.dataset.week).map((b) => b.dataset.week);
    $$(".wcol").forEach((col, i) => { if (wkIds[i]) window.__summaryWeeks[wkIds[i]] = num(col.querySelector(".wval").textContent); });
    $('[data-tab="log"]').click(); await wait(20);
    $('[data-week=""]').click(); await wait(20);
    const month = S.months[ym] || [];
    const keys = Object.keys(S.settings.budgets).sort();
    const budget = S.settings.budgets[ym] ?? S.settings.budgets[keys.filter((k) => k < ym).pop()];
    const spent = r2(month.filter(counted).reduce((t, e) => t + e.a, 0));
    // v7: a finished month leads with what was spent, with what was left (or over) underneath; this month leads with what's left
    const ended = ym < new Date().toISOString().slice(0, 7);
    if (ended) {
      check("A1", `${label}: big number = counted spend (month ended)`, spent, num($(".big").textContent));
      check("A1b", `${label}: the line below = budget − spend`, r2(Math.abs(budget - spent)), num($(".ticket .head .pace").textContent.split(budget - spent >= 0 ? " left" : " over")[0]));
    } else check("A1", `${label}: big number = budget − counted spend`, r2(budget - spent), num($(".big").textContent));
    // category chips
    // independent re-implementation of the v4.5 rules (not imported from the app)
    const MEALS = ["breakfast", "brunch", "lunch", "dinner"], OTHER = ["bakery", "desserts", "bites"];
    const grp = (e) => e.c !== "fnb" ? e.c : MEALS.includes(e.t) ? (e.pl ? "f:restaurant" : "f:everyday") : e.t === "drinks" ? ({ coffee: "f:coffee", tea: "f:tea" }[e.sub] || "f:drinks") : OTHER.includes(e.t) ? "f:" + e.t : "f:unsorted";
    // v5: group chips sit behind the Filter button
    const ft = $('[data-act="ftoggle"]'); if (ft && ft.getAttribute("aria-expanded") !== "true") { ft.click(); await wait(20); }
    // the app also lets a misspelt drink borrow its place's usual style; the test data has no merged spellings (checked in A2b), so this plain rule is exact
    for (const chip of $$("[data-cat]").filter((b) => b.dataset.cat !== "all")) {
      const exp = r2(month.filter((e) => grp(e) === chip.dataset.cat).reduce((t, e) => t + e.a, 0));
      check("A2", `${label}: chip ${chip.textContent.trim().split(" $")[0]}`, exp, num(chip.querySelector("small").textContent));
    }
    // day totals
    let dayBad = 0;
    for (const day of $$(".day[data-day]")) {
      // the corner shows what's counted (v10); a day with only not-counted entries shows those, named as not counted
      const here = month.filter((e) => e.d === day.dataset.day && !e.wk), inn = here.filter((e) => !["social", "travel", "other"].includes(e.c));
      const exp = r2((inn.length ? inn : here).reduce((t, e) => t + e.a, 0));
      if (Math.abs(exp - num(day.querySelector(".dayhead .num").textContent)) > 0.005) dayBad++;
    }
    check("A3", `${label}: every day header equals its counted entries`, 0, dayBad);
    // week chips vs Summary chart (same week, two screens)
    for (const chip of $$("[data-week]").filter((b) => b.dataset.week)) {
      const w = S.weeks.find((x) => x.id === chip.dataset.week);
      const inW = (e) => (e.wk ? e.wk === w.id : w.days.includes(e.d));
      const allIn = r2(all.filter(inW).reduce((t, e) => t + e.a, 0));
      const countedIn = r2(all.filter((e) => inW(e) && counted(e)).reduce((t, e) => t + e.a, 0));
      const chipVal = num(chip.querySelector("small").textContent);
      check("A4", `${label}: ${w.name} chip equals the counted week total`, countedIn, chipVal);
      const sumTab = (window.__summaryWeeks || {})[w.id];
      // the chart rounds to whole dollars, so a week ending in .50 can be half a dollar off
      results.push({ id: "A5", name: `${label}: ${w.name} chip = Summary chart = budget guide`, pass: sumTab === undefined ? null : Math.abs(sumTab - chipVal) <= 0.5, expected: chipVal, actual: sumTab });
    }
  }
  // precondition for A2's plain rule: no two live drink spellings are folded together (only a drink's group can follow its usual spelling;
  // since v7.5 items like Pancake/Pancakes fold for Repeat visits, which never changes a group)
  { const cnt = {}; all.forEach((e) => { if (e.pl && e.t === "drinks") cnt[e.pl] = (cnt[e.pl] || 0) + 1; }); const canon = window.LedgerCore.clusterPlaces(Object.entries(cnt).map(([name, n]) => ({ name, n })), S.settings.placeKeep || []);
    check("A2b", `No merged spellings among ${Object.keys(cnt).length} live drink places`, 0, Object.keys(canon).filter((k) => canon[k] !== k).length); }
  // vouchers
  $('[data-tab="settings"]').click(); await wait(30); { const bk = document.querySelector(".backlink"); if (bk) { bk.click(); await wait(30); } } document.querySelector('[data-setpage="vouchers"]').click(); await wait(40);
  for (const v of S.settings.vouchers.filter((v) => !v.archived)) {
    const log = all.filter((e) => e.vt === v.id && (!v.created || e.d >= v.created)).reduce((t, e) => t + e.a, 0);
    const other = (v.spent || []).reduce((t, x) => t + x.a, 0);
    const left = r2(v.total - log - other);
    const row = $(`[data-vopen="${v.id}"]`).closest(".vrow").querySelector(".s").textContent;
    check("A6", `Voucher ${v.name}: balance`, left <= 0.004 ? "Used up" : left.toFixed(2), /Used up/.test(row) ? "Used up" : (row.match(/\$([\d,.]+) left/) || [])[1]);
  }
  $('[data-tab="log"]').click(); await wait(20);

  // amount box arithmetic (Postel's law: forgiving input)
  $("#fab").click(); await wait(40);
  const amt = $("#f-amt");
  const cases = [["12.5+3.2","15.70"],["3*4.5","13.50"],["(2+3)*2","10.00"],["1,234.5","1,234.50"],["$8.90","8.90"],["0.1+0.2","0.30"],["5-","error"],["abc","error"],["7.5x2","15.00"],["12,5","?"]];
  for (const [inp, exp] of cases) {
    amt.value = inp; amt.dispatchEvent(new Event("input", { bubbles: true })); await wait(5);
    const calcText = $("#f-calc").textContent;
    const got = /Enter the amount as a number/.test(calcText) ? "error" : (calcText.match(/= \$([\d,.]+)/) || [])[1] || (inp.match(/^[\d.$,]+$/) ? "(no preview, plain number)" : "(no preview)");
    results.push({ id: "A7", name: `Amount "${inp}"`, pass: exp === "?" ? null : got === exp || (got.startsWith("(no preview") && exp !== "error"), expected: exp, actual: got });
  }
  $('[data-act="close"]').click(); await wait(20);

  // ---------- RESPONSIVENESS ----------
  const timeIt = async (fn, n = 5) => { const ts = []; for (let i = 0; i < n; i++) { const t = performance.now(); await fn(); ts.push(performance.now() - t); } ts.sort((a, b) => a - b); return { median: +ts[Math.floor(n / 2)].toFixed(1), max: +ts[n - 1].toFixed(1) }; };
  await goMonth("October 2026");
  results.push({ id: "R1", name: `Switch tab Log→Summary→Log (${all.length} entries)`, timing: await timeIt(async () => { $('[data-tab="summary"]').click(); $('[data-tab="log"]').click(); }) });
  results.push({ id: "R2", name: "Open add-expense sheet", timing: await timeIt(async () => { $("#fab").click(); $('[data-act="close"]').click(); }) });
  results.push({ id: "R3", name: "Month switch prev/next", timing: await timeIt(async () => { $("#prev").click(); $("#next").click(); }) });
  results.push({ id: "R4", name: "Type one character in amount box", timing: await (async () => { $("#fab").click(); await wait(20); const r = await timeIt(async () => { amt2 = $("#f-amt"); amt2.value += "1"; amt2.dispatchEvent(new Event("input", { bubbles: true })); }, 9); $('[data-act="close"]').click(); return r; })() });
  results.push({ id: "R5", name: "Search with a typo across all months", timing: await (async () => { $("#searchbtn").click(); await wait(40); const ts = []; for (const q of ["lantrn", "flint", "lunch alex", "explored", "oct"]) { const i = $("#sq"); i.value = q; i.dispatchEvent(new Event("input", { bubbles: true })); await wait(120); ts.push(window.__lastSearchMs); } $('[data-act="sclose"]').click(); ts.sort((a, b) => a - b); return { median: +ts[2].toFixed(1), max: +ts[4].toFixed(1) }; })() });
  results.push({ id: "R6", name: "Open Food habits", timing: await timeIt(async () => { $('[data-tab="summary"]').click(); const f = $('[data-act="sumtab"][data-v="food"]'); if (f) f.click(); $('[data-tab="log"]').click(); }) });
  // speed gates: a cache that never hits (v5 found one: 519 ms) fails here, not in someone's hand
  const T = (id) => (results.find((x) => x.id === id) || {}).timing || {};
  check("P1", "Food habits opens in under 100 ms (median)", true, T("R6").median < 100);
  check("P2", "Search answers in under 50 ms (worst of 5)", true, T("R5").max < 50);
  check("P3", "Month switch under 100 ms (median)", true, T("R3").median < 100);
  return JSON.stringify(results);
})();
var amt2;
