// V14.5 (written before the fix): the on-screen keyboard on Android never hides what's being typed or the button that saves it,
// and when Back puts the keyboard away the screen goes back to normal, although Android leaves the field selected.
// Only on the Android phone, with its real keyboard and real taps: node .audit/run.mjs --android keyboard
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await wait(60); } return false; };
  const phone = window.__phone, vv = window.visualViewport, root = document.documentElement;
  const done = () => JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
  if (!phone) { t("X", "runs on the Android phone only", false, "use --android"); return done(); }
  // aimed from the top of the visible part: Chrome moves that a little to show a field (visualViewport.offsetTop)
  const tapAt = async (el) => { const r = el.getBoundingClientRect(); await window.__touch([[r.left + r.width / 2 - vv.offsetLeft, r.top + r.height / 2 - vv.offsetTop]]); };
  const still = async (el) => { let y = null; for (let i = 0; i < 15; i++) { const n = el.getBoundingClientRect().top; if (n === y) return; y = n; await wait(150); } }; // stopped moving
  // el, or a selector to wait for: how long a screen takes to draw isn't what's tested here
  const tap = async (el) => { if (typeof el === "string") { const q = el; await until(() => $(q)); el = $(q); } if (!el) throw new Error("nothing to tap after " + (R[R.length - 1] || {}).id); el.scrollIntoView({ block: "center" }); await still(el);
    if (!seen(el)) { const sc = el.closest(".sheet") || document.scrollingElement; sc.scrollTop += el.getBoundingClientRect().top - vv.height * 0.4; await still(el); } // only what a person can see can be tapped
    await tapAt(el); await wait(420); };
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const full = vv.height, up = () => vv.height < full - 120, down = () => vv.height > full - 60;
  // inside the part of the screen the keyboard leaves free, and (V14.6) not behind anything, such as the Save row or the dock
  const clear = (el, r) => [0.25, 0.75].every((f) => { const x = document.elementFromPoint(r.left + Math.min(40, r.width / 2), r.top + r.height * f); return !!x && (el.contains(x) || x.contains(el)); });
  const seen = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= vv.offsetTop - 1 && r.bottom <= vv.offsetTop + vv.height + 1 && clear(el, r); };
  // V14.6: and it stays that way. A page that only looks right while the keyboard is still moving passed before
  const rests = async (el) => { if (!(await until(() => seen(el), 2000))) return false; await wait(800); return seen(el) && root.classList.contains("kb"); };
  const at = (el) => { const r = el ? el.getBoundingClientRect() : {}; return [Math.round(r.top), Math.round(r.bottom), Math.round(vv.offsetTop), Math.round(vv.height)]; };
  const dockThere = () => { const d = $(".tabbar"), r = d.getBoundingClientRect(), s = getComputedStyle(d); return s.visibility !== "hidden" && +s.opacity > 0.9 && r.top < innerHeight - 40 && r.height > 20; };
  // out of a layer: with Back, or by its own button in a Chrome too old to hear Back (the Android 14 test phone)
  const out = async (sel) => { if (window.CloseWatcher) await phone("back"); else { await tapAt($(sel)); } await wait(450); };
  const hide = async () => { await phone("back"); await until(down, 2500); await wait(350); };
  await until(() => $$(".entry").length > 5, 8000); await tap($('[data-tab="log"]'));

  try {
  // ---- the Add sheet
  await tap($("#fab")); await tap("#f-amt");
  t("A1", "the number keyboard comes up for the amount, which stays in view", await until(up) && await rests($("#f-amt")), [at($("#f-amt")), root.className]);
  t("A2", "the sheet's title and × stay in view too", seen($("#sh-title")) && seen($('#sheetroot [aria-label="Close"]')), at($("#sh-title")));
  setVal($("#f-amt"), "3.21");
  await hide();
  t("A3", "Back puts the keyboard away: the sheet is still open and goes back to normal", !!$("#sheet") && !root.classList.contains("kb"), root.className);
  await tap($("#f-amt")); t("A4", "tapping the amount again brings the keyboard back", await until(() => up() && root.classList.contains("kb")) && seen($("#f-amt")), [root.className, at($("#f-amt"))]);
  const name = $("#f-venue") && $("#f-venue").offsetParent ? $("#f-venue") : $("#f-name");
  if (name && name.offsetParent) {
    await tap(name); await until(up); setVal(name, "ko"); await wait(500);
    const box = $(name.id === "f-venue" ? "#f-suggest" : "#f-nsuggest"), first = box && box.querySelector("button");
    t("A5", "the name being typed stays in view, with its first suggestion", seen(name) && (!first || seen(first)), [at(name), first && at(first)]);
    setVal(name, ""); await wait(300);
  }
  await tap($("#f-rm")); t("A6", "Remarks, low on the sheet, is lifted above the keyboard", await until(up) && await rests($("#f-rm")), [at($("#f-rm")), root.className]);
  const again = [];
  for (let i = 0; i < 3; i++) { await hide(); await still($("#f-rm")); await tapAt($("#f-rm")); await until(up); await wait(600); again.push(up() && seen($("#f-rm")) ? "ok" : at($("#f-rm"))); }
  t("A6b", "put away and tapped again, three times over, it's lifted above the keyboard each time", again.every((x) => x === "ok"), again);
  setVal($("#f-rm"), "keyboard test");
  const save = $("#sheet [type=submit]");
  for (let i = 0; i < 6 && !seen(save); i++) { await window.__touch([[200, vv.height - 60], [200, vv.height - 160], [200, 90]], 160); await wait(350); }
  t("A7", "with the keyboard up, the sheet scrolls until Save is above it", up() && seen(save), [up(), at(save)]);
  await tapAt(save); t("A8", "one tap on Save saves, with the keyboard up", await until(() => !$("#sheet"), 2500) && $$(".entry").some((e) => /\$3\.21/.test(e.textContent)), !!$("#sheet"));
  await until(down); await wait(400);
  t("A9", "afterwards the Log is back as it was, with its bar at the foot", down() && !root.classList.contains("kb") && dockThere(), [root.className, dockThere()]);

  // ---- search
  await tap($("#searchbtn")); await until(up);
  t("S1", "search opens with the keyboard up and its box in view", up() && seen($("#sq")), at($("#sq")));
  setVal($("#sq"), "lunch"); await wait(600);
  t("S2", "results show above the keyboard", seen($("#sres [data-edit]")), at($("#sres [data-edit]")));
  await hide();
  const panel = $(".searchpanel").getBoundingClientRect();
  t("S3", "Back puts the keyboard away and the results use the whole screen", !!$("#sq") && !root.classList.contains("kb") && panel.bottom >= innerHeight - 2, [root.className, Math.round(panel.bottom), innerHeight]);
  await out('[data-act="sclose"]'); await until(() => !$("#sq")); await wait(400); // the app ignores taps for a moment after something closes

  // ---- Settings: a name, then the note box with its Send button
  await tap($('[data-tab="settings"]')); await tap('[data-setpage="people"]');
  const who = $$('#main input[type="text"], #main input:not([type])').filter((e) => e.offsetParent).pop();
  await tap(who); t("P1", "a person's name stays in view while it's edited", await until(up) && await until(() => seen(who), 1500), at(who));
  // V14.6 (found by the independent Android tests): the dock steps aside while typing, and takes no taps where a finger can reach. In the browser
  // the page keeps its height, so the unseen dock is behind the keyboard; in the Android app (V15) the page ends above the keys, and it isn't
  const docks = [".tabgroup", "#searchbtn", "#fab"].map((q) => { const e = $(q), r = e.getBoundingClientRect(), y = Math.min(innerHeight - 2, r.top + r.height / 2); return { q, reach: y < vv.offsetTop + vv.height, hit: document.elementsFromPoint(r.left + r.width / 2, y).some((x) => e.contains(x)), y: Math.round(y) }; });
  t("P1b", "the hidden dock takes no taps while the keyboard is up", up() && !docks.some((d) => d.reach && d.hit), [up(), docks, "visible to " + Math.round(vv.offsetTop + vv.height)]);
  await hide(); t("P2", "Back puts the keyboard away and the bar at the foot comes back", !root.classList.contains("kb") && dockThere(), [root.className, dockThere()]);
  scrollTo(0, 0); await wait(200); await out("#main .backlink"); await until(() => !!$('[data-setpage="report"]')); await tap('[data-setpage="report"]'); await tap("#fb-text");
  t("P3", "the note box shows with its Send button above the keyboard", await until(up) && await until(() => seen($("#fb-send")), 1500), at($("#fb-send")));
  await hide(); t("P4", "and the page goes back to normal afterwards", !root.classList.contains("kb") && dockThere(), [root.className, dockThere()]);
  scrollTo(0, 0); await wait(200); await out("#main .backlink"); $('[data-tab="log"]').click(); await wait(200);
  } catch (e) { t("X", "the run finishes", false, String((e && e.stack) || e).slice(0, 200)); }
  return done();
})();
