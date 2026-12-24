/* The demo, so anyone can try YumTum without an account: the whole app on a pretend database kept in this browser (localStorage), seeded once with made-up
   spending (Both, Alex and Sam; made-up places). No Firebase, no sign-in, nothing leaves the browser, and none of the
   real ledger is in it. It gives the page the same window.claude.use("db" | "user") as the Claude app and web.js, so the
   app code is unchanged. Open it in two tabs and they behave like two phones (each sees the other's saves).
   Served at /demo/ on the real site (public/demo/, built by build.mjs). It never loads Firebase, and everything it
   keeps in this browser goes under its own key prefix, so it can't touch the owners' saved state on the same address.
   Tests: tests/demo.test.js. */
(() => {
  "use strict";
  if (window.claude) return;
  // this page's storage: the browser's, with every key under "yumtum-demo:" (the app's own keys, yumtum-view,
  // yumtum-pending-v8 and the rest, then never meet the owners' copies at this address); clear() removes only these
  const PREFIX = "yumtum-demo:", real = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const mine = () => { const out = []; try { for (let i = 0; i < real.length; i++) { const k = real.key(i); if (k && k.startsWith(PREFIX)) out.push(k); } } catch (e) {} return out; };
  const store = {
    getItem: (k) => { try { return real.getItem(PREFIX + k); } catch (e) { return null; } },
    setItem: (k, v) => real.setItem(PREFIX + k, String(v)), // a full storage throws, as the app expects
    removeItem: (k) => { try { real.removeItem(PREFIX + k); } catch (e) {} },
    clear: () => mine().forEach((k) => { try { real.removeItem(k); } catch (e) {} }),
    key: (i) => { const k = mine()[i]; return k ? k.slice(PREFIX.length) : null; },
    get length() { return mine().length; },
  };
  try { Object.defineProperty(window, "localStorage", { value: store, configurable: true }); } catch (e) {}
  const KEY = "yumtum-demo-db-v1";
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const read = () => { try { return JSON.parse(store.getItem(KEY) || "null"); } catch (e) { return null; } };
  let docs = read();
  const subs = [];
  const fire = (p) => subs.filter((s) => (s.coll ? p == null || p.startsWith(s.path + "/") : p == null || s.path === p)).forEach((s) => setTimeout(s.run, 0));
  const save = () => {
    try { store.setItem(KEY, JSON.stringify(docs)); }
    catch (e) { throw { code: "quota_exceeded", message: "this browser's storage is full" }; }
  };
  // another tab saved: take its copy (the "other phone")
  addEventListener("storage", (ev) => { if (ev.key === PREFIX + KEY && ev.newValue) { try { docs = JSON.parse(ev.newValue); fire(null); } catch (e) {} } });

  /* ---------- the made-up ledger: the month on screen and the two before it, up to today ---------- */
  function seed() {
    const C = window.LedgerCore, types = C.DEFAULT_TYPES;
    let r = 20261215; const rnd = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648), pick = (a) => a[Math.floor(rnd() * a.length)];
    const pad = (n) => String(n).padStart(2, "0"), iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const who = ["both", "both", "both", "alex", "sam"];
    const place = { breakfast: ["", "", "Sunrise Cafe", "Toast Corner"], lunch: ["Hawker Corner", "Noodle Bar", "Green Bowl", "Dim Sum House", "Curry Leaf", ""],
      dinner: ["Sushi Go", "Pasta Place", "Hotpot Hub", "Satay Street", "Taco Town", "", ""], coffee: ["Corner Kopi", "Daily Grind", "Bean There"],
      tea: ["Bubble Lab", "Leafy Tea"], bakery: ["Bread Basket", "Bun Factory"], desserts: ["Ice Cream Hut", "Sweet Spot"], bites: ["Snack Stop", ""] };
    const today = new Date(), start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
    if (iso(start) < "2026-06-01") start.setTime(new Date(2026, 5, 1).getTime()); // the app's ledger starts in June 2026
    const months = {}, budgets = {}, weeks = [], u = new Date().toISOString();
    let n = 0;
    const add = (d, e) => { const ym = d.slice(0, 7), list = (months[ym] = months[ym] || []);
      list.push({ id: "demo" + ++n, d, w: pick(who), o: list.filter((x) => x.d === d).length + 1, u, by: "demo-you", vt: null, ...e }); };
    const fnb = (d, t, pl, a, sub) => add(d, { c: "fnb", t, ...(pl ? { pl } : {}), ...(sub ? { sub } : {}), n: C.entryName(t, pl, sub, types), a, ...(rnd() < 0.12 ? { pay: "credit" } : {}) });
    // a made-up trip in the first month: three blocked days, their travel spending kept on the first day
    const trip = { from: iso(new Date(start.getFullYear(), start.getMonth(), 17)), to: iso(new Date(start.getFullYear(), start.getMonth(), 19)) };
    for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      const day = iso(d); budgets[day.slice(0, 7)] = 1500;
      if (day >= trip.from && day <= trip.to) continue;
      if (rnd() < 0.7) fnb(day, "breakfast", pick(place.breakfast), +(3 + rnd() * 5).toFixed(2));
      if (rnd() < 0.6) { const s = rnd() < 0.65 ? "coffee" : "tea"; fnb(day, "drinks", pick(place[s]), +(2.5 + rnd() * 5).toFixed(2), s); }
      fnb(day, "lunch", pick(place.lunch), +(5 + rnd() * 12).toFixed(2));
      if (rnd() < 0.8) fnb(day, "dinner", pick(place.dinner), +(8 + rnd() * 32).toFixed(2));
      if (rnd() < 0.25) { const t = pick(["bakery", "desserts", "bites"]); fnb(day, t, pick(place[t]), +(2 + rnd() * 6).toFixed(2)); }
      if (d.getDay() === 0 && rnd() < 0.8) add(day, { c: "grocery", n: pick(["Fresh Mart", "Green Grocer", "Corner Shop"]), a: +(30 + rnd() * 60).toFixed(2) });
      if (d.getDay() === 6 && rnd() < 0.5) add(day, { c: "social", n: pick(["Birthday dinner", "Board games night", "Picnic"]), a: +(20 + rnd() * 40).toFixed(2) });
      if (rnd() < 0.05) add(day, { c: "other", n: pick(["Gift", "Movie tickets", "Flowers"]), a: +(10 + rnd() * 30).toFixed(2) });
    }
    add(trip.from, { c: "travel", n: "Train tickets", a: 186.4, w: "both" });
    add(trip.from, { c: "travel", n: "Hotel", a: 342, w: "both" });
    // weeks: Monday to Sunday, every week so far (a week can run into the next month, as in the real ledger)
    const mon = new Date(start); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], per = {};
    for (let w = 1; mon <= today; w++, mon.setDate(mon.getDate() + 7)) {
      const days = []; for (let i = 0; i < 7; i++) { const x = new Date(mon); x.setDate(x.getDate() + i); const k = iso(x); if (k >= iso(start) && !(k >= trip.from && k <= trip.to)) days.push(k); }
      if (!days.length) continue;
      const th = new Date(mon); th.setDate(th.getDate() + 3); // named by the month most of its days are in (its Thursday): "December Week 1" for 30 Nov – 6 Dec
      const m = iso(th).slice(0, 7); per[m] = (per[m] || 0) + 1;
      weeks.push({ id: "wk" + w, name: `${MONTHS[+m.slice(5) - 1]} Week ${per[m]}`, days });
    }
    const out = {
      "config/settings": { schema: C.SCHEMA, budgets, blocked: [{ from: trip.from, to: trip.to, allow: [] }],
        people: [{ id: "both", name: "Both" }, { id: "alex", name: "Alex" }, { id: "sam", name: "Sam" }],
        categories: [{ id: "fnb", name: "F&B", color: "c6", excluded: false, weekly: false }, { id: "grocery", name: "Supermarket", color: "c2", excluded: false, weekly: true },
          { id: "social", name: "Gathering", color: "c3", excluded: true, weekly: true }, { id: "travel", name: "Travel", color: "c4", excluded: true, kind: "blocked", weekly: false },
          { id: "other", name: "Others", color: "c5", excluded: true, weekly: false }],
        vouchers: [{ id: "vdemo1", name: "Gift card", total: 100, created: iso(start), spent: [] }] },
      "config/weeks": { list: weeks },
    };
    Object.entries(months).forEach(([ym, entries]) => { out["months/" + ym] = { schema: C.SCHEMA, entries }; });
    return out;
  }

  /* ---------- the db, in the shape of the Claude app's (doc/collection, get/set/delete/onSnapshot/acquire) ---------- */
  const snap = (p) => ({ id: p.split("/").pop(), exists: p in docs, data: () => clone(docs[p]) });
  const inColl = (c) => Object.keys(docs).filter((p) => p.startsWith(c + "/") && p.split("/").length === 2).sort();
  const db = {
    doc(path) { return { path, id: path.split("/").pop(),
      async get() { await tick(); return snap(path); },
      async set(b) { await tick(); const was = docs[path]; docs[path] = clone(b); try { save(); } catch (e) { if (was === undefined) delete docs[path]; else docs[path] = was; throw e; } fire(path); },
      async delete() { await tick(); delete docs[path]; save(); fire(path); },
      async transact(make) { await tick(); const b = await make(snap(path)); await this.set(b); return b; },
      onSnapshot(next) { const s = { path, run: () => next(snap(path)) }; subs.push(s); setTimeout(s.run, 0); return () => subs.splice(subs.indexOf(s), 1); },
      async acquire({ holder }) { return { acquired: true, holder, expiresAt: new Date(Date.now() + 10000).toISOString() }; } }; },
    collection(path) { return { path,
      async get() { await tick(); const d = inColl(path).map(snap); return { docs: d, size: d.length, empty: !d.length }; },
      onSnapshot(next) { let last = {}; const s = { path, coll: true, run: () => { const now = {}, ch = [];
        inColl(path).forEach((p) => { const j = JSON.stringify(docs[p]); now[p] = j; if (!(p in last)) ch.push({ type: "added", doc: snap(p) }); else if (last[p] !== j) ch.push({ type: "modified", doc: snap(p) }); });
        Object.keys(last).forEach((p) => { if (!(p in now)) ch.push({ type: "removed", doc: snap(p) }); }); last = now; next({ docs: inColl(path).map(snap), docChanges: () => ch }); } };
        subs.push(s); setTimeout(s.run, 0); return () => subs.splice(subs.indexOf(s), 1); } }; },
  };
  const user = { id: async () => "demo-you", profiles: async () => ({}) };

  /* ---------- start: the made-up ledger the first time, then whatever this browser kept ---------- */
  const W = (window.YumTumDemo = {
    reset() { store.clear(); location.reload(); }, // only the demo's own keys
  });
  let ready; const whenReady = new Promise((r) => (ready = r));
  // who made it: under the version at the foot of the demo's Settings, in its style (the owner's words). Not in the bar above, and not on
  // Log or Summary, where the tab bar floats over the foot. The link's own padding makes it 44 high to tap without moving the lines apart
  const CODE = "https://github.com/zhuhy1994/yumtum-ledger"; // the public code
  const credit = `<div class="credit"><p class="muted">Designed by Huaying, built with Claude.</p><p class="muted">© 2026 Huaying&nbsp;· <a href="${CODE}/blob/main/LICENSE" target="_blank" rel="noopener">PolyForm Noncommercial</a></p></div>`;
  window.claude = { credit, use: (name) => whenReady.then(() => (name === "db" ? db : name === "user" ? user : null)) };
  const css = `.credit p{margin:4px 0 0;text-align:center;font-size:13px;line-height:1.4;text-wrap:balance}
.credit a{display:inline-block;color:inherit;text-decoration:underline;text-underline-offset:2px;padding:13px 0;margin:-13px 0}
body{margin-inline:0;padding-inline:24px} /* the same 24 as in the app (8 + 16), in one piece: the page clips what's drawn past its box, and the bar goes to the sides */
#demo-bar{position:relative;z-index:14;display:grid;gap:6px;margin:-8px -24px 0;padding:8px 16px 10px;background:var(--accent,#1f7a4d);color:var(--accent-ink,#fff);font-size:13px;line-height:1.3}
#demo-bar .demo-row{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 8px}
#demo-bar :is(a,button){display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;font-weight:600;text-decoration:none;white-space:nowrap}`;
  addEventListener("DOMContentLoaded", () => {
    if (!docs) { docs = seed(); try { save(); } catch (e) {} }
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const bar = document.createElement("div"); bar.id = "demo-bar"; bar.setAttribute("role", "status");
    // two rows at every width: what this is; then the code, as on the welcome page, and Start over. It scrolls away with the page: the label
    // beside the name goes on saying where changes are kept
    bar.innerHTML = `<span>Demo · sample data, kept in this browser</span><div class="demo-row"><a href="${CODE}" target="_blank" rel="noopener">See the code on GitHub</a><button type="button" id="demo-reset">Start over</button></div>`;
    document.body.insertBefore(bar, document.body.firstChild);
    if (window.YumTumShell) { // Apps: there's no browser Back, so the demo has its own way out
      const out = document.createElement("button"); out.type = "button"; out.id = "demo-out"; out.textContent = "Close demo"; out.onclick = () => YumTumShell.leaveDemo(); bar.querySelector(".demo-row").appendChild(out);
      bar.querySelector("span").textContent = "Demo · sample data, kept in this app";
      bar.style.marginTop = "calc(-8px - env(safe-area-inset-top,0px))"; bar.style.paddingTop = "calc(8px + env(safe-area-inset-top,0px))"; // it fills the space behind the clock (8px: the page's own margin)
    }
    bar.querySelector("#demo-reset").onclick = () => { if (confirm("Start over with fresh made-up data? What you added here is removed.")) W.reset(); };
    ready();
  });
})();
