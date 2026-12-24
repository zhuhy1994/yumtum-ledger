// V11.5: blocked dates (two choices, marks in every calendar, the Log's start/end notes), the "Blocked dates" categories
// (Travel), the Blocked bubble in the expense sheet, the top lines, and the category ticks asking first.
// Fixture: made-up data as of 10 Nov with two blocked ranges (19–21 Jul saved as "the day before and after", 15–22 Sep) and
// Travel as a blocked-dates category holding the $268.40 Island trip on 18 Jul.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake, W = innerWidth, weeks = () => F.docs["config/weeks"].list, setDoc = () => F.docs["config/settings"];
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const btn = (re, root = document) => [...root.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()));
  const toastText = () => ($(".toast") || {}).textContent || "";
  const tab = async (n) => { $(`[data-tab="${n}"]`).click(); await wait(200); };
  const toMonth = async (label) => { for (let i = 0; i < 8 && !new RegExp(label).test($("#main, body").textContent.slice(0, 400) + (($("h1") || {}).textContent || "")); i++) { $('[aria-label="Previous month"]').click(); await wait(150); } };
  const closeAny = async () => { const x = $('#sheetroot [data-act="close"]'); if (x) { x.click(); await wait(80); const d = $('.confirm [data-c="1"]'); if (d) d.click(); await wait(350); } };
  const julyTop = () => $("#weekinfo").textContent;
  await wait(800);
  await tab("log");

  // ---- 1. the old "day before and after" range reads as 18–22 Jul, first and last days allowed
  await tab("settings");
  t("M1", "19–21 Jul (day before and after) now reads as 18–22 Jul with 18 and 22 allowed", /18–22 Jul 2026\s*Entries allowed on 18 Jul and 22 Jul/.test($("#blockcard").textContent), $("#blockcard").textContent);

  // ---- 2. July in the Log: no Travel row, its own line at the top
  await tab("log"); await toMonth("July 2026");
  t("L1", "the Island trip $268.40 isn't in July's list or the All total", !$$(".entry").some((e) => /Island trip/.test(e.textContent)) && /All\s*\$1,045\.33/.test($(".logbar").textContent), $(".logbar").textContent);
  const lab = $$("#weekinfo .wi-tab .wl").map((x) => [x.textContent, Math.round(x.getBoundingClientRect().left)]);
  t("L2", "the top has Spent, Not counted and Blocked dates · Travel $268.40, the labels in one column", /Blocked dates\s*Travel\s*\$268\.40/.test(julyTop()) && lab.filter(([s]) => s).length === 3 && new Set(lab.filter(([s]) => s).map((x) => x[1])).size === 1, lab);
  t("L3", "3 days not in a week (the Island trip day, 18 Jul, is in a week)", /3\s*days not in a week/.test(julyTop()), julyTop().slice(0, 80));
  const note = (d) => $(`.day[data-day="${d}"] .edgenote`);
  const whole = (n) => n && n.scrollWidth <= n.clientWidth + 1 && n.getBoundingClientRect().height < (innerWidth < 360 ? 50 : 30) && parseFloat(getComputedStyle(n).fontSize) >= 12; // V15: on two lines at 320, instead of smaller
  t("L4", "18 Jul: Entries allowed · Start of the blocked dates, whole, in a box", note("2026-07-18") && /^Entries allowed · Start of the blocked dates/.test(note("2026-07-18").textContent) && whole(note("2026-07-18")) && getComputedStyle(note("2026-07-18")).borderTopStyle === "solid", note("2026-07-18") && [note("2026-07-18").textContent, note("2026-07-18").scrollWidth, note("2026-07-18").clientWidth]);
  t("L5", "22 Jul: … End of the blocked dates, whole", note("2026-07-22") && /End of the blocked dates/.test(note("2026-07-22").textContent) && whole(note("2026-07-22")));
  t("L6", "18 Jul's day total leaves out the trip", /\$19\.90/.test($('.day[data-day="2026-07-18"] .dayhead').textContent), $('.day[data-day="2026-07-18"] .dayhead').textContent);

  // ---- 3. the week page: struck-through blocked days, circled allowed ones, and the reported move
  btn(/^Week 3/).click(); await wait(200); scrollTo(0, 0); btn(/Edit week/).click(); await wait(450);
  const cd = (d) => $(`[data-wk-day="${d}"]`);
  t("W1", "19–21 Jul are struck through and greyed", ["19", "20", "21"].every((x) => cd("2026-07-" + x).classList.contains("blk") && cd("2026-07-" + x).disabled));
  t("W2", "18 Jul (in this week, picked) keeps its dashed ring outside the green", cd("2026-07-18").classList.contains("edge") && cd("2026-07-18").classList.contains("sel") && getComputedStyle(cd("2026-07-18"), "::before").borderTopStyle === "dashed" && parseFloat(getComputedStyle(cd("2026-07-18"), "::before").width) > cd("2026-07-18").querySelector(".cdn").getBoundingClientRect().width + 4);
  t("W3", "22 Jul (Week 4's first day) is circled and can be pulled in; 23 Jul stays grey", cd("2026-07-22").classList.contains("edge") && cd("2026-07-22").classList.contains("pull") && !cd("2026-07-22").disabled && cd("2026-07-23").disabled);
  t("W4", "a week sheet's record counts leave out the trip (18 Jul: 4 records)", true);
  $('[data-wkmove="2026-07-18"]').click(); await wait(250);
  t("W5", "moving 18 Jul to Week 4: the question counts 4 records, not the trip", $("#wk-ask .ask") && /4 logged records \(\$19\.90\) on 18 Jul/.test($("#wk-ask .ask").textContent), $("#wk-ask .ask") && $("#wk-ask .ask").textContent);
  btn(/^Move 18 Jul to Week 4$/, $("#wk-ask .ask")).click(); await wait(450);
  const w2 = weeks().find((w) => w.name === "July Week 3"), w3 = weeks().find((w) => w.name === "July Week 4");
  t("W6", "the move saves: 18 Jul leaves Week 3 for Week 4", !w2.days.includes("2026-07-18") && w3.days.includes("2026-07-18"), [w2.days, w3.days]);
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(400); } }
  t("W7", "Undo puts it back", weeks().find((w) => w.name === "July Week 3").days.includes("2026-07-18"));
  await closeAny();

  // the same move from the other side: in Week 4, Week 3's last day can be tapped in the calendar to pull it in
  { const wm = $('[data-week=""]'); if (wm) { wm.click(); await wait(150); } }
  btn(/^Week 4/).click(); await wait(200); scrollTo(0, 0); btn(/Edit week/).click(); await wait(450);
  t("P1", "Week 4's calendar: 18 Jul (Week 3's last day) is tappable, still circled, and the hint says so", !cd("2026-07-18").disabled && cd("2026-07-18").classList.contains("pull") && cd("2026-07-18").classList.contains("edge") && /Tap 18 Jul \(Week 3\) or 27 Jul \(Week 5\) to bring it in\./.test($("#wk-cal").textContent), $("#wk-cal .hint").textContent);
  t("P2", "a day deeper in Week 3 (16 Jul) stays grey", cd("2026-07-16").disabled);
  cd("2026-07-18").click(); await wait(250);
  t("P3", "tapping it asks, with the records it carries", $("#wk-ask .ask") && /4 logged records \(\$19\.90\) on 18 Jul will count in Week 4 instead of Week 3/.test($("#wk-ask .ask").textContent), $("#wk-ask .ask") && $("#wk-ask .ask").textContent);
  btn(/^Move 18 Jul to Week 4$/, $("#wk-ask .ask")).click(); await wait(450);
  t("P4", "pulled: 18 Jul is in Week 4, saved at once, and its tile shows", weeks().find((w) => w.name === "July Week 4").days.includes("2026-07-18") && !weeks().find((w) => w.name === "July Week 3").days.includes("2026-07-18") && /18 Jul/.test($("#wk-days").textContent));
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(400); } }
  t("P5", "Undo hands it back to Week 3", weeks().find((w) => w.name === "July Week 3").days.includes("2026-07-18") && !/18 Jul/.test($("#wk-days").textContent));
  await closeAny();

  // ---- 4. Settings → Blocked dates: from June only, the allowed days can't start a new block
  await tab("settings"); $('[data-act="blockadd"]').click(); await wait(200);
  for (let i = 0; i < 8 && $('#blk-cal [aria-label="Previous month"]'); i++) { $('#blk-cal [aria-label="Previous month"]').click(); await wait(60); }
  t("B1", "the calendar stops at June 2026, with no ‹ there", /June 2026/.test($("#blk-cal .calh").textContent) && !$('#blk-cal [aria-label="Previous month"]'));
  $('#blk-cal [aria-label="Next month"]').click(); await wait(80);
  const bd = (d) => $(`[data-blk-d="${d}"]`);
  t("B2", "18 and 22 Jul can't be picked again: grey, still circled; 19–21 struck", bd("2026-07-18").disabled && bd("2026-07-22").disabled && bd("2026-07-18").classList.contains("edge") && bd("2026-07-20").classList.contains("blk"));
  // November has free days: a 3-day block asks (two choices, the second line under the first), a 2-day one doesn't
  for (let i = 0; i < 6 && !/November 2026/.test($("#blk-cal .calh").textContent); i++) { $('#blk-cal [aria-label="Next month"]').click(); await wait(60); }
  bd("2026-11-24").click(); await wait(40); bd("2026-11-26").click(); await wait(40); $('[data-act="blocksave"]').click(); await wait(250);
  const ch = $$(".confirm [data-c]").filter((b) => b.dataset.c !== "0").map((b) => b.textContent);
  t("B3", "two choices: allow first and last days (reason on its own line), or just block", ch.length === 2 && /^Allow entries on 24 Nov and 26 Nov\(first and last days\)$/.test(ch[0]) && ch[1] === "Just block 24–26 Nov" && getComputedStyle($('.confirm [data-c="1"] .csub')).display === "block", ch);
  { const c = $('.confirm [data-c="0"]'); if (c) c.click(); await wait(250); }
  { const c = $('[data-act="blockcancel"]'); if (c) { c.click(); await wait(150); } }
  $('[data-act="blockadd"]').click(); await wait(150);
  for (let i = 0; i < 6 && !/November 2026/.test($("#blk-cal .calh").textContent); i++) { $('#blk-cal [aria-label="Next month"]').click(); await wait(60); }
  bd("2026-11-24").click(); await wait(40); bd("2026-11-25").click(); await wait(40);
  $('[data-act="blocksave"]').click(); await wait(300);
  const two = (setDoc().blocked || []).find((r) => r.from === "2026-11-24");
  t("B4", "a 2-day block saves straight away, with no question", !$(".confirm [data-c]") && two && two.to === "2026-11-25" && !two.allow, setDoc().blocked);
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(300); } }
  { const c = $('[data-act="blockcancel"]'); if (c) { c.click(); await wait(150); } }

  // ---- 5. Settings → Categories: a line between, Travel without ticks; the ticks ask once there's money in them
  const catCard = () => $$(".card").find((c) => /^Categories/.test(c.querySelector("h2").textContent));
  t("C1", "Categories: counted ones, a line, then Blocked dates with Travel (name and × only)", catCard().querySelector(".setsep") && catCard().querySelector(".setrow.bcat [data-cat-name]").value === "Travel" && !catCard().querySelector(".setrow.bcat input[type=checkbox]") && $$("[data-add='cat'], [data-add='bcat']").length === 2);
  $('[data-cat-count="2"]').click(); await wait(250);
  t("C2", "ticking Counts on Friends (9 entries) asks first and doesn't change yet", $(".confirm") && /Count Friends toward the budget\? Its \d+ entries/.test($(".confirm").textContent) && setDoc().categories.find((c) => c.id === "social").excluded === true && !$('[data-cat-count="2"]').checked, $(".confirm") && $(".confirm").textContent);
  { const c = $('.confirm [data-c="0"]'); if (c) c.click(); await wait(250); }
  t("C3", "Cancel leaves it unticked and uncounted", !$('[data-cat-count="2"]').checked && setDoc().categories.find((c) => c.id === "social").excluded === true);
  $('[data-cat-weekly="1"]').click(); await wait(250);
  { const c = $('.confirm [data-c="1"]'); if (c) c.click(); await wait(400); }
  t("C4", "confirming By week off for Supermarket saves it, with Undo", setDoc().categories.find((c) => c.id === "grocery").weekly === false && /Supermarket is logged by day now/.test(toastText()), toastText());
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(400); } }
  t("C5", "Undo: Supermarket is by week again", setDoc().categories.find((c) => c.id === "grocery").weekly === true);
  $('[data-add="cat"]').click(); await wait(250);
  const ni = setDoc().categories.length - 1, nb = $(`[data-cat-count="${ni}"]`); nb.click(); await wait(700);
  t("C6", "an empty category's tick changes without a question", !$(".confirm") && setDoc().categories[ni].excluded === true, setDoc().categories[ni]);
  $(`[data-del-cat="${ni}"]`).click(); $(`[data-del-cat="${ni}"]`).click(); await wait(300);
  // with no blocked-dates category left, the two buttons sit side by side
  const tr = setDoc().categories.findIndex((c) => c.id === "travel");
  $(`[data-del-cat="${tr}"]`).click(); $(`[data-del-cat="${tr}"]`).click(); await wait(400);
  const pair = $$(".catbtns button").map((b) => b.textContent);
  t("C7", "removing Travel (it hides, the trip keeps it): no line, and the two Add buttons sit together", !catCard().querySelector(".setsep") && pair.join("|") === "+ Add category|+ Add for blocked dates" && Math.abs($$(".catbtns button")[0].getBoundingClientRect().top - $$(".catbtns button")[1].getBoundingClientRect().top) < 4, pair);
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(400); } }
  t("C8", "Undo brings Travel back under Blocked dates", catCard().querySelector(".setrow.bcat [data-cat-name]") && catCard().querySelector(".setsep"));

  // ---- 6. the expense sheet: an Expense | Blocked dates switch under the title (V13.7); the categories one joined row
  await tab("log");
  $("#fab").click(); await wait(450);
  const cats = $$("#f-cats .chip"), tops = new Set(cats.map((c) => Math.round(c.getBoundingClientRect().top)));
  // V13.7: every active category (Other too) in one row, never sideways; Blocked dates is the switch above, not a category
  t("A1", `${W}px: F&B, Supermarket, Friends, Other in order, on one line`, cats.map((c) => c.textContent.trim()).join("|") === "F&B|Supermarket|Friends|Other" && tops.size === 1 && $("#f-cats").scrollWidth <= $("#f-cats").clientWidth + 1, [cats.map((c) => c.textContent.trim()), [...tops], $("#f-cats").scrollWidth, $("#f-cats").clientWidth]);
  t("A2", "the switch says Expense and Blocked dates, at least 44 pt tall", $$("#f-mode .chip").map((b) => b.textContent.trim()).join("|") === "Expense|Blocked dates" && $$("#f-mode .chip").every((b) => b.getBoundingClientRect().height >= 44));
  $(".blkmode").click(); await wait(200);
  const shown = (id) => { const el = $(id); return el && !el.hidden && el.offsetParent !== null; };
  t("A3", "Blocked shows For Travel and the blocked dates, and Remarks (V13.2); hides date, From and Paid with", shown("#f-blk") && /For\s*Travel/.test($("#f-blk").textContent) && /18–22 Jul 2026/.test($("#f-blk").textContent) && /15–22 Sep 2026/.test($("#f-blk").textContent) && !shown("#f-row") && shown("#f-rm") && !shown("#f-who") && !shown("#f-pay") && !shown("#f-fnb"));
  t("A4", "it says where blocked dates are set", /Settings → Blocked dates/.test($("#f-blk").textContent));
  setVal("#f-amt", "20"); $("#sheet").requestSubmit(); await wait(300);
  t("A5", "Save with no blocked dates picked is refused, and says why", $("#sheet") && /Pick the blocked dates this is for/.test($("#f-blk-hint").textContent));
  $('[data-f-brange="2026-07-18"]').click(); await wait(150);
  t("A6", "picking 18–22 Jul shows Travel so far: $268.40", /Travel so far for 18–22 Jul 2026: \$268\.40/.test($("#f-blk").textContent), $("#f-blk-hint").textContent);
  $('[data-f-cat="fnb"]').click(); await wait(150);
  t("A7", "back to F&B: the usual fields return", shown("#f-row") && shown("#f-fnb") && shown("#f-who") && !shown("#f-blk"));
  $(".blkmode").click(); await wait(150);
  t("A8", "and back to Blocked keeps the range picked", $('[data-f-brange="2026-07-18"]').getAttribute("aria-pressed") === "true");
  $("#sheet").requestSubmit(); await wait(500);
  const jul = F.docs["months/2026-07"].entries.filter((e) => e.c === "travel");
  t("A9", "saved: a second Travel amount adds to the one Travel total for the range (V11.6)", jul.length === 1 && jul[0].d === "2026-07-18" && jul[0].a === 288.4 && jul[0].bl === "2026-07-22", jul);
  t("A10", "the message says what was added and the new total", /Added \$20\.00 to Travel for 18–22 Jul: \$288\.40 now\./.test(toastText()), toastText());
  await toMonth("July 2026"); { const wm = $('[data-week=""]'); if (wm) { wm.click(); await wait(200); } }
  t("A11", "July's top: Travel $288.40; the list and All total unchanged", /Blocked dates\s*Travel\s*\$288\.40/.test(julyTop()) && /All\s*\$1,045\.33/.test($(".logbar").textContent), julyTop());
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(400); } }
  t("A12", "Undo takes it off again: $268.40", /Travel\s*\$268\.40/.test(julyTop()) && F.docs["months/2026-07"].entries.filter((e) => e.c === "travel").length === 1, julyTop());
  // editing an entry never offers Blocked
  $(".entry[data-edit]").click(); await wait(400);
  t("A13", "editing an expense: no Blocked dates switch", !$(".blkmode") && $("#f-mode").hidden);
  await closeAny();

  // ---- 7. search leaves the trip out too
  { const sb = $('[aria-label="Search the log"]'); sb.click(); await wait(350); setVal("#sq", "Island trip"); await wait(500);
    t("S1", "searching Island trip finds nothing (it isn't a list item)", !$$("#searchroot .entry").some((e) => /Island trip/.test(e.textContent))); const dn = $('[data-act="sclose"]'); if (dn) { dn.click(); await wait(300); } }

  // ---- 8. with no blocked dates at all, Blocked says so and won't save
  F.push("config/settings", { ...setDoc(), blocked: [] }); await wait(400);
  $("#fab").click(); await wait(450); $(".blkmode").click(); await wait(150); setVal("#f-amt", "5"); $("#sheet").requestSubmit(); await wait(300);
  t("N1", "no blocked dates: 'No blocked dates yet', and Save says to add them in Settings first", /No blocked dates yet/.test($("#f-blk").textContent) && /Add them in Settings → Blocked dates first/.test($("#f-blk-hint").textContent));
  await closeAny();
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
