// The package people will install: what it asks for, and whether it still works once it's been shrunk.
// Every other test uses the debug build. This is the only place where the release build is run.
import assert from "node:assert/strict";
import { check, phone } from "../lib/check.mjs";
import { manifest } from "../lib/manifest.mjs";
import { DEBUG_APK, RELEASE_APK, PKG, until, sleep } from "../lib/util.mjs";

check("25", "The release build asks for nothing extra and opens no doors", async () => {
  const m = await manifest(RELEASE_APK), app = m.all("application")[0].attrs, names = (tag) => m.all(tag).map((n) => n.attrs.name);
  const allowed = ["android.permission.INTERNET", "android.permission.ACCESS_NETWORK_STATE", `${PKG}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`];
  assert.deepEqual(names("uses-permission").filter((p) => !allowed.includes(p)), [], "a library may have added a permission");
  const doors = ["activity", "activity-alias", "service", "receiver", "provider"].flatMap((t) => m.all(t)).filter((n) => n.attrs.exported === "true" && !/^android\.permission\.DUMP$/.test(n.attrs.permission || "")).map((n) => n.attrs.name);
  assert.deepEqual(doors, [`${PKG}.MainActivity`], "only the app's own screen should be open to other apps");
  assert.notEqual(app.debuggable, "true", "a debuggable build lets anyone with a cable read the ledger");
  assert.notEqual(app.usesCleartextTraffic, "true");
  assert.equal(app.allowBackup, "false", "the waiting list and the sign-in aren't to be copied to a Google account");
}, { open: false });

check("26", "The release build opens, and Back works in it", async () => {
  // no page connection here: a release build doesn't allow one. It's driven by what a screen reader sees
  const find = (what) => until(what.source, async () => (await phone.a11y()).find((n) => n.inWeb && what.test((n.text || n.desc || "").trim())), { timeout: 45_000, every: 400 });
  const tap = async (n) => { await sleep(400); await phone.tapAt((n.left + n.right) / 2, (n.top + n.bottom) / 2); };
  await phone.plain("Asia/Singapore");
  await phone.adb(["uninstall", PKG], { ok: true });
  try {
    await phone.adb(["install", RELEASE_APK], { timeout: 90_000 });
    await phone.openFromIcon();
    await tap(await find(/^Add an entry$/));
    await find(/^Add expense$/);
    await sleep(500);
    await phone.back(); // through Capacitor's plugin, which is found by name: just what shrinking can break
    await find(/^Add an entry$/);
    assert.ok(await phone.appOnTop(), "Back should close the sheet, not the app");
    await sleep(500);
    await phone.back();
    await phone.waitPutAway();
    assert.ok(await phone.pid(), "the app should still be open");
  } finally {
    await phone.adb(["uninstall", PKG], { ok: true });
    await phone.adb(["install", DEBUG_APK], { timeout: 90_000 });
  }
}, { open: false });
