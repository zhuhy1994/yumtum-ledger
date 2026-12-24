/* YumTum's iOS and Android apps (V15): what the page needs from the phone around it. native/build.mjs puts this at the top of
   the apps' pages; the website never has it. The page asks "is there a window.YumTumShell?" and otherwise stays the same. */
(() => {
  "use strict";
  const Cap = window.Capacitor;
  if (!Cap || !Cap.isNativePlatform || !Cap.isNativePlatform()) return;
  const App = Cap.registerPlugin("App"), platform = Cap.getPlatform(), inDemo = /\/demo\//.test(location.pathname);
  let hold = 0; // a second swipe right after one that closed something is an accident: until then it does nothing
  const backs = []; // who may answer Back, newest first; each says true if it closed something
  const leaveDemo = () => { location.href = "../index.html"; };
  window.YumTumShell = { platform, onBack: (f) => backs.unshift(f), leaveDemo,
    // Google refuses to show its sign-in page inside an app, so the phone's own Google sign-in gives a token instead.
    // Not set up yet: it needs the two apps registered in the Firebase project (native/README.md)
    googleToken: async () => { throw { code: "not-set-up" }; } };
  // Android app: Back goes to the app before the page. With nothing to close it leaves the demo, or puts YumTum away, still open.
  // iOS app: there's no Back; the demo has its own way out (demo.js).
  if (platform === "android") App.addListener("backButton", () => {
    if (backs.some((f) => f())) hold = Date.now() + 400;
    else if (Date.now() >= hold) inDemo ? leaveDemo() : App.minimizeApp();
  });
})();
