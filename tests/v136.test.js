// YumTum V13.6: saves are one Firestore transaction (the other phone's write landing in between is kept, not overwritten),
// and the sync pill tells the truth when saves aren't landing: "Offline: n changes waiting", or "Can't save (code)" when the
// ledger refuses them, written to the trace (diag/weekmove). invalid_argument no longer turns the app into "View only".
// Runs on .audit/index-web.html as Alex, signed in (.audit/fb-mock.js stands in for Firebase, with real transaction retries).
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 5000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(50); } return false; };
  const M = window.__fbMock.M, MONTH = "months/2026-11";
  const pill = () => $("#sync"), say = () => pill().querySelector("span").textContent;
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const add = async (amt) => { $("#fab").click(); await until(() => !!$("#f-amt"), 2000); await wait(300); setVal($("#f-amt"), amt); $("#sheet").requestSubmit(); await wait(400); };
  const has = (amt) => (M.docs[MONTH].entries || []).some((e) => e.a === +amt);
  const trace = () => ((M.docs["diag/weekmove"] || {}).log || []).map((x) => x.ev + ":" + (x.code || x.after || ""));
  const back = async () => { M.failPaths = null; dispatchEvent(new Event("online")); return until(() => say() === "Synced", 8000); };

  await until(() => $$(".entry").length > 5 && say() === "Synced", 12000);
  t("A0", "the ledger opens, synced", say() === "Synced", say());

  // ---- 1. a save is one transaction
  const tx0 = M.txs || 0;
  await add("6.51"); await until(() => say() === "Synced" && has("6.51"), 6000);
  t("T1", "an entry saved on the web lands in the month", has("6.51"), (M.docs[MONTH].entries || []).length);
  t("T2", "and it went through a transaction (the lease, then the month itself)", (M.txs || 0) - tx0 >= 2, (M.txs || 0) - tx0);

  // ---- 2. the other phone's save lands between this phone's read and write: both are kept
  let injected = false;
  const other = { ...M.docs[MONTH].entries[0], id: "other-phone-1", a: 3.33, o: 99, u: new Date().toISOString(), by: "u_sam_sample_00000000000" };
  M.beforeCommit = async (paths) => {
    if (injected || !paths.includes(MONTH)) return;
    injected = true; M.docs[MONTH] = { ...M.docs[MONTH], entries: [...M.docs[MONTH].entries, other] }; // Sam's save, in the gap
  };
  const retries0 = M.txRetries || 0;
  await add("7.27"); await until(() => say() === "Synced" && has("7.27"), 6000);
  M.beforeCommit = null;
  t("T3", "the write in between made the save run again on the newer copy", injected && (M.txRetries || 0) > retries0, [injected, M.txRetries]);
  t("T4", "this phone's entry is saved", has("7.27"));
  t("T5", "and the other phone's entry is still there (not overwritten)", has("3.33"), (M.docs[MONTH].entries || []).map((e) => e.id).slice(-4));
  await until(() => $$(".entry").some((e) => /\$3\.33/.test(e.textContent)), 3000);
  t("T6", "both show in the Log", $$(".entry").some((e) => /\$3\.33/.test(e.textContent)) && $$(".entry").some((e) => /\$7\.27/.test(e.textContent)));

  // ---- 3. offline: the pill says so (not "Saving…" forever), and nothing is called refused
  M.failPaths = (p, w) => w && p.startsWith("months/");
  await add("8.11");
  const offShown = await until(() => /^Offline: 1 change waiting$/.test(say()), 9000);
  t("O1", "during an outage the pill says Offline with what's waiting", offShown, say());
  t("O2", "its dot turns amber", pill().classList.contains("off") && !pill().classList.contains("bad") && !pill().classList.contains("live"), pill().className);
  t("O3", "an outage isn't written to the trace as a refusal", !trace().some((x) => x.startsWith("save-refused")), trace().slice(-5));
  t("O4", "back online, the change goes out and the pill says Synced", await back() && has("8.11"), say());

  // ---- 4. refused by the ledger (permission denied): Can't save, with the code, in the trace once
  M.failPaths = (p, w) => (w && p.startsWith("months/") ? "permission-denied" : null);
  await add("9.13");
  const refusedShown = await until(() => say() === "Can't save (not_granted)", 9000);
  t("R1", "a refused save shows Can't save with the error code", refusedShown, say());
  t("R2", "its dot turns red", pill().classList.contains("bad") && !pill().classList.contains("off"), pill().className);
  t("R3", "the app can still be used (not View only)", !/View only|Reload/.test(say()) && !!$("#fab") && !$("#fab").disabled, say());
  await until(() => trace().includes("save-refused:not_granted"), 3000);
  t("R4", "the refusal is in the trace, once", trace().filter((x) => x === "save-refused:not_granted").length === 1, trace().slice(-6));
  t("R5", "when the ledger accepts it again, it goes out", await back() && has("9.13"), say());
  await until(() => trace().includes("save-ok-again:not_granted"), 3000);
  t("R6", "and the trace says saving works again", trace().includes("save-ok-again:not_granted"), trace().slice(-4));

  // ---- 5. invalid_argument: was "View only" for good; now a refused save like the others
  M.failPaths = (p, w) => (w && p.startsWith("months/") ? "invalid-argument" : null);
  await add("10.17");
  const invShown = await until(() => say() === "Can't save (invalid_argument)", 9000);
  t("V1", "invalid_argument shows Can't save (invalid_argument)", invShown, say());
  t("V2", "and doesn't switch the app to View only", !/View only/.test(say()) && !!$("#fab") && !$("#fab").disabled, say());
  const p = pill(), row = p.parentElement, h1 = row.querySelector("h1");
  t("V3", "the longest message fits in the header row", p.scrollWidth <= p.clientWidth + 1 && p.getBoundingClientRect().right <= innerWidth && (!h1 || h1.getBoundingClientRect().right <= p.getBoundingClientRect().left + 1), [p.scrollWidth, p.clientWidth, p.getBoundingClientRect().right, innerWidth]);
  t("V4", "once accepted again it saves, with nothing lost", await back() && has("10.17") && has("9.13") && has("8.11") && has("7.27") && has("3.33"), say());

  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
