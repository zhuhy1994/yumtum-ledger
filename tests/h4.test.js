// V13.6 H4: Settings → Monthly budget says "Carried over from <month>" only when months have different budgets;
// with the same budget for every month (after "apply to all") it says nothing about where it came from.
(async () => {
  const F = window.__fake, $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const settings = async (fn) => { const d = JSON.parse(JSON.stringify(F.docs["config/settings"])); fn(d); F.push("config/settings", d); await wait(250); };
  const hint = () => { const c = $("#budget-amt"); return c ? c.closest(".card").querySelector(".hint").textContent : ""; };
  await wait(800);
  await settings((d) => { d.budgets = { "2026-06": 1750, "2026-07": 1750 }; });
  $('[data-tab="settings"]').click(); await wait(300);
  t("B1", "the same budget for every month: no Carried over note", !!$("#budget-amt") && !/Carried over/.test(hint()) && /this month only, or every recorded month/.test(hint()), hint());
  await settings((d) => { d.budgets = { "2026-06": 1800, "2026-07": 1750 }; });
  $('[data-tab="log"]').click(); await wait(100); $('[data-tab="settings"]').click(); await wait(300);
  t("B2", "different budgets: it says where November's carried over from", /Carried over from July 2026/.test(hint()), hint());
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
