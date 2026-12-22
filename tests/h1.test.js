// V13.6 H1: the week tiles, the period box and the budget card show on the Log only; Summary and Settings keep the
// month line (and its arrows), and coming back to the Log brings them back as they were.
(async () => {
  const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const shown = (s) => { const el = $(s); return !!el && !el.hidden && el.getBoundingClientRect().height > 0; };
  const tab = async (n) => { $(`[data-tab="${n}"]`).click(); await wait(250); };
  const until = async (f, ms = 5000) => { const end = Date.now() + ms; while (Date.now() < end) { if (f()) return true; await wait(50); } return false; };
  await wait(800); await tab("log"); // the app reopens on the last tab used (an earlier suite may have left Summary)
  await until(() => shown("#weeks") && shown("#weekinfo") && shown("#budget"));
  t("L1", "the Log shows the weeks, the period box and the budget card", shown("#weeks") && shown("#weekinfo") && shown("#budget"), ["#weeks", "#weekinfo", "#budget"].map(shown));
  for (const n of ["summary", "settings"]) {
    await tab(n);
    t("O-" + n, `${n}: no weeks, period box or budget card`, !shown("#weeks") && !shown("#weekinfo") && !shown("#budget"), ["#weeks", "#weekinfo", "#budget"].map(shown));
    t("M-" + n, `${n}: the month line stays, with its arrows`, shown("#mlabel") && /November 2026/.test($("#mlabel").textContent) && shown("#prev") && shown("#next"));
  }
  t("V1", "the foot of Settings says YumTum V14.5, at 13 px or more", (($(".appver") || {}).textContent || "") === "YumTum V14.5" && parseFloat(getComputedStyle($(".appver")).fontSize) >= 13 && document.querySelector('meta[name="yumtum-version"]').content === "V14.5", ($(".appver") || {}).textContent);
  $("#prev").click(); await wait(250);
  t("M2", "the month arrows still change the month off the Log", /October 2026/.test($("#mlabel").textContent) && !shown("#budget"), $("#mlabel").textContent);
  await tab("log");
  t("L2", "back on the Log, all three return, for the month now on screen", shown("#weeks") && shown("#weekinfo") && shown("#budget") && /Oct/.test($("#weekinfo").textContent), $("#weekinfo").textContent.slice(0, 60));
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
