// The Add/Edit sheet on a phone: in every state it must stay a live scroll area, keep Save reachable, and let the
// keypad be dragged away. Run with real touch (node .audit/run.mjs sheet-402 sheet-840); __touch only exists in Chrome,
// so the touch checks are skipped in the WebKit run, which still checks the layout in real iOS Safari.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const W = innerWidth, H = innerHeight, touch = !!window.__touch;
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const close = async () => { $('[data-act="close"]').click(); await wait(60); const d = $('.confirm [data-c="1"]'); if (d) d.click(); await wait(350); };
  await wait(700);
  const sh = () => $("#sheet");
  // the checks every state must pass
  const live = async (id, what) => {
    await wait(120);
    const s = sh(), over = s.scrollHeight - s.clientHeight;
    t(`${id}a`, `${W}×${H} ${what}: the sheet is a live scroll area`, over >= 1, [s.scrollHeight, s.clientHeight]);
    s.scrollTop = s.scrollHeight; await wait(60);
    const b = s.querySelector(".btnrow:last-child").getBoundingClientRect(), box = s.getBoundingClientRect();
    t(`${id}b`, `${W}×${H} ${what}: Save is fully on screen at the bottom`, b.bottom <= box.bottom + 1 && b.bottom <= innerHeight + 1, [b.bottom, box.bottom, innerHeight]);
    if (touch) {
      s.scrollTop = 0; await wait(40);
      const x = box.left + box.width * 0.75, y0 = box.top + Math.min(box.height * 0.6, 520);
      await __touch(Array.from({ length: 10 }, (_, i) => [x, y0 - i * 18]), 200); await wait(450);
      t(`${id}c`, `${W}×${H} ${what}: a real swipe on the content moves it`, s.scrollTop > 0, s.scrollTop);
      t(`${id}d`, `${W}×${H} ${what}: the swipe didn't move the sheet itself or ask to discard`, !s.style.transform && !$(".confirm"), s.style.transform);
    }
  };
  // 1. every category and type, with and without name suggestions
  $("#fab").click(); await wait(450);
  await live("S1", "Add, F&B, Lunch");
  for (const [k, ty] of [["S2", "dinner"], ["S3", "drinks"], ["S4", "bakery"], ["S5", "bites"]]) { $(`[data-f-type="${ty}"]`).click(); await wait(80); await live(k, `Add, F&B, ${ty}`); }
  $('[data-f-type="dinner"]').click(); await wait(60);
  const v = $("#f-venue"); v.focus(); setVal("#f-venue", "K"); await wait(150);
  await live("S6", "Add, Dinner, typing a name (suggestions open)");
  setVal("#f-venue", ""); v.blur(); await wait(150);
  for (const [k, c] of [["S7", "grocery"], ["S8", "social"]]) { $(`[data-f-cat="${c}"]`).click(); await wait(120); await live(k, `Add, ${c}`); }
  $('[data-f-cat="fnb"]').click(); await wait(120);
  // 2. the keypad: up, then gone (by Return, and by dragging into it), on an empty field and on a filled one
  const amt = $("#f-amt");
  amt.focus(); await wait(400);
  t("K1", `${W}×${H}: the keypad gives the sheet room under the fields`, document.documentElement.classList.contains("kb") || !matchMedia("(pointer: coarse)").matches);
  await live("K2", "keypad up, empty amount");
  setVal("#f-amt", "12.5"); amt.blur(); await wait(400);
  await live("K3", "keypad just closed, amount filled");
  amt.focus(); await wait(400);
  await live("K4", "back in the filled amount, keypad up again");
  if (touch && document.activeElement === amt) {
    const box = sh().getBoundingClientRect(), x = box.left + box.width / 2, y0 = box.top + 260, y1 = innerHeight - 120;
    await __touch([...Array.from({ length: 12 }, (_, i) => [x, y0 + (y1 - y0) * i / 11]), ...Array(8).fill([x, y1])], 500); await wait(300);
    t("K5", `${W}×${H}: dragging down into the keypad from a filled field hides it`, document.activeElement !== amt, document.activeElement && document.activeElement.id);
    await live("K6", "after dragging the keypad away");
    const top = innerHeight - Math.min(325, Math.round((screen.height || innerHeight) * 0.37));
    amt.focus(); await wait(400);
    await __touch(Array.from({ length: 5 }, (_, i) => [x, top - 200 + i * 60]), 70); await wait(250);
    t("K7", `${W}×${H}: a quick flick down into the keypad closes it (no resting needed)`, document.activeElement !== amt, document.activeElement && document.activeElement.id);
    amt.focus(); await wait(400);
    await __touch(Array.from({ length: 8 }, (_, i) => [x, top - 300 + i * 30]), 200); await wait(250);
    t("K8", `${W}×${H}: scrolling that stays above the keypad keeps it open`, document.activeElement === amt, document.activeElement && document.activeElement.id);
    await __touch([[x, top - 160], [x, top - 60], [x, top + 40], [x, top - 80], [x, top - 140]], 50); await wait(250);
    t("K9", `${W}×${H}: reaching the keypad and pulling back up keeps it open`, document.activeElement === amt, document.activeElement && document.activeElement.id);
    amt.blur(); await wait(300);
  }
  await close();
  // 3. search, opened for the first time: a flick into the keypad closes it too
  if (touch && $("#searchbtn, [data-act='search']")) {
    ($("#searchbtn") || $("[data-act='search']")).click(); await wait(400);
    const sq = $("#sq"); sq.focus(); await wait(400);
    const top = innerHeight - Math.min(325, Math.round((screen.height || innerHeight) * 0.37)), x = innerWidth / 2;
    await __touch(Array.from({ length: 5 }, (_, i) => [x, top - 200 + i * 60]), 70); await wait(250);
    t("Q1", `${W}×${H}: search, first open: a flick down into the keypad closes it`, document.activeElement !== sq, document.activeElement && document.activeElement.id);
    const done = $('[data-act="sclose"]'); if (done) { done.click(); await wait(300); }
  }
  // 4. editing an entry
  $('[data-tab="log"]').click(); await wait(80);
  const row = $(".entry[data-edit]"); if (row) { row.click(); await wait(450); await live("E1", "Edit expense"); await close(); }
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
