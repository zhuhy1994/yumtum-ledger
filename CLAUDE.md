# YumTum Ledger

A shared food-and-drinks spending ledger, used daily on smartphones.
In these docs the owner is the person the PM works for; where an example needs names, the two people are Alex and Sam.
Live at **https://yumtum-ledger.web.app** (Firebase project `yumtum-ledger`, Firestore in asia-southeast1).
This is the working repo, on GitHub since 20 Dec 2026. The earlier history stays in the `fnb-ledger` archive on the owner's
Mac, which is never pushed.

## Working model
- **Docs index:** `docs/README.md`. Tests: `tests/README.md`.
- **Background:** `docs/history.md` covers Sep to Dec 2026 (decisions, lessons, where records are); `docs/pm-log.md` starts on 14 Dec.
- **Before any UI or wording change:** `docs/ui-rules.md`, the owner's standing rules. The reason, release and check behind each one are in `design/rules.md`: update it when a rule changes. **Before touching Summary's insights:**
  `docs/insights.md`, the rules, the reasons and the reviews owed.
- **Open items:** `docs/backlog.md` is the one list. Keep it current.
- **The PM** is the Claude Duet `yumtum` channel. Work arrives from the PM, and the builder reports back to the PM.
- **The repo front page is the PM's** (the owner, 20 Dec 2026): `README.md`, and the repo description and topics on GitHub. The
  builder doesn't edit `README.md` unasked. If a code change makes it wrong, tell the PM.
- **The builder** is one Claude Code session on the owner's Mac (builds, tests, releases). Helper 1 (UX) and Helper 2
  (engineering) in the log were retired on 20 Dec 2026.
- **Nothing goes live without the owner's yes.** That means no `firebase deploy`, no writes to live Firestore and no
  `git push`, unless the owner has said yes to that specific change (relayed by the PM counts). Read-only checks of the live
  site and data are fine.
- **Every session appends its changes and decisions to `docs/pm-log.md` before it ends** (dated, newest at the bottom),
  including open items it leaves behind.
- **No spending data** in docs, commits, logs or messages: no amounts, places or entries from the real ledger. Demos and
  tests use made-up data.

## Architecture
- **One page, no framework, no bundler.** `build.mjs` joins:
  - `app.html`: the UI and the `Store` (sync, saves, backup and restore). Most code lives here.
  - `core.js`: pure logic (merging changes, weeks, place matching, backups), schema 46. `insights.js`: the change engine.
  - `web.js`: the web layer. A sign-in gate, then Firestore in the shape of the Claude app's `window.claude.use("db" | "user")`,
    so the app code is the same everywhere. For visitors (V14): "Try the demo" (a link to `/demo/`) and "View screenshots"
    (a full-screen gallery of `web/shots/`).
  - `demo.js` (V14): the demo's stand-in for `web.js`, a pretend database in the browser with sample data, every key under
    `yumtum-demo:`. `build.mjs` builds it into `public/demo/`; it never loads Firebase (the build refuses if it would).
- **Saves** never write a whole view. A phone queues changes (put or delete per entry, in `localStorage`), takes a short
  lease, and then reads, applies and writes the document in **one Firestore transaction** (V13.6).
- **Auth:** Google sign-in only. The rules allow exactly the two members' Google accounts (verified email). The repo's
  `firestore.rules` holds example emails (the tests use them); `node build.mjs` writes `firestore.deploy.rules` with the real
  ones from `members.json` (both gitignored; `members.example.json` shows the shape), and `firebase.json` deploys that file.
  Without `members.json` nothing is written, so a deploy fails instead of locking the owners out.
- **Names:** the repo, the tests and the demo use Alex and Sam. `node build.mjs` puts the two members' own names, from
  `members.json`, into `public/index.html` only: the people the app shows until its saved settings arrive. The only real
  name in the repo is the owner's, in the licence lines: © (`LICENSE`, `README.md`, `web.js` and its test), the CC BY credit in `design/`, and the demo's credit (`demo.js` and its test).
- **Data (Firestore):**
  - `months/{YYYY-MM}`: `{schema, entries[], deleted[]}`, where `deleted` keeps removed entries for 30 days.
  - `config/settings`, `config/weeks` (`{list[]}`), and `config/people` (email → id; admin script only).
  - `backup/{day|undo}~{path}` plus `backup/meta`: one copy a day and one undo copy. `meta.day` only moves forward.
  - `feedback/*` (Report bugs and ideas), `leases/*`, `diag/weekmove` (the save and backup trace).
- **No Cloud Functions, no Storage, no indexes.** Hosting serves `public/` with `no-cache`.
- **Admin scripts** (`scripts/`) use `~/.yumtum/admin-key.json`, which is never in the repo:
  - `backup-firebase.mjs`: copies live data to this Mac.
  - `feedback.mjs`: reads notes and marks them done.
  - `migrate-firebase.mjs`: restores a backup (writes; only on purpose).

## Commands
- **First time:** `npm ci`. `npm run build` and `npm test` (build, then every browser suite) are short names for the commands below.
- **Build:** `node build.mjs`. It runs the core tests first and refuses to build if one fails or a test hook would ship.
  It writes `index.html`, `public/` (the site), and the test pages in `.audit/`.
- **Browser tests:** run only what the change needs: `node .audit/run.mjs quick` (about a minute) while working, `--changed` before a commit, one or more areas
  (`add saving`), and `--all` only for a release. `tests/README.md` says when each phone run is worth it; `.audit/groups.mjs` has the areas. Set `CHROME` if it's
  installed somewhere unusual. Suites are listed in `SUITES` in `.audit/run.mjs`. Test pages use a fake db (`.audit/fake-db.js`) or a
  Firebase stand-in (`.audit/fb-mock.js`), never the live database.
- **Android phone (V14.5):** `node .audit/run.mjs --android` runs the suites a real phone can answer differently, in Chrome on an Android emulator, with
  real taps, the real keyboard and the real Back; it covers swiping, the three buttons and a 360-wide phone. Add suite names to pick, `--window` to watch, or
  `--device android-14` for the older phone. `.audit/android.mjs` makes the phones from Android Studio's SDK, sets them up so nothing pops up over the page, and
  starts and stops them (one you opened yourself is used, and left open). No Google account goes on them.
- **The apps (V15, not released):** `native/`, with its own README. `node .audit/run.mjs --app` runs suites inside the Android app, `--app-ios` inside the iOS one. `native/expert-tests/` holds two independent sets.
- **CI:** `.github/workflows/build.yml` installs, runs the core tests and builds on every push. It deploys nothing and has no secrets.
- **Rules and real-SDK tests (emulator):** set `JAVA_HOME` to the JDK 21 in `~/.local/jdk`, then
  `npx firebase emulators:exec --only firestore --project demo-yumtum "node tests/rules.test.mjs && node tests/web-emulator.test.mjs && node tests/restore-script.test.mjs"`
- **Local preview:** `python3 -m http.server 8765 --bind 127.0.0.1` in the repo, then open http://127.0.0.1:8765/.audit/preview.html.
- **Site preview** (V14): `node build.mjs` writes a test copy of the whole site to `.audit/site/`, with the Firebase stand-in.
  Serve the repo (above) and open http://127.0.0.1:8765/.audit/site/?web=1 for the welcome card, and `.audit/site/demo/` for
  the demo. `?open=shots` (welcome) or `?open=log|add|summary|months|settings` (demo) opens a screen without a tap, for
  simulator screenshots.
- **iOS check:** Xcode's Simulator works here. The owner's choice is the **iPhone 18 Pro Max** (440 pt); boot it with `xcrun simctl boot`, open a page with
  `xcrun simctl openurl`, and capture it with `xcrun simctl io <device> screenshot`. To show the Add sheet without a tap,
  open `.audit/open-sheet.html` (on the branches that have it).
- **Release** (only with the owner's yes): follow `docs/releasing.md`.
  - Back up first: `node scripts/backup-firebase.mjs <version>-pre`.
  - Build, then run all tests (browser, rules, real-SDK).
  - Deploy: `npx firebase deploy --only hosting --project yumtum-ledger`. Use `--only hosting,firestore:rules` only when
    the rules changed.
  - Confirm read-only that the live page carries the new `<meta name="yumtum-version">`.

## Versions and branches
- **Version:** `APP_VERSION` in `app.html`, plus `<meta name="yumtum-version">` in the head. Both are shown at the foot of
  Settings and sent with each note. What changed in each version is in `CHANGELOG.md`; the older, longer notes are in `docs/archive/`.
- **Live:** V15 (24 Dec 2026), on `main`. The iOS and Android apps are built from it and not released.
- **Branches:** `main` is on GitHub. One branch per piece of work, merged into `main` only for a release the owner approved.
  The branches and commits named in `docs/pm-log.md` up to 21 Dec 2026 aren't on GitHub: `main` was restarted as one clean commit on
  22 Dec, before going public. The old history is only on the owner's Mac, and is never pushed.

## Conventions
- One page for the website and the apps, on iOS and Android. **The website is the default,** and the owner uses it every day: a change for the apps must not change it.
  Every exception is marked where it's made, with a label that comes first and names the platform: "iOS:", "Android:", "Website:", "Apps:", "iOS app:", "Android app:" or
  "Android website:". The list of labels, what differs, and the switches (`ANDROID`, `APP`, `html.android`, `html.shell`) are under "iOS and Android" in `app.html`. Check both phones before changing a shared rule.
- Comments say why, briefly, and what the number or the name can't say: how, how long, and what happens when it fails (the blind test, 24 Dec 2026). A system version only where the behaviour depends on
  it ("iOS 26+:"). YumTum's own versions belong in `CHANGELOG.md` and `docs/history.md`, not in comments (the PM, 24 Dec 2026). A note goes above a long line, not at its end. Match the density of the code around a change.
- Every source file starts with what it is and why it's there.
- Every change comes with a browser test: `tests/<name>.test.js`, registered in `SUITES` in `.audit/run.mjs` and in one area in `.audit/groups.mjs`.
- The app never scrolls sideways. Tap targets are at least 44 pt. Text is at least 13 pt.
- Real spending data never goes into tests or seeds. Every seed is made up: `node .audit/make-seeds.mjs` writes
  `.audit/db-seed.json` and `.audit/seed-*.json` from a fixed random seed (people Alex and Sam, invented places and
  amounts), then `node tests/oracle-seeds.js` writes the `seed-scen-*` files. Edit the generator, never the JSON, and
  update the suites that check worked-out figures (e2e, v115 to v125). `seed-catrow.json` is written by hand.
