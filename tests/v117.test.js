// V11.7: June/July Friends shown by week (moved into their weeks), blocked ranges marked among the whole month's days (either
// sort, never in a week), square solid blocked boxes, a calendar grid whose marks stay in their cells, shorter captions,
// the week move asked inside the sheet with a trace, and credit card spending (20% limit, alerts, Summary chart).
// Fixture: made-up data as of 11 Nov with the Friends week links added.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake;
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const btn = (re, root = document) => [...root.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()));
  const tab = async (n) => { $(`[data-tab="${n}"]`).click(); await wait(220); };
  const month = () => $("#mlabel").textContent;
  const MN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const idx = (l) => { const [m, y] = l.split(" "); return +y * 12 + MN.indexOf(m); };
  const go = async (label) => { for (let i = 0; i < 12 && month() !== label; i++) { $(idx(label) < idx(month()) ? "#prev" : "#next").click(); await wait(150); } };
  const closeAny = async () => { const x = $('#sheetroot [data-act="close"]'); if (x) { x.click(); await wait(80); const d = $('.confirm [data-c="1"]'); if (d) d.click(); await wait(350); } };
  const order = () => [...$("#main").children].map((n) => (n.classList.contains("rangediv") ? "R:" + n.textContent.trim() : n.dataset.day ? n.dataset.day : null)).filter(Boolean);
  await wait(900);
  await tab("log");

  // ---- 1. Friends in June and July now sit in Logged by week
  await go("June 2026"); btn(/^Whole month/).click(); await wait(200);
  const byWeek = () => { const st = $$(".section-title").find((x) => /Logged by week/.test(x.textContent)); return st ? $$("#main .day:not([data-day])").filter((d) => !d.classList.contains("blkgrp")) : []; };
  t("F1", "June: the three Friends entries are in their weeks (none left among the days)", !$$("#main .day[data-day] .entry").some((e) => /Friends/.test(e.textContent)) && byWeek().filter((d) => /Friends/.test(d.textContent)).length === 3, byWeek().map((d) => d.querySelector("h2").textContent));
  const nb = $(".ncbadge");
  t("F2", "the Not counted label is quiet: outlined, no black fill", nb && getComputedStyle(nb).backgroundColor === "rgba(0, 0, 0, 0)" && getComputedStyle(nb).borderTopStyle === "solid", nb && getComputedStyle(nb).backgroundColor);
  await go("July 2026"); await wait(150);
  t("F3", "July: Friends (12 Jul, 31 Jul) are in Week 2 and Week 5", ["Week 2", "Week 5"].every((n) => byWeek().some((d) => d.querySelector("h2").textContent.startsWith(n) && /Friends/.test(d.textContent))), byWeek().map((d) => d.querySelector("h2").textContent));

  // ---- 2. the blocked range among the days, either order, never in a week
  const ord = () => order(), iR = () => ord().findIndex((x) => x.startsWith("R:"));
  t("D1", "newest first: the 18–22 Jul marker sits between 22 Jul and 18 Jul, reading 18–22 Jul", (() => { const o = ord(), i = iR(); return i > 0 && o[i - 1] === "2026-07-22" && o[i + 1] === "2026-07-18" && /^R:18–22 Jul · Blocked dates not counted$/.test(o[i]); })(), ord().slice(0, 40));
  btn(/Newest first|Oldest first/).click(); await wait(250);
  t("D2", "oldest first: between 18 Jul and 22 Jul, still 18–22 Jul", (() => { const o = ord(), i = iR(); return i > 0 && o[i - 1] === "2026-07-18" && o[i + 1] === "2026-07-22" && /^R:18–22 Jul/.test(o[i]); })(), ord().slice(0, 40));
  const rd = $(".rangediv .rdt");
  t("D3", "the marker: a square solid box between two rules, whole words (one line from 360 px, two at most below)", rd && getComputedStyle(rd).borderTopStyle === "solid" && getComputedStyle(rd).borderTopLeftRadius === "0px" && $$(".rangediv .rdl").length === 2 && rd.getBoundingClientRect().height < (innerWidth < 360 ? 46 : 30) && rd.scrollWidth <= rd.clientWidth + 1);
  btn(/^Week 4/).click(); await wait(200);
  t("D4", "a week's list has no marker", !$(".rangediv"));
  btn(/^Whole month/).click(); await wait(200);
  const en = $('.day[data-day="2026-07-18"] .edgenote'), bt = $(".blkgrp .blkt"), blk = $('#weeks [data-week="@blk"]');
  t("D5", "Entries allowed and the range title are square solid boxes like the Blocked bubble", [en, bt].every((x) => x && getComputedStyle(x).borderTopStyle === "solid" && getComputedStyle(x).borderTopLeftRadius === "0px" && getComputedStyle(x).borderTopColor === getComputedStyle(blk).borderTopColor), [en && getComputedStyle(en).borderTopColor, getComputedStyle(blk).borderTopColor]);
  t("D6", "the bottom section says not counted", /Blocked dates · not counted/.test($$(".section-title").map((x) => x.textContent).join("|")));
  await go("September 2026"); await wait(150);
  t("D7", "September (15–22 Sep, no allowed ends): the marker sits between 14 Sep and 23 Sep", (() => { const o = ord(), i = iR(); const before = o.slice(0, i), after = o.slice(i + 1); return i >= 0 && /15–22 Sep/.test(o[i]) && ((before.every((d) => d < "2026-09-15") && after.every((d) => d > "2026-09-22")) || (before.every((d) => d > "2026-09-22") && after.every((d) => d < "2026-09-15"))); })(), ord());
  btn(/Newest first|Oldest first/).click(); await wait(200); // back to newest first

  // ---- 3. the calendar: every mark inside its own cell
  await go("July 2026"); btn(/^Week 3/).click(); await wait(200); scrollTo(0, 0); btn(/Edit week/).click(); await wait(450);
  const inCell = (d) => { const c = $(`[data-wk-day="${d}"]`), r = c.getBoundingClientRect(), b = getComputedStyle(c, "::before"), w = parseFloat(b.width) || 0; return { ok: w <= r.width + 0.5 && w <= r.height + 0.5, w, cw: r.width, ch: r.height }; };
  t("G1", "18 Jul (picked, circled) and 22 Jul (circled): rings fit inside their cells", inCell("2026-07-18").ok && inCell("2026-07-22").ok, [inCell("2026-07-18"), inCell("2026-07-22")]);
  const dot = $('[data-wk-day="2026-07-18"] .cdn'), ring = parseFloat(getComputedStyle($('[data-wk-day="2026-07-18"]'), "::before").width);
  t("G2", "the green dot sits inside the ring with a gap", dot && ring - dot.getBoundingClientRect().width >= 6, [ring, dot && dot.getBoundingClientRect().width]);
  const rows = new Set($$("#wk-cal .cd").map((c) => Math.round(c.getBoundingClientRect().top)));
  t("G3", "one steady grid: every cell the same height", new Set($$("#wk-cal .cd").map((c) => Math.round(c.getBoundingClientRect().height))).size === 1 && rows.size >= 5);
  const lines = $$("#wk-cal .hint .hl").map((x) => x.textContent);
  t("H1", "the week hint is short lines, one idea each (≤ 62 characters)", lines.length >= 3 && lines.every((x) => x.length <= 62), lines);
  // the move, asked inside the sheet, leaves a trace in the db
  $('[data-wkmove="2026-07-18"]').click(); await wait(250);
  btn(/^Move 18 Jul to Week 4$/, $("#wk-ask")).click(); await wait(1400);
  const log = (F.docs["diag/weekmove"] || {}).log || [];
  t("T1", "the trace records the tap, the question, the answer and the move", ["tile-tap", "move-ask", "ask-tap", "move-answer", "move-do"].every((e) => log.some((x) => x.ev === e)), log.map((x) => x.ev));
  { const u = $('.toast [data-act="undo"]'); if (u) { u.click(); await wait(400); } }
  await closeAny();
  // the expense date picker and Settings picker captions
  scrollTo(0, 0); btn(/^Whole month/).click(); await wait(150);
  await tab("settings"); $('[data-act="blockadd"]').click(); await wait(250);
  const bl = $$("#blk-cal .hint .hl").map((x) => x.textContent);
  t("H2", "the Block dates hint: short lines", bl.length >= 2 && bl.every((x) => x.length <= 62), bl);
  $('[data-act="blockcancel"]').click(); await wait(150);
  await tab("log");

  // ---- 4. credit card: none of the months but October is near its limit
  const foot = () => $("#budget .foot");
  t("C1", "July: card $71.40 of a $160 limit (10% of the budget), so no credit line; vouchers in a two-column grid", !$("#budget .cline") && foot() && $$("#budget .vgrid .vn").length >= 1 && new Set($$("#budget .vgrid .vv").map((x) => Math.round(x.getBoundingClientRect().left))).size === 1, foot() && foot().textContent);
  const addCard = async (amt) => { $("#fab").click(); await wait(450); setVal("#f-amt", String(amt)); $('[data-f-pay="@credit"]').click(); await wait(80); $("#sheet").requestSubmit(); await wait(450); };
  await addCard(75);
  const cl = () => $("#budget .cline");
  t("C2", "at $146.40 of $160 (under 10% left): 'reaching', in the credit colour", cl() && /^Credit card spending is reaching the recommended limit in July, \$146\.40 \/ \$160\.00$/.test(cl().textContent.trim()) && getComputedStyle(cl()).color === getComputedStyle($(".tag.cc") || cl()).color, cl() && [cl().textContent, getComputedStyle(cl()).color]);
  await addCard(50);
  t("C3", "at $196.40: 'over'", cl() && /is over the recommended limit in July, \$196\.40 \/ \$160\.00/.test(cl().textContent), cl() && cl().textContent);
  t("C4", "the credit line sits under the vouchers in the same box, aligned to its left edge", (() => { const v = $("#budget .vgrid"), c = cl(); return v && c && c.getBoundingClientRect().top > v.getBoundingClientRect().bottom - 1 && Math.abs(c.getBoundingClientRect().left - v.getBoundingClientRect().left) < 1; })());
  t("C5", "every line in the box fits the card (no sideways overflow)", $$("#budget .foot > *").every((x) => x.scrollWidth <= x.clientWidth + 1));
  await tab("summary"); const bt2 = $('[data-act="sumtab"][data-v="budget"]'); if (bt2) { bt2.click(); await wait(400); }
  const mb = $$("#main .card").find((c) => /Month by month/.test((c.querySelector("h2") || {}).textContent || ""));
  const ct = mb && mb.querySelector("#ctrend");
  t("S1", "Summary → Budget: Month by month ends with Credit card by month, after a rule", ct && mb.lastElementChild === ct && ct.previousElementSibling.matches("hr.mbsep") && /Credit card\s*by month/.test(ct.querySelector(".trend-h").textContent), mb && mb.lastElementChild && mb.lastElementChild.outerHTML.slice(0, 80));
  t("S2", "the same line chart as Where the money went: points per month, the credit colour, a $160 limit line", ct && ct.querySelectorAll(".pt").length >= 5 && ct.querySelector("path[stroke='var(--credit)']") && /limit \$160/.test(ct.textContent));
  t("S3", "no close or zoom buttons on it", ct && !ct.querySelector('[data-act="trendclose"]') && !ct.querySelector('[data-act="tzoom"]'));
  t("S4", "it fits the card at this width", ct && ct.querySelector(".trend-scroll").scrollWidth <= ct.querySelector(".trend-scroll").clientWidth + 1 || ct.querySelector(".trend-scroll").classList.contains("scrolls"));
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
