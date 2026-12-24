// The Android test phone (V14.5, step 2): made, started and stopped from here, so it can be rebuilt the same way on any Mac.
// It uses Android Studio's own SDK folder and downloads nothing: a missing part is named, and you add it in Android Studio.
//   node .audit/run.mjs --android [suites]     run suites in Chrome on the test phone (started, and stopped again, if it's off)
//     --window          the phone in a window of its own. One you've already opened yourself is used as it is, and left open
//     --device android-14   the older phone (android-17 is the usual one)
//     --nav buttons     the three buttons at the foot, instead of swiping (gestures)
//     --width 360       a narrower or wider phone, in CSS px (411 is this phone's own)
//   node .audit/android.mjs start [--window] [--device …] | stop | reset | shot <file.png>
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";

// The phones. The profile is Android Studio's "Medium Phone": 6.4 inches, 1080 × 2400 at 420 dpi (411 × 914 in CSS px).
export const DEVICES = {
  "android-17": { avd: "YumTum_Android_17", profile: "medium_phone", image: "system-images;android-37.0;google_apis_playstore;arm64-v8a", target: "android-37.0", port: 5584 },
  "android-14": { avd: "YumTum_Android_14", profile: "medium_phone", image: "system-images;android-34;google_apis_playstore;arm64-v8a", target: "android-34", port: 5586 },
};
const PX = 1080, DPI = 420;
let SERIAL = ""; // the phone in use: found by its name, so another phone that's open is never touched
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
    "hw.device.manufacturer": "Generic", "hw.device.name": d.profile, "hw.lcd.width": PX, "hw.lcd.height": 2400, "hw.lcd.density": DPI, "skin.name": "1080x2400", "skin.path": "_no_skin",
    "hw.gpu.enabled": "yes", "hw.gpu.mode": "auto", "hw.mainKeys": "no", "hw.keyboard": "no", // no keys of its own: the on-screen keyboard shows, as on a real phone
    "hw.camera.back": "none", "hw.camera.front": "none", "hw.audioInput": "no", "hw.audioOutput": "no", "fastboot.forceColdBoot": "no",
  }).map(([k, v]) => `${k}=${v}`).join("\n") + "\n");
}
const online = () => { try { return execFileSync(ADB, ["devices"], { encoding: "utf8" }).split("\n").filter((l) => /^emulator-\d+\tdevice/.test(l)).map((l) => l.split("\t")[0]); } catch (e) { return []; } };
const nameOf = (serial) => { try { return execFileSync(ADB, ["-s", serial, "emu", "avd", "name"], { encoding: "utf8" }).split("\n")[0].trim(); } catch (e) { return ""; } };
const findPhone = (d) => online().find((s) => nameOf(s) === d.avd) || "";
const running = () => !!SERIAL && online().includes(SERIAL);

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
const CHROME = "com.android.chrome", APP = "io.github.zhuhy1994.yumtum", KEYBOARD = "com.google.android.inputmethod.latin";
let FRONT = CHROME; // what the tests run in: Chrome, or YumTum's own app (--app, V15)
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
// Android's two ways round: swiping (from either side for Back, up from the bar at the foot) or three buttons at the foot
export function setNav(mode) {
  const kind = { gestures: "gestural", buttons: "threebutton" }[mode]; if (!kind) { console.error("--nav is gestures or buttons"); process.exit(2); }
  adb("shell", "cmd", "overlay", "enable-exclusive", "--category", `com.android.internal.systemui.navbar.${kind}`);
}
export const navMode = () => (adb("shell", "settings", "get", "secure", "navigation_mode") === "2" ? "gestures" : "buttons");
// In CSS px: how tall the screen is, and where Chrome's page starts on it (below the clock and the address bar)
const dpr = () => +(/(\d+)\s*$/.exec(adb("shell", "wm", "density")) || [, DPI])[1] / 160;
export const screenHeight = () => 2400 / dpr();
export const pageTop = () => { adb("shell", "uiautomator", "dump", "/sdcard/ui.xml"); const m = /class="android\.webkit\.WebView"[^>]*bounds="\[\d+,(\d+)\]/.exec(adb("shell", "cat", "/sdcard/ui.xml")); return m ? +m[1] / dpr() : 80; };
export const setWidth = (w) => (w ? adb("shell", "wm", "density", String(Math.round((PX * 160) / w))) : adb("shell", "wm", "density", "reset"));
// The way round and the width a suite asks for, changed only when they differ. True when Chrome has to be started again: it
// looks at the way round only when it starts
export async function shape({ nav = "gestures", width = 0 }) {
  const w = width ? String(Math.round((PX * 160) / width)) : String(DPI), now = (/(\d+)\s*$/.exec(adb("shell", "wm", "density")) || [])[1];
  const turned = navMode() !== nav; if (!turned && now === w) return false;
  setNav(nav); setWidth(width); await wait(1200); return turned;
}
// The phone as it's usually left: swiping, at its own width
export const restore = () => { setNav("gestures"); setWidth(0); rotate(0); noKeys(false); night(false); };
// A Back swipe from one side: from the very edge inwards, at height y (0 to 1 down the screen). Stopping short changes nothing.
export async function swipeBack({ side = "left", y = 0.5, far = 0.45, returns = false } = {}) {
  const X = (f) => Math.round(side === "left" ? 2 + f * PX : PX - 3 - f * PX), Y = Math.round(y * 2400);
  if (!returns) return adb("shell", "input", "swipe", X(0), Y, X(far), Y, 120);
  const go = (what, f) => adb("shell", "input", "motionevent", what, X(f), Y); // in, back out, and let go at the edge
  go("DOWN", 0); for (const f of [0.05, 0.1, 0.16, 0.1, 0.05, 0.01]) { go("MOVE", f); await wait(40); } go("UP", 0.01);
}
// What's in front if it isn't Chrome's page: a pop-up the settings above don't know yet ("" when all is well)
export const popup = () => { const w = (/mCurrentFocus=Window\{\S+ \S+ ([^}]+)\}/.exec(adb("shell", "dumpsys", "window")) || [])[1] || "nothing"; return w.startsWith(FRONT + "/") ? "" : w; };

// Starts the phone (or uses it, if it's already on) and gets Chrome ready: { own: this call started it }
export async function startPhone({ device = "android-17", window: win = false, nav = "gestures", width = 0 } = {}) {
  const d = DEVICES[device]; if (!d) { console.error(`No test phone called ${device}. There is: ${Object.keys(DEVICES).join(", ")}`); process.exit(2); }
  check(d); make(d);
  SERIAL = findPhone(d); const own = !SERIAL; if (own) SERIAL = `emulator-${d.port}`;
  if (own) {
    spawn(EMU, ["-avd", d.avd, "-port", String(d.port), "-no-audio", "-no-boot-anim", "-no-metrics", "-no-snapshot", ...(win ? [] : ["-no-window"])], { detached: true, stdio: "ignore", env: { ...process.env, ANDROID_HOME: SDK, ANDROID_SDK_ROOT: SDK } }).unref();
  }
  await until("starting", () => tryAdb("shell", "getprop", "sys.boot_completed") === "1", 240000);
  tryAdb("shell", "input", "keyevent", "KEYCODE_WAKEUP"); tryAdb("shell", "wm", "dismiss-keyguard");
  quiet(); setNav(nav); setWidth(width);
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
  const at = (path) => fetch(`http://127.0.0.1:${port}/json/${path}`), pages = async () => (await (await at("list")).json()).filter((t) => t.type === "page");
  await until("opening Chrome", async () => (await pages()).length, 60000);
  // one tab, in front: earlier runs leave theirs behind, and a tab that isn't showing stands still. Only the tests' own are closed
  const mine = (await pages()).filter((t) => /^(about:blank|http:\/\/127\.0\.0\.1:)/.test(t.url));
  for (const t of mine.slice(1)) await at("close/" + t.id);
  if (mine[0]) await at("activate/" + mine[0].id);
  return port;
}
// V15: YumTum's own app instead of Chrome: installs the tests' build of it, opens it, and gives back its page's debugging port
export async function phoneApp(apk) {
  if (!existsSync(apk)) throw new Error("the Android app isn't built yet: see native/README.md");
  FRONT = APP; adb("install", "-r", apk); adb("shell", "am", "start", "-S", "-W", "-n", `${APP}/.MainActivity`);
  const port = await freePort(), pid = await until("opening the app", () => tryAdb("shell", "pidof", APP), 20000);
  adb("forward", `tcp:${port}`, `localabstract:webview_devtools_remote_${pid}`);
  await until("opening the app's page", async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).some((t) => t.type === "page"), 20000);
  return port;
}
export const webView = () => (/versionName=(\S+)/.exec(adb("shell", "dumpsys", "package", "com.google.android.webview")) || [])[1];
// The colour behind the clock, read off the screen itself: [red, green, blue], from the raw picture (16 bytes, then 4 a pixel)
export const barColour = () => { const b = execFileSync(ADB, ["-s", SERIAL, "exec-out", "screencap"], { maxBuffer: 64e6 }), w = b.readUInt32LE(0), i = 16 + (6 * w + Math.round(w * 0.42)) * 4; return [b[i], b[i + 1], b[i + 2]]; };
export const night = (on) => adb("shell", "cmd", "uimode", "night", on ? "yes" : "no");
export const frontChrome = async () => { if (!popup()) return; adb("shell", "am", "start", "-n", FRONT === APP ? `${APP}/.MainActivity` : "com.android.chrome/com.google.android.apps.chrome.Main"); await until("putting it back in front", () => !popup(), 15000); };
export const tapScreen = ({ x, y }) => adb("shell", "input", "tap", String(Math.round(x * dpr())), String(Math.round((y + pageTop()) * dpr()))); // a finger on the screen itself; x and y in the page
export const pressBack = () => adb("shell", "input", "keyevent", "KEYCODE_BACK");
export const keyboardUp = () => /mInputShown=true/.test(adb("shell", "dumpsys", "input_method"));
export const rotate = (way) => { adb("shell", "settings", "put", "system", "accelerometer_rotation", "0"); adb("shell", "settings", "put", "system", "user_rotation", String(way)); }; // 0 upright, 1 on its side
// What the bottom right key of the number keyboard does (the phone lists every field it has served: the last number field), and pressing it
export const actionKey = () => { const all = [...adb("shell", "dumpsys", "input_method").matchAll(/inputType=0x([0-9a-f]+) imeOptions=0x([0-9a-f]+)/gi)].filter((m) => (parseInt(m[1], 16) & 15) === 2), m = all.pop(); return { 2: "go", 3: "search", 4: "send", 5: "next", 6: "done" }[m ? parseInt(m[2], 16) & 255 : 0] || "other"; };
export const pressEnter = () => adb("shell", "input", "keyevent", "KEYCODE_ENTER");
// A phone whose keys aren't on the screen: the on-screen keyboard is switched off, then back on
const KEYS = "com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME", VOICE = "com.google.android.tts/com.google.android.apps.speech.tts.googletts.settings.asr.voiceime.VoiceInputMethodService";
export const noKeys = (off) => { for (const id of [VOICE, KEYS]) tryAdb("shell", "ime", off ? "disable" : "enable", id); if (!off) tryAdb("shell", "ime", "set", KEYS); };
export const inFront = () => (/(?:mResumedActivity|topResumedActivity|ResumedActivity).*?\s([\w.]+)\//.exec(adb("shell", "dumpsys", "activity", "activities")) || [])[1] || "";
export const shot = (file) => writeFileSync(file, execFileSync(ADB, ["-s", SERIAL, "exec-out", "screencap", "-p"], { maxBuffer: 64e6 }));
export async function stopPhone() { if (!running()) return; tryAdb("emu", "kill"); await until("stopping", () => !running(), 60000); }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, arg] = process.argv.slice(2);
  const flag = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; }, device = flag("--device") || "android-17";
  if (cmd !== "start" && DEVICES[device]) SERIAL = findPhone(DEVICES[device]);
  if (cmd === "start") { const p = await startPhone({ device, window: process.argv.includes("--window") }); console.log(`${p.name}: Android ${p.android}, Chrome ${p.chrome}${p.own ? "" : " (already on)"}`); }
  else if (cmd === "stop") await stopPhone();
  else if (cmd === "reset") { await stopPhone(); const d = DEVICES[device]; for (const x of [".avd", ".ini"]) rmSync(join(AVDS, d.avd + x), { recursive: true, force: true }); console.log("removed; the next run makes it again"); }
  else if (cmd === "shot" && arg) shot(arg);
  else { console.log("start [--window] [--device android-14] | stop | reset | shot <file.png>"); process.exitCode = 1; }
}
