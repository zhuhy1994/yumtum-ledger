// V15 (written before the change; the PM and the tech-lead reviewer, 24 Dec): when the phone's Google sign-in doesn't work, the app says what's wrong. It
// blamed the connection for everything. Runs on the Mac, on .audit/index-app.html: the app's page with a pretend phone (.audit/fake-native.js).
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(30); } return false; };
  let F, D; const $ = (s) => D.querySelector(s), gate = () => (($("#gate") || {}).innerText || "").replace(/\s+/g, " ");
  const tap = async (sign, why = "", phone = "android") => { // a signed-out visitor taps Sign in with Google, and the phone answers this
    if (F) F.remove(); F = document.createElement("iframe"); F.style.cssText = "position:fixed;inset:0;width:390px;height:800px;border:0;z-index:99;background:#fff"; F.src = "index-app.html?" + new URLSearchParams({ web: "1", now: "2026-11-13", sign, why, phone }); document.body.appendChild(F);
    await until(() => F.contentDocument && F.contentDocument.querySelector('#gate [data-g="signin"]')); D = F.contentDocument; await wait(150); const first = gate(); $('[data-g="signin"]').click(); await wait(500); return { first, now: gate() };
  };
  localStorage.removeItem("yumtum-member");
  const CONNECTION = /connection/i, NOT = /isn.t set up in this app yet/, AGAIN = '[data-g="signin"]';

  let r = await tap("cancelled"); t("A1", "changed your mind: the welcome page again, with nothing said", r.now === r.first, r.now);
  r = await tap("cancelled", "[16] Cancelled by user."); t("A2", "the same in Android's real words (heard on Android 17)", r.now === r.first, r.now);
  r = await tap("not-set-up"); t("B1", "not set up: it says so", NOT.test(r.now) && !CONNECTION.test(r.now), r.now);
  r = await tap("failed", "[28444] Developer console is not set up correctly."); t("B2", "Android: the app isn't registered with Google. That's setup, not the connection", NOT.test(r.now) && !CONNECTION.test(r.now), r.now);
  r = await tap("failed", "invalid_client", "ios"); t("B3", "iOS: Google doesn't know the app. The same", NOT.test(r.now) && !CONNECTION.test(r.now), r.now);
  t("B4", "the demo is still there to try", !!$('#gate [data-g="try"]'));
  r = await tap("no-account", "No credentials available"); t("C1", "no Google account on the phone: it says to add one, and offers to try again", /no Google account on this phone/i.test(r.now) && /settings/i.test(r.now) && !CONNECTION.test(r.now) && !!$(AGAIN), r.now);
  r = await tap("cancelled", "[16] Account reauth failed."); t("D1", "Google gave up by itself, though nobody cancelled: it doesn't go back without a word", /didn.t finish/i.test(r.now) && !CONNECTION.test(r.now) && !!$(AGAIN), r.now);
  r = await tap("failed", "something new"); t("D2", "anything else: it didn't finish, try again", /didn.t finish/i.test(r.now) && !CONNECTION.test(r.now) && !!$(AGAIN), r.now);
  r = await tap("failed", "The Internet connection appears to be offline.", "ios"); t("E1", "no connection: that is when it says so", CONNECTION.test(r.now) && !!$(AGAIN), r.now);
  r = await tap("failed", "A network error (such as timeout, interrupted connection or unreachable host) has occurred."); t("E2", "Android's words for it too", CONNECTION.test(r.now), r.now);
  F.remove(); return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})();
