// V14.5 (written before the fix): Android's two ways round, swiping and the three buttons. Only on the Android phone:
//   node .audit/run.mjs --android gestures                 swiping (Back from either side, Home from the bar at the foot)
//   node .audit/run.mjs --android --nav buttons gestures   three buttons at the foot
// Google's rule: nothing to drag inside the Back zones (30 px a side), nothing to tap under the bar at the foot.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await wait(40); } return false; };
  const phone = window.__phone, done = () => JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
  if (!phone) { t("X", "runs on the Android phone only", false, "use --android"); return done(); }
  const swiping = (await phone("nav")) === "gestures", EDGE = 30;
  // a Chrome too old to tell the page about Back (before 126), as on the Android 14 test phone: only the places are checked
  const hears = !!window.YumTumShell || !!window.CloseWatcher, close = async () => { $('#sheetroot [aria-label="Close"]').click(); await wait(450); };
  // see back.test.js: keeps the page when Back isn't caught, and counts it
  let left = 0; const guard = () => { if (!(history.state && history.state.guard)) history.pushState({ guard: 1 }, ""); };
  addEventListener("popstate", () => { left++; });
  const tap = async (q) => { await until(() => (typeof q === "string" ? $(q) : q)); const el = typeof q === "string" ? $(q) : q; el.scrollIntoView({ block: "center" }); await wait(200); const r = el.getBoundingClientRect(); await window.__touch([[r.left + r.width / 2, r.top + r.height / 2 - visualViewport.offsetTop]]); await wait(420); guard(); };
  const swipe = async (o) => { await phone("swipe", o); await wait(450); await phone("stay"); }, setVal = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const probe = document.body.appendChild(Object.assign(document.createElement("div"), { style: "position:fixed;bottom:0;left:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden" }));
  const bar = () => Math.round(probe.getBoundingClientRect().height), foot = (el) => Math.round(innerHeight - el.getBoundingClientRect().bottom);
  const dock = () => $(".tabbar .tabgroup"), sides = (els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < EDGE || r.right > innerWidth - EDGE); });
  await until(() => $$(".entry").length > 5, 8000); await tap('[data-tab="log"]');

  // ---- 1. the foot of the screen
  // in the app (V15) it reaches under the three buttons too, unless the phone's web view is older than 140
  const under = window.YumTumShell ? +(/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1] >= 140 : swiping && hears;
  t("F0", under ? "the page reaches under the bar at the foot" : "the page stops above the foot of the phone", under ? bar() >= 16 : bar() === 0, bar()); // under the bar since Chrome 135
  t("F1", "the dock and + sit clear of the bar, and not needlessly high", [dock(), $("#fab"), $("#searchbtn")].every((e) => foot(e) >= Math.max(bar(), 8) && foot(e) <= Math.max(bar(), 10) + 14), [bar(), foot(dock()), foot($("#fab"))]);
  const grips = $$(".entry[data-drag] .grip");
  t("F2", "the handles that drag an entry are clear of both Back zones", grips.length > 0 && !sides(grips).length, grips.length && [grips[0].getBoundingClientRect().left, grips[0].getBoundingClientRect().right]);
  await tap("#fab"); const save = $("#sheet [type=submit]");
  t("F3", "the sheet's Save sits clear of the bar", foot(save) >= Math.max(bar(), 8), [bar(), foot(save)]);
  setVal($("#f-amt"), "4.40");
  if (hears) { await phone("back"); await wait(450); } else await close();
  t("F4", "a question's Cancel sits clear of the bar", !!$(".confirm") && foot($('.confirm [data-c="0"]')) >= Math.max(bar(), 8), $(".confirm") && foot($('.confirm [data-c="0"]')));
  await tap('.confirm [data-c="1"]'); await until(() => !$("#sheet")); await wait(400);

  if (!hears) { probe.remove(); return done(); }
  if (!swiping) { // the buttons: a drag from the side is only a drag
    await tap("#fab"); await swipe({ side: "left" });
    t("B1", "with three buttons, a drag from the side closes nothing", !!$("#sheet") && left === 0, [!!$("#sheet"), left]);
    await phone("back"); await wait(450); await phone("stay"); t("B2", "and the Back button does", !$("#sheet") && left === 0, [!!$("#sheet"), left]);
    probe.remove(); return done();
  }

  // ---- 2. Back by swiping, from both sides
  for (const side of ["left", "right"]) {
    await tap("#fab"); await swipe({ side });
    t("S1" + side[0], `a swipe from the ${side} closes the sheet and stays in the app`, !$("#sheet") && left === 0, [!!$("#sheet"), left]);
    if ($("#sheet")) { $('#sheetroot [aria-label="Close"]').click(); await wait(500); } left = 0;
  }
  // ---- 3. swipes by accident
  await tap("#fab"); setVal($("#f-amt"), "5.50"); await swipe({ side: "right" });
  t("A1", "with an amount typed, a swipe asks and loses nothing", !!$(".confirm") && $("#f-amt").value === "5.50" && left === 0, [!!$(".confirm"), left]);
  await swipe({ side: "left" });
  t("A2", "a second swipe goes back to the form, amount and all", !$(".confirm") && !!$("#sheet") && $("#f-amt").value === "5.50" && left === 0, [!!$(".confirm"), !!$("#sheet"), left]);
  await swipe({ side: "left", returns: true });
  t("A3", "a swipe that's taken back does nothing", !$(".confirm") && !!$("#sheet") && $("#f-amt").value === "5.50" && left === 0, [!!$(".confirm"), !!$("#sheet"), left]);
  setVal($("#f-amt"), ""); await swipe({ side: "left" }); await until(() => !$("#sheet")); await wait(500);
  await tap("#searchbtn"); await until(() => !!$("#sres [data-edit]")); if (await phone("keyboard")) { await phone("back"); await wait(500); }
  const row = $$("#sres [data-edit]").find((e) => { const r = e.getBoundingClientRect(); return r.top > 200 && r.bottom < innerHeight - 200; }), rr = row.getBoundingClientRect();
  await swipe({ side: "left", y: (rr.top + rr.height / 2 + (await phone("top"))) / (await phone("height")) });
  t("A4", "a swipe that starts over an entry goes back; it doesn't open the entry", !$("#sheet") && !$("#sq") && left === 0, [!!$("#sheet"), !!$("#sq"), left]);
  await wait(500); left = 0;
  await tap("#fab"); await phone("swipe", { side: "left" }); await phone("swipe", { side: "left" }); await wait(500); await phone("stay");
  t("A5", "two quick swipes close the sheet and don't leave the app", !$("#sheet") && left === 0, [!!$("#sheet"), left]);
  await wait(600); await tap("#searchbtn"); if (await phone("keyboard")) { await phone("back"); await wait(500); } left = 0;
  await phone("swipe", { side: "right" }); await phone("swipe", { side: "right" }); await wait(500); await phone("stay");
  t("A5b", "nor when it's search that closes, which happens at once", !$("#sq") && left === 0, [!!$("#sq"), left]);
  await wait(600); left = 0; guard(); await swipe({ side: "right" });
  t("A6", "a swipe with nothing open leaves, as everywhere on Android", left === 1, left);
  probe.remove(); return done();
})();
