// V15 (written before the fix): native/shell.js asks the phone for what it kept, and the ledger waits for the answer. When a page opens right after
// another, Android sometimes loses that answer: 2 starts in 20 stayed on "Connecting…". Here a pretend phone loses answers on purpose. Runs on the Mac.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const code = await (await fetch("/native/shell.js")).text(), never = () => new Promise(() => {});
  // a phone with its files; `lose` says how many answers of each kind get lost (the work itself is done, as on the real one)
  const phone = (files, lose = {}) => {
    const log = [], act = (kind, work) => { log.push(kind); const r = work(); if (lose[kind] > 0) { lose[kind]--; return never(); } return wait(5).then(() => r); };
    const Keep = { all: () => act("all", () => ({ values: { ...files } })), set: ({ key, value }) => act("set", () => { files[key] = value; log.push(`${key}=${value}`); }), remove: ({ key }) => act("remove", () => { delete files[key]; }) };
    const other = new Proxy({}, { get: () => async () => ({}) }), win = { Capacitor: { isNativePlatform: () => true, getPlatform: () => "android", registerPlugin: (n) => (n === "Keep" ? Keep : other) } };
    new Function("window", "location", "document", code)(win, { pathname: "/index.html" }, document);
    return { keep: win.YumTumShell.keep, files, log };
  };
  const within = (p, ms) => Promise.race([p.then(() => true), wait(ms).then(() => false)]);

  let p = phone({ "yumtum-pending-v8": "waiting" }); t("A1", "an ordinary start asks once and has the answer", (await within(p.keep.ready, 200)) && p.keep.get("yumtum-pending-v8") === "waiting"); await wait(600); t("A2", "and doesn't ask again", p.log.filter((x) => x === "all").length === 1, p.log);
  p = phone({ "yumtum-pending-v8": "waiting" }, { all: 1 }); t("B1", "a lost answer: it asks again, within a second", (await within(p.keep.ready, 1000)) && p.keep.get("yumtum-pending-v8") === "waiting", p.log);
  p = phone({ "yumtum-pending-v8": "waiting" }, { all: 3 }); t("B2", "three lost in a row: it goes on asking", (await within(p.keep.ready, 4000)) && p.keep.get("yumtum-pending-v8") === "waiting", p.log);
  p = phone({}, { set: 1 }); await p.keep.ready; t("C1", "a lost answer to a save is asked again too, so Added isn't held up for good", (await within(p.keep.set("a", "1"), 1000)) && p.files.a === "1", p.log);
  p = phone({}, { set: 1 }); await p.keep.ready; const first = p.keep.set("a", "old"); await wait(60); await p.keep.set("a", "new"); await within(first, 1500); await wait(700); t("C2", "asking again never brings an older value back", p.files.a === "new" && p.keep.get("a") === "new", [p.files.a, p.log]);
  p = phone({ a: "1" }, { set: 1 }); await p.keep.ready; p.keep.set("a", "2").catch(() => {}); await wait(60); await p.keep.remove("a"); await wait(900); t("C3", "nor something that was removed since", !("a" in p.files) && p.keep.get("a") === null, [p.files, p.log]);
  return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})();
