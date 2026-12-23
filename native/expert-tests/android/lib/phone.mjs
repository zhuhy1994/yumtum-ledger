// The phone, from outside the app: touches, keys, system settings, what is on the screen, and what the system says about it.
import path from "node:path";
import { SDK, PKG, run, until, settled, sleep } from "./util.mjs";

const ADB = path.join(SDK, "platform-tools/adb");
const NAV = "com.android.internal.systemui.navbar.";
const ACTIVITY = `${PKG}/.MainActivity`;

export class Phone {
  constructor(serial) { this.serial = serial; }
  adb(args, o) { return run(ADB, ["-s", this.serial, ...args], o); }
  async sh(cmd, o) { return String(await this.adb(["shell", cmd], o)).trim(); }

  /* ---------- the app, as the system sees it ---------- */
  async pid(pkg = PKG) { return (await this.sh(`pidof ${pkg} || true`)).split(/\s+/)[0] || null; }
  async forward(to) { return (await this.adb(["forward", "tcp:0", to])).trim(); }
  async api() { return +(await this.sh("getprop ro.build.version.sdk")); }
  async webview() { return ((await this.sh("dumpsys webviewupdate")).match(/Current WebView package[^:]*: \(([^)]+)\)/) || [])[1] || "unknown"; }
  /** Opens the app the way a tap on its icon does. */
  async openFromIcon() { await this.sh(`am start -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -f 0x10200000 -n ${ACTIVITY}`); }
  async onTop() { return ((await this.sh("dumpsys activity activities")).match(/(?:topResumedActivity|mResumedActivity|ResumedActivity:?)[=:\s]*ActivityRecord\{\S+ \S+ ([^\s}]+)/) || [])[1] || ""; }
  async appOnTop() { return (await this.onTop()).startsWith(PKG); }
  async waitPutAway() { await until("the app to be put away", async () => !(await this.appOnTop())); }
  async waitOnTop(timeout) { await until("the app to be in front", () => this.appOnTop(), { timeout }); }
  /** The system reclaiming memory: the process goes, the app's place in Recents stays. Only works once it's in the background. */
  async systemKill() { await until("the system to stop the app's process", async () => { await this.sh(`am kill ${PKG}`); return !(await this.pid()); }, { timeout: 20_000, every: 500 }); }
  /** A crash, a flat battery, or a phone that force-stops apps: no goodbye at all. */
  async forceStop() { await this.sh(`am force-stop ${PKG}`); await until("the process to be gone", async () => !(await this.pid())); }
  async exitReason() { return (await this.sh(`dumpsys activity exit-info ${PKG}`)).split("\n").filter((l) => /reason=|subreason|description=/.test(l)).slice(0, 2).map((l) => l.trim()).join(" "); }

  /* ---------- fingers and keys ---------- */
  tapAt(x, y) { return this.sh(`input tap ${Math.round(x)} ${Math.round(y)}`); }
  swipe(x1, y1, x2, y2, ms) { return this.sh(`input swipe ${[x1, y1, x2, y2, ms].map(Math.round).join(" ")}`); }
  /** One finger along the points, without lifting in between, resting `rest` seconds at each (the phone does the timing). */
  path(points, rest = 0) { return this.sh(points.map(([x, y], i) => `input motionevent ${i === 0 ? "DOWN" : i === points.length - 1 ? "UP" : "MOVE"} ${Math.round(x)} ${Math.round(y)}`).join(rest ? `; sleep ${rest}; ` : "; ")); }
  key(...codes) { return this.sh(`input keyevent ${codes.join(" ")}`); }
  back() { return this.key("KEYCODE_BACK"); }
  home() { return this.key("KEYCODE_HOME"); }
  type(text) { return this.sh(`input text '${text.replace(/'/g, "'\\''").replace(/ /g, "%s")}'`); }

  /* ---------- what the system has on the screen ---------- */
  /** The bars, the camera cut-out and the keyboard: { statusBars, navigationBars, ime, cutouts }, frames in pixels. */
  async insets() {
    const out = { cutouts: [] }, text = await this.sh("dumpsys window displays");
    for (const line of text.split("\n")) {
      const m = line.match(/type=(\w+)\b.*?frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\].*?visible=(true|false)/i);
      if (!m) continue;
      const f = { left: +m[2], top: +m[3], right: +m[4], bottom: +m[5], visible: m[6] === "true" };
      if (f.right <= f.left || f.bottom <= f.top) continue;
      if (/displayCutout/i.test(m[1])) out.cutouts.push(f); else if (!out[m[1]]) out[m[1]] = f;
    }
    return out;
  }
  async keyboard() { const { ime } = await this.insets(); return ime && ime.visible ? ime : null; }
  async waitKeyboard(up = true) {
    if (!up) { await until("the keyboard to go", async () => !(await this.keyboard())); return null; }
    await until("the keyboard to come up", () => this.keyboard());
    return settled("the keyboard", () => this.keyboard());
  }
  /** Where the app's WebView sits on the screen, from the activity's own list of views. */
  async webviewFrame() {
    const text = await this.sh(`dumpsys activity ${ACTIVITY}`), at = [];
    for (const line of text.split("\n")) {
      const m = line.match(/^(\s*)[\w.$]+\{\S+ \S+ \S+ (-?\d+),(-?\d+)-(-?\d+),(-?\d+)/);
      if (!m) continue;
      const depth = m[1].length;
      while (at.length && at[at.length - 1].depth >= depth) at.pop();
      const up = at[at.length - 1] || { x: 0, y: 0 }, v = { depth, x: up.x + +m[2], y: up.y + +m[3], w: m[4] - m[2], h: m[5] - m[3] };
      if (/CapacitorWebView/.test(line)) return v;
      at.push(v);
    }
    throw new Error("the WebView isn't among the app's views");
  }
  /** The screen's pixels. */
  async screen() {
    const b = await this.adb(["exec-out", "screencap"], { binary: true }), w = b.readUInt32LE(0), h = b.readUInt32LE(4), head = b.length - w * h * 4;
    return { w, h, at: (x, y) => { const i = head + (Math.round(y) * w + Math.round(x)) * 4; return [b[i], b[i + 1], b[i + 2]]; } };
  }
  /** Everything in the front window that Android tells other programs about (a screen reader, or this), as [{ text, desc, hint, cls, clickable, focused, bounds, kids }], flattened. */
  async a11y() {
    const xml = await until("the accessibility tree", async () => {
      const x = await this.sh("uiautomator dump /sdcard/qa-a11y.xml >/dev/null 2>&1; cat /sdcard/qa-a11y.xml; rm -f /sdcard/qa-a11y.xml", { timeout: 20_000 });
      return /<node /.test(x) && x;
    }, { timeout: 30_000, every: 300 });
    const un = (s) => (s || "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    const all = [], open = [];
    for (const m of xml.matchAll(/<node ([^>]*?)(\/?)>|<\/node>/g)) {
      if (m[0] === "</node>") { open.pop(); continue; }
      const a = Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((x) => [x[1], un(x[2])]));
      const [l, t, r, b] = (a.bounds || "").match(/-?\d+/g).map(Number);
      const n = { text: a.text, desc: a["content-desc"], hint: a.hint || "", cls: a.class, pkg: a.package, clickable: a.clickable === "true", focused: a.focused === "true", left: l, top: t, right: r, bottom: b, kids: [], inWeb: open.some((o) => /WebView/.test(o.cls)) };
      if (open.length) open[open.length - 1].kids.push(n);
      all.push(n);
      if (!m[2]) open.push(n);
    }
    return all;
  }

  /* ---------- settings a person can change ---------- */
  async rotate(turned) { await this.sh(`settings put system accelerometer_rotation 0; settings put system user_rotation ${turned ? 1 : 0}`); }
  dark(on) { return this.sh(`cmd uimode night ${on ? "yes" : "no"}`); }
  fontScale(n) { return this.sh(`settings put system font_scale ${n}`); }
  async density(times) { if (times === 1) return this.sh("wm density reset"); const own = +(await this.sh("wm density")).match(/Physical density: (\d+)/)[1]; return this.sh(`wm density ${Math.round(own * times)}`); }
  async height(share) { if (share === 1) return this.sh("wm size reset"); const [, w, h] = (await this.sh("wm size")).match(/Physical size: (\d+)x(\d+)/); return this.sh(`wm size ${w}x${Math.round(h * share)}`); }
  airplane(on) { return this.sh(`cmd connectivity airplane-mode ${on ? "enable" : "disable"}`); }
  async navMode() { return ((await this.sh("cmd overlay list")).match(/\[x\] com\.android\.internal\.systemui\.navbar\.(gestural|threebutton)\s/) || [])[1] || "threebutton"; }
  async setNavMode(mode) {
    if ((await this.navMode()) === mode) return;
    await this.sh(`cmd overlay enable-exclusive --category ${NAV}${mode}`);
    await until(`${mode} navigation`, async () => (await this.navMode()) === mode);
    await settled("the navigation bar", async () => (await this.insets()).navigationBars);
  }
  timezone() { return this.sh("getprop persist.sys.timezone"); }
  async setTimezone(tz) { await this.sh(`cmd alarm set-timezone ${tz}`); await until(`the time zone ${tz}`, async () => (await this.timezone()) === tz); }

  async clockForward(seconds) {
    const to = +(await this.sh("date +%s")) + seconds; // (added up here: Android's shell overflows)
    await this.sh(`settings put global auto_time 0; cmd alarm set-time ${to * 1000}`);
    await until("the phone's clock to move", async () => +(await this.sh("date +%s")) >= to);
  }
  async clockRight() { if (Math.abs(+(await this.sh("date +%s")) - Date.now() / 1000) > 20) await this.sh(`cmd alarm set-time ${Date.now()}`); }

  /** Reads every setting the tests touch, so the run can put them back. */
  async remember() {
    const get = (ns, k) => this.sh(`settings get ${ns} ${k}`);
    return { ime: await get("secure", "show_ime_with_hard_keyboard"), rot: await get("system", "accelerometer_rotation"), user: await get("system", "user_rotation"), font: await get("system", "font_scale"),
      autoTz: await get("global", "auto_time_zone"), autoTime: await get("global", "auto_time"), tz: await this.timezone(), nav: await this.navMode(), night: ((await this.sh("cmd uimode night")).match(/: (\w+)/) || [])[1] || "no", stay: await get("global", "stay_on_while_plugged_in") };
  }
  async putBack(was) {
    const set = (ns, k, v) => (v === "null" ? this.sh(`settings delete ${ns} ${k}`) : this.sh(`settings put ${ns} ${k} '${v}'`));
    await this.airplane(false); await this.density(1); await this.height(1); await this.clockRight(); await set("global", "auto_time", was.autoTime);
    await set("secure", "show_ime_with_hard_keyboard", was.ime); await set("system", "user_rotation", was.user); await set("system", "accelerometer_rotation", was.rot); await set("system", "font_scale", was.font);
    await this.sh(`cmd uimode night ${was.night}`); await this.setTimezone(was.tz); await set("global", "auto_time_zone", was.autoTz); await set("global", "stay_on_while_plugged_in", was.stay);
    await this.setNavMode(was.nav);
  }
  /** The plain situation every test starts from. Animations stay on: with them off, the page switches to its reduced-motion ways. */
  async plain(tz) {
    await this.sh(`settings put secure show_ime_with_hard_keyboard 1; settings put system accelerometer_rotation 0; settings put system user_rotation 0; settings put system font_scale 1.0; settings put global auto_time_zone 0; settings put global stay_on_while_plugged_in 7; cmd uimode night no; wm density reset; wm size reset; input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard`);
    if ((await this.sh("settings get global airplane_mode_on")) === "1") await this.airplane(false);
    await this.clockRight();
    if ((await this.timezone()) !== tz) await this.setTimezone(tz);
    await this.setNavMode("gestural");
  }
}
export { sleep };
