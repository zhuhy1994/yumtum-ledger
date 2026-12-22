// YumTum V13: Firestore security rules, tested on the local emulator before they are deployed.
// Run: npx firebase emulators:exec --only firestore --project demo-yumtum "node tests/rules.test.mjs"
// Only Alex and Sam, signed in with Google and a verified email, can read or write, and only the ledger's own collections.
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs, runTransaction } from "firebase/firestore";

const env = await initializeTestEnvironment({ projectId: "demo-yumtum", firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 } });
const R = []; const t = async (id, name, p) => { try { await p; R.push({ id, name, pass: true }); } catch (e) { R.push({ id, name, pass: false, info: String(e && e.message || e).slice(0, 160) }); } };
const google = (email, verified = true) => ({ email, email_verified: verified, firebase: { sign_in_provider: "google.com" } });
const Alex = env.authenticatedContext("uid-alex", google("alex@example.com")).firestore();
const SamDb = env.authenticatedContext("uid-sam", google("sam@example.com")).firestore();
const anon = env.unauthenticatedContext().firestore();
const other = env.authenticatedContext("uid-x", google("someone.else@example.com")).firestore();
const unverified = env.authenticatedContext("uid-u", google("alex@example.com", false)).firestore();
const password = env.authenticatedContext("uid-p", { email: "alex@example.com", email_verified: true, firebase: { sign_in_provider: "password" } }).firestore();
const anonymousAuth = env.authenticatedContext("uid-a", { firebase: { sign_in_provider: "anonymous" } }).firestore();
const upper = env.authenticatedContext("uid-c", google("Alex@example.com")).firestore();
const lookalike = env.authenticatedContext("uid-l", google("alex@example.com.evil.com")).firestore();

await env.clearFirestore();
// seed as an admin (rules off)
await env.withSecurityRulesDisabled(async (c) => { const db = c.firestore();
  await setDoc(doc(db, "months/2026-11"), { entries: [{ id: "e1", a: 4.2 }], schema: 46 });
  await setDoc(doc(db, "config/settings"), { schema: 46, people: [] });
  await setDoc(doc(db, "config/people"), { map: {} }); });

// ---- members
await t("M1", "Alex reads a month", assertSucceeds(getDoc(doc(Alex, "months/2026-11"))));
await t("M2", "Sam reads a month", assertSucceeds(getDoc(doc(SamDb, "months/2026-11"))));
await t("M3", "Alex writes a month", assertSucceeds(setDoc(doc(Alex, "months/2026-12"), { entries: [], schema: 46 })));
await t("M4", "Sam lists the months", assertSucceeds(getDocs(collection(SamDb, "months"))));
for (const [p, body] of [["config/weeks", { list: [] }], ["backup/2026-11-10~months~2026-11", { path: "months/2026-11", day: "2026-11-10", doc: {} }], ["feedback/f1", { id: "f1", text: "hi", by: "u", at: "t", status: "open" }], ["diag/weekmove", { v: "12", log: [] }]])
  await t("M5 " + p, `a member writes ${p}`, assertSucceeds(setDoc(doc(Alex, p), body)));
await t("M6", "a member takes a lease", assertSucceeds(setDoc(doc(Alex, "leases/months~2026-11"), { holder: "d1", until: Date.now() + 10000 })));
await t("M6b", "and the same phone renews it", assertSucceeds(setDoc(doc(Alex, "leases/months~2026-11"), { holder: "d1", until: Date.now() + 20000 })));
await t("M7", "a member deletes a month (restore removes months not in the copy)", assertSucceeds(deleteDoc(doc(Alex, "months/2026-12"))));
await t("M8", "a lease in a transaction (as the app takes it)", assertSucceeds(runTransaction(SamDb, async (tx) => { const r = doc(SamDb, "leases/config~settings"); await tx.get(r); tx.set(r, { holder: "d2", until: Date.now() + 10000 }); })));

// ---- everyone else: nothing, read or write
const outsiders = { anon, other, unverified, password, anonymousAuth, upper, lookalike };
for (const [who, db] of Object.entries(outsiders)) {
  await t("X1 " + who, `${who} can't read a month`, assertFails(getDoc(doc(db, "months/2026-11"))));
  await t("X2 " + who, `${who} can't list months`, assertFails(getDocs(collection(db, "months"))));
  await t("X3 " + who, `${who} can't overwrite a month`, assertFails(setDoc(doc(db, "months/2026-11"), { entries: [] })));
  await t("X4 " + who, `${who} can't read settings or the people map`, assertFails(getDoc(doc(db, "config/people"))));
  await t("X5 " + who, `${who} can't send a note`, assertFails(setDoc(doc(db, "feedback/spam"), { text: "spam", by: "x", at: "t", status: "open" })));
  await t("X6 " + who, `${who} can't take a lease (and stall saves)`, assertFails(setDoc(doc(db, "leases/months~2026-11"), { holder: "evil", until: 9e15 })));
}

// ---- members stay inside the ledger's shape
await t("S1", "no other collection", assertFails(setDoc(doc(Alex, "evil/x"), { v: 1 })));
await t("S2", "no sub-collections", assertFails(setDoc(doc(Alex, "months/2026-11/x/y"), { v: 1 })));
await t("S3", "settings and weeks are never deleted", assertFails(deleteDoc(doc(Alex, "config/settings"))));
await t("S4", "a note is at most 2,000 characters", assertFails(setDoc(doc(Alex, "feedback/long"), { text: "x".repeat(2001), by: "u", at: "t", status: "open" })));
await t("S5", "a lease has only a holder and an end time", assertFails(setDoc(doc(Alex, "leases/months~2026-12"), { holder: "d1", until: 1, extra: "x" })));
await t("S6", "a lease can't be set for more than 5 minutes ahead", assertFails(setDoc(doc(Alex, "leases/months~2026-12"), { holder: "d1", until: Date.now() + 3600e3 })));

// ---- V13 hardening (from the attack round): a buggy client or an unlocked phone can't destroy the way back
await env.withSecurityRulesDisabled(async (c) => { const db = c.firestore();
  await setDoc(doc(db, "backup/meta"), { day: "2026-11-12", paths: ["months/2026-11"], n: 1 });
  await setDoc(doc(db, "backup/2026-11-12~months~2026-11"), { path: "months/2026-11", day: "2026-11-12", doc: { entries: [] } });
  await setDoc(doc(db, "backup/2026-11-11~months~2026-11"), { path: "months/2026-11", day: "2026-11-11", doc: { entries: [] } });
  await setDoc(doc(db, "feedback/jj1"), { id: "jj1", text: "Sam's note", by: "u_j", at: "t", status: "open" });
  await setDoc(doc(db, "leases/months~2026-10"), { holder: "d-sam", until: Date.now() + 25000 }); });
await t("B1", "today's copy can't be deleted", assertFails(deleteDoc(doc(Alex, "backup/2026-11-12~months~2026-11"))));
await t("B2", "today's copy can't be overwritten", assertFails(setDoc(doc(Alex, "backup/2026-11-12~months~2026-11"), { path: "months/2026-11", day: "2026-11-12", doc: { entries: ["junk"] } })));
await t("B3", "the copy's record (meta) can't be deleted", assertFails(deleteDoc(doc(Alex, "backup/meta"))));
await t("B4", "an older day's copy can be pruned", assertSucceeds(deleteDoc(doc(Alex, "backup/2026-11-11~months~2026-11"))));
await t("B5", "the next day's copy can be written, and the undo copy too", assertSucceeds(Promise.all([setDoc(doc(Alex, "backup/2026-11-13~months~2026-11"), { path: "months/2026-11", day: "2026-11-13", doc: { entries: [] } }), setDoc(doc(Alex, "backup/undo~months~2026-11"), { path: "months/2026-11", day: "undo", doc: { entries: [] } })])));
await t("B6", "nonsense backup ids are refused", assertFails(setDoc(doc(Alex, "backup/..~..~x"), { v: 1 })));
await t("B7", "meta must name a real day", assertFails(setDoc(doc(Alex, "backup/meta"), { day: "nonsense", paths: [] })));
await t("B8", "meta moving to the next day is fine", assertSucceeds(setDoc(doc(Alex, "backup/meta"), { day: "2026-11-13", paths: ["months/2026-11"], n: 0 })));
// V13.6: meta only moves forward, and never past today (server clock, UTC), so today's copy can't be unlocked by
// pointing meta at another day
const utcDay = (ms) => new Date(ms).toISOString().slice(0, 10), TODAY = utcDay(Date.now()), TOMORROW = utcDay(Date.now() + 864e5);
await t("B9", "meta can't move back a day (it would unlock today's copy)", assertFails(setDoc(doc(Alex, "backup/meta"), { day: "2026-11-12", paths: ["months/2026-11"], n: 0 })));
await t("B10", "so today's copy stays locked after that try", assertFails(deleteDoc(doc(Alex, "backup/2026-11-13~months~2026-11"))));
await t("B11", "meta can't name tomorrow (by the server's clock)", assertFails(setDoc(doc(Alex, "backup/meta"), { day: TOMORROW, paths: [], n: 0 })));
await t("B12", "or a day years ahead", assertFails(setDoc(doc(SamDb, "backup/meta"), { day: "2099-01-01", paths: [], n: 0 })));
await t("B13", "or a day that isn't on the calendar", assertFails(setDoc(doc(Alex, "backup/meta"), { day: "2026-13-40", paths: [], n: 0 })));
await t("B14", "the same day again is fine (a restore records its undo copy on meta)", assertSucceeds(setDoc(doc(Alex, "backup/meta"), { day: "2026-11-13", paths: ["months/2026-11"], n: 0, undo: { at: "t", by: "u", paths: ["months/2026-11"], done: false } })));
await t("B15", "a day with a leading zero (the 9th) reads as a real day", assertSucceeds(setDoc(doc(Alex, "backup/meta"), { day: "2026-12-09", paths: [], n: 0 })));
await t("B16", "today (UTC) is fine: the app's local yesterday is never past it", assertSucceeds(setDoc(doc(Alex, "backup/meta"), { day: TODAY, paths: [], n: 0 })));
await env.withSecurityRulesDisabled(async (c) => { await deleteDoc(doc(c.firestore(), "backup/meta")); });
await t("B17", "a first meta can't name tomorrow either", assertFails(setDoc(doc(Alex, "backup/meta"), { day: TOMORROW, paths: [], n: 0 })));
await t("B18", "a first meta for a past day is fine", assertSucceeds(setDoc(doc(Alex, "backup/meta"), { day: "2026-11-12", paths: [], n: 0 })));
await t("C1", "a month needs a month id", assertFails(setDoc(doc(Alex, "months/not-a-month"), { entries: [], schema: 46 })));
await t("C2", "a month needs a list of entries", assertFails(setDoc(doc(Alex, "months/2026-12"), { entries: "junk", schema: 46 })));
await t("C3", "a month of up to 3,000 entries is fine", assertSucceeds(setDoc(doc(Alex, "months/2026-12"), { entries: [], schema: 46, deleted: [] })));
await t("C4", "config only holds settings, weeks and people", assertFails(setDoc(doc(Alex, "config/zzz"), { v: 1 })));
await t("C5", "the people map (who is who) can't be changed from the app", assertFails(setDoc(doc(Alex, "config/people"), { map: { "x@y.z": { id: "u", name: "<img src=x onerror=alert(1)>" } } })));
await t("F1", "a note can't be overwritten (not even your own, or the other person's)", assertFails(setDoc(doc(Alex, "feedback/jj1"), { id: "jj1", text: "changed", by: "u_alex", at: "t", status: "open" })));
await t("F2", "a note carries only its own fields", assertFails(setDoc(doc(Alex, "feedback/f9"), { id: "f9", text: "hi", by: "u", at: "t", status: "open", junk: "x".repeat(1000) })));
await t("F3", "a new note as the app sends it is fine", assertSucceeds(setDoc(doc(Alex, "feedback/f10"), { id: "f10", text: "hi", by: "u", at: "t", status: "open", app: "14.0", where: "settings/report", w: 402 })));
await t("L1", "someone else's live lease can't be taken over", assertFails(setDoc(doc(Alex, "leases/months~2026-10"), { holder: "d-alex", until: Date.now() + 10000 })));
await t("L2", "only the app's lease ids", assertFails(setDoc(doc(Alex, "leases/anything-else"), { holder: "d-alex", until: Date.now() + 10000 })));
await t("L3", "a lease of 30 s, as the app takes, is fine even with a phone clock a few minutes fast", assertSucceeds(setDoc(doc(Alex, "leases/config~weeks"), { holder: "d-alex", until: Date.now() + 30000 + 180000 })));
await t("D1", "the trace is one document, diag/weekmove", assertFails(setDoc(doc(Alex, "diag/zzz"), { v: 1 })));
await t("D2", "the old journal can only be cleared, not written", assertFails(setDoc(doc(Alex, "snap/x2"), { v: 1 })));

await env.cleanup();
const failed = R.filter((r) => !r.pass);
console.log(JSON.stringify({ total: R.length, passed: R.length - failed.length, failed }, null, 1));
process.exit(failed.length ? 1 : 0);
