// V15 (written before the fixes): the rest of what an Android phone does differently: turning it with the keyboard up, no
// on-screen keyboard at all, the keyboard's action key, the address bar, the flash on a tap, and the home-screen icon.
// Only on the Android phone: node .audit/run.mjs --android android
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 4000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await wait(60); } return false; };
  const phone = window.__phone, vv = window.visualViewport, root = document.documentElement;
  const done = () => JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
  if (!phone) { t("X", "runs on the Android phone only", false, "use --android"); return done(); }
  const tap = async (q) => { await until(() => $(q)); const el = $(q); el.scrollIntoView({ block: "center" }); await wait(300); const r = el.getBoundingClientRect(); await window.__touch([[r.left + r.width / 2, r.top + r.height / 2 - vv.offsetTop]]); await wait(450); };
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= vv.offsetTop - 1 && r.bottom <= vv.offsetTop + vv.height + 1; };
  const at = (el) => { const r = el.getBoundingClientRect(); return [root.className, Math.round(r.top), Math.round(r.bottom), Math.round(vv.offsetTop), Math.round(vv.height), innerHeight]; };
  const up = () => innerHeight - vv.height > 100, dock = () => { const s = getComputedStyle($(".tabbar")); return +s.opacity > 0.9 && $(".tabbar").getBoundingClientRect().top < innerHeight; };
  const turn = async (way) => { const w = innerWidth; await phone("rotate", way); await until(() => innerWidth !== w, 6000); await wait(900); };
  await until(() => $$(".entry").length > 5, 8000); $('[data-tab="log"]').click(); await wait(300);

  const away = async () => { if (await phone("keyboard")) await phone("back"); await until(() => !up()); await wait(400); }; // never a Back too many

  // ---- 1. turning the phone with the keyboard up
  try {
    $('[data-tab="settings"]').click(); await wait(300); $('[data-setpage="people"]').click(); await wait(400);
    const field = () => $$('#main input[type="text"], #main input:not([type])').filter((e) => e.offsetParent).pop();
    field().id = field().id || "t-name"; await tap("#" + field().id); await until(up);
    await turn(1); t("R1", "turned on its side with the keyboard up, the app agrees with the phone about whether it's still up", await until(async () => up() === root.classList.contains("kb") && up() === (await phone("keyboard"))), [await phone("keyboard"), ...at(field())]); // (Android usually puts it away)
    await away();
    t("R2", "Back puts the keyboard away there too, and the dock comes back", !root.classList.contains("kb") && dock(), [root.className, dock()]);
    field().id = "t-name"; await tap("#t-name"); await until(up); await turn(0); await wait(400);
    t("R3", "turned upright again: they agree, and the field is in view", await until(() => up() === root.classList.contains("kb") && seen(field())), at(field()));
    await tap("#" + (field().id = "t-name")); await until(up); await wait(400);
    t("R3b", "and tapping the field brings the keyboard back as usual", up() && root.classList.contains("kb") && seen(field()), at(field()));
    await away();
    t("R4", "and everything is back afterwards", !root.classList.contains("kb") && dock(), [root.className, dock()]);
  } finally { await phone("rotate", 0); }
  document.activeElement.blur(); $('[data-tab="log"]').click(); await wait(500);

  // ---- 2. a phone with its own keyboard (or a floating one): nothing covers the page, so nothing makes way for it
  try {
    await phone("nokeys", true); await tap("#fab"); await tap("#f-amt"); await wait(700);
    const save = $("#sheet [type=submit]");
    t("N1", "with no keyboard on the screen, no room is kept for one", !up() && !root.classList.contains("kb") && parseFloat(getComputedStyle($("#sheet")).paddingBottom) < 80, [root.className, getComputedStyle($("#sheet")).paddingBottom]);
    t("N2", "and Save stays pinned in view", seen(save), at(save));
  } finally { await phone("nokeys", false); }
  $('#sheetroot [aria-label="Close"]').click(); await wait(500);

  // ---- 3. the action key
  await tap("#fab"); await tap("#f-amt"); await until(up); await wait(300);
  const act = await phone("ime"); t("K1", "the amount's keyboard ends with Done, not a jump past the type", act === "done", act);
  await phone("enter"); await until(() => !up()); await wait(300);
  t("K2", "Done puts the keyboard away and stays on the form", !up() && !!$("#sheet") && !root.classList.contains("kb"), [up(), !!$("#sheet"), root.className]);
  $('#sheetroot [aria-label="Close"]').click(); await wait(500);

  // ---- 4. smaller things
  t("H1", "a tap flashes no box over charts and switches", /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle($(".wrap")).webkitTapHighlightColor), getComputedStyle($(".wrap")).webkitTapHighlightColor);
  $('[data-tab="summary"]').click(); await wait(500);
  const key = $("#main .legend [data-trend]"); if (key) { key.scrollIntoView({ block: "center" }); await wait(200); key.click(); await wait(700); }
  const box = $(".trend-scroll"); if (box) box.dataset.mark = "1";
  const h = innerHeight; scrollTo(0, 0); await wait(200);
  for (let i = 0; i < 3; i++) { await window.__touch([[200, 600], [200, 500], [200, 250]], 200); await wait(400); }
  dispatchEvent(new Event("resize")); await wait(500); // the address bar's own resize, whether or not this Chrome sent one
  t("B1", "the address bar coming and going doesn't redraw an open trend", !!box && !!$(".trend-scroll") && $(".trend-scroll").dataset.mark === "1", [!!box, h, innerHeight]);
  const man = await (await fetch("/web/manifest.webmanifest")).json();
  t("I1", "the home-screen icon is offered for Android's own shapes, not shrunk onto white", man.icons.some((i) => /maskable/.test(i.purpose || "") && i.sizes === "512x512") && man.icons.some((i) => !i.purpose || /any/.test(i.purpose)), man.icons);
  $('[data-tab="log"]').click(); await wait(300);
  return done();
})();
