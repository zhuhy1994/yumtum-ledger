// YumTum: a backup of the whole Firestore ledger to this Mac (backups/<date>-firebase/<collection>/<id>.json, ids with
// "~" written as "@"), the same layout as the Claude-era backups, so scripts/migrate-firebase.mjs can put it back.
// Why, when the ledger backs itself up every day: that copy is in the same database. This one is before a release, and somewhere else.
//   node scripts/backup-firebase.mjs [label]
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

initializeApp({ credential: cert(JSON.parse(readFileSync(join(homedir(), ".yumtum", "admin-key.json"), "utf8"))) });
const db = getFirestore(), root = join(dirname(fileURLToPath(import.meta.url)), "..");
const day = new Date().toLocaleDateString("en-CA"), out = join(root, "backups", `${day}-firebase${process.argv[2] ? "-" + process.argv[2] : ""}`);
let n = 0, entries = 0;
for (const col of ["months", "config", "backup", "feedback", "diag"]) {
  const snap = await db.collection(col).get(); if (snap.empty) continue;
  mkdirSync(join(out, col), { recursive: true });
  for (const d of snap.docs) { const data = d.data(); writeFileSync(join(out, col, d.id.replace(/~/g, "@") + ".json"), JSON.stringify(data, null, 1)); n++; if (col === "months") entries += (data.entries || []).length; }
}
console.log(`backed up ${n} documents (${entries} entries) to ${out}`);
process.exit(0);
