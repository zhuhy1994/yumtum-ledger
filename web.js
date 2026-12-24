/* Signing in, and the database: Google sign-in first, then the shared ledger on Firestore.
   Why it's a file of its own: app.html only knows window.claude.use("db") and use("user"), the two things the Claude app gave it when YumTum
   began there. This file gives it the same two on the website and in the apps, and demo.js does in the demo, so the page is the same everywhere.
   (Inside the Claude app it does nothing.) What a visitor meets:
   - the two members sign in with Google: the shared ledger on Firestore. The security rules (firestore.rules) are the lock;
     this file only asks. Each person keeps the id their entries already carry (config/people maps email to id).
   - Any other Google account: "This YumTum is private", with nothing read.
   - Anyone: "Try the demo" opens /demo/ (demo.js), a page of its own that never loads Firebase;
     "View screenshots" shows the demo in a full-screen gallery; "See the code on GitHub" opens the public repo.
   Apps: the same, with native/shell.js in front: SHELL below. What differs between the phones is listed in app.html ("iOS and Android").
   Tests: tests/web.test.js on .audit/index-web.html and .audit/site/ (.audit/fb-mock.js stands in for Firebase). */
(() => {
  "use strict";
  const q = new URLSearchParams(location.search), host = location.hostname;
  const hosted = /*HOSTED*/false;
  if (window.claude || !(hosted || q.has("web"))) return;
  const CFG = /*FIREBASE_CONFIG*/null, SDK = "/*FIREBASE_SDK*/", SHELL = window.YumTumShell || null; // SDK: where Firebase's files are. Apps: inside the app; SHELL is native/shell.js
  let entered = false; // in the ledger or the demo: the gate is done
  const REMEMBER = "yumtum-member", ls = window.localStorage; // the real storage (the demo swaps it later)
  const remembered = (() => { try { return ls.getItem(REMEMBER) === "1"; } catch (e) { return false; } })();
  const remember = (on) => { try { on ? ls.setItem(REMEMBER, "1") : ls.removeItem(REMEMBER); } catch (e) {} };
  let ready; const whenReady = new Promise((r) => (ready = r));
  window.claude = { use: (name) => whenReady.then((x) => x[name] || null) };
  const W = (window.YumTumWeb = { email: null, demo: false, signOut: () => {} });

  /* ---------- the gate ---------- */
  const REPO = "github.com/zhuhy1994/yumtum-ledger"; // the public code, shown as written here
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const css = `#gate{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;align-items:center;padding:24px 16px calc(20px + env(safe-area-inset-bottom,0px));background:var(--bg,#f6f5f1);overflow-y:auto}
#gate[hidden]{display:none}
#gate:focus{outline:none}
#gate::before,#gate::after{content:"";margin:auto} /* centred, and on a short screen the top can still be scrolled to */
#gate .gfoot{width:100%;max-width:330px;margin:22px 0 0;text-align:center;font-size:13px;line-height:1.5;color:var(--ink-2,#5f6862)}
#gate .gfoot p{margin:0;font-size:inherit;line-height:inherit;color:inherit} /* not the card's 15 px #gate p */
#gate .gfoot p+p{margin-top:6px}
#gate .gfoot hr{width:40px;border:0;border-top:1px solid var(--line-2,#d4d8d4);margin:0 auto 10px}
#gate .gfoot .c{font-size:13px;letter-spacing:.04em;font-variant-caps:small-caps;font-weight:600;color:var(--ink,#1a1a1a);margin-bottom:6px}
#gate .gcard{width:100%;max-width:380px;background:var(--surface,#fff);border-radius:24px;padding:28px 22px;box-shadow:var(--lift,0 8px 30px rgba(0,0,0,.08));text-align:center}
#gate .glogo{display:block;width:64px;height:64px;margin:0 auto 12px}
#gate .glogo .bg{fill:#1E7A4C}
#gate .glogo .ln{fill:none;stroke:#fff;stroke-width:28}
#gate .glogo .eye{fill:#fff}
@media (prefers-color-scheme:dark){ :root:not([data-theme="light"]) #gate .glogo .bg{fill:#000;stroke:rgba(255,255,255,.14);stroke-width:6} :root:not([data-theme="light"]) #gate .glogo .ln{stroke:#1E7A4C} :root:not([data-theme="light"]) #gate .glogo .eye{fill:#1E7A4C} }
:root[data-theme="dark"] #gate .glogo .bg{fill:#000;stroke:rgba(255,255,255,.14);stroke-width:6}
:root[data-theme="dark"] #gate .glogo .ln{stroke:#1E7A4C}
:root[data-theme="dark"] #gate .glogo .eye{fill:#1E7A4C}
#gate h1{margin:0 0 6px;font-size:30px;font-weight:700;letter-spacing:-.01em;color:var(--ink,#1a1a1a)}
#gate h1 span{color:var(--accent,#1f7a4d)}
#gate p{margin:0 0 18px;color:var(--ink-2,#555);font-size:15px;line-height:1.45;text-wrap:balance}
#gate .gbtns{display:flex;flex-direction:column;gap:10px}
#gate .gbtns .btn{display:flex;align-items:center;min-height:48px;width:100%;justify-content:center;font-size:16px;text-decoration:none;box-sizing:border-box}
#gate .gbtns .btn.gquiet{background:transparent;border-color:transparent;color:var(--ink-2,#555);font-weight:600}
#gate .gnote{margin:16px 0 0;font-size:13px;color:var(--ink-2,#666)}
#gate .gnote b{display:block;color:var(--ink,#1a1a1a);font-weight:600}
#gate .gnote .gaddr{display:block;overflow-wrap:anywhere}
#gate .gwho{font-weight:600;color:var(--ink,#1a1a1a);overflow-wrap:anywhere}
#shots{position:fixed;inset:0;z-index:120;display:flex;flex-direction:column;background:var(--bg,#f6f5f1);overflow:hidden;padding:calc(8px + env(safe-area-inset-top,0px)) 16px calc(12px + env(safe-area-inset-bottom,0px))}
#shots[hidden]{display:none}
#shots .st{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px}
#shots .stt{margin:0;font-size:17px;font-weight:700;color:var(--ink,#1a1a1a)}
#shots .sn{font-size:13px;color:var(--ink-2,#555)}
#shots .sx{min-height:44px;padding:0 16px;font-size:16px}
#shots figure{flex:1;min-height:0;margin:8px 0;display:flex;flex-direction:column;align-items:center;gap:10px;touch-action:pan-y;user-select:none;-webkit-user-select:none}
#shots img{flex:1;min-height:0;max-width:100%;object-fit:contain;border-radius:18px;box-shadow:var(--lift,0 8px 30px rgba(0,0,0,.12));-webkit-user-drag:none}
#shots figcaption{max-width:340px;text-align:center;font-size:15px;font-weight:600;line-height:1.4;color:var(--ink,#1a1a1a)}
#shots .sv{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#shots .sv .btn{min-height:48px;justify-content:center;font-size:16px}`;
  const style = document.createElement("style"); style.textContent = css; document.head.appendChild(style);
  const gate = document.createElement("div");
  gate.id = "gate"; gate.setAttribute("role", "dialog"); gate.setAttribute("aria-modal", "true"); gate.setAttribute("aria-labelledby", "gate-t"); gate.tabIndex = -1;
  document.body.appendChild(gate);
  // the app icon's smiley; dark mode: black with a green smiley (the home-screen icon itself stays green)
  const LOGO = `<svg class="glogo" viewBox="0 0 512 512" aria-hidden="true"><rect class="bg" width="512" height="512" rx="112"/><circle class="ln" cx="256" cy="272" r="150"/><path class="ln" d="M176 272a80 80 0 0 0 160 0" stroke-linecap="round"/><circle class="eye" cx="206" cy="226" r="18"/><circle class="eye" cx="306" cy="226" r="18"/></svg>`;
  const others = () => [...document.body.children].filter((el) => el !== gate && el.tagName !== "SCRIPT" && el.tagName !== "STYLE");
  // behind the gate nothing of the app is shown or reachable (not even its empty totals)
  const lock = (on) => others().forEach((el) => { if (el.id === "toastroot") return; el.inert = on; el.style.visibility = on ? "hidden" : ""; });
  const show = (state, info) => {
    if (entered) return;
    const head = `${LOGO}<h1 id="gate-t">Yum<span>Tum</span></h1>`;
    // On every card a visitor can see the app without signing in: the screenshots, or the demo at /demo/
    // (the main button, unless the card is about trying again), and signing in, for the two owners only, is quiet and last
    const tryBtn = (main) => `<a class="btn${main ? " primary" : ""}" href="${SHELL ? "demo/index.html" : "demo/"}" data-g="try">Try the demo</a>`, tryA = tryBtn(false), shotsB = `<button type="button" class="btn" data-g="shots">View screenshots</button>`;
    const codeA = `<a class="btn" href="https://${REPO}" target="_blank" rel="noopener" data-g="code">See the code on GitHub</a>`;
    const body = {
      out: `<p>A food and drinks budget app, used every day.</p><div class="gbtns">${tryBtn(true)}${shotsB}${codeA}<button type="button" class="btn gquiet" data-g="signin">Sign in with Google</button></div>
        <p class="gnote"><b>Only the owners can sign in.</b>The code is public at <span class="gaddr">${REPO}</span></p>`,
      checking: `<p>Signing in…</p>`,
      private: `<p>This YumTum is private.<br><span class="gwho">${esc(info)}</span> is not an authorised account.</p><div class="gbtns">${tryBtn(true)}${shotsB}${codeA}<button type="button" class="btn" data-g="signout">Sign out</button></div>`,
      offline: `<p>Can't connect right now.<br>Check your connection and try again.</p><div class="gbtns"><button type="button" class="btn primary" data-g="retry">Try again</button>${tryA}</div>`,
      failed: `<p>Can't connect right now.<br>Check your connection and try again.</p><div class="gbtns"><button type="button" class="btn primary" data-g="signin">Try again</button>${tryA}</div>`,
      // Apps
      noaccount: `<p>There's no Google account on this phone yet.<br>Add one in the phone's settings, then try again.</p><div class="gbtns"><button type="button" class="btn primary" data-g="signin">Try again</button>${tryA}</div>`,
      // Apps: not the connection, as far as the phone says
      unfinished: `<p>Sign-in didn't finish.<br>Please try again.</p><div class="gbtns"><button type="button" class="btn primary" data-g="signin">Try again</button>${tryA}</div>`,
      unready: `<p>Sign-in isn't set up in this app yet.</p><div class="gbtns">${tryBtn(true)}${shotsB}</div>`, // Apps: until they're registered with Google
    }[state];
    if (/failed|unfinished|unready/.test(state) && info) console.info("[yumtum] sign-in didn't finish: " + info);
    const foot = state === "checking" ? "" : `<footer class="gfoot"><hr><p class="c">© 2026 Huaying</p><p>YumTum is licensed under the PolyForm Noncommercial License 1.0.0. You may use, change and share it for noncommercial purposes. Any other use needs the owner's permission.</p></footer>`;
    gate.innerHTML = `<div class="gcard">${head}${body}</div>${foot}`;
    gate.hidden = false; lock(true);
    // the focus goes to the main button; on a touch screen to the card itself, or the button wears a ring meant for keyboards
    const first = matchMedia("(pointer: coarse)").matches ? gate : gate.querySelector(".gbtns .btn"); if (first) first.focus({ preventScroll: true });
  };
  const hide = () => { gate.hidden = true; gate.innerHTML = ""; lock(false); };
  // a phone that has been in the ledger opens straight to it ("Connecting…" in the pill); everyone else sees the card
  if (remembered) gate.hidden = true; else show("checking");

  /* ---------- Firestore, in the shape of the Claude app's db (doc/collection, get/set/delete/onSnapshot/acquire) ---------- */
  const CODES = { "permission-denied": "not_granted", unauthenticated: "not_granted", "resource-exhausted": "quota_exceeded", "invalid-argument": "invalid_argument", unavailable: "unavailable", "deadline-exceeded": "unavailable", aborted: "unavailable" };
  const wrap = (e) => ({ code: CODES[e && e.code] || (e && e.code) || "unavailable", message: String((e && e.message) || e) });
  const docOf = (s) => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata });
  function firestoreDb(fs, db) {
    const leaseRef = (path) => fs.doc(db, "leases/" + path.replace(/\//g, "~"));
    return {
      doc(path) {
        const ref = fs.doc(db, path);
        return { path, id: ref.id,
          async get() { try { return docOf(await fs.getDoc(ref)); } catch (e) { throw wrap(e); } },
          async set(body) { try { await fs.setDoc(ref, body); } catch (e) { throw wrap(e); } },
          async delete() { try { await fs.deleteDoc(ref); } catch (e) { throw wrap(e); } },
          onSnapshot(next, error) { return fs.onSnapshot(ref, (s) => next(docOf(s)), (e) => error && error(wrap(e))); },
          // read and write in one transaction (Store.flush): if the other phone writes in between, Firestore runs make
          // again on the newer copy, so neither save is lost. make(doc) returns the body to write; it may run more than once.
          async transact(make) {
            try { return await fs.runTransaction(db, async (tx) => { const body = await make(docOf(await tx.get(ref))); tx.set(ref, body); return body; }); }
            catch (e) { throw wrap(e); }
          },
          // a short lease, taken in a transaction: one phone writes a document at a time (Store.flush)
          async acquire({ holder, ttlMs }) {
            try {
              return await fs.runTransaction(db, async (tx) => {
                const lr = leaseRef(path), s = await tx.get(lr), now = Date.now(), L = s.exists() ? s.data() : null;
                if (L && L.until > now && L.holder !== holder) return { acquired: false, expiresAt: new Date(L.until).toISOString() };
                const until = now + Math.min(30000, Math.max(1000, ttlMs || 10000));
                tx.set(lr, { holder: String(holder).slice(0, 64), until });
                return { acquired: true, holder, expiresAt: new Date(until).toISOString() };
              });
            } catch (e) { throw wrap(e); }
          } };
      },
      collection(path) {
        const ref = fs.collection(db, path);
        return { path,
          async get() { try { const r = await fs.getDocs(ref), docs = r.docs.map(docOf); return { docs, size: docs.length, empty: !docs.length }; } catch (e) { throw wrap(e); } },
          onSnapshot(next, error) {
            return fs.onSnapshot(ref, (r) => next({ docs: r.docs.map(docOf), size: r.size, empty: r.empty, docChanges: () => r.docChanges().map((c) => ({ type: c.type, doc: docOf(c.doc), oldIndex: c.oldIndex, newIndex: c.newIndex })) }), (e) => error && error(wrap(e)));
          } };
      },
    };
  }

  /* ---------- "View screenshots": the demo with sample data, full screen, one at a time ---------- */
  // Swipe, Back and Next, or the arrow keys; Close or Escape. The page never scrolls sideways.
  const SHOTS = [
    { src: "shots/1-log.jpg", cap: "Log: every expense, day by day", alt: "YumTum Log screen with sample data" },
    { src: "shots/2-add.jpg", cap: "Add an expense in seconds", alt: "Add expense sheet with the Expense and Blocked dates switch" },
    { src: "shots/3-summary.jpg", cap: "Summary: where the month went", alt: "Summary screen with sample data" },
    { src: "shots/4-budget.jpg", cap: "Budgets, month by month", alt: "Monthly budget view with sample data" },
    { src: "shots/5-repeat.jpg", cap: "Repeat visits: your regular places", alt: "Repeat visits table with sample data" },
  ];
  let shotAt = 0, shotsEl = null, swipeX = null, shotsW = null; // shotsW: hears Android's Back
  function paintShot() {
    const s = SHOTS[shotAt], img = shotsEl.querySelector("img");
    img.src = s.src; img.alt = s.alt;
    shotsEl.querySelector("figcaption").textContent = s.cap;
    shotsEl.querySelector(".sn").textContent = `${shotAt + 1} of ${SHOTS.length}`;
    shotsEl.querySelector('[data-s="back"]').disabled = shotAt === 0;
    shotsEl.querySelector('[data-s="next"]').disabled = shotAt === SHOTS.length - 1;
    if (SHOTS[shotAt + 1]) new Image().src = SHOTS[shotAt + 1].src; // the next one loads while this one is looked at
  }
  function openShots() {
    if (!shotsEl) {
      shotsEl = document.createElement("div"); shotsEl.id = "shots";
      shotsEl.setAttribute("role", "dialog"); shotsEl.setAttribute("aria-modal", "true"); shotsEl.setAttribute("aria-labelledby", "shots-t");
      shotsEl.innerHTML = `<div class="st"><div><h2 id="shots-t" class="stt">Screenshots</h2><span class="sn" aria-live="polite"></span></div><button type="button" class="btn sx" data-s="close">Close</button></div>
        <figure><img alt="" draggable="false"><figcaption></figcaption></figure>
        <div class="sv"><button type="button" class="btn" data-s="back">Back</button><button type="button" class="btn primary" data-s="next">Next</button></div>`;
      document.body.appendChild(shotsEl);
      shotsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-s]"); if (!b) return;
        if (b.dataset.s === "close") closeShots(); else if (b.dataset.s === "next") stepShot(1); else if (b.dataset.s === "back") stepShot(-1); });
      const fig = shotsEl.querySelector("figure");
      fig.addEventListener("pointerdown", (e) => { swipeX = e.clientX; });
      fig.addEventListener("pointerup", (e) => { if (swipeX == null) return; const dx = e.clientX - swipeX; swipeX = null; if (dx < -40) stepShot(1); else if (dx > 40) stepShot(-1); });
      fig.addEventListener("pointercancel", () => { swipeX = null; });
    }
    shotAt = 0; paintShot(); shotsEl.hidden = false; gate.inert = true;
    // Android website: Back closes the screenshots, heard through CloseWatcher (explained in app.html, "iOS and Android"). iOS: off, as in app.html
    // again: catches a second quick swipe
    if (!SHELL && window.CloseWatcher && !shotsW && /Android|Chrome\//.test(navigator.userAgent)) { shotsW = new CloseWatcher(); shotsW.onclose = () => { shotsW = null; closeShots(); const again = new CloseWatcher(); setTimeout(() => again.destroy(), 400); }; }
    shotsEl.querySelector('[data-s="close"]').focus({ preventScroll: true });
  }
  function stepShot(d) { const n = shotAt + d; if (n >= SHOTS.length || n < 0) return; shotAt = n; paintShot(); }
  function closeShots() {
    if (!shotsEl || shotsEl.hidden) return;
    shotsEl.hidden = true; gate.inert = false;
    if (shotsW) { const w = shotsW; shotsW = null; w.destroy(); }
    const b = gate.querySelector('[data-g="shots"]'); if (b) b.focus({ preventScroll: true });
  }
  if (SHELL) SHELL.onBack(() => { if (!shotsEl || shotsEl.hidden) return false; closeShots(); return true; }); // Android app: Back comes from the app itself
  document.addEventListener("keydown", (e) => {
    if (!shotsEl || shotsEl.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); closeShots(); }
    else if (e.key === "ArrowRight") stepShot(1);
    else if (e.key === "ArrowLeft") stepShot(-1);
    else if (e.key === "Tab") { // the focus stays in the gallery
      const f = [...shotsEl.querySelectorAll("button:not([disabled])")], i = f.indexOf(document.activeElement);
      e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    }
  });

  /* ---------- Firebase: sign in, check membership, hand the ledger to the page ---------- */
  let fb = null, auth = null, fdb = null;
  async function start() {
    try {
      fb = /*TEST_HOOK*/ Object.fromEntries(await Promise.all(["app", "auth", "firestore"].map(async (m) => [m, await import(`${SDK}/firebase-${m}.js`)])));
    } catch (e) { show("offline"); return; }
    const app = fb.app.initializeApp({ ...CFG, authDomain: hosted && !SHELL ? host : CFG && CFG.authDomain });
    // Apps: no sign-in windows, so none of the code for them (it would try to load Google's pages when the app opens)
    auth = SHELL ? fb.auth.initializeAuth(app, { persistence: fb.auth.indexedDBLocalPersistence }) : fb.auth.getAuth(app);
    fdb = fb.firestore.initializeFirestore(app, { ignoreUndefinedProperties: true });
    // from the ledger: start clean (reload); from the private screen: straight back to the gate
    W.signOut = async () => { remember(false); if (SHELL && SHELL.signedOut) await SHELL.signedOut(); try { await fb.auth.signOut(auth); } catch (e) {} if (entered) location.reload(); else show("out"); };
    if (!SHELL) try { await fb.auth.getRedirectResult(auth); } catch (e) { if (!entered) show("failed", e.code); }
    fb.auth.onAuthStateChanged(auth, (u) => { if (entered) { if (!W.demo && (!u || u.email !== W.email)) location.reload(); return; } if (u) check(u); else { remember(false); show("out"); } });
  }
  async function check(u) {
    if (entered) return;
    if (!remembered) show("checking");
    try {
      const s = await fb.firestore.getDoc(fb.firestore.doc(fdb, "config/people"));
      if (entered) return;
      const map = (s.exists() && s.data().map) || {}, me = map[String(u.email || "").toLowerCase()];
      entered = true; W.email = u.email; remember(true);
      const ids = Object.fromEntries(Object.values(map).map((p) => [p.id, p.name]));
      hide();
      ready({ db: firestoreDb(fb.firestore, fdb), user: { id: async () => (me ? me.id : "u_" + u.uid), profiles: async (list) => Object.fromEntries((list || []).filter((i) => ids[i]).map((i) => [i, { name: ids[i] }])) } });
    } catch (e) {
      if (e && e.code === "permission-denied") { remember(false); show("private", u.email); } else show("offline");
    }
  }
  async function signIn() {
    if (SHELL) { // Apps: the phone's own Google sign-in gives a token, and Firebase takes it from there. Google blocks its page inside apps
      try { await fb.auth.signInWithCredential(auth, fb.auth.GoogleAuthProvider.credential(await SHELL.googleToken())); }
      catch (e) { // the phone's reasons come from native/shell.js, Firebase's start with auth/. The connection is blamed only when it's to blame
        const c = String((e && e.code) || ""), setup = /not-set-up|api-key|referer|requests-from|configuration-not-found|operation-not-allowed|invalid-oauth/.test(c), net = c === "offline" || /network-request-failed/.test(c) || navigator.onLine === false;
        show(c === "cancelled" ? "out" : c === "no-account" ? "noaccount" : setup ? "unready" : net ? "failed" : "unfinished", c.replace(/^auth\//, ""));
      }
      return;
    }
    const p = new fb.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
    try { if (standalone) await fb.auth.signInWithRedirect(auth, p); else await fb.auth.signInWithPopup(auth, p); }
    catch (e) {
      const c = (e && e.code) || "";
      if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(c)) { try { await fb.auth.signInWithRedirect(auth, p); } catch (e2) { show("failed", e2.code); } }
      else if (/popup-closed|cancelled-popup/.test(c)) show("out");
      else show("failed", c.replace(/^auth\//, ""));
    }
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest && ev.target.closest("[data-g]"); if (!b) return;
    const g = b.dataset.g;
    if (g === "signin" && fb && !entered) signIn();
    else if (g === "shots") openShots();
    else if (g === "signout") W.signOut();
    else if (g === "retry" && !entered) { show("checking"); auth && auth.currentUser ? check(auth.currentUser) : start(); }
  });
  start();
})();
