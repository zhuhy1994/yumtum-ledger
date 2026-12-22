// v8 integration tests, part 2: dates, budgets, names, older pages, analysis windows (docs/archive/v8.md).
// Run in .audit/index-db.html on a fresh load. Evaluate in the page.
(async () => {
  const F = window.__fake, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // v9: closing a sheet with something entered asks first, and the sheet slides away (~220ms)
  const closeSheetT = async () => { const x = document.querySelector('[data-act="close"]'); if (x) x.click(); await new Promise((r) => setTimeout(r, 40)); const d = document.querySelector('.confirm [data-c="1"]'); if (d) d.click(); await new Promise((r) => setTimeout(r, 280)); };
  const pendingNow = () => { try { return Object.keys(JSON.parse(localStorage.getItem("yumtum-pending-v8") || "{}")).length; } catch (e) { return 0; } };
  const idle = async (max = 400) => { await wait(5); for (let i = 0; i < max && (pendingNow() || Object.values(F.inflight).some((n) => n > 0)); i++) await wait(10); await wait(40); };
  const R = []; const t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const now = new Date(), ym = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  const doc = (y) => F.docs["months/" + y] || { entries: [] };
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const goNow = async () => { const want = MONTHS[+ym.slice(5) - 1] + " " + ym.slice(0, 4); for (let i = 0; i < 500 && $("#mlabel").textContent !== want; i++) { const label = $("#mlabel").textContent, [m, y] = label.split(" "); (+y * 12 + MONTHS.indexOf(m) > +ym.slice(0, 4) * 12 + +ym.slice(5) - 1 ? $("#prev") : $("#next")).click(); await wait(5); } };
  await wait(300); $('[data-tab="log"]').click(); await wait(30);

  // T1 a mistyped far-future year asks first; budgets never freeze up to it (v7.5 H2: 436 budget keys)
  $("#fab").click(); await wait(40); $('[data-f-type="lunch"]').click(); setVal("#f-amt", "8.8"); setVal("#f-date", "2062-10-16");
  $("#sheet").requestSubmit(); await wait(60);
  t("T1a", "adding: a date outside the month on screen is refused (v9), with the reason", !!$("#sheet") && /Pick a day in/.test(($(".toast") || {}).textContent || "") && !F.docs["months/2062-10"], ($(".toast") || {}).textContent);
  $("#sheet").requestSubmit(); await idle();
  t("T1b", "…on a second tap too: it never reaches the data", !F.docs["months/2062-10"] && $("#f-date").max <= new Date().toISOString().slice(0, 10).replace(/\d{2}$/, "31"), $("#f-date").max);
  await closeSheetT();
  const keysBefore = Object.keys((F.docs["config/settings"] || {}).budgets || {}).length;
  $('[data-tab="summary"]').click(); await wait(60); const bt = $('[data-act="sumtab"][data-v="budget"]'); if (bt) { bt.click(); await wait(60); }
  const inp = $("#budget-amt"); if (inp) { setVal("#budget-amt", "1600"); await wait(700); await idle(); }
  const keysAfter = Object.keys((F.docs["config/settings"] || {}).budgets || {}).length;
  t("T1c", "a budget edit freezes months only up to this one", !inp || keysAfter - keysBefore <= 12, `${keysBefore} -> ${keysAfter}`);
  $('[data-tab="log"]').click(); await wait(30); await goNow();

  // T2 an old entry with no type keeps its text when edited (v7.5 H1: name erased)
  const untyped = { id: "untyped1", d: ym + "-03", n: "Kopitiam chicken rice with Mum", a: 6.5, c: "fnb", w: "both", vt: null };
  const cur = JSON.parse(JSON.stringify(doc(ym))); cur.entries.push(untyped); F.push("months/" + ym, cur); await wait(120);
  $(`.entry[data-edit="untyped1"]`).click(); await wait(60);
  t("T2a", "the Name field opens with its text", ($("#f-venue") || {}).value === "Kopitiam chicken rice with Mum" || ($("#f-name") || {}).value === "Kopitiam chicken rice with Mum", [($("#f-venue") || {}).value, ($("#f-name") || {}).value]);
  $('[data-f-type="lunch"]').click(); await wait(10); setVal("#f-amt", "7"); $("#sheet").requestSubmit(); await idle();
  const ed = doc(ym).entries.find((e) => e.id === "untyped1");
  t("T2b", "after picking a type and saving, the text is kept", ed && ed.pl === "Kopitiam chicken rice with Mum" && ed.t === "lunch", ed);

  // T3 typing a different place exactly gets no "Use …" chip (v7.5: "Sushi Nai" offered Sushi Nei)
  const c3 = JSON.parse(JSON.stringify(doc(ym)));
  ["01", "02", "04"].forEach((d, i) => c3.entries.push({ id: "tei" + i, d: ym + "-" + d, n: "Dinner (Sushi Nei)", a: 30, c: "fnb", w: "both", vt: null, t: "dinner", pl: "Sushi Nei" }));
  c3.entries.push({ id: "tai0", d: ym + "-05", n: "Dinner (Sushi Nai)", a: 25, c: "fnb", w: "both", vt: null, t: "dinner", pl: "Sushi Nai" });
  F.push("months/" + ym, c3); await wait(120);
  $("#fab").click(); await wait(40); $('[data-f-type="dinner"]').click(); $("#f-venue").focus(); setVal("#f-venue", "Sushi Nai"); await wait(30);
  t("T3a", "no chip for a different place typed exactly", !/Sushi Nei/.test($("#f-suggest").textContent), $("#f-suggest").textContent);
  t("T3b", "the Log shows Sushi Nai as typed", $$(".entry").some((b) => /Sushi Nai/.test(b.textContent)));
  await closeSheetT();

  // T4 an older page writes the old shape (no o/u, schema 45): this page reads it fine and its next save keeps everything
  const old = JSON.parse(JSON.stringify(doc(ym))); old.schema = 45; delete old.deleted; old.entries = old.entries.map(({ o, u, by, ...e }) => e);
  old.entries.push({ id: "oldtab1", d: ym + "-06", n: "Lunch", a: 5.55, c: "fnb", w: "alex", vt: null, t: "lunch" });
  F.push("months/" + ym, old); await wait(150);
  t("T4a", "the older page's entry shows here", $$(".entry").some((b) => b.dataset.edit === "oldtab1"));
  const n4 = doc(ym).entries.length;
  $("#fab").click(); await wait(40); $('[data-f-type="lunch"]').click(); setVal("#f-amt", "4.04"); $("#sheet").requestSubmit(); await idle();
  t("T4b", "this page's next save keeps every entry, adds its own and upgrades the document", doc(ym).entries.length === n4 + 1 && doc(ym).schema === 46 && doc(ym).entries.some((e) => e.id === "oldtab1"));

  // T5 Summary: "Month by month" ends at the month on screen (v7.5: always the latest six)
  $('[data-tab="summary"]').click(); await wait(60); const ft = $('[data-act="sumtab"][data-v="food"]'); if (ft) { ft.click(); await wait(60); }
  const stackLabels = () => $$(".stack .col").map((c) => c.textContent.replace(/[^A-Za-z]/g, "").slice(0, 3)).join(",");
  const latest = stackLabels();
  const back = $('.mstep [data-v="-1"]'); if (back) { back.click(); await wait(80); back.click && $('.mstep [data-v="-1"]').click(); await wait(80); }
  const earlier = stackLabels();
  t("T5", "stepping back two months moves the stacked chart's window too", !latest || latest !== earlier, [latest, earlier]);

  // T6 renaming a type never puts the old name into Repeat visits (v7.5 C-M2)
  const st0 = JSON.parse(JSON.stringify(F.docs["config/settings"])), st = JSON.parse(JSON.stringify(st0));
  st.fnbTypes = st.fnbTypes || window.LedgerCore.DEFAULT_TYPES.map((x) => ({ ...x }));
  const bites = st.fnbTypes.find((x) => x.id === "bites"); const oldName = bites.name; bites.name = "Snacks";
  F.push("config/settings", st); await wait(150);
  const rep = ($("#repcard") || {}).textContent || "";
  t("T6", "Repeat visits never lists a type's old name as an item", !new RegExp(`\\b${oldName}\\b\\s*\\d`).test(rep), rep.slice(0, 160));
  F.push("config/settings", st0); await wait(80);
  $('[data-tab="log"]').click(); await wait(30);
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
