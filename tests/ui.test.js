// Integration tests against the real page wired to the fake db (.audit/index-db.html). Evaluate in the page.
(async () => {
  const F = window.__fake, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // v9: closing a sheet with something entered asks first, and the sheet slides away (~220ms)
  const closeSheetT = async () => { const x = document.querySelector('[data-act="close"]'); if (x) x.click(); await new Promise((r) => setTimeout(r, 40)); const d = document.querySelector('.confirm [data-c="1"]'); if (d) d.click(); await new Promise((r) => setTimeout(r, 280)); };
  // v8 saves are queued, then written (lease → read → write): wait until nothing is queued or in flight
  const pendingNow = () => { try { const o = JSON.parse(localStorage.getItem("yumtum-pending-v8") || "{}"); return Object.keys(o).length; } catch (e) { return 0; } };
  const idle = async () => { await wait(5); for (let i = 0; i < 300 && (pendingNow() || Object.values(F.inflight).some((n) => n > 0)); i++) await wait(10); await wait(30); };
  const R = []; const t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (ok, ms = 1000) => { for (let i = 0; i < ms / 10 && !ok(); i++) await wait(10); }; // iOS WebKit paints and scrolls a frame or more later
  const toSetPage = async (page) => { $('[data-tab="settings"]').click(); await wait(60); const back = document.querySelector(".backlink"); if (back) { back.click(); await wait(40); } if (page) { const l = document.querySelector(`[data-setpage="${page}"]`); if (l) { l.click(); await wait(60); } } };
  const askEdit = async (sel, v, yes = true) => { const el = typeof sel === "string" ? document.querySelector(sel) : sel; el.focus(); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); await wait(60); const c = document.querySelector(`.confirm [data-c="${yes ? 1 : 0}"]`); if (c) c.click(); await wait(80); };
  const month = (ym) => F.docs["months/" + ym];
  // the entry changed most recently (v8 keeps months sorted by day, and stamps each change with u)
  const last = (ym) => month(ym).entries.slice().sort((a, b) => ((a.u || "") < (b.u || "") ? -1 : 1)).pop();
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const open = async () => { $("#fab").click(); await wait(40); };
  const save = async () => { $("#sheet").requestSubmit(); await idle(); };
  const ym = new Date().toISOString().slice(0, 7);
  const rowGroup = (id) => { const w = $(`.entry[data-edit="${id}"] .mkw`); return w ? { name: w.querySelector(".vh").textContent, shape: w.querySelector(".mk").dataset.shape, neutral: w.querySelector(".mk").classList.contains("mk-o") } : null; };
  const tapEl = (el, y) => { const r = el.getBoundingClientRect(); const o = { bubbles: true, isPrimary: true, pointerId: 1, pointerType: "touch", clientX: r.left + r.width / 2, clientY: y || r.top + r.height / 2 }; el.dispatchEvent(new PointerEvent("pointerdown", o)); el.dispatchEvent(new PointerEvent("pointerup", o)); el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: o.clientX, clientY: o.clientY })); };
  await wait(200);
  // isolation: start from a known view (prefs persist per origin between runs)
  if ($(".searchpanel")) { $('[data-act="sclose"]').click(); await wait(20); }
  $('[data-tab="log"]').click(); await wait(20); const all = $('[data-cat="all"]'); if (all) all.click(); await wait(20);
  const before = F.writes.length;

  // D1 new drink brand + picked style -> one write, v4.5 shape, schema marker, no retired keys
  await open(); $('[data-f-type="drinks"]').click(); await wait(10);
  setVal("#f-amt", "6.4"); setVal("#f-venue", "Test Tea House"); await wait(10);
  t("D1a", "style chips shown for drinks", $$("[data-f-sub]").length === 3);
  $('[data-f-sub="tea"]').click(); await wait(10); await save();
  let e = last(ym);
  t("D1b", "saved t/pl/sub", e.t === "drinks" && e.pl === "Test Tea House" && e.sub === "tea", JSON.stringify(e));
  t("D1c", "no tier / legacy v key", !("tier" in e) && !("v" in e), JSON.stringify(e));
  t("D1d", "write carries schema 46", F.writes.slice(before).every((w) => !w.path.startsWith("months/") || w.body.schema === 46), JSON.stringify(F.writes.slice(before).map((w) => [w.path, w.body.schema])));
  // (on a day no week covers yet, the sheet's default "Add <day> to <latest week>" also writes config/weeks, by design)
  t("D1e", "only this month was written (plus the week, and the day's first snapshot)", F.writes.slice(before).every((w) => w.path === "months/" + ym || w.path === "config/weeks" || w.path.startsWith("snap/") || w.path.startsWith("backup/")), JSON.stringify(F.writes.slice(before).map((w) => w.path)));
  t("D1f", "name is the brand", e.n === "Test Tea House", e.n);

  // D2 known brand chip brings its style (Flint Coffee -> coffee) without asking
  await open(); $('[data-f-type="drinks"]').click(); await wait(10);
  setVal("#f-amt", "3.6"); $('[data-f-venue="Flint Coffee"]').click(); await wait(10);
  t("D2a", "style auto-selected from history", $('[data-f-sub="coffee"]').getAttribute("aria-pressed") === "true");
  await save(); e = last(ym);
  t("D2b", "saved as coffee", e.sub === "coffee" && e.pl === "Flint Coffee", JSON.stringify(e));

  // D3 typing a known brand also brings its style; a new one keeps the chosen style
  await open(); $('[data-f-type="drinks"]').click(); await wait(10);
  setVal("#f-venue", "oathouse"); await wait(10);
  t("D3a", "typed known brand -> bubble tea", $('[data-f-sub="tea"]').getAttribute("aria-pressed") === "true");
  setVal("#f-amt", "8.9"); await save(); e = last(ym);
  // v8: saved as typed; the Log shows the usual spelling
  t("D3b", "saved as typed, shown in the usual spelling", e.pl === "oathouse" && e.sub === "tea" && /OatHouse/.test(($(`.entry[data-edit="${e.id}"]`) || {}).textContent || ""), JSON.stringify(e));

  // D4 meal with a typed place = Restaurants; no tickbox anywhere
  await open(); $('[data-f-type="dinner"]').click(); await wait(10);
  t("D4a", "no More-ex tickbox", !$("#f-tier"));
  setVal("#f-amt", "42"); setVal("#f-venue", "Test Bistro"); await save(); e = last(ym);
  t("D4b", "meal + place saved", e.t === "dinner" && e.pl === "Test Bistro" && e.n === "Dinner (Test Bistro)", JSON.stringify(e));
  const g4 = rowGroup(e.id);
  t("D4c", "row is a “Non-everyday” meal (meal shape, no colour in the Log)", g4 && /Non-everyday/.test(g4.name) && g4.shape === "meal" && g4.neutral, JSON.stringify(g4));

  // D5 meal without place = Everyday
  await open(); $('[data-f-type="lunch"]').click(); await wait(10); setVal("#f-amt", "9.5"); await save(); e = last(ym);
  t("D5", "plain meal", e.t === "lunch" && !e.pl && e.n === "Lunch", JSON.stringify(e));

  // D6 switching type keeps the name (v7.5: never wipe what was typed) and drops the drink style
  await open(); $('[data-f-type="drinks"]').click(); await wait(10);
  setVal("#f-venue", "MIO"); await wait(10); $('[data-f-type="bakery"]').click(); await wait(10);
  t("D6a", "drinks -> bakery keeps the name, drops the style", $("#f-venue").value === "MIO" && !$("[data-f-sub]"));
  $('[data-f-type="lunch"]').click(); setVal("#f-venue", "Curry Compass"); $('[data-f-type="dinner"]').click(); await wait(10);
  t("D6b", "lunch -> dinner keeps place", $("#f-venue").value === "Curry Compass");
  await closeSheetT();

  // D7 re-saving a migrated entry keeps its fields and remark; the name comes from the fields
  const old = Object.values(F.docs).filter((d) => d.entries).flatMap((d) => d.entries).find((x) => x.n === "Dinner" && x.rm === "5 pax");
  const oldYm = old.d.slice(0, 7);
  if (oldYm !== ym) { while ($("#mlabel").textContent.indexOf(new Date(oldYm + "-01").toLocaleString("en", { month: "long" })) < 0) { $("#prev").click(); await wait(20); } }
  $(`.entry[data-edit="${old.id}"]`).click(); await wait(40); await save();
  const again = month(oldYm).entries.find((x) => x.id === old.id);
  t("D7", "re-save keeps fields and remark", again.n === "Dinner" && again.rm === "5 pax" && again.t === old.t && again.a === old.a && !again.pl, JSON.stringify(again));
  while ($("#next").disabled === false && !$("#mlabel").textContent.includes(new Date().getFullYear()) ) break;
  for (let i = 0; i < 6; i++) { if ($("#mlabel").textContent.includes(new Date().toLocaleString("en", { month: "long" }))) break; $("#next").click(); await wait(20); }

  // D8 rapid saves are serialised per document and none is lost
  const n0 = month(ym).entries.length; F.maxInflight = {};
  for (let i = 0; i < 5; i++) { await open(); $('[data-f-type="bites"]').click(); setVal("#f-amt", String(1 + i)); $("#sheet").requestSubmit(); await wait(5); }
  await idle(); await wait(100);
  t("D8a", "5 quick saves -> 5 new rows", month(ym).entries.length === n0 + 5, `${n0} -> ${month(ym).entries.length}`);
  t("D8b", "never two writes in flight to one doc", Math.max(...Object.values(F.maxInflight)) === 1, JSON.stringify(F.maxInflight));

  // D9 a failed write stays queued (the sync pill says so), survives on this device, and is retried until it lands
  F.failNext = 1; const n1 = month(ym).entries.length;
  await open(); $('[data-f-type="bites"]').click(); setVal("#f-amt", "7.77"); $("#sheet").requestSubmit(); await wait(120);
  t("D9a", "failure: the change waits, and the pill says so", /Saving 1 change/.test($("#sync").textContent) && pendingNow() === 1, $("#sync").textContent);
  t("D9b", "store unchanged after failure", month(ym).entries.length === n1);
  // the retry waits 2.25–3.75 s by design: look for the result itself, for longer than that
  for (let i = 0; i < 500 && !(month(ym).entries.some((x) => x.a === 7.77) && /Synced/.test($("#sync").textContent)); i++) await wait(20);
  t("D9c", "the queued change is retried and lands", month(ym).entries.some((x) => x.a === 7.77) && /Synced/.test($("#sync").textContent));

  // D10 another device's change appears live
  const pushed = JSON.parse(JSON.stringify(month(ym))); pushed.entries.push({ id: "remote1", d: ym + "-02", n: "Remote Coffee", a: 4.2, c: "fnb", w: "both", vt: null, t: "drinks", pl: "Remote Coffee", sub: "coffee" });
  F.push("months/" + ym, pushed); await wait(60);
  $('[data-cat="all"]') && $('[data-cat="all"]').click(); await wait(20);
  t("D10", "remote entry rendered without reload", !!$('.entry[data-edit="remote1"]'));

  // D11 hostile names render as text, never as markup
  window.__xss = undefined;
  const evil = JSON.parse(JSON.stringify(month(ym))); evil.entries.push({ id: "evil1", d: ym + "-02", n: '<img src=x onerror="window.__xss=1">"><script>window.__xss=2</script>', a: 1, c: "fnb", w: "both", vt: null, t: "bites", pl: '<b onmouseover="x">' });
  F.push("months/" + ym, evil); await wait(80);
  $('[data-tab="summary"]').click(); await wait(40); $('[data-tab="log"]').click(); await wait(40);
  t("D11", "no injected element or script ran", window.__xss === undefined && !$("#main img") && !$("#main b[onmouseover]"));

  // D12 back-compat: v1 voucher-split rows and v4 tier rows still read correctly
  const legacy = JSON.parse(JSON.stringify(month(ym)));
  legacy.entries.push({ id: "v1row", d: ym + "-03", n: "Lunch", a: 0.5, v: 12, vt: "gift", c: "fnb", w: "both", t: "lunch" });
  legacy.entries.push({ id: "v4row", d: ym + "-03", n: "Dinner (Old Place)", a: 30, c: "fnb", w: "both", vt: null, t: "dinner", pl: "Old Place", tier: "extra" });
  F.push("months/" + ym, legacy); await wait(60);
  t("D12a", "v1 row split into cash + voucher rows", !!$('.entry[data-edit="v1row"]') && !!$('.entry[data-edit="v1rowv"]'));
  const g12 = rowGroup("v4row");
  t("D12b", "v4 row with tier groups as “Non-everyday”", g12 && /Non-everyday/.test(g12.name), JSON.stringify(g12));

  // D15 a month too big for one document fails visibly, and nothing is written
  const big = JSON.parse(JSON.stringify(month(ym)));
  for (let i = 0; i < 2600; i++) big.entries.push({ id: "big" + i, d: ym + "-04", n: "Lunch", a: 1, c: "fnb", w: "both", vt: null, t: "lunch" });
  F.push("months/" + ym, big); await wait(80);
  const wBefore = F.writes.length;
  await open(); $('[data-f-type="bites"]').click(); setVal("#f-amt", "2.22"); $("#sheet").requestSubmit();
  let tt = ""; for (let i = 0; i < 100 && !/too many entries/.test(tt); i++) { await wait(20); tt = ($(".toast") || {}).textContent || ""; }
  t("D15a", "oversized month: clear message", /too many entries/.test(tt), tt);
  // the one write allowed is the save trace: since V13.6 a refused save is noted there once (diag/weekmove)
  const w15 = F.writes.slice(wBefore).filter((x) => x.path !== "diag/weekmove");
  t("D15b", "oversized month: nothing written (but the save trace)", w15.length === 0, w15.map((x) => x.path));
  const trimmed = JSON.parse(JSON.stringify(month(ym))); trimmed.entries = trimmed.entries.filter((x) => !String(x.id).startsWith("big"));
  F.push("months/" + ym, trimmed); await idle();
  t("D15c", "once the month is trimmed, the waiting entry is saved", month(ym).entries.some((x) => x.a === 2.22) && pendingNow() === 0);

  // ---------- v5 ----------
  const money = (s) => parseFloat(String(s).replace(/[^0-9.\-]/g, ""));
  const toLog = async () => { $('[data-tab="log"]').click(); await wait(30); };
  const toFood = async () => { $('[data-tab="summary"]').click(); await wait(20); const f = $('[data-act="sumtab"][data-v="food"]'); if (f) f.click(); await wait(40); };
  const legendAmt = (key) => { const li = $(`.legend .li[data-hl="${key}"] b`); return li ? money(li.textContent) : 0; };
  const tableRow = (title, mon) => { const card = title.startsWith("#") ? $(title) : $$(".card").find((c) => (c.querySelector("h2") || {}).textContent === title); if (!card) return null; const tr = [...card.querySelectorAll("tbody tr")].find((r) => ((r.querySelector("td") || {}).firstChild || { textContent: "" }).textContent.trim() === mon); return tr ? [...tr.querySelectorAll("td.cnt")].map((c) => ({ k: +c.firstChild.textContent, s: (c.nextElementSibling || {}).textContent })) : null; };
  const MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const curMon = MONS[+ym.slice(5) - 1];
  await toLog();

  // V1 (check 1) a drink saved with no style is "Other drinks" everywhere
  await open(); $('[data-f-type="drinks"]').click(); await wait(10);
  t("V1a", "no style picked shows Other drinks selected", ($('[data-f-sub=""]') || {}).getAttribute && $('[data-f-sub=""]').getAttribute("aria-pressed") === "true");
  setVal("#f-amt", "2.5"); await save(); e = last(ym);
  t("V1b", "saved without a style", e.t === "drinks" && !e.sub && !e.pl, JSON.stringify(e));
  const g1 = rowGroup(e.id);
  t("V1c", "row is Other drinks (droplet shape)", g1 && g1.name === "Other drinks" && g1.shape === "drop", JSON.stringify(g1));
  await toFood(); const od0 = legendAmt("f:drinks"); t("V1d", "Food habits counts it under Other drinks", od0 >= 2.5, String(od0));
  await toLog();

  // V2 (check 2) editing a past record shows in the insights straight away
  const pym = (() => { const d = new Date(ym + "-01"); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 7); })(), pMon = MONS[+pym.slice(5) - 1];
  const past = month(pym).entries.find((x) => x.c === "fnb" && x.t === "lunch" && !x.pl && x.n === "Lunch" && !x.vt);
  $("#prev").click(); await wait(40);
  await toFood();
  const ev0 = legendAmt("f:everyday"), row0 = tableRow("#mealcard", pMon);
  await toLog(); $(`.entry[data-edit="${past.id}"]`).click(); await wait(40); setVal("#f-amt", String(+(past.a + 10).toFixed(2))); await save();
  await toFood();
  const ev1 = legendAmt("f:everyday");
  t("V2a", "past amount edit moves the month's “Everyday” total by exactly $10", Math.abs(ev1 - ev0 - 10) < 0.005, `${ev0} -> ${ev1}`);
  await toLog(); $(`.entry[data-edit="${past.id}"]`).click(); await wait(40); setVal("#f-venue", "Test Diner"); await wait(10); await save();
  await toFood();
  const row1 = tableRow("#mealcard", pMon);
  t("V2b", "naming a place on a past meal moves it to “Non-everyday” in the table", row0 && row1 && row1[0].k === row0[0].k - 1 && row1[1].k === row0[1].k + 1, JSON.stringify([row0, row1]));
  t("V2c", "and in the split", Math.abs(legendAmt("f:everyday") - (ev1 - past.a - 10)) < 0.005, `${legendAmt("f:everyday")} vs ${ev1 - past.a - 10}`);
  // put it back exactly as it was
  await toLog(); $(`.entry[data-edit="${past.id}"]`).click(); await wait(40); setVal("#f-venue", ""); setVal("#f-amt", String(past.a)); await save();
  const back = month(pym).entries.find((x) => x.id === past.id);
  t("V2d", "restored entry equals the original", back.a === past.a && !back.pl && back.n === past.n && back.t === past.t, JSON.stringify([past, back]));
  $("#next").click(); await wait(40);

  // V3 (check 3) a typo is caught: suggestion offered, data kept as typed, analysis counts it with the real place
  await toFood(); const co0 = (tableRow("#drinkcard", curMon) || [{ k: 0 }])[0].k;
  await toLog();
  await open(); $('[data-f-type="drinks"]').click(); await wait(10); setVal("#f-venue", "explored"); await wait(20);
  const sug = $("#f-suggest [data-f-pick]");
  t("V3a", "“explored” suggests Explore Coffee", sug && sug.dataset.fPick === "Explore Coffee", $("#f-suggest") && $("#f-suggest").textContent);
  setVal("#f-amt", "5.1"); await save(); const typo1 = last(ym);
  await open(); $('[data-f-type="drinks"]').click(); await wait(10); setVal("#f-venue", "explore cofee"); setVal("#f-amt", "5.2"); await save(); const typo2 = last(ym);
  t("V3b", "entries keep what was typed (no silent correction)", typo1.pl === "explored" && typo2.pl === "explore cofee" && !typo1.sub, JSON.stringify([typo1.pl, typo2.pl, typo1.sub]));
  const g3 = rowGroup(typo1.id);
  t("V3c", "Log counts the typo as Coffee, like Explore Coffee", g3 && g3.name === "Coffee", JSON.stringify(g3));
  await toFood();
  const co1 = (tableRow("#drinkcard", curMon) || [{ k: 0 }])[0].k;
  t("V3d", "both typos counted as coffee cups", co1 === co0 + 2, `${co0} -> ${co1}`);
  // Repeat visits needs 3+ in a month (V12.5): one more visit, spelt right
  await toLog(); await open(); $('[data-f-type="drinks"]').click(); await wait(10); setVal("#f-venue", "Explore Coffee"); setVal("#f-amt", "5.3"); await save(); await toFood();
  const repRow = $("#repcard") && [...$("#repcard").querySelectorAll("tbody tr")].find((r) => /Explore Coffee/.test(r.textContent));
  t("V3e", "Repeat places folds them under Explore Coffee and says which spellings", repRow && /incl\. .*explored/.test(repRow.textContent) && /explore cofee/.test(repRow.textContent), repRow && repRow.textContent);
  await toLog();
  await open(); $('[data-f-type="drinks"]').click(); await wait(10); setVal("#f-venue", "explored"); await wait(20); $("#f-suggest [data-f-pick]").click(); await wait(20);
  t("V3f", "tapping the suggestion fixes the spelling and brings the coffee style", $("#f-venue").value === "Explore Coffee" && $('[data-f-sub="coffee"]').getAttribute("aria-pressed") === "true", $("#f-venue").value);
  await closeSheetT();

  // V4 keep a spelling apart, then count it together again
  await toSetPage("places");
  const keepBtn = $('[data-keep="explored"]');
  t("V4a", "Spellings and groupings lists the typo under Explore Coffee", !!keepBtn);
  if (keepBtn) { keepBtn.click(); await wait(60); const c = $('.confirm [data-c="1"]'); if (c) c.click(); await idle(); }
  const kept = (F.docs["config/settings"] || {}).placeKeep || [];
  t("V4b", "Keep apart is saved to settings", kept.includes("explored"), JSON.stringify(kept));
  await toLog();
  const g4b = rowGroup(typo1.id);
  t("V4c", "kept apart: no style borrowed, back to Other drinks", g4b && g4b.name === "Other drinks", JSON.stringify(g4b));
  await toSetPage("places");
  const unkeep = $('[data-unkeep="explored"]'); if (unkeep) { unkeep.click(); await wait(60); const c = $('.confirm [data-c="1"]'); if (c) c.click(); await idle(); }
  t("V4d", "Count together again restores it", !(((F.docs["config/settings"] || {}).placeKeep) || []).includes("explored"));
  await toLog();

  // V5 name tags only for a clear one-person habit
  const tagDoc = JSON.parse(JSON.stringify(month(ym)));
  const mkE = (id, pl, w) => ({ id, d: ym + "-05", n: pl, a: 4, c: "fnb", w, vt: null, t: "drinks", pl, sub: "tea" });
  ["sam", "sam", "sam", "both"].forEach((w, i) => tagDoc.entries.push(mkE("tagA" + i, "Tag Test Cafe", w)));
  ["sam", "sam", "sam", "both", "both", "both", "both"].forEach((w, i) => tagDoc.entries.push(mkE("tagB" + i, "Shared Spot Cafe", w)));
  F.push("months/" + ym, tagDoc); await wait(60);
  await toFood();
  const rp = $("#repcard");
  const rowOf = (name) => rp && [...rp.querySelectorAll("tbody tr")].find((r) => r.textContent.includes(name));
  const ta = rowOf("Tag Test Cafe"), tb = rowOf("Shared Spot Cafe");
  const whoOf = (tr) => (tr ? tr.querySelector(".who") : null);
  t("V5a", "3 of 4 by Sam alone -> “Sam · 3 of 4” beside the place, in the same row", ta && (whoOf(ta) || {}).textContent === "Sam · 3 of 4" && !(ta.nextElementSibling && ta.nextElementSibling.classList.contains("whorow")), ta && ta.textContent);
  t("V5b", "3 alone + 4 shared (mostly shared) -> no name", tb && !whoOf(tb), tb && tb.textContent);
  const cleanDoc = JSON.parse(JSON.stringify(month(ym))); cleanDoc.entries = cleanDoc.entries.filter((x) => !/^tag[AB]/.test(x.id));
  F.push("months/" + ym, cleanDoc); await wait(60);

  // V6 chart tips: tap pins and highlights, tap again clears, arrows step through
  const tap = (el) => tapEl(el);
  const li = $('.legend.inline .li[data-hl="f:coffee"]');
  tap(li); await until(() => $("#tip").classList.contains("show") && /Coffee/.test($("#tip").textContent));
  t("V6a", "tap shows the tip with the group", $("#tip").classList.contains("show") && /Coffee/.test($("#tip").textContent), $("#tip").textContent);
  t("V6b", "that group's bar segments are lit, others fade", $$('.stack .seg[data-hl="f:coffee"]').every((x) => x.classList.contains("on")) && li.closest(".chartbox").classList.contains("hov"));
  tap(li); await until(() => !$("#tip").classList.contains("show"));
  t("V6c", "tap again clears", !$("#tip").classList.contains("show") && !li.closest(".chartbox").classList.contains("hov"));
  li.focus(); await wait(10); li.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); await wait(20);
  const nx = document.activeElement;
  t("V6d", "arrow key moves to the next group and shows its tip", nx !== li && nx.dataset.tip && nx.getAttribute("aria-label").startsWith($("#tip .th").textContent), document.activeElement.outerHTML.slice(0, 80));
  nx.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await wait(10);
  t("V6e", "Escape closes it", !$("#tip").classList.contains("show"));
  const col = $(".stack .col"); if (col) { tap(col); await wait(20); }
  t("V6f", "a month column tip lists that month's groups", col && $("#tip").querySelectorAll(".tr").length >= 2, $("#tip").textContent);
  document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" })); await wait(10);

  // V7 search: global button, typo-tolerant, Log entries only, filters and sorts agree with the raw data
  await toLog();
  const allE = () => Object.entries(F.docs).filter(([k]) => k.startsWith("months/")).flatMap(([, d]) => d.entries);
  $("#searchbtn").click(); await wait(80);
  t("V7a", "search opens from the bar and takes focus", !!$(".searchpanel") && document.activeElement === $("#sq"));
  // v9: it opens on the month on screen; "Any month" widens it to the whole log
  const anyMonth = async () => { const b = $('[data-act="spanel"][data-v="when"]'); if (b.getAttribute("aria-expanded") !== "true") { b.click(); await wait(40); } const a = $('[data-sm=""]'); if (a && a.getAttribute("aria-pressed") !== "true") { a.click(); await wait(40); } const b2 = $('[data-act="spanel"][data-v="when"]'); if (b2.getAttribute("aria-expanded") === "true") { b2.click(); await wait(40); } $("#sq").focus(); };
  t("V7c", "search opens on the month on screen", /Oct|Nov|Dec|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep/.test($('[data-act="spanel"][data-v="when"]').textContent));
  await anyMonth();
  t("V7d", "“Any month” is picked in the all style", (() => { $('[data-act="spanel"][data-v="when"]').click(); const a = $('[data-sm=""]'); const ok = a && a.hasAttribute("data-all") && a.getAttribute("aria-pressed") === "true"; $('[data-act="spanel"][data-v="when"]').click(); return ok; })());
  t("V7b", "page behind is inert while searching", $(".wrap").inert && $(".tabbar").inert);
  const sq = async (q) => { setVal("#sq", q); await wait(140); };
  await sq("lantrn");
  const kRaw = allE().filter((x) => /lantern/i.test((x.pl || "") + " " + x.n)).length, kShown = +($("#ssum b") || {}).textContent;
  t("V7c", "typo “lantrn” finds every Lantern entry", kRaw > 0 && kShown === kRaw, `${kShown} shown vs ${kRaw} in data`);
  t("V7d", "fast on five months of data", window.__lastSearchMs < 50, window.__lastSearchMs + " ms");
  $('[data-act="spanel"][data-v="when"]').click(); await wait(30);
  const smon = $('[data-sm]:not([data-sm=""])').dataset.sm; $(`[data-sm="${smon}"]`).click(); await wait(60);
  const kMon = allE().filter((x) => /lantern/i.test((x.pl || "") + " " + x.n) && x.d.startsWith(smon)).length;
  t("V7e", "month filter = that month's matches", +($("#ssum b") || { textContent: 0 }).textContent === kMon || (kMon === 0 && !!$("#sres .empty")), `${($("#ssum b") || {}).textContent} vs ${kMon}`);
  $('[data-act="sreset"]') ? $('[data-act="sreset"]').click() : $('[data-sm=""]').click(); await wait(40);
  await sq("lunch");
  $('[data-act="spanel"][data-v="who"]').click(); await wait(30); $('[data-sp="alex"]').click(); await wait(60);
  const isLunch = (x) => /\blunch/i.test(x.n) || x.t === "lunch";
  const lunchAlex = allE().filter((x) => x.w === "alex" && isLunch(x)).length;
  t("V7f", "person filter = that person's matches", +$("#ssum b").textContent === lunchAlex, `${$("#ssum b").textContent} vs ${lunchAlex}`);
  $('[data-sp=""]').click(); await wait(40);
  $('[data-act="spanel"][data-v="what"]').click(); await wait(30); $('[data-sg="f:restaurant"]').click(); await wait(60);
  const lunchRest = allE().filter((x) => isLunch(x) && x.c === "fnb" && x.pl && ["breakfast", "brunch", "lunch", "dinner"].includes(x.t)).length;
  t("V7g", "kind filter: lunch + “Non-everyday” = lunches with a place", +$("#ssum b").textContent === lunchRest, `${$("#ssum b").textContent} vs ${lunchRest}`);
  $('[data-sg=""]').click(); await wait(40);
  const amts = () => $$("#sres .entry .amt").map((x) => money(x.textContent));
  const ssort = async (v) => { $("#ssort").value = v; $("#ssort").dispatchEvent(new Event("change", { bubbles: true })); await wait(60); };
  await ssort("high"); const hi = amts(); await ssort("low"); const lo = amts();
  t("V7h", "sort by amount, both ways", hi.every((a, i) => i === 0 || hi[i - 1] >= a) && lo.every((a, i) => i === 0 || lo[i - 1] <= a) && hi.length > 3, JSON.stringify([hi.slice(0, 5), lo.slice(0, 5)]));
  await ssort("oldest"); const dates = $$("#sres .entry").map((b) => allE().find((x) => String(x.id) === b.dataset.edit)).filter(Boolean).map((x) => x.d);
  t("V7i", "oldest first is in date order", dates.length > 3 && dates.every((d, i) => i === 0 || dates[i - 1] <= d));
  await ssort("relevance");
  await sq("everyday");
  const evRows = $$("#sres .entry").map((b) => allE().find((x) => String(x.id) === b.dataset.edit)).filter(Boolean);
  t("V7j", "“everyday” never matches “non-everyday” meals", evRows.length > 0 && evRows.every((x) => !(x.c === "fnb" && x.pl && ["breakfast", "brunch", "lunch", "dinner"].includes(x.t))), evRows.length + " rows");
  window.__xss = undefined; await sq('<img src=x onerror="window.__xss=3">');
  t("V7k", "hostile query renders as text", window.__xss === undefined && !$("#sres img") && !$(".searchpanel img"));
  await sq("zzqqxxnothing");
  t("V7l", "no matches: plain empty state", !!$("#sres .empty") && /Nothing matches/.test($("#sres .empty").textContent));
  await sq("Flint");
  const r0 = $("#sres .entry"), rid = r0.dataset.edit, rOld = allE().find((x) => String(x.id) === rid);
  r0.click(); await wait(60); setVal("#f-amt", String(+(rOld.a + 0.01).toFixed(2))); await save(); await wait(40);
  const rNow = $(`#sres .entry[data-edit="${rid}"] .amt`);
  t("V7m", "edit from a result: saved and the result refreshes", rNow && Math.abs(money(rNow.textContent) - (rOld.a + 0.01)) < 0.005 && !!$(".searchpanel"), rNow && rNow.textContent);
  r0 && $(`#sres .entry[data-edit="${rid}"]`).click(); await wait(60); setVal("#f-amt", String(rOld.a)); await save(); await wait(40);
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await wait(40);
  t("V7n", "Escape closes search and hands focus back", !$(".searchpanel") && document.activeElement === $("#searchbtn") && !$(".wrap").inert);
  document.body.focus(); document.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true })); await wait(80);
  t("V7o", "“/” opens search", !!$(".searchpanel"));
  await sq("coffee");
  const ids = new Set(allE().map((x) => String(x.id)));
  t("V7p", "every result is a Log entry", $$("#sres .entry").length > 0 && $$("#sres .entry").every((b) => ids.has(b.dataset.edit) || ids.has(b.dataset.edit.replace(/v$/, ""))));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await wait(40);

  // ---------- v6 ----------
  // "visible on top" as a person sees it: inert layers are skipped by hit-testing but still paint, so lift inert while probing
  const onTop = (el) => { if (!el) return false; const inertNow = $$("[inert]").concat($$("#searchroot, .wrap, .tabbar").filter((x) => x.inert)); const uniq = [...new Set(inertNow)]; uniq.forEach((x) => (x.inert = false));
    const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 40)); uniq.forEach((x) => (x.inert = true)); return !!hit && el.contains(hit); };
  await toLog();

  // W1 a tapped result opens its edit sheet ON TOP of search (v5 opened it underneath, invisible)
  $("#searchbtn").click();
  await anyMonth();
  t("W1a", "search box has focus straight away (iOS only raises the keyboard for an immediate focus)", document.activeElement === $("#sq"));
  await sq("Flint");
  $("#sres .entry").click(); await wait(60);
  t("W1b", "edit sheet is visible above the search screen", onTop($("#sheetroot .sheet")), document.elementFromPoint(200, 300) && document.elementFromPoint(200, 300).className);
  await closeSheetT();
  t("W1c", "closing the sheet returns to the results", !!$(".searchpanel") && !!$("#sres .entry"));

  // W2 "Show in list" jumps to the row in the Log, in its own month, and flashes it
  await sq("Snow Bean");
  const sib = $("#sres [data-show]"), sid = sib && sib.dataset.show, sE = allE().find((x) => String(x.id) === sid);
  t("W2a", "every result has a Show in list button", $$("#sres .resrow").length > 0 && $$("#sres .resrow").every((r) => r.querySelector("[data-show]")));
  sib.click(); await wait(80);
  const onScreen = (el) => { const r = el && el.getBoundingClientRect(); return r && r.top >= 0 && r.bottom <= innerHeight; };
  for (let i = 0; i < 60 && !onScreen($(`.entry[data-edit="${CSS.escape(sid)}"]`)); i++) await wait(10);
  const jumped = $(`.entry[data-edit="${CSS.escape(sid)}"]`), jr = jumped && jumped.getBoundingClientRect();
  t("W2b", "search closed, Log tab, the entry's month", !$(".searchpanel") && $('[data-tab="log"]').getAttribute("aria-selected") === "true" && $("#mlabel").textContent === new Date(sE.d + "T00:00").toLocaleString("en", { month: "long", year: "numeric" }), $("#mlabel").textContent);
  t("W2c", "row is on screen and flashing", jumped && jumped.classList.contains("flash") && jr.top >= 0 && jr.bottom <= innerHeight);
  for (let i = 0; i < 6 && !$("#mlabel").textContent.includes(new Date().toLocaleString("en", { month: "long" })); i++) { $("#next").click(); await wait(20); }

  // W3 filters only offer what the words can find, with counts that match the data
  $("#searchbtn").click(); await wait(40); await anyMonth(); await sq("OatHouse");
  const openPanel = async (v) => { const b = $(`[data-act="spanel"][data-v="${v}"]`); if (b.getAttribute("aria-expanded") !== "true") { b.click(); await wait(40); } };
  await openPanel("what");
  const cupRaw = allE().filter((x) => /oathouse/i.test(x.n + " " + (x.pl || "")));
  const optW = $$("#sp-what [data-sg]").filter((b) => b.dataset.sg);
  const grpRaw = [...new Set(cupRaw.map((x) => (x.c !== "fnb" ? x.c : x.sub === "tea" ? "f:tea" : x.sub === "coffee" ? "f:coffee" : "f:drinks")))];
  t("W3a", "What lists only kinds that have matches", optW.length === grpRaw.length && optW.every((b) => grpRaw.includes(b.dataset.sg)), optW.map((b) => b.textContent).join(" | "));
  t("W3b", "each option's count equals the matches in the data", optW.every((b) => +b.querySelector("small").textContent === cupRaw.filter((x) => (x.sub === "tea" ? "f:tea" : x.sub === "coffee" ? "f:coffee" : "f:drinks") === b.dataset.sg).length));
  await openPanel("who");
  const optP = $$("#sp-who [data-sp]").filter((b) => b.dataset.sp);
  t("W3c", "Who lists only people with matches", optP.length === new Set(cupRaw.map((x) => x.w)).size, optP.map((b) => b.textContent).join(" | "));
  await sq("lantern");
  t("W3d", "counts follow the words while the panel is open", $$("#sp-who [data-sp]").filter((b) => b.dataset.sp).reduce((t2, b) => t2 + +b.querySelector("small").textContent, 0) === allE().filter((x) => /lantern/i.test(x.n + " " + (x.pl || ""))).length);
  $('[data-act="spanel"][data-v="who"]').click(); await wait(20);

  // W4 the app keeps the whole log's words, so "dinner" never pulls in a place called "Diner"
  const dinDoc = JSON.parse(JSON.stringify(month(ym))); dinDoc.entries.push({ id: "diner1", d: ym + "-06", n: "Kim's Diner", a: 12, c: "fnb", w: "both", vt: null, t: "lunch", pl: "Kim's Diner" });
  F.push("months/" + ym, dinDoc); await wait(60);
  await sq("dinner");
  t("W4a", "“dinner” doesn't match Kim's Diner", !$('#sres [data-edit="diner1"]'));
  await sq("diner");
  t("W4b", "“diner” does", !!$('#sres [data-edit="diner1"]'));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await wait(40);
  const dinClean = JSON.parse(JSON.stringify(month(ym))); dinClean.entries = dinClean.entries.filter((x) => x.id !== "diner1"); F.push("months/" + ym, dinClean); await wait(60);

  // W5 the split card's month stepper moves the whole app's month
  await toFood();
  const stepLbl = () => $(".mstep b").textContent.replace("so far", "").trim();
  t("W5a", "stepper shows the app's month; next is off at this month", stepLbl() === $("#mlabel").textContent && $('.mstep [data-v="1"]').disabled);
  $('.mstep [data-v="-1"]').click(); await wait(40);
  t("W5b", "‹ moves the header month too", stepLbl() === $("#mlabel").textContent && $("#mlabel").textContent === new Date(pym + "-01T00:00").toLocaleString("en", { month: "long", year: "numeric" }) && !$('.mstep [data-v="1"]').disabled, stepLbl() + " / " + $("#mlabel").textContent);
  $('.mstep [data-v="1"]').click(); await wait(40);
  t("W5c", "› comes back", $("#mlabel").textContent === new Date(ym + "-01T00:00").toLocaleString("en", { month: "long", year: "numeric" }));

  // W6–W11 trend by month: open, replace, ever-building, empty months, close
  const firstYm = Object.keys(F.docs).filter((k) => k.startsWith("months/") && F.docs[k].entries.some((x) => x.c === "fnb")).map((k) => k.slice(7)).sort()[0];
  const monthsTo = []; for (let y = +firstYm.slice(0, 4), m = +firstYm.slice(5); `${y}-${String(m).padStart(2, "0")}` <= ym && monthsTo.length < 40; m === 12 ? (y++, m = 1) : m++) monthsTo.push(`${y}-${String(m).padStart(2, "0")}`);
  const rawGrp = (x) => (x.c !== "fnb" ? x.c : ["breakfast", "brunch", "lunch", "dinner"].includes(x.t) ? (x.pl ? "f:restaurant" : "f:everyday") : x.t === "drinks" ? ({ coffee: "f:coffee", tea: "f:tea" }[x.sub] || (/^explore? ?cof?fee$|^explored$/i.test(x.pl || "") && x.pl !== "Explore Coffee" ? "f:coffee" : "f:drinks")) : x.t ? "f:" + x.t : "f:unsorted"); // the V3 typos (“explored”, “explore cofee”) borrow Explore Coffee's style, as the app's typo rule says
  const trendLabels = () => $$("#trend svg text").filter((x) => /^[A-Z][a-z]{2}/.test(x.textContent)).map((x) => x.textContent);
  $('.legend .li[data-trend="f:coffee"]').click(); await wait(60);
  t("W6a", "tapping Coffee opens its trend", $("#trend") && $("#trend").dataset.key === "f:coffee" && $('.legend .li[data-trend="f:coffee"]').classList.contains("pick"));
  t("W6b", "one point per month from the first month to this month", trendLabels().length === monthsTo.length, trendLabels().join(",") + " vs " + monthsTo.join(","));
  const coVals = $$("#trend .pt").map((c) => Math.round(+c.dataset.a));
  const coRaw = monthsTo.map((k) => Math.round(allE().filter((x) => x.d.startsWith(k) && rawGrp(x) === "f:coffee").reduce((s2, x) => s2 + x.a, 0)));
  t("W6c", "each point equals that month's raw coffee spend", coVals.length === coRaw.length && coVals.every((v, i) => Math.abs(v - coRaw[i]) <= 1), JSON.stringify([coVals, coRaw]));
  $('.legend .li[data-trend="f:tea"]').click(); await wait(60);
  t("W7", "tapping another group replaces it (one trend at a time)", $$("#trend").length === 1 && $("#trend").dataset.key === "f:tea" && !$('.legend .li[data-trend="f:coffee"]').classList.contains("pick"));
  $('.mstep [data-v="-1"]').click(); await wait(40); $('.mstep [data-v="-1"]').click(); await wait(40);
  t("W8", "flipping back two months keeps the trend running to this month", $("#trend") && $("#trend").dataset.key === "f:tea" && trendLabels().length === monthsTo.length && $$("#trend svg text").some((x) => x.getAttribute("font-weight") === "700"), trendLabels().join(","));
  for (let i = 0; i < 2; i++) { $('.mstep [data-v="1"]').click(); await wait(40); }
  // a group missing from some months: pick the first group that has a zero month in the raw data
  const keys = ["f:desserts", "f:bites", "f:bakery", "f:drinks", "f:restaurant"].filter((k) => $(`.legend .li[data-trend="${k}"]`));
  const zKey = keys.find((k) => monthsTo.some((m) => !allE().some((x) => x.d.startsWith(m) && rawGrp(x) === k)) && allE().some((x) => rawGrp(x) === k)) || "f:desserts";
  const zRaw = monthsTo.filter((m) => !allE().some((x) => x.d.startsWith(m) && rawGrp(x) === zKey)).length;
  const zDoc = zRaw ? null : JSON.parse(JSON.stringify(month(ym)));
  if (!$(`.legend .li[data-trend="${zKey}"]`)) { /* not in this month's split: open from a month that has it */ }
  $(`.legend .li[data-trend="${zKey}"]`) && $(`.legend .li[data-trend="${zKey}"]`).click(); await wait(60);
  const zeroTexts = $$("#trend .pt").filter((c) => +c.dataset.a === 0).length;
  t("W9", `months without ${zKey.slice(2)} show as hollow $0 points (count matches the data)`, $("#trend") && $("#trend").dataset.key === zKey && zeroTexts === zRaw && (zRaw === 0 || /No visits that month/.test($("#trend .tnotes").textContent)), `${zeroTexts} vs ${zRaw}`);
  $(`.legend .li[data-trend="${zKey}"]`) && $(`.legend .li[data-trend="${zKey}"]`).click(); await wait(60);
  t("W10", "tapping the open group again closes it", !$("#trend") && !$("#splitcard").classList.contains("selmode"));
  $('.legend .li[data-trend="f:coffee"]').click(); await wait(60); $('[data-act="trendclose"]').click(); await wait(60);
  t("W11", "× closes the trend", !$("#trend"));
  // a month with no F&B still shows the stepper and an open trend
  $('.legend .li[data-trend="f:coffee"]').click(); await wait(60);
  $("#next").click(); await wait(40);
  t("W12", "an empty month keeps the stepper and the trend", !!$(".mstep") && /No F&B logged/.test($("#main").textContent) && $("#trend") && $("#trend").dataset.key === "f:coffee");
  $("#prev").click(); await wait(40); $('[data-act="trendclose"]').click(); await wait(40);
  // trend tips: a hollow month says there was none
  $('.legend .li[data-trend="f:coffee"]').click(); await wait(700); // let the trend finish scrolling into view, as a finger would
  const hit = $("#trend rect.hit"); if (hit) { tapEl(hit, hit.getBoundingClientRect().top + 40); await wait(20); }
  t("W13", "tapping a month on the trend shows its numbers", hit && $("#tip").classList.contains("show") && /Coffee/.test($("#tip").textContent), $("#tip").textContent);
  tapEl(document.querySelector("#splitcard h2")); $('[data-act="trendclose"]').click(); await wait(40);

  // W14 tables: counts in one straight column, never touching their price; headers over their own column
  let misalign = [], touching = [];
  $$(".tbl.pair").forEach((tb) => {
    const heads = [...tb.querySelectorAll("tr.sub th")];
    const row = tb.querySelector("tbody tr:not(.whorow)"); if (!row) return;
    const cells = [...row.querySelectorAll("td")].slice(1);
    heads.forEach((th, i) => { const a = th.getBoundingClientRect().right, b = cells[i].getBoundingClientRect().right; if (Math.abs(a - b) > 2) misalign.push(`${th.textContent}:${Math.round(a - b)}`); });
    [...tb.querySelectorAll("tbody tr:not(.whorow)")].forEach((r) => { const c = r.querySelectorAll("td"); for (const i of [1, 3]) { const cnt = c[i].getBoundingClientRect(); const pr = c[i + 1]; const txt = pr.firstChild && document.createRange(); if (txt) { txt.selectNodeContents(pr); const tr = txt.getBoundingClientRect(); const cr = document.createRange(); cr.selectNodeContents(c[i]); if (tr.left - cr.getBoundingClientRect().right < 8) touching.push(c[0].textContent); } } });
  });
  t("W14a", "every visits/price header sits over its own column", misalign.length === 0, misalign.join(" "));
  t("W14b", "at least 8px between every count and its price", touching.length === 0, touching.join(","));
  t("W14c", "no “cups” anywhere; the drinks table says Visits", !/\bcups?\b/i.test($("#main").textContent) && /Visits/.test($("#drinkcard").textContent));
  const whos = $$("#main .who:not(.gen)");
  t("W14d", "name tags read “Name · n of m” and carry the person's colour", whos.length > 0 && whos.every((w) => /^\S+ · \d+ of \d+$/.test(w.textContent) && /--p\d/.test(w.getAttribute("style"))), whos.map((w) => w.textContent).join(" | "));
  const whoStyle = (nm) => whos.filter((w) => w.textContent.startsWith(nm + " ")).map((w) => w.getAttribute("style"));
  const tblAlex = whoStyle("Alex");
  await toLog();
  const logTags = $$("#main .entry .ptag").filter((p) => p.textContent === "Alex");
  t("W14e", "a person has one colour in the Log and in Summary (v7: person colours are back in the Log)", logTags.length > 0 && logTags.every((p) => p.getAttribute("style") === logTags[0].getAttribute("style")) && tblAlex.every((s2) => s2 === logTags[0].getAttribute("style")), JSON.stringify([logTags[0] && logTags[0].getAttribute("style"), tblAlex[0]]));

  // ---------- v6.5 ----------
  const rectsOverlap = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
  await toLog();
  // X1 the Log carries no colour: shapes are neutral outlines, people are plain names
  const logMarks = $$("#main .entry .mk");
  const colouredInLog = $$("#main [style*='--t'], #main [style*='--c1'], #main [style*='--c2'], #main [style*='--c3'], #main [style*='--c4'], #main [style*='--c5'], #main [style*='--c6']").filter((el) => !el.matches(".tag.cat")).length; // v9.6: category tags carry their colour
  t("X1a", "every Log row has a neutral shape and no food-group colour in the Log (people keep theirs)", logMarks.length > 0 && logMarks.every((m) => m.classList.contains("mk-o") && !/var\(--/.test((m.getAttribute("fill") || "") + (m.getAttribute("stroke") || ""))) && colouredInLog === 0, colouredInLog + " coloured");
  const shapeFor = { "f:everyday": "meal", "f:restaurant": "meal", "f:coffee": "drop", "f:tea": "drop", "f:drinks": "drop", "f:bakery": "loaf", "f:desserts": "slice", "f:bites": "bite" };
  const bad = allE().filter((x) => x.d.startsWith(ym)).map((x) => [x, rowGroup(x.id)]).filter(([x, g]) => g && (x.c !== "fnb" ? g.shape !== "square" : x.t && shapeFor[rawGrp(x)] && g.shape !== shapeFor[rawGrp(x)]));
  t("X1b", "shape follows the kind: meals ●, drinks droplet, bakery loaf, desserts slice, bites diamond, categories square", bad.length === 0, bad.slice(0, 3).map(([x, g]) => x.n + ":" + g.shape).join(", "));
  // X2 Summary fills the same shapes with colour
  await toFood();
  const sumMarks = $$("#splitcard .legend .mk");
  t("X2", "Summary legend uses the same shapes, filled with each group's colour", sumMarks.length > 0 && sumMarks.every((m) => /var\(--(t\d|muted|c\d)\)/.test(m.getAttribute("fill") || m.getAttribute("stroke"))) && $('#splitcard .legend .li[data-trend="f:coffee"] .mk').dataset.shape === "drop");
  // X3 tables, titles and legends take their names from the group list (rename in Settings)
  await toSetPage("groups");
  const glIn = $('[data-gl-name="f:tea"]'), glNote = $('[data-gl-note="f:tea"]');
  t("X3a", "Settings lists the group names with their notes", !!glIn && !!glNote && $$("[data-gl-name]").length === 5);
  await askEdit(glIn, "Fancy drinks"); await askEdit('[data-gl-note="f:tea"]', "Test note for fancy drinks"); await idle();
  t("X3b", "the rename is saved to settings", ((F.docs["config/settings"].groupLabels || {})["f:tea"] || {}).name === "Fancy drinks");
  await toFood();
  const dc = $("#drinkcard");
  t("X3c", "drinks table title, header and legend follow the new name and note", dc && /Fancy drinks/.test(dc.querySelector("h2").textContent) && /Fancy drinks/.test(dc.querySelector("thead").textContent) && /Test note for fancy drinks/.test(dc.querySelector(".tnotes").textContent), dc && dc.querySelector("h2").textContent);
  t("X3d", "the split legend uses it too", /Fancy drinks/.test($('#splitcard .legend .li[data-trend="f:tea"]').textContent));
  await toSetPage("groups");
  await askEdit('[data-gl-name="f:tea"]', ""); await askEdit('[data-gl-note="f:tea"]', ""); await idle();
  await toFood();
  t("X3e", "clearing the box goes back to the default name", /Specialty drinks/.test($("#drinkcard h2").textContent) && !(F.docs["config/settings"].groupLabels || {})["f:tea"]);
  // X4 legends, not prose: one point per line, symbols in their own column; sentence-case headers
  const cards = ["#mealcard", "#drinkcard", "#repcard"].map((id) => $(id));
  t("X4a", "each table has a legend list and no prose caption", cards.every((c) => c && (c.querySelector(".tnotes li") || c.querySelector(".empty")) && !c.querySelector(".hint")));
  const subs = $$("#mealcard tr.sub th, #drinkcard tr.sub th").map((x) => x.textContent);
  t("X4b", "headers are sentence case: Visits / Avg spend / Total spend", subs.join("|") === "Visits|Avg spend|Visits|Avg spend|Visits|Total spend|Visits|Total spend", subs.join("|"));
  const repHead = $$("#repcard thead th").map((x) => x.textContent);
  t("X4c", "Repeat places headers: Place, Visits, Total spend (change sits under each count)", repHead.join("|") === "Place or item|Visits|Total spend" && $$("#repcard td.cnt small.chg").length > 0, repHead.join("|") + " chg=" + $$("#repcard td.cnt small.chg").length);
  t("X4d", "the drinks rows no longer repeat “Coffee” beside the name tags", !$$("#drinkcard tr.whorow").some((r) => /Coffee|Specialty/.test(r.textContent)));
  // the divider between the two groups runs through every row, name-tag rows included
  const gsBroken = $$(".tbl.pair tbody tr").filter((r) => !r.querySelector(".gs")).length;
  t("X4e", "the group divider runs unbroken through the table body", gsBroken === 0, gsBroken + " rows without it");
  // X5 Repeat places: its own month stepper, name tags beside the place (same row)
  const rc = $("#repcard"), rTop = rc.getBoundingClientRect().top;
  rc.querySelector('.mstep [data-v="-1"]').click(); await until(() => $("#repcard") !== rc && Math.abs($("#repcard").getBoundingClientRect().top - rTop) < 3);
  const rc2 = $("#repcard");
  t("X5a", "the Repeat places stepper changes the month and the card stays put", $("#mlabel").textContent === new Date(pym + "-01T00:00").toLocaleString("en", { month: "long", year: "numeric" }) && Math.abs(rc2.getBoundingClientRect().top - rTop) < 3, Math.round(rc2.getBoundingClientRect().top - rTop) + "px");
  rc2.querySelector('.mstep [data-v="1"]').click(); await wait(60);
  t("X5b", "no separate name-tag rows in Repeat places", !$("#repcard tr.whorow"));
  // X6 touch tips dock out of the way; highlight and tip go together; mouse floats beside the pointer
  const cols = $$(".stack .col"), c0 = cols[0], c1 = cols[1];
  tapEl(c0); await wait(30);
  const tipR = $("#tip").getBoundingClientRect(), c0R = c0.getBoundingClientRect();
  t("X6a", "a tap docks the tip, fully on screen and not over the tapped month", $("#tip").classList.contains("dock") && tipR.top >= 0 && tipR.bottom <= innerHeight && !rectsOverlap(tipR, c0R), JSON.stringify([Math.round(tipR.top), Math.round(tipR.bottom), Math.round(c0R.top), Math.round(c0R.bottom)]));
  t("X6b", "the tapped month is lit at the same time", c0.classList.contains("on") && c0.closest(".chartbox").classList.contains("hov"));
  tapEl(c1); await wait(30);
  t("X6c", "tapping the next month swaps both tip and highlight in one go", c1.classList.contains("on") && !c0.classList.contains("on") && $("#tip").classList.contains("show"));
  tapEl($("#splitcard h2")); await wait(30);
  t("X6d", "tapping elsewhere clears tip and highlight together", !$("#tip").classList.contains("show") && !$(".chartbox.hov"));
  c1.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX: c1.getBoundingClientRect().left + 10, clientY: c1.getBoundingClientRect().top + 30 })); await wait(20);
  t("X6e", "mouse hover shows a floating tip (not docked)", $("#tip").classList.contains("show") && !$("#tip").classList.contains("dock"));
  document.body.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse", clientX: 2, clientY: 2 })); await wait(20);
  // a tap on a legend row opens the trend without a tip flashing
  tapEl($('.legend .li[data-trend="f:bakery"]') || $('.legend .li[data-trend]')); await wait(60);
  t("X6f", "tapping a split row opens its trend with no tip left over", !!$("#trend") && !$("#tip").classList.contains("show"));
  // X7 trend: labels never overlap; zoom widens and scrolls; latest month in view
  const tlOverlap = () => { const ls = $$("#trend .tl").map((x) => x.getBoundingClientRect()).filter((r) => r.width); for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) if (rectsOverlap(ls[i], ls[j])) return true; return false; };
  t("X7a", "no two trend labels overlap", !tlOverlap());
  const w0 = +$(".trend-svg").getAttribute("width");
  $('[data-act="tzoom"][data-v="1"]').click(); await wait(60); $('[data-act="tzoom"][data-v="1"]') && !$('[data-act="tzoom"][data-v="1"]').disabled && $('[data-act="tzoom"][data-v="1"]').click(); await wait(60);
  const sc = $(".trend-scroll"), w2 = +$(".trend-svg").getAttribute("width");
  t("X7b", "zoom in spaces months out and the chart scrolls sideways inside its card", w2 > w0 && sc.scrollWidth > sc.clientWidth && document.documentElement.scrollWidth <= document.documentElement.clientWidth, `${w0} -> ${w2}`);
  const lastPt = $$("#trend .pt").pop().getBoundingClientRect(), scR = sc.getBoundingClientRect();
  t("X7c", "zoomed in, it opens on the selected (latest) month", lastPt.left >= scR.left - 1 && lastPt.right <= scR.right + 1);
  t("X7d", "still no overlapping labels when zoomed", !tlOverlap());
  $('[data-act="tzoom"][data-v="-1"]').click(); await wait(60); $('[data-act="tzoom"][data-v="-1"]').click(); await wait(60);
  t("X7e", "zoom out returns to the fitted chart", +$(".trend-svg").getAttribute("width") === w0 && $('[data-act="tzoom"][data-v="-1"]').disabled);
  $('[data-act="trendclose"]').click(); await wait(40);
  // X8 the add sheet scrolls up and down only; the page behind is pinned and comes back where it was
  await toLog(); window.scrollTo(0, 400); await wait(30); const y0 = window.scrollY;
  await open();
  const sh = $("#sheetroot .sheet");
  t("X8a", "with the add sheet open the page behind is pinned", document.documentElement.classList.contains("locked") && getComputedStyle(document.body).position === "fixed");
  t("X8b", "the sheet can't scroll sideways and contains its own overscroll", sh.scrollWidth <= sh.clientWidth && getComputedStyle(sh).overscrollBehaviorY === "contain" && getComputedStyle(sh).overflowX === "hidden");
  await closeSheetT();
  t("X8c", "closing it unpins the page at the same scroll position", !document.documentElement.classList.contains("locked") && Math.abs(window.scrollY - y0) < 2, `${y0} -> ${window.scrollY}`);
  $("#searchbtn").click(); await wait(40);
  t("X8d", "search pins the page behind too", document.documentElement.classList.contains("locked"));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await wait(40);
  t("X8e", "and releases it on close", !document.documentElement.classList.contains("locked"));
  window.scrollTo(0, 0);

  // Y: second-pass fixes (design and code review)
  await toFood();
  const inCard = (id) => { const c = $(id); if (!c) return true; const t = c.querySelector("table"); if (!t) return true; const cs = getComputedStyle(c); return t.getBoundingClientRect().right <= c.getBoundingClientRect().right - parseFloat(cs.paddingRight) + 0.5; };
  t("Y1a", "every table fits inside its card", ["#mealcard", "#drinkcard", "#repcard"].every(inCard));
  const gx = (id) => { const g = $(id + " tbody td.gs"); return g ? Math.round(g.getBoundingClientRect().left) : null; };
  t("Y1b", "the group divider sits at the same place in both paired tables", gx("#mealcard") !== null && gx("#mealcard") === gx("#drinkcard"), gx("#mealcard") + " vs " + gx("#drinkcard"));
  const up = $("#repcard small.chg.up"), down = $("#repcard small.chg.down"), overC = getComputedStyle(document.body).getPropertyValue("--over");
  const probe = document.createElement("span"); probe.className = "up"; document.body.appendChild(probe); const upColour = getComputedStyle(probe).color; probe.remove();
  t("Y2", "▲ in Repeat places uses the same colour as the legend's ▲", !up || getComputedStyle(up).color === upColour, up && getComputedStyle(up).color + " vs " + upColour);
  const legTag = $("#drinkcard .tnotes .who") || $("#repcard .tnotes .who");
  t("Y3", "name tags have no shape dot (a filled circle means a meal)", !$$("#main .who i").length && (!legTag || !legTag.querySelector("i")));
  // tap on the docked tip closes it and doesn't reach what's underneath
  const col0 = $(".stack .col"); tapEl(col0); await wait(30);
  const tipEl = $("#tip"); tapEl(tipEl); await wait(30);
  t("Y4", "tapping the docked tip closes it", !tipEl.classList.contains("show"));
  // each tab keeps its own scroll; tapping the current tab goes to its top
  const landed = async (y) => { for (let i = 0; i < 60 && Math.abs(window.scrollY - y) > 1; i++) await wait(10); };
  await toLog(); window.scrollTo(0, 600); await landed(600);
  $('[data-tab="summary"]').click(); await wait(120); const sumY = window.scrollY;
  $('[data-tab="log"]').click(); await landed(600);
  t("Y5a", "switching tabs returns to where you were in each tab", Math.abs(window.scrollY - 600) < 2 && sumY !== 600, window.scrollY + " / summary at " + sumY);
  $('[data-tab="log"]').click(); await wait(700);
  t("Y5b", "tapping the tab you're on scrolls it to the top", window.scrollY < 2, String(window.scrollY));
  // keyboard: a tip pinned with Enter closes when focus leaves the chart
  await toFood();
  const col1 = $(".stack .col"); col1.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true })); col1.focus(); await wait(60);
  col1.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  for (let i = 0; i < 40 && !$("#tip").classList.contains("show"); i++) await wait(10);
  const pinnedNow = $("#tip").classList.contains("show");
  col1.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true })); $(".mstep button:not([disabled])").focus();
  for (let i = 0; i < 40 && $("#tip").classList.contains("show"); i++) await wait(10);
  t("Y6", "a keyboard-pinned tip closes when focus leaves the chart", pinnedNow && !$("#tip").classList.contains("show"));
  // the trend fits its card at 1x
  $('.legend .li[data-trend="f:coffee"]').click(); await wait(120);
  const tsc = $(".trend-scroll"), tsv = $(".trend-svg");
  t("Y7", "at 1× the trend fits the card exactly (no sideways scroll)", +tsv.getAttribute("width") <= tsc.clientWidth && !tsc.classList.contains("scrolls"), tsv.getAttribute("width") + " vs " + tsc.clientWidth);
  $('[data-act="trendclose"]').click(); await wait(40);

  // ---------- v7 ----------
  const mon = (k) => new Date(k + "-01T00:00").toLocaleString("en", { month: "long" });
  const grpOf = (x) => rawGrp(x), visitsIn = (k, g) => allE().filter((x) => x.d.startsWith(k) && x.c === "fnb" && grpOf(x) === g).length;
  await toFood(); $("#prev").click(); await wait(60); // last month, a finished month
  const rc7 = $("#reportcard"), pym2 = (() => { const d2 = new Date(pym + "-01T00:00"); d2.setMonth(d2.getMonth() - 1); return d2.getFullYear() + "-" + String(d2.getMonth() + 1).padStart(2, "0"); })();
  t("Z1a", "a finished month's report compares with the month before", rc7 && rc7.querySelector("h2").textContent.startsWith(mon(pym) + " vs " + mon(pym2)), rc7 && rc7.querySelector("h2").textContent);
  const evRow = rc7.querySelector('.rp-row[data-key="f:everyday"]'), dn = visitsIn(pym, "f:everyday") - visitsIn(pym2, "f:everyday");
  t("Z1b", "“Everyday” meals lead, and the visit change matches the data", evRow && rc7.querySelector(".rp-row") === evRow && (evRow.textContent.includes("(" + (dn < 0 ? "−" : "+") + Math.abs(dn) + ")") || /Maintained/.test(evRow.querySelector(".rp-m").textContent)), evRow && evRow.querySelector(".rp-m").textContent + " vs " + dn);
  t("Z1c", "each row gives visits, spend and share, on their own lines", [...rc7.querySelectorAll(".rp-list > .rp-row:not(.rp-other)")].every((r) => [...r.querySelectorAll(".rp-k")].slice(0, 3).map((k) => k.textContent).join() === "Visits,Spend,Share of F&B"));
  t("Z1d", "small changes read “Maintained” in the calm style", rc7.querySelectorAll(".kept").length > 0);
  t("Z1e", "Supermarket has the same lines, in Visits", /Supermarket/.test(rc7.textContent) && [...rc7.querySelectorAll(".rp-other .rp-k")].map((x) => x.textContent).join() === "Visits,Spend,Share of total monthly spend", rc7.querySelector(".rp-other") && rc7.querySelector(".rp-other").textContent);
  t("Z1f", "no word 'unusual' any more, and nothing is folded away", !/unusual/i.test(rc7.textContent) && !rc7.querySelector("details"));
  $("#next").click(); await wait(60); // this month
  const rcNow = $("#reportcard");
  t("Z2a", "this month: shares for every group with spending", rcNow && /so far/.test(rcNow.querySelector("h2").textContent) && rcNow.querySelectorAll(".rp-shares li").length >= 5);
  t("Z2b", "this month: visits and spend only appear as alerts", rcNow && !rcNow.querySelector(".rp-row") && (rcNow.querySelector(".rp-alerts") || rcNow.querySelector(".rp-calm")));
  // budget card: a finished month leads with what was spent; risk colours on the bar
  $("#prev").click(); await wait(40);
  t("Z3a", "a finished month shows “Spent in …” as the big number", $(".ticket .eyebrow").textContent.startsWith("Spent in "));
  $("#next").click(); await wait(40);
  t("Z3b", "this month still shows what's left", $(".ticket .eyebrow").textContent.startsWith("Left in "));
  const leftNow = money($(".ticket .big").textContent);
  const riskDoc = JSON.parse(JSON.stringify(month(ym)));
  const addSpend = async (a, id) => { const d3 = JSON.parse(JSON.stringify(month(ym))); d3.entries.push({ id, d: ym + "-05", n: "Risk test", a, c: "fnb", w: "both", vt: null, t: "lunch" }); F.push("months/" + ym, d3); await wait(60); };
  await addSpend(+(leftNow - 70).toFixed(2), "risk1");
  t("Z3c", "under $100 left: amber bar and words", $(".bar .fill").classList.contains("r1") && /Under \$100 left/.test($(".ticket").textContent));
  F.push("months/" + ym, riskDoc); await wait(60); await addSpend(+(leftNow - 30).toFixed(2), "risk2");
  t("Z3d", "under $50 left: orange bar", $(".bar .fill").classList.contains("r2") && /Under \$50 left/.test($(".ticket").textContent));
  F.push("months/" + ym, riskDoc); await wait(60); await addSpend(+(leftNow + 20).toFixed(2), "risk3");
  t("Z3e", "over budget: red bar", $(".bar .fill").classList.contains("over") && /Over budget/.test($(".ticket").textContent));
  F.push("months/" + ym, riskDoc); await wait(60);
  // repeat visits: items without a place count too; everyday meals never
  const rvRows = $$("#repcard tbody tr").map((r) => r.querySelector(".nm").firstChild.textContent);
  t("Z4a", "Repeat visits lists repeated items, not only places", rvRows.length > 0 && $$("#repcard tbody tr").length > 0, rvRows.join(", "));
  t("Z4b", "no “everyday” meal appears in Repeat visits", !rvRows.some((n) => /^(Lunch|Dinner|Breakfast|Brunch)$/i.test(n)));
  t("Z4c", "the legend's name tag is generic (no name, no numbers)", !$("#repcard .tnotes") || !/Alex|Sam|\d/.test(($("#repcard .tnotes .who") || { textContent: "" }).textContent));
  // credit card payment
  await toLog(); await open(); $('[data-f-type="lunch"]').click(); setVal("#f-amt", "12.3");
  t("Z5a", "payment choices: Cash / Mobile, Credit card, then vouchers", $('[data-f-pay=""]').textContent === "Cash / Mobile" && $('[data-f-pay="@credit"]').textContent === "Credit card");
  $('[data-f-pay="@credit"]').click(); await wait(10); await save(); const cc = last(ym);
  t("Z5b", "a credit card log is saved and tagged in its own colour", cc.pay === "credit" && !cc.vt && !!$('.entry[data-edit="' + cc.id + '"] .tag.cc'), JSON.stringify(cc));
  $('.entry[data-edit="' + cc.id + '"]').click(); await wait(40);
  t("Z5c", "editing it shows Credit card selected", $('[data-f-pay="@credit"]').getAttribute("aria-pressed") === "true");
  $('[data-f-pay=""]').click(); await wait(10); await save();
  t("Z5d", "switching back to Cash / Mobile clears it", !("pay" in month(ym).entries.find((x) => x.id === cc.id)));
  // person filter in the Log
  $('[data-act="ftoggle"]').getAttribute("aria-expanded") !== "true" && $('[data-act="ftoggle"]').click(); await wait(20);
  $('[data-fwho="alex"]').click(); await wait(30);
  const shown = $$("#main .day .entry");
  t("Z6a", "Who: Alex shows only Alex's logs", shown.length > 0 && shown.every((r) => (r.querySelector(".ptag") || {}).textContent === "Alex"), shown.length + " rows");
  $('.logbar [data-fwho]').click(); await wait(30);
  t("Z6b", "tapping the active person chip shows everyone again", !$(".logbar [data-fwho]") && $$("#main .day .entry").length > shown.length);
  $('[data-act="ftoggle"]').getAttribute("aria-expanded") === "true" && $('[data-act="ftoggle"]').click(); await wait(20);

  // D13 every month write from this session carried the schema marker
  t("D13", "all month writes at schema 46", F.writes.filter((w) => w.path.startsWith("months/")).every((w) => w.body.schema === 46));
  // D14 no NaN / undefined anywhere on screen
  $('[data-tab="summary"]').click(); await wait(40);
  const txt = document.body.innerText;
  t("D14", "no NaN or undefined rendered", !/NaN|undefined/.test(txt), (txt.match(/.{20}(NaN|undefined).{20}/) || [""])[0]);
  $('[data-tab="log"]').click();
  return JSON.stringify({ total: R.length, passed: R.filter((r) => r.pass).length, failed: R.filter((r) => !r.pass) });
})();
