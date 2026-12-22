// V13.6 H2: "not counted" is only for spending in categories that don't count; days outside every week read
// "days not in a week" (the period box and Month by month). A Travel day inside a week isn't a day "not in a week".
(async () => {
  const F = window.__fake, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const tx = (s) => ($(s) ? $(s).innerText.replace(/\s+/g, " ").trim() : "");
  await wait(800);
  const ym = "2026-11", inWeek = (F.docs["config/weeks"].list || []).flatMap((w) => w.days).filter((d) => d.startsWith(ym)).sort()[0];
  const top0 = tx("#weekinfo"), n0 = (top0.match(/(\d+) days? not in a week/) || [])[1];
  t("A1", "the period box says days not in a week, never days not counted", /not in a week/.test(top0) && !/days? not counted/.test(top0), top0.slice(0, 120));
  const cur = F.docs["months/" + ym].entries;
  F.push("months/" + ym, { ...F.docs["months/" + ym], entries: [...cur, { id: "h2trip", d: inWeek, a: 321, c: "travel", n: "Train", w: "both", o: 99, vt: null }] }); await wait(300);
  const top1 = tx("#weekinfo");
  t("A2", "a Travel day inside a week doesn't change the count", (top1.match(/(\d+) days? not in a week/) || [])[1] === n0, [inWeek, top0.slice(0, 80), top1.slice(0, 80)]);
  t("A3", "its money shows in a not-counted row (Not counted, or Blocked dates where Travel is one)", /(Not counted|Blocked dates)\s*Travel\s*\$321\.00/.test(top1), top1);
  $('[data-tab="summary"]').click(); await wait(100); const mbBtn = $('[data-act="sumtab"][data-v="budget"]'); if (mbBtn) { mbBtn.click(); await wait(200); }
  const mb = tx("#main");
  t("A4", "Month by month rows say not in a week, not not counted", /days? not in a week/.test(mb) && !/days? not counted/.test(mb), mb.slice(0, 200));
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
