// Group items are a name as one F&B group (one colour each), groups fold in Settings, Repeat visits needs 3+,
// "N days" marks for months not fully logged, Little patterns waits for a month to end, credit limit 10%, messages
// never cover what's being typed. Fixture: made-up data as of 8 Nov with the three groups saved the older way (whole-name keys).
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake, C = window.LedgerCore;
  const until = async (f, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const tab = async (n) => { $(`[data-tab="${n}"]`).click(); await wait(250); };
  const setDoc = () => F.docs["config/settings"] || {};
  const MN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], MON = MN.map((m) => m.slice(0, 3));
  const idx = (l) => { const [m, y] = l.split(" "); return +y * 12 + MN.indexOf(m); };
  const go = async (ym) => { const label = MN[+ym.slice(5) - 1] + " 2026"; await tab("log"); for (let i = 0; i < 12 && $("#mlabel").textContent !== label; i++) { $(idx(label) < idx($("#mlabel").textContent) ? "#prev" : "#next").click(); await wait(150); } };
  const food = async (ym) => { await go(ym); await tab("summary"); const f = $('[data-act="sumtab"][data-v="food"]'); if (f.getAttribute("aria-pressed") !== "true") { f.click(); await wait(300); } };
  const goSet = async () => { await tab("settings"); const bk = $(".backlink"); if (bk) { bk.click(); await wait(80); } $('[data-setpage="places"]').click(); await wait(250); };
  const rows = () => $$("#repcard tbody tr").map((r) => ({ r, name: r.querySelector(".nm").firstChild.textContent.trim(), n: +r.querySelector(".cnt").firstChild.textContent }));
  const fnbOf = (ym) => ((F.docs["months/" + ym] || {}).entries || []).filter((e) => e.c === "fnb");
  const fkOf = (e) => (["breakfast", "brunch", "lunch", "dinner"].includes(e.t) ? (e.pl ? "f:restaurant" : "f:everyday") : e.t === "drinks" ? (e.sub ? "f:" + e.sub : "f:drinks") : e.t ? "f:" + e.t : "f:unsorted");
  const days = (ym) => new Set(fnbOf(ym).filter((e) => e.d <= "2026-11-12").map((e) => e.d)).size, len = (ym) => (ym === "2026-11" ? 12 : new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate());
  const short = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10"].filter((ym) => days(ym) < len(ym)); // ended months (the one in progress says "so far")
  await wait(900);

  // ---- 1. Settings: groups fold, closed when the page opens; the older whole-name members still count
  await goSet();
  t("A1", "every group starts folded: names and counts only, no lists", $$(".rvg").length === 3 && !$(".rvm-list") && $$(".rvg-t").every((b) => b.getAttribute("aria-expanded") === "false"), $$(".rvg-t").map((b) => b.textContent));
  $(".rvg-t").click(); await wait(150);
  t("A2", "tapping a group opens just that one", $$(".rvm-list").length === 1 && $(".rvg-t").getAttribute("aria-expanded") === "true");
  $(".rvg-t").click(); await wait(150);
  t("A3", "…and tapping again folds it", !$(".rvm-list"));
  $('[data-setpage=""]').click(); await wait(100); $('[data-setpage="places"]').click(); await wait(200);
  // ---- 2. one name, several groups: Kopi & Crumbs' drinks go in one group, its meals out stay apart
  $('[data-act="rvgnew"]').click(); await wait(150); $("#rvg-newname").value = "Kopi drinks"; $('[data-act="rvgcreate"]').click(); await wait(300);
  const q = $("#rvg-q"); q.value = "kopi"; q.dispatchEvent(new Event("input", { bubbles: true })); await wait(100);
  const kt = () => $$("#rvg-cands [data-rvg-add]").filter((b) => b.querySelector(".rn").firstChild.textContent === "Kopi & Crumbs");
  t("A4", "Kopi & Crumbs is three items to pick, one per colour, none mixed", kt().length === 3 && !$("#rvg-cands svg.mix") && new Set(kt().map((b) => b.dataset.rvgAdd)).size === 3, kt().map((b) => b.dataset.rvgAdd));
  for (const fk of ["f:drinks", "f:coffee"]) { const b = kt().find((x) => x.dataset.rvgAdd.endsWith("|" + fk)); if (b) { b.click(); await wait(250); } const q2 = $("#rvg-q"); q2.value = "kopi"; q2.dispatchEvent(new Event("input", { bubbles: true })); await wait(100); }
  await until(() => Object.keys(setDoc().rvMembers || {}).filter((k) => k.startsWith("m:kopi and crumbs|")).length === 2);
  t("A5", "only the picked two are saved, each with its group", ["m:kopi and crumbs|f:drinks", "m:kopi and crumbs|f:coffee"].every((k) => setDoc().rvMembers[k] && setDoc().rvMembers[k].k === k.split("|")[1]) && !setDoc().rvMembers["m:kopi and crumbs|f:restaurant"], Object.keys(setDoc().rvMembers));
  t("A6", "the one left (its meals out) is still offered, and the group lists two items with their own marks", kt().length === 1 && kt()[0].dataset.rvgAdd.endsWith("|f:restaurant") && $$(".rvg.on .rvm").length === 2 && !$(".rvg.on .rvm svg.mix"));
  $(".rvg.on [data-rvg-open]").click(); await wait(150);
  // ---- 3. Repeat visits: 3 or more (a group's items added up); the split follows the groups; same words under every group
  const look = C.rvLookup(C.rvGroups(setDoc()));
  let okSplit = true, okMin = true, okWords = true; const seen = [];
  for (const ym of ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]) {
    await food(ym);
    const rs = rows();
    if (rs.some((x) => x.n < 3)) okMin = false;
    const kd = fnbOf(ym).filter((e) => e.pl === "Kopi & Crumbs" && ["f:drinks", "f:coffee"].includes(fkOf(e))).length, km = fnbOf(ym).filter((e) => e.pl === "Kopi & Crumbs" && !["f:drinks", "f:coffee"].includes(fkOf(e))).length;
    const rd = rs.find((x) => x.name === "Kopi drinks"), rk = rs.find((x) => x.name === "Kopi & Crumbs");
    if ((kd >= 3 ? !rd || rd.n !== kd : !!rd) || (km >= 3 ? !rk || rk.n !== km : !!rk)) okSplit = false;
    seen.push(`${ym}:${kd}/${rd ? rd.n : "-"} ${km}/${rk ? rk.n : "-"}`);
    if ($$("#repcard tr.grp small.gm").some((s) => s.textContent !== "grouped places or items")) okWords = false;
    const bt = fnbOf(ym).filter((e) => e.pl && (look(e.pl, fkOf(e)) || {}).name === "Bubble tea").length, rb = rs.find((x) => x.name === "Bubble tea");
    if (bt >= 3 ? !rb || rb.n !== bt : !!rb) okSplit = false;
  }
  t("R1", "every month: no row under 3 visits", okMin);
  t("R2", "every month: Kopi drinks and the rest of Kopi & Crumbs count apart; V12 whole-name groups (Bubble tea) still count all", okSplit, seen);
  t("R3", "under a group's name, always just “grouped places or items”", okWords && $$("#repcard tr.grp").length >= 0);
  // ---- 4. days logged: one tile style, only on months logged on fewer days than they have
  await food("2026-11");
  const chipsMbm = $$(".stack .col").map((c) => { const w = c.querySelector(".wlab"); return [w.firstChild.textContent.trim(), (c.querySelector(".dchip") || {}).textContent || ""]; });
  const want = (m) => { const ym = "2026-" + String(MON.indexOf(m) + 1).padStart(2, "0"); return short.includes(ym) ? `${days(ym)} days` : ""; };
  t("D1", "Month by month: “N days” under exactly the months not fully logged (from the raw data)", short.length && chipsMbm.every(([m, c]) => c === want(m)), [chipsMbm, short]);
  const bottoms = new Set($$(".stack .plot").map((p) => Math.round(p.getBoundingClientRect().bottom)));
  t("D2", "…and every bar still stands on one baseline", bottoms.size === 1, [...bottoms]);
  const tbl = $$("#mealcard tbody tr").map((tr) => [tr.querySelector("td.mo").firstChild.textContent.trim(), (tr.querySelector("td.mo .dchip") || {}).textContent || ""]);
  t("D3", "the two month tables carry the same tile under the month", tbl.length && tbl.every(([m, c]) => c === want(m)) && $$("#drinkcard td.mo .dchip").length === $$("#mealcard td.mo .dchip").length, tbl);
  const rowH = $$("#mealcard tbody tr").map((tr) => tr.getBoundingClientRect().height), tall = Math.max(...rowH), low = Math.min(...rowH);
  const rowH2 = $$("#mealcard tbody tr").filter((tr) => !tr.classList.contains("now") && tr.querySelector(".chg, .dl")).map((tr) => Math.round(tr.getBoundingClientRect().height));
  t("D4", "rows keep their height: a tiled month is as tall as the other two-line rows", Math.max(...rowH2) - Math.min(...rowH2) <= 1, rowH2);
  const pair = (sel) => ($(`${sel} .dpair`) || {}).textContent || "";
  t("D5", "Where the money went and Repeat visits name both months when either isn't full", pair("#splitcard") === `Nov · ${days("2026-11")} days loggedvs Oct · ${days("2026-10")} days logged` && pair("#repcard") === pair("#splitcard"), [pair("#splitcard"), pair("#repcard")]);
  $("#splitcard .legend [data-trend]").dispatchEvent(new MouseEvent("click", { bubbles: true })); await wait(500);
  const svgChips = $$("#splitcard .trend .dchip-svg text").map((x) => x.textContent);
  t("D6", "the trend chart puts the same tile under the month names", svgChips.join() === short.map((ym) => `${days(ym)} days`).join(), [svgChips, short]);
  await food("2026-06");
  t("D7", "a full month with none before it (June): no tile at all", !$("#splitcard .dpair") && !$("#repcard .dpair"));
  await food("2026-09");
  t("D8", "September (not full) against August: the tile names both", /^Sep · \d+ days loggedvs Aug · 31 days logged$/.test(pair("#splitcard")), pair("#splitcard"));
  // ---- 5. Little patterns: months that are over only
  await food("2026-11");
  const pat = () => ($("#patterncard h2 small") || {}).textContent || "";
  t("P1", "in November (in progress) it reads up to 31 Oct and says November joins once it ends", /to 31 Oct\. November joins once it ends$/.test(pat()), pat());
  await food("2026-10");
  t("P2", "in October it reads up to 31 Oct, nothing more", /to 31 Oct$/.test(pat()), pat());
  // ---- 6. credit card: 10% of the budget
  await go("2026-10");
  const cl = ($("#budget .cline") || {}).textContent || "";
  t("K1", "October: $186.30 on the card against a $160 limit (10% of $1,600) is over", /^Credit card spending is over the recommended limit in October, \$186\.30 \/ \$160\.00$/.test(cl.trim()), cl);
  // ---- 7. a message that arrives while typing goes to the top of what can be seen, and never takes a tap
  await goSet(); $(".rvg [data-rvg-open]").click(); await wait(200);
  const qq = $("#rvg-q"); qq.focus();
  const wk = JSON.parse(JSON.stringify(F.docs["config/weeks"])), list = wk.list.sort((a, b) => (a.days[0] < b.days[0] ? -1 : 1)), a0 = list[0], b0 = list[1];
  b0.days = [...b0.days, a0.days[0]].sort(); F.push("config/weeks", wk); await until(() => $(".toast"), 2000);
  const tt = $(".toast");
  t("M1", "while a field has the keyboard, a message sits at the top, not over the field and list", tt && tt.classList.contains("kbtop") && tt.getBoundingClientRect().top >= 30 && tt.getBoundingClientRect().top <= 60 && document.activeElement === qq, tt && [tt.className, tt.getBoundingClientRect().top]);
  t("M2", "a message takes no taps itself", tt && getComputedStyle(tt).pointerEvents === "none");
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
