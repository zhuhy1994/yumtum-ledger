// v9.9 flows: week sheet rules through the real UI, toast, top/bottom pill, search scope, clear buttons. Unit rules are in core.test.js (W*).
// Run in .audit/index-db.html?seed=seed-live.json (made-up data as of 1 Nov 2026: November has Week 1, 1–8 Nov). Evaluate in the page.
(async () => {
  const F = window.__fake, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = []; const t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const weeks = () => F.docs["config/weeks"].list, wk = (name) => weeks().find((w) => w.name === name);
  const confirmYes = async () => { await wait(40); ($('#wk-ask [data-ask="1"]') || $('.confirm [data-c="1"]')).click(); await wait(60); };
  const confirmNo = async () => { await wait(40); ($('#wk-ask [data-ask="0"]') || $('.confirm [data-c="0"]')).click(); await wait(60); };
  const closeSheet = async () => { $('[data-act="close"]').click(); await wait(40); const d = $('.confirm [data-c="1"]'); if (d) d.click(); await wait(280); };
  const day = (d) => $(`#wk-cal [data-wk-day="${d}"]`), tile = (d) => $(`[data-wkrm="${d}"]`), move = (d) => $(`[data-wkmove="${d}"]`);
  const openWeek = async (re) => { $$("[data-week]").find((b) => re.test(b.textContent)).click(); await wait(60); $('[data-act="editweek"]').click(); await wait(80); };
  // wait for saves on the sync queue, not a fixed time
  const pendingNow = () => { try { return Object.keys(JSON.parse(localStorage.getItem("yumtum-pending-v8") || "{}")).length; } catch (e) { return 0; } };
  const settle = async () => { await wait(120); for (let i = 0; i < 400 && (pendingNow() || Object.values(F.inflight).some((n) => n > 0)); i++) await wait(10); await wait(40); };
  await wait(700);
  $('[data-tab="log"]').click(); await wait(60);
  for (let i = 0; i < 8 && $("#mlabel").textContent !== "November 2026"; i++) { $("#next").click(); await wait(40); }

  // ---- new week: prefilled, in order, one month only
  $$('[data-act="newweek"]')[0].click(); await wait(80);
  const nd = $$("#wk-days [data-wkrm]").map((b) => b.dataset.wkrm);
  t("N1", "a new week starts on the first free day after this month's weeks, up to Sunday", nd[0] === "2026-11-09" && nd[nd.length - 1] === "2026-11-15", nd);
  t("N2", "days already in a week can't be tapped", day("2026-11-05").disabled);
  t("N3", "the calendar only has this month: nothing to bomb the page with", !$("#wk-cal [data-cal-m]") && $$("#wk-cal [data-wk-day]").every((b) => b.dataset.wkDay.startsWith("2026-11")));
  t("N4", "tiles use the 3-across grid", getComputedStyle($("#wk-days")).gridTemplateColumns.split(" ").length === 3);
  t("N5", "the old date boxes are gone", !$("#wk-from") && !$('#wsheet input[type="date"]'));
  $("#wsheet").requestSubmit(); await settle();
  t("N6", "Save stores it", (wk("November Week 2") || { days: [] }).days.join() === nd.join(), weeks().map((w) => w.name));

  // ---- move a date (names don't matter: rename Week 2 to something misleading first)
  await openWeek(/Week 2/); setVal("#wk-name", "Weeks 0 and 9"); $("#wsheet").requestSubmit(); await settle();
  await openWeek(/Week 1\b/);
  t("M1", "first date, no week before it: no move offered", !move("2026-11-01") && !!tile("2026-11-01"));
  t("M2", "a middle date: no move", !move("2026-11-04"));
  t("M3", "last date, with a week after it: offered", !!move("2026-11-08") && /→/.test(move("2026-11-08").textContent));
  const logged = Object.values(F.docs).flatMap((x) => x.entries || []).filter((e) => e.d === "2026-11-08" && !e.wk).length;
  move("2026-11-08").click(); await wait(50);
  t("M4", "it asks first, saying what happens to what's logged", /will count in|Nothing is logged/.test($("#wk-ask .ask").textContent) && /Move 8 Nov/.test($("#wk-ask .ask").textContent), $("#wk-ask .ask").textContent);
  await confirmNo();
  t("M5", "Cancel changes nothing", wk("November Week 1").days.includes("2026-11-08"));
  move("2026-11-08").click(); await confirmYes(); await settle();
  t("M6", "moved in both weeks, in date order, whatever the names say", !wk("November Week 1").days.includes("2026-11-08") && wk("Weeks 0 and 9").days[0] === "2026-11-08", wk("Weeks 0 and 9").days);
  t("M7", "the new last date can move on next", !!move("2026-11-07"));
  await closeSheet();
  await openWeek(/Weeks 0/);
  t("M8", "9 Nov is no longer first, so it can't move back", !move("2026-11-09"));
  t("M9", "8 Nov is first, and can go back", !!move("2026-11-08") && /←/.test(move("2026-11-08").textContent));
  t("M10", "last date of the last week: nothing", !move("2026-11-15"));
  move("2026-11-08").click(); await confirmYes(); await settle();
  const u = $(".toast [data-act='undo']"); if (u) u.click(); await settle();
  t("M11", "Undo puts it back in both weeks", wk("Weeks 0 and 9").days[0] === "2026-11-08" && !wk("November Week 1").days.includes("2026-11-08"));
  $(`[data-wkmove="2026-11-08"]`).click(); await confirmYes(); await settle();
  await closeSheet();

  // ---- remove / add back, with something logged on the date
  $("#fab").click(); await wait(120); setVal("#f-amt", "9.5"); $('[data-f-type="lunch"]').click(); await wait(30); setVal("#f-date", "2026-11-12"); await wait(20); $("#sheet").requestSubmit(); await settle();
  await openWeek(/Weeks 0/);
  await settle(); const wbefore = F.writes.length;
  $("#wsheet").requestSubmit(); await settle();
  t("S1", "Save with nothing changed: says so, writes nothing", /No changes/.test($(".toast").textContent) && F.writes.length === wbefore && !$("#wsheet"), $(".toast") && $(".toast").textContent);
  await openWeek(/Weeks 0/);
  tile("2026-11-12").click(); await wait(50);
  t("R1", "removing a date with records asks first and says they stay", /logged record/.test($(".confirm").textContent) && /stay in the log/.test($(".confirm").textContent), $(".confirm") && $(".confirm").textContent);
  await confirmYes();
  t("R2", "the sheet notes they'll leave the week", /will leave this week/.test($("#wk-note").textContent));
  tile("2026-11-14").click(); await wait(60);
  t("R3", "a date with nothing logged goes without a question", !$(".confirm") && !tile("2026-11-14"));
  $("#wsheet").requestSubmit(); await settle();
  t("R4", "saved without those dates; the record stays in the log", !wk("Weeks 0 and 9").days.includes("2026-11-12") && F.docs["months/2026-11"].entries.some((e) => e.d === "2026-11-12" && e.a === 9.5));
  await openWeek(/Weeks 0/);
  day("2026-11-12").click(); await wait(60);
  t("R5", "adding it back says the record will be added", /will be added to this week/.test($("#wk-note").textContent), $("#wk-note").textContent);
  $("#wsheet").requestSubmit(); await settle();
  t("R6", "…and the save message says so too", /1 logged record added/.test($(".toast").textContent), $(".toast").textContent);
  await openWeek(/Week 1\b/);
  t("R7", "a free day past the next week's first date can't join (out of order)", day("2026-11-20").disabled);
  await closeSheet();

  // ---- the expense calendar: ahead is fine, a loose day is offered the week beside it
  $("#fab").click(); await wait(120);
  $("#f-date-btn").click(); await wait(40);
  const nextFree = () => { const last = weeks().flatMap((w) => w.days).filter((d) => d.startsWith("2026-11")).sort().pop(); const x = new Date(last + "T12:00:00"); x.setDate(x.getDate() + 1); return x.toISOString().slice(0, 10); };
  const fD = nextFree(), lastNov = weeks().flatMap((x) => x.days).filter((d) => d.startsWith("2026-11")).sort().pop(), host = weeks().find((w) => w.days.includes(lastNov));
  const gapD = (() => { const x = new Date(fD + "T12:00:00"); x.setDate(x.getDate() + 1); return x.toISOString().slice(0, 10); })();
  $(`[data-cal-d="${gapD}"]`).click(); await wait(40);
  t("D0", "a day with a gap after the last week isn't offered that week, only a new one", !$("#f-addweek") && /isn't in a week yet/.test($("#f-week").textContent) && !!$("#f-week [data-act='newweek']"), $("#f-week").textContent);
  $("#f-date-btn").click(); await wait(40); $(`[data-cal-d="${fD}"]`).click(); await wait(40);
  t("D1", "a day ahead in the month can be picked", $("#f-date").value === fD);
  t("D2", "the day right after a week: the add-to-week offer shows", /Add \d+ Nov to/.test($("#f-week").textContent) && !!$("#f-addweek") && !!$("#f-week [data-act='newweek']"), $("#f-week").textContent);
  setVal("#f-amt", "3"); $('[data-f-type="dinner"]').click(); await wait(20); $("#sheet").requestSubmit(); await settle();
  const hw = weeks().find((w) => w.id === host.id);
  t("D3", "saving adds it to that week, still in order", hw.days.includes(fD) && hw.days.join() === hw.days.slice().sort().join(), hw.days);

  // ---- editing with nothing changed
  const eRow = $(".entry[data-edit]"); eRow.click(); await wait(120);
  await settle(); const w0 = F.writes.length; $("#sheet").requestSubmit(); await settle();
  t("E1", "editing an expense and saving unchanged: says so, writes nothing", /No changes/.test($(".toast").textContent) && F.writes.length === w0, $(".toast").textContent);

  // ---- toast: tappable, low, flies only when the row is off screen
  const toastB = $(".toast").getBoundingClientRect();
  t("T1", "the bubble sits low, near the dock", toastB.bottom > innerHeight - 170, toastB.bottom);
  $("[data-week='']").click(); await wait(60);
  $("#fab").click(); await wait(120); setVal("#f-amt", "4.2"); $('[data-f-type="lunch"]').click(); await wait(20); setVal("#f-date", "2026-11-02"); await wait(20); $("#sheet").requestSubmit(); await settle();
  const go = $(".toast [data-act='toastgo']");
  t("T2", "after adding, the bubble can be tapped", !!go);
  window.scrollTo(0, 0); document.dispatchEvent(new Event("scroll")); await wait(30);
  const saved = F.docs["months/2026-11"].entries.find((e) => e.a === 4.2), row = () => $(`.entry[data-edit="${saved.id}"]`);
  const pad = document.body.style.paddingBottom; document.body.style.paddingBottom = "3000px";
  window.scrollTo(0, row().getBoundingClientRect().top + scrollY + 900); document.dispatchEvent(new Event("scroll")); await wait(30);
  t("T3", "row off screen: the › shows", go.classList.contains("far"));
  const y0 = scrollY; go.click(); await wait(800);
  t("T4", "tap flies to the row and lights it", scrollY < y0 && row().getBoundingClientRect().top < innerHeight - 150 && row().getBoundingClientRect().top > 0 && row().classList.contains("flash"), [y0, scrollY, row().getBoundingClientRect().top]);
  t("T5", "the bubble is gone and no pill appeared during the trip", !$(".toast") && !$("#totop").classList.contains("show"));
  row().click(); await wait(120); setVal("#f-amt", "4.3"); $("#sheet").requestSubmit(); await settle();
  const y1 = scrollY; $(".toast [data-act='toastgo']").classList.contains("far") || $(".toast [data-act='toastgo']").click(); await wait(100);
  t("T6", "row already in view: tapping stays put and flashes", scrollY === y1 && row().classList.contains("flash"), [y1, scrollY]);
  document.body.style.paddingBottom = pad;

  // ---- one pill, Top or Bottom
  const pill = $("#totop"); const closeT = $(".toast"); if (closeT) closeT.remove();
  document.body.style.paddingBottom = "4000px";
  const scrollTo = async (y) => { window.scrollTo(0, y); for (let i = 0; i < 60 && Math.abs(window.scrollY - y) > 1; i++) await wait(10); await wait(30); document.dispatchEvent(new Event("scroll")); await wait(20); }; // (iOS applies a scroll a frame later)
  window.dispatchEvent(new Event("touchstart")); await scrollTo(0); await scrollTo(innerHeight); await scrollTo(innerHeight + 60);
  t("P1", "scrolling down, far from the end: Bottom", pill.classList.contains("show") && pill.classList.contains("down") && /Bottom/.test(pill.textContent), pill.className);
  await scrollTo(innerHeight * 2 + 60); await scrollTo(innerHeight * 2);
  t("P2", "scrolling back up: the same pill turns into Top", pill.classList.contains("show") && !pill.classList.contains("down") && /Top/.test(pill.textContent), pill.className);
  pill.click(); await wait(700);
  t("P3", "Top goes to the top; no pill during or after the trip", scrollY === 0 && !pill.classList.contains("show"), scrollY);
  document.body.style.paddingBottom = "";

  // ---- search scope, clear buttons
  $("#searchbtn").click(); await wait(100);
  const when = () => $('[data-act="spanel"][data-v="when"]').textContent;
  t("Q1", "search opens on the current month", /Nov/.test(when()), when());
  const sq = $("#sq"); sq.focus(); setVal("#sq", "kopi"); await wait(120);
  t("Q2", "typing looks in every month, and keeps focus", /Any month/.test(when()) && document.activeElement === sq, when());
  setVal("#sq", ""); await wait(120);
  t("Q3", "emptying the field goes back to the month", /Nov/.test(when()), when());
  setVal("#sq", "a"); await wait(80); $('[data-act="sclear"]').click(); await wait(80);
  t("Q4", "the × does the same", /Nov/.test(when()), when());
  $('[data-act="sclose"]').click(); await wait(80);
  $("#fab").click(); await wait(120);
  const clr = (id) => $("#" + id).parentNode.querySelector(".clr");
  t("C1", "name and remarks have a clear button; the amount doesn't", clr("f-venue") && clr("f-rm") && !$("#f-amt").parentNode.querySelector(".clr"));
  t("C2", "hidden while empty", getComputedStyle(clr("f-rm")).display === "none");
  setVal("#f-rm", "abc");
  t("C3", "shown once there's text", getComputedStyle(clr("f-rm")).display !== "none");
  clr("f-rm").click(); await wait(20);
  t("C4", "clears, and stays in the field", $("#f-rm").value === "" && document.activeElement === $("#f-rm"));
  $("#f-venue").focus(); $('[data-f-type="lunch"]').click(); await wait(30); $("#f-venue").focus(); setVal("#f-venue", "a"); await wait(40);
  const rows = $$("#f-suggest li");
  t("S2", "at most 3 suggestions, no scrolling inside the list", rows.length <= 3 && getComputedStyle($("#f-suggest")).overflowY === "visible", rows.length);
  await closeSheet();
  $('[data-tab="settings"]').click(); await wait(120);
  const stext = $$('#main input.inp').filter((i) => (i.type === "text") && !["decimal", "numeric"].includes(i.inputMode));
  t("C5", "Settings text fields get one too", stext.length > 0 && stext.every((i) => i.closest(".clrwrap") && i.parentNode.querySelector(".clr")), stext.length);
  const si = stext[0]; t("C7", "in those narrow rows it shows only while typing", getComputedStyle(si.parentNode.querySelector(".clr")).display === "none" && (si.focus(), si.value && getComputedStyle(si.parentNode.querySelector(".clr")).display !== "none")); si.blur();
  t("C6", "no clear button on a number field", $$("#main input[inputmode='decimal'], #main input[inputmode='numeric'], #main input[type='number']").every((i) => !i.closest(".clrwrap")));
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
