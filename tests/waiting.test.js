// V14.4 (written before the fix): changes waiting to save are looked after on the phone.
// Protected storage: a member's app asks the browser to protect it, once, and Settings says what the browser answered.
// A full phone: when the queue can't be written to the phone, the app says so until the change is saved, instead of nothing.
// Runs on .audit/index-web.html as Alex, signed in (.audit/fb-mock.js). ?fbkeep=yes|no|held is the browser's answer.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 5000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const M = window.__fbMock.M, MONTH = "months/2026-11", KEY = "yumtum-pending-v8", ANSWER = new URLSearchParams(location.search).get("fbkeep");
  const pill = () => $("#sync"), say = () => pill().querySelector("span").textContent;
  const toastText = () => { const e = $("#toastroot .toast"); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; };
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const open = async () => { $("#fab").click(); await until(() => !!$("#f-amt"), 2000); await wait(300); };
  const add = async (amt) => { await open(); setVal($("#f-amt"), amt); $("#sheet").requestSubmit(); await until(() => !$("#f-amt"), 2000); };
  const landed = (amt) => (M.docs[MONTH].entries || []).filter((e) => e.a === +amt).length;
  const stored = () => window.localStorage.getItem(KEY) || "";
  const trace = () => ((M.docs["diag/weekmove"] || {}).log || []).filter((x) => x.ev === "queue-not-kept");
  const PILL = "Not saved yet: keep app open", WARN = "Not saved on this phone yet. Keep YumTum open until it says “Synced”.";
  // a phone with no room: only writes of the queue fail, as they do when the browser's storage is full
  let full = false; const set0 = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (full && k === KEY) throw new DOMException("no room", "QuotaExceededError"); return set0.call(this, k, v); };
  const out = (on) => { M.failPaths = on ? (p, w) => w && p.startsWith("months/") : null; };
  const back = async () => { out(false); dispatchEvent(new Event("online")); return until(() => say() === "Synced", 9000); };
  const start = $('[data-tab="log"]'); if (start) start.click();

  await until(() => $$(".entry").length > 5 && say() === "Synced", 12000);
  t("A0", "the ledger opens, synced", say() === "Synced", say());

  // ---- 1. protected storage
  await wait(300);
  t("K1", ANSWER === "held" ? "storage that is already protected isn't asked for again" : "the app asks the browser to protect its storage, once", M.keep.asked === (ANSWER === "held" ? 0 : 1), M.keep.asked);
  t("K2", "it asks only once the person is known to be a member", ANSWER === "held" || (M.keep.before || []).includes("config/people"), M.keep.before);
  $('[data-tab="settings"]').click(); await wait(300);
  const line = $("#keepline"), yes = ANSWER !== "no";
  t("K3", "Settings says what the browser answered", !!line && line.textContent.trim() === (yes ? "Changes waiting to save: protected on this phone" : "Changes waiting to save: not protected. Wait for “Synced” before closing."), line && line.textContent);
  t("K4", "the line is 13 px or more, sits under the version and stays on the screen", !!line && parseFloat(getComputedStyle(line).fontSize) >= 13 && line.getBoundingClientRect().top >= $(".appver").getBoundingClientRect().bottom - 1 && line.scrollWidth <= line.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth);
  t("K4b", "the demo's credit isn't in the owners' Settings (V15)", !$(".credit") && !/Designed by/.test(document.body.innerText));
  $('[data-tab="log"]').click(); await wait(300);

  // ---- 2. a full phone, but the network is fine: the change lands at once, so there's nothing to warn about
  full = true;
  await add("6.51"); await until(() => say() === "Synced" && landed("6.51"), 6000);
  t("F1", "with no room on the phone, a save that goes straight through lands", landed("6.51") === 1 && say() === "Synced", [landed("6.51"), say()]);
  await wait(2200);
  t("F2", "and no warning follows it", !/Not saved/.test(toastText() + say()), [toastText(), say()]);

  // ---- 3. a full phone and no network: the change is only in the open app, and it says so
  out(true); await add("7.27");
  const warned = await until(() => say() === PILL, 6000);
  t("W1", "the pill says the change isn't saved yet and to keep the app open", warned, say());
  t("W2", "its dot is amber", pill().classList.contains("off") && !pill().classList.contains("live") && !pill().classList.contains("bad"), pill().className);
  t("W3", "a message says it in full", await until(() => toastText() === WARN, 2000), toastText());
  t("W4", "it's true: the change isn't in the phone's storage", !stored().includes("7.27"), stored().length);
  const p = pill(), h1 = p.parentElement.querySelector("h1");
  t("W5", "the pill fits in the header", p.scrollWidth <= p.clientWidth + 1 && p.getBoundingClientRect().right <= innerWidth && h1.getBoundingClientRect().right <= p.getBoundingClientRect().left + 1 && p.getBoundingClientRect().height < 26, [p.scrollWidth, p.clientWidth, p.getBoundingClientRect().height]);
  t("W6", "the change is in the Log meanwhile", $$(".entry").some((e) => /\$7\.27/.test(e.textContent)));
  await add("8.11"); await wait(200);
  t("W7", "a second change is warned about again", await until(() => toastText() === WARN, 5000) && say() === PILL, [toastText(), say()]);

  // the message never takes Undo away: it waits until that has gone
  $$(".entry").find((e) => /\$8\.11/.test(e.textContent)).click(); await until(() => !!$('[data-act="delete"]'), 2000); await wait(300);
  $('[data-act="delete"]').click(); await wait(200);
  const yesBtn = $(".confirm .btn.danger, .confirm [data-c]"); if (yesBtn && !/^Deleted/.test(toastText())) { yesBtn.click(); await wait(200); }
  const undoShown = await until(() => /^Deleted/.test(toastText()) && !!$('#toastroot [data-act="undo"]'), 2000);
  await wait(2600);
  t("W8", "a delete keeps its Undo while the warning waits", undoShown && !!$('#toastroot [data-act="undo"]'), toastText());
  t("W9", "the pill warns all the while", say() === PILL, say());
  const u = $('#toastroot [data-act="undo"]'); if (u) u.click(); await wait(200);

  // ---- 4. room again, still no network: the queue is written on the next try and the warning goes
  full = false;
  document.dispatchEvent(new Event("visibilitychange"));
  t("G1", "with room again, the waiting changes are written to the phone", await until(() => stored().includes("7.27") && stored().includes("8.11"), 4000), stored().length);
  t("G2", "and the pill goes back to Offline, with how many are waiting", await until(() => /^Offline: 2 changes waiting$/.test(say()), 9000), say());
  t("G3", "back online, both land, once each", await back() && landed("7.27") === 1 && landed("8.11") === 1, [say(), landed("7.27"), landed("8.11")]);
  t("G4", "nothing is left in the queue", stored() === "{}", stored().slice(0, 80));

  // ---- 5. the form open for another entry: the message is on the sheet, clear of the amount
  full = true; out(true); await add("9.13"); await open();
  const onSheet = await until(() => toastText() === WARN && $("#toastroot .toast").classList.contains("insheet"), 5000);
  t("S1", "with the form open, the message sits on the sheet and not over the amount", onSheet && $("#toastroot .toast").getBoundingClientRect().bottom <= $("#f-amt").getBoundingClientRect().top + 1, [toastText(), $("#toastroot .toast") && $("#toastroot .toast").getBoundingClientRect().bottom, $("#f-amt").getBoundingClientRect().top]);
  const x = $('[data-act="cancel"], [data-act="close"]'); if (x) x.click(); await wait(400);

  // ---- 6. refused by the ledger as well: keeping the app open comes first
  M.failPaths = (q, w) => (w && q.startsWith("months/") ? "permission-denied" : null); dispatchEvent(new Event("online")); await wait(1500);
  t("S2", "when the ledger refuses it too, the pill still says to keep the app open", say() === PILL, say());
  t("S3", "once it's accepted, it lands and the pill says Synced", await back() && landed("9.13") === 1, [say(), landed("9.13")]);
  await add("11.23"); let flashed = false; for (let i = 0; i < 25; i++) { if (say() === PILL) flashed = true; await wait(40); }
  t("S6", "a later save that goes straight through isn't warned about first", !flashed && await until(() => say() === "Synced" && landed("11.23") === 1, 6000), [flashed, say()]);
  await wait(1200);
  t("S4", "the trace notes it once per spell, with no amount or name", trace().length === 2 && !/9\.13|7\.27/.test(JSON.stringify(trace())) && trace().every((q) => q.name === "QuotaExceededError"), trace());
  t("S5", "the next save, with room, is as before", await (async () => { full = false; await add("10.17"); return until(() => say() === "Synced" && landed("10.17") === 1, 6000); })(), say());

  // ---- 7. a Repeat visits group is a waiting change like any other
  M.failPaths = (q, w) => w && q === "config/settings";
  $('[data-tab="settings"]').click(); await wait(300); $('[data-setpage="places"]').click(); await wait(300);
  $('[data-act="rvgnew"]').click(); await wait(150); $("#rvg-newname").value = "Tea run"; $('[data-act="rvgcreate"]').click(); await wait(250);
  t("P1", "a new group waiting to save is counted: the pill doesn't say Synced", say() !== "Synced" && await until(() => /^Offline: 1 change waiting$/.test(say()), 9000), say());
  t("P2", "back online it's saved", await back() && Object.values(M.docs["config/settings"].rvGroups || {}).some((x) => x.name === "Tea run"), say());
  Storage.prototype.setItem = set0;
  $('[data-tab="log"]').click(); await wait(200); // the app remembers the last tab, and the next suite starts on the Log
  return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})();
