// V14.5 (written before the fix): a keyboard that takes its time. Up to V14.4 the field was scrolled into view 350 ms after the tap;
// on an iPhone whose keyboard came later than that, Remarks stayed behind it (seen in the simulator: 617 ms hidden, 346 ms fine).
// A computer has no on-screen keyboard, so this plays one: the visible area shrinks, early or late, as Safari reports it.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const vv = window.visualViewport, full = vv.height;
  let h = full; Object.defineProperty(vv, "height", { configurable: true, get: () => h });
  const keyboard = (left) => { h = left; vv.dispatchEvent(new Event("resize")); };
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= vv.offsetTop - 1 && r.bottom <= vv.offsetTop + h + 1; };
  const at = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), "visible to " + h, document.documentElement.className]; };
  await until(() => $$(".entry").length > 5); $('[data-tab="log"]').click(); await wait(200);
  for (const [id, name, ms, late] of [["early", "a keyboard that comes at once", 150, 0], ["late", "a keyboard that takes 0.6 s", 600, 0], ["grows", "a late one that then changes height", 600, 100]]) {
    $("#fab").click(); await until(() => !!$("#f-rm")); await wait(400); $(".sheet").scrollTop = 0;
    const b = $("#f-rm").getBoundingClientRect(); await window.__touch([[b.left + 60, b.top + b.height / 2]]); // a real tap, so the page has the focus
    await wait(ms); keyboard(full - 387);
    if (late) { await wait(500); keyboard(full - 387 - late); }
    await wait(700);
    t(id, `Remarks is in view with ${name}`, seen($("#f-rm")), at($("#f-rm")));
    $("#f-rm").blur(); keyboard(full); await wait(200); $('#sheetroot [aria-label="Close"]').click(); await until(() => !$("#sheet")); await wait(350);
  }
  t("after", "with the keyboard gone, nothing is left behind", !document.documentElement.classList.contains("kb"), document.documentElement.className);
  delete vv.height;
  return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})();
