// V15 (written before the fix): what only the iOS and Android apps can get wrong: files that come from inside the app, the space
// under the clock, Back, and sign-in without Google's web page. Runs in the apps themselves, on the tests' stand-in:
//   node .audit/run.mjs --app shell   (Android)      node .audit/run.mjs --app-ios shell   (iPhone)
(async () => {
  const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 4000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (e) {} await wait(40); } return false; };
  const phone = window.__phone, S = window.YumTumShell;
  const probe = document.createElement("div"); probe.style.cssText = "position:fixed;top:0;left:0;width:1px;height:env(safe-area-inset-top,0px);visibility:hidden"; document.body.appendChild(probe);
  await until(() => probe.offsetHeight > 0, 2000); // the phone tells the page a moment after it opens
  const clock = probe.offsetHeight, bottom = () => innerHeight;

  t("A1", "the page knows it's in an app, and which", S && ["ios", "android"].includes(S.platform) && S.platform === (/Android/.test(navigator.userAgent) ? "android" : "ios"), S);
  t("A2", "it's drawn by the same rules as the tests' pages (standards mode)", document.compatMode === "CSS1Compat", document.compatMode);
  await until(() => document.querySelectorAll(".entry").length > 5, 8000);
  t("A3", "the ledger opens, signed in", document.querySelectorAll(".entry").length > 5 && /Synced/.test($("#sync").textContent), $("#sync").textContent);

  // files: everything comes from inside the app
  const outside = performance.getEntriesByType("resource").map((e) => e.name).filter((u) => /^https?:/.test(u) && new URL(u).host !== "localhost");
  t("B1", "nothing is fetched from the web to open the app", !outside.length, outside);
  const fb = {}; for (const m of ["app", "auth", "firestore"]) try { fb[m] = await import(new URL(`firebase/firebase-${m}.js`, location.href).href); } catch (e) { fb[m] = String(e); }
  t("B2", "Google's three database files load from inside the app", fb.app.initializeApp && fb.auth.initializeAuth && fb.auth.signInWithCredential && fb.firestore.runTransaction, Object.keys(fb).filter((k) => typeof fb[k] === "string").map((k) => fb[k]));

  // the clock's space
  const head = [...document.querySelectorAll("body *")].find((el) => el.offsetHeight && el.children.length === 0 && /^(Yum|Tum)$/.test(el.textContent.trim())) || $("#sync"), top = () => head.getBoundingClientRect().top;
  scrollTo(0, 0); await wait(100);
  // an Android phone with a web view older than 140 keeps the page out of that space by itself, and reports none
  const old = S.platform === "android" && +(/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1] < 140;
  t("C0", "the phone says how much space the clock takes", old ? clock === 0 : clock > 0, clock);
  t("C1", "the page's first line starts below the clock", top() >= clock, { clock, top: top() });
  const strip = getComputedStyle(document.body, "::before");
  t("C2", "scrolling text doesn't show behind the clock", clock === 0 || (strip.position === "fixed" && Math.round(parseFloat(strip.height)) === clock && strip.backgroundColor !== "rgba(0, 0, 0, 0)"), { clock, position: strip.position, height: strip.height, colour: strip.backgroundColor });
  $("#fab").click(); await until(() => $("#sheet")); await wait(400);
  const sr = $("#sheet").getBoundingClientRect();
  t("C3", "the Add sheet stays below the clock and reaches the foot", sr.top >= clock && Math.abs(sr.bottom - bottom()) < 2, { clock, top: sr.top, bottom: sr.bottom, screen: bottom() });
  if (phone) { // the real keyboard (on the iPhone app it's checked by eye: its tests have no real touches)
    const f = $("#sheet input[inputmode], #sheet input[type=number], #sheet input"), r = f.getBoundingClientRect(); await window.__touch([[r.left + r.width / 2, r.top + r.height / 2]]);
    const up = await until(async () => await phone("keyboard"), 4000); await wait(900);
    const s2 = $("#sheet").getBoundingClientRect(), f2 = f.getBoundingClientRect(), vv = visualViewport, foot = vv.offsetTop + vv.height;
    t("C5", "with the keyboard up the sheet is still below the clock, and the field is in view", up && s2.top >= clock && f2.top >= clock && f2.bottom <= foot + 1, { up, clock, sheet: s2.top, field: [f2.top, f2.bottom], foot, inner: innerHeight });
  }
  t("C4", "nothing scrolls sideways", document.documentElement.scrollWidth <= innerWidth, [document.documentElement.scrollWidth, innerWidth]);

  // Back (Android): from the app, not the browser's own way of hearing it
  if (phone) {
    if (await phone("keyboard")) { await phone("back"); await wait(500); }
    await phone("back"); t("D1", "Back closes the sheet", await until(() => !$("#sheet")), !!$("#sheet"));
    await wait(700); $('[data-tab="settings"]').click(); await wait(300);
    await phone("back"); await wait(900); // put away, not closed: the page goes on running, so it can say so itself
    const front = await phone("front"); t("D2", "with nothing open, Back puts the app away", front && front !== "io.github.zhuhy1994.yumtum", front);
    await phone("stay"); await wait(600);
    t("D3", "opening it again shows the same screen: it wasn't closed", (await phone("front")) === "io.github.zhuhy1994.yumtum" && $('[data-tab="settings"]').matches('[aria-current="page"],[aria-selected="true"],.on') && !!document.querySelector("#main"), [await phone("front"), $('[data-tab="settings"]').outerHTML.slice(0, 120)]);
  } else { const x = $("#sheet [data-act='close'], #sheet .x, #sheet .close"); if (x) x.click(); await until(() => !$("#sheet"), 1500); }

  // V15 (written before the code): waiting changes and a half-typed expense are in the app's own files, not in the page's storage, which reaches
  // the phone late and can be cleared. The answer comes when it's written: what's on the phone then is read back from the phone itself
  const files = async () => (await window.Capacitor.registerPlugin("Keep").all()).values;
  await S.keep.set("test-note", "é “kept”"); const f1 = await files(); await S.keep.remove("test-note"); const f2 = await files();
  t("F1", "what's kept is in the app's own files when it says so, and gone when removed", f1["test-note"] === "é “kept”" && !("test-note" in f2) && S.keep.get("test-note") === null, [f1["test-note"], "test-note" in f2]);
  let refused = ""; try { await S.keep.set("../out", "x"); } catch (e) { refused = String(e.message || e); } t("F2", "and nothing can be written outside that folder", /not a key/.test(refused), refused);
  localStorage.removeItem("yumtum-pending-v8"); localStorage.removeItem("yumtum-draft");
  if (!$("#sheet")) { $("#fab").click(); await until(() => $("#sheet")); } await wait(400); const amt = $("#f-amt"); amt.value = "6.21"; amt.dispatchEvent(new Event("input", { bubbles: true })); await wait(300);
  const f3 = await files(); t("F3", "a half-typed expense goes there, not to the page's storage", /6\.21/.test(f3["yumtum-draft"] || "") && !localStorage.getItem("yumtum-draft"), Object.keys(f3));
  $("#sheet").requestSubmit(); await until(() => !$("#sheet")); await until(() => /Added/.test($("#toastroot").textContent)); const f4 = await files();
  t("F4", "so does a saved one, by the time it says Added", "yumtum-pending-v8" in f4 && !localStorage.getItem("yumtum-pending-v8") && !("yumtum-draft" in f4), Object.keys(f4));
  await until(() => /Synced/.test($("#sync").textContent)); await wait(700); $('[data-tab="settings"]').click(); await wait(400);
  t("F5", "Settings says waiting changes are protected", /protected on this phone/.test(($("#keepline") || {}).textContent), ($("#keepline") || {}).textContent); $('[data-tab="log"]').click(); await wait(300);

  // sign-in: until the apps are registered with Google the shell says so, and never opens a web sign-in
  let code = ""; try { await S.googleToken(); } catch (e) { code = e.code; }
  t("E1", "Google sign-in says it isn't set up yet", code === "not-set-up", code);
  probe.remove();
  return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})()
