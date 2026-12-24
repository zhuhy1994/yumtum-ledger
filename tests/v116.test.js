// V11.6: the week move on a phone (the prompt answers to the button the finger went down on; messages over a form show on
// its title row and let taps through), Settings keeping its place, Preset rows, blocked categories with colour, square
// blocked styles and struck-through allowed days, the Blocked bubble with its list (one total per category per range,
// edit and delete), and editing a blocked range in Settings (its spending moves with it).
// Fixture: made-up data as of 10 Nov: 18–22 Jul (ends allowed) with Travel $268.40, 15–22 Sep with four Travel
// entries (made up, $12,404.18 together).
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake, weeks = () => F.docs["config/weeks"].list, blocked = () => F.docs["config/settings"].blocked;
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const btn = (re, root = document) => [...root.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()));
  const toastText = () => ($(".toast") || {}).textContent || "";
  const tab = async (n) => { $(`[data-tab="${n}"]`).click(); await wait(220); };
  const month = () => $("#mlabel").textContent;
  const toMonth = async (label) => { for (let i = 0; i < 10 && month() !== label; i++) { $(month() > label && false ? "#next" : "#prev").click(); await wait(150); } };
  const toMonthFwd = async (label) => { for (let i = 0; i < 10 && month() !== label; i++) { $("#next").click(); await wait(150); } };
  const closeAny = async () => { const x = $('#sheetroot [data-act="close"]'); if (x) { x.click(); await wait(80); const d = $('.confirm [data-c="1"]'); if (d) d.click(); await wait(350); } };
  const travel = (ym) => (F.docs["months/" + ym].entries || []).filter((e) => e.c === "travel");
  const tapEl = async (el) => { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (window.__touch) { let got = false; const h = () => { got = true; }; document.addEventListener("click", h, true); await __touch([[x, y]], 60); await wait(80); document.removeEventListener("click", h, true); if (got) return; }
    el.click(); };
  await wait(900);
  await tab("log");

  // ---- 1. the reported move: July Week 4, 26 Jul to Week 5, with real taps
  await toMonth("July 2026");
  btn(/^Week 4/).click(); await wait(200); scrollTo(0, 0); btn(/Edit week/).click(); await wait(450);
  await tapEl($('[data-wkmove="2026-07-26"]')); await wait(400);
  const ask = () => $("#wk-ask .ask");
  t("K1", "the tile asks inside the sheet (V11.7: no pop-up): Move 26 Jul to Week 5 or Keep it", ask() && /5 logged records/.test(ask().textContent) && btn(/^Move 26 Jul to Week 5$/, ask()) && btn(/^Keep it$/, ask()) && !$(".confirm") && !$("#sheetroot").inert, ask() && ask().textContent);
  await tapEl(btn(/^Move 26 Jul to Week 5$/, ask())); await wait(450);
  const w3 = () => weeks().find((w) => w.name === "July Week 4"), w4 = () => weeks().find((w) => w.name === "July Week 5");
  t("K2", "moved and saved at once: Week 4 is 22–25 Jul, Week 5 starts on 26 Jul; the question is gone", w3().days.join() === "2026-07-22,2026-07-23,2026-07-24,2026-07-25" && w4().days[0] === "2026-07-26" && !ask(), [w3().days, w4().days[0]]);
  const tm = $(".toast"), sh = $("#sheetroot .sheet");
  t("K3", "its message sits on the sheet's title row (not the screen's top), with Undo", tm && tm.classList.contains("insheet") && Math.abs(tm.getBoundingClientRect().top - (sh.getBoundingClientRect().top + 8)) < 2 && /Moved 26 Jul to Week 5\s*Undo/.test(tm.textContent), tm && [tm.getBoundingClientRect().top, sh.getBoundingClientRect().top]);
  t("K4", "taps go through the message (only Undo takes them)", tm && getComputedStyle(tm).pointerEvents === "none" && getComputedStyle(tm.querySelector(".toast-undo")).pointerEvents === "auto");
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(400); } }
  t("K5", "Undo gives 26 Jul back to Week 4", w3().days.includes("2026-07-26") && w4().days[0] === "2026-07-27");
  $('[data-wkmove="2026-07-22"]').click(); await wait(250);
  btn(/^Keep it$/, ask()).click(); await wait(250);
  t("K6", "Keep it: nothing moves and the question goes", !ask() && !weeks().find((w) => w.name === "July Week 3").days.includes("2026-07-22"));
  $('[data-wkmove="2026-07-22"]').click(); await wait(200); $('[data-wkmove="2026-07-26"]').click(); await wait(250);
  t("K7", "a second tile replaces the open question (one at a time)", $$("#wk-ask .ask").length === 1 && /26 Jul/.test(ask().textContent));
  btn(/^Keep it$/, ask()).click(); await wait(200);
  // other questions still use the pop-up: the button the finger went down on decides
  $('[data-wkrm="2026-07-22"]').click(); await wait(300);
  const rm = btn(/^Remove 22 Jul$/, $(".confirm")), cn = $('.confirm [data-c="0"]');
  rm.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch", isPrimary: true })); cn.click(); await wait(300);
  t("K8", "pop-up: the finger's button wins over where the click landed (Remove, not Cancel)", !$("#wk-days").textContent.includes("22 Jul"), $("#wk-days").textContent);
  // the week calendar: allowed first/last days are struck through as well as circled
  const c12 = $('[data-wk-day="2026-07-18"]'), aft = getComputedStyle(c12, "::after");
  t("C1", "18 Jul in the week calendar: dashed circle and the strike line", c12.classList.contains("edge") && getComputedStyle(c12, "::before").borderTopStyle === "dashed" && aft.content !== "none" && aft.borderTopStyle === "solid", [aft.content, aft.borderTopStyle]);
  await closeAny();

  // ---- 2. Save & add another: the message never covers the amount and has nothing to jump to
  scrollTo(0, 0); btn(/^Whole month/).click(); await wait(200);
  $("#fab").click(); await wait(450); setVal("#f-amt", "3.5"); btn(/Save & add another/).click(); await wait(400);
  { const m = $(".toast"), a = $("#f-amt").getBoundingClientRect(), r = m && m.getBoundingClientRect();
    t("T1", "after Save & add another: the message is on the title row, clear of the amount, with no jump link", m && m.classList.contains("insheet") && r.bottom <= a.top + 1 && !m.querySelector(".toast-go"), m && [r.top, r.bottom, a.top, m.innerHTML.slice(0, 80)]);
    const hit = m && document.elementFromPoint(r.left + 6, r.top + r.height / 2);
    t("T2", "a tap on the message reaches the form under it", hit && !m.contains(hit), hit && hit.outerHTML.slice(0, 60)); }
  await closeAny();

  // ---- 3. the Blocked bubble and list
  const tiles = () => $$("#weeks .chip.wk");
  const last = tiles()[tiles().length - 1];
  t("B1", "July: the last bubble is Blocked $268.40, after + New week, square-cornered", last.classList.contains("blkwk") && /^Blocked\s*\$268\.40$/.test(last.textContent.trim()) && tiles()[tiles().length - 2].dataset.act === "newweek" && getComputedStyle(last).borderTopLeftRadius === "0px", [last.textContent, getComputedStyle(last).borderTopLeftRadius]);
  t("B2", "the whole month ends with Blocked dates: 18–22 Jul, Travel $268.40 (All is $1,048.83 with the $3.50 just added: blocked spending stays out)", (() => { const ds = $$("#main > .day"), g = ds[ds.length - 1]; return g && g.classList.contains("blkgrp") && /18–22 Jul/.test(g.querySelector(".blkt").textContent) && /Travel\s*\$268\.40/.test(g.textContent); })() && /All\s*\$1,048\.83/.test($(".logbar").textContent), $(".logbar").textContent);
  const blkt = $(".blkgrp .blkt"), addb = $(".blkgrp .addblk"), addw = $(".addwk");
  t("B3", "its title is a square solid box (V11.7), + Add to Blocked dates a square dashed button; + Add to Week stays round", getComputedStyle(blkt).borderTopStyle === "solid" && getComputedStyle(blkt).borderTopLeftRadius === "0px" && getComputedStyle(addb).borderTopLeftRadius === "0px" && getComputedStyle(addb).borderTopStyle === "dashed" && /^\+ Add to Blocked dates$/.test(addb.textContent) && (!addw || parseFloat(getComputedStyle(addw).borderTopLeftRadius) > 8));
  const en = $('.day[data-day="2026-07-18"] .edgenote');
  t("B4", "the Log's Entries allowed line: a square solid box (V11.7), whole, with its dates, and never under 12 px (V15: it wraps where it doesn't fit)", en && parseFloat(getComputedStyle(en).fontSize) >= 12 && en.querySelector(".rng").offsetHeight > 0 && getComputedStyle(en).borderTopLeftRadius === "0px" && getComputedStyle(en).borderTopStyle === "solid" && en.scrollWidth <= en.clientWidth + 1);
  last.click(); await wait(250);
  t("B5", "Blocked view: only the blocked list, the top says Blocked dates · Travel $268.40", $$("#main .entry").length === 1 && /Blocked dates\s*Travel\s*\$268\.40/.test($("#weekinfo").textContent) && last.isConnected !== undefined && $('#weeks [data-week="@blk"]').getAttribute("aria-pressed") === "true", [$$("#main .entry").length, $("#weekinfo").textContent]);
  $(".addblk").click(); await wait(450);
  t("B6", "+ Add to Blocked dates opens Blocked with 18–22 Jul and Travel picked", $(".blkmode[aria-pressed=true]") && $('[data-f-brange="2026-07-18"][aria-pressed=true]') && $('[data-f-bcat="travel"][aria-pressed=true]'));
  setVal("#f-amt", "20"); $("#sheet").requestSubmit(); await wait(400);
  t("B7", "adding to Travel adds to its one total: one entry, $288.40", travel("2026-07").length === 1 && travel("2026-07")[0].a === 288.4 && /Blocked\s*\$288\.40/.test($('#weeks [data-week="@blk"]').textContent), travel("2026-07"));
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(400); } }
  t("B8", "Undo: back to $268.40", travel("2026-07").length === 1 && travel("2026-07")[0].a === 268.4);
  await toMonth("June 2026");
  t("B9", "June has no blocked spending: no Blocked bubble, and the view went back to the whole month", !$('#weeks [data-week="@blk"]') && $('#weeks [data-week=""]').getAttribute("aria-pressed") === "true");
  await toMonthFwd("September 2026");
  const sepRow = () => $('[data-editblk="travel|2026-09-15"]');
  t("B10", "September: the four Travel entries show as one row, ~$12.4k (the app's short form over $10k)", sepRow() && /~\$12\.4k/.test(sepRow().textContent) && $$(".blkgrp .entry").length === 1, sepRow() && sepRow().textContent);
  sepRow().click(); await wait(450);
  t("B11", "tapping it: Edit blocked dates total, the total in the box, Delete, no Save & add another, no Expense switch", /Edit blocked dates total/.test($("#sh-title").textContent) && $("#f-amt").value === "12404.18" && btn(/^Delete$/) && !btn(/Save & add another/) && !$("#f-blk").hidden && !$(".blkmode") && !$('[data-f-cat="fnb"]')); // V13.7: no switch: a blocked total stays one
  setVal("#f-amt", "293"); $("#sheet").requestSubmit(); await wait(400);
  t("B12", "saved as one $293 total; the message says so", travel("2026-09").length === 1 && travel("2026-09")[0].a === 293 && /Updated Travel for 15–22 Sep: \$293\.00/.test(toastText()), [travel("2026-09"), toastText()]);
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(400); } }
  t("B13", "Undo brings the four entries back", travel("2026-09").length === 4 && Math.abs(travel("2026-09").reduce((s, e) => s + e.a, 0) - 12404.18) < 0.01);
  sepRow().click(); await wait(450); btn(/^Delete$/).click(); await wait(250); $('.confirm [data-c="1"]').click(); await wait(400);
  t("B14", "Delete takes the whole total; the Blocked bubble goes", travel("2026-09").length === 0 && !$('#weeks [data-week="@blk"]'));
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(500); } }
  t("B15", "Undo restores all four", travel("2026-09").length === 4);

  // ---- 4. Settings: Preset rows, colours, spacing, keeping its place
  await tab("settings");
  const ftDrinks = $$(".setrow.ft").find((r) => /Drinks/.test(r.querySelector("input").value)), fnb = $$(".setrow.cat").find((r) => r.querySelector("input").value === "F&B");
  t("S1", "Drinks: Preset where the Meal tick goes, styles still editable, no ×", ftDrinks && /Preset/.test(ftDrinks.querySelector(".ftgap").textContent) && ftDrinks.querySelector(".infbtn") && !ftDrinks.querySelector(".x"));
  t("S2", "F&B category: Preset instead of Counts / By week, no ×, lined up with the ticks", fnb && !fnb.querySelector("input[type=checkbox]") && !fnb.querySelector(".x") && Math.abs(fnb.querySelector(".preset").getBoundingClientRect().left - $(".setrow.cat .toggles").getBoundingClientRect().left) < 2);
  t("S3", "Travel (blocked dates) keeps its colour swatch", $(".setrow.bcat .swatch") && /--teal|--/.test($(".setrow.bcat .swatch").getAttribute("style")));
  t("S4", "category names stay readable (at least 110 px)", $$(".setrow.cat .inp, .setrow.bcat .inp").every((i) => i.getBoundingClientRect().width >= 110), $$(".setrow.cat .inp").map((i) => Math.round(i.getBoundingClientRect().width)));
  const lastRow = $$("#blockcard .spentrow").pop(), bd = btn(/^\+ Block dates$/, $("#blockcard"));
  t("S5", "+ Block dates keeps clear of the line above (≥ 10 px)", bd.getBoundingClientRect().top - lastRow.getBoundingClientRect().bottom >= 10, bd.getBoundingClientRect().top - lastRow.getBoundingClientRect().bottom);
  const addCat = $('[data-add="cat"]'); addCat.scrollIntoView({ block: "center" }); await wait(100); const y0 = scrollY;
  addCat.click(); await wait(300);
  const nr = $$(".setrow.cat").pop();
  t("S6", "+ Add category: the page stays put and the new row is in view", Math.abs(scrollY - y0) < 2 || (nr.getBoundingClientRect().bottom <= innerHeight - 100), [y0, scrollY]);
  { const u = $('.toast [data-act="undo"]'); nr.querySelector(".x").click(); await wait(100); nr.isConnected && nr.querySelector(".x") && nr.querySelector(".x").click(); await wait(200); }
  const pl = $('[data-setpage="people"]'); pl.scrollIntoView({ block: "center" }); await wait(80); const y1 = scrollY;
  pl.click(); await wait(300);
  t("S7", "a next-level page opens at its top, sliding in", scrollY === 0 && $("#main .settings").classList.contains("push"));
  $(".backlink").click(); await wait(300);
  t("S8", "back lands exactly where Settings was", Math.abs(scrollY - y1) < 2, [y1, scrollY]);

  // ---- 5. editing a blocked range
  scrollTo(0, 0);
  $('[data-blkedit="2026-09-15"]').click(); await wait(250);
  const bc = (d) => $(`#blk-cal [data-blk-d="${d}"]`);
  t("E1", "tapping 15–22 Sep opens it in the calendar: its days picked, Save these dates", /September 2026/.test($("#blk-cal .calh").textContent) && bc("2026-09-15").classList.contains("sel") && bc("2026-09-22").classList.contains("sel") && !bc("2026-09-18").disabled && btn(/^Save these dates$/) && /Editing/.test($('[data-blkedit="2026-09-15"]').textContent));
  bc("2026-09-16").click(); await wait(120); bc("2026-09-21").click(); await wait(120);
  btn(/^Save these dates$/).click(); await wait(300);
  t("E2", "it asks the question again (6 days)", $(".confirm") && /Blocking 16–21 Sep/.test($(".confirm").textContent));
  $('.confirm [data-c="2"]').click(); await wait(450);
  t("E3", "saved as 16–21 Sep, and the $12,404.18 moved to 16 Sep as one Travel total", blocked().some((r) => r.from === "2026-09-16" && r.to === "2026-09-21" && !r.allow) && !blocked().some((r) => r.from === "2026-09-15") && travel("2026-09").length === 1 && travel("2026-09")[0].d === "2026-09-16" && travel("2026-09")[0].bl === "2026-09-21" && Math.abs(travel("2026-09")[0].a - 12404.18) < 0.01 && /Changed to 16–21 Sep 2026\. Its (~\$12\.4k|\$12,404\.18) moved with it/.test(toastText()), [blocked(), travel("2026-09"), toastText()]);
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(450); } }
  t("E4", "Undo: 15–22 Sep and its four entries are back", blocked().some((r) => r.from === "2026-09-15" && r.to === "2026-09-22") && travel("2026-09").length === 4 && travel("2026-09").every((e) => e.d === "2026-09-15"));
  const v0 = JSON.stringify(blocked());
  $('[data-blkedit="2026-07-18"]').click(); await wait(250);
  t("E5", "July's own allowed ends are free to tap while editing it", !bc("2026-07-18").disabled && !bc("2026-07-22").disabled && bc("2026-07-18").classList.contains("sel"));
  btn(/^Save these dates$/).click(); await wait(300); $('.confirm [data-c="1"]').click(); await wait(400);
  t("E6", "saved unchanged (same days, same answer): No changes, nothing written", /No changes to 18–22 Jul 2026/.test(toastText()) && JSON.stringify(blocked()) === v0, toastText());
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
