// The Android app's own files, on a real Android (V15), with the independent set's tools: node native/device-tests/files.mjs [unread] [kill 20]
// Needs the tests' app installed on a running emulator (QA_SERIAL, default emulator-5584). Made-up data only.
//   unread   the waiting list can't be read (its permissions are taken away): it's set aside untouched, the person is told, and it comes back
//   kill N   an expense saved offline, and the app killed as soon as it says Added: is it there next time?
process.env.QA_SERIAL ||= "emulator-5584";
const { phone, app } = await import("../expert-tests/android/lib/check.mjs"), { HOME_TZ, OFFLINE } = await import("../expert-tests/android/lib/yumtum.mjs"), { PKG } = await import("../expert-tests/android/lib/util.mjs");
const args = process.argv.slice(2), all = !args.length, PENDING = "yumtum-pending-v8"; let bad = 0;
const t = (name, pass, info) => { if (!pass) bad++; console.log(`${pass ? "ok  " : "FAIL"} ${name}${pass ? "" : " :: " + JSON.stringify(info)}`); };
const inside = (cmd) => phone.sh(`run-as ${PKG} sh -c '${cmd}'`), files = async () => (await inside("ls no_backup/keep")).split(/\s+/).filter(Boolean), said = () => app.ask(() => (document.querySelector("#toastroot") || {}).textContent || "");
const save = async (amt, rm) => { await app.openAdd(); await app.fill("#f-amt", amt); await app.fill("#f-rm", rm); await phone.key("KEYCODE_ENTER"); await phone.waitKeyboard(false); await app.tap('#sheet button[type="submit"]'); await app.wait("Added", () => /Added/.test((document.querySelector("#toastroot") || {}).textContent), { every: 10 }); };
const again = async () => { app.drop(); await phone.openFromIcon(); await app.ready(); };
await phone.plain(HOME_TZ);

if (all || args.includes("unread")) {
  await app.fresh(OFFLINE); await save("4.21", "Old one"); await phone.forceStop();
  const before = await inside(`cat no_backup/keep/${PENDING}`); t("(setup) the change is in the app's file", /Old one/.test(before), before.slice(0, 80));
  await inside(`chmod 000 no_backup/keep/${PENDING}`); await again();
  t("a file that can't be read: the person is told", await app.wait("the message", () => /couldn.t be read/.test((document.querySelector("#toastroot") || {}).textContent || "")).then(() => true, () => false), await said());
  const f1 = await files(), aside = f1.find((x) => x.startsWith(PENDING + "-unread-")); t("it's set aside under another name", !!aside, f1);
  t("its change isn't shown as if all were well", (await app.rows("Old one")).length === 0);
  await phone.forceStop(); await again(); t("still unreadable at the next start: it's still there", (await files()).includes(aside), await files());
  await phone.forceStop(); if (aside) await inside(`chmod 600 no_backup/keep/${aside}`); const after = aside ? await inside(`cat no_backup/keep/${aside}`) : ""; t("and exactly as it was, byte for byte", after === before, [before.length, after.length]);
  await again(); await app.wait("the change to be back", () => /Old one/.test(document.querySelector("#main").textContent)).catch(() => {}); t("once it can be read, its change is back, once", (await app.rows("Old one")).length === 1, (await app.rows("Old one")).length);
  await new Promise((r) => setTimeout(r, 1500)); t("and nothing is left set aside", !(await files()).some((x) => x.includes("-unread-")), await files()); app.drop();
}
if (all || args.includes("kill")) {
  const n = +(args[args.indexOf("kill") + 1] || 20) || 20, ms = []; let kept = 0;
  for (let i = 0; i < n; i++) { await app.fresh(OFFLINE); await save(`1.${11 + i}`, "Kill test"); const t0 = Date.now(); await phone.forceStop(); ms.push(Date.now() - t0); await again(); if ((await app.rows("Kill test")).length === 1) kept++; app.drop(); }
  t(`killed right after Added: ${kept} of ${n} kept; the app was gone ${Math.min(...ms)} to ${Math.max(...ms)} ms after the word`, kept === n, kept);
}
process.exit(bad ? 1 : 0);
