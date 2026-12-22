// YumTum V13.7: Blocked dates is a mode, not a category. A new entry has an Expense | Blocked dates switch under the
// title (only when there are blocked-dates categories); Category is one row of joined segments, 44 pt tall, no colour
// marks, 13 pt if the text needs it, and never sideways scrolling. Made-up data with the live category names.
(async () => {
  const F = window.__fake, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const setVal = (s, v) => { const el = $(s); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const shown = (s) => { const el = $(s); return !!el && !el.hidden && !el.closest("[hidden]") && el.getBoundingClientRect().height > 0; };
  const close = async () => { if (!$("#sheet")) return; $('[data-act="close"]').click(); await wait(300); if ($(".confirm")) { $('.confirm [data-c="1"]').click(); await wait(300); } };
  const settings = async (fn) => { const d = JSON.parse(JSON.stringify(F.docs["config/settings"])); fn(d); F.push("config/settings", d); await wait(300); };
  const seg = () => $$("#f-cats .chip"), W = innerWidth;
  await wait(900);

  // ---- 1. Add: the switch under the title, Expense on
  $("#fab").click(); await wait(450);
  const sw = $$("#f-mode .chip");
  t("S1", "a new entry has the Expense | Blocked dates switch", shown("#f-mode") && sw.map((b) => b.textContent.trim()).join("|") === "Expense|Blocked dates", sw.map((b) => b.textContent));
  t("S2", "Expense is on, and both are at least 44 pt tall", sw[0].getAttribute("aria-pressed") === "true" && sw[1].getAttribute("aria-pressed") === "false" && sw.every((b) => b.getBoundingClientRect().height >= 44), sw.map((b) => b.getBoundingClientRect().height));
  t("S3", "it sits under the title, above the amount", $("#f-mode").getBoundingClientRect().top >= $("#sh-title").getBoundingClientRect().bottom && $("#f-mode").getBoundingClientRect().bottom <= $("#f-amt").getBoundingClientRect().top, [$("#f-mode").getBoundingClientRect().top, $("#f-amt").getBoundingClientRect().top]);

  // ---- 2. the category row
  const row = $("#f-cats"), tops = [...new Set(seg().map((c) => Math.round(c.getBoundingClientRect().top)))];
  t("C1", "the four categories, in Settings order, Blocked not among them", seg().map((c) => c.textContent.trim()).join("|") === "F&B|Supermarket|Gathering|Others", seg().map((c) => c.textContent));
  t("C2", `${W}px: one row, never sideways`, tops.length === 1 && row.scrollWidth <= row.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth, [tops, row.scrollWidth, row.clientWidth]);
  t("C3", "segments are at least 44 pt tall and carry no colour marks", seg().every((c) => c.getBoundingClientRect().height >= 44) && !$("#f-cats .mk"), seg().map((c) => c.getBoundingClientRect().height));
  t("C4", "text stays at least 13 pt (13 only when the row needs it)", seg().every((c) => parseFloat(getComputedStyle(c).fontSize) >= 13) && (row.classList.contains("tight") ? getComputedStyle(seg()[0]).fontSize === "13px" : true), [getComputedStyle(seg()[0]).fontSize, row.className]);
  t("C5", "the segments are joined (one track, no gaps between bubbles)", parseFloat(getComputedStyle(row).columnGap || "0") <= 2 && getComputedStyle(row).flexWrap === "nowrap");

  // ---- 3. switching: Blocked dates is its own form; Expense comes back to the category picked before
  $('[data-f-cat="grocery"]').click(); await wait(150);
  $(".blkmode").click(); await wait(200);
  t("B1", "Blocked dates: the Category line goes, the blocked-dates form shows", !shown("#f-catwrap") && shown("#f-blk") && $(".blkmode").getAttribute("aria-pressed") === "true", [shown("#f-catwrap"), shown("#f-blk")]);
  t("B2", "the switch stays, so the way back is in the same place", shown("#f-mode"));
  $('#f-mode [aria-pressed="false"]').click(); await wait(200);
  t("B3", "Expense goes back to Supermarket, as picked before", shown("#f-catwrap") && $('[data-f-cat="grocery"]').getAttribute("aria-pressed") === "true" && !shown("#f-blk"), $$('#f-cats [aria-pressed="true"]').map((b) => b.textContent));
  // a blocked-dates amount still saves, onto the range's total
  $(".blkmode").click(); await wait(200); $('[data-f-brange="2026-12-03"]').click(); await wait(150); setVal("#f-amt", "30"); $("#sheet").requestSubmit(); await wait(500);
  const tr = F.docs["months/2026-12"].entries.filter((e) => e.c === "travel");
  t("B4", "saving in Blocked dates adds to the trip's Travel total", !$("#sheet") && tr.length === 1 && tr[0].a === 150, tr.map((e) => e.a));

  // ---- 4. where the switch doesn't belong
  const row1 = $(".entry[data-edit]"); row1.click(); await wait(400);
  t("E1", "editing an expense: no switch, the category row as usual", !shown("#f-mode") && shown("#f-catwrap") && seg().length >= 4, [shown("#f-mode"), seg().length]);
  await close();
  await settings((d) => { d.categories = d.categories.map((c) => (c.kind === "blocked" ? { ...c, archived: true } : c)); });
  $("#fab").click(); await wait(400);
  t("E2", "no blocked-dates categories: no switch", !shown("#f-mode") && shown("#f-catwrap"));
  await close();
  await settings((d) => { d.categories = d.categories.map(({ archived, ...c }) => c); });

  // ---- 5. many categories: still never sideways (two rows only as a last resort)
  await settings((d) => { d.categories.push({ id: "pets", name: "Pet supplies", color: "c1" }, { id: "home", name: "Household", color: "c2" }, { id: "gifts", name: "Gifts and cards", color: "c3" }); });
  $("#fab").click(); await wait(400);
  t("M1", "seven categories: every one shows, nothing scrolls sideways, still 44 pt", seg().length === 7 && $("#f-cats").scrollWidth <= $("#f-cats").clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth && seg().every((c) => c.getBoundingClientRect().height >= 44), [seg().length, $("#f-cats").scrollWidth, $("#f-cats").clientWidth]);
  await close();
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
