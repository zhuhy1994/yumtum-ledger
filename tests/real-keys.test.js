// V14.6 (written before the fix): a phone with a physical keyboard. iOS then shows only a small bar, about 69 px high, and none of its own
// keys. The page made room for keys that weren't there and kept part of it afterwards, so Save was left in the middle of the screen
// (found by the independent iOS tests; seen on the website in Safari's simulator). Here the visible area shrinks by that bar only.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const vv = window.visualViewport, full = vv.height; let h = full; Object.defineProperty(vv, "height", { configurable: true, get: () => h });
  const bar = (on) => { h = on ? full - 69 : full; vv.dispatchEvent(new Event("resize")); };
  const tap = async (el) => { el.scrollIntoView({ block: "center" }); await wait(120); const b = el.getBoundingClientRect(); await window.__touch([[b.left + Math.min(60, b.width / 2), b.top + b.height / 2]]); };
  const save = () => $('#sheet button[type="submit"]').getBoundingClientRect(), under = () => Math.round($("#sheet").getBoundingClientRect().bottom - save().bottom);
  await until(() => $$(".entry").length > 5); $('[data-tab="log"]').click(); await wait(200);

  $("#fab").click(); await until(() => !!$("#f-rm")); await wait(450);
  const rest = under(); t("S0", "Save starts at the foot of the form", rest >= 0 && rest < 60, rest);
  for (const id of ["f-rm", "f-venue", "f-amt"]) {
    await tap($("#" + id)); await wait(100); bar(true); await wait(600); $("#" + id).value = id === "f-amt" ? "3.21" : "abc"; $("#" + id).dispatchEvent(new Event("input", { bubbles: true })); await wait(200);
    const r = $("#" + id).getBoundingClientRect(); t("S1 " + id, "the box being typed in can be seen", document.activeElement === $("#" + id) && r.top >= 0 && r.bottom <= h, [r.top, r.bottom, h]);
    $("#" + id).blur(); bar(false); await wait(500);
    t("S2 " + id, "afterwards Save is back at the foot of the form, with no room left for keys", under() === rest && !$("#sheet").style.paddingBottom, [under(), rest, $("#sheet").style.paddingBottom]);
  }
  await tap($('[data-f-who="alex"]')); await wait(200); t("S3", "and the rest of the form still answers", $('[data-f-who="alex"]').getAttribute("aria-pressed") === "true");
  $('#sheetroot [aria-label="Close"]').click(); await wait(300); const c = $('.confirm [data-c="1"]'); if (c) c.click(); await until(() => !$("#sheet")); await wait(650);

  $("#searchbtn").click(); await until(() => !!$("#sq")); await wait(400); const body = $(".sp-body"); if (document.activeElement) document.activeElement.blur(); await wait(300); const pad = getComputedStyle(body).paddingBottom;
  await tap($("#sq")); await wait(100); bar(true); await wait(600); body.scrollTop = 1e6; await wait(150); $("#sq").blur(); bar(false); await wait(500);
  t("S4", "Search, scrolled to its end, keeps no room for keys either", !body.style.paddingBottom && getComputedStyle(body).paddingBottom === pad, [pad, getComputedStyle(body).paddingBottom]);
  delete vv.height;
  return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})();
