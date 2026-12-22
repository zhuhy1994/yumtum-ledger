// V14.2 (written before the fix): scripts/migrate-firebase.mjs, the way back from a Mac backup, on the local emulator only.
// B7: a restore must leave the ledger as the backup had it, so months added since the backup go too.
// Run: npx firebase emulators:exec --only firestore --project demo-yumtum "node tests/restore-script.test.mjs"
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const host = process.env.FIRESTORE_EMULATOR_HOST || "";
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host)) { console.error("run this inside the emulator (see the top of the file)"); process.exit(2); }
initializeApp({ projectId: "demo-yumtum" });
const db = getFirestore(), R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
const month = (ym, n) => ({ schema: 46, entries: Array.from({ length: n }, (_, i) => ({ id: `${ym}-${i}`, d: `${ym}-0${i + 1}`, a: i + 1, n: "Lunch" })) });
const folder = mkdtempSync(join(tmpdir(), "yumtum-restore-"));
const put = (col, id, doc) => { mkdirSync(join(folder, col), { recursive: true }); writeFileSync(join(folder, col, id + ".json"), JSON.stringify(doc)); };
const run = (...args) => { try { return { code: 0, out: execFileSync("node", ["scripts/migrate-firebase.mjs", folder, ...args], { encoding: "utf8", env: { ...process.env, FIRESTORE_EMULATOR_HOST: host }, stdio: ["ignore", "pipe", "pipe"] }) }; } catch (e) { return { code: e.status, out: String(e.stdout) + String(e.stderr) }; } };
const ids = async (col) => (await db.collection(col).get()).docs.map((d) => d.id).sort();
try {
  // the backup: October and November. The ledger has moved on: November changed, December and January were added
  put("months", "2026-10", month("2026-10", 2)); put("months", "2026-11", month("2026-11", 3));
  put("config", "settings", { budgets: { "2026-10": 1000 } }); put("config", "weeks", { list: [] });
  await db.doc("months/2026-10").set(month("2026-10", 2)); await db.doc("months/2026-11").set(month("2026-11", 5));
  await db.doc("months/2026-12").set(month("2026-12", 4)); await db.doc("months/2027-01").set(month("2027-01", 1));
  await db.doc("feedback/n1").set({ text: "a note sent after the backup", status: "open" });

  const dry = run("--force");
  t("M1", "a dry run names the months it would remove, and changes nothing", dry.code === 0 && /2026-12/.test(dry.out) && /2027-01/.test(dry.out) && (await ids("months")).length === 4, dry.out);
  const no = run("--write");
  t("M2", "without --force, a ledger that already holds months is left alone", no.code === 1 && (await ids("months")).length === 4 && (await db.doc("months/2026-11").get()).data().entries.length === 5, no);
  const yes = run("--write", "--force");
  t("M3", "with --write --force, months that aren't in the backup are removed", JSON.stringify(await ids("months")) === JSON.stringify(["2026-10", "2026-11"]), await ids("months"));
  t("M4", "…the months in the backup are back as they were", (await db.doc("months/2026-11").get()).data().entries.length === 3);
  t("M5", "…the script checks itself and says it worked", yes.code === 0 && /verified/.test(yes.out), yes);
  t("M6", "…and notes sent since the backup are kept", (await ids("feedback")).includes("n1"));
} finally { rmSync(folder, { recursive: true, force: true }); }
const bad = R.filter((r) => !r.pass);
console.log(`restore-script.test.mjs: ${R.length - bad.length} passed, ${bad.length} failed`); bad.forEach((r) => console.log("  FAIL " + r.id + " " + r.name + " " + JSON.stringify(r.info || "").slice(0, 300)));
process.exit(bad.length ? 1 : 0);
