// V15 (written before the code; the tech-lead reviewer, 24 Dec): changes waiting to save are never written over because they couldn't be read. The old
// file is set aside as it is, the person is told, and its changes come back as soon as it can be read. Also: a write that fails or never answers.
// Runs on the Mac, on .audit/index-app.html: the app's page with a pretend phone (.audit/fake-native.js). Each start of the app is a frame.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(30); } return false; };
  const PENDING = "yumtum-pending-v8", FILES = "fake-phone-files", files = () => JSON.parse(localStorage.getItem(FILES) || "{}"), put = (f) => localStorage.setItem(FILES, JSON.stringify(f));
  let F, D, W; const $ = (s) => D.querySelector(s), body = () => D.body.innerText;
  const start = async (extra = {}) => { // the app opens, with no connection for saves, so what's waiting stays waiting
    if (F) F.remove(); const q = new URLSearchParams({ web: "1", seed: "seed-rc.json", now: "2026-11-13", fbuser: "alex", signedin: "1", fbfail: "offline", ...extra });
    F = document.createElement("iframe"); F.style.cssText = "position:fixed;inset:0;width:390px;height:800px;border:0;z-index:99;background:#fff"; F.src = "index-app.html?" + q; document.body.appendChild(F);
    await until(() => F.contentDocument && F.contentDocument.querySelectorAll(".entry").length > 5, 12000); D = F.contentDocument; W = F.contentWindow; await wait(250);
  };
  const add = async (amt, rm) => { $("#fab").click(); await until(() => $("#sheet")); await wait(250); const set = (s, v) => { const e = $(s); e.value = v; e.dispatchEvent(new W.Event("input", { bubbles: true })); }; set("#f-amt", amt); set("#f-rm", rm); await wait(60); $("#sheet").requestSubmit(); await until(() => !$("#sheet")); };
  const rows = (x) => [...D.querySelectorAll("#main .entry")].filter((e) => e.textContent.includes(x)).length, said = () => ($("#toastroot") || {}).textContent || "", asides = () => Object.keys(files()).filter((k) => k.startsWith(PENDING + "-unread-"));
  const settings = async () => { $('[data-tab="settings"]').click(); await wait(300); return ($("#keepline") || {}).textContent || ""; };
  put({}); localStorage.removeItem(PENDING);

  // ---- 1. an ordinary day: a waiting change is there again next time
  await start(); await add("3.11", "Before one"); await until(() => /Added/.test(said())); t("A1", "a saved change is in the phone's file by the time it says Added", files()[PENDING] && /Before one/.test(files()[PENDING]), Object.keys(files()));
  await start(); t("A2", "and it's there the next time the app opens", rows("Before one") === 1, rows("Before one"));

  // ---- 2. the file can't be read
  const old = files()[PENDING]; put({ [PENDING]: { broken: old } }); await start(); await until(() => /couldn.t be read/.test(said()), 4000);
  t("B1", "a file that can't be read: the person is told", /couldn.t be read/.test(said()) && /kept/.test(said()), said());
  t("B2", "it's set aside, exactly as it was", asides().length === 1 && files()[asides()[0]].broken === old, Object.keys(files()));
  const line = await settings(); t("B3", "Settings says so too, and doesn't say all is well", /couldn.t be read/.test(line) && !/^Changes waiting to save: protected/.test(line), line); $('[data-tab="log"]').click(); await wait(200);
  await add("3.12", "After it"); await wait(400);
  t("B4", "a new change is kept as usual, and the old file is never written over", /After it/.test(files()[PENDING] || "") && files()[asides()[0]].broken === old && !W.__native.overwrote.length, [Object.keys(files()), W.__native.overwrote]);
  await start(); t("B5", "still unreadable next time: both stay, nothing is lost", asides().length === 1 && files()[asides()[0]].broken === old && rows("After it") === 1 && rows("Before one") === 0, [Object.keys(files()), rows("After it")]);
  await start({ files: "mended" }); await until(() => rows("Before one") === 1, 3000); t("B6", "once it can be read, its changes are back, beside the newer ones", rows("Before one") === 1 && rows("After it") === 1, [rows("Before one"), rows("After it")]);
  await wait(400); t("B7", "and they're one waiting list again", !asides().length && /Before one/.test(files()[PENDING]) && /After it/.test(files()[PENDING]), Object.keys(files()));

  // ---- 3. the file can be read, but makes no sense
  put({ [PENDING]: '{"months/2026-11":{"put' }); await start(); await until(() => /couldn.t be read/.test(said()), 4000); await add("3.13", "After damage"); await wait(400);
  t("C1", "a damaged list is set aside as it is, and the person is told", asides().length === 1 && files()[asides()[0]] === '{"months/2026-11":{"put' && /After damage/.test(files()[PENDING] || ""), files());
  await start(); t("C2", "the app goes on working, and the damaged one stays kept", rows("After damage") === 1 && asides().length === 1, Object.keys(files()));

  // ---- 4. nothing can be read at all
  put({ [PENDING]: old }); await start({ files: "nofolder" }); await until(() => /couldn.t be read/.test(said()), 6000); const told = said(); await add("3.14", "No folder"); await wait(2600);
  t("D1", "nothing can be read: the person is told, and nothing is written over what's there", /couldn.t be read/.test(told) && files()[PENDING] === old, [told, Object.keys(files())]);
  t("D2", "and a new change isn't called safe", /keep app open|Keep YumTum open/i.test(said() + ($("#sync") || {}).textContent), [said(), $("#sync").textContent]);

  // ---- 5. writing fails, or never answers
  put({}); await start({ files: "nowrite" }); await add("3.15", "No room"); await until(() => /Not saved on this phone yet/.test(said()), 5000); t("E1", "a write that fails: it says to keep the app open", /Not saved on this phone yet/.test(said()) && /keep app open/i.test($("#sync").textContent), [said(), $("#sync").textContent]);
  put({}); await start({ files: "silent" }); const t0 = performance.now(); await add("3.16", "No answer"); await until(() => /Added/.test(said()), 5000); const ms = performance.now() - t0; t("E2", "a write that never answers: Added comes after 1.5 s, not before and not never", /Added/.test(said()) && ms > 1400 && ms < 3500, [said(), Math.round(ms)]);

  await until(() => /Not saved on this phone yet/.test(said()), 9000); t("E3", "and if there's still no answer, it says to keep the app open", /keep app open/i.test($("#sync").textContent), [said(), $("#sync").textContent]);

  F.remove(); put({}); localStorage.removeItem(FILES);
  return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})();
