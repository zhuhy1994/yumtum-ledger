// V14.5 (written before the fix): Android's Back button closes what's open, one thing at a time, and only then leaves the app.
// On the Android phone (node .audit/run.mjs --android back) it presses the real Back button. On a computer it presses Escape,
// which the browser sends the same way, so the order is checked in every run. Runs signed in as Alex, or on the welcome page.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const phone = window.__phone, done = () => JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
  // a guard on the way out: without the fix Back leaves the page, and the test would end there. The guard keeps it and counts it.
  // (Chrome on Android skips a history entry made before a real tap, so the guard is set again after each one.)
  let left = 0;
  const guard = () => { if (phone && !(history.state && history.state.guard)) history.pushState({ guard: 1 }, ""); };
  addEventListener("popstate", () => { left++; });
  const press = async () => { if (phone) await phone("back"); else await window.__key("Escape"); await wait(450); if (phone) await phone("stay"); };
  // with the keyboard up, the phone's first Back only puts the keyboard away
  const hideKeys = async () => { if (phone && await phone("keyboard")) { await press(); await wait(300); } };
  const tap = async (el) => { el.scrollIntoView({ block: "center" }); await wait(200); const r = el.getBoundingClientRect(); await window.__touch([[r.left + r.width / 2, r.top + r.height / 2]]); await wait(420); guard(); };
  const setVal = (el, v) => { if (!el) return; el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const asks = () => (($(".confirm") || {}).textContent || "");

  // ---- the welcome page: the screenshots
  if (!(await until(() => $$(".entry").length > 5, 6000))) {
    await tap($('[data-g="shots"]')); t("G0", "the screenshots open", await until(() => $("#shots") && !$("#shots").hidden));
    await press(); t("G1", "Back closes the screenshots and shows the welcome card", $("#shots").hidden && !$("#gate").hidden && left === 0, [$("#shots").hidden, left]);
    if (phone) { // two quick swipes, as people do in a gallery: the second doesn't leave
      await wait(500); await tap($('[data-g="shots"]')); await until(() => !$("#shots").hidden); left = 0;
      await phone("swipe", { side: "right" }); await phone("swipe", { side: "right" }); await wait(500); await phone("stay");
      t("G1b", "two quick swipes close the screenshots and don't leave", $("#shots").hidden && left === 0, [$("#shots").hidden, left]); await wait(500);
      await tap($("#gate h1"));
    }
    if (phone) { left = 0; await press(); t("G2", "on the welcome card, Back leaves as usual", left === 1, left); }
    return done();
  }
  await tap($('[data-tab="log"]'));

  // ---- 1. the Add sheet
  const tint = () => $$('meta[name="theme-color"]').map((m) => m.content).join(), tint0 = tint();
  await tap($("#fab")); t("A0", "the Add sheet opens", !!$("#sheet"));
  if (!phone) t("A0b", "only Android's status bar follows the sheet: elsewhere the colour is left alone", tint() === tint0 && tint0 === "#1E7A4C,#000000", [tint0, tint()]);
  await hideKeys(); await press(); await until(() => !$("#sheet"), 1000);
  t("A1", "Back closes an empty Add sheet and stays in the app", !$("#sheet") && left === 0, [!!$("#sheet"), left]);
  if (!$("#sheet")) await tap($("#fab"));
  await tap($("#f-amt")); setVal($("#f-amt"), "5.55");
  if (phone) {
    t("A2", "the keyboard is up", await phone("keyboard")); left = 0; await press();
    t("A3", "the first Back puts the keyboard away and nothing else", !(await phone("keyboard")) && !!$("#sheet") && !asks() && left === 0, [!!$("#sheet"), left]);
  }
  left = 0; await press();
  t("A4", "with an amount typed, Back asks before throwing it away", !!$("#sheet") && /This expense won't be saved\./.test(asks()) && left === 0, [!!$("#sheet"), asks(), left]);
  left = 0; await press();
  t("A5", "Back on that question keeps editing, with the amount still there", !asks() && !!$("#sheet") && $("#f-amt").value === "5.55" && left === 0, [asks(), !!$("#sheet"), left]);
  left = 0; await press(); if ($('.confirm [data-c="1"]')) await tap($('.confirm [data-c="1"]'));
  t("A6", "Discard closes it", await until(() => !$("#sheet") && !asks(), 1500) && left === 0, [!!$("#sheet"), left]);
  const close = () => $('#sheetroot [aria-label="Close"]');
  if ($("#sheet")) { setVal($("#f-amt"), ""); close().click(); await wait(600); }

  // ---- 2. search, then an entry opened from it, then a change to that entry: three layers
  await tap($("#searchbtn")); await until(() => !!$("#sq")); setVal($("#sq"), "lunch"); await until(() => !!$("#sres [data-edit]")); await wait(600);
  await hideKeys(); t("S0", "search is open", !!$("#sq") && !!$("#sres [data-edit]"));
  await tap($("#sres [data-edit]")); t("S1", "an entry opens over it", !!$("#sheet") && !!$("#sq"));
  setVal($("#f-rm"), "a change"); left = 0; await press();
  t("S2", "the first Back asks about the change", !!asks() && !!$("#sheet") && left === 0, [asks(), left]);
  if ($('.confirm [data-c="1"]')) await tap($('.confirm [data-c="1"]')); else { close().click(); await wait(500); $('.confirm [data-c="1"]').click(); }
  t("S3", "search is still there after the entry closes", await until(() => !$("#sheet"), 1500) && !!$("#sq"));
  left = 0; await press(); t("S4", "the next Back closes search", !$("#sq") && left === 0, [!!$("#sq"), left]);
  if ($("#sq")) { $('[data-act="sclose"]').click(); await wait(400); }

  // ---- 3. a page inside Settings
  await tap($('[data-tab="settings"]')); await until(() => !!$('[data-setpage="places"]')); await tap($('[data-setpage="places"]')); await until(() => !!$('[data-setpage=""]')); t("P0", "Spellings and groupings opens", !!$('[data-setpage=""]'));
  left = 0; await press(); t("P1", "Back returns to Settings", !!$('[data-setpage="places"]') && left === 0, [!!$('[data-setpage="places"]'), left]);

  // ---- 4. a chart's card on Summary
  await tap($('[data-tab="summary"]')); await wait(400);
  // a mark that's really under the finger once it's in the middle of the screen
  const bar = $$("#main [data-tip]:not([data-trend])").find((e) => { e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return at && at.closest("[data-tip]") === e; });
  await tap(bar); t("C0", "tapping a chart shows its card", !!$("#tip.show"));
  left = 0; await press(); t("C1", "Back closes the card and stays on Summary", !$("#tip.show") && $('[data-tab="summary"]').getAttribute("aria-selected") === "true" && left === 0, [!!$("#tip.show"), left]);

  // ---- 5. nothing open: Back does what it always did (only the phone has a Back button to check)
  await tap($('[data-tab="log"]')); await tap($("#fab")); await hideKeys(); await tap(close());
  t("Z0", "× still closes the sheet", await until(() => !$("#sheet"), 1500));
  if (phone) {
    left = 0; await press(); t("Z1", "after closing with ×, one Back leaves: none is swallowed", left === 1, left);
    t("Z2", "and Chrome was in front all along", (await phone("front")) === (window.YumTumShell ? "io.github.zhuhy1994.yumtum" : "com.android.chrome"), await phone("front"));
  }
  return done();
})();
