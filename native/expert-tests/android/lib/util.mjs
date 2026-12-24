// Small shared pieces: waiting for a condition, running a program, where things are.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import path from "node:path";

export const TESTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const WORK = path.join(TESTS, ".work");
export const ANDROID = process.env.APP_PROJECT || path.resolve(TESTS, "../../android");
export const SDK = process.env.ANDROID_HOME || path.join(homedir(), "Library/Android/sdk");
export const JAVA_HOME = process.env.JAVA_HOME || "/Applications/Android Studio.app/Contents/jbr/Contents/Home";
export const PKG = "io.github.zhuhy1994.yumtum";
export const DEBUG_APK = path.join(ANDROID, "app/build/outputs/apk/debug/app-debug.apk");
export const RELEASE_APK = path.join(WORK, "app-release-signed.apk");

export const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Runs a program and gives back what it printed. Throws with its error text if it fails. */
export const run = (file, args, { timeout = 30_000, binary = false, env, cwd, ok = false } = {}) =>
  new Promise((done, fail) => {
    execFile(file, args, { timeout, cwd, env: { ...process.env, ...env }, encoding: binary ? "buffer" : "utf8", maxBuffer: 64 << 20 }, (err, out, errOut) => {
      if (err && !ok) fail(new Error(`${path.basename(file)} ${args.join(" ").slice(0, 200)}: ${String(errOut || err.message).trim().slice(0, 600)}`));
      else done(out);
    });
  });

/**
 * Waits until `probe` gives something truthy, and returns it. An error inside the probe counts as "not yet"
 * (the page may be reloading). On timeout the message says what was expected and what was last seen.
 */
export async function until(what, probe, { timeout = 10_000, every = 100 } = {}) {
  const end = Date.now() + timeout;
  let last, error;
  for (;;) {
    try { last = await probe(); error = null; if (last) return last; } catch (e) { error = e; }
    if (Date.now() > end) throw new Error(`Waited ${timeout / 1000} s for: ${what}. Last seen: ${error ? error.message : JSON.stringify(last)}`);
    await sleep(every);
  }
}

/** Waits until two readings in a row, `gap` ms apart, are the same: something has stopped moving. */
export async function settled(what, read, { timeout = 10_000, gap = 150 } = {}) {
  let was;
  return (await until(`${what} to stop moving`, async () => {
    const now = await read(), j = JSON.stringify(now), same = j === was;
    was = j;
    return same ? { now } : false;
  }, { timeout, every: gap })).now;
}
