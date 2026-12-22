// v9.5 tests: run in .audit/index-db.html?seed=seed-live.json (made-up data as of 1 Nov 2026). Evaluate in the page.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = []; const t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const typeVenue = async (type, txt) => { $(`[data-f-type="${type}"]`).click(); await wait(60); const v = $("#f-venue"); v.focus(); setVal("#f-venue", txt); await wait(80); return $$("#f-suggest [data-f-pick]").map((b) => b.textContent.trim()); };
  await wait(600);
  $('[data-tab="log"]').click(); await wait(60);
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const when = (l) => { const [m, y] = l.split(" "); return +y * 12 + MONTHS.indexOf(m); };
  const goTo = async (label) => { for (let i = 0; i < 12 && $("#mlabel").textContent !== label; i++) { $(when(label) < when($("#mlabel").textContent) ? "#prev" : "#next").click(); await wait(40); } };
  const now = new Date(), curLabel = MONTHS[now.getMonth()] + " " + now.getFullYear();
  await goTo("October 2026");

  // N1 money: $10,000 and up in thousands (the app keeps its functions private: take money() from its source)
  const src = await (await fetch("/app.html")).text();
  const money = new Function(src.slice(src.indexOf("const money = "), src.indexOf("};", src.indexOf("const money = ")) + 2) + "; return money;")();
  const seed = await (await fetch("/.audit/seed-live.json")).json(), W = seed["config/weeks"];
  const allWeekDays = (W.list || W.weeks || W).flatMap((w) => w.days);
  t("N1", "money() thousands", money(10000) === "$10k" && money(10100) === "$10.1k" && money(10123.45) === "~$10.12k" && money(9999.99) === "$9,999.99" && money(-25000) === "−$25k", [money(10000), money(10100), money(10123.45), money(9999.99), money(-25000)]);

  // A1–A3 amount rules
  $("#fab").click(); await wait(150);
  setVal("#f-amt", "012"); t("A1", "a leading 0 on a whole number is refused", /can't start with 0/.test($("#f-calc").textContent), $("#f-calc").textContent);
  setVal("#f-amt", "4.555"); t("A2", "more than 2 decimals is refused", /2 decimal/.test($("#f-calc").textContent), $("#f-calc").textContent);
  setVal("#f-amt", "0.5"); t("A3", "0.5 is fine", !$("#f-calc").textContent.trim(), $("#f-calc").textContent);
  setVal("#f-amt", "0"); $("#sheet").requestSubmit(); await wait(50);
  t("A4", "0 alone isn't saved", /above \$0/.test($("#f-calc").textContent) && $("#sheet"), $("#f-calc").textContent);

  // S1–S3 typed suggestions
  const b1 = await typeVenue("breakfast", "p"), bw = await typeVenue("breakfast", "pan");
  t("S1", "names used once aren't suggested", b1.length > 0 && ![...b1, ...bw].some((x) => /1×$/.test(x)), [b1, bw]);
  t("S2", "another type's name is offered when this type has none (Pancake on Breakfast)", bw.some((x) => x.startsWith("Pancake")), bw);
  $$("#f-suggest [data-f-pick]").find((b) => b.textContent.startsWith("Pancake")).click(); await wait(80);
  t("S3", "picking it brings its type (Bites)", $('[data-f-type="bites"]').getAttribute("aria-pressed") === "true" && $("#f-venue").value === "Pancake", $("#f-venue").value);

  // P1 the person chips flip in place (no redraw), labelled From
  const whoBox = $("#f-who"), first = whoBox.firstElementChild;
  whoBox.children[1].click(); await wait(30);
  t("P1", "From: a person chip changes without redrawing the row", whoBox.firstElementChild === first && whoBox.children[1].getAttribute("aria-pressed") === "true" && whoBox.previousElementSibling.textContent === "From");

  // C1–C3 calendar
  $("#f-date-btn").click(); await wait(50);
  const cells = $$("#f-cal [data-cal-d]"), today = new Date(), td = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const future = cells.filter((b) => b.dataset.calD > td);
  t("C1", "adding: every day of the month on screen can be picked, ahead of today too", cells.length >= 28 && cells.every((b) => !b.disabled), cells.filter((b) => b.disabled).map((b) => b.dataset.calD));
  const pick = cells.find((b) => !b.disabled && b.dataset.calD !== $("#f-date").value);
  pick.click(); await wait(30);
  t("C2", "tapping a day sets the date and closes the calendar", $("#f-date").value === pick.dataset.calD && $("#f-cal").hidden && $("#f-date-btn").textContent.includes(String(+pick.dataset.calD.slice(8))));
  $('[data-f-cat="grocery"]').click(); await wait(40);
  t("C4", "a by-week category has no date box", $("#f-date-btn").closest(".field").hidden && $("#f-weekpick").textContent.includes("Week"));
  $('[data-act="close"]').click(); await wait(60); const dis = $('.confirm [data-c="1"]'); if (dis) dis.click(); await wait(300);
  // editing: only days in weeks
  const e0 = $$(".entry[data-edit]")[0]; e0.click(); await wait(150);
  $("#f-date-btn").click(); await wait(50);
  const inWeeks = new Set(allWeekDays);
  const own = $("#f-date").value.slice(0, 7), bad = $$("#f-cal [data-cal-d]").filter((b) => !b.disabled && !inWeeks.has(b.dataset.calD) && !b.dataset.calD.startsWith(own));
  t("C3", "editing: the entry's month, or a day in a week", !bad.length, bad.map((b) => b.dataset.calD));
  $('[data-act="close"]').click(); await wait(300);

  // W1–W3 week bubbles and the box over the budget card
  const grid = $("#weeks");
  t("W1", "week bubbles: a 3-across grid", getComputedStyle(grid).display === "grid" && getComputedStyle(grid).gridTemplateColumns.split(" ").length === 3);
  t("W2", "whole month box: date range, the days not in a week, spend by category", /1–31 Oct/.test($("#weekinfo").textContent) && /Spent/.test($("#weekinfo").textContent) && /Not counted/.test($("#weekinfo").textContent), $("#weekinfo").textContent);
  $$("[data-week]").find((b) => /Week 4/.test(b.textContent)).click(); await wait(80);
  t("W3", "week box: its days, coloured count", /7\s*days/.test($("#weekinfo .wi-top").textContent) && $("#weekinfo .dn").textContent === "7", $("#weekinfo").textContent);

  // L1–L2 logged by week split, and the category bubble
  const wk = $$("#main .day:not([data-day])")[0];
  t("L1", "logged by week: counted subtotal in the corner, then Not counted with its own", wk && /\$27\.35/.test(wk.querySelector(".dayhead").textContent) && /Not counted\s*\$52\.60/.test(wk.querySelector(".subhead").textContent.replace(/\s+/g, " ")), wk && wk.textContent);
  $("[data-week='']").click(); await wait(80);
  const sm = $$(".entry").filter((b) => /Supermarkets?/.test(b.querySelector(".n").textContent));
  t("L2", "every non-F&B entry shows its category tag, even when the name repeats it", sm.length && sm.every((b) => b.querySelector(".tag.cat") && b.querySelector(".tag.cat").textContent === "Supermarket"), sm.map((b) => b.textContent.trim()));
  const fr = $$(".entry").find((b) => /friends/i.test(b.textContent));
  t("L3", "other names show the category as a bubble", fr && [...fr.querySelectorAll(".tag")].some((x) => x.textContent === "Friends"));

  // F1 not counted note on the filter bubble
  $("[data-act=ftoggle]").click(); await wait(60);
  const fb = $('[data-cat="social"]');
  t("F1", "filter: Friends says Not counted inside its bubble", fb && /Not counted/.test(fb.textContent));
  $("[data-act=ftoggle]").click(); await wait(40);

  // D1–D2 day stack in a week
  $$("[data-week]").find((b) => /Week 4/.test(b.textContent)).click(); await wait(80);
  const heads = $$("#main .day[data-day] > .dayhead");
  window.scrollTo(0, scrollY + heads[3].getBoundingClientRect().top - 3 * 32 - 4); dispatchEvent(new Event("scroll")); await wait(120); // (a hidden test pane delivers no scroll events itself)
  const bars = $$("#daystack .sbar");
  t("D1", "scrolled past three days: three bars at the top, in order", bars.length === 3 && bars[0].dataset.stackD === heads[0].parentNode.dataset.day, bars.map((b) => b.dataset.stackD));
  window.scrollTo(0, 0); dispatchEvent(new Event("scroll")); await wait(120);
  t("D2", "back at the top: no bars", $("#daystack").hidden);
  $("[data-week='']").click(); await wait(60);
  await goTo(curLabel);
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
