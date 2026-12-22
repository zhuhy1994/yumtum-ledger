// YumTum V13.6: web.js's Firestore adapter on the real Firebase SDK, against the local emulator with the real rules.
// Checks what the in-browser stand-in (.audit/fb-mock.js) can only imitate: a save is one transaction, and when the
// other phone writes in between, the real SDK runs it again on the newer copy, so neither save is lost.
// Run: npx firebase emulators:exec --only firestore --project demo-yumtum "node tests/web-emulator.test.mjs"
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import * as fs from "firebase/firestore";
import { readFileSync } from "node:fs";

const env = await initializeTestEnvironment({ projectId: "demo-yumtum", firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 } });
const google = (email) => ({ email, email_verified: true, firebase: { sign_in_provider: "google.com" } });
const Alex = env.authenticatedContext("uid-alex", google("alex@example.com")).firestore();
const SamDb = env.authenticatedContext("uid-sam", google("sam@example.com")).firestore();
const R = []; const t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });

// the adapter exactly as web.js has it (CODES, wrap, docOf and firestoreDb, up to the V14 gallery), taken from the file, not copied
const src = readFileSync("web.js", "utf8");
const part = src.slice(src.indexOf("const CODES"), src.indexOf("/* ---------- \"View screenshots\""));
if (!/function firestoreDb/.test(part) || !/transact\(make\)/.test(part)) throw new Error("web.js no longer has the adapter where this test expects it");
// in this realm, as in the browser (the SDK refuses objects made in another vm context)
const firestoreDb = new Function(part + "\nreturn firestoreDb;")();
const A = firestoreDb(fs, Alex), B = firestoreDb(fs, SamDb);

await env.clearFirestore();
await env.withSecurityRulesDisabled(async (c) => { await fs.setDoc(fs.doc(c.firestore(), "months/2026-12"), { schema: 46, entries: [{ id: "e0", d: "2026-12-01", a: 1 }] }); });
const ids = async () => ((await fs.getDoc(fs.doc(Alex, "months/2026-12"))).data().entries || []).map((e) => e.id).sort();
const add = (id) => (doc) => { const cur = doc.exists ? doc.data() : { schema: 46, entries: [] }; return { ...cur, entries: [...cur.entries, { id, d: "2026-12-02", a: 2 }] }; };

// 1. a plain save through the adapter
await A.doc("months/2026-12").transact(add("a1"));
t("W1", "a save through web.js's transact lands (the rules accept it)", JSON.stringify(await ids()) === JSON.stringify(["a1", "e0"]), await ids());

// 2. Alex's save reads, then Sam's save lands before Alex writes: the real SDK runs Alex's again, and both are kept
let runs = 0;
await A.doc("months/2026-12").transact(async (doc) => {
  runs++;
  if (runs === 1) await B.doc("months/2026-12").transact(add("sam1")); // the other phone, in the gap
  return add("alex2")(doc);
});
const after = await ids();
t("W2", "the save in the gap made Alex's run again on the newer copy", runs >= 2, runs);
t("W3", "both saves are in the month (nothing overwritten)", after.includes("alex2") && after.includes("sam1") && after.includes("a1"), after);

// 3. errors keep the app's codes: a throw inside make (too large, newer) comes out as itself, a refusal as not_granted
let code = null;
try { await A.doc("months/2026-12").transact(() => { throw { code: "too_large" }; }); } catch (e) { code = e.code; }
t("W4", "a throw inside make keeps its code (too_large)", code === "too_large", code);
code = null;
try { await A.doc("months/not-a-month").transact(() => ({ entries: [] })); } catch (e) { code = e.code; }
t("W5", "a write the rules refuse comes back as not_granted", code === "not_granted", code);

// 4. the lease, as the app takes it, still works beside it
const L = await A.doc("months/2026-12").acquire({ holder: "d-alex", ttlMs: 10000 });
const L2 = await B.doc("months/2026-12").acquire({ holder: "d-jj", ttlMs: 10000 });
t("W6", "a lease is taken, and the other phone waits for it", L.acquired === true && L2.acquired === false, [L, L2]);

await env.cleanup();
const failed = R.filter((r) => !r.pass);
console.log(JSON.stringify({ total: R.length, passed: R.length - failed.length, failed }, null, 1));
process.exit(failed.length ? 1 : 0);
