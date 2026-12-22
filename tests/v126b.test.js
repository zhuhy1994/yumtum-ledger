// V12.6: the credit card limit line in a month's first days, when that month is not on the chart yet (held back until a
// week is logged). Its limit must not be the one drawn or named. Fixture: made-up data as of 12 Nov, opened on 2 Dec 2026.
(async () => {
  const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake;
  await wait(1200);
  F.push("config/settings", { ...F.docs["config/settings"], budgets: { ...F.docs["config/settings"].budgets, "2026-11": 1600, "2026-12": 5000 } }); await wait(400);
  $('[data-tab="summary"]').click(); await wait(300); $('[data-act="sumtab"][data-v="budget"]').click(); await wait(600);
  const ct = $("#ctrend"), txt = ct ? ct.textContent : "";
  t("G3", "on 2 Dec the chart's limit is November's $160, not December's $500", ct && !/\$500/.test(txt) && /\$160/.test(txt), txt.slice(-300));
  t("G3b", "…and no step is drawn for the held-back month", ct && !ct.querySelector(".refline") || ((ct.querySelector(".refline").getAttribute("d").match(/[-\d.]+/g) || []).filter((_, i) => i % 2).every((v, i, a) => v === a[0])), ct && ct.querySelector(".refline") && ct.querySelector(".refline").getAttribute("d"));
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
