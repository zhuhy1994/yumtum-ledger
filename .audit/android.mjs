// The Android test phone (V15, step 2): made, started and stopped from here, so it can be rebuilt the same way on any Mac.
// It uses Android Studio's own SDK folder and downloads nothing: a missing part is named, and you add it in Android Studio.
//   node .audit/run.mjs --android [suites]     run suites in Chrome on the test phone (started, and stopped again, if it's off)
//   node .audit/run.mjs --android --window …   the same, with the phone in a window of its own
//   node .audit/android.mjs start [--window] | stop | reset | shot <file.png>
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";

// The phones. The profile is Android Studio's "Medium Phone": 6.4 inches, 1080 × 2400 at 420 dpi (411 × 914 in CSS px).
export const DEVICES = {
  "android-17": { avd: "YumTum_Android_17", profile: "medium_phone", image: "system-images;android-37.0;google_apis_playstore;arm64-v8a", target: "android-37.0" },
};
const PORT = 5584, SERIAL = `emulator-${PORT}`; // its own port, so a phone started from Android Studio is never touched
const SDK = process.env.ANDROID_HOME || join(homedir(), "Library/Android/sdk"), AVDS = join(homedir(), ".android/avd");
const ADB = join(SDK, "platform-tools/adb"), EMU = join(SDK, "emulator/emulator");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const adb = (...a) => execFileSync(ADB, ["-s", SERIAL, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64e6 }).trim();
const tryAdb = (...a) => { try { return adb(...a); } catch (e) { return ""; } };
const until = async (what, f, ms) => { const end = Date.now() + ms; while (Date.now() < end) { try { const v = await f(); if (v) return v; } catch (e) { /* not yet */ } await wait(500); } throw new Error(`the test phone: ${what} took longer than ${ms / 1000} s`); };

const imageDir = (d) => d.image.replace(/;/g, "/") + "/";
function check(d) {
  const need = [[ADB, "platform-tools"], [EMU, "emulator"], [join(SDK, imageDir(d)), d.image]].filter(([p]) => !existsSync(p)).map(([, n]) => n);
  if (need.length) { console.error(`Missing from ${SDK}: ${need.join(", ")}.\nAdd them in Android Studio (Settings, Android SDK), or set ANDROID_HOME, then run this again.`); process.exit(2); }
}
function make(d) {
  const dir = join(AVDS, d.avd + ".avd"); if (existsSync(join(dir, "config.ini"))) return;
  const [, , tag, abi] = d.image.split(";");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(AVDS, d.avd + ".ini"), `avd.ini.encoding=UTF-8\npath=${dir}\npath.rel=avd/${d.avd}.avd\ntarget=${d.target}\n`);
  writeFileSync(join(dir, "config.ini"), Object.entries({
    "AvdId": d.avd, "avd.ini.displayname": d.avd.replace(/_/g, " "), "avd.ini.encoding": "UTF-8", "abi.type": abi, "hw.cpu.arch": "arm64", "hw.cpu.ncore": 4, "hw.ramSize": 2048,
    "image.sysdir.1": imageDir(d), "tag.id": tag, "PlayStore.enabled": /playstore/.test(tag), "disk.dataPartition.size": "6G",
    "hw.device.manufacturer": "Generic", "hw.device.name": d.profile, "hw.lcd.width": 1080, "hw.lcd.height": 2400, "hw.lcd.density": 420, "skin.name": "1080x2400", "skin.path": "_no_skin",
    "hw.gpu.enabled": "yes", "hw.gpu.mode": "auto", "hw.mainKeys": "no", "hw.keyboard": "no", // no keys of its own: the on-screen keyboard shows, as on a real phone
    "hw.camera.back": "none", "hw.camera.front": "none", "hw.audioInput": "no", "hw.audioOutput": "no", "fastboot.forceColdBoot": "no",
  }).map(([k, v]) => `${k}=${v}`).join("\n") + "\n");
}
const running = () => { try { return execFileSync(ADB, ["devices"], { encoding: "utf8" }).split("\n").some((l) => l.startsWith(SERIAL + "\t")); } catch (e) { return false; } };

// Nothing may come up over the page during a test (the owner, 22 Dec 2026: change whatever this phone needs). Set again at every
// start, so a phone made afresh behaves the same. It touches only this emulator, and no Google account is ever added to it.
const SETTINGS = {
  global: {
    window_animation_scale: 0, transition_animation_scale: 0, animator_duration_scale: 0, // no animations
    heads_up_notifications_enabled: 0, // no notification banners
    hide_error_dialogs: 1, // no "isn't responding" boxes over the page
    ota_disable_automatic_update: 1, auto_update: 0, // no system updates
    stay_on_while_plugged_in: 7,
  },
  secure: {
    immersive_mode_confirmations: "confirmed", // no "viewing full screen" hint
    autofill_service: "null", credential_service: "null", // no offers to save or fill in passwords
    location_mode: 0, // no location questions
    stylus_handwriting_enabled: 0, // no handwriting tip over the keyboard
    user_setup_complete: 1,
  },
};
const CHROME = "com.android.chrome", KEYBOARD = "com.google.android.inputmethod.latin";
function quiet() {
  for (const [space, all] of Object.entries(SETTINGS)) for (const [k, v] of Object.entries(all)) adb("shell", "settings", "put", space, k, String(v));
  tryAdb("shell", "cmd", "notification", "set_dnd", "on");
  // the Play Store is off: no updates of Chrome half way through, no Play Protect notices. Chrome stays the version the image has
  tryAdb("shell", "pm", "disable-user", "--user", "0", "com.android.vending");
  // Chrome skips its welcome screens, and reads these flags, only while it's the phone's "debug app" (its own hook for tests)
  adb("shell", "am", "set-debug-app", "--persistent", CHROME);
  adb("shell", "echo '_ --disable-fre --no-default-browser-check --no-first-run --disable-features=Translate' > /data/local/tmp/chrome-command-line");
  // notifications are allowed, so neither app puts its own offer of them over the page (refusing doesn't stop Chrome's)
  for (const app of [CHROME, KEYBOARD]) tryAdb("shell", "pm", "grant", app, "android.permission.POST_NOTIFICATIONS");
  tryAdb("shell", "cmd", "statusbar", "collapse");
}
// What's in front if it isn't Chrome's page: a pop-up the settings above don't know yet ("" when all is well)
export const popup = () => { const w = (/mCurrentFocus=Window\{\S+ \S+ ([^}]+)\}/.exec(adb("shell", "dumpsys", "window")) || [])[1] || "nothing"; return w.startsWith(CHROME + "/") ? "" : w; };

// Starts the phone (or uses it, if it's already on) and gets Chrome ready: { own: this call started it }
export async function startPhone({ device = "android-17", window: win = false } = {}) {
  const d = DEVICES[device]; if (!d) { console.error(`No test phone called ${device}. There is: ${Object.keys(DEVICES).join(", ")}`); process.exit(2); }
  check(d); make(d);
  const own = !running();
  if (own) {
    spawn(EMU, ["-avd", d.avd, "-port", String(PORT), "-no-audio", "-no-boot-anim", "-no-metrics", "-no-snapshot", ...(win ? [] : ["-no-window"])], { detached: true, stdio: "ignore", env: { ...process.env, ANDROID_HOME: SDK, ANDROID_SDK_ROOT: SDK } }).unref();
  }
  await until("starting", () => tryAdb("shell", "getprop", "sys.boot_completed") === "1", 240000);
  tryAdb("shell", "input", "keyevent", "KEYCODE_WAKEUP"); tryAdb("shell", "wm", "dismiss-keyguard");
  quiet();
  return { own, name: d.avd, android: adb("shell", "getprop", "ro.build.version.release"), chrome: (/versionName=(\S+)/.exec(adb("shell", "dumpsys", "package", "com.android.chrome")) || [])[1] };
}
const freePort = () => new Promise((ok) => { const s = createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
// Opens Chrome afresh and gives back the port its debugging answers on, on this Mac. The phone reaches the Mac's test server
// at the same address, 127.0.0.1, so the page counts as secure there too.
export async function phoneChrome(serverPort) {
  adb("shell", "am", "force-stop", "com.android.chrome");
  adb("reverse", `tcp:${serverPort}`, `tcp:${serverPort}`);
  adb("shell", "am", "start", "-n", "com.android.chrome/com.google.android.apps.chrome.Main", "-a", "android.intent.action.VIEW", "-d", "about:blank");
  const port = await freePort(); adb("forward", `tcp:${port}`, "localabstract:chrome_devtools_remote");
  await until("opening Chrome", async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).some((t) => t.type === "page"), 60000);
  return port;
}
export const pressBack = () => adb("shell", "input", "keyevent", "KEYCODE_BACK");
export const keyboardUp = () => /mInputShown=true/.test(adb("shell", "dumpsys", "input_method"));
export const inFront = () => (/(?:mResumedActivity|topResumedActivity|ResumedActivity).*?\s([\w.]+)\//.exec(adb("shell", "dumpsys", "activity", "activities")) || [])[1] || "";
export const shot = (file) => writeFileSync(file, execFileSync(ADB, ["-s", SERIAL, "exec-out", "screencap", "-p"], { maxBuffer: 64e6 }));
export async function stopPhone() { if (!running()) return; tryAdb("emu", "kill"); await until("stopping", () => !running(), 60000); }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === "start") { const p = await startPhone({ window: process.argv.includes("--window") }); console.log(`${p.name}: Android ${p.android}, Chrome ${p.chrome}${p.own ? "" : " (already on)"}`); }
  else if (cmd === "stop") await stopPhone();
  else if (cmd === "reset") { await stopPhone(); for (const d of Object.values(DEVICES)) for (const x of [".avd", ".ini"]) rmSync(join(AVDS, d.avd + x), { recursive: true, force: true }); console.log("removed; the next run makes it again"); }
  else if (cmd === "shot" && arg) shot(arg);
  else { console.log("start [--window] | stop | reset | shot <file.png>"); process.exitCode = 1; }
}
