// One test: starts from a plain phone, collects evidence if it fails, and leaves nothing behind.
import { test } from "node:test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Phone } from "./phone.mjs";
import { YumTum, HOME_TZ } from "./yumtum.mjs";
import { WORK } from "./util.mjs";

export const phone = new Phone(process.env.QA_SERIAL);
export const app = new YumTum(phone);
const OUT = process.env.QA_OUT || path.join(WORK, "evidence");

/** Saves what the phone shows right now. Also usable inside a test, to keep a picture of something worth showing. */
export async function evidence(name, why) {
  const base = path.join(OUT, name.replace(/[^\w.-]+/g, "_"));
  await mkdir(OUT, { recursive: true });
  const keep = async (ext, get) => { try { await writeFile(base + ext, await get()); } catch (e) { await writeFile(base + ext + ".missing.txt", String(e.message)).catch(() => {}); } };
  await keep(".png", () => phone.adb(["exec-out", "screencap", "-p"], { binary: true }));
  if (!why) return;
  await keep(".txt", async () => [why, "", "in front: " + (await phone.onTop()), "app process: " + (await phone.pid()), "last exits: " + (await phone.exitReason()), "insets: " + JSON.stringify(await phone.insets()),
    "page: " + JSON.stringify(await app.ask(() => ({ url: location.href, inner: [innerWidth, innerHeight], visible: [visualViewport.offsetTop, visualViewport.height], ratio: devicePixelRatio, html: document.documentElement.className, field: document.activeElement && document.activeElement.id, pill: document.querySelector("#sync").textContent, scroll: scrollY })).catch((e) => e.message)),
    "", (await phone.sh("logcat -d -t 3000")).split("\n").filter((l) => !/ adbd /.test(l) && /yumtum|chromium|capacitor|AndroidRuntime|WebView|ActivityManager.*yumtum|DEBUG/i.test(l)).slice(-80).join("\n")].join("\n"));
}

/**
 * check("05", "Back closes one thing at a time", async ({ note }) => { ... })
 * `setup` is a page address, or false for a test that opens the app itself. `tz` is the phone's time zone at the start.
 */
export function check(id, name, body, { address, open = true, tz = HOME_TZ, timeout = 150_000 } = {}) {
  test(`${id} ${name}`, { timeout }, async (t) => {
    const notes = [];
    try {
      if (open) { await phone.plain(tz); await phone.sh("logcat -c || true"); await app.fresh(address); }
      await body({ t, note: (s) => { notes.push(s); t.diagnostic(s); } });
    } catch (e) {
      if (open) await evidence(`${id}-failed`, `${name}\n${e.stack}\n${notes.join("\n")}`).catch(() => {});
      throw e;
    } finally {
      app.drop();
    }
  });
}
