/* YumTum's iOS and Android apps (V15): what the page needs from the phone around it. native/build.mjs puts this at the top of
   the apps' pages; the website never has it. The page asks "is there a window.YumTumShell?" and otherwise stays the same. */
(() => {
  "use strict";
  const Cap = window.Capacitor;
  if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform()) return;
  const App = Cap.registerPlugin("App"), Files = Cap.registerPlugin("Keep"), SignIn = Cap.registerPlugin("SignIn"), platform = Cap.getPlatform(), inDemo = /\/demo\//.test(location.pathname);
  let hold = 0; // a second swipe right after one that closed something is an accident: until then it does nothing
  const backs = []; // who may answer Back, newest first; each says true if it closed something
  // What must outlast the page, in files of the app's own (KeepPlugin.java, KeepPlugin.swift). They're read once, when the page starts
  // (`ready`), and kept here too, so the page can look things up at once. `set` and `remove` answer when it's done on the phone.
  const kept = {}, done = {};
  // An answer from the phone can get lost when a page opens right after another (Android: 2 starts in 20 stayed on "Connecting…"). So what gets no
  // answer is asked again, sooner at first, until there is one. `ask` looks up what's current each time: a second try never writes an older value
  const sure = (ask) => new Promise((ok, no) => {
    let over = false, n = 0;
    const go = () => { if (over) return; n++; ask().then((r) => { over = true; ok(r); }, (e) => { over = true; no(e); }); setTimeout(go, Math.min(4000, 250 * 2 ** (n - 1))); };
    go();
  });
  const held = new Set(); // what's there couldn't be read, nor set aside: nothing is written over it
  const change = (key, value) => {
    if (keep.failed || held.has(key)) { if (value === undefined) delete kept[key]; else kept[key] = value; const no = Promise.reject({ name: "Unread", message: "what's there couldn't be read, so it isn't written over" }); no.catch(() => {}); return no; }
    if (done[key] && kept[key] === value) return done[key]; // nothing new to write
    if (value === undefined) delete kept[key]; else kept[key] = value;
    const p = (done[key] = sure(() => (key in kept ? Files.set({ key, value: kept[key] }) : Files.remove({ key })))); p.catch(() => { if (done[key] === p) delete done[key]; });
    return p;
  };
  const keep = { failed: false, unread: [], keys: () => Object.keys(kept), get: (key) => (key in kept ? kept[key] : null), set: (key, value) => change(key, String(value)), remove: (key) => change(key) };
  // What can't be read is asked for twice more, and then set aside under another name, exactly as it is: the page starts a new list and never
  // writes over the old one. `unread` names what was set aside now; one set aside earlier (…-unread-…) is read like any other, once it can be
  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms)), ASIDE = "-unread-";
  keep.ready = (async () => {
    let r = null;
    for (const ms of [0, 300, 900]) { if (ms) await pause(ms); try { r = await sure(() => Files.all()); if (!(r.unreadable || []).length) break; } catch (e) { r = null; } }
    if (!r) { keep.failed = true; return; }
    Object.entries(r.values || {}).forEach(([k, v]) => { if (!(k in kept)) kept[k] = v; });
    keep.still = (r.unreadable || []).filter((k) => k.includes(ASIDE)); // set aside earlier, and still unreadable
    for (const key of (r.unreadable || []).filter((k) => !k.includes(ASIDE))) {
      const to = key + ASIDE + Date.now().toString(36); keep.unread.push(key);
      try { await sure(() => Files.aside({ key, to })); } catch (e) { held.add(key); }
    }
  })();
  // Why Google sign-in didn't work, in one word for the page (signIn in web.js). The phones say it in their own ways, and some of them mislead:
  //   28444, "Developer console"   Android: Google doesn't know this app. It's our setup, not the person's connection
  //   16, "reauth failed"          Android calls it cancelled, though nobody cancelled. (A real cancel is 16 too: "Cancelled by user.")
  // With no Google account on the phone, Android opens Google's own screen for adding one (seen on Android 17)
  const why = (e) => {
    const said = String((e && e.message) || ""), code = String((e && e.code) || "failed");
    if (/28444|developer console|invalid_client|unauthorized_client/i.test(said)) return "not-set-up";
    if (/reauth/i.test(said)) return "unfinished";
    if (/network error|internet connection|offline|timed out|unreachable|could not connect/i.test(said)) return "offline";
    return code === "failed" || code === "unexpected" ? "unfinished" : code;
  };
  const leaveDemo = () => { location.href = "../index.html"; };
  window.YumTumShell = { platform, keep, onBack: (f) => backs.unshift(f), leaveDemo,
    // Google refuses to show its sign-in page inside an app, so the phone's own Google sign-in gives a token instead (SignInPlugin). The ids come from
    // native/google.json, once the two apps are registered in the Firebase project (native/README.md); until then it says "not-set-up"
    googleToken: async () => { try { return (await SignIn.google(/*GOOGLE_IDS*/{})).idToken; } catch (e) { throw { code: why(e) }; } },
    signedOut: () => SignIn.forget().catch(() => {}) };
  // iOS app: the page follows the phone's text size (Settings > Display & Brightness, or Accessibility), from as designed up to twice as large.
  // Apple's own body text says how large that is: 17 px as standard. (Android's web view enlarges the page's text by itself.)
  if (platform === "ios") {
    const root = document.documentElement, follow = () => {
      const p = root.appendChild(document.createElement("span")); p.style.cssText = "font:-apple-system-body;-webkit-text-size-adjust:none;position:absolute;visibility:hidden";
      const times = Math.min(2, Math.max(1, parseFloat(getComputedStyle(p).fontSize) / 17 || 1)); p.remove();
      root.style.setProperty("-webkit-text-size-adjust", `${Math.round(times * 100)}%`); dispatchEvent(new Event("resize")); // the page looks again (noteText in app.html)
    };
    follow(); document.addEventListener("visibilitychange", () => { if (!document.hidden) follow(); });
  }
  // Android app: Back goes to the app before the page. With nothing to close it leaves the demo, or puts YumTum away, still open.
  // iOS app: there's no Back; the demo has its own way out (demo.js).
  if (platform === "android") App.addListener("backButton", () => {
    if (backs.some((f) => f())) hold = Date.now() + 400;
    else if (Date.now() >= hold) inDemo ? leaveDemo() : App.minimizeApp();
  });
})();
