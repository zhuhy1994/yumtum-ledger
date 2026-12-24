#!/usr/bin/env node
// The one command:  node native/expert-tests/android/run.mjs
//   --runs 3                 the whole set three times, and which results changed
//   --only 05,14c            just these tests
//   --avd YumTum_Android_14  another emulator (default: YumTum_Android_17)
//   --serial emulator-5554   a phone or emulator that's already running (it's left running)
//   --no-window              don't show the emulator
//   --keep                   leave the emulator this started running, to look around in
import { run as nodeTest } from "node:test";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { TESTS, WORK, ANDROID, SDK, JAVA_HOME, PKG, DEBUG_APK, RELEASE_APK, run, until } from "./lib/util.mjs";
import { Phone } from "./lib/phone.mjs";
import { buildTool } from "./lib/manifest.mjs";

const arg = (name, or) => { const i = process.argv.indexOf("--" + name); return i < 0 ? or : process.argv[i + 1]; }, has = (name) => process.argv.includes("--" + name);
const AVD = arg("avd", "YumTum_Android_17"), RUNS = +arg("runs", 1), ONLY = arg("only", ""), ADB = path.join(SDK, "platform-tools/adb");
const say = (s) => console.log(s);
await mkdir(WORK, { recursive: true });

/* ---------- the two builds, before the emulator takes the memory ---------- */
const newest = async (dir) => { let t = 0; for (const f of await readdir(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); t = Math.max(t, f.isDirectory() ? await newest(p) : (await stat(p)).mtimeMs); } return t; };
const source = Math.max(await newest(path.join(ANDROID, "app/src")), (await stat(path.join(ANDROID, "app/build.gradle"))).mtimeMs), fresh = async (apk) => existsSync(apk) && (await stat(apk)).mtimeMs > source;
const unsigned = path.join(ANDROID, "app/build/outputs/apk/release/app-release-unsigned.apk");
const tasks = [!(await fresh(DEBUG_APK)) && "assembleDebug", !(await fresh(unsigned)) && "assembleRelease"].filter(Boolean);
if (tasks.length) {
  say(`Building (${tasks.join(", ")}): a few minutes, only when something has changed…`);
  await run("./gradlew", [...tasks, "--no-daemon", "--console=plain"], { cwd: ANDROID, env: { JAVA_HOME }, timeout: 1_200_000 });
}
if (!(await fresh(RELEASE_APK)) || (await stat(RELEASE_APK)).mtimeMs < (await stat(unsigned)).mtimeMs) {
  // signed with a key made here and used for nothing else: Android won't install an unsigned app
  const key = path.join(WORK, "qa.keystore"), java = { env: { JAVA_HOME, PATH: `${JAVA_HOME}/bin:${process.env.PATH}` } };
  if (!existsSync(key)) await run(path.join(JAVA_HOME, "bin/keytool"), ["-genkeypair", "-keystore", key, "-storepass", "qa-only", "-alias", "qa", "-dname", "CN=QA", "-keyalg", "RSA", "-validity", "10000"], java);
  await run(await buildTool("apksigner"), ["sign", "--ks", key, "--ks-pass", "pass:qa-only", "--out", RELEASE_APK, unsigned], java);
}

/* ---------- the phone ---------- */
const adbWasUp = await fetch("http://127.0.0.1:5037").then(() => true, (e) => !/ECONNREFUSED/.test(String(e.cause && e.cause.code)));
const devices = async () => String(await run(ADB, ["devices"])).split("\n").slice(1).filter((l) => /\tdevice$/.test(l)).map((l) => l.split("\t")[0]);
let serial = arg("serial"), emulator = null;
if (!serial) {
  if ((await devices()).length) { console.error("A phone or emulator is already connected. Use --serial to test on it, or stop it first."); process.exit(2); }
  say(`Starting ${AVD}…`);
  emulator = spawn(path.join(SDK, "emulator/emulator"), ["-avd", AVD, ...(has("no-window") ? ["-no-window"] : []), "-no-snapshot", "-no-audio", "-no-boot-anim", "-memory", "2048"], { stdio: "ignore", detached: false });
  serial = await until("the emulator to appear", async () => (await devices())[0], { timeout: 180_000, every: 1000 });
}
const phone = new Phone(serial);
await until("Android to start", async () => (await phone.sh("getprop sys.boot_completed")) === "1", { timeout: 240_000, every: 1000 });
await until("the home screen", async () => /ActivityRecord/.test(await phone.sh("dumpsys activity activities")) && (await phone.onTop()) !== "", { timeout: 120_000, every: 1000 });

const about = { android: await phone.api(), webview: await phone.webview(), device: await phone.sh("getprop ro.product.model"), node: process.version };
say(`Android API ${about.android}, WebView ${about.webview}`);
const was = await phone.remember();
await writeFile(path.join(WORK, "settings-before.json"), JSON.stringify(was, null, 1)); // if a run is cut short, this is what to put back

/** Free memory on a Mac, in percent (null elsewhere). Short of it, taps come late and results can't be trusted. */
const freeMemory = async () => (process.platform === "darwin" ? +(String(await run("memory_pressure", [])).match(/free percentage: (\d+)%/) || [])[1] : null);

/* ---------- the runs ---------- */
const results = [];
let stop = false;
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { stop = true; say("Stopping after this run…"); });
try {
  await phone.adb(["install", "-r", DEBUG_APK], { timeout: 120_000 }).catch(async () => { await phone.adb(["uninstall", PKG], { ok: true }); await phone.adb(["install", DEBUG_APK], { timeout: 120_000 }); });
  const files = (await readdir(path.join(TESTS, "suite"))).filter((f) => f.endsWith(".test.mjs")).sort().map((f) => path.join(TESTS, "suite", f));
  for (let i = 1; i <= RUNS && !stop; i++) {
    const out = path.join(WORK, `api${about.android}-run${i}`); await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
    let free = await freeMemory();
    for (let n = 0; free !== null && free < 15 && n < 3; n++) { say(`Only ${free}% of memory is free: waiting a minute`); await new Promise((ok) => setTimeout(ok, 60_000)); free = await freeMemory(); }
    if (free !== null && free < 15) { say(`Still only ${free}% of memory free: stopping here.`); break; }
    const began = Date.now();
    say(`\nRun ${i} of ${RUNS}${free === null ? "" : ` (${free}% of memory free)`}`);
    const one = {}; let last = null; // a test's notes arrive just after its result
    process.env.QA_SERIAL = serial; process.env.QA_OUT = out;
    await new Promise((done) => {
      const s = nodeTest({ files, concurrency: false, testNamePatterns: ONLY ? ONLY.split(",").map((n) => new RegExp(`^${n.trim()}\\w? `)) : undefined });
      const end = (pass) => (d) => {
        if (d.nesting || !/^\d\d/.test(d.name)) return;
        const why = pass ? "" : String((d.details.error.cause && d.details.error.cause.message) || d.details.error.message);
        one[d.name] = { pass, seconds: Math.round(d.details.duration_ms / 1000), why, notes: [] }; last = one[d.name];
        say(`${pass ? "  pass" : "  FAIL"}  ${d.name} (${one[d.name].seconds} s)${pass ? "" : "\n        " + why.split("\n").slice(0, 12).join("\n        ")}`);
      };
      s.on("test:pass", end(true)); s.on("test:fail", end(false));
      s.on("test:diagnostic", (d) => { if (!/^(tests|suites|pass|fail|cancelled|skipped|todo|duration_ms) /.test(d.message) && last) { last.notes.push(d.message); say(`        · ${d.message}`); } });
      s.on("end", done); s.resume();
    });
    results.push(one);
    await writeFile(path.join(WORK, `api${about.android}-run${i}.json`), JSON.stringify({ about, free, freeAfter: await freeMemory(), seconds: Math.round((Date.now() - began) / 1000), results: one }, null, 1));
    say(`Run ${i} took ${Math.round((Date.now() - began) / 1000)} s`);
  }
} finally {
  await phone.putBack(was).catch((e) => console.error("Couldn't put every setting back: " + e.message));
  await phone.adb(["uninstall", PKG], { ok: true });
  await phone.adb(["forward", "--remove-all"], { ok: true });
  if (emulator && !has("keep")) {
    await phone.adb(["emu", "kill"], { ok: true });
    await until("the emulator to stop", () => emulator.exitCode !== null || emulator.signalCode !== null, { timeout: 60_000, every: 500 }).catch(() => emulator.kill());
    if (!adbWasUp) await run(ADB, ["kill-server"], { ok: true });
  } else if (emulator) { emulator.unref(); say(`Left running: ${serial}`); }
}

const names = [...new Set(results.flatMap((r) => Object.keys(r)))].sort(), mark = (r) => (!r ? "–" : r.pass ? "pass" : "FAIL");
say("\n" + names.map((n) => `${results.map((r) => mark(r[n])).join("  ")}  ${n}`).join("\n"));
const unsteady = names.filter((n) => new Set(results.map((r) => mark(r[n]))).size > 1), failed = names.filter((n) => results.some((r) => r[n] && !r[n].pass));
if (RUNS > 1) say(unsteady.length ? `\nChanged between runs: ${unsteady.join("; ")}` : "\nNo result changed between runs.");
say(`${names.length - failed.length} of ${names.length} passed every time. Pictures and details of failures: ${WORK}`);
process.exit(failed.length ? 1 : 0);
