// V13.5 (written before the code): every active category is a bubble in Add/Edit (Other too), the category row never
// drops its shape marks to fit, vouchers say what was logged, a week with a gap reads as one range, chip rows squeeze
// a few points before wrapping (system-wide), and editing a blocked total can't move it into another range.
// Fixture: made-up data as of 12 Nov (fake db), opened on 28 Nov.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake;
  const pendingNow = () => { try { return Object.keys(JSON.parse(localStorage.getItem("yumtum-pending-v8") || "{}")).length; } catch (e) { return 0; } };
  const settle = async () => { await wait(150); for (let i = 0; i < 300 && pendingNow(); i++) await wait(10); await wait(80); };
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const MN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], idx = (l) => { const [m, y] = l.split(" "); return +y * 12 + MN.indexOf(m); };
  const go = async (label) => { $('[data-tab="log"]').click(); await wait(200); for (let i = 0; i < 12 && $("#mlabel").textContent !== label; i++) { $(idx(label) < idx($("#mlabel").textContent) ? "#prev" : "#next").click(); await wait(150); } { const wm = $('[data-week=""]'); if (wm) { wm.click(); await wait(150); } } };
  const close = async () => { const x = $('[data-act="close"]'); if (x) x.click(); await wait(80); const d = $('.confirm [data-c="1"]'); if (d) d.click(); await wait(350); };
  const settings = () => JSON.parse(JSON.stringify(F.docs["config/settings"]));
  await wait(1200);

  // ---- 1. Other is a bubble in Add/Edit; an archived category isn't; the row keeps every shape mark and never scrolls
  await go("November 2026"); $("#fab").click(); await wait(400);
  const cats = () => $$("#f-cats .chip").map((c) => c.dataset.fCat);
  t("A1", "Add shows every active category, Other included; Blocked dates is the switch above, not in the row (V13.7)", JSON.stringify(cats()) === JSON.stringify(["fnb", "grocery", "social", "other"]) && !!$('#f-mode [data-f-cat="@blocked"]'), cats());
  const row = $("#f-cats"), marks = $$("#f-cats .chip .mk");
  t("A2", "the row never scrolls sideways", row.scrollWidth <= row.clientWidth + 1, [row.scrollWidth, row.clientWidth]);
  t("A3", "the segments carry no colour marks (V13.7), and are at least 44 pt tall", marks.length === 0 && $$("#f-cats .chip").every((c) => c.getBoundingClientRect().height >= 44), marks.length);
  t("A4", "text stays at least 13 px", $$("#f-cats .chip").every((c) => parseFloat(getComputedStyle(c).fontSize) >= 13), $$("#f-cats .chip").map((c) => getComputedStyle(c).fontSize));
  const tops = [...new Set($$("#f-cats .chip").map((c) => Math.round(c.getBoundingClientRect().top)))];
  t("A5", "one line", tops.length === 1, [tops, innerWidth]);
  { const oc = $('[data-f-cat="other"]'); if (oc) oc.click(); } await wait(150); setVal("#f-amt", "9.10"); { const n = $("#f-name"); if (n && !n.closest("[hidden]")) setVal("#f-name", "Phone case"); }
  $("#sheet").requestSubmit(); await settle();
  t("A6", "saving with Other files it under Other", (F.docs["months/2026-11"].entries || []).some((e) => e.c === "other" && e.a === 9.1));
  { const s = settings(); s.categories = s.categories.map((c) => (c.id === "other" ? { ...c, archived: true } : c)); F.push("config/settings", s); await wait(400); }
  $("#fab").click(); await wait(400);
  t("A7", "a category removed in Settings is no bubble", !cats().includes("other"), cats());
  await close();
  { const s = settings(); s.categories = s.categories.map((c) => { const { archived, ...r } = c; return r; }); F.push("config/settings", s); await wait(300); }

  // ---- 2. vouchers: "X logged · Y left"; used up: "X logged · used up (Total Z logged)"; no "left at"
  { const s = settings(); s.vouchers = [...s.vouchers, { id: "vtestnov", name: "TestV", total: 300, created: "2026-11-01" }, { id: "vtestoct", name: "OldV", total: 50, created: "2026-10-01" }]; F.push("config/settings", s);
    const nov = JSON.parse(JSON.stringify(F.docs["months/2026-11"])), oct = JSON.parse(JSON.stringify(F.docs["months/2026-10"]));
    nov.entries.push({ id: "vt1", c: "fnb", t: "lunch", a: 20, d: "2026-11-05", w: "both", vt: "vtestnov", n: "Lunch", o: 50 }, { id: "vt2", c: "fnb", t: "lunch", a: 25.5, d: "2026-11-10", w: "both", vt: "vtestnov", n: "Lunch", o: 50 });
    oct.entries.push({ id: "vt3", c: "fnb", t: "dinner", a: 30, d: "2026-10-09", w: "both", vt: "vtestoct", n: "Dinner", o: 50 });
    F.push("months/2026-11", nov); F.push("months/2026-10", oct); await wait(500); }
  const vline = (name) => { const ns = $$("#budget .vgrid .vn"), i = ns.findIndex((x) => x.textContent === name); return i < 0 ? null : ns[i].nextElementSibling.textContent.replace(/\s+/g, " ").trim(); };
  await go("October 2026");
  t("V1", "October: OldV says what was logged and what's left", vline("OldV") === "$30.00 logged · $20.00 left", vline("OldV"));
  t("V2", "no “left at” date anywhere", !/left at/.test(($("#budget") || {}).textContent || ""), ($("#budget") || {}).textContent);
  await go("November 2026");
  t("V3", "November: TestV $45.50 logged · $254.50 left", vline("TestV") === "$45.50 logged · $254.50 left", vline("TestV"));
  t("V4", "November: OldV, nothing logged this month, still shows its balance", vline("OldV") === "$0.00 logged · $20.00 left", vline("OldV"));
  { const s = settings(); s.vouchers = s.vouchers.map((v) => (v.id === "vtestnov" ? { ...v, spent: [{ a: 254.5, d: "2026-11-20" }] } : v.id === "vtestoct" ? { ...v, spent: [{ a: 20, d: "2026-11-15" }] } : v)); F.push("config/settings", s); await wait(500); }
  t("V5", "flipped to used up in Settings: logged this month first, then used up with the total", vline("TestV") === "$45.50 logged · used up (Total $45.50 logged)", vline("TestV"));
  t("V6", "used up with nothing logged this month: only used up with the total", vline("OldV") === "used up (Total $30.00 logged)", vline("OldV"));
  { const s = settings(); s.vouchers = s.vouchers.filter((v) => !/^vtest/.test(v.id)); F.push("config/settings", s); await wait(200); }

  // ---- 3. a week with a day taken out reads as one range, the month once
  { const wk = JSON.parse(JSON.stringify(F.docs["config/weeks"])), w = wk.list.find((x) => x.name === "November Week 1");
    const days = w.days.slice(), gone = days[3]; w.days = days.filter((d) => d !== gone); F.push("config/weeks", wk); await wait(500);
    await go("November 2026"); const b = $$("[data-week]").find((x) => /Week 1/.test(x.textContent)); if (b) { b.click(); await wait(300); }
    const line = (($("#weekinfo .wi-top span") || {}).textContent || "").replace(/\s+/g, " ");
    t("W1", "Week 1 without one day: one range, month once, the gap in brackets", /^\w{3} \d{1,2} – \w{3} \d{1,2} \w{3} \(\d{1,2} (not in this week|blocked)\) · \d days$/.test(line) && line.includes(`(${+gone.slice(8)} `), [line, gone]); }

  // ---- 4. chip rows squeeze a few points before wrapping, everywhere (packChips)
  { const box = document.createElement("div"); box.className = "chips"; box.dataset.pack = ""; box.style.cssText = "width:370px;position:absolute;left:0;top:0;z-index:999"; // (laid out in the page, as packChips needs)
    const mk = (txt) => `<button type="button" class="chip"><span class="mk"></span>${txt}</button>`;
    const fill = (bites) => { box.innerHTML = [mk("“Everyday” meals <small>$612.48</small>"), mk("Desserts <small>$27.36</small>"), mk("“Non-everyday” meals <small>$648.23</small>"), mk("Specialty drinks <small>$71.94</small>"), mk("Bakery <small>$94.63</small>"), mk("Coffee <small>$57.38</small>"), mk("Other drinks <small>$24.85</small>"), mk(`Bites <small>${bites}</small>`)].join(""); };
    document.body.appendChild(box);
    const run = async () => { dispatchEvent(new Event("resize")); await wait(300); };
    const same = (a, b) => Math.round(a.getBoundingClientRect().top) === Math.round(b.getBoundingClientRect().top);
    const kid = (re) => [...box.children].find((c) => re.test(c.textContent));
    fill("$66.00"); await run();
    const ne = kid(/Non-everyday/), bi = kid(/Bites/), w0 = ne.getBoundingClientRect().width + bi.getBoundingClientRect().width + 8;
    t("P1", "“Non-everyday” $648.23 and Bites $66.00 share a line in 370 pt", same(ne, bi), [w0, ne.className, bi.className]);
    t("P2", "nothing in the box overflows it", [...box.children].every((c) => c.getBoundingClientRect().right <= box.getBoundingClientRect().right + 0.5));
    t("P3", "only the squeezed line is snug; other lines keep the usual padding", [...box.children].filter((c) => c.classList.contains("snug")).every((c) => same(c, ne)) && [...box.children].some((c) => !c.classList.contains("snug")), [...box.children].map((c) => c.className));
    fill("$6,666.66"); await run();
    t("P4", "a Bites far too long for that line still wraps (no overflow, no squeeze beyond a few points)", !same(kid(/Non-everyday/), kid(/Bites/)) && [...box.children].every((c) => c.getBoundingClientRect().right <= box.getBoundingClientRect().right + 0.5));
    box.remove(); }

  // ---- 5. editing a blocked total: only its own dates and category; the total can't move into another one
  { await go("July 2026"); const sep0 = (F.docs["months/2026-09"].entries || []).filter((e) => e.c === "travel").reduce((a, e) => a + e.a, 0);
    const r = $('[data-editblk="travel|2026-07-18"]'); if (r) { r.click(); await wait(400); }
    const ranges = $$("#f-blk [data-f-brange]").map((b) => b.dataset.fBrange);
    t("E1", "editing July's total shows only July's dates (Sep can't be picked)", ranges.length <= 1 && !ranges.includes("2026-09-15") && /18–22 Jul/.test(($("#f-blk") || {}).textContent || ""), [ranges, ($("#f-blk") || {}).textContent]);
    const b2 = $('[data-f-brange="2026-09-15"]'); if (b2) { b2.click(); await wait(150); }
    $("#sheet").requestSubmit(); await settle();
    const sep1 = (F.docs["months/2026-09"].entries || []).filter((e) => e.c === "travel").reduce((a, e) => a + e.a, 0);
    t("E2", "saving the edit leaves September's total as it was", Math.abs(sep1 - sep0) < 0.005, [sep0, sep1]); }

  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
