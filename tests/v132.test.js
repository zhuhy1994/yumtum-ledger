// V13.2 (written before the code): a note (Remarks) on Blocked dates totals, and the Remarks hint.
// Fixture: made-up data as of 12 Nov (fake db) on 13 Nov; Travel is the blocked-dates category, 18–22 Jul is a blocked range.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake;
  const pendingNow = () => { try { return Object.keys(JSON.parse(localStorage.getItem("yumtum-pending-v8") || "{}")).length; } catch (e) { return 0; } };
  const settle = async () => { await wait(150); for (let i = 0; i < 300 && pendingNow(); i++) await wait(10); await wait(80); };
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const MN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], idx = (l) => { const [m, y] = l.split(" "); return +y * 12 + MN.indexOf(m); };
  const go = async (label) => { $('[data-tab="log"]').click(); await wait(200); for (let i = 0; i < 12 && $("#mlabel").textContent !== label; i++) { $(idx(label) < idx($("#mlabel").textContent) ? "#prev" : "#next").click(); await wait(150); } };
  const travel = () => (F.docs["months/2026-07"].entries || []).filter((e) => e.c === "travel" && e.d === "2026-07-18");
  const shown = (id) => { const el = $(id); return el && !el.hidden && el.offsetParent !== null; };
  await wait(1200);
  await go("November 2026"); $("#fab").click(); await wait(400);
  t("H1", "the Remarks hint says notes aren't counted in totals", $("#f-rm").placeholder === "Notes, not counted in totals", $("#f-rm").placeholder);
  $(".blkmode").click(); await wait(200);
  t("B1", "Blocked shows the Remarks box", shown("#f-rm"));
  const before = travel(), was = before.length ? before[0].rm || "" : "";
  $('[data-f-brange="2026-07-18"]').click(); await wait(150); setVal("#f-amt", "20"); setVal("#f-rm", "Hotel top-up"); $("#sheet").requestSubmit(); await settle();
  const t1 = travel();
  t("B2", "the note is saved with the total (added after any note it had)", t1.length === 1 && (t1[0].rm || "").endsWith("Hotel top-up") && (!was || t1[0].rm.startsWith(was + " · ")), t1.map((e) => e.rm));
  await go("July 2026"); { const wm = $('[data-week=""]'); if (wm) { wm.click(); await wait(200); } }
  const row = $('[data-editblk="travel|2026-07-18"]');
  t("B3", "the Blocked dates row shows the note", row && /Hotel top-up/.test(row.textContent), row && row.textContent);
  $("#fab").click(); await wait(400); $(".blkmode").click(); await wait(150); $('[data-f-brange="2026-07-18"]').click(); await wait(150);
  setVal("#f-amt", "5"); setVal("#f-rm", "Taxi"); $("#sheet").requestSubmit(); await settle();
  t("B4", "a second add keeps both notes, in order", / · Hotel top-up · Taxi$|^Hotel top-up · Taxi$/.test(travel()[0].rm || ""), travel()[0].rm);
  $("#fab").click(); await wait(400); $(".blkmode").click(); await wait(150); $('[data-f-brange="2026-07-18"]').click(); await wait(150);
  setVal("#f-amt", "1"); $("#sheet").requestSubmit(); await settle();
  t("B5", "an add with no note leaves the note as it was", /Hotel top-up · Taxi$/.test(travel()[0].rm || ""), travel()[0].rm);
  { const r2 = $('[data-editblk="travel|2026-07-18"]'); if (r2) { r2.click(); await wait(400); } }
  t("B6", "editing the total shows its note", /Hotel top-up · Taxi$/.test(($("#f-rm") || {}).value || ""), ($("#f-rm") || {}).value);
  setVal("#f-rm", "Whole trip"); $("#sheet").requestSubmit(); await settle();
  t("B7", "editing replaces the note", travel()[0].rm === "Whole trip", travel()[0].rm);
  { const r3 = $('[data-editblk="travel|2026-07-18"]'); if (r3) { r3.click(); await wait(400); } }
  setVal("#f-rm", ""); $("#sheet").requestSubmit(); await settle();
  t("B8", "and clearing it removes the note", !travel()[0].rm, travel()[0].rm);
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
