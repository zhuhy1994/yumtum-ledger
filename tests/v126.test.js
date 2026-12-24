// V12.6 (written before the code): pre-launch fixes from the RC test (docs/archive/v12.5-prelaunch.md) and two Settings pages,
// Backup and restore (one copy a day of everything, as it was at the end of the day before) and Report bugs and ideas
// (notes saved to the ledger's db, read by Claude each session). Fixture: made-up data as of 12 Nov, opened on Fri 13 Nov.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake;
  const until = async (f, ms = 4000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const pendingNow = () => { try { return Object.keys(JSON.parse(localStorage.getItem("yumtum-pending-v8") || "{}")).length; } catch (e) { return 0; } };
  const settle = async () => { await wait(120); for (let i = 0; i < 400 && (pendingNow() || Object.values(F.inflight).some((n) => n > 0)); i++) await wait(10); await wait(60); };
  const tab = async (n) => { $(`[data-tab="${n}"]`).click(); await wait(250); };
  const MN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const idx = (l) => { const [m, y] = l.split(" "); return +y * 12 + MN.indexOf(m); };
  const go = async (label) => { await tab("log"); for (let i = 0; i < 12 && $("#mlabel").textContent !== label; i++) { $(idx(label) < idx($("#mlabel").textContent) ? "#prev" : "#next").click(); await wait(150); } };
  const setPage = async (id) => { await tab("settings"); const bk = $(".backlink"); if (bk) { bk.click(); await wait(80); } const l = $(`[data-setpage="${id}"]`); if (l) { l.click(); await wait(300); } };
  const ents = (ym) => (F.docs["months/" + ym] || { entries: [] }).entries;
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const cfm = async (yes) => { await until(() => $(".confirm"), 1500); const b = $(yes ? '.confirm [data-c="1"]' : '.confirm [data-c="0"]') || $$(".confirm button").find((x) => (yes ? /Restore|Save|Yes/ : /Cancel|Keep/).test(x.textContent)); if (b) b.click(); await wait(300); await settle(); };
  const toastUndo = async () => { const b = $("#toastroot [data-act='undo']") || $$("#toastroot button").find((x) => /Undo/.test(x.textContent)); if (b) b.click(); await wait(300); await settle(); return !!b; };
  const bdocs = () => Object.keys(F.docs).filter((p) => p.startsWith("backup/")).sort();
  const docPaths = () => Object.keys(F.docs).filter((p) => p.startsWith("months/") || p === "config/settings" || p === "config/weeks").sort();
  await wait(300);
  // ---- a Settings field typed in while the app finishes loading keeps its text (the notes load ~2.5 s in)
  $('[data-tab="settings"]').click(); await wait(200);
  { const f = $("[data-ft-name]"); if (f) { const was = f.value; f.focus(); f.value = was + " typing"; await wait(3200);
    t("G2", "a type name being typed keeps its text and focus while the app finishes loading", f.isConnected && f.value === was + " typing" && document.activeElement === f, [f.isConnected, f.value, document.activeElement && document.activeElement.outerHTML.slice(0, 80)]);
    f.value = was; f.blur(); await wait(100); } else t("G2", "a type name field exists", false); }
  await wait(200);

  // ---- Backup: opening the ledger on 13 Nov keeps a copy of everything as it was at the end of 12 Nov
  await until(() => F.docs["backup/meta"] && F.docs["backup/meta"].day === "2026-11-12", 6000);
  const meta = F.docs["backup/meta"] || {};
  t("B1", "the first open of the day keeps a copy labelled with the day before", meta.day === "2026-11-12", meta);
  const copied = docPaths().every((p) => { const b = F.docs["backup/2026-11-12~" + p.replace("/", "~")]; return b && b.path === p && JSON.stringify(b.doc) === JSON.stringify(F.docs[p]); });
  t("B2", "every month, the weeks and the settings are copied exactly", copied && (meta.paths || []).length === docPaths().length, { paths: meta.paths, bdocs: bdocs() });

  // a new day on a phone left open: the next copy replaces the old one, and the old journal (snap/) is cleared
  F.push("backup/meta", { ...meta, day: "2026-11-11" });
  F.push("backup/2026-11-11~months~2026-11", { path: "months/2026-11", day: "2026-11-11", doc: { entries: [] } });
  F.push("backup/undo~months~2026-11", { path: "months/2026-11", day: "undo", doc: { entries: [] } });
  F.push("snap/2026-11-01~months~2026-11", { path: "months/2026-11", day: "2026-11-01", doc: { entries: [] } });
  document.dispatchEvent(new Event("visibilitychange")); await until(() => !F.docs["backup/2026-11-11~months~2026-11"] && F.docs["backup/meta"].day === "2026-11-12" && !Object.keys(F.docs).some((p) => p.startsWith("snap/")), 6000);
  t("B3", "only one day is kept: older copies, the old undo copy and the old daily journal are removed", !F.docs["backup/2026-11-11~months~2026-11"] && !F.docs["backup/undo~months~2026-11"] && !Object.keys(F.docs).some((p) => p.startsWith("snap/")) && F.docs["backup/meta"].day === "2026-11-12", bdocs());
  t("B4", "the backup is never stored in browser storage (it lives in the shared db)", !Object.keys(localStorage).some((k) => /backup/i.test(k) && (localStorage.getItem(k) || "").length > 2000));

  // a save today leaves the copy as it was
  const bk11 = () => JSON.stringify((F.docs["backup/2026-11-12~months~2026-11"] || {}).doc), before11 = bk11();
  await go("November 2026"); $("#fab").click(); await wait(350);
  setVal($("#f-amt"), "4.20"); $("#sheet").requestSubmit(); await settle();
  const added = ents("2026-11").find((e) => e.a === 4.2 && e.d === "2026-11-13") || { id: "none" };
  t("B5", "a save today goes to the month, the copy keeps the end of 12 Nov", added.id !== "none" && !!before11 && bk11() === before11);
  // and a delete today, so Restore must bring it back
  const victim = ents("2026-11").find((e) => e.d === "2026-11-10" && e.c === "fnb");
  $(`.entry[data-edit="${victim.id}"]`).click(); await wait(200); $('[data-act="delete"]').click(); await wait(150); const dc = $('.confirm [data-c="1"]'); if (dc) dc.click(); await settle();
  t("B5b", "(setup) one entry of 10 Nov deleted today", !ents("2026-11").some((e) => e.id === victim.id));

  // ---- the page
  await tab("settings"); { const bk = $(".backlink"); if (bk) { bk.click(); await wait(80); } }
  const link = $('[data-setpage="backup"]');
  t("S1", "Settings has a Backup and restore page in place of the old Backup card", link && /Backup and restore/.test(link.textContent) && !$$(".settings h2").some((h) => h.textContent.trim() === "Backup"), link && link.textContent);
  await setPage("backup");
  const pg = ($("#main .settings") || {}).textContent || "";
  t("S2", "the page says which day the copy holds and still offers Copy all data", /end of Thu 12 Nov/.test(pg) && !!$('[data-act="copyjson"]') && !!$('[data-act="restore"]'), pg.slice(0, 400));
  if ($('[data-act="restore"]')) $('[data-act="restore"]').click(); await until(() => $(".confirm"), 1500);
  const ask = ($(".confirm") || {}).textContent || "";
  t("S3", "Restore asks first, naming the day and saying later changes are lost", /end of Thu 12 Nov/.test(ask) && /lost|go back/i.test(ask), ask);
  t("U1", "…and says it can be undone once", /undo/i.test(ask), ask);
  t("U2", "Restore is a full-size button (44 pt)", ($('[data-act="restore"]') || { getBoundingClientRect: () => ({}) }).getBoundingClientRect().height >= 44);
  await cfm(false);
  t("S4", "Cancel changes nothing", ents("2026-11").some((e) => e.id === added.id) && !$(".confirm"));

  // ---- Restore
  const backupDoc = (p) => JSON.stringify((F.docs["backup/2026-11-12~" + p.replace("/", "~")] || {}).doc);
  if ($('[data-act="restore"]')) $('[data-act="restore"]').click(); await cfm(true); await until(() => !ents("2026-11").some((e) => e.id === added.id), 4000); await settle();
  t("R1", "Restore puts every document back as it was at the end of 12 Nov", docPaths().every((p) => JSON.stringify(F.docs[p]) === backupDoc(p)), docPaths().filter((p) => JSON.stringify(F.docs[p]) !== backupDoc(p)));
  t("R2", "today's added entry is gone and the deleted one is back, in the Log too", !ents("2026-11").some((e) => e.id === added.id) && ents("2026-11").some((e) => e.id === victim.id) && await until(() => !$(`.entry[data-edit="${added.id}"]`), 2000));
  t("R3", "nothing is left queued to write the old changes back", pendingNow() === 0, localStorage.getItem("yumtum-pending-v8"));
  t("R4", "a copy of how it was before the restore is kept, for one Undo", Object.keys(F.docs).some((p) => p.startsWith("backup/undo~")) && !!((F.docs["backup/meta"] || {}).undo), F.docs["backup/meta"]);
  await until(() => /Restored to the end/.test(($("#toastroot") || {}).textContent || ""), 4000);
  const undone = await toastUndo();
  await until(() => ents("2026-11").some((e) => e.id === added.id), 4000); await settle();
  t("R5", "Undo puts back what was there before the restore (today's add, today's delete)", undone && ents("2026-11").some((e) => e.id === added.id) && !ents("2026-11").some((e) => e.id === victim.id), [undone, ($("#toastroot") || {}).textContent, ents("2026-11").some((e) => e.id === added.id), ents("2026-11").some((e) => e.id === victim.id), localStorage.getItem("yumtum-pending-v8")]);
  await until(() => !Object.keys(F.docs).some((p) => p.startsWith("backup/undo~")), 3000);
  t("R6", "after Undo the undo copy is gone, the day's copy stays", !Object.keys(F.docs).some((p) => p.startsWith("backup/undo~")) && !(F.docs["backup/meta"] || {}).undo && (F.docs["backup/meta"] || {}).day === "2026-11-12", bdocs());

  // ---- Restore under failure (review findings 1-3): never half-done without a way back, never undone by a late save
  const snapAll = () => JSON.stringify(docPaths().map((p) => [p, F.docs[p]]));
  const restoreTap = async () => { await setPage("backup"); const b = $('[data-act="restore"]'); if (b) b.click(); await cfm(true); await settle(); await wait(300); };
  const toastTxt = () => ($("#toastroot") || {}).textContent || "";
  // a copy missing one of its documents is refused, and nothing changes
  const hold10 = F.docs["backup/2026-11-12~months~2026-10"], pre10 = snapAll();
  F.push("backup/2026-11-12~months~2026-10", null); await restoreTap();
  t("R7", "a copy missing one of its documents is refused, and nothing is changed", snapAll() === pre10 && /incomplete|missing/i.test(toastTxt()), toastTxt());
  F.push("backup/2026-11-12~months~2026-10", hold10); await wait(200);
  // one document's write fails in the middle: it says so, and Undo restore is offered
  const preFail = snapAll(); F.failSet = (p) => p === "months/2026-10"; await restoreTap(); F.failSet = null;
  t("R8", "a restore that stops partway says so (not 'nothing was changed')", /partway|part of/i.test(toastTxt()) && !/nothing was changed/i.test(toastTxt()), toastTxt());
  await setPage("backup");
  t("R9", "…and Undo restore is offered at once", !!$('[data-act="restoreundo"]') && !!(F.docs["backup/meta"] || {}).undo);
  await go("November 2026"); $("#fab").click(); await wait(350); setVal($("#f-amt"), "9.90"); $("#sheet").requestSubmit(); await settle();
  await restoreTap();
  t("R10", "tapping Restore again finishes it", docPaths().every((p) => JSON.stringify(F.docs[p]) === backupDoc(p)), docPaths().filter((p) => JSON.stringify(F.docs[p]) !== backupDoc(p)));
  await setPage("backup"); { const b = $('[data-act="restoreundo"]'); if (b) b.click(); } await until(() => $(".confirm"), 1500);
  t("U3", "Undo restore on the page asks first (it discards what changed since the restore)", /Undo the restore/i.test(($(".confirm") || {}).textContent || ""), ($(".confirm") || {}).textContent);
  await cfm(true); await until(() => /Put back how it was/.test(($("#toastroot") || {}).textContent || ""), 8000); await wait(300);
  const pf = new Map(JSON.parse(preFail)), novIds = (d) => (d.entries || []).map((e) => e.id).sort().join();
  t("R11", "Undo then goes back to how it was before the first try (not the half-done state)", docPaths().filter((p) => p !== "months/2026-11").every((p) => JSON.stringify(F.docs[p]) === JSON.stringify(pf.get(p))), docPaths().filter((p) => p !== "months/2026-11" && JSON.stringify(F.docs[p]) !== JSON.stringify(pf.get(p))));
  t("R19", "…and keeps the save made after the stopped try", ents("2026-11").some((e) => e.a === 9.9 && !(pf.get("months/2026-11").entries || []).some((x) => x.id === e.id)) && (pf.get("months/2026-11").entries || []).every((e) => ents("2026-11").some((x) => x.id === e.id)), ents("2026-11").filter((e) => e.a === 9.9).length);
  // ---- while a restore runs: the documents are locked for the other phone, the Restore button can't start a second one,
  // and switching tab shows that tab when it finishes
  F.latency = 120; await setPage("backup"); { const b = $('[data-act="restore"]'); if (b) b.click(); } await until(() => $(".confirm"), 5000); const noAsk = !$(".confirm") && [(($("#toastroot") || {}).textContent || ""), ($('[data-act="restore"]') || {}).outerHTML, ($('[data-act="restoreundo"]') || {}).outerHTML, JSON.stringify(F.docs["backup/meta"]).slice(0, 300), localStorage.getItem("yumtum-pending-v8")]; if ($('.confirm [data-c="1"]')) $('.confirm [data-c="1"]').click(); await wait(500);
  t("R17a", "(setup) Restore asks", !noAsk, noAsk);
  const other = await F.device().db.doc("months/2026-11").acquire({ holder: "d-other-phone", ttlMs: 3000 });
  const btnDuring = $('[data-act="restore"]');
  t("R17", "while it runs the page says so and Restore can't be tapped again", (!btnDuring || btnDuring.disabled) && /Restoring/.test(($("#main .settings") || {}).textContent + (($("#toastroot") || {}).textContent || "")), [btnDuring && btnDuring.disabled, (($("#main .settings") || {}).textContent || "").slice(0, 200)]);
  t("R20", "the other phone can't write a month while the restore runs", other && other.acquired === false, other);
  $('[data-tab="log"]').click(); await until(() => /Restored to the end|stopped partway/.test(($("#toastroot") || {}).textContent || ""), 20000); F.latency = 15; await wait(300);
  t("G1", "switching to the Log during a restore shows the Log when it finishes", !$("#main .settings") && !!$("#mlabel"), [!!$("#main .settings"), !!$("#mlabel")]);
  await setPage("backup"); { const b = $('[data-act="restoreundo"]'); if (b) b.click(); } await cfm(true); await until(() => /Put back how it was/.test(($("#toastroot") || {}).textContent || ""), 8000); await wait(300); await settle();

  // ---- the last step failing (recording that the restore is done) says it stopped partway
  { let n = 0; F.failSet = (p) => p === "backup/meta" && ++n === 2; await restoreTap(); await until(() => /partway|Restored to the end|Couldn.t restore/.test(toastTxt()), 8000); F.failSet = null; // (its own answer, whichever it is: Safari was sometimes still showing the one before)
    t("R18", "a restore whose last step fails says it stopped partway, with Undo", /partway/i.test(toastTxt()) && !!$("#toastroot [data-act='undo']"), toastTxt());
    await restoreTap(); await setPage("backup"); { const b = $('[data-act="restoreundo"]'); if (b) b.click(); } await cfm(true); await until(() => /Put back how it was/.test(($("#toastroot") || {}).textContent || ""), 8000); await wait(300); await settle(); }

  // a save still on its way when Restore is tapped lands first, so it can't overwrite the restore; Undo brings it back
  await go("November 2026"); F.latency = 900; $("#fab").click(); await wait(350); setVal($("#f-amt"), "7.70"); $("#sheet").requestSubmit(); await wait(30);
  await tab("settings"); { const bk = $(".backlink"); if (bk) { bk.click(); await wait(40); } } { const l = $('[data-setpage="backup"]'); if (l) l.click(); } await wait(60);
  { const b = $('[data-act="restore"]'); if (b) b.click(); } await cfm(true); F.latency = 15; await settle(); await wait(1500);
  t("R12", "a save in flight during Restore does not land on top of it", docPaths().every((p) => JSON.stringify(F.docs[p]) === backupDoc(p)) && !ents("2026-11").some((e) => e.a === 7.7), docPaths().filter((p) => JSON.stringify(F.docs[p]) !== backupDoc(p)));
  t("R13", "…and that save is in the undo copy", JSON.stringify((F.docs["backup/undo~months~2026-11"] || {}).doc || {}).includes('"a":7.7'));
  await setPage("backup"); { const b = $('[data-act="restoreundo"]'); if (b) b.click(); } await cfm(true); await until(() => /Put back how it was/.test(($("#toastroot") || {}).textContent || ""), 8000); await wait(300);
  t("R14", "Undo restore brings it back", ents("2026-11").some((e) => e.a === 7.7));
  // offline with changes waiting: Restore waits for them or says why it can't
  F.failNext = 100000; await go("November 2026"); $("#fab").click(); await wait(350); setVal($("#f-amt"), "8.80"); $("#sheet").requestSubmit(); await wait(400);
  const preOff = snapAll(); await setPage("backup"); { const b = $('[data-act="restore"]'); if (b) b.click(); } await cfm(true); await wait(600);
  const offMsg = toastTxt(), postOff = snapAll(); F.failNext = 0; window.dispatchEvent(new Event("online")); await settle();
  t("R15", "offline with a change waiting, Restore changes nothing and says why", postOff === preOff && /connection|waiting|offline/i.test(offMsg) && ents("2026-11").some((e) => e.a === 8.8), offMsg);
  // back in the app with today's copy already kept: no lease is taken (it would hold up the other phone's first save)
  const L0 = JSON.stringify(F.leases["backup/meta"] || null); document.dispatchEvent(new Event("visibilitychange")); await wait(600);
  t("B6", "coming back to the app on the same day reads the copy's date without locking it", JSON.stringify(F.leases["backup/meta"] || null) === L0);
  // a backup that can't be saved is shown on the page
  F.push("backup/meta", { ...F.docs["backup/meta"], day: "2026-11-11" }); F.failSet = (p) => p.startsWith("backup/2026-11-12~");
  document.dispatchEvent(new Event("visibilitychange")); await wait(1500); await setPage("backup");
  t("B7", "if today's copy couldn't be kept, the page says so", /couldn.t keep|could not keep/i.test(($("#main .settings") || {}).textContent || ""), (($("#main .settings") || {}).textContent || "").slice(0, 500));
  { let calls = 0; const was = F.failSet; F.failSet = (p) => (p.startsWith("backup/2026-11-12~") ? (calls++, true) : false);
    await go("November 2026"); $("#fab").click(); await wait(350); setVal($("#f-amt"), "6.60"); $("#sheet").requestSubmit(); await settle();
    t("B7b", "after a failed copy, a save goes straight through without trying the whole copy again", calls === 0 && ents("2026-11").some((e) => e.a === 6.6), calls);
    F.failSet = was; await setPage("backup"); }
  const preNo = snapAll(); { const b = $('[data-act="restore"]'); if (b) b.click(); } await wait(400); { const c = $('.confirm [data-c="1"]'); if (c) c.click(); } await wait(1200);
  t("R16", "Restore refuses while today's copy hasn't been kept (it would be lost), and says why", snapAll() === preNo && /today.s copy/i.test(toastTxt() + (($(".confirm") || {}).textContent || "")) && F.docs["backup/meta"].day === "2026-11-11", [toastTxt(), F.docs["backup/meta"].day]);
  { const c = $('.confirm [data-c="0"]'); if (c) c.click(); } await wait(200);
  F.failSet = null; document.dispatchEvent(new Event("visibilitychange")); await until(() => F.docs["backup/meta"].day === "2026-11-12", 5000);
  await setPage("backup"); { const b = $('[data-act="copyjson"]'); if (b) b.click(); } await wait(300);
  if ($("#bak-text") && !$("#bak-text").hidden) { document.dispatchEvent(new Event("visibilitychange")); await wait(900);
    t("G5", "Copy all data's text box stays open through the page's own redraws", $("#bak-text") && !$("#bak-text").hidden && $("#bak-text").value.length > 1000); }
  await setPage("backup");
  t("L1", "a copy kept after today's first save says when it was taken (it holds some of today)", /taken .*13 Nov/i.test(($("#main .settings") || {}).textContent || "") && !/end of Thu 12 Nov/.test(($("#main .settings") || {}).textContent || "") && !!(F.docs["backup/meta"] || {}).late, (($("#main .settings") || {}).textContent || "").slice(0, 400));
  t("B8", "…and the next try keeps it", F.docs["backup/meta"].day === "2026-11-12" && docPaths().every((p) => !!F.docs["backup/2026-11-12~" + p.replace("/", "~")]));

  { F.push("backup/meta", { ...F.docs["backup/meta"], day: "2026-11-11", late: false });
    await F.device().db.doc("backup/meta").acquire({ holder: "d-other-phone", ttlMs: 20000 });
    document.dispatchEvent(new Event("visibilitychange")); await wait(400);
    F.push("backup/meta", { ...F.docs["backup/meta"], day: "2026-11-12" }); // the other phone finished its copy
    const t0 = Date.now(); await go("November 2026"); $("#fab").click(); await wait(350); setVal($("#f-amt"), "5.50"); $("#sheet").requestSubmit();
    await until(() => ents("2026-11").some((e) => e.a === 5.5), 15000);
    t("L2", "a save waits only until the other phone's copy is in, not the whole lease", ents("2026-11").some((e) => e.a === 5.5) && Date.now() - t0 < 8000, Date.now() - t0);
    delete F.leases["backup/meta"]; }

  // ---- Report bugs and ideas
  await tab("settings"); { const bk = $(".backlink"); if (bk) { bk.click(); await wait(80); } }
  t("F1", "Settings has a Report bugs and ideas page", !!$('[data-setpage="report"]') && /Report bugs and ideas/.test($('[data-setpage="report"]').textContent));
  await setPage("report");
  if ($("#fb-text")) {
  const box = $("#fb-text"), send = $("#fb-send");
  t("U4", "an empty Send looks disabled", +getComputedStyle(send).opacity < 0.7, getComputedStyle(send).opacity);
  t("U5", "the note box uses the app's font at 16 px (iOS doesn't zoom)", parseFloat(getComputedStyle(box).fontSize) >= 16 && !/mono/i.test(getComputedStyle(box).fontFamily), [getComputedStyle(box).fontSize, getComputedStyle(box).fontFamily]);
  t("U6", "the status tag is not drawn like a button", getComputedStyle($("#fb-list .fbst") || document.body).borderStyle === "none" || !$("#fb-list .fbst"));
  t("F2", "a text box and a Send button; Send does nothing while it's empty", box && send && box.tagName === "TEXTAREA" && (send.disabled || (send.click(), await wait(200), !Object.keys(F.docs).some((p) => p.startsWith("feedback/")))));
  setVal(box, "  Week sheet <b>froze</b> after Save  "); await wait(50); send.click(); await until(() => Object.keys(F.docs).some((p) => p.startsWith("feedback/")), 3000);
  const fb = Object.entries(F.docs).filter(([p]) => p.startsWith("feedback/")).map(([, d]) => d)[0] || {};
  t("F3", "Send saves the note to the db with who, when and status open", fb.text === "Week sheet <b>froze</b> after Save" && fb.by === F.me && /^2026-11-13T/.test(fb.at || "") && fb.status === "open" && "V" + fb.app === document.querySelector("meta[name=yumtum-version]").content, fb);
  t("F4", "the box is emptied and the note is listed as Open, shown as text (not HTML)", $("#fb-text").value === "" && /Week sheet <b>froze<\/b> after Save/.test(($("#fb-list") || {}).textContent || "") && !$("#fb-list b") && /Open/.test($("#fb-list").textContent), ($("#fb-list") || {}).innerHTML);
  setVal($("#fb-text"), "x".repeat(2600)); $("#fb-send").click(); await wait(400);
  t("F5", "a note is capped at 2,000 characters", Object.values(F.docs).some((d) => d && d.text && d.text.length === 2000) && !Object.values(F.docs).some((d) => d && d.text && d.text.length > 2000));
  const fbPath = Object.keys(F.docs).find((p) => p.startsWith("feedback/") && F.docs[p].text.startsWith("Week"));
  if (fbPath) F.push(fbPath, { ...F.docs[fbPath], status: "done", reply: "Fixed in V12.7" }); await setPage("report");
  if (fbPath) t("F6", "a note Claude has marked done shows Done and the reply", /Done/.test($("#fb-list").textContent) && /Fixed in V12\.7/.test($("#fb-list").textContent), $("#fb-list").textContent);
  setVal($("#fb-text"), "draft not sent yet"); await tab("log"); await setPage("report");
  t("L3", "a note typed but not sent is still there after leaving the page", ($("#fb-text") || {}).value === "draft not sent yet", ($("#fb-text") || {}).value);
  const failNext = F.failNext; F.failNext = 50; $("#fb-text").focus(); setVal($("#fb-text"), "offline note"); $("#fb-send").click(); $("#fb-text").focus(); await wait(1500); F.failNext = failNext;
  { const tb = ($("#toastroot .toast") || { getBoundingClientRect: () => ({ top: 0, bottom: 0 }) }).getBoundingClientRect(), fb2 = $("#fb-text").getBoundingClientRect();
    t("L4", "the message never covers the note box being typed in", !(tb.bottom > fb2.top && tb.top < fb2.bottom), [tb.top, tb.bottom, fb2.top, fb2.bottom]); $("#fb-text").blur(); await wait(600); }
  t("F7", "if it can't send, the text stays in the box and it says so", $("#fb-text").value === "offline note" && /send/i.test(($("#toastroot") || {}).textContent || ""), ($("#toastroot") || {}).textContent);
  setVal($("#fb-text"), "");
  // the Settings link counts open notes; a list that can't load says so and offers Try again
  await tab("settings"); { const bk = $(".backlink"); if (bk) { bk.click(); await wait(80); } }
  t("U7", "the Report link says how many notes are open", /\d+ open/.test(($('[data-setpage="report"]') || {}).textContent || ""), ($('[data-setpage="report"]') || {}).textContent);
  F.failSet = (p) => p === "feedback"; $('[data-setpage="report"]').click(); await wait(900); F.failSet = null;
  t("U8", "a list that can't load says so, with Try again, and keeps the notes it has", /couldn.t load/i.test(($("#fb-list") || {}).textContent || "") && !!$('[data-act="fbreload"]') && /Week sheet/.test(($("#fb-list") || {}).textContent || ""), ($("#fb-list") || {}).textContent.slice(0, 200));
  { const b = $('[data-act="fbreload"]'); if (b) b.click(); } await wait(600);
  t("U9", "Try again loads it", /Week sheet/.test(($("#fb-list") || {}).textContent || ""));
  } else t("F2", "a text box and a Send button", false);

  // ---- Fix: Save is always on screen in the Add sheet (keyboard down), after a Drinks chip and Credit card
  await go("November 2026"); $("#fab").click(); await wait(400);
  const chip = (root, re) => $$(root + " button").find((b) => re.test(b.textContent));
  const dr = chip("#f-fnb", /^Drinks$/); if (dr) { dr.click(); await wait(150); } const cc = chip("#f-pay", /Credit card/); if (cc) { cc.click(); await wait(150); }
  const sv = $('#sheet [type="submit"]').getBoundingClientRect(), svAdd = $('#sheet [data-act="saveadd"]').getBoundingClientRect();
  { const db = $("#f-date-btn"); db.click(); await wait(700); const cal = $("#f-cal"), row = $("#sheet > .btnrow:last-child");
    const cb = cal.getBoundingClientRect(), rt = row.getBoundingClientRect().top;
    t("L5", "the date calendar opens fully above the Save row", !cal.hidden && cb.bottom <= rt + 1, [cb.bottom, rt]);
    db.click(); await wait(300); }
  t("X1b", "Save and Save & add another sit on one line, even at 320", Math.abs(sv.top - svAdd.top) < 2, [sv.top, svAdd.top]);
  t("X1", "Save stays on screen after picking Drinks and Credit card", sv.bottom <= innerHeight && sv.top >= 0 && document.elementFromPoint(sv.left + sv.width / 2, sv.top + sv.height / 2).closest('[type="submit"]'), [sv.top, sv.bottom, innerHeight]);
  $('[data-act="close"]').click(); await wait(80); { const d = $('.confirm [data-c="1"]'); if (d) d.click(); } await wait(350);

  // ---- Fix: + on a future month starts on its 1st
  await go("December 2026"); $("#fab").click(); await wait(350);
  t("X2", "+ while viewing December (a future month) starts on 1 Dec", $("#f-date").value === "2026-12-01", $("#f-date").value);
  $('[data-act="close"]').click(); await wait(350); await go("November 2026");

  // ---- Fix: the credit card chart keeps its limit when budgets differ (10% of each month's own budget)
  F.push("config/settings", { ...F.docs["config/settings"], budgets: { ...F.docs["config/settings"].budgets, "2026-11": 3000 } }); await wait(400);
  await tab("summary"); $('[data-act="sumtab"][data-v="budget"]').click(); await wait(500); { const c = $("#ctrend"); if (c) c.scrollIntoView(); } await wait(300);
  const ref = $("#ctrend .refline"), ys = ref ? [...new Set((ref.getAttribute("d") || "").match(/[-\d.]+/g).filter((_, i) => i % 2))] : [];
  t("X3", "with a $3,000 November and $1,600 before it, the limit line steps up to November's", ref && ys.length >= 2, ref && ref.getAttribute("d"));
  t("X4", "its label gives November's limit, $300", /limit \$300/.test(($("#ctrend svg") || {}).textContent || ""), ($("#ctrend svg") || {}).textContent);
  F.push("config/settings", { ...F.docs["config/settings"], budgets: { ...F.docs["config/settings"].budgets, "2026-11": 800 } }); await wait(500); { const c = $("#ctrend"); if (c) c.scrollIntoView(); } await wait(300);
  const note = ($("#ctrend .tnotes") || {}).textContent || "", lab = [...$$("#ctrend svg text")].find((x) => /limit/.test(x.textContent)), line = $("#ctrend svg polyline, #ctrend svg path.tline") ;
  t("X4b", "with budgets that differ, the note gives the last month's limit ($80 in November)", /\$80 in November/.test(note), note);
  const crosses = (() => { if (!lab) return false; const b = lab.getBoundingClientRect(), pts = $$("#ctrend svg circle").map((c) => c.getBoundingClientRect()).map((r) => [r.left + r.width / 2, r.top + r.height / 2]).sort((a, b2) => a[0] - b2[0]);
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; const lo = Math.max(b.left, x0), hi = Math.min(b.right, x1); if (lo >= hi) continue; const yA = y0 + ((y1 - y0) * (lo - x0)) / (x1 - x0 || 1), yB = y0 + ((y1 - y0) * (hi - x0)) / (x1 - x0 || 1); if (Math.max(yA, yB) > b.top && Math.min(yA, yB) < b.bottom) return true; } return false; })();
  t("X4c", "the limit label never sits on the spending line", !crosses, lab && lab.getBoundingClientRect());
  { const sc = $("#ctrend .trend-scroll"), labs = [...$$("#ctrend svg text")].filter((x) => /limit/.test(x.textContent)), r = sc && sc.getBoundingClientRect();
    t("L6", "the limit label is never cut off at the chart's edge", labs.every((l) => { const b = l.getBoundingClientRect(); return b.left >= r.left - 1 && b.right <= r.right + 1; }), labs.map((l) => [l.getBoundingClientRect().left, l.getBoundingClientRect().right, r.left, r.right])); }

  // ---- Fix: a Settings name typed and not yet left is asked about when a tab is tapped (iOS may not blur on a tab)
  await setPage("people"); const pn = $("[data-p-name]") || document.createElement("input"); const pWas = pn.value; pn.focus(); setVal(pn, pWas + " Z");
  $('[data-tab="log"]').click(); await wait(250);
  t("X5", "tapping a tab with an unsaved name asks Save/Cancel and stays on Settings", !!$(".confirm") && !!$("#main .settings"), [!!$(".confirm"), !!$("#main .settings")]);
  await cfm(false);
  t("X6", "Cancel keeps the old name", ((F.docs["config/settings"].people || []).find((p) => p.name === pWas) || null) !== null);

  // ---- Fix: an edit landing on an entry the other phone deleted keeps the edit and says so
  await go("November 2026"); const tgt = ents("2026-11").find((e) => e.d === "2026-11-11" && e.c === "fnb");
  F.hold(); { const d = JSON.parse(JSON.stringify(F.docs["months/2026-11"])); d.entries = d.entries.filter((e) => e.id !== tgt.id); d.deleted = [...(d.deleted || []), { ...tgt, del: new Date().toISOString(), delBy: "u_sam_test_id_00000000b" }]; F.docs["months/2026-11"] = d; }
  $(`.entry[data-edit="${tgt.id}"]`).click(); await wait(200); setVal($("#f-rm"), "edited offline"); $("#sheet").requestSubmit(); await settle(); F.release(); await wait(400);
  t("X7", "the edit is kept (nothing lost)", ents("2026-11").some((e) => e.id === tgt.id && e.rm === "edited offline"));
  t("X8", "…and a message says it had been deleted on the other phone", /deleted on the other phone/.test(($("#toastroot") || {}).textContent || ""), ($("#toastroot") || {}).textContent);

  await wait(6500); const tgt2 = ents("2026-11").find((e) => e.d === "2026-11-11" && e.c === "fnb" && e.id !== tgt.id);
  F.hold(); { const d = JSON.parse(JSON.stringify(F.docs["months/2026-11"])); d.entries = d.entries.filter((e) => e.id !== tgt2.id); d.deleted = [...(d.deleted || []), { ...tgt2, del: new Date().toISOString(), delBy: F.me }]; F.docs["months/2026-11"] = d; }
  $(`.entry[data-edit="${tgt2.id}"]`).click(); await wait(200); setVal($("#f-rm"), "edited on the iPad"); $("#sheet").requestSubmit(); await settle(); F.release(); await wait(400);
  t("X9", "deleted by the same person on another device: the message says another device", /deleted on another device/.test(($("#toastroot") || {}).textContent || ""), ($("#toastroot") || {}).textContent);
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
