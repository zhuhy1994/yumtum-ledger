/* The tests' pretend phone, so what only the apps do can be tested on the Mac (V15): build.mjs puts it in front of the real native/shell.js in
   .audit/index-app.html. Its "files" are in localStorage, so they outlast the page. A file that can't be read is { broken: "what's in it" }.
     ?files=mended     broken files can be read again        ?files=nofolder   nothing can be read at all
     ?files=nowrite    nothing can be written                ?files=silent     a write never answers
     ?sign=<code>&why=<words>   what the phone's Google sign-in answers with     ?phone=ios   an iPhone */
(() => {
  "use strict";
  const q = new URLSearchParams(location.search), how = q.get("files") || "", KEY = "fake-phone-files", never = () => new Promise(() => {});
  const read = () => JSON.parse(localStorage.getItem(KEY) || "{}"), write = (f) => localStorage.setItem(KEY, JSON.stringify(f));
  const N = (window.__native = { overwrote: [], files: read, put: write, asked: 0 }), broken = (v) => v && typeof v === "object";
  const Keep = {
    all: async () => {
      N.asked++; if (how === "nofolder") throw { message: "couldn't read" };
      const values = {}, unreadable = []; Object.entries(read()).forEach(([k, v]) => { if (!broken(v)) values[k] = v; else if (how === "mended") values[k] = v.broken; else unreadable.push(k); });
      return { values, unreadable };
    },
    set: async ({ key, value }) => { if (how === "nowrite") throw { message: "couldn't write" }; const f = read(); if (broken(f[key])) N.overwrote.push(key); f[key] = value; write(f); if (how === "silent") return never(); },
    remove: async ({ key }) => { const f = read(); if (broken(f[key])) N.overwrote.push(key); delete f[key]; write(f); },
    aside: async ({ key, to }) => { const f = read(); if (!(key in f)) return; f[to] = f[key]; delete f[key]; write(f); },
  };
  const App = { addListener: async () => ({ remove() {} }), minimizeApp: async () => {} }, SignIn = { google: async () => { throw { code: q.get("sign") || "not-set-up", message: q.get("why") || "" }; }, forget: async () => {} };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => q.get("phone") || "android", registerPlugin: (n) => ({ Keep, App, SignIn })[n] };
})();
