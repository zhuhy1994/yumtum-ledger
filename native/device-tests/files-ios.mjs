// The iPhone app's own files, in the simulator (V15): node native/device-tests/files-ios.mjs   (the tests' app installed; SIM=<id> picks a simulator)
// A waiting list that can't be read is set aside untouched, and its change goes out once it can be read. Made-up data only. The Android one: files.mjs
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const SIM = process.env.SIM || "booted", ID = "io.github.zhuhy1994.yumtum", sim = (...a) => execFileSync("xcrun", ["simctl", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const keep = join(sim("get_app_container", SIM, ID, "data"), "Library/Application Support/keep"), PENDING = "yumtum-pending-v8", at = (f) => join(keep, f), list = () => (existsSync(keep) ? readdirSync(keep) : []), asides = () => list().filter((f) => f.startsWith(PENDING + "-unread-"));
const stop = () => { try { sim("terminate", SIM, ID); } catch (e) { /* it wasn't running */ } }, start = async (ms = 7000) => { stop(); await wait(500); sim("launch", SIM, ID); await wait(ms); };
const until = async (f, ms = 12000) => { const end = Date.now() + ms; while (Date.now() < end) { if (f()) return true; await wait(200); } return false; };
let bad = 0; const t = (name, pass, info) => { if (!pass) bad++; console.log(`${pass ? "ok  " : "FAIL"} ${name}${pass ? "" : " :: " + JSON.stringify(info)}`); };

const old = JSON.stringify({ "months/2026-11": { put: { oldone1: { id: "oldone1", d: "2026-11-12", n: "Dinner", a: 4.21, c: "fnb", t: "dinner", w: "both", rm: "Old one" } }, del: {} } });
stop(); mkdirSync(keep, { recursive: true }); for (const f of asides().concat(PENDING)) { if (existsSync(at(f))) { chmodSync(at(f), 0o600); rmSync(at(f)); } } // only what these tests left
writeFileSync(at(PENDING), old); chmodSync(at(PENDING), 0); await start();
t("a file that can't be read is set aside under another name", asides().length === 1, list());
const aside = asides()[0];
await start(); t("still unreadable at the next start: it's still there", !!aside && list().includes(aside), list());
stop(); if (aside) chmodSync(at(aside), 0o600); t("and exactly as it was, byte for byte", !!aside && readFileSync(at(aside), "utf8") === old);
await start(500); t("once it can be read, its change joins the list and goes out: nothing is left set aside", await until(() => !asides().length), list());
stop(); process.exit(bad ? 1 : 0);
