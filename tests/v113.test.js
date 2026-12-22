// V11.3: what the three outside reviewers ran into on Tue 10 Nov (made-up data, Week 1 = 1–8 Nov), checked as a user would.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake, weeks = () => F.docs["config/weeks"].list, w1 = () => weeks().find((w) => w.name === "November Week 1");
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const settle = () => wait(450);
  await wait(700);
  $('[data-tab="log"]').click(); await wait(200); // the app remembers the last tab
  const before = w1().days.join();
  // 1. a lunch today, two days after Week 1 ended: no ticked offer to stretch Week 1 over the gap
  $("#fab").click(); await wait(400);
  t("A1", "10 Nov isn't offered to Week 1 (9 Nov sits between)", !$("#f-addweek") && /10 Nov isn't in a week yet/.test($("#f-week").textContent) && !!$("#f-week [data-act='newweek']"), $("#f-week").textContent);
  setVal("#f-amt", "12.50"); $("#sheet").requestSubmit(); await settle();
  t("A2", "saving the lunch leaves Week 1 as it was", w1().days.join() === before, w1().days);
  // 2. the weekly shop: no week that has already ended is picked for it
  $("#fab").click(); await wait(400); $('[data-f-cat="grocery"]').click(); await wait(150);
  t("A3", "Supermarket today: no week is picked, the date shows, and a new week is offered", !$("[data-f-wk][aria-pressed='true']") && !$("#f-date-btn").closest(".field").hidden && !!$("#f-week [data-act='newweek']"), [$("#f-weekpick").textContent, $("#f-week").textContent]);
  $('[data-f-wk]').click(); await wait(80);
  t("A4", "Week 1 can still be picked by hand", $("[data-f-wk][aria-pressed='true']") && $("#f-date-btn").closest(".field").hidden);
  $('[data-act="close"]').click(); await wait(60); { const d = $('.confirm [data-c="1"]'); if (d) d.click(); } await wait(350);
  // 3. the new week then starts on 9 Nov, as a calendar week would
  $$("button").find((b) => /New week/.test(b.textContent)).click(); await wait(400);
  t("A5", "+ New week offers 9–15 Nov", ["2026-11-09", "2026-11-15"].every((d) => $(`[data-wk-day="${d}"]`) && !$(`[data-wk-day="${d}"]`).disabled && $(`[data-wk-day="${d}"]`).getAttribute("aria-pressed") === "true"), $$("[data-wk-day][aria-pressed='true']").map((b) => b.dataset.wkDay));
  $('#wsheet [data-act="close"]').click(); await wait(60); { const d = $('.confirm [data-c="1"]'); if (d) d.click(); } await wait(350);
  // 4. editing shows money as money
  const e = $(".entry[data-edit]"); e.click(); await wait(400);
  t("A6", "editing shows the amount with two decimals", /^\d+\.\d\d$/.test($("#f-amt").value), $("#f-amt").value);
  $('[data-act="close"]').click(); await wait(400);
  // 5. Summary at this width, every month: week labels and the spent rows never run into each other
  const hits = [];
  $('[data-tab="summary"]').click(); await wait(200);
  for (let i = 0; i < 6; i++) {
    const m = ($(".mhead h1, h1") || {}).textContent;
    const tab = $$("button").find((b) => b.textContent.trim() === "Budget"); if (tab) { tab.click(); await wait(200); }
    const L = $$(".wlab").map((x) => x.getBoundingClientRect()); for (let k = 1; k < L.length; k++) if (L[k].left < L[k - 1].right - 0.5) hits.push(m + " week labels " + k);
    $$(".wlab").forEach((x) => { if (x.scrollWidth > x.clientWidth + 1) hits.push(m + " label wider than its bar: " + x.textContent); });
    $$(".wi-tab .ic").forEach((x) => { const n = x.nextElementSibling; if (n && x.getBoundingClientRect().left + x.scrollWidth > n.getBoundingClientRect().left + 1) hits.push(m + " name runs into amount: " + x.textContent); });
    const prev = $('[aria-label="Previous month"]'); if (!prev || prev.disabled) break; prev.click(); await wait(250);
  }
  t("A7", `${innerWidth}px: Summary labels never overlap, any month`, !hits.length, hits);
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
