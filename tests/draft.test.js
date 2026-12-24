// V14.6 (written before the code): a half-typed expense survives the phone closing the page. The next tap on + brings it back, with Discard;
// it stays on this phone, and nothing reaches the ledger without Save. Each "opening" of the app is a frame of the same page: taking the
// frame away is what the phone does, with no chance to close the form. Runs on .audit/index-web.html as Alex.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  let F = null, D = null, W = null; const $ = (q) => D.querySelector(q), all = (q) => [...D.querySelectorAll(q)];
  const open = async (change = {}) => {
    const q = new URLSearchParams(location.search); q.delete("autorun"); q.delete("t"); Object.entries(change).forEach(([k, v]) => q.set(k, v));
    F = document.createElement("iframe"); F.style.cssText = `position:fixed;inset:0;width:${innerWidth}px;height:${innerHeight}px;border:0;z-index:999;background:#fff`; F.src = location.pathname + "?" + q; document.body.appendChild(F);
    await until(() => F.contentDocument && F.contentDocument.querySelectorAll(".entry").length > 5, 12000); D = F.contentDocument; W = F.contentWindow;
    $('[data-tab="log"]').click(); await wait(250);
  };
  const gone = async () => { F.remove(); await wait(150); }; // the phone closes the page
  const set = (q, v) => { const e = $(q); e.value = v; e.dispatchEvent(new W.Event("input", { bubbles: true })); };
  const plus = async () => { $("#fab").click(); await until(() => $("#sheet")); await wait(250); };
  const val = (q) => ($(q) || {}).value, on = (q) => (($(q + '[aria-pressed="true"]') || {}).textContent || "").trim();
  const saved = (amt) => W.__fbMock.M.docs["months/2026-11"].entries.filter((e) => e.a === amt), KEY = "yumtum-draft", kept = () => localStorage.getItem(KEY);
  const close = async (answer) => { $('#sheetroot [aria-label="Close"]').click(); await wait(300); const c = $(".confirm"); if (c && answer) { c.querySelector(answer === "discard" ? '[data-c="1"]' : '[data-c="0"]').click(); } await wait(500); return c ? c.textContent : ""; };
  const asked = () => (($(".confirm") || {}).textContent || "");
  localStorage.removeItem(KEY);

  // ---- 1. the phone closes the page half way through
  await open(); await plus(); $('[data-f-type="dinner"]').click(); await wait(200); set("#f-amt", "23.45"); set("#f-venue", "Half Moon"); set("#f-rm", "window seat");
  $('[data-f-who="alex"]').click(); await wait(700);
  $('[data-f-who="both"]').click(); await wait(60); const quick = JSON.parse(kept() || "{}"); $('[data-f-who="alex"]').click(); await wait(400);
  t("A0", "a choice is kept at once: a phone can close the page right after it", ((quick.s || {}).w) === "both", quick.s && quick.s.w);
  t("A1", "it's kept on this phone while it's being typed", !!kept(), kept()); await gone();
  await open(); t("A2", "opening the app again shows the Log, not the form", !$("#sheet") && all(".entry").length > 5);
  t("A3", "and nothing went to the ledger", !saved(23.45).length, saved(23.45).length);
  await plus(); const all4 = [val("#f-amt"), val("#f-venue"), val("#f-rm"), on("[data-f-type]"), on("[data-f-who]")];
  t("A4", "the next + brings back the amount, name, remark, type and person", all4.join("|") === "23.45|Half Moon|window seat|Dinner|Alex", all4);
  const note = $("#f-draft"); t("A5", "a line says it isn't saved yet, with Discard", !!note && /isn’t saved yet|not saved yet/i.test(note.textContent) && !!note.querySelector("button") && /Discard/.test(note.textContent) && note.querySelector("button").getBoundingClientRect().height >= 44, note && note.textContent);
  t("A6", "nothing scrolls sideways", D.documentElement.scrollWidth <= W.innerWidth, [D.documentElement.scrollWidth, W.innerWidth]);
  const q1 = await close("keep"); t("A7", "closing it asks first, as for any typed expense", /This expense won.t be saved/.test(q1) && !!$("#sheet") && val("#f-amt") === "23.45", q1);

  // ---- 2. Discard, and changing your mind
  $("#f-draft button").click(); await wait(500);
  t("B1", "Discard gives an empty form", !!$("#sheet") && val("#f-amt") === "" && !val("#f-venue") && val("#f-rm") === "" && !$("#f-draft"), [val("#f-amt"), val("#f-venue"), val("#f-rm")]);
  t("B2", "and it's gone from the phone", !kept(), kept());
  const undo = all("#toastroot button").find((b) => /Undo/.test(b.textContent)); t("B3", "a message offers Undo", !!undo, ($("#toastroot") || {}).textContent);
  if (undo) { undo.click(); await wait(400); } t("B4", "Undo puts it back", val("#f-amt") === "23.45" && val("#f-venue") === "Half Moon" && val("#f-rm") === "window seat", [val("#f-amt"), val("#f-venue")]);

  // ---- 3. saving it: once, and then it's over
  await wait(700); { const f = $("#sheet"); f.requestSubmit(); f.requestSubmit(); } await until(() => !$("#sheet")); await until(() => saved(23.45).length); await wait(300);
  const e = saved(23.45)[0] || {}; t("C1", "Save, twice in a row, puts it in the ledger once, as typed", saved(23.45).length === 1 && e.pl === "Half Moon" && e.rm === "window seat" && e.t === "dinner" && e.w === "alex", e);
  await wait(700); await plus(); t("C2", "the next + is empty", val("#f-amt") === "" && !$("#f-draft"), val("#f-amt")); await close(); await gone();
  await open(); await plus(); t("C3", "and so is the one after opening the app again", val("#f-amt") === "" && !$("#f-draft") && !kept(), [val("#f-amt"), kept()]);

  // ---- 4. closed by hand: gone for good, as before
  set("#f-amt", "7.12"); await wait(500); await close("discard"); t("D1", "Discard expense closes it and forgets it", !$("#sheet") && !kept(), kept()); await gone();
  await open(); await plus(); t("D2", "it doesn't come back", val("#f-amt") === "" && !$("#f-draft"), val("#f-amt"));
  $('[data-f-type="lunch"]').click(); await wait(600); t("D3", "a form with nothing typed isn't kept", !kept(), kept()); await close(); await wait(200);
  all(".entry[data-edit]")[0].click(); await until(() => $("#sheet")); await wait(300); set("#f-rm", "changed"); await wait(600); t("D4", "changing an expense that's already saved isn't mixed up with it", !kept(), kept()); await close("discard");

  // ---- 5. Save & add another starts empty
  await plus(); set("#f-amt", "8.20"); await wait(500); $('[data-act="saveadd"]').click(); await until(() => saved(8.2).length); await wait(500);
  t("E1", "after Save & add another, nothing is left over", val("#f-amt") === "" && !kept(), [val("#f-amt"), kept()]); await close();

  // ---- 6. whose it is, and which day
  await plus(); set("#f-amt", "9.30"); await wait(500); await gone();
  await open({ fbuser: "sam" }); await plus(); t("F1", "someone else signing in on this phone doesn't see it", val("#f-amt") === "" && !$("#f-draft"), val("#f-amt")); await close(); await gone();
  localStorage.setItem(KEY, kept() || "null"); await open(); await plus(); set("#f-amt", "9.41"); await wait(500); await gone();
  await open({ now: "2026-11-14" }); await plus(); t("F2", "typed for that day's date and opened the next day: the date is today's, and the form says so", val("#f-amt") === "9.41" && val("#f-date") === "2026-11-14" && /13 Nov/.test(($("#f-draft") || {}).textContent) && /now set to today/.test($("#f-draft").textContent), [val("#f-amt"), val("#f-date"), ($("#f-draft") || {}).textContent]);
  t("F2a", "and it still fits", D.documentElement.scrollWidth <= W.innerWidth && $("#f-draft button").getBoundingClientRect().right <= W.innerWidth); await close("discard"); await gone();
  await open(); await plus(); set("#f-amt", "9.45"); set("#f-date", "2026-11-10"); await wait(500); await gone();
  await open({ now: "2026-11-14" }); await plus(); t("F2b", "a day picked by hand stays as picked", val("#f-amt") === "9.45" && val("#f-date") === "2026-11-10" && !/now set to/.test($("#f-draft").textContent), [val("#f-date"), ($("#f-draft") || {}).textContent]); await close("discard"); await gone();
  // a category that counts by the week: the week moves on too, unless it was picked by hand (made-up weeks: 1 to 8 and 9 to 15 Nov)
  const wkOn = () => (($('[data-f-wk][aria-pressed="true"]') || { dataset: {} }).dataset.fWk) || null, says = () => ($("#f-draft") || {}).textContent || "";
  await open({ now: "2026-11-07" }); await plus(); $('[data-f-cat="grocery"]').click(); await wait(250); set("#f-amt", "9.46"); await wait(400); const w1 = wkOn(); await gone();
  await open(); await plus(); t("F2c", "for a week's shopping, it moves to this week, and says so", w1 === "week25" && wkOn() === "week26" && /now set to this week/.test(says()), [w1, wkOn(), says()]); await close("discard"); await gone();
  await open(); await plus(); $('[data-f-cat="grocery"]').click(); await wait(250); set("#f-amt", "9.47"); $('[data-f-wk="week25"]').click(); await wait(400); await gone();
  await open({ now: "2026-11-14" }); await plus(); t("F2d", "a week picked by hand stays", val("#f-amt") === "9.47" && wkOn() === "week25" && !/now set to/.test(says()), [wkOn(), says()]); await close("discard"); await gone();
  await open(); await plus(); set("#f-amt", "9.55"); await wait(500); await gone();
  await open({ now: "2026-12-02" }); const before = ($("#main") || D.body).textContent.length; await plus(); t("F3", "opened weeks later, it's too old to bring back", val("#f-amt") === "" && !$("#f-draft"), [val("#f-amt"), before]); await close(); await gone();
  await open(); await plus(); set("#f-amt", "9.66"); await wait(500); await gone(); localStorage.setItem(KEY, "{broken"); await open(); await plus(); t("F4", "a damaged copy is ignored", !!$("#sheet") && val("#f-amt") === "", val("#f-amt")); await close(); await gone();

  // ---- 7. signing out clears it
  await open(); await plus(); set("#f-amt", "9.71"); await wait(500); const had = !!kept(); $('#sheetroot [aria-label="Close"]').click(); await wait(300); if ($(".confirm")) { $('.confirm [data-c="0"]').click(); await wait(300); }
  $("#sheetroot").innerHTML = ""; const so = D.createElement("button"); so.dataset.act = "signout"; $("#main").appendChild(so); D.querySelectorAll("[inert]").forEach((x) => (x.inert = false)); so.click(); await wait(600);
  t("G1", "signing out clears it from the phone", had && !kept(), [had, kept()]); await gone();

  // ---- 8. + just after midnight, before the page has noticed the new day
  await open(); { const D0 = W.Date; W.Date = class extends D0 { constructor(...a) { if (a.length) super(...a); else super(D0.now() + 864e5); } static now() { return D0.now() + 864e5; } }; }
  await plus(); t("H1", "+ just after midnight gives the new day", val("#f-date") === "2026-11-14", val("#f-date")); await close(); await gone();
  localStorage.removeItem(KEY);
  return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})()
