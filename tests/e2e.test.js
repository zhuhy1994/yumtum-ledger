// End-to-end regressions from the pre-launch audit: bugs that only show across features, entry types, phones or real taps.
// Runs with real touch input (node .audit/run.mjs e2e), on made-up data as of 1 Nov 2026.
(async () => {
  const F = window.__fake, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = []; const t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const pendingNow = () => { try { return Object.keys(JSON.parse(localStorage.getItem("yumtum-pending-v8") || "{}")).length; } catch (e) { return 0; } };
  const settle = async () => { await wait(120); for (let i = 0; i < 400 && (pendingNow() || Object.values(F.inflight).some((n) => n > 0)); i++) await wait(10); await wait(40); };
  const weeks = () => F.docs["config/weeks"].list, wk = (n) => weeks().find((w) => w.name === n);
  const ents = (ym) => (F.docs["months/" + ym] || { entries: [] }).entries, byId = (ym, id) => ents(ym).find((e) => e.id === id);
  const yes = async () => { await wait(40); ($('#wk-ask [data-ask="1"]') || $('.confirm [data-c="1"]')).click(); await settle(); };
  const close = async () => { $('[data-act="close"]').click(); await wait(40); const d = $('.confirm [data-c="1"]'); if (d) d.click(); await wait(320); };
  const goMonth = async (label) => { const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], v = (l) => { const [m, y] = l.split(" "); return +y * 12 + M.indexOf(m); }; for (let i = 0; i < 14 && $("#mlabel").textContent !== label; i++) { $(v(label) < v($("#mlabel").textContent) ? "#prev" : "#next").click(); await wait(40); } };
  const pick = (re) => $$("[data-week]").find((b) => re.test(b.textContent));
  const openWeek = async (re) => { pick(re).click(); await wait(60); $('[data-act="editweek"]').click(); await wait(100); };
  const remote = async (path, fn) => { const d = JSON.parse(JSON.stringify(F.docs[path])); fn(d); F.push(path, d); await wait(120); };
  const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const realTap = async (el) => { await __touch([centre(el)], 0); await wait(60); };
  const newWeek2 = async () => { await goMonth("November 2026"); $("[data-week='']").click(); await wait(40); $$('[data-act="newweek"]')[0].click(); await wait(80); $("#wsheet").requestSubmit(); await settle(); $("[data-week='']").click(); await wait(40); };
  await wait(700);
  $('[data-tab="log"]').click(); await wait(60);

  // ---- the keyboard's cushion never stays on the page behind a sheet (it left ~435 pt of blank space under every list)
  $("#fab").click(); await wait(350); const kbf = $("#f-rm"); kbf.focus(); await wait(450); kbf.blur(); await wait(200);
  await close();
  t("K0", "after typing in a sheet, the page behind has no extra space at the bottom", !document.body.style.paddingBottom, document.body.style.paddingBottom);

  // ---- entries with no week of their own are never moved by a guess (a loose Friends entry)
  await goMonth("June 2026");
  const loose = ents("2026-06").find((e) => e.c === "social" && !e.wk), looseD = loose.d;
  $(`.entry[data-edit="${loose.id}"]`).click(); await wait(120);
  setVal("#f-rm", "note"); $("#sheet").requestSubmit(); await settle();
  t("L1", "editing a remark on a loose by-week entry keeps its date and no week", byId("2026-06", loose.id) && byId("2026-06", loose.id).d === looseD && !byId("2026-06", loose.id).wk && byId("2026-06", loose.id).rm === "note", byId("2026-06", loose.id));
  await goMonth("November 2026");

  // ---- a deleted week's by-week entries can rejoin the week shown
  await goMonth("October 2026");
  await openWeek(/Week 5/); $('[data-act="wkdel"]').click(); await yes();
  const orphan = ents("2026-10").find((e) => e.wk && !weeks().some((w) => w.id === e.wk));
  $(`.entry[data-edit="${orphan.id}"]`).click(); await wait(120);
  const noPick = !$('#f-weekpick [aria-pressed="true"]');
  t("B1", "a No-week entry starts with no week guessed, and says what happens", noPick && /Pick a week/.test($("#f-week").textContent), $("#f-week").textContent);
  $$("#f-weekpick [data-f-wk]").pop().click(); await wait(40); $("#sheet").requestSubmit(); await settle();
  const joined = byId(orphan.d.slice(0, 7), orphan.id) || ents("2026-10").find((e) => e.id === orphan.id);
  t("B2", "picking a week attaches it", weeks().some((w) => w.id === joined.wk), joined);
  await goMonth("November 2026");

  // ---- moving dates
  await newWeek2();
  await openWeek(/Week 1\b/);
  $('[data-wkrm="2026-11-08"]').click(); await wait(60);
  t("M1", "no move arrows while the sheet has unsaved date changes (a move saves at once)", !$("[data-wkmove]"));
  await close();
  const w2 = "November Week 2";
  await openWeek(/Week 1\b/);
  $('[data-wkmove="2026-11-08"]').click(); await yes();
  await remote("config/weeks", (d) => { d.list.find((w) => w.name === w2).days.push("2026-11-16"); });
  $(".toast [data-act='undo']").click(); await settle();
  t("M2", "Undo moves only that date back: the other phone's addition stays", wk(w2).days.includes("2026-11-16") && !wk(w2).days.includes("2026-11-08") && wk("November Week 1").days.includes("2026-11-08"), wk(w2).days);
  await close();
  await openWeek(/Week 1\b/);
  $('[data-wkmove="2026-11-08"]').click(); await yes();
  await remote("config/weeks", (d) => { d.list = d.list.filter((w) => w.name !== w2); });
  const errs0 = window.__errs = []; addEventListener("error", (e) => errs0.push(e.message));
  $(".toast [data-act='undo']").click(); await wait(80);
  t("M3", "Undo after the other phone deleted the week: says so, no crash", !errs0.length && /can't be undone/.test($(".toast").textContent), [errs0, $(".toast") && $(".toast").textContent]);
  await close();
  await remote("config/weeks", (d) => { d.list.find((w) => w.name === "November Week 1").days = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-07", "2026-11-08"]; });
  $("[data-week='']").click(); await wait(40);
  await newWeek2();

  // ---- a stale week sheet can't bring back a date the other phone moved
  await openWeek(/Week 1\b/); setVal("#wk-name", "Renamed");
  await remote("config/weeks", (d) => { const a = d.list.find((w) => w.name === "November Week 1"), b = d.list.find((w) => w.name === w2); a.days = a.days.filter((x) => x !== "2026-11-08"); b.days = ["2026-11-08", ...b.days]; });
  $("#wsheet").requestSubmit(); await settle();
  const dup = weeks().flatMap((w) => w.days).filter((d, i, a) => a.indexOf(d) !== i);
  t("S1", "saving a stale sheet doesn't duplicate a date across weeks", !dup.length && wk("Renamed") && !wk("Renamed").days.includes("2026-11-08"), dup);
  await remote("config/weeks", (d) => { d.list.find((w) => w.name === "Renamed").name = "November Week 1"; });
  $("[data-week='']").click(); await wait(40);

  // ---- a day left out of the weeks stays out
  const nextFree = () => { const last = weeks().flatMap((w) => w.days).filter((d) => d.startsWith("2026-11")).sort().pop(); const x = new Date(last + "T12:00:00"); x.setDate(x.getDate() + 1); return x.toISOString().slice(0, 10); };
  const freeD = nextFree();
  $("#fab").click(); await wait(120); setVal("#f-amt", "6"); $('[data-f-type="lunch"]').click(); await wait(20); setVal("#f-date", freeD); $("#f-date").dispatchEvent(new Event("change", { bubbles: true })); await wait(20);
  $("#f-addweek").click(); await wait(20); $("#sheet").requestSubmit(); await settle();
  const out = ents("2026-11").find((e) => e.d === freeD && e.a === 6);
  await wait(50); $(`.entry[data-edit="${out.id}"]`).click(); await wait(120);
  t("D1", "editing it: the Add-to-week box starts unticked", $("#f-addweek") && !$("#f-addweek").checked);
  setVal("#f-rm", "x"); $("#sheet").requestSubmit(); await settle();
  t("D2", "…and saving doesn't pull the day into a week", !weeks().some((w) => w.days.includes(freeD)));

  // ---- old-style names and interleaving
  await remote("config/weeks", (d) => { d.list.find((w) => w.name === w2).name = "Sam week"; });
  t("N1", "a week named by a person isn't cut to 'week'", $$("[data-week] .wn").some((n) => /Sam week/.test(n.textContent)), $$("[data-week] .wn").map((n) => n.textContent));
  await remote("config/weeks", (d) => { d.list.find((w) => w.name === "Sam week").name = w2; });
  await goMonth("September 2026");
  $$('[data-act="newweek"]')[0].click(); await wait(80);
  t("N2", "a new week never prefills inside another week's gap", !$("[data-wkrm]"), $$("[data-wkrm]").map((b) => b.dataset.wkrm));
  await close();
  await goMonth("November 2026");

  // ---- two phones on one expense
  const e1 = ents("2026-11").find((e) => e.a === 6);
  $(`.entry[data-edit="${e1.id}"]`).click(); await wait(120); setVal("#f-rm", "mine");
  await remote("months/2026-11", (d) => { d.entries.find((x) => x.id === e1.id).a = 99; });
  $("#sheet").requestSubmit(); await settle();
  t("P1", "editing a remark keeps the amount the other phone changed meanwhile", byId("2026-11", e1.id).a === 99 && byId("2026-11", e1.id).rm === "mine", byId("2026-11", e1.id));
  $(`.entry[data-edit="${e1.id}"]`).click(); await wait(120); setVal("#f-rm", "again");
  await remote("months/2026-11", (d) => { d.entries = d.entries.filter((x) => x.id !== e1.id); });
  $("#sheet").requestSubmit(); await wait(60);
  t("P2", "the other phone deleted it: Save warns first, doesn't bring it back", !byId("2026-11", e1.id) && /deleted this expense/.test($(".toast").textContent), $(".toast").textContent);
  $('[data-act="delete"]').click(); await yes();
  t("P3", "Delete after the other phone deleted it just closes", !$("#sheet"));

  // ---- search follows the data
  $("#searchbtn").click(); await wait(100); setVal("#sq", "coffee"); await wait(200);
  const rows0 = $$("#sres .entry").length, first = $("#sres .entry").dataset.edit, ym0 = Object.keys(F.docs).filter((k) => k.startsWith("months/")).find((k) => F.docs[k].entries.some((x) => x.id === first));
  await remote(ym0, (d) => { d.entries = d.entries.filter((x) => x.id !== first); }); await wait(120);
  t("Q1", "a result the other phone deleted leaves the list", !$(`#sres .entry[data-edit="${first}"]`) && $$("#sres .entry").length === rows0 - 1, [rows0, $$("#sres .entry").length]);
  const sb = $(".sp-body"); sb.scrollTop = 1500; await wait(20); setVal("#sq", "coffe"); await wait(120);
  t("Q2", "new words start at the top of the results", sb.scrollTop === 0, sb.scrollTop);
  $('[data-act="sclose"]').click(); await wait(350);

  // ---- real double taps (Chrome only: the simulator run has no way to send real touches)
  if (window.__touch) {
  const nov = () => ents("2026-11").length;
  $("#fab").click(); await wait(400); setVal("#f-amt", "1.5"); $('[data-f-type="lunch"]').click(); await wait(650); // (past the chip's hold-in-place timers; a real finger cancels them)
  const save = $('#sheet button[type="submit"]'); save.scrollIntoView({ block: "center" }); await wait(350);
  const c = centre(save), n0 = nov();
  await __touch([c], 0); await wait(50); await __touch([c], 0); await wait(420); await settle();
  t("G1", "double-tapping Save: one entry, and no new sheet opens underneath", nov() === n0 + 1 && !$("#sheet"), [n0, nov(), !!$("#sheet")]);
  // V14.5: the same on a slow phone, busy for 0.4 s after the first tap: the second was still made right after the first
  $("#fab").click(); await wait(400); setVal("#f-amt", "1.55"); $('[data-f-type="lunch"]').click(); await wait(650);
  const saveB = $('#sheet button[type="submit"]'); saveB.scrollIntoView({ block: "center" }); await wait(350);
  const cB = centre(saveB), nB = nov(), busy = () => setTimeout(() => { const end = performance.now() + 400; while (performance.now() < end) { /* busy */ } }, 0);
  document.addEventListener("submit", busy, { once: true, capture: true });
  await __double(cB[0], cB[1], 90); await wait(900); await settle();
  t("G1b", "double-tapping Save on a slow phone: one entry, and nothing opens underneath", nov() === nB + 1 && !$("#sheet"), [nB, nov(), !!$("#sheet")]);
  if ($("#sheet")) { $('#sheetroot [aria-label="Close"]').click(); await wait(500); }
  // V14.6 (written before the fix; found by the independent iPhone tests): an impatient second tap, 0.45 s after the first. Save sits
  // right over the +, so the tap opened an empty form, and the saved expense looked lost
  $("#fab").click(); await wait(400); setVal("#f-amt", "1.57"); $('[data-f-type="lunch"]').click(); await wait(650);
  const plus = $("#fab").getBoundingClientRect(), nC = nov(), at = [plus.left + plus.width / 2, plus.top + plus.height / 2], under = document.elementFromPoint(at[0], at[1]);
  t("G1c0", "Save is where the + will be", !!under && !!under.closest('#sheet button[type="submit"]'), under && under.outerHTML.slice(0, 80));
  await __double(at[0], at[1], 450); await wait(700); await settle();
  t("G1c", "tapping Save again 0.45 s later: one entry, no empty form, and the message is still there", nov() === nC + 1 && !$("#sheet") && !!$("#toastroot .toast"), [nC, nov(), !!$("#sheet"), !!$("#toastroot .toast")]);
  if ($("#sheet")) { $('#sheetroot [aria-label="Close"]').click(); await wait(500); }
  await __touch([at], 0); await wait(400);
  t("G1d", "and a moment later the + opens a new form as usual", !!$("#sheet"), !!$("#sheet"));
  if ($("#sheet")) { $('#sheetroot [aria-label="Close"]').click(); await wait(700); }
  // the other side of G1c: someone who means it, and taps + half a second after the form has closed, gets a new form and a second entry.
  // (The independent Android tests tap it 0.54 to 0.57 s after, at a person's pace. A first try at 0.6 s swallowed those taps.)
  $("#fab").click(); await wait(400); setVal("#f-amt", "1.58"); $('[data-f-type="lunch"]').click(); await wait(650);
  const nE = nov(); await __double(at[0], at[1], 570); await wait(450);
  const again = !!$("#sheet") && $("#f-amt").value === ""; if ($("#sheet")) { setVal("#f-amt", "1.59"); $('[data-f-type="dinner"]').click(); await wait(650); }
  await __touch([at], 0); await wait(700); await settle();
  t("G1e", "Save, + just over half a second later, Save again: two entries, one after the other", again && nov() === nE + 2 && !$("#sheet"), [again, nE, nov(), !!$("#sheet")]);
  if ($("#sheet")) { $('#sheetroot [aria-label="Close"]').click(); await wait(700); }
  $("#fab").click(); await wait(400); setVal("#f-amt", "1.6"); $('[data-f-type="lunch"]').click(); await wait(650);
  const more = $('[data-act="saveadd"]'); more.scrollIntoView({ block: "center" }); await wait(350);
  const c2 = centre(more), who0 = (() => $('[data-f-who][aria-pressed="true"]').dataset.fWho)();
  await __touch([c2], 0); await wait(50); await __touch([c2], 0); await wait(420);
  t("G2", "double-tapping Save & add another doesn't change the next sheet's choices", $('[data-f-who][aria-pressed="true"]').dataset.fWho === who0, $('[data-f-who][aria-pressed="true"]').dataset.fWho);
  const tm = $(".toast");
  t("G3", "over a form, a plain message stays clear of the fields and takes no taps", tm && getComputedStyle(tm).pointerEvents === "none" && tm.getBoundingClientRect().top < 120, tm && tm.getBoundingClientRect().top);
  await close(); await settle();
  }

  // ---- a bubble belongs to the list
  $("#fab").click(); await wait(400); setVal("#f-amt", "1.7"); $('[data-f-type="dinner"]').click(); await wait(30); $("#sheet").requestSubmit(); await wait(450);
  t("K1", "after adding, the bubble can be tapped", !!$(".toast [data-act='toastgo']"));
  $("#fab").click(); await wait(100);
  t("K2", "opening a form removes it, so it can't change the month behind the form", !$(".toast [data-act='toastgo']"));
  await close();

  // ---- Undo of a deleted week from another month; names can't go blank; style follows the name
  await openWeek(/Week 1\b/); $('[data-act="wkdel"]').click(); await yes();
  $("#prev").click(); await wait(60); $(".toast [data-act='undo']").click(); await settle();
  t("U1", "Undo shows the restored week's own month", $("#mlabel").textContent === "November 2026", $("#mlabel").textContent);
  $("[data-week='']").click(); await wait(40);
  $('[data-tab="settings"]').click(); await wait(120); $('[data-setpage="people"]').click(); await wait(60);
  const pn = $("[data-p-name]"), was = pn.value; pn.focus(); setVal("[data-p-name]", ""); await wait(650);
  t("E1", "a person's name is never saved blank", F.docs["config/settings"].people.every((p) => p.name.trim()), F.docs["config/settings"].people.map((p) => p.name));
  pn.dispatchEvent(new Event("change", { bubbles: true })); pn.blur(); await wait(60);
  t("E2", "leaving the field brings the name back, and says why", pn.value === was && /can't be blank/.test(($(".toast") || {}).textContent || ""), pn.value);
  $(".backlink").click(); await wait(40);
  $('[data-tab="log"]').click(); await wait(80);
  $("#fab").click(); await wait(400); $('[data-f-type="drinks"]').click(); await wait(30); $("#f-venue").focus(); setVal("#f-venue", "Flint Coffee"); await wait(30);
  const hadSub = !!$('[data-f-sub="coffee"][aria-pressed="true"]');
  $("#f-venue").parentNode.querySelector(".clr").click(); await wait(30);
  t("V1", "clearing the name clears the style it brought", hadSub && !$('[data-f-sub="coffee"][aria-pressed="true"]'), hadSub);
  await close();
  // ---- money: figures agree whatever the entry type
  await goMonth("October 2026");
  $('[data-tab="summary"]').click(); await wait(150);
  const tabs = $$('[data-act="sumtab"]'); const budgetTab = tabs.find((b) => /budget/i.test(b.textContent)); if (budgetTab) { budgetTab.click(); await wait(120); }
  const card = $$("#main .card").find((c) => /By person/.test(c.textContent));
  const counted = (F.docs["months/2026-10"].entries.filter((e) => e.c === "fnb" || e.c === "grocery").reduce((a, e) => a + Math.round(e.a * 100), 0)) / 100;
  const ppl = card ? [...card.querySelectorAll(".num")].map((x) => +x.textContent.replace(/[^0-9.]/g, "")).filter((x) => x).reduce((a, b) => a + Math.round(b * 100), 0) / 100 : -1;
  t("C1", "By person adds up to what's counted", Math.abs(ppl - counted) < 0.01, [ppl, counted]);
  $('[data-tab="log"]').click(); await wait(100);
  await remote("months/2026-10", (d) => { d.entries.push({ id: "trip1", d: "2026-10-13", n: "Seaside trip", a: 420.5, c: "travel", w: "both", vt: null, o: 99 }); });
  const dh = $('.day[data-day="2026-10-13"] .dayhead');
  const cdayA = F.docs["months/2026-10"].entries.filter((e) => e.d === "2026-10-13" && e.c === "fnb" && !e.wk).reduce((a, e) => a + Math.round(e.a * 100), 0) / 100;
  t("C2", "a day's corner total is what counts, and names the rest", dh.querySelector(".num").textContent.includes(cdayA.toFixed(2)) && /\$420\.50 not counted/.test(dh.textContent), dh.textContent);
  $('.entry[data-edit="trip1"]').click(); await wait(120);
  $('[data-f-cat="fnb"]').click(); await wait(40);
  t("C3", "a Travel entry keeps its Travel chip after another category is tapped", !!$('[data-f-cat="travel"]'));
  await close();
  await goMonth("November 2026");
  // the Add-to-week button offers the counted category first
  const lastW = wk("November Week 1");
  await remote("months/2026-11", (d) => { d.entries.push({ id: "fr1", d: lastW.days[lastW.days.length - 1], n: "Friends", a: 15, c: "social", w: "both", vt: null, wk: lastW.id, o: 90 }, { id: "sm1", d: lastW.days[lastW.days.length - 1], n: "Supermarket", a: 40, c: "grocery", w: "both", vt: null, wk: lastW.id, o: 91 }); });
  t("C4", "+ Add to Week opens on the counted category", $$(".addwk").find((b) => b.dataset.addwk === lastW.id).dataset.addcat === "grocery");
  // leaving a by-week category doesn't keep a date ahead of today
  $('.entry[data-edit="sm1"]').click(); await wait(120); $('[data-f-cat="fnb"]').click(); await wait(40);
  t("C5", "Supermarket changed to F&B: the date comes back to today", $("#f-date").value === "2026-11-01", $("#f-date").value);
  await close();
  // vouchers
  const set0 = JSON.parse(JSON.stringify(F.docs["config/settings"]));
  set0.vouchers.push({ id: "vt1", name: "TESTV", total: 50, created: "2026-11-01", spent: [] }); F.push("config/settings", set0); await wait(150);
  await remote("months/2026-11", (d) => { d.entries.push({ id: "vp1", d: "2026-11-01", n: "Lunch", a: 50, c: "fnb", t: "lunch", w: "both", vt: "vt1", o: 92 }, { id: "vp2", d: "2026-11-01", n: "Dinner", a: 50, c: "fnb", t: "dinner", w: "both", vt: "vt1", o: 93 }); });
  $('.entry[data-edit="vp1"]').click(); await wait(120); setVal("#f-rm", "ok"); await wait(20);
  t("V2", "a voucher over its balance never blocks editing a remark", !$("#f-vwarn").textContent, $("#f-vwarn").textContent);
  setVal("#f-amt", "60"); await wait(20);
  t("V3", "…but spending more on it does warn", /only has/.test($("#f-vwarn").textContent));
  setVal("#f-amt", "50"); setVal("#f-date", "2026-10-30"); await wait(20);
  t("V4", "a date before the voucher starts is stopped in the sheet", /starts on/.test($("#f-vwarn").textContent), $("#f-vwarn").textContent);
  await close();
  t("V5", "the balance pill shows how far over", /\$50\.00 over/.test($("#budget").textContent), $("#budget .foot") && $("#budget .foot").textContent);
  // a filter that hides everything says so
  const f0 = $("[data-act=ftoggle]"); if (f0) { f0.click(); await wait(50); const anyCat = $$("[data-cat]").find((b) => b.dataset.cat !== "all" && b.dataset.cat.startsWith("f:")); anyCat.click(); await wait(60); }
  await goMonth("December 2026"); await wait(40);
  $("#prev").click(); await wait(40);
  $('[data-cat="all"]').click(); await wait(40);
  // ---- V10: Summary, on October vs September
  await goMonth("October 2026"); $("[data-week='']").click(); await wait(40);
  $('[data-tab="summary"]').click(); await wait(200);
  const tab = (re) => $$('[data-act="sumtab"]').find((b) => re.test(b.textContent));
  tab(/Food/).click(); await wait(200);
  const rc = $("#reportcard"), row = (re) => $$("#reportcard .rp-row").find((x) => re.test(x.querySelector(".rp-name").textContent));
  const keysOf = (x) => [...x.querySelectorAll(".rp-k")].map((k) => k.textContent).join();
  t("V10a", "a tile beside the title says the days logged; no line of its own, no visit total", /31 days logged\s*vs 22 days logged/.test($("#reportcard .rp-head .rp-tile").textContent) && !$("#reportcard .rp-days") && !/\d+ visits/.test($("#reportcard h2").textContent), $("#reportcard .rp-head").textContent);
  t("V10b", "every group is shown, nothing to open", !rc.querySelector("details") && $$("#reportcard .rp-row").length === 9, $$("#reportcard .rp-row").length);
  const whoTxt = () => row(/^.Everyday/).querySelector(".rp-who").textContent;
  t("V10c", "Everyday: an average per person, in their name tag; under $10 a $2 move is Maintained", row(/^.Everyday/).querySelectorAll(".rw .ptag").length === 3 && /Both.*\$12\.23.*Maintained/s.test(whoTxt()) && /Alex.*\$6\.68.*Maintained/s.test(whoTxt()), whoTxt());
  t("V10d", "impromptu groups have no average", [/Bites/, /Other drinks/, /Desserts/, /Bakery/].every((re) => keysOf(row(re)) === "Visits,Spend,Share of F&B"), keysOf(row(/Bites/)));
  t("V10e", "other groups keep theirs", /Avg per visit/.test(keysOf(row(/Coffee/))) && /Avg per visit/.test(keysOf(row(/Non-everyday/))));
  t("V10f", "a thin base names its month, with no arrow or percentage", /Few visits in Sep/.test(row(/Desserts/).textContent) && !/200%/.test(row(/Desserts/).textContent) && /Little spend in Sep/.test(row(/Other drinks/).textContent) && !/399%/.test(row(/Other drinks/).textContent), row(/Desserts/).textContent);
  t("V10g", "two separate alerts, either one alone", row(/Specialty/).querySelectorAll(".rp-badge").length === 2 && /More visits · 1\.8×/.test(row(/Specialty/).textContent) && /More spend · 1\.7×/.test(row(/Specialty/).textContent) && row(/Non-everyday/).querySelectorAll(".rp-badge").length === 1, row(/Specialty/).textContent);
  t("V10h", "adjusted for days logged: no alert for Everyday (1.43× raw on 1.41× the days)", !row(/^.Everyday/).querySelector(".rp-badge"));
  t("V10h2", "under a $10 base, the spend bubble shows money", /More spend · \+\$26/.test(row(/Other drinks/).textContent), row(/Other drinks/).textContent);
  const legendTxt = $("#reportcard .tnotes").textContent;
  t("V10h3", "the legend uses the generic n×, never a real figure, and no 'per logged day'", /n×/.test(legendTxt) && !/\b\d\.\d×\s*\S*\s*n×/.test(legendTxt) && !/1\.[78]×/.test(legendTxt) && !/per (logged )?day/i.test(rc.textContent) && /adjusted for days logged/.test(legendTxt), legendTxt);
  const up = $("#reportcard .dl.up");
  t("V10i", "arrow and word in one colour, red up, green down", up && /▲ up/.test(up.textContent) && $("#reportcard .dl.down") && getComputedStyle(up).color !== getComputedStyle($("#reportcard .dl.down")).color);
  t("V10j", "from → to uses just the arrow", /58%\s*▼\s*45%/.test(row(/^.Everyday/).textContent) && !/→/.test(rc.textContent), row(/^.Everyday/).textContent);
  const sp = $("#reportcard .rp-other");
  t("V10k", "Supermarket: no 'not F&B', spend alert only, share of total monthly spend", !/not F&B/.test(sp.textContent) && !/More visits|Fewer visits/.test(sp.textContent) && /Share of total monthly spend\s*6%/.test(sp.textContent), sp.textContent);
  const li = (re) => $$("#splitcard .legend .li").find((x) => re.test(x.textContent));
  t("V10l", "donut rows: arrow beside the share, arrow under the amount", /45% of F&B\s*▼ 13 pts/.test(li(/^.*Everyday/).textContent.replace(/\s+/g, " ")) && /▲ 55%/.test(li(/Everyday/).querySelector(".la").textContent) && !/Maintained/.test($("#splitcard").textContent), li(/Everyday/).textContent);
  t("V10m", "a share that held has no arrow", !li(/Bites/).querySelector(".ls .dl"), li(/Bites/).textContent);
  t("V10n", "the tables: arrows on average and total spend, none on visits", $$("#mealcard td.pr small.chg").length > 0 && $$("#drinkcard td.pr small.chg").length > 0 && !$$("#mealcard td.cnt small.chg, #drinkcard td.cnt small.chg").length);
  const reps = $$("#repcard small.chg");
  t("V10o", "Repeat visits: 'new' isn't the red of 'up', 'same' is the Maintained style", reps.some((x) => x.textContent === "new" && x.classList.contains("new") && !x.classList.contains("up")) && reps.some((x) => x.textContent === "same" && x.classList.contains("kept")), reps.map((x) => x.className + ":" + x.textContent).slice(0, 6));
  $$("#splitcard .legend .li").find((x) => /Coffee/.test(x.textContent)).click(); await wait(200);
  { const svg = $("#trend .trend-svg").textContent, marks = [...$$("#trend .tl.m")].map((x) => x.textContent);
    t("V10p", "a month just started isn't on the chart: no point, no label, no $0, no prediction", !/on pace/i.test($("#trend").textContent) && !marks.includes("Nov") && !/\$0\b/.test(svg) && !/logging/.test(svg) && $$("#trend .pt").length === $$("#trend .hit").length, marks);
    t("V10p2", "the note under it says why, without a tap", /November is still logging/.test($("#trend .tnotes").textContent) && /7 days/.test($("#trend .tnotes").textContent), $("#trend .tnotes").textContent); }
  document.body.click(); await wait(30);
  // an earlier month, for the mirrored alerts
  await goMonth("July 2026"); await wait(100);
  const rowJ = (re) => $$("#reportcard .rp-row").find((x) => re.test(x.querySelector(".rp-name").textContent));
  t("V10p3", "falls alert too, in their own colour", /Fewer visits · 2\.1×/.test(rowJ(/Non-everyday/).textContent) && /Less spend · 2\.5×/.test(rowJ(/Non-everyday/).textContent) && !!rowJ(/Non-everyday/).querySelector(".rp-badge.less"), rowJ(/Non-everyday/).textContent);
  t("V10p4", "a person with few visits says so, with the month", /Sam.*Few visits in Jun/s.test(rowJ(/^.Everyday/).querySelector(".rp-who").textContent), rowJ(/^.Everyday/).querySelector(".rp-who").textContent);
  t("V10p5", "a cheap average moves in dollars and cents", /down \$3\.25/.test(rowJ(/Coffee/).textContent), rowJ(/Coffee/).textContent);
  await goMonth("October 2026"); await wait(100);
  tab(/Budget/).click(); await wait(200);
  t("V10q", "Budget: By category is gone; By person uses the name tag", !/By category/.test($("#main").textContent) && $$("#whocard .ptag").length === 3 && /Whole month/.test($("#whocard .mstep").textContent));
  const whoSum = () => $$("#whocard .num").reduce((a, x) => a + Math.round(+x.textContent.replace(/[^0-9.]/g, "") * 100), 0) / 100;
  const octCounted = ents("2026-10").filter((e) => ["fnb", "grocery"].includes(e.c)).reduce((a, e) => a + Math.round(e.a * 100), 0) / 100; // (earlier checks here change October a little)
  t("V10r", "By person adds up to the month's counted spend", Math.abs(whoSum() - octCounted) < 0.01, [whoSum(), octCounted]);
  const bar = $$(".wcol").find((x) => /Week 4/.test(x.textContent)); bar.click(); await wait(250);
  t("V10s", "tapping a week's bar: By person follows it, and so does its bubble", /Week 4/.test($("#whocard .mstep").textContent) && /Week 4/.test($('[data-week][aria-pressed="true"]').textContent) && Math.abs(whoSum() - +$('[data-week][aria-pressed="true"] small').textContent.replace(/[^0-9.]/g, "")) < 0.01, [$("#whocard h2").textContent, whoSum(), $('[data-week][aria-pressed="true"]').textContent]);
  $$(".wcol").find((x) => /Week 4/.test(x.textContent)).click(); await wait(250);
  t("V10t", "tapping it again goes back to the whole month", /Whole month/.test($("#whocard .mstep").textContent) && Math.abs(whoSum() - octCounted) < 0.01, $("#whocard .mstep").textContent);
  { // the flipping buttons walk the month's own order, and every other Budget piece follows
    const label = () => $("#whocard .mstep b").firstChild.textContent.trim(), step = async (v) => { $(`#whocard [data-act="pstep"][data-v="${v}"]`).click(); await wait(200); }, seen = [label()];
    const bars = $$(".wcol").map((x) => x.querySelector(".wlab").firstChild.textContent.trim());
    t("V10t2", "By person: both buttons always work, nothing to reach the end of", $$('#whocard [data-act="pstep"]').every((b) => !b.disabled));
    for (let i = 0; i < bars.length; i++) { await step(1); seen.push(label()); }
    t("V10t3", "By person flips Whole month, then each week in order", seen[0] === "Whole month" && seen.slice(1).join() === bars.join(), [seen, bars]);
    t("V10t4", "the week picked matches the Weeks chart and the Log's bubble", /outline/.test($$(".wcol").pop().querySelector(".wbar").getAttribute("style")) && $('[data-week][aria-pressed="true"]').textContent.includes(seen[seen.length - 1]), $('[data-week][aria-pressed="true"]').textContent);
    await step(1);
    t("V10t5", "past the last week it comes round to the whole month", label() === "Whole month" && Math.abs(whoSum() - octCounted) < 0.01, label());
    await step(-1);
    t("V10t6", "and back from the whole month goes round to the last week", label() === bars[bars.length - 1], label());
    await step(1); }
  const mb = $$(".mb").find((x) => /September 2026/.test(x.textContent));
  t("V10u", "Month by month: used, spent of budget, left, days not in a week; no black mark", /48% used/.test(mb.textContent) && /\$760\.68 of \$1,600/.test(mb.textContent) && /\$839\.32 left/.test(mb.textContent) && /8\s*days not in a week/.test(mb.textContent) && !/days? not counted/.test(mb.textContent) && !mb.querySelector(".track b") && !/black mark/.test($("#main").textContent), mb.textContent);
  $('[data-tab="log"]').click(); await wait(80);

  // ---- V10: one page size for the sheets, Save in the same place
  $("#fab").click(); await wait(350);
  $('[data-f-cat="grocery"]').click(); await wait(80);
  const sh1 = $("#sheet"), save1 = sh1.querySelector('button[type="submit"]').getBoundingClientRect().bottom;
  t("F1", "Supermarket's page fits with no scrolling", sh1.scrollHeight <= sh1.clientHeight + 1, [sh1.scrollHeight, sh1.clientHeight]);
  t("F2", "the week choices are in the label, not an extra line", /counts for the whole week/.test($("#f-weekpick .lbl").textContent) && !$("#f-week").textContent);
  await close();
  pick(/Week 2/).click(); await wait(60); $('[data-act="editweek"]').click(); await wait(150);
  const sh2 = $("#wsheet"), save2 = sh2.querySelector('button[type="submit"]').getBoundingClientRect().bottom;
  t("F3", "the week page fits too, with Save in the same place", sh2.scrollHeight <= sh2.clientHeight + 1 && Math.abs(save1 - save2) < 2, [sh2.scrollHeight, sh2.clientHeight, save1, save2]);
  await close(); $("[data-week='']").click(); await wait(40);
  // ---- only the grabber moves a sheet (real touches)
  if (window.__touch) {
    $("#fab").click(); await wait(450); setVal("#f-amt", "3");
    const sh3 = $("#sheet"), box = sh3.getBoundingClientRect(), blank = [box.left + 200, box.top + 330];
    const drag = (x, y) => Array.from({ length: 12 }, (_, i) => [x, y + i * 22]);
    await __touch(drag(...blank), 220); await wait(350);
    t("F4", "dragging from the form's blank space does nothing", !!$("#sheet") && !$(".confirm") && !$("#sheet").style.transform, $("#sheet") && $("#sheet").style.transform);
    await __touch(Array.from({ length: 14 }, (_, i) => [box.left + box.width / 2, box.top + 12 + i * 34]), 300); await wait(450);
    t("F5", "dragging the grabber closes it (and asks, since something was typed)", !!$(".confirm"));
    { const cf = $('.confirm [data-c="1"]'); if (cf) cf.click(); } await wait(350);
    t("F6", "…and Discard closes it", !$("#sheet"));
  }
  // ---- V11: Settings asks before saving, pages, budget choices, keep apart, styles, blocked dates
  { const setDoc = () => F.docs["config/settings"], cfm = async (n = 1) => { await wait(60); const c = $(`.confirm [data-c="${n}"]`); if (c) c.click(); await wait(120); };
    const edit = async (sel, v) => { const el = typeof sel === "string" ? $(sel) : sel; el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); await wait(60); };
    const toastText = () => ($(".toast") || {}).textContent || "", undo = async () => { const u = $(".toast [data-act='undo']"); if (u) u.click(); await wait(150); };
    const goSet = async (page) => { $('[data-tab="settings"]').click(); await wait(80); const bk = $(".backlink"); if (bk) { bk.click(); await wait(40); } if (page) { $(`[data-setpage="${page}"]`).click(); await wait(60); } };
    // the amount box: a dot while typing is fine
    $('[data-tab="log"]').click(); await wait(60); $("#fab").click(); await wait(400);
    setVal("#f-amt", "4."); t("K1", "typing “4.” shows no error", !$("#f-calc .bad"), $("#f-calc").textContent);
    setVal("#f-amt", "4..5"); t("K2", "a real mistake says what to type, in words the keypad has", /Enter the amount as a number, like 12\.50/.test($("#f-calc").textContent) && !/[+×÷]/.test($("#f-calc").textContent), $("#f-calc").textContent);
    await close();
    // order and pages (from November, the month in progress)
    $('[data-tab="log"]').click(); await wait(40); for (let i = 0; i < 6 && $("#mlabel").textContent !== "November 2026"; i++) { $("#next").click(); await wait(60); }
    await goSet("");
    const order = [...$$(".settings > .card")].map((c) => (c.querySelector("h2") ? c.querySelector("h2").firstChild.textContent.trim() : [...c.querySelectorAll(".setlink > span:first-child")].map((x) => x.textContent.trim()).join("|")));
    t("V11a", "Settings order: budget, blocked dates, F&B types, Categories, then People, Spellings and groupings, Vouchers, Recently deleted", order.slice(0, 5).join() === "Monthly budget,Blocked dates,F&B types,Categories,People|Spellings and groupings|Vouchers|Recently deleted", order);
    await goSet("groups");
    t("V11b", "Group names is its own page, and each box starts with the text in use", !!$(".backlink") && $$("[data-gl-name]").every((x) => x.value.trim()) && $('[data-gl-name="f:coffee"]').value === "Coffee", $$("[data-gl-name]").map((x) => x.value));
    // a name: Cancel keeps it, Save changes it, Undo puts it back
    await goSet("");
    const cn = '[data-cat-name="0"]', was = $(cn).value;
    await edit(cn, "Food"); t("V11c", "leaving a changed name asks first", /Rename “F&B” to “Food”\?/.test(($(".confirm") || {}).textContent || ""), ($(".confirm") || {}).textContent); await cfm(0);
    t("V11d", "Cancel keeps the old name", $(cn).value === was && setDoc().categories[0].name === was, [$(cn).value, setDoc().categories[0].name]);
    await edit(cn, "Food"); await cfm(1); await wait(600);
    t("V11e", "Save renames it, with Undo", setDoc().categories[0].name === "Food" && /Renamed to “Food”/.test(toastText()), [setDoc().categories[0].name, toastText()]);
    await undo(); await wait(600); t("V11f", "Undo puts the old name back", setDoc().categories[0].name === was, setDoc().categories[0].name);
    // budget: the two choices and their messages
    await edit("#budget-amt", "2100");
    const labels = [...$$(".confirm [data-c]")].map((b) => b.textContent);
    t("V11g", "a budget change offers this month only, or every recorded month, showing the amount now", labels.some((x) => /^Apply only to November 2026$/.test(x)) && labels.some((x) => /^Apply to all \d+ recorded months$/.test(x)) && /from \$1,600 to \$2,100/.test(($(".confirm") || {}).textContent || ""), [labels, ($(".confirm") || {}).textContent]);
    await cfm(1); await wait(600);
    t("V11h", "this month (the latest): later months follow, and it says so", (setDoc().budgets || {})["2026-11"] === 2100 && /Updated your November budget to \$2,100\. Later months will follow it by default\./.test(toastText()), toastText());
    await undo(); await wait(600);
    $('[data-tab="log"]').click(); await wait(40); $("#prev").click(); await wait(80); await goSet("");
    await edit("#budget-amt", "1800"); await cfm(1); await wait(600);
    t("V11i", "a past month: only that month changes, and it says so", (setDoc().budgets || {})["2026-10"] === 1800 && /^Updated only your October budget, to \$1,800\./.test(toastText()), [toastText(), setDoc().budgets]);
    await undo(); await wait(600);
    await edit("#budget-amt", "1900"); await cfm(2); await wait(600);
    t("V11j", "all recorded months: one amount carried from the first", Object.keys(setDoc().budgets).length === 1 && Object.values(setDoc().budgets)[0] === 1900 && /for all \d+ recorded months/.test(toastText()), [setDoc().budgets, toastText()]);
    await undo(); await wait(600);
    await edit("#budget-amt", "1234"); await cfm(0);
    t("V11k", "Cancel leaves every budget as it was", !Object.values(setDoc().budgets || {}).includes(1234) && $("#budget-amt").value !== "1234", setDoc().budgets);
    $('[data-tab="log"]').click(); await wait(40); $("#next").click(); await wait(80);
    // keep apart asks, and can be undone
    await goSet("places");
    const kb = $("[data-keep]");
    if (kb) { const n = kb.dataset.keep; kb.click(); await wait(60);
      t("V11l", "Keep apart asks first", /Count “.+” on its own\?/.test(($(".confirm") || {}).textContent || "")); await cfm(1); await wait(600);
      t("V11m", "…then keeps it apart, with Undo", (setDoc().placeKeep || []).includes(n) && /Kept “.+” apart/.test(toastText()), toastText());
      await undo(); await wait(600); t("V11n", "Undo counts it together again", !(setDoc().placeKeep || []).includes(n)); }
    // styles: Drinks shows its three; another type can get its own, and the Add page offers them
    await goSet(""); $('[data-setpage="styles:drinks"]').click(); await wait(60);
    t("V11o", "Drinks styles: the three built-ins, under their Summary names", $$("[data-st-name]").map((x) => x.value).join() === "Coffee,Specialty drinks,Other drinks", $$("[data-st-name]").map((x) => x.value));
    await goSet(""); $('[data-setpage="styles:bakery"]').click(); await wait(60);
    $("[data-add-st]").click(); await wait(80); await edit($$("[data-st-name]").pop(), "Pastry"); await cfm(1); await wait(600);
    t("V11p", "a style added to Bakery is saved", ((setDoc().fnbTypes.find((x) => x.id === "bakery") || {}).styles || []).some((x) => x.name === "Pastry"), JSON.stringify(setDoc().fnbTypes.find((x) => x.id === "bakery")));
    $('[data-tab="log"]').click(); await wait(60); $("#fab").click(); await wait(400); $('[data-f-type="bakery"]').click(); await wait(60);
    const chip = $$("[data-f-sub]").find((b) => b.textContent === "Pastry");
    t("V11q", "the Add page offers it, marked optional", !!chip && /Optional/.test(chip.closest(".chips").parentNode.textContent));
    if (chip) { chip.click(); await wait(40); t("V11r", "tapping it picks it", $$("[data-f-sub]").find((b) => b.textContent === "Pastry").getAttribute("aria-pressed") === "true");
      $$("[data-f-sub]").find((b) => b.textContent === "Pastry").click(); await wait(40); t("V11r2", "tapping again clears it", !$('[data-f-sub][aria-pressed="true"]')); }
    await close();
    // blocked dates: pick a range; weeks can't use it; days in a week can't be blocked
    await goSet(""); $('[data-act="blockadd"]').click(); await wait(60);
    for (let i = 0; i < 6 && !/November 2026/.test($("#blk-cal .calh").textContent); i++) { const nx = $$("#blk-cal [data-blk-m]"); (/2027/.test($("#blk-cal .calh").textContent) ? nx[0] : nx[1]).click(); await wait(40); }
    t("V11s", "days already in a week are greyed in the blocking calendar", $$("[data-blk-d]").some((b) => b.disabled), $("#blk-cal .calh").textContent);
    $('[data-blk-d="2026-11-20"]').click(); await wait(40); $('[data-blk-d="2026-11-22"]').click(); await wait(40);
    $('[data-act="blocksave"]').click(); await wait(200);
    const bl = [...$$(".confirm [data-c]")].map((b) => b.textContent);
    t("V11t0", "blocking asks how the edges work, with the actual dates", bl[0] === "Allow entries on 20 Nov and 22 Nov(first and last days)" && $('.confirm [data-c="1"] .csub') && bl[1] === "Just block 20–22 Nov" && bl.length === 3, bl);
    { const c = $('.confirm [data-c="2"]'); if (c) { c.click(); await wait(200); } } { const c = $('.confirm [data-c="1"]'); if (c) { c.click(); await wait(200); } }
    t("V11t", "the range is saved and listed", (setDoc().blocked || []).some((r) => r.from === "2026-11-20" && r.to === "2026-11-22" && !r.allow) && /20–22 Nov/.test($("#blockcard").textContent), $("#blockcard").textContent);
    $('[data-tab="log"]').click(); await wait(60);
    const nw = $$("button").find((b) => /New week/.test(b.textContent)); if (nw) { nw.click(); await wait(400); }
    const d21 = $('[data-wk-day="2026-11-21"]');
    t("V11u", "a new week can't use a blocked day", !!d21 && d21.disabled, d21 && d21.outerHTML.slice(0, 120));
    if ($("#wsheet")) { $('#wsheet [data-act="close"]').click(); await wait(60); const d = $('.confirm [data-c="1"]'); if (d) d.click(); await wait(320); }
    await goSet(""); const ub = $('[data-unblock="2026-11-20"]'); ub.click(); ub.click(); await wait(600);
    t("V11v", "unblocking (tap × twice) frees the days, with Undo", !(setDoc().blocked || []).length && /Unblocked/.test(toastText()), toastText());
    // first and last days allowed: only the middle is blocked, and the week page and the Log say so
    const blockAs = async (a, b, n) => { await goSet(""); $('[data-act="blockadd"]').click(); await wait(60);
      for (let i = 0; i < 6 && !/November 2026/.test($("#blk-cal .calh").textContent); i++) { const nx = $$("#blk-cal [data-blk-m]"); (/2027/.test($("#blk-cal .calh").textContent) ? nx[0] : nx[1]).click(); await wait(40); }
      $(`[data-blk-d="${a}"]`).click(); await wait(40); $(`[data-blk-d="${b}"]`).click(); await wait(40); $('[data-act="blocksave"]').click(); await wait(200);
      $(`.confirm [data-c="${n}"]`).click(); await wait(250); { const c = $('.confirm [data-c="1"]'); if (c) { c.click(); await wait(250); } } };
    await blockAs("2026-11-20", "2026-11-24", 1);
    t("V11b1", "first and last days allowed: the note says which", /Entries allowed on 20 Nov and 24 Nov/.test($("#blockcard").textContent) && /Entries allowed on 20 Nov and 24 Nov/.test(toastText()), [$("#blockcard").textContent, toastText()]);
    $('[data-tab="log"]').click(); await wait(60); { const nw2 = $$("button").find((b) => /New week/.test(b.textContent)); if (nw2) { nw2.click(); await wait(400); } }
    t("V11b2", "the week page can use 20 and 24, not 21–23, and its note explains", $('[data-wk-day="2026-11-20"]') && !$('[data-wk-day="2026-11-20"]').disabled && $('[data-wk-day="2026-11-22"]').disabled && /Struck through: blocked, 20–24 Nov\.Circled: 20 Nov and 24 Nov still take entries\./.test($("#wk-cal").textContent) && $('[data-wk-day="2026-11-22"]').classList.contains("blk") && $('[data-wk-day="2026-11-20"]').classList.contains("edge"), $("#wk-cal .hint") && $("#wk-cal .hint").textContent);
    if ($("#wsheet")) { $('#wsheet [data-act="close"]').click(); await wait(60); const d = $('.confirm [data-c="1"]'); if (d) d.click(); await wait(320); }
    // the first and last days carry a note in the Log, and the days between can't take a new expense
    await goSet(""); { const ub2 = $('[data-unblock="2026-11-20"]'); ub2.click(); ub2.click(); await wait(500); }
    await blockAs("2026-11-20", "2026-11-24", 1);
    const nov = ents("2026-11"); F.push("months/2026-11", { ...F.docs["months/2026-11"], entries: [...nov, { id: "edge-1", d: "2026-11-24", a: 6, c: "fnb", t: "lunch", n: "Lunch", w: "both", vt: null }] }); await wait(300);
    $('[data-tab="log"]').click(); await wait(80);
    const dn = $('.day[data-day="2026-11-24"] .daynote');
    t("V11b3", "the Log marks a day at the edge of blocked dates", dn && /Entries allowed · End of the blocked dates 20–24 Nov/.test(dn.textContent) && dn.classList.contains("edgenote") && /solid/.test(getComputedStyle(dn).borderStyle), dn && dn.textContent);
    $("#fab").click(); await wait(400); $("#f-date-btn").click(); await wait(60);
    t("V11b4", "the expense calendar greys the blocked days and says why", $('[data-cal-d="2026-11-22"]').disabled && !$('[data-cal-d="2026-11-24"]').disabled && /blocked dates/.test($("#f-cal").textContent), $("#f-cal .hint") && $("#f-cal .hint").textContent);
    await close();
    F.push("months/2026-11", { ...F.docs["months/2026-11"], entries: ents("2026-11").filter((e) => e.id !== "edge-1") }); await wait(200);
    await goSet(""); { const ub3 = $('[data-unblock="2026-11-20"]'); ub3.click(); ub3.click(); await wait(500); }
    // V11.1: Meal asks first (it decides places vs styles); styles open from a button inside each name box
    await goSet("");
    const kindOf = (id) => (setDoc().fnbTypes.find((x) => x.id === id) || {}).kind;
    const meal = (id) => $(`#ft-meal-${id}`), tick = (el) => { el.checked = !el.checked; el.dispatchEvent(new Event("input", { bubbles: true })); };
    tick(meal("bakery")); await wait(60);
    t("V11w", "ticking Meal asks first, and says what changes", /Make Bakery a meal\? It will split into/.test(($(".confirm") || {}).textContent || ""), ($(".confirm") || {}).textContent);
    await cfm(0); t("V11x", "Cancel leaves it as it was", !meal("bakery").checked && kindOf("bakery") === "other");
    tick(meal("breakfast")); await wait(60);
    t("V11y", "unticking Meal offers to unlock styles", /Unlock styles/.test(($(".confirm") || {}).textContent || ""), ($(".confirm") || {}).textContent);
    await cfm(1); await wait(600);
    t("V11z", "…then Breakfast is a non-meal with an Add styles button in its box", kindOf("breakfast") === "other" && /Add styles/.test(($("#ft-name-breakfast").closest(".infield").querySelector(".infbtn") || {}).textContent || ""));
    await undo(); await wait(600); t("V11z2", "Undo makes it a meal again", kindOf("breakfast") === "meal" && !$("#ft-name-breakfast").closest(".infield").querySelector(".infbtn"));
    const boxes = $$(".setrow.ft .infield").map((x) => Math.round(x.getBoundingClientRect().width));
    t("V11z3", "every type's name box is the same length, Drinks included", boxes.length > 4 && new Set(boxes).size === 1, boxes);
    const dr = $("#ft-name-drinks"), btn = dr.closest(".infield").querySelector(".infbtn span");
    t("V11z4", "Drinks says Edit styles, others with none say Add styles", btn.textContent === "Edit styles" && /Add styles/.test($("#ft-name-desserts").closest(".infield").textContent));
    dr.value = "Drinks and more and more and more"; dr.dispatchEvent(new Event("input", { bubbles: true }));
    t("V11z5", "a long name never runs under the button", parseFloat(getComputedStyle(dr).paddingRight) >= dr.getBoundingClientRect().right - btn.getBoundingClientRect().left + 2, [getComputedStyle(dr).paddingRight, dr.getBoundingClientRect().right - btn.getBoundingClientRect().left]);
    dr.value = "Drinks"; dr.dispatchEvent(new Event("input", { bubbles: true }));
    t("V11z6", "no button anywhere in Settings is underlined", $$(".settings button, .settings .link").every((b) => getComputedStyle(b).textDecorationLine === "none"), $$(".settings button").filter((b) => getComputedStyle(b).textDecorationLine !== "none").map((b) => b.textContent));
    btn.closest("button").click(); await wait(80);
    t("V11z7", "the box's button opens that type's styles page", /Drinks styles/.test($(".settings h2").textContent) && !!$("[data-add-st]"));
    $('[data-tab="log"]').click(); await wait(60); }

  // ---- Little patterns replaces the Habits bar charts
  { $('[data-tab="summary"]').click(); await wait(150); $$('[data-act="sumtab"]').find((b) => /Food/.test(b.textContent)).click(); await wait(250);
    for (let i = 0; i < 4 && !/November/.test($("#splitcard .mstep b").textContent); i++) { $('#splitcard [data-act="mstep"][data-v="1"]').click(); await wait(200); }
    const pc = $("#patterncard"), rows = pc ? [...pc.querySelectorAll(".rd")].map((x) => x.innerText.replace(/\s+/g, " ")) : [];
    t("P1", "the old Habits charts are gone, Little patterns is there", !$(".dow") && pc && /Little patterns/.test(pc.querySelector("h2").textContent) && rows.length >= 5, rows);
    t("P2", "Alex's coffee switch, with its before and after", rows.some((x) => /Alex’s go-to for Coffee moved from Lantern Coffee to Flint Coffee/.test(x) && /11 in Jun, Jul, Aug/.test(x) && /10 in Sep, Oct/.test(x)), rows);
    t("P3", "Lemon Lane reads as a fling, numbers checked by hand: 6 visits in 9 days", rows.some((x) => /Lemon Lane was a fling/.test(x) && /6 visits in 9 days in August/.test(x)), rows);
    t("P4", "a reading about one person wears that person's name tag, and only those do", [...pc.querySelectorAll(".rd")].every((li) => { const tag = li.querySelector(".rd-k .ptag"), txt = li.querySelector(".rd-t").textContent + (li.querySelector(".rd-e") || { textContent: "" }).textContent; return !tag || txt.includes(tag.textContent) || tag.textContent === "Both"; }), rows);
    t("P5", "no averages-only lines: every reading says what was picked, by whom or when", rows.every((x) => !/^\S+ average/i.test(x)), rows);
    $('#splitcard [data-act="mstep"][data-v="-1"]').click(); await wait(200); $('#splitcard [data-act="mstep"][data-v="-1"]').click(); await wait(250);
    const sep = [...$("#patterncard").querySelectorAll(".rd")].map((x) => x.innerText.replace(/\s+/g, " "));
    t("P6", "stepping back reads only what was logged by then (no October in September's patterns)", /to 30 Sep/.test($("#patterncard h2 small").textContent) && !sep.some((x) => /Oct/.test(x)), sep); }
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
