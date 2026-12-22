/* In-memory stand-in for the artifact db and user capabilities (test only), following the 0.2.61 contract:
   get / set / update / delete / acquire, collection get + onSnapshot with docChanges, error callbacks, and identical
   snapshot objects for documents that didn't change. Test hooks on window.__fake:
     docs, writes, failNext (next N writes reject "unavailable"), latency (ms per call), hold() / release()
     (delay listener deliveries, e.g. a phone that just woke up), errs (snapshot error callbacks), push(path, body)
     (another device writes), me (this viewer's id; ?as=<id> in the URL sets it).
   A second device on the same store: window.__fake.device() returns another { db, user } pair whose writes
   reach this page's listeners and vice versa. */
(function () {
  // a frozen calendar day (the clock still ticks), so fixtures don't age: ?now=YYYY-MM-DD. Default seed: 20 Oct 2026; live seeds: 1 Nov 2026.
  const q0 = new URLSearchParams(location.search), Real = Date, skew = new Real((q0.get("now") || (q0.get("seed") ? "2026-11-01" : "2026-10-20")) + "T12:00:00").getTime() - Real.now();
  window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + skew); } static now() { return Real.now() + skew; } };
  const F = window.__fake = { docs: {}, writes: [], inflight: {}, maxInflight: {}, failNext: 0, latency: 15, listeners: [], errs: [], leases: {}, held: null, me: null };
  const qs = new URLSearchParams(location.search);
  F.me = qs.get("as") || "u_alex_test_id_0000000a";
  // ?seed=<file> loads another data set (e.g. a scale test copied into .audit/); ?noseed starts empty
  if (!qs.has("noseed")) { const x = new XMLHttpRequest(); x.open("GET", qs.get("seed") || "db-seed.json", false); x.send(); F.docs = JSON.parse(x.responseText); }
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const frozen = {}; // path -> last snapshot object (same object while the doc is unchanged)
  // the real db (Claude app) returns read-only data: frozen here too, so an in-place edit fails in tests as it does on a phone
  const deepFreeze = (o) => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };
  const snapDoc = (path) => {
    const d = F.docs[path], json = d ? JSON.stringify(d) : "";
    const prev = frozen[path];
    if (prev && prev._json === json) return prev;
    const s = Object.freeze({ id: path.split("/").pop(), exists: !!d, data: () => (d ? deepFreeze(JSON.parse(json)) : undefined), metadata: { fromCache: false, hasPendingWrites: false }, _json: json });
    frozen[path] = s; return s;
  };
  const deliver = (fn) => { if (F.held) F.held.push(fn); else setTimeout(fn, 0); };
  F.hold = () => { F.held = F.held || []; };
  F.release = () => { const q = F.held || []; F.held = null; q.forEach((fn) => setTimeout(fn, 0)); };
  const fire = (path) => F.listeners.filter((l) => (l.coll ? path.startsWith(l.path + "/") && path.split("/").length === l.path.split("/").length + 1 : l.path === path)).forEach((l) => deliver(l.fire));
  F.push = (path, body) => { if (body === null) delete F.docs[path]; else F.docs[path] = clone(body); fire(path); };
  const wait = () => new Promise((r) => setTimeout(r, F.latency));
  const begin = (path) => { F.inflight[path] = (F.inflight[path] || 0) + 1; F.maxInflight[path] = Math.max(F.maxInflight[path] || 0, F.inflight[path]); };
  const end = (path) => { F.inflight[path]--; };
  // a write to chosen documents fails (F.failSet = (path) => true): one bad document in the middle of a batch
  const failPath = (path) => { if (F.failSet && F.failSet(path)) throw { code: "unavailable", message: "simulated failure on " + path }; };
  const failMaybe = () => { if (F.failNext > 0) { F.failNext--; throw { code: "unavailable", message: "simulated outage" }; } };
  function makeDb(tag) {
    const docsIn = (path) => Object.keys(F.docs).filter((p) => p.startsWith(path + "/") && p.split("/").length === path.split("/").length + 1).sort();
    const db = {
      collection(path) {
        return {
          path,
          async get() { await wait(); failPath(path); const docs = docsIn(path).map(snapDoc); return { docs, size: docs.length, empty: !docs.length, docChanges: () => docs.map((doc, i) => ({ type: "added", doc, oldIndex: -1, newIndex: i })), metadata: {} }; },
          doc(id) { return db.doc(path + "/" + id); },
          onSnapshot(next, error) {
            let last = {};
            const f = () => {
              const docs = docsIn(path).map(snapDoc), now = {}, changes = [];
              docs.forEach((d, i) => { now[d.id] = d; if (!last[d.id]) changes.push({ type: "added", doc: d, oldIndex: -1, newIndex: i }); else if (last[d.id] !== d) changes.push({ type: "modified", doc: d, oldIndex: i, newIndex: i }); });
              Object.keys(last).forEach((id) => { if (!now[id]) changes.push({ type: "removed", doc: last[id], oldIndex: 0, newIndex: -1 }); });
              last = now;
              next({ docs, size: docs.length, empty: !docs.length, docChanges: () => changes, metadata: { fromCache: false, hasPendingWrites: false } });
            };
            const l = { path, coll: true, fire: f, tag }; F.listeners.push(l); if (error) F.errs.push(error); deliver(f);
            return () => { F.listeners = F.listeners.filter((x) => x !== l); };
          },
        };
      },
      doc(path) {
        return {
          path, id: path.split("/").pop(),
          onSnapshot(next, error) { const l = { path, fire: () => next(snapDoc(path)), tag }; F.listeners.push(l); if (error) F.errs.push(error); deliver(l.fire); return () => { F.listeners = F.listeners.filter((x) => x !== l); }; },
          async get() { await wait(); return snapDoc(path); },
          async set(body) {
            begin(path); await wait(); end(path); failMaybe(); failPath(path);
            if (JSON.stringify(body).length > 256 * 1024) throw { code: "invalid_argument", message: "document over 256 KiB" };
            F.docs[path] = clone(body); F.writes.push({ path, body: clone(body), op: "set", tag }); fire(path);
          },
          async update(body) {
            begin(path); await wait(); end(path); failMaybe();
            if (!F.docs[path]) throw { code: "invalid_argument", message: "update needs an existing document" };
            const merge = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k] && typeof a[k] === "object" && !Array.isArray(a[k])) merge(a[k], b[k]); else a[k] = clone(b[k]); } };
            merge(F.docs[path], body); F.writes.push({ path, body: clone(body), op: "update", tag }); fire(path);
          },
          async delete() { await wait(); failMaybe(); failPath(path); delete F.docs[path]; F.writes.push({ path, op: "delete", tag }); fire(path); },
          async acquire({ holder, ttlMs }) {
            await wait();
            const now = Date.now(), L = F.leases[path];
            if (L && L.until > now && L.holder !== holder) return { acquired: false, expiresAt: new Date(L.until).toISOString() };
            F.leases[path] = { holder, until: now + Math.max(1000, Math.min(600000, ttlMs || 30000)) };
            return { acquired: true, holder, expiresAt: new Date(F.leases[path].until).toISOString(), version: 1 };
          },
          collection(sub) { return db.collection(path + "/" + sub); },
        };
      },
    };
    return db;
  }
  const makeUser = (id) => ({ id: async () => id, me: async () => ({ id, name: "", avatarUrl: "", color: "#888", email: null, isOwner: true, canEdit: true }),
    isOwner: async () => true, canEdit: async () => true, can: async () => true,
    profiles: async (ids) => Object.fromEntries([].concat(ids).map((x) => [x, { id: x, name: x === "u_alex_test_id_0000000a" ? "Alex" : x.startsWith("u_sam") ? "Sam" : "", avatarUrl: "", color: "#888", email: null, isMe: x === id, guest: false }])) });
  const mainDb = makeDb("main");
  F.device = (id = "u_sam_test_id_00000000b") => ({ db: makeDb(id), user: makeUser(id) });
  window.claude = { use: async (name) => (name === "db" ? mainDb : name === "user" ? makeUser(F.me) : null) };
})();
