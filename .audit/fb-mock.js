/* A stand-in for the Firebase web SDK (app, auth, firestore) for the web tests (V13), in memory, with the same calls
   web.js makes and the same answer the security rules give: only the two member emails can read or write.
   ?seed=<file> loads the data (as fake-db.js), ?now=YYYY-MM-DD freezes the calendar day, ?fbuser=alex|sam|stranger
   picks who the Google sign-in returns. window.__fbMock: { app, auth, firestore, M } where M holds docs, reads, writes. */
(() => {
  const q0 = new URLSearchParams(location.search), Real = Date, skew = new Real((q0.get("now") || "2026-11-13") + "T12:00:00").getTime() - Real.now();
  window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + skew); } static now() { return Real.now() + skew; } };
  window.__realLS = window.localStorage; // the page's own browser storage, before anything can swap it
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const EMAILS = { alex: "alex@example.com", sam: "sam@example.com", stranger: "curious.person@example.com" };
  // V14.4: ?fbkeep=yes | no | held: what the browser says when the app asks it to protect this site's storage (held: it already does)
  const keep = { asked: 0, before: null, says: q0.get("fbkeep") };
  if (keep.says) Object.defineProperty(navigator, "storage", { configurable: true, value: { persisted: async () => keep.says === "held", persist: async () => { keep.asked++; keep.before = keep.before || [...M.reads]; return keep.says === "yes"; } } });
  const M = { docs: {}, reads: [], denied: [], writes: [], members: [EMAILS.alex, EMAILS.sam], user: null, listeners: [], failPaths: null, keep, latency: +(q0.get("fblatency") || 10) };
  // ?fbfail=offline | refused | invalid: saves to months fail that way (to try the sync pill by hand; reload without it to recover)
  const FAIL = { offline: true, refused: "permission-denied", invalid: "invalid-argument" }[q0.get("fbfail")];
  if (FAIL) M.failPaths = (p, w) => (w && p.startsWith("months/") ? FAIL : null);
  // V14: ?fbfail=people: the account list can't be reached (the offline card); ?fbsignin=fail: Google sign-in errors (the failed card)
  if (q0.get("fbfail") === "people") M.failPaths = (p) => p === "config/people";
  if (window.__fbSeed) M.docs = window.__fbSeed; // V15: in the apps the data is in the page (an iPhone app can't fetch its own files this way)
  else if (q0.get("seed")) { const x = new XMLHttpRequest(); x.open("GET", q0.get("seed"), false); x.send(); M.docs = JSON.parse(x.responseText); }
  M.docs["config/people"] = { map: { [EMAILS.alex]: { id: "u_alex_sample_0000000000", name: "Alex" }, [EMAILS.sam]: { id: "u_sam_sample_00000000000", name: "Sam" } } };
  const wait = () => new Promise((r) => setTimeout(r, M.latency));
  const err = (code, msg) => Object.assign(new Error(msg || code), { code });
  const check = (path, write) => {
    const fail = M.failPaths && M.failPaths(path, write); // true: an outage; a string: that error code (e.g. permission-denied)
    if (fail) throw err(typeof fail === "string" ? fail : "unavailable", "simulated " + (typeof fail === "string" ? fail : "outage"));
    if (!M.user || !M.members.includes(M.user.email) || !M.user.emailVerified) { M.denied.push({ path, write }); throw err("permission-denied", "Missing or insufficient permissions."); }
    (write ? M.writes : M.reads).push(path);
  };
  const snap = (path) => ({ id: path.split("/").pop(), exists: () => !!M.docs[path], data: () => clone(M.docs[path]), metadata: { hasPendingWrites: false, fromCache: false } });
  const inColl = (c) => Object.keys(M.docs).filter((p) => p.startsWith(c + "/") && p.split("/").length === c.split("/").length + 1).sort();
  const fire = (path) => M.listeners.filter((l) => (l.coll ? path.startsWith(l.path + "/") : l.path === path)).forEach((l) => setTimeout(l.run, 0));
  const firestore = {
    initializeFirestore: () => ({}), getFirestore: () => ({}),
    doc: (db, path) => ({ path, id: path.split("/").pop() }),
    collection: (db, path) => ({ path, coll: true }),
    async getDoc(ref) { await wait(); check(ref.path); return snap(ref.path); },
    async setDoc(ref, body) { await wait(); check(ref.path, true); if (JSON.stringify(body).includes("undefined")) {} M.docs[ref.path] = clone(body); fire(ref.path); },
    async deleteDoc(ref) { await wait(); check(ref.path, true); delete M.docs[ref.path]; fire(ref.path); },
    async getDocs(ref) { await wait(); check(ref.path); const docs = inColl(ref.path).map(snap); return { docs, size: docs.length, empty: !docs.length, docChanges: () => docs.map((d) => ({ type: "added", doc: d })) }; },
    onSnapshot(ref, next, error) {
      let last = {}, off = false;
      const run = () => { if (off) return; try { check(ref.path); } catch (e) { if (error) error(e); return; }
        if (!ref.coll) { next(snap(ref.path)); return; }
        const now = {}, changes = []; inColl(ref.path).forEach((p) => { const j = JSON.stringify(M.docs[p]); now[p] = j; if (!(p in last)) changes.push({ type: "added", doc: snap(p) }); else if (last[p] !== j) changes.push({ type: "modified", doc: snap(p) }); });
        Object.keys(last).forEach((p) => { if (!(p in now)) changes.push({ type: "removed", doc: { id: p.split("/").pop(), exists: () => false, data: () => undefined } }); });
        last = now; next({ docs: inColl(ref.path).map(snap), size: changes.length, empty: false, docChanges: () => changes }); };
      const l = { path: ref.path, coll: !!ref.coll, run }; M.listeners.push(l); setTimeout(run, 0);
      return () => { off = true; M.listeners = M.listeners.filter((x) => x !== l); };
    },
    // as Firestore does: writes are held until fn ends; if a document read in it changed meanwhile, fn runs again (5 tries).
    // M.beforeCommit(paths), if set, runs just before the commit (a test's way to land the other phone's write in between).
    async runTransaction(db, fn) {
      for (let attempt = 1; ; attempt++) {
        await wait();
        const seen = {}, sets = [];
        const out = await fn({ get: async (ref) => { check(ref.path); seen[ref.path] = JSON.stringify(M.docs[ref.path]); return snap(ref.path); }, set: (ref, body) => { sets.push([ref.path, clone(body)]); } });
        if (M.beforeCommit) await M.beforeCommit(sets.map(([p]) => p));
        M.txs = (M.txs || 0) + 1;
        if (Object.keys(seen).some((p) => JSON.stringify(M.docs[p]) !== seen[p])) { M.txRetries = (M.txRetries || 0) + 1; if (attempt < 5) continue; throw err("aborted", "transaction contention"); }
        sets.forEach(([p]) => check(p, true));
        sets.forEach(([p, b]) => { M.docs[p] = b; fire(p); });
        return out;
      }
    },
  };
  const authObj = { currentUser: null }, watchers = [];
  const setUser = (u) => { M.user = u; authObj.currentUser = u; watchers.forEach((cb) => setTimeout(() => cb(u), 0)); };
  const who = q0.get("fbuser");
  if (q0.has("signedin") && EMAILS[who]) { try { window.localStorage.setItem("yumtum-member", "1"); } catch (e) {} /* this phone was in the ledger before */ M.user = { uid: "uid-" + who, email: EMAILS[who], emailVerified: true, displayName: who }; authObj.currentUser = M.user; }
  const auth = {
    getAuth: () => authObj, initializeAuth: () => authObj, browserLocalPersistence: {}, indexedDBLocalPersistence: {}, browserPopupRedirectResolver: {},
    GoogleAuthProvider: class { setCustomParameters() {} static credential(idToken) { return { idToken }; } },
    async signInWithCredential(a, c) { M.credential = c; return this.signInWithPopup(); }, // V15: the apps' way in
    onAuthStateChanged(a, cb) { watchers.push(cb); setTimeout(() => cb(M.user), 0); return () => {}; },
    async signInWithPopup() { await wait(); if (q0.get("fbsignin") === "fail" && !M.signinFailed) { M.signinFailed = true; throw err("auth/internal-error"); } if (!who || !EMAILS[who]) throw err("auth/popup-closed-by-user"); setUser({ uid: "uid-" + who, email: EMAILS[who], emailVerified: true, displayName: who }); return { user: M.user }; },
    async signInWithRedirect() { return this.signInWithPopup(); }, async getRedirectResult() { return null; },
    async signOut() { setUser(null); },
  };
  window.__fbMock = { app: { initializeApp: () => ({}) }, auth, firestore, M, EMAILS };
})();
