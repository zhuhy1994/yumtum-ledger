// The way back: puts a backup from this Mac into Firestore, then reads every document back and compares. (Written to move the ledger from the
// Claude app, whose exports have the same layout.) Uses the admin key in ~/.yumtum/admin-key.json (never in the repo).
//   node scripts/migrate-firebase.mjs <export folder>            dry run: what would be written
//   node scripts/migrate-firebase.mjs <export folder> --write    write, then verify
// Refuses to write into a Firestore that already holds months, unless --force. With --force it puts the ledger back as the
// backup had it: months added since are removed (the dry run names them). Notes sent since are kept. Back up first.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const [src] = process.argv.slice(2), WRITE = process.argv.includes("--write"), FORCE = process.argv.includes("--force");
if (!src || !existsSync(src)) { console.error("usage: node scripts/migrate-firebase.mjs <export folder> [--write]"); process.exit(2); }
const EMULATOR = !!process.env.FIRESTORE_EMULATOR_HOST; // the test (tests/restore-script.test.mjs): a pretend project, and no key is read
if (EMULATOR) initializeApp({ projectId: "demo-yumtum" });
else {
  const key = JSON.parse(readFileSync(join(homedir(), ".yumtum", "admin-key.json"), "utf8"));
  const project = JSON.parse(readFileSync(new URL("../firebase.config.json", import.meta.url), "utf8")).projectId; // the one this repo is set up for
  if (!project || key.project_id !== project) { console.error(`the admin key is for ${key.project_id}, but firebase.config.json is for ${project}`); process.exit(2); }
  initializeApp({ credential: cert(key) });
}
const db = getFirestore(); db.settings({ ignoreUndefinedProperties: true });

// the documents to copy: the ledger, the day's backup, the notes and the trace (snap/, an older daily journal, isn't used any more)
const COLS = ["months", "config", "backup", "feedback", "diag"];
const docs = [];
for (const col of COLS) {
  const dir = join(src, col); if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) docs.push([`${col}/${f.slice(0, -5).replace(/@/g, "~")}`, JSON.parse(readFileSync(join(dir, f), "utf8"))]);
}
// who is who: each Google email keeps the id its entries already carry (read by web.js; only members can read it).
// The emails live in members.json, which is never in the repo (members.example.json shows the shape).
const members = JSON.parse(readFileSync(new URL(EMULATOR ? "../members.example.json" : "../members.json", import.meta.url), "utf8")).members;
docs.push(["config/people", { map: Object.fromEntries(members.map((m) => [m.email, { id: m.id, name: m.name }])) }]);
const need = ["months/2026-11", "config/settings", "config/weeks"];
const missing = need.filter((p) => !docs.some(([q]) => q === p));
if (missing.length) { console.error("the export is missing " + missing.join(", ")); process.exit(2); }

const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x));
const entries = docs.filter(([p]) => p.startsWith("months/")).reduce((n, [, d]) => n + (d.entries || []).length, 0);
console.log(`${docs.length} documents, ${entries} entries:`); docs.forEach(([p, d]) => console.log("  " + p + (d.entries ? ` (${d.entries.length} entries)` : "")));
const live = (await db.collection("months").get()).docs, kept = new Set(docs.map(([p]) => p)), extra = live.filter((d) => !kept.has("months/" + d.id));
if (extra.length) console.log(`${WRITE && FORCE ? "removing" : "--force would remove"} ${extra.length} month(s) that the backup doesn't have: ${extra.map((d) => d.id).join(", ")}`);
if (!WRITE) { console.log("dry run: nothing written (add --write)"); process.exit(0); }

if (live.length && !FORCE) { console.error("Firestore already holds months: not overwriting (use --force only on purpose)"); process.exit(1); }
for (let i = 0; i < docs.length; i += 400) { const b = db.batch(); docs.slice(i, i + 400).forEach(([p, d]) => b.set(db.doc(p), d)); await b.commit(); }
for (const d of extra) await d.ref.delete(); // last, once everything in the backup is written
let bad = 0;
for (const [p, d] of docs) { const s = await db.doc(p).get(); if (!s.exists || canon(s.data()) !== canon(d)) { bad++; console.log("MISMATCH " + p); } }
const back = (await db.collection("months").get()).docs.reduce((n, s) => n + (s.data().entries || []).length, 0);
console.log(bad ? `${bad} documents differ` : `verified: all ${docs.length} documents read back identical; ${back} entries in Firestore (export had ${entries})`);
process.exit(bad || back !== entries ? 1 : 0);
