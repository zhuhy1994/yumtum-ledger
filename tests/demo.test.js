// YumTum V14 demo (.audit/index-demo.html, built from demo.js): the whole app on a pretend database in this browser,
// seeded with made-up spending. No Firebase, no sign-in, no gate; add, edit, delete, weeks, budgets and Summary work;
// what's done is kept in this browser (localStorage) and another tab sees it, like a second phone.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const SAVED = window.YumTumShell ? /^\s*Saved in this app\s*$/ : /^\s*Saved in this browser\s*$/; // what the pill says
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 6000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(50); } return false; };
  const setVal = (s, v) => { const el = typeof s === "string" ? $(s) : s; el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
  const KEY = "yumtum-demo-db-v1", store = () => JSON.parse(localStorage.getItem(KEY) || "{}");
  const ym = new Date().toISOString().slice(0, 7), month = () => (store()["months/" + ym] || { entries: [] }).entries;
  const text = () => document.body.innerText;
  const tab = async (n) => { $(`[data-tab="${n}"]`).click(); await wait(300); };
  const confirmBy = async (re) => { await until(() => $(".confirm")); const b = [...$$(".confirm button")].find((x) => re.test(x.textContent)); if (b) b.click(); await wait(400); return !!b; };
  await until(() => $$(".entry").length > 3, 8000); await tab("log");
  // V14: the browser's own storage (the page's localStorage is the demo's prefixed view of it); a blank frame on the same
  // address sees it as the real app would
  const raw = await new Promise((r) => { const f = document.createElement("iframe"); f.style.display = "none"; f.onload = () => r(f.contentWindow.localStorage); document.body.appendChild(f); });
  const ownerKeys = () => Object.keys(raw).filter((k) => k.startsWith("yumtum") && !k.startsWith("yumtum-demo:")).sort().map((k) => k + "=" + raw.getItem(k)).join("\n");
  raw.setItem("yumtum-member", "1"); raw.setItem("yumtum-pending-v8", '{"owner":"unsent"}'); // as an owner's phone would hold them
  const owners0 = ownerKeys();
  // in the apps (V15) the owner's waiting changes are in the app's own files: the demo leaves those alone too
  const files = window.YumTumShell && window.Capacitor.registerPlugin("Keep"); if (files) await files.set({ key: "yumtum-pending-v8", value: '{"owner":"unsent"}' });

  // ---- 1. it opens straight into a ledger of made-up spending, with nothing of the real one
  t("O1", "no sign-in: the ledger opens with entries, and no gate", $$(".entry").length > 3 && !$("#gate"), $$(".entry").length);
  const app = !!window.YumTumShell; // V15: in the apps it says so, and has its own way out
  t("O2", "the bar says it's a demo, with Start over (the rest of it: demo-bar.test.js)", /^Demo · sample data, kept in this (browser|app)/.test(($("#demo-bar") || {}).textContent || "") && !!$("#demo-reset") && !!$("#demo-out") === app);
  if (app) { const b = $("#demo-bar").getBoundingClientRect(); t("O2b", "in the apps the bar fills the top, from side to side", b.left <= 0.5 && b.right >= innerWidth - 0.5 && b.top <= 0.5, [b.left, b.right, b.top, innerWidth]); }
  const all = JSON.stringify(store());
  t("O3", "the made-up people are Both, Alex and Sam, and no one else; no real email", /"Alex"/.test(all) && /"Sam"/.test(all) && !/@gmail/.test(all + text()) && JSON.stringify(window.__demoPeople = (Object.values(store()).map((d) => d && d.people).find(Array.isArray) || []).map((p) => p.name)) === '["Both","Alex","Sam"]', window.__demoPeople);
  t("O4", "none of the test seeds’ places are in it", !/Lantern Coffee|Flint Coffee|Kopi & Crumbs|Bun Parade|Kaya Den/.test(all), all.match(/Lantern Coffee|Flint Coffee|Kopi & Crumbs|Bun Parade|Kaya Den/));
  const ext = performance.getEntriesByType("resource").map((r) => r.name).filter((u) => !u.startsWith(location.origin));
  t("O5", "nothing is loaded from anywhere else (no Firebase, no Google)", ext.length === 0 && !window.firebase, ext);
  t("O6", "the pill says Saved in this browser, since nothing is synced", SAVED.test(($("#sync") || {}).textContent || ""), ($("#sync") || {}).textContent);
  $('[data-tab="settings"]').click(); await wait(300);
  t("O7", "Settings says nothing about changes waiting to save: the demo sends nothing anywhere (V14.4)", !!$(".appver") && !$("#keepline") && !/waiting to save/.test($("#main").textContent));
  $('[data-tab="log"]').click(); await wait(300);

  t("O7", "the pill stays on one line beside the name", $("#sync").getBoundingClientRect().height < 30 && $("#sync").getBoundingClientRect().right <= innerWidth, [$("#sync").getBoundingClientRect().height, innerWidth]);
  t("O8", "the demo has its own description, and no address of the real site", /sample data/i.test((document.querySelector('meta[name="description"]') || {}).content || "") && !document.querySelector('meta[property="og:url"]'));

  // ---- 2. a day's use: add, edit, delete
  const n0 = month().length;
  $("#fab").click(); await wait(450); setVal("#f-amt", "12.34"); { const ty = $('[data-f-type="lunch"]'); if (ty) ty.click(); } await wait(100);
  { const v = $("#f-venue"); if (v) setVal(v, "Demo Diner"); } $("#sheet").requestSubmit();
  await until(() => month().some((e) => e.a === 12.34) && SAVED.test($("#sync").textContent)); // wait for the save, not a fixed time
  const added = month().find((e) => e.a === 12.34);
  t("D1", "an added lunch is saved (kept in this browser)", !!added && month().length === n0 + 1 && SAVED.test($("#sync").textContent), [month().length, n0]);
  await until(() => $(`.entry[data-edit="${added && added.id}"]`));
  $(`.entry[data-edit="${added.id}"]`).click(); await wait(400); setVal("#f-amt", "15.00"); $("#sheet").requestSubmit(); await until(() => (month().find((e) => e.id === added.id) || {}).a === 15);
  t("D2", "editing its amount saves", (month().find((e) => e.id === added.id) || {}).a === 15, month().find((e) => e.id === added.id));
  $(`.entry[data-edit="${added.id}"]`).click(); await wait(400); $('[data-act="delete"]').click(); await confirmBy(/^Delete/);
  await wait(400);
  t("D3", "deleting it removes it", !month().some((e) => e.id === added.id) && !$("#sheet"), month().some((e) => e.id === added.id));
  t("D4", "and Recently deleted can bring it back for 30 days", ((store()["months/" + ym] || {}).deleted || []).some((e) => e.id === added.id));

  // ---- 3. weeks
  t("W1", "the month has its weeks (Monday to Sunday)", $$("#weeks .wk:not(.all):not(.add)").length >= 2, $$("#weeks .wk").map((b) => b.textContent));
  $$("#weeks .wk:not(.all):not(.add)")[0].click(); await wait(300);
  t("W2", "a week shows its days and what was spent", /\d+\s*days?/.test(($("#weekinfo") || {}).textContent || "") && $$(".entry").length > 0, ($("#weekinfo") || {}).textContent);
  $('[data-week=""]').click(); await wait(200);

  // ---- 4. budget
  await tab("settings");
  setVal("#budget-amt", "1600"); await wait(150);
  if ($(".confirm")) await confirmBy(/^Apply only to/);
  await wait(400);
  t("B1", "a budget change for this month is saved", (store()["config/settings"].budgets || {})[ym] === 1600, (store()["config/settings"].budgets || {})[ym]);
  await tab("log");
  t("B2", "the budget card shows it", /1,600/.test(($("#budget") || {}).textContent || ""), ($("#budget") || {}).textContent.slice(0, 120));

  // ---- 5. Summary
  await tab("summary");
  t("S1", "Summary shows the month's food habits", /\$\d/.test($("#main").textContent) && $("#main").textContent.length > 200, $("#main").textContent.slice(0, 120));
  { const mb = $('[data-act="sumtab"][data-v="budget"]'); if (mb) { mb.click(); await wait(300); } }
  t("S2", "and Month by month lists the seeded months", $("#main").textContent.split(/used/).length - 1 >= 2, $("#main").textContent.slice(0, 160));
  await tab("log");

  // ---- 6. another tab is another phone: its save shows here
  const other = store(), m = other["months/" + ym];
  m.entries = [...m.entries, { id: "tab2-1", d: m.entries[m.entries.length - 1].d, c: "fnb", t: "dinner", pl: "Second Tab Bistro", n: "Dinner (Second Tab Bistro)", a: 23.45, w: "sam", o: 99, vt: null, u: new Date().toISOString(), by: "demo-you" }];
  const nv = JSON.stringify(other); localStorage.setItem(KEY, nv);
  dispatchEvent(new StorageEvent("storage", { key: "yumtum-demo:" + KEY, newValue: nv })); // another tab sees the real, prefixed key
  t("T1", "a save from another tab shows here (like the other phone)", await until(() => /Second Tab Bistro/.test(text()), 3000), "");

  // ---- 7. kept in this browser: a fresh load (a second copy of the page) opens on what was saved, not a new seed
  const fr = document.createElement("iframe"); fr.style.cssText = "position:fixed;left:0;top:0;width:390px;height:700px;opacity:0;pointer-events:none"; fr.src = location.pathname;
  document.body.appendChild(fr);
  const kept = await until(() => /Second Tab Bistro/.test(fr.contentDocument.body.innerText) && (fr.contentDocument.body.innerText.match(/\$1,600/) || []).length > 0, 8000);
  t("P1", "a fresh load opens on what was saved (the other tab's entry, the new budget)", kept, "");
  fr.remove();

  // ---- 8. Start over asks first
  window.confirm = () => false; $("#demo-reset").click(); await wait(200);
  t("R1", "Start over asks first; No keeps everything", month().some((e) => e.id === "tab2-1"));

  // ---- 9. V14: at /demo/ on the real site's address, the demo keeps to its own keys
  const demoKeys = Object.keys(raw).filter((k) => k.startsWith("yumtum-demo:"));
  t("K1", "everything the demo keeps is under yumtum-demo: (its data, and the app's own settings like the tab)", demoKeys.includes("yumtum-demo:yumtum-demo-db-v1") && demoKeys.some((k) => /^yumtum-demo:yumtum-(view|device)$/.test(k)), demoKeys);
  t("K2", "after adding, editing, deleting and settings, the real app's keys are exactly as they were", ownerKeys() === owners0, [owners0, ownerKeys()]);
  if (files) { const f = (await files.all()).values; t("K2b", "nor are the owner's waiting changes in the app's files, or anything added to them", f["yumtum-pending-v8"] === '{"owner":"unsent"}' && !f["yumtum-draft"], f); await files.remove({ key: "yumtum-pending-v8" }); }
  localStorage.clear(); // what Start over does before it reloads
  t("K3", "Start over clears only the demo's keys: an owner's sign-in and unsent saves stay", !Object.keys(raw).some((k) => k.startsWith("yumtum-demo:")) && raw.getItem("yumtum-member") === "1" && raw.getItem("yumtum-pending-v8") === '{"owner":"unsent"}', Object.keys(raw));
  raw.removeItem("yumtum-member"); raw.removeItem("yumtum-pending-v8");
  const scripts = [...document.scripts].map((x) => x.src).filter(Boolean), html = document.documentElement.outerHTML;
  t("K4", "the demo page never loads Firebase or Google sign-in", !scripts.length && !/gstatic\.com|firebase-auth|initializeApp|getAuth/.test(html) && !window.firebase, scripts);
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
