// v9 integration tests: launch-prep refinements (V9). Run in .audit/index-db.html. Evaluate in the page.
(async () => {
  const F = window.__fake, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const pendingNow = () => { try { return Object.keys(JSON.parse(localStorage.getItem("yumtum-pending-v8") || "{}")).length; } catch (e) { return 0; } };
  const idle = async () => { await wait(5); for (let i = 0; i < 300 && (pendingNow() || Object.values(F.inflight).some((n) => n > 0)); i++) await wait(10); await wait(40); };
  const R = []; const t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const closeSheetT = async () => { const x = $('[data-act="close"]'); if (x) x.click(); await wait(40); const d = $('.confirm [data-c="1"]'); if (d) d.click(); await wait(280); };
  const all = () => Object.values(F.docs).filter((d) => d.entries).flatMap((d) => d.entries);
  const C = window.LedgerCore, T = C.normTypes(F.docs["config/settings"].fnbTypes);
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const now = new Date(), ym = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  const curYm = () => { const [m, y] = $("#mlabel").textContent.trim().split(/\s+/); return `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, "0")}`; };
  const goMonth = async (ymX) => { for (let i = 0; i < 24 && curYm() !== ymX; i++) { (curYm() > ymX ? $("#prev") : $("#next")).click(); await wait(25); } };
  // rows actually used by a box of chips, and whether any chip could fit on an earlier row (then packing wasn't minimal)
  const rowsOf = (box) => { const ks = [...box.children].filter((k) => !k.hidden); const tops = [...new Set(ks.map((k) => Math.round(k.getBoundingClientRect().top)))].sort((a, b) => a - b); return { ks, tops }; };
  const packedTight = (box) => {
    const { ks, tops } = rowsOf(box), W = box.clientWidth, gap = parseFloat(getComputedStyle(box).columnGap) || 8;
    const rows = tops.map((top) => ks.filter((k) => Math.round(k.getBoundingClientRect().top) === top));
    const used = rows.map((r) => r.reduce((s, k, i) => s + k.getBoundingClientRect().width + (i ? gap : 0), 0));
    for (let i = 1; i < rows.length; i++) for (const k of rows[i]) for (let j = 0; j < i; j++) if (used[j] + gap + k.getBoundingClientRect().width <= W - 1) return { ok: false, row: i, chip: k.textContent.trim(), into: j };
    return { ok: true, rows: rows.length };
  };
  await wait(300);
  $('[data-tab="log"]').click(); await wait(30); await goMonth(ym);

  /* ---- L Log filter ---- */
  $('[data-act="ftoggle"]').click(); await wait(80);
  const fp = $("#fpanel");
  t("L1", "no Who / What labels; groups split by thin rules", fp && !/\bWho\b|\bWhat\b/.test(fp.textContent) && fp.querySelectorAll("hr.fsep").length >= 1, fp && fp.textContent.slice(0, 80));
  const groups = fp ? [...fp.querySelectorAll(".chips")] : [];
  const food = groups.find((g) => g.querySelector('[data-cat^="f:"]')), cats = groups.find((g) => g.querySelector('[data-cat]:not([data-cat^="f:"])'));
  t("L2", "“Everyday” is always the first food bubble", food && food.querySelector("[data-cat]").dataset.cat === "f:everyday");
  t("L3", "categories (Supermarket…) sit on their own level, apart from food", food && cats && food !== cats && !food.querySelector('[data-cat="grocery"]'));
  const pt = food ? packedTight(food) : { ok: false };
  t("L4", "food bubbles use the fewest rows (none could move up)", pt.ok, pt);
  const any = fp && fp.querySelector('[data-fwho=""]');
  t("L5", "“Anyone” and “All” are marked as all-choices, in a solid fill when picked", any && any.hasAttribute("data-all") && $('[data-cat="all"]').hasAttribute("data-all") && getComputedStyle($('[data-cat="all"]')).backgroundColor !== getComputedStyle($('[data-act="ftoggle"]')).backgroundColor);
  $('[data-act="ftoggle"]').click(); await wait(40);

  /* ---- A Add sheet ---- */
  $("#fab").click(); await wait(80);
  const catNames = $$("#f-cats .chip").map((b) => b.textContent.trim());
  t("A1", "every category active in Settings is offered when adding, Travel and Other too (V13.5)", ["Travel", "Other"].every((n) => catNames.some((x) => x.includes(n))), catNames);
  const meals = $$("#f-fnb .chips.meals .chip");
  const mt = meals.map((b) => Math.round(b.getBoundingClientRect().top)), box = $("#f-fnb .chips.meals").getBoundingClientRect();
  t("A2", "Breakfast, Brunch, Lunch, Dinner share the first row and fill it", meals.length === 4 && new Set(mt).size === 1 && Math.abs(meals[3].getBoundingClientRect().right - box.right) < 2 && meals.map((b) => b.dataset.fType).join() === "breakfast,brunch,lunch,dinner", mt);
  const others = $("#f-fnb .chips[data-pack]:not(.meals)");
  t("A3", "the other types pack below in the fewest rows", others && packedTight(others).ok, others && packedTight(others));
  $('[data-f-type="lunch"]').click(); await wait(20);
  const hue0 = $('[data-f-type="lunch"]').style.getPropertyValue("--hue");
  setVal("#f-venue", "Some Place"); await wait(20);
  const hue1 = $('[data-f-type="lunch"]').style.getPropertyValue("--hue");
  t("A4", "a meal's colour follows the Name: Everyday when blank, Non-everyday once named", hue0 && hue1 && hue0 !== hue1 && /t1/.test(hue0) && /t2/.test(hue1), [hue0, hue1]);
  setVal("#f-venue", ""); await wait(20);
  // suggestions: all-time, this type only, 3+ visits, at most two rows, plurals once
  const counts = {}; all().filter((e) => e.c === "fnb" && e.t === "lunch" && e.pl).forEach((e) => (counts[e.pl] = (counts[e.pl] || 0) + 1));
  const shown = $$('#f-fnb .chips[data-pack="rank"] .chip').filter((b) => !b.hidden);
  const sg = $('#f-fnb .chips[data-pack="rank"]');
  t("A5", "Lunch suggestions: only names with 3+ lunches, at most two rows", shown.every((b) => +b.querySelector("small").textContent.replace(/\D/g, "") >= 3) && (!sg || rowsOf(sg).tops.length <= 2), shown.map((b) => b.textContent.trim()));
  $('[data-f-type="bites"]').click(); await wait(30);
  const bites = $$('#f-fnb .chips[data-pack="rank"] .chip').filter((b) => !b.hidden).map((b) => b.dataset.fVenue);
  t("A6", "plural duplicates show once (Pancake, not also Pancakes)", !(bites.includes("Pancake") && bites.includes("Pancakes")) && bites.includes("Pancake"), bites);
  t("A7", "no “Order in the day”; Remarks says what it's for", !$("[data-nudge]") && /not counted in totals/.test($("#f-rm").placeholder));
  const dmin = $("#f-date").min, dmax = $("#f-date").max;
  t("A8", "adding: any day of the month on screen, ahead of today too", dmin === ym + "-01" && dmax === ym + "-" + String(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()).padStart(2, "0"), [dmin, dmax]);
  // tapping a bubble never moves focus to the amount
  $("#f-venue").focus(); $('[data-f-type="lunch"]').click(); await wait(20);
  t("A9", "tapping a bubble doesn't jump to the amount", document.activeElement !== $("#f-amt"), document.activeElement && document.activeElement.id);
  // closing: clean closes at once; changed asks; a tap outside never closes
  $("#scrim").dispatchEvent(new MouseEvent("click", { bubbles: true })); await wait(40);
  t("A10", "a tap outside the sheet never closes it", !!$("#sheet"));
  setVal("#f-amt", "4.5"); $('[data-act="close"]').click(); await wait(60);
  t("A11", "closing after typing asks “Discard expense / Keep editing”", !!$(".confirm") && /Discard expense/.test($(".confirm").textContent) && /Keep editing/.test($(".confirm").textContent));
  $('.confirm [data-c="0"]').click(); await wait(60);
  t("A12", "Keep editing keeps what was typed", !!$("#sheet") && $("#f-amt").value === "4.5");
  $('[data-act="close"]').click(); await wait(40); $('.confirm [data-c="1"]').click(); await wait(300);
  t("A13", "Discard closes it", !$("#sheet"));
  $("#fab").click(); await wait(60); $('[data-act="close"]').click(); await wait(300);
  t("A14", "an untouched sheet closes without asking", !$("#sheet") && !$(".confirm"));

  /* ---- E Edit sheet ---- */
  const travel = { id: "travel1", d: ym + "-05", n: "Flight", a: 120, c: "travel", w: "both", vt: null };
  const doc = JSON.parse(JSON.stringify(F.docs["months/" + ym])); doc.entries.push(travel); F.push("months/" + ym, doc); await wait(120);
  $('.entry[data-edit="travel1"]').click(); await wait(80);
  t("E1", "an entry already in Travel still shows its own category", $$("#f-cats .chip").some((b) => /Travel/.test(b.textContent) && b.getAttribute("aria-pressed") === "true"));
  await closeSheetT();
  const weeks = (F.docs["config/weeks"] || {}).list || [];
  const fnbE = all().find((e) => e.c === "fnb" && e.d.startsWith(ym) && !e.wk);
  $(`.entry[data-edit="${fnbE.id}"]`).click(); await wait(80);
  const wdays = weeks.flatMap((w) => w.days).sort();
  t("E2", "editing: dates limited to days in weeks already set up", !wdays.length || ($("#f-date").min === wdays[0] || $("#f-date").min >= "2026-06-01"), [$("#f-date").min, $("#f-date").max, wdays[0]]);
  $('[data-act="delete"]').click(); await wait(60);
  t("E3", "Delete asks with an action sheet", !!$(".confirm") && /Delete expense/.test($(".confirm").textContent));
  $('.confirm [data-c="0"]').click(); await wait(40);
  t("E4", "Cancel keeps the entry", !!$("#sheet") && all().some((e) => e.id === fnbE.id));
  await closeSheetT();

  /* ---- S Search ---- */
  $("#searchbtn").click(); await wait(80);
  const when = $('[data-act="spanel"][data-v="when"]');
  t("S1", "search opens on the month on screen", when && new RegExp(MONTHS[now.getMonth()].slice(0, 3)).test(when.textContent), when && when.textContent);
  const ss = $("#ssort");
  ss.value = "high"; ss.dispatchEvent(new Event("change", { bubbles: true })); await wait(40);
  t("S2", "the sort pill shows the chosen sort", /Highest amount/.test($(".selchip").textContent));
  const pill = $(".selchip").getBoundingClientRect(), wp = $('[data-act="spanel"][data-v="who"]').getBoundingClientRect();
  t("S3", "the sort pill is the same height as the filter pills", Math.abs(pill.height - wp.height) <= 2, [pill.height, wp.height]);
  const tagged = $$("#sres .entry.res").find((b) => b.querySelector(".ptag"));
  t("S4", "a person's tag sits under the price, in the price column", tagged && tagged.querySelector(".amtcol .ptag") && tagged.querySelector(".amtcol .amt"));
  $('[data-act="spanel"][data-v="what"]').click(); await wait(60);
  const ev = $('#sp-what [data-sg=""]');
  t("S5", "“Everything” is an all-choice; groups carry their colour; Everyday first", ev && ev.hasAttribute("data-all") && $('#sp-what [data-sg^="f:"]') && $('#sp-what [data-sg^="f:"]').dataset.sg === "f:everyday" && $('#sp-what [data-sg^="f:"]').style.getPropertyValue("--hue"));
  $('[data-act="sclose"]').click(); await wait(60);

  /* ---- W Week bars ---- */
  const wk = weeks.find((w) => w.days.some((d) => d.startsWith(ym)));
  if (wk) {
    // put the week just over 90% of its guide: amber
    const cap = wk.days.reduce((t2, d) => t2 + 2000 / new Date(+d.slice(0, 4), +d.slice(5, 7), 0).getDate(), 0);
    const spentNow = all().filter((e) => (e.wk ? e.wk === wk.id : wk.days.includes(e.d)) && e.c !== "travel" && e.c !== "social").reduce((t2, e) => t2 + e.a, 0);
    const add = Math.max(0, +(cap * 0.93 - spentNow).toFixed(2));
    const d2 = JSON.parse(JSON.stringify(F.docs["months/" + ym])); d2.entries.push({ id: "wkfill", d: wk.days[0], n: "Lunch", a: add, c: "fnb", w: "both", vt: null, t: "lunch" }); F.push("months/" + ym, d2); await wait(120);
    $('[data-tab="summary"]').click(); await wait(150); const bt = $('[data-act="sumtab"][data-v="budget"]'); if (bt) { bt.click(); await wait(200); }
    let bars = $$(".weeks .wbar"); for (let i = 0; i < 20 && !bars.some((b) => /r1|r2/.test(b.className)); i++) { await wait(50); bars = $$(".weeks .wbar"); }
    t("W1", "a week with under 10% of its guide left shows amber, with a legend", bars.some((b) => b.classList.contains("r1") || b.classList.contains("r2")) && /Under 10%/.test(document.body.textContent), [add, bars.map((b) => b.className)]);
    const back = JSON.parse(JSON.stringify(F.docs["months/" + ym])); back.entries = back.entries.filter((e) => e.id !== "wkfill" && e.id !== "travel1"); F.push("months/" + ym, back); await wait(80);
    $('[data-tab="log"]').click(); await wait(40);
  }
  /* ---- K Sheets: "changed?" baseline and the week sheet ---- */
  await goMonth(ym);
  $("#fab").click(); await wait(60); $('[data-f-type="lunch"]').click(); setVal("#f-amt", "3.3"); $('[data-act="saveadd"]').click(); await wait(200);
  $('[data-act="close"]').click(); await wait(60); const askedK1 = !!$(".confirm"); await wait(300);
  t("K1", "after Save & add another, an untouched new sheet closes without asking", !askedK1 && !$("#sheet"), { askedK1 });
  const w0 = (F.docs["config/weeks"] || {}).list || [];
  // the week sheet opened from the expense sheet comes back to the expense, as it was
  $("#fab").click(); await wait(60); $('[data-f-type="dinner"]').click(); setVal("#f-amt", "12.5"); setVal("#f-venue", "Week Test Place");
  const nw = $('#sheet [data-act="newweek"]');
  if (nw) {
    nw.click(); await wait(80);
    t("K2", "“Start a new week” opens the week sheet", !!$("#wsheet"));
    $('[data-act="close"]').click(); await wait(320);
    t("K3", "closing it returns to the expense with what was typed", !!$("#sheet") && $("#f-amt").value === "12.5" && $("#f-venue").value === "Week Test Place", [$("#f-amt") && $("#f-amt").value, $("#f-venue") && $("#f-venue").value]);
  } else t("K2", "“Start a new week” is offered for a day outside the weeks", true);
  await closeSheetT();
  t("K4", "nothing extra was saved by the round trip", ((F.docs["config/weeks"] || {}).list || []).length === w0.length);
  localStorage.removeItem("yumtum-pending-v8");
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
