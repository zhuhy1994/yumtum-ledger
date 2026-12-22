// v7.5 integration tests: migrated names, remarks, edit flows, search, suggestions, display spellings.
// Run in .audit/index-db.html (fake db with made-up data). Evaluate in the page.
(async () => {
  const F = window.__fake, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // v9: closing a sheet with something entered asks first, and the sheet slides away (~220ms)
  const closeSheetT = async () => { const x = document.querySelector('[data-act="close"]'); if (x) x.click(); await new Promise((r) => setTimeout(r, 40)); const d = document.querySelector('.confirm [data-c="1"]'); if (d) d.click(); await new Promise((r) => setTimeout(r, 280)); };
  // v8 saves are queued, then written (lease → read → write): wait until nothing is queued or in flight
  const pendingNow = () => { try { const o = JSON.parse(localStorage.getItem("yumtum-pending-v8") || "{}"); return Object.keys(o).length; } catch (e) { return 0; } };
  const idle = async () => { await wait(5); for (let i = 0; i < 300 && (pendingNow() || Object.values(F.inflight).some((n) => n > 0)); i++) await wait(10); await wait(30); };
  const R = []; const t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const all = () => Object.values(F.docs).filter((d) => d.entries).flatMap((d) => d.entries);
  const byId = (id) => all().find((x) => x.id === id);
  const setVal = (sel, v) => { const el = $(sel); el.focus(); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const save = async () => { $("#sheet").requestSubmit(); await idle(); await wait(30); };
  const close = async () => { if ($("#sheet")) { await closeSheetT(); } };
  // search opens on the month on screen (v9); these checks search the whole log, so widen to "Any month"
  const openSearch = async (q) => { if (!$(".searchpanel")) { $("#searchbtn").click(); await wait(60); const b = $('[data-act="spanel"][data-v="when"]'); b.click(); await wait(30); const a = $('[data-sm=""]'); if (a && a.getAttribute("aria-pressed") !== "true") { a.click(); await wait(30); } const b2 = $('[data-act="spanel"][data-v="when"]'); if (b2.getAttribute("aria-expanded") === "true") { b2.click(); await wait(30); } } setVal("#sq", q); await wait(140); };
  const closeSearch = async () => { if ($(".searchpanel")) { $('[data-act="sclose"]').click(); await wait(40); } };
  const resRows = () => $$("#sres .entry.res").map((b) => ({ id: b.dataset.edit, text: b.querySelector(".n").textContent.replace(/\s+/g, " ").trim() }));
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const curYm = () => { const [m, y] = $("#mlabel").textContent.trim().split(/\s+/); return `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, "0")}`; };
  const goMonth = async (ymX) => { for (let i = 0; i < 12 && curYm() !== ymX; i++) { (curYm() > ymX ? $("#prev") : $("#next")).click(); await wait(25); } };
  const C = window.LedgerCore, T = C.normTypes(F.docs["config/settings"].fnbTypes);
  await wait(300);
  await closeSearch(); await close();
  $('[data-tab="log"]').click(); await wait(20); const allc = $('[data-cat="all"]'); if (allc) allc.click(); await wait(20);

  /* ---- E1 migrated data: every F&B name comes from its fields; the Log and the edit field agree ---- */
  const fnb = all().filter((e) => e.c === "fnb" && e.t);
  t("E1a", "every F&B name is derived from type + name + style", fnb.every((e) => C.entryName(e.t, e.pl, e.sub, T) === e.n), fnb.filter((e) => C.entryName(e.t, e.pl, e.sub, T) !== e.n).map((e) => e.n).slice(0, 5));
  const pick = (pred) => all().find(pred);
  const checks = [
    ["Sorbet cup", (e) => e.pl === "Sorbet cup", "Sorbet cup", ""],
    ["Custard tarts [Oven Lane]", (e) => e.pl === "Custard tarts" && e.rm === "Oven Lane", "Custard tarts", "Oven Lane"],
    ["Breakfast (MOA Burger) [After gym]", (e) => e.pl === "MOA Burger" && e.rm === "After gym", "MOA Burger", "After gym"],
    ["Bun (Oct)", (e) => e.pl === "Bun" && e.d === "2026-10-15", "Bun", ""],
    ["Dinner [5 pax]", (e) => !e.pl && e.rm === "5 pax", "", "5 pax"],
    ["Bun Parade (was Bunparade)", (e) => e.pl === "Bun Parade" && e.d === "2026-06-09", "Bun Parade", ""],
  ];
  for (const [label, pred, field, rm] of checks) {
    const e = pick(pred);
    if (!e) { t("E1b", `${label}: entry exists`, false, "missing"); continue; }
    await goMonth(e.d.slice(0, 7));
    const row = $(`.entry[data-edit="${e.id}"]`);
    const shown = row ? row.querySelector(".n").childNodes[0].textContent : null;
    row.click(); await wait(50);
    t("E1b", `${label}: Log shows “${shown}”, edit field “${$("#f-venue").value}”, remarks “${$("#f-rm").value}”`,
      shown === C.entryName(e.t, field, e.sub, T) && $("#f-venue").value === field && $("#f-rm").value === rm, { shown, field: $("#f-venue").value, rm: $("#f-rm").value });
    await close();
  }
  // old spellings and notes are gone from the names
  const names = all().flatMap((e) => [e.n, e.pl || ""]);
  t("E1c", "no old spellings or notes left in names", !names.some((n) => /Bunparade|Ovenlane|Shelin|banan |Diner|\(Mc\)|\(\d pax|Pasir Ris|Wing Spot|\botea\b|hootea|lola lola/.test(n)), names.filter((n) => /Bunparade|Ovenlane|Shelin|banan |Diner|\(Mc\)|\(\d pax|Pasir Ris|Wing Spot|\botea\b|hootea|lola lola/.test(n)));

  /* ---- E2 remarks: saved, shown as [italic], searchable, never in Summary ---- */
  await goMonth(new Date().toISOString().slice(0, 7));
  $("#fab").click(); await wait(50);
  const rowOrder = [...$("#sheet").children].map((x) => x.id || x.querySelector("input")?.id || "");
  t("E2a", "Remarks sits below the date", rowOrder.indexOf("f-row") >= 0 && rowOrder.findIndex((x) => x === "f-rm") > rowOrder.indexOf("f-row"), rowOrder);
  t("E2b", "Remarks says what it's for before typing", /not counted in totals/.test($("#f-rm").placeholder), $("#f-rm").placeholder);
  $('[data-f-type="dinner"]').click(); await wait(10);
  t("E2c", "meal hint, word for word", $("#f-fnb").textContent.includes("What or where did you eat? Enter for “Non-everyday” meals, or leave blank for “Everyday” meals"), $("#f-fnb .lbl:nth-of-type(1)")?.textContent);
  setVal("#f-amt", "41.2"); setVal("#f-venue", "Test Zi Char House"); setVal("#f-rm", "Punggol hawker, 4 pax, delivery, after the film"); await save();
  const r1 = all().filter((e) => e.pl === "Test Zi Char House").pop();
  t("E2d", "remark stored as rm, name from fields", r1 && r1.rm === "Punggol hawker, 4 pax, delivery, after the film" && r1.n === "Dinner (Test Zi Char House)", r1);
  const rmEl = $(`.entry[data-edit="${r1.id}"] .rm`);
  t("E2e", "Log shows the remark in [ ] and italic", rmEl && rmEl.textContent === "[Punggol hawker, 4 pax, delivery, after the film]" && getComputedStyle(rmEl).fontStyle === "italic", rmEl && rmEl.outerHTML);
  await openSearch("delivery");
  t("E2f", "search finds entries by remark", resRows().some((r) => r.id === r1.id), resRows().slice(0, 3));
  await closeSearch();
  $('[data-tab="summary"]').click(); await wait(80);
  t("E2g", "Summary never shows remark text", !document.querySelector("#main").textContent.includes("after the film"));
  $('[data-tab="log"]').click(); await wait(30);

  /* ---- E3 edit bugs from v7.5 ---- */
  // Snow Bean: changing the type keeps the name, and the entry stays findable
  const cn = all().find((e) => e.pl === "Snow Bean");
  await openSearch("snow bean");
  $(`#sres .entry[data-edit="${cn.id}"]`).click(); await wait(50);
  $('[data-f-type="bites"]').click(); await wait(10); $('[data-f-type="drinks"]').click(); await wait(10); $('[data-f-type="dessert"], [data-f-type="desserts"]').click(); await wait(10);
  t("E3a", "type changes keep the name", $("#f-venue").value === "Snow Bean", $("#f-venue").value);
  $('[data-f-type="drinks"]').click(); await wait(10); $('[data-f-sub="tea"]').click(); await save();
  t("E3b", "after saving, still named and still in the results", byId(cn.id).pl === "Snow Bean" && resRows().some((r) => r.id === cn.id), [byId(cn.id), resRows()]);
  // an entry edited from the results stays in its place, marked, even when it stops matching
  await openSearch("moa burger");
  const before = resRows(); const target = before[2];
  $(`#sres .entry[data-edit="${target.id}"]`).click(); await wait(50);
  $('[data-f-type="lunch"]').click(); await wait(10); await save();
  let after = resRows();
  t("E3c", "edited result keeps its place, marked Edited", after[2] && after[2].id === target.id && /Edited/.test(after[2].text), [target, after.slice(0, 4)]);
  $(`#sres .entry[data-edit="${target.id}"]`).click(); await wait(50);
  setVal("#f-venue", "MOA (Aftergym)"); await wait(10); await save();
  $(`#sres .entry[data-edit="${target.id}"]`).click(); await wait(50);
  setVal("#f-venue", "Burger place"); await wait(10); await save();
  after = resRows();
  t("E3d", "an edit that stops matching stays put: “Edited · no longer matches”", after[2] && after[2].id === target.id && /no longer matches/.test(after[2].text), after.slice(0, 4));
  setVal("#sq", "kaya"); await wait(140);
  t("E3e", "changing the words releases it", !resRows().some((r) => r.id === target.id));
  await closeSearch();

  /* ---- E4 suggestions: only names that start with what's typed, at most five; chips light up ---- */
  $("#fab").click(); await wait(50); $('[data-f-type="bakery"]').click(); await wait(10);
  setVal("#f-venue", "a"); await wait(20);
  const sA = $$("#f-suggest .sugg button").map((b) => b.dataset.fPick);
  t("E4a", "typing “a” offers no names that only contain an a (Bun Parade, Oven Lane, Bako)", sA.every((v) => v.toLowerCase().startsWith("a")), sA);
  setVal("#f-venue", "B"); await wait(20);
  const sB = $$("#f-suggest .sugg button").map((b) => b.dataset.fPick);
  t("E4b", "typing “B” offers only B… names, most used first, five at most", sB.length > 0 && sB.length <= 5 && sB.every((v) => /^b/i.test(v)) && sB[0] === "Bun Parade", sB);
  t("E4c", "no native datalist left", !$("datalist") && !$("#f-venue").hasAttribute("list"));
  $("#f-suggest .sugg button").click(); await wait(40);
  t("E4d", "tapping a suggestion fills the name, closes the list, lights its chip", $("#f-venue").value === "Bun Parade" && !$("#f-suggest .sugg") && $('[data-f-venue="Bun Parade"]').getAttribute("aria-pressed") === "true", [$("#f-venue").value, $('[data-f-venue="Bun Parade"]')?.getAttribute("aria-pressed")]);
  setVal("#f-venue", "Bun Parad"); await wait(10);
  t("E4e", "a partly typed name doesn't light the chip", $('[data-f-venue="Bun Parade"]').getAttribute("aria-pressed") === "false");
  setVal("#f-venue", "bun parade"); await wait(10);
  t("E4f", "typing a chip's name lights it (any case)", $('[data-f-venue="Bun Parade"]').getAttribute("aria-pressed") === "true");
  setVal("#f-venue", "Bun"); await wait(10);
  const sBr = $$("#f-suggest .sugg button").map((b) => b.dataset.fPick);
  t("E4g", "an exact name isn't offered again; longer ones are", !sBr.includes("Bun") && sBr.includes("Bun Parade"), sBr);
  $("#f-amt").focus(); if (!document.hasFocus()) $("#f-venue").dispatchEvent(new FocusEvent("focusout", { bubbles: true })); await wait(400);
  t("E4h", "leaving the field closes the list", !$("#f-suggest .sugg"));
  await close();

  /* ---- E5 display spelling and type words ---- */
  $("#fab").click(); await wait(50); $('[data-f-type="lunch"]').click(); await wait(10);
  setVal("#f-amt", "6.8"); setVal("#f-venue", "Kayaden"); await save();
  const yk = all().filter((e) => e.pl === "Kayaden").pop();
  const ykRow = $(`.entry[data-edit="${yk.id}"] .n`);
  t("E5a", "a slip of a name logged across months shows its usual spelling (Kayaden → Lunch (Kaya Den))", ykRow && ykRow.textContent.startsWith("Lunch (Kaya Den)"), ykRow && ykRow.textContent);
  $(`.entry[data-edit="${yk.id}"]`).click(); await wait(50);
  // v8 ("offer, don't change"): the field shows what was typed, and a chip offers the usual spelling
  t("E5b", "the edit field shows what was stored (Kayaden) and offers “Use Kaya Den”", $("#f-venue").value === "Kayaden" && /Use\s*Kaya Den/.test($("#f-suggest").textContent), [$("#f-venue").value, $("#f-suggest").textContent]);
  await close();
  $("#fab").click(); await wait(50); $('[data-f-type="bites"]').click(); await wait(10);
  setVal("#f-amt", "4"); setVal("#f-venue", "Pancakes"); await save();
  const wf = all().find((e) => e.pl === "Pancakes" && e.a === 4);
  t("E5c", "plurals stay as typed (Pancakes)", $(`.entry[data-edit="${wf.id}"] .n`).textContent.startsWith("Pancakes"));
  $("#fab").click(); await wait(50); $('[data-f-type="dinner"]').click(); await wait(10);
  setVal("#f-amt", "12"); setVal("#f-venue", "Diner"); setVal("#f-rm", "Pasir Ris"); await save();
  const dn = all().filter((e) => e.rm === "Pasir Ris" && e.a === 12).pop();
  t("E5d", "a type word as the name is the type: “Diner” saves as Dinner, “Everyday”", dn && !dn.pl && dn.n === "Dinner" && C.groupKey(dn, T) === "f:everyday", dn);

  /* ---- E6 searches ---- */
  const q = async (s) => { await openSearch(s); return resRows(); };
  let r = await q("zxqv");
  t("E6a", "nonsense finds nothing, with a clear message", r.length === 0 && /Nothing matches “zxqv”/.test($("#sres").textContent));
  r = await q("Lantren Cofee");
  t("E6b", "two slips in a real name still find it (Lantern Coffee)", r.length > 0 && r.every((x) => /Lantern Coffee/.test(x.text)), r.slice(0, 3));
  for (const [bad, good] of [["Bunparade", "Bun Parade"], ["Shelin", "Shemlin"], ["Ovenlane", "Oven Lane"], ["banan", "Banana"], ["Dang Wok Farm", "Dan Wok Farm"]]) {
    r = await q(bad);
    t("E6c", `old spelling “${bad}” finds ${good}, and no result shows the old spelling`, r.length > 0 && r.some((x) => x.text.includes(good)) && !r.some((x) => new RegExp(`\\b${bad}\\b`).test(x.text)), r.slice(0, 3));
  }
  r = await q("Diner");
  t("E6d", "no result reads “Diner” any more", !r.some((x) => /\bDiner\b/.test(x.text)), r.filter((x) => /\bDiner\b/.test(x.text)).slice(0, 2));
  r = await q("MOA (Aft");
  t("E6e", "“MOA (Aft” finds the After gym breakfast through its remark", r.some((x) => /After gym/.test(x.text)), r.slice(0, 3));
  r = await q("xyzburgerz");
  t("E6f", "a long wrong word nowhere near a name finds nothing", r.length === 0, r.slice(0, 3));
  r = await q("5 pax");
  t("E6g", "remarks are searchable (5 pax)", r.length >= 2 && r.every((x) => /5 pax/.test(x.text)), r.slice(0, 4));
  await closeSearch();

  /* ---- E7 Repeat visits counts items by name, not by remark ---- */
  $('[data-tab="summary"]').click(); await wait(80);
  const rep = $("#repcard"); const repTxt = rep ? rep.textContent : "";
  t("E7", "Repeat visits lists items (Pancake) and no remark text", /Pancake/.test(repTxt) && !/Pasir Ris|5 pax|After gym/.test(repTxt), repTxt.slice(0, 200));
  $('[data-tab="log"]').click(); await wait(30);
  const txt = document.body.innerText;
  t("E8", "no NaN or undefined rendered", !/NaN|undefined/.test(txt));
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
