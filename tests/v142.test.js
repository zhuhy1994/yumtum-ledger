// V14.2 (written before the fix): the daily backup when the other phone is doing something at the same moment.
// B5: its clean-up must never remove the Undo of a restore the other phone has just made.
// B6: when both phones start the day's backup, one keeps it and the other steps aside, with no error.
// Fixture: made-up data, opened on Fri 13 Nov, so the day to keep is 12 Nov.
(async () => {
  const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake, DAY = "2026-11-12", OLD = "2026-11-11", META = "backup/meta", copyId = (p, d = DAY) => `backup/${d}~${p.replace("/", "~")}`;
  const until = async (f, ms = 6000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(30); } return false; };
  const paths = () => Object.keys(F.docs).filter((p) => p.startsWith("months/") || p === "config/settings" || p === "config/weeks").sort();
  const undoDocs = () => Object.keys(F.docs).filter((p) => p.startsWith("backup/undo~")).sort();
  const errors = () => (JSON.stringify(F.docs["diag/weekmove"] || {}) + JSON.stringify(Object.keys(localStorage).map((k) => localStorage.getItem(k)))).split("backup-error").length - 1;
  const pageText = async () => { $('[data-tab="settings"]').click(); await wait(250); const b = $(".backlink"); if (b) { b.click(); await wait(80); } const l = $('[data-setpage="backup"]'); if (l) { l.click(); await wait(350); } return ($("#main .settings") || {}).textContent || ""; };
  const wake = () => document.dispatchEvent(new Event("visibilitychange"));
  // a new day on a phone left open: the copy in the ledger is a day old
  const newDay = (extra) => { F.failSet = null; delete F.leases[META]; Object.keys(F.docs).filter((p) => p.startsWith("backup/")).forEach((p) => F.push(p, null)); F.push(META, { day: OLD, at: "2026-11-12T01:00:00.000Z", by: "other", paths: [], n: 0, ...extra }); F.push(copyId("months/2026-11", OLD), { path: "months/2026-11", day: OLD, doc: { entries: [] } }); };
  // what the other phone leaves behind
  const theirCopy = () => { for (const p of paths()) F.push(copyId(p), { path: p, day: DAY, doc: F.docs[p], theirs: true }); };
  const theirMeta = (undo) => ({ day: DAY, at: "2026-11-13T01:00:00.000Z", by: "other", paths: paths(), n: 1, theirs: true, ...(undo ? { undo: { at: "2026-11-13T01:01:00.000Z", by: "other", paths: paths(), done: true } } : {}) });
  const theirUndo = () => { for (const p of paths()) F.push("backup/undo~" + p.replace("/", "~"), { path: p, day: "undo", doc: F.docs[p], theirs: true }); };
  await until(() => (F.docs[META] || {}).day === DAY); await wait(700);

  // ---- B5: this phone has just kept the day's copy; the other phone restores while the clean-up runs
  newDay(); { let once = false; F.failSet = (p) => { if (p === META && !once) { once = true; setTimeout(() => { theirUndo(); F.push(META, { ...F.docs[META], undo: theirMeta(true).undo }); }, 0); } return false; }; }
  wake(); await until(() => (F.docs[META] || {}).undo); await until(() => !F.docs[copyId("months/2026-11", OLD)]); await wait(900);
  t("U1", "a restore made during the clean-up keeps every document of its Undo", undoDocs().length === paths().length && !!F.docs[META].undo, undoDocs());
  t("U2", "…and the older day's copy is still cleaned up", !F.docs[copyId("months/2026-11", OLD)]);

  // an Undo from the day before still ends with that day, before the new copy counts
  newDay({ undo: { at: "2026-11-12T09:00:00.000Z", by: "other", paths: paths(), done: true } }); theirUndo();
  { let left = null; F.failSet = (p) => { if (p === META && left === null) left = undoDocs().length; return false; };
    wake(); await until(() => F.docs[META].day === DAY); await wait(700);
    t("U3", "yesterday's Undo is cleared before the new day's copy counts, so nothing is left to clear afterwards", left === 0 && !undoDocs().length && !F.docs[META].undo, [left, undoDocs()]); }

  // ---- B5 and B6 together: while this phone is copying, the other one finishes its copy and restores
  newDay(); { let once = false; F.failSet = (p) => { if (p.startsWith(`backup/${DAY}~`) && !once) { once = true; setTimeout(() => { theirUndo(); F.push(META, theirMeta(true)); }, 0); } return false; }; }
  wake(); await until(() => (F.docs[META] || {}).theirs); await wait(1500);
  t("U4", "a copy that finishes late doesn't replace the other phone's, or drop its Undo", F.docs[META].theirs === true && !!F.docs[META].undo && undoDocs().length === paths().length, [F.docs[META], undoDocs().length]);

  // ---- B6: the other phone's copy is in, and the rules refuse ours: that is not a failure
  newDay(); const e0 = errors(); { let n = 0; F.failSet = (p) => { if (!p.startsWith(`backup/${DAY}~`)) return false; if (++n === 1) { setTimeout(() => { theirCopy(); F.push(META, theirMeta()); }, 0); return false; } return !!(F.docs[META] || {}).theirs; }; }
  wake(); await until(() => (F.docs[META] || {}).theirs); await wait(1500); F.failSet = null;
  const txt = await pageText();
  t("D1", "when the other phone's copy got in first, the page shows it and no error", !/couldn.t keep|could not keep/i.test(txt) && /end of Thu 12 Nov/.test(txt), txt.slice(0, 300));
  t("D2", "…nothing is logged as a failed backup", errors() === e0, errors() - e0);
  t("D3", "…and the other phone's copy is untouched", paths().every((p) => (F.docs[copyId(p)] || {}).theirs) && F.docs[META].theirs === true);

  // the turn ran out partway and the other phone took it: this one stops, waits, and uses the other's copy
  newDay(); { let n = 0, after = 0; const real = Date.now; let skew = 0; Date.now = () => real() + skew;
    F.failSet = (p) => { if (!p.startsWith(`backup/${DAY}~`)) return false; n++; if (n === 1) { skew = 25000; F.leases[META] = { holder: "d-other-phone", until: real() + 25000 + 20000 }; } else after++; return false; };
    wake(); await until(() => n > 0); await wait(1200); const wrote = after; F.failSet = null; theirCopy(); F.push(META, theirMeta()); await wait(2500);
    t("D4", "a phone whose turn has passed to the other one stops copying", wrote === 0, wrote);
    t("D5", "…and settles on the other phone's copy", F.docs[META].theirs === true && paths().every((p) => (F.docs[copyId(p)] || {}).theirs) && errors() === e0, [F.docs[META].by, errors() - e0]);
    Date.now = real; }

  // a slow copy keeps its turn
  newDay(); { const real = Date.now; let skew = 0, n = 0, late = null; Date.now = () => real() + skew;
    F.failSet = (p) => { if (!p.startsWith(`backup/${DAY}~`)) return false; n++; if (n === 1) skew = 15000; else if (n === 2) late = ((F.leases[META] || {}).until || 0) - Date.now(); return false; };
    wake(); await until(() => F.docs[META].day === DAY); await wait(500); F.failSet = null; Date.now = real; delete F.leases[META];
    t("D6", "a slow copy renews its turn, so the other phone doesn't start a second one", late > 15000 && F.docs[META].day === DAY && !F.docs[META].theirs, late); }

  // a real failure still says so
  newDay(); F.failSet = (p) => p.startsWith(`backup/${DAY}~`); wake(); await wait(1500);
  t("D7", "a copy that really fails is still reported", /couldn.t keep|could not keep/i.test(await pageText()) && F.docs[META].day === OLD);
  F.failSet = null;
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
