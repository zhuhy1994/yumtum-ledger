# PM log

Decisions, changes and open items, newest at the bottom. **Every session appends here before it ends** (see CLAUDE.md).
No spending data in this file: no amounts, places or entries from the real ledger.

## 14 Dec 2026
- **Discovery (Helper 2, read-only):** architecture map, bugs B1–B8, Firebase setup check, tech debt, top fixes. Main findings:
  - B1: a save could overwrite the other phone's (the lease wasn't atomic with the write).
  - B2: the backup lock could be bypassed by moving `backup/meta.day`.
  - B3/B4: refused saves were silent, and `invalid_argument` locked the app as View only.
  - B5–B8: smaller ones, still open (below).
- **Approved by the owner, built for review:** fixes 1–3 (B1–B4) on `fix/save-transaction-backup-lock`, and Helper 1's UX
  items H1–H7 on `ux/helper1-handoffs`, one commit per item. Local preview at `.audit/preview.html`.

## 15 Dec 2026
- **Shipped V13.6** (the owner's yes, via the PM): fixes 1–3 and H1–H7.
  - Gates before deploying: the real-SDK emulator test (`tests/web-emulator.test.mjs`) passed, and live `backup/meta.day`
    was a real past date.
  - Both branches merged into `main` locally. The version marker was added (`APP_VERSION`, `<meta name="yumtum-version">`,
    the foot of Settings).
  - Mac backup `backups/2026-12-15-firebase-v13.6-pre`.
  - Deployed hosting and Firestore rules. Checked read-only: the live page is the V13.6 build, and the live rules match the repo.
  - Still to do: the owner to save one entry on a phone and see "Synced" (Claude can't sign in, and doesn't write to live data).
- **Category row in Add/Edit:** three variants previewed (`preview/category-row`, never to be merged).
  - **Decision: the owner picked V1.** It's built as **V13.7, not live** on `feature/blocked-dates-switch`.
  - V13.7: an Expense | Blocked dates switch under the title, and one joined row of four categories, 44 pt, no colour marks.
  - Editing an existing blocked-dates total shows no switch (it can't become an expense).
  - Set `APP_VERSION` to 13.7 when it ships. Not deployed: waiting for the owner's yes.
- **iOS Simulator:** Xcode and `simctl` work on this Mac. The iPhone 17e (390 pt, iOS 27.2) is used for Safari screenshots.
  `.audit/open-sheet.html` (on the V13.7 branch) opens the Add sheet without a tap.
- **V14 demo (local only, not published):** `v14-demo` branch, `demo.js`.
  - The app on a pretend in-browser database with made-up data, built into `demo/` (gitignored, never deployed).
  - Served locally on its own port (8766) so its storage never mixes with the test pages.
- **Handover:** CLAUDE.md and this log added.
- **Shipped V13.7** (the owner's yes, via the PM): the Expense | Blocked dates switch and the joined Category row.
  - Merged `feature/blocked-dates-switch` into `main` (never from `preview/all`), and set `APP_VERSION` 13.7.
  - Mac backup `backups/2026-12-15-firebase-v13.7-pre`.
  - All suites passed: core 255, browser 60, rules 91, real-SDK 6.
  - Deployed **hosting only**: the rules didn't change, and the live ruleset is still the V13.6 one.
  - Checked read-only: the live page is the V13.7 build byte for byte, and live `/demo/` doesn't exist yet.
- **V14 decided (PM, from Helper 1's spec):**
  - The demo goes at `/demo/` on the same site, with its own storage-key prefix and never loading Firebase.
  - The welcome card gets two buttons, "Check the screenshots" (a gallery of real demo screenshots, made-up data only) and
    "Try with the demo" (opens `/demo/`). The V13 in-memory demo is retired.
  - New captions and ownership notice, an SVG favicon with a dark variant, light and dark theme colours, and a dark logo on
    the welcome card. The home-screen icon stays as it is.
  - Version V14.0. Built on a new branch from `main`; not deployed until the owner's yes.
- **V14 decisions (the owner, via the PM):**
  1. The demo lives at **`/demo/` on the same site** (not a second site). It never loads Firebase, and everything it keeps
     in the browser is under its own `yumtum-demo:` key prefix, so it can't touch the owners' saved state at that address.
  2. **A screenshot gallery replaces the V13 look-around demo:** five screenshots of the V14 demo (sample data only).
  3. **The © line carries the owner's name for now.**
  4. **The home-screen icon stays green.** The dark variant (black with a green smiley) appears only in browser tabs (SVG
     favicon) and on the welcome card, because iOS gives a home-screen web app one icon.
- **V14 copy set by the owner** (replaces Helper 1's): buttons Sign in with Google, Try the demo, View screenshots; caption,
  footer, private and offline/failed cards, gallery captions and alt text, and the demo banner, word for word.
- **V14 built on `v14`** (from `main`, with `v14-demo` merged; CLAUDE.md, this log and `tests/v137.test.js` kept). Not deployed.
  - Screenshots and checks use the **iPhone 18 Pro Max simulator** (440 pt), at the owner's request.
  - The footer's small print was really 15 px on V13 (a CSS rule clash); it's now 11.5 px as designed, with contrast checked.
- **Shipped V14.0** (the owner's yes, via the PM): the new welcome card, the screenshot gallery and the demo at `/demo/`.
  - Mac backup `backups/2026-12-15-firebase-v14.0-pre`.
  - `v14` fast-forwarded into `main` (`e485b4a`), the same commit all suites passed on: core 255, browser 66, rules 91, real-SDK 6.
  - Deployed **hosting only** (17 files); the rules didn't change, and the live ruleset is still the V13.6 one.
  - Checked read-only:
    - The live page is the V14.0 build byte for byte.
    - `/demo/`, `/demo/manifest.webmanifest`, `/favicon.svg` and all five `/shots/*.jpg` load and match the build.
    - Live `/demo/` holds no Firebase references.
    - Rendered signed out, the welcome card shows Sign in with Google, Try the demo (`demo/`) and View screenshots,
      with the owner's caption and footer, and no V13 demo button.
  - Still to do: the owner to open the site on a phone, sign in, and see "Synced" after one save (Claude can't sign in).
- **B5:** the daily backup clean-up deletes every `undo~` copy. A restore made on the other phone right then could lose its undo copy (small window).
- **B6:** two phones taking the daily backup at once. The second one's writes are refused once meta moves on (logged as `backup-error`; nothing lost).
- **B7:** `scripts/migrate-firebase.mjs --force` doesn't delete months that aren't in the backup, although `docs/releasing.md` presents it as the restore path.
- **B8:** a note's `by` isn't tied to the signed-in account in the rules (one member could post as the other).
- **GitHub remote: later.** There is no remote yet. Everything is local on this Mac (branches included).
- **Real spending data is tracked in git:** `notes-2026.txt`, `seed-*.json` at the root, and most `.audit/seed-*.json`,
  `.audit/db-seed*.json` files. Before any remote, take them out of git, which needs a history rewrite.
- **From the 14 Dec recommendations, not started:**
  - Restrict the web API key to the site's domains and consider App Check (needs console access).
  - Better recovery: the paid plan with point-in-time recovery, or a scheduled weekly Mac backup. The owner's call.
- **Stale doc:** `docs/beta-log.md` "What Claude checks each session" still says notes are read with ArtifactData. It should be `scripts/feedback.mjs`.
- **Waiting for the owner:** a phone check of V14 signed in (above).

## 20 Dec 2026
- **GitHub export prepared, not committed or pushed** (Helper 2, from the PM; the owner approved a fresh history, code only).
  - Clean copy at `../yumtum-ledger` (`git archive` of `main` at `6519be6`, new `git init`, remote `origin` =
    `github.com/<owner>/yumtum-ledger`). This repo's history and branches are untouched and must never be pushed.
  - Left out: `notes-2026.txt`, root `seed-*.json`, `.audit/db-seed-pre75.json`, `.audit/seed-scale5/15.json` (unused),
    `migrations/` and `tests/migration_test.py`, `index.html` (a build output), `.firebase/`, and 13 docs that quote real
    entries or totals (v4-fnb-types, v7, v7.5, v7.5-review, v8-plan, v9, v10-alert-thresholds, v10.7, v11.8 notes,
    insights-engine, to-be-tested, test-report-v5, ux-audit). Code and three tests still link to some of them.
  - Members' emails moved out of the repo: `firestore.rules` holds example emails; `build.mjs` writes
    `firestore.deploy.rules` from gitignored `members.json`, and `firebase.json` deploys that file. The deploy rules equal the
    live ones except one marker comment. `scripts/migrate-firebase.mjs` reads `members.json` too. Tests and `fb-mock.js` use
    `@example.com` emails and a made-up user id.
  - Fix: `build.mjs` now always writes `.audit/index-db.html` (before, a fresh clone had no browser test page).
  - Seeds: amounts, unknown place names and remarks were replaced, and test totals updated to match. All suites passed on
    the copy: core 255, browser 66/66, rules 91, real-SDK 6. Its site build is byte-identical to live V14.0.
  - **On hold, not committed:** the owner's original session pointed out that the seeds still keep real ids, dates, categories,
    most place names, remarks, voucher names and blocked-date ranges. That is still a real diary. Next step: seeds generated
    from nothing (new ids, dates and places), test totals updated, then a check against the newest backup before the commit.
- **Open, for the owner:** member emails as private config (done in the copy) or committed; a home-area name and other real place
  names in code and tests; monthly budget figures in seeds; the welcome page's "may not be copied" notice versus a public
  repo with run-your-own steps; restricting the web API key to the site's domains before going public.
- **V14 phone check:** reported done by the owner's original session (saves from both accounts since V14.0, backup ran).
- **Test data is now fully made up; still nothing committed or pushed** (the original session, now the builder; the PM's job,
  approved by the owner).
  - `.audit/make-seeds.mjs` (new) generates eight seeds from a fixed random seed: new ids, dates, amounts, places, remarks,
    vouchers, blocked dates and budget. The people are Alex and Sam. `tests/oracle-seeds.js` builds the `seed-scen-*` files
    from them. `seed-catrow.json` was already made up.
  - Places: generic chain names stay. Local spots are invented, with random Singapore areas as notes.
  - Tests: names, dates and totals updated. An independent recount of the seeds matched the app's October, September, July
    and June report figures.
  - Two checks (`web-member` H5, `v126` R19) found a new entry by its price, and the new seeds already held one at that
    price. They now find it by its id.
  - Against the newest backup, for 17,221 entries in all seed files: ids 0,
    date + place 0, date + remark 0, date + amount + type + place 0. Date + amount alone matches 50 times by chance.
  - Fresh clone: core 255, browser 66/66, rules 91, real-SDK 6. The first full browser run was 65/66 (H5); the suites
    changed after it were run again in a second fresh clone. Regenerating the seeds there changes no file.
  - `LICENSE` added: PolyForm Noncommercial 1.0.0, the official text.
  - App code: comments, plus one visible change for the next release, the place field's example ("e.g. Din Tai Fung").
  - `docs/history.md` (new): the timeline, decisions, lessons and reviews owed from before this log (Sep to Dec 2026).
    `CLAUDE.md` points to it. `docs/beta-log.md` now says to read notes with `scripts/feedback.mjs`.
- **Before the first commit:**
  - The owners' names are still in `CLAUDE.md`, this log, about 15 other docs, `app.html` (default people), `build.mjs`,
    `web.js` (the © line) and two tests. Decide: keep them, or replace them.
  - The © line and the welcome page say no part may be copied, which contradicts the licence.
  - The git author on this Mac is the GitHub user name with its no-reply address, with no real name or email.
- **Overdue:** the review of the month-in-progress rule (mid November, early December). See `docs/history.md`.
- **Check against what the owners use today** (the owner: the git setup shouldn't affect what they've been using). Nothing was
  deployed or written to live data.
  - **Code against `fnb-ledger` main:** app logic is unchanged. `app.html`, `core.js` and `web.js` differ in comments and one
    example text in the Add sheet (now "e.g. Din Tai Fung"). `insights.js` and `demo.js` are identical.
    The build also writes the deploy rules and always writes the test page. `firebase.json` points to those rules.
    `migrate-firebase.mjs` reads `members.json`.
  - **Built site against live V14.0: no longer byte-identical.** 15 of 17 files are. The app page differs in 10 lines of
    6,062 and the demo page in 9: comments, plus that example text.
  - **Deploy rules against the live ruleset** (read only): identical apart from comments.
  - **Real data:** both versions ran on a private copy of the 15 Dec backup, at 402 pt: every month's Log, weeks, people,
    Summary and Budget, all Settings pages, and adding, editing and deleting an entry. 131 snapshots. The only app difference
    was the example text. The saved entries also carry a different made-up test user id, which comes from the test stand-in.
- **`docs/backlog.md` (new)** is the one list of open items, including those of the two retired helper sessions. Their
  transcripts aren't on this Mac, so it rests on the PM's handover plus checks in the code.
- **Names and licence settled** (the owner, via the PM, 20 Dec): PolyForm Noncommercial is the owner's choice, and both
  people's names come out of the repo, except in the © line.
  - Docs say "the owner", or Alex and Sam where an example needs names. Tests, examples and the app's default people use
    Alex and Sam.
  - **The live site keeps the real names.** Entries and settings arrive separately, so made-up defaults would have shown the
    wrong names for a moment on opening. `build.mjs` now puts the members' names from the private `members.json` into
    `public/index.html` only, and stops if that file is incomplete.
  - **Welcome page notice,** in the repo only, not live: "© 2026 [owner]" and "YumTum is licensed under the PolyForm
    Noncommercial License 1.0.0. You may use, change and share it for noncommercial purposes. Any other use needs the
    owner's permission." It replaces "All rights reserved" and the "may not be copied" text, so the owner should see it
    before a release.
  - **Real-data check, on a private copy of the 15 Dec backup:** live V14.0's code and the new site build gave the same 131
    snapshots, apart from the example text. With settings held back, all 22 screens were identical. A control build with the
    made-up names was caught on all 22.
- The "before the first commit" list above is settled.
- **Ready for the first commit; not committed or pushed.** Full run in a fresh clone after the name change: core 255, browser
  66/66, rules 91, real-SDK 6. After it only the notice lost a full stop, and the nine welcome and sign-in suites passed again.
- **Where this stands (20 Dec, parked):** the made-up seeds, names, licence notice and real-data check are all done.
  - **Left, needs the owner's yes:** reading the new
    licence notice before any release.
  - **Left for the owner:** deleting the temporary folder on the Mac that holds the private test copy.
- **Fresh Mac backup taken** (the owner's yes, via the PM): `2026-12-20-firebase-v14.0` in the archive's `backups/`, read only.
  Every file reads back. Nothing was written to live data.
- **First commit and push to the private GitHub repo** (the owner's yes). Nothing was deployed.
- **Pushed:** first commit `d083e3b`, 151 files, to the private GitHub repo. This is the working repo from now on.
- **Temporary files deleted by the owner** (all in the builder's temporary folder on the Mac; nothing from either repo, the
  backups, GitHub or live data):
  - `realcheck`: the private copy of the 15 Dec backup and the two builds used for the real-data check.
  - `copy-before`: the clean copy as it was before the made-up seeds, with its private `members.json`.
  - `members-before.json`, `memory-before.md`, `m.tmp`: old working copies that held members' emails.
  - Checked after: all 45 backup folders and the repo's own `members.json` are still there.
- **PM decisions on what's next:** the order is in `docs/backlog.md`. App Check moves to later.
  - **README scope:** what YumTum is, demo link, screenshots, running it with the sample data (all made up), licence;
    mobile-first, with native iOS and Android apps as the next step; tech stack and a short architecture sketch; how testing
    works; how it was built (the owner as product owner and tech lead, Claude Code doing most of the implementation).
    Skimmable. Not started: it waits for the reviewers' notes.
  - The PM's list from the two retired sessions was compared with the backlog: every open item is there.
- **Memory gaps filled for the PM** (asked by the owner). Some knowledge was only in the builder's notes or the archive on the Mac:
  - New: `docs/ui-rules.md` (the owner's standing UI and data rules) and `docs/insights.md` (how Summary decides, why, and the
    steps for the reviews owed). Neither holds real figures, shops or names.
  - `docs/history.md`: where each record is, and what's easy to get wrong. `CLAUDE.md`: one builder, current branches.
  - Corrected: the rules test count in `docs/releasing.md`, and `docs/native-app-plan.md` now says which steps are done.
- **The PM's outside setup check of `d083e3b`:** the data scan passed. Three clean-ups are done: the temporary folder path in the two
  palette scripts, the month-in-progress steps (now `docs/insights.md`), and the old "no GitHub remote" line.
  - Blockers for a stranger were checked in the code. What to fix and what to document is proposed to the PM, not built.
- **PM's nine questions answered** from the docs, the code, the owner's own requests and a read-only look at the project settings.
  The lasting parts are in `docs/history.md` ("How the main features are meant to work"). New in the backlog: delete protection
  and the `localhost` sign-in address.
- **Stranger-setup split approved by the PM:** fix the sign-in address, single Firebase config, Chrome path and `npm ci` message;
  document Java 21, the start month, "$" and Singapore formats. To be built on a branch. Not started.
- **Native apps on hold** (the owner, via the PM, 20 Dec). The README shouldn't promise them as the next step until the owner says so.
- **PM memory tests:** test 1 is void, because the PM can read the builder's whole session and saw its key. Test 2 has
  new questions, and its key is written only after the PM's answers arrive.
- **PM memory test 2:** 15 of 24. All four answers marked "sure" were right. Gaps: Everyday and Non-everyday, Name and Remarks,
  groups and spellings, the V13.6 save fix, why Settings asks, Little patterns. All explained in the builder's reply.
- **Found while marking:** two doc lines with a figure equal to a real budget or voucher total, and real shop names used as
  examples. The earlier scans compared entries, not these. Now in `docs/backlog.md`, to fix before going public.
- **Branch `public-prep`** (the PM's go-ahead, 20 Dec; pushed with the owner's yes, not merged into `main`):
  - **Real traces removed:** the two doc figures, a few facts about the ledger in three old docs, and every real shop name in
    the examples, tests and made-up seeds. Remarks were scanned as well as names. Only everyday food words still match.
    In the app, only example text changes: the Add sheet's "e.g." names, for the next release.
  - **Setup for strangers:** the project comes from `firebase.config.json` alone (sign-in addresses, the moved page, the demo's leak
    check, the migrate script). Clear messages for missing packages, config or Chrome. `npm run build` and `npm test`.
    This step leaves every built file byte-identical, and a copy with another project id builds for its own addresses only.
  - **Docs matched to the code** (a cloud reader's eight points): colour in the Log, spelling folding, the visits band, the bubble
    minimums, remarks and "Non-everyday", deploying rules only when changed, branches. The Settings prompts stay with the owner.
  - **Also found:** the live site still shows a real place as the Add sheet's example, in the page and in the public Add
    screenshot. The example was already replaced in the repo; the screenshot is now retaken from the demo. Both go live with
    the next release (the owner's yes). Two tests used a figure equal to a real budget; now made up.
  - **Tests:** core 255. All 66 browser suites passed: 64 in the full run, and `ui75` and `h4` after fixing wording and figures in
    the tests themselves. The rules and real-SDK tests weren't rerun, because the rules and the built page's sign-in code are unchanged.
- **Outside reviews of `public-prep`, round 1** (passed on by the PM, 20 Dec; committed locally, not pushed):
  - **Brands:** every real chain in the seed generators, tests and spelling examples is now an invented name, and the seeds are
    regenerated. The Add sheet's examples are neutral ("Noodle Bar", "Corner Coffee", "Gift card").
  - **Stale pointers:** old run lines, `build.py`, the package name, and links to three docs that aren't in this repo.
  - **Welcome card:** Try the demo is the main button, then View screenshots, with a quiet Sign in with Google last. The footer already
    had the PolyForm notice. New: a description, link-preview tags and a preview picture (`web/og.png`).
  - **Demo:** the pill says "Saved in this browser" instead of "Synced".
  - **Screenshots:** all five retaken from the demo, each ending on a whole card. Repeat visits replaces Settings.
  - **CI:** install, core tests and build on every push.
  - **Also:** a map of `app.html`'s script, a 5-step "How a save works" above `Store`, `tests/README.md`, `docs/README.md`, the rules file's
    comment matched to its rules (comments only), the native plan marked on hold, and a Required Notice line in `LICENSE`.
  - **README:** built from the parts the owner chose in their write-up, which Claude had drafted, with each claim checked. Corrected: Little
    patterns is rule-based, not AI; the demo keeps its data in the browser; 66 browser runs from 41 files, not about 47; restore
    asks first. Left out: "scoped credentials" (the admin key is a broad one) and "no agent touches the live database"
    (backups read it, and approved scripts have written to it).
  - **Design rule breaks:** listed in `docs/backlog.md` as proposals only.
  - **Tests:** core 255 passed. Full browser run: 64 of 66 suites passed; the other two (`ui`, `ui75`) still typed old brand names into
    Search, and passed on a rerun once the tests were fixed. A fresh copy installs and builds with the README's three commands. The rules and
    real-SDK tests weren't run: only comments changed in `firestore.rules`.
  - **Open:** the owner's read-through of the README; repo description and topics; the design-rule proposals; GitHub may refuse a push that
    adds `.github/workflows/` until the Mac's token also has "Workflows: write".
- **The PM now owns the repo front page** (the owner, 20 Dec): `README.md`, the repo description and topics. The builder flags anything there
  that a code change makes wrong, and edits it only when the PM sends the change.
- **Push approved** (the owner, 20 Dec, passed on by the PM): all local commits on `public-prep`. No merge, no deploy.
- **README edits from the PM, and two leftovers** (20 Dec; committed locally, not pushed):
  - **README:** "Bugs get a test first" instead of "Tests first"; the data-not-instructions rule now belongs to the test brief, whose exact
    words are quoted; full steps to run your own ledger; a simpler feature list; a link to line 967 of `app.html`; CI runs only the core tests.
  - **Leftover brands:** one supermarket name in the oracle seeds is now "Green Basket", and one test search still typed an old burger brand.
  - **The "After gym" remark** isn't in the real ledger, so it stays. A new scan of remarks found only everyday food words.
  - **Tests:** core 255, `ui75` 45 and `accuracy` 123 passed. Oracle run: 355 month-screens, one $1 difference, which V14.0 has too (see the backlog).
  - **Open:** the steps to run your own ledger come from the code and config and haven't been tried on a new Firebase project. The README's link to line 967 goes
    stale if lines above it in `app.html` change, so the builder checks it with each change there.
- **The README's opening line, and no phone brands** (the owner, via the PM, 20 Dec; committed locally, not pushed):
  - **Opening line:** "A food and drinks budget app that two people use every day on their smartphones. I designed it as product owner; Claude
    agents wrote the code to my rules."
  - **No phone brands in public text:** say "smartphone" or "phone" in the README, repo description, topics and welcome card. The README and
    the docs index each had one mention, now gone. The welcome card and link tags had none.
  - **Future releases will work on Android and iOS.** It's a release goal in the backlog. The README says "a web app for phone browsers" and
    doesn't promise native apps.
- **Two more phone-brand mentions reworded** (the PM, 20 Dec; committed locally): the first line of `CLAUDE.md` and the beta guide's sign-in step. The
  other iPhone and Safari mentions are technical facts or history, so they stay.
- **V14.1 release started, then stopped at the tests** (the owner's go via the PM, 20 Dec). Nothing merged, pushed, backed up or deployed.
  - **Passed:** core 255, rules 91, real SDK 6, Chrome 66 of 66 suites, Safari (iPhone 18 Pro Max simulator) 63 of 64. The two screen
    sweeps run only in Chrome.
  - **The one failure:** `ui` D15b in Safari, every time, and on V14.0's code too. It expects no writes when a month is too big to save. The
    one write is the save trace (`diag/weekmove`), which V13.6 added on purpose for a refused save. The month itself isn't written, and the
    message shows. The test is too strict; the app is right.
  - **A gap in the test runner:** Safari mode never loaded its tests into the welcome and demo pages, so those suites had never run there. The
    Safari run above used a scratch copy with the two pages added.
  - **Proposed, not done:** let D15b ignore the trace, add the two pages to the runner, rerun, then go on with the release.
- **V14.1 gate passed** (21 Dec, after the owner's yes to the fix): D15b now allows the save trace and still checks that nothing else is
  written; the Safari runner covers the welcome and demo pages. Core 255, rules 91, real SDK 6, Safari 64 of 64, Chrome 66 of 66.
- **No "two people"** (the owner, via the PM, 21 Dec, folded into V14.1): the README, `CLAUDE.md`'s first line, the welcome page's description and
  link preview, the preview picture, the beta guide, and two lines in Backup and restore ("for both of you" is now "for everyone"). Past release
  notes and history stay as they were. The changed suites passed again in Chrome and Safari.
- **Shipped V14.1** (the owner's yes, via the PM, 21 Dec):
  - `main` fast-forwarded to the release commit and pushed. Mac backup `backups/2026-12-21-firebase-v14.1-pre` in the archive. Hosting only: the rules had
    only comment changes, so they weren't deployed.
  - The first deploy also carried the retired Settings screenshot, left in `public/shots/` by older builds. It was deleted and the same build
    deployed again. The live site now matches the build file for file (14 files), and the old shot returns 404.
  - **Owed:** the owner saves one entry on a phone and checks for "Synced".
  - **For the PM (the README is theirs):** "Safari runs are on record up to V12.6" is out of date. V14.1 ran every suite in Safari.
- **V14.1 phone check done** (the owner, via the PM, 22 Dec): a saved entry showed "Synced".
- **Fresh history before going public** (the owner's yes, via the PM, 22 Dec): `main` restarts as one commit holding the current files. The old history
  stays on the owner's Mac only. The README's Safari line now gives the V14.1 result. Making the repo public and restricting the web key are the
  owner's own steps.
- **Referrer-Policy is now `strict-origin-when-cross-origin`** (the owner's yes, via the PM, 22 Dec; hosting only). The web key will be limited to the
  site's two addresses, and with `no-referrer` loading and saving entries didn't tell Google which site they came from. Other sites see only the site's
  address, never page details. The build now stops if this is set back. The app's files are unchanged. No localhost entry is needed on the key: the
  tests use a stand-in or the emulator. Next, the owner limits the key and checks for "Synced" on a phone; if it fails, remove the limit.
- **The repo is public** (the owner, 22 Dec), and the web key is limited to the site's addresses. The owner's phone synced afterwards.
- **V14.2 released** (the owner's yes in the Mac session, 22 Dec): bugs B5 to B7, tests written first. Hosting only; Mac backup taken first.
  - B5: an older Undo is cleared before the day's new copy counts, when nobody can restore yet. The clean-up afterwards removes older days only.
  - B6: a phone renews its turn while it copies, and steps aside if the other phone takes over or finishes first.
  - B7: the restore script removes months the backup doesn't have, after writing the rest. Its test runs on the emulator only and reads no key.
  - No rules change and no data migration.
  - Full test run: core 255, rules 91, real SDK 6, restore script 6, Safari 65 of 65 suites, Chrome 65 of 67 at first. The two others (`web-failed`,
    `web-member`) failed the same way on `main`: the run was split in three, and a suite inherits the last tab of the one before it. In the normal
    order both pass. See the backlog.
- **Changelog drafted** (`CHANGELOG.md`, the owner's request): one file at the root for V1 onward. V1 to V3.5 come from the first session's own messages on
  the owner's Mac. The old `docs/v*.md` files moved to `docs/archive/`, with the real counts taken out.
- **V14.3 released** (the owner's "Yes, release V14.3", via the PM, 22 Dec): tests written first. Hosting only; Mac backup taken first.
  - The welcome and private cards get "See the code on GitHub"; the note under the buttons shows the address; a new welcome line; small text is 13 px or more.
    The shared-link preview uses the same line.
  - The owner asked for no full test run: only the core, welcome, demo and Settings suites, in Chrome and Safari.
- **Towards an iOS and Android app** (the owner's decision, via the PM, 22 Dec): built with Capacitor, no store fees for now. The steps are in
  `docs/native-app-plan.md`. A real count of entries was removed from that page; it's still in the repo's public history.
- **Step 1a built, not released** (branch `feature/waiting-entries`, tests written first and seen to fail; the version number is unchanged):
  - The app asks the browser to protect its storage, once a member is in. The foot of Settings says whether it did. The demo and the welcome page never ask.
  - If the phone has no room for the waiting list and the change hasn't been saved after a moment, the pill says "Not saved yet: keep app open" and a message says it in
    full. Before, the app said "Offline: 1 change waiting" while nothing was kept. The message never replaces an Undo.
  - **Found on the way and fixed:** a Repeat visits group waiting to save wasn't counted, so the pill could say "Synced" with one still unsent. One made during another settings save
    could also be dropped unsent.
  - In the iPhone simulator (18 Pro Max), Safari in a tab says no to protected storage, and the app opened from the home screen gets a yes.
  - **Tests:** core 263. Chrome: all 70 suites. Safari: the seven suites this touches. No rules change, so the rules and real-SDK tests weren't run.
  - `waiting.test.js` first left the app on Settings, which failed the suites after it (see "Test suites share the browser's storage" in the backlog). It now ends on the Log.
- **Step 1b scoped, not built:** opening offline while signed in isn't small. Details in `docs/native-app-plan.md`. New backlog items: B9 and B10.
- **V14.4 released** (the owner's "Release and install", via the PM, 22 Dec): step 1a, with the wording above approved by the PM. Hosting only; Mac backup taken first.
  - The live site matches the build file for file (18 files).
  - **Tests:** core 263, rules 91, real SDK 6, restore script 6. Chrome: all 70 suites passed before the version number changed. Safari: 66 of 68. The two
    others (`v126`) had the old version number typed into one check; it now reads the number from the page, and they passed again in both browsers.
  - The branch was rebased onto the changelog commit `b5a3d56`, which groups V14 to V14.3 and adds the V15 plan.
  - **Owed:** the owner saves one entry on a phone, checks for "Synced", and checks that the foot of Settings says V14.4.
  - **For the PM (the README is theirs):** it gives 67 browser test runs from 42 files and quotes V14.2's results. It's now 70 runs from 43 files.
- **Android tools for step 2** (same yes, 22 Dec): Google's command-line tools are installed through Homebrew. The emulator, the platform tools and the Android 17
  system image wait for the owner to accept Google's licences. No Android Studio yet.
- **Step 1b waits** until after step 2 (the PM, 22 Dec). Which edit wins when both phones change the same entry isn't decided (B10).
- **Step 2, Android, on `feature/android`** (the owner's go-ahead via the PM, 22 Dec; not pushed or released):
  - **The phone:** the owner installed Android Studio and accepted Google's licences in it, so the tests use its SDK folder (`~/Library/Android/sdk`); nothing more was
    downloaded. `.audit/android.mjs` makes "YumTum Android 17" (Medium Phone, 1080 × 2400, Android 17, arm64, Google Play image, Chrome 145). The owner's own
    "Medium Phone" isn't touched.
  - **Changed on that phone so nothing pops up** (the owner's green light, 22 Dec), set again at every start: animations, notification banners, "isn't responding" boxes,
    system updates, password and autofill offers, location and handwriting tips off; Do Not Disturb on; the Play Store off, so Chrome stays at one version;
    Chrome's welcome screens skipped; notifications allowed for Chrome and the keyboard, because refusing doesn't stop Chrome from asking. The phone was wiped and made again
    to check it comes up the same. No Google account, and no Mac setting changed. A run also fails if anything but Chrome is in front.
  - **Where it shows:** the tools here show only iPhone simulators inside the app, so the Android phone runs without a window and pictures go in the chat; `--window` gives it a
    window of its own.
  - **Back (tests first):** it left YumTum with a sheet still open. Now it closes the question, sheet, search, chart card, Settings page or screenshots, one at a time, and leaves
    only when nothing is open. It uses the browser's `CloseWatcher`, for Android only: an iPhone has no Back button, and Safari only gets one from 27.3
    (MDN), which hasn't been tried. Chrome before version 126 and Firefox before 149 have none, and there Back still leaves.
  - **The keyboard (tests first):** after Back put it away, the app acted as if it were still up: the bar at the foot stayed hidden and a gap was left. Fields could also end up
    just under it. Remarks also went out of sight on the iPhone simulator that day; the reason first given here was wrong, see "A late keyboard" below.
  - **The test runner** now empties the browser's storage before each suite, so suites pass in any order.
- **"Newest edit wins"** (B10) is the PM's pick for step 1b, still open to the owner's veto (22 Dec). 1b stays unbuilt until after step 2.
- **Step 2, second round** (the owner's notes, 22 Dec; on `feature/android`, not pushed or released). Tests first, each seen to fail:
  - **Both ways round:** swiping and the three buttons. Measured on the phone: the Back zones are 30 px a side, the bar at the foot 24 px. The dock sat 12 px up, half under the
    bar; on Android it now clears it, and with three buttons it sits just above them.
  - **Swipes by accident:** Google's guidance is to keep things to drag out of the Back zones and not to block the swipe. The entry handles are clear of them. With something typed,
    a swipe asks first; one that's taken back does nothing; one that starts over an entry doesn't open it. Two quick swipes used to leave the app: now the second is caught.
  - **Bubbles:** the benchmark is the owner's iPhone (440 wide). "Bites" wrapped on anything narrower, iPhones too, so it was the width, not Android. The row now gives up side
    padding, then goes to 13 px text, before it wraps; the meals keep their dots while they fit. One row from 360 wide up. At 440 nothing moved.
  - **Keyboard:** a phone that calls its screen a mouse had all the keyboard handling switched off (found on Android 14; some real phones do it). Every Android phone now counts as
    touch. On a short page, Send in Report bugs and ideas stayed under the keyboard at 360 wide; the page now gets room to scroll.
  - **Android 14** (image downloaded with the owner's yes, 1.5 GB): "YumTum Android 14". It has the Chrome it came with (113), which can't hear Back, so the Back suites are left out there.
  - **Comments:** where the phones differ, they now start with "iPhone:" or "Android:".
  - **The runner** uses a test phone that's already open, closes only its own tabs, and gives up after 150 s if another app is in front.
- **Step 2, third round: a second pair of eyes** (22 Dec; same branch, not pushed or released). An agent read the code for Android problems (the owner's go-ahead for agents);
  each claim was then tried on the phone, and only what the phone confirmed was changed:
  - **Fixed:** turning the phone with the keyboard up; a phone with its own or a floating keyboard (no empty space is kept any more); the amount's key says Done instead of
    jumping past the type; two quick swipes in the screenshots left the site; the address bar redrew an open trend; a blue flash on taps; the home-screen icon now fills Android's shapes.
  - **Not a problem here:** large system text doesn't push the dock off (the page keeps its width), and a name redrawn mid-word keeps every letter (typed on the real keys).
  - **A late keyboard, live since before V14.4, iPhones too:** the field was scrolled into view 350 ms after the tap. A keyboard that came later covered it (in the simulator,
    617 ms hid Remarks and 346 ms didn't). Now the field is shown when the keyboard arrives or grows. `late-keyboard.test.js` plays both on the Mac.
  - **A double tap on Save on a slow phone, also live:** the second tap could open something underneath, because the 0.3 s guard counted from when a busy phone handled the
    tap. It now counts from when the finger tapped.
  - **Tests:** core 263. Mac Chrome: all 78 runs before the double-tap fix, and the suites with taps again after it. Android 17: all 16 suites, on the last build. Android 14: all but the Back suites,
    `web-*`, `h1` and `waiting` on the last build (they passed earlier the same day). Safari: the suites this touches, and the real keyboard by hand.
- **V14.5 released** (the owner's go-ahead via the PM, 22 Dec, after signing in, saving and syncing on their own Android phone): the three Android rounds above. Hosting only: no
  rules change. Mac backup taken first.
  - **Status bar** (the PM's call): brand green on the main screens; behind a sheet or a question it dims with the page. Android only, read off the phone's screen in the tests. In dark mode
    Chrome uses its own dark grey, so nothing glows.
  - **Tests:** core 263, rules 91, real SDK 6, restore script 6. Mac Chrome 78 of 78, Safari 73 of 73, Android 17 16 of 16, Android 14 14 of 14 (one check there had too tight a limit for
    its dark grey; corrected and passed on both phones).
  - The live site matches the build file for file (18 files).
  - **README:** the PM approved one edit for this release: the Testing section's numbers, and a line on the Android phones.
  - **Owed:** the owner checks "Synced" and V14.5 in Settings on both phones, and Add to Home Screen on Android.

## 23 Dec 2026
- **Design write-up drafted** (the owner's "Start the write-up", via the PM). New folder `design/`: the rules with their reason, release and
  check, a part for other people's AIs, how the rules were found, and credits.
  - Reasons come from the release notes, the first audit, the code and the owner's own requests. Six had none on record: four are now the owner's dated words plus guidance, and
    two (charts by keyboard, screen readers) are guidance only.
  - Nothing is packaged as a skill, and the pages say so.
- **Fixed with it** (the owner's "Go with all", 23 Dec):
  - Figures that weren't needed are gone from two old release notes and one line of this log.
  - The five `.audit/probe-*.js` scripts are unchanged copies of an MIT-licensed skill and had no notice. It's now beside them and in `design/credits.md`.
  - The README's "How a save works" link points to line 972: V14.5 had moved it. The builder checks it with each change to `app.html`, and missed it there.
  - `docs/ui-rules.md` and `docs/history.md` now say that people's name tags keep their colours in the Log (the owner's request in V7).
  - `design/` is under CC BY 4.0, with credit to Huaying. Everything else stays PolyForm Noncommercial.
- **V15 started** (the owner, 23 Dec: "is it ok to begin writing and testing on V15 first"; scope from the PM). Branch `feature/v15-apps`, local only: nothing pushed or deployed.
  - `native/` holds the iOS and Android apps, made with Capacitor 9.2.1. Same page, with Google's database files inside. The plan and the risks are in `docs/native-app-plan.md`.
  - **Changed in the page, for the apps only:** it starts below the clock, sheets stop below it, the sheet's colour goes on behind iPhone's see-through keyboard, Back comes from the
    app, and the demo has a "Close demo" button. The website's pages are the same as before.
  - **Tests:** `tests/shell.test.js`, written first, plus the website's own suites run inside the apps. Android app 11 suites, iPhone app 5, and 21 website suites on the Mac, all passing.
    The full runs and the Android 14 phone are still to do.
  - **Found on the way:** the live page has no doctype line, and the Android app already follows the phone's text size (R5). Both are in the backlog.
  - **Waiting for the owner:** R1 to R5, "newest edit wins", and registering the two apps in Firebase for sign-in.
- **Independent tests for the apps** (the owner, 23 Dec, via the PM): two expert agents, iPhone and Android, write their own tests from clean copies without ours. The builder
  then compares both sets, and the PM decides. Opening offline waits until after that.
- **For the PM: screen reader tests (VoiceOver and TalkBack) are on hold** until a later release (the owner, 23 Dec). That covers the experts' tests and the builder's review.
- **Design notes, after the design review** (the owner's answers and "Yes, push it", 23 Dec, via the PM; docs only, no deploy):
  - Kept, now with the owner's reasons: Undo goes away by itself (S17), and entries are reordered only by dragging, with no Up and Down buttons in sheets (T9).
  - Planned for V15: text that follows the phone's own size, and a tap outside that closes a sheet with nothing typed and asks first otherwise (S4).
  - Corrected: Google's tap size for Android is 48, not 44, and Material's 4 to 10 s is only for messages without a button. The block for other AIs has an accessibility part,
    and says where YumTum itself differs. "iPhone" is "iOS" in these pages, except where they quote the code.
  - **Tap sizes wait** (the owner, 23 Dec): 48 on Android and the 36-high bubbles are built, tested and released together later, because both change how the bubbles line up.
  - The review's smaller fixes are in, each checked against the code. One was reworded: “~” marks amounts shortened to thousands and estimates, not every rounded figure.
  - `design/README.md` has a demo link and two pictures, made from the demo. The third, the Add sheet with the keyboard up, comes after the experts' tests, which are using both phones.

## 24 Dec 2026
- **The owner uses the website, not the apps** (no store fees for now), so V15 must work for the website first. `CLAUDE.md` now says so: a change for the apps must not change the site.
- **The independent tests, taken in.** `docs/v15-expert-tests.md` has a verdict for each finding. Affecting the live website, and fixed on the branch: a second tap on Save opened an
  empty form; a half-typed expense was gone if the phone closed the page; and on a phone on its side the form's title covered the box.
- **A half-typed expense comes back on the next +** (the owner, 24 Dec: "Yes, build it"). On that phone only, with Discard and Undo. The builder's pick, open to change: forgotten after 7 days.
- **Tests are run by need now:** `quick`, `--changed`, an area, or `--all`. By part of the app first and by phone second, and the independent sets stay separate (both agreed by the PM).
  A full website run takes about 4 minutes instead of 12, and a suite that gives no result counts as a failure.
- **A mistake of the builder's:** on 23 Dec our own keyboard test failed in the Android app, and the test was changed instead of the app. The independent tests showed the failure was real.
- **Comments:** one list in `app.html` ("iOS and Android") says what differs between the phones and the apps, and every exception is tagged.
- **Still to build for V15:** R4 (a tap outside closes an empty form), R5 (larger text), the small wording fixes, and opening offline.
- **V14.6: the website's fixes, ahead of the apps.** The owner, via the PM: "Yes to both" (release them first; keep a half-typed expense for 7 days), then "why dont we just get 14.6 out of the
  way? … quickly merge and move on". Cut from `main`, with no app code. The fixes come from `feature/v15-apps`; each new test failed on V14.5's code first.
- **In it:** a half-typed expense comes back; the second tap on Save; the title over the box on a phone's side; + just after midnight; the welcome page's ring; and `<!doctype html>`.
- **The half-typed expense, with the tech-lead reviewer's rules:** new expenses only, tied to the person signed in, cleared by signing out, saved once however often Save is tapped, and a stale
  date moves to today (or this week, for a category that counts by the week). The form says so, because an expense from yesterday would otherwise change its day without a word.
- **The guard after Save is 0.5 s, not 0.6.** At 0.6 it swallowed a + tapped 0.54 to 0.57 s after the form closed, which is a person's pace. Running the independent Android set in full found it;
  the builder had only rerun the fixed tests. An impatient second tap comes at about 0.45 s. `e2e G1c` and `G1e` check both sides. Save itself isn't timed: the first tap closes the form, so one form saves once.
- **It's kept at once,** not 0.3 s after the last tap. In Chrome on Android the last choice survived 8 times out of 8, with Chrome stopped 0.3 to 1.3 s after Home.
- **`<!doctype html>`** is on the live page now, and the build refuses a page without it. It changes a little: without it, browsers put 16 px of space under the Add form, and
  drew Search results and Summary's tables tighter. The demo and every test page always had it, so the site now looks the way it's tested.
- **Save with a physical keyboard** (the PM asked for a check): yes, it happens on the website, on an iPhone. In Safari's simulator, on the live demo with no on-screen keys, Save stayed about 220 pt too
  high after leaving Remarks. Not on a Mac, in Chrome or in Safari's engine. Fixed on `feature/v15-apps` (`real-keys`); not in V14.6, which has only what the PM listed.
- **For the PM:** the README's "How a save works" link points to line 972 of `app.html`. From V14.6 it's line 974.
- **V14.6 went live on 24 Dec** (the owner: "Yes, deploy V14.6 on d45fdba as described"). Backup first, `main` at `6272c2b`, hosting only. The live page is byte for byte the tested build. All 81 Mac suites,
  74 in Safari, 16 on Android, rules 91, real SDK 6 and restore 6 passed. Two tests were corrected on the way: the version typed into `h1`, and `keyboard P1b`, which counted a dock behind the keyboard.
- **V15, the reviewer's blockers** (the owner: "start the V15 round: push feature/v15-apps after the privacy sweep, then the blockers, the leftovers and the three Capacitor questions"):
  - **Waiting changes and a half-typed expense are in a file of the app's own** (`Kept` in `app.html`, `native/shell.js`, `KeepPlugin`). "Added" waits until it's written. Android, app killed within half a second
    of "Added": 0 of 5 kept before, 5 of 5 after. Not Preferences, as first suggested: on Android it answers before the file is on the phone.
  - **Found on the way:** the demo inside the apps would have used the owner's waiting changes. Never released; closed, with a test (`demo K2b`).
  - **Larger text:** both apps follow the phone's text size, up to twice as large. From about 1.35 times rows are stacked (`html.big`). `big-text` checks every screen at 316, 360 and 411 wide.
  - **`--all` prints how many suites are listed, how many ran and which need a phone.**
- **The leftovers:** one "~" on $10,000 and more; "<1%" for a small share; "Who favours what"; the 11 px note wraps instead; N10, L3 and one line of `ui-rules.md`.
- **The demo's credit** (the owner's words, 24 Dec: "Designed by Huaying, built with Claude."): at the foot of the demo's Settings only. The bar at the top has two rows, with the code's link and Start over, and scrolls away (the PM and the design reviewer).
- **Capacitor, the PM's three questions:** (1) sign-in will be the phone's own Google sign-in, giving a token to Firebase; never a web view. It isn't set up, so it has never been tried with a real account. (2) Capacitor is 9.2.1, with its
  recommended handling of the system bars, so the page needs no `--safe-area-inset-*` variables and there's no edge-to-edge plugin. (3) Waiting changes and drafts are in files; Firestore's own offline cache isn't used at all, and
  opening offline must not rely on it. Firebase is pinned at 13.3.0.
- **The app's ID is `io.github.zhuhy1994.yumtum`** on both phones (the owner: "io.github one"). Not registered yet: that's the owner's step in the Firebase console.
- **Google sign-in in the apps is written** (`SignInPlugin`): Android's own account picker, and on iOS Apple's sign-in window with Google's published way for apps. It has never been tried with a real account.
- **Android 14 found that Enter in the middle of a word saved the expense by itself.** Fixed (`v15 E1`). The live website has it too in an old Chrome (113), not in 145: a candidate for V14.6.1, if the owner wants it.
- **The full run on one commit found that the Android app could stay on "Connecting…"** (see `docs/v15-expert-tests.md`). Running only the changed tests had missed it.
- **For the designer (the PM asked):** when the Add form opens, Save hides fields that need scrolling: Date and everything after it on a 390 by 664 screen, Name too at 375 by 553, and From and Paid with at 440 by 796. Nothing says there's more below. Not changed.
- **V14.6 confirmed by the owner** ("yep 14.6"): it shows on the owner's phone, and saves made after the release reached the ledger. The save trace has nothing new since.
- **The Enter fix waits for V15** (the owner: "leave the Enter fix for V15"). No V14.6.1.
- **The complete run on `7b0dc69`, one part after another:** Mac 93 of 93 (102 suites listed, the other 9 need a phone or an app), website on Android 17, in Safari 59, our suites in the apps 13 and 5, the independent sets
  28 of 29 on Android 17 and 32 of 32 on iOS, rules 91, real SDK 6, restore 6. The one failure, a door left open by Google's library, was closed afterwards.
- **iOS D4, 20 times: 13 of 20, then 20 of 20.** Not midnight and not the app: the test tapped + while iOS was still zooming the app open. The builder had called it proof of the midnight fix after 3 runs, which was too few. The notes are corrected.
- **Pictures:** `design/pictures/change.png` is retaken with the <1% shares. The one with the keyboard up is still to do: the simulator keeps its keyboard hidden.
- **Waiting for the owner:** registering the two apps in Firebase, and the last line of the demo's credit ("Code and licence on GitHub", or "Licence").
- **The PM's round 2, after the tech-lead's second review** (branch only; no push without the PM's word): waiting changes that can't be read are never written over; the kill test 20 of 20; sign-in's messages, keep rules and key.
  What was done and how it was tested is in `docs/v15-expert-tests.md`. The owner registers the apps only after this.
- **The complete run on `68ace87`: everything passed.** 104 suites, each run somewhere (`docs/v15-where-tests-ran.md`), the independent sets 29 of 29 on Android 17 and 32 of 32 on iOS, the apps' files, the kill test 20 of 20,
  the release build, and rules 91, real SDK 6, restore 6.
- **Both apps are registered in Firebase** (the owner, 24 Dec). The ids and the apps' key are in `native/google.json`, on the owner's Mac only. The key answers both apps, and the database refuses anyone not signed in.
- **The demo's credit, last line:** "© 2026 Huaying · PolyForm Noncommercial", linking to the licence (the owner's ask, via the PM). One line at 320, light and dark.
- **V14.6 "Synced"** is confirmed by the owner, via the PM.
- **App sign-in: set up, reaches Google's screen, not yet tried with a real account** (the PM's words). The owner skipped the outsider check for now: Google's new-device verification got in the way. No account was added to either phone; Google's page data was cleared on the test Android phone, and the real
  app was removed from both. Trying it showed that iOS called the app "App" in its sign-in question: now "YumTum".
- **V15 is described as "built and tested on emulators with sample data"** (the PM).
- **V15 goes to the website** (the owner, via the PM: "Push the branch", then "Ship, offline in V15.1"). Opening offline moves to V15.1. The apps go along in the code and aren't released.

**V15 is live** (`530bcf9`, 24 Dec, on the owner's word through the PM: "Deploy it"). Backup `v15-pre` first; `main` fast-forwarded and pushed;
hosting only, the database rules didn't change. Checked live: the page and the demo are byte for byte the tested files, Settings says V15, no errors
in the demo. Still to come from the owner: one saved entry that says "Synced".

**Comments, a blind test** (the owner's idea, 24 Dec). Two fresh experts, one iOS and one Android, get only our comments with the code taken out. They
explain the hard parts, write the missing code, and show one effect in another setting. The answer key was written first, and their code is run against
our tests. The readability round waits for this: the experts' findings and the tech lead's list become one list, which the PM sees before any edit.

**The blind test, done.** Explaining the hard parts from our comments alone: iOS 16 of 20, Android 16.5 of 20. Writing the missing code: 13 of 15 and
15 of 18; every piece passed the tests it was first marked with, but four behaved differently from ours, two of them because a comment was wrong (when the
guess at the keyboard's height is used, and what a second swipe Back does). Both showed one effect in another setting. The comments say why very well; they
lose points on how, how long, and what happens when something fails for good. The keyboard part is the least clear (5 of 10 from both).
- One list, theirs and the tech lead's, waits for the PM before any edit. The experts also named nine points in the code, separate from the comments.
- Lesson: passing a short list of tests isn't proof. The wider form and search set did catch the wrong keyboard code.

**The comment round, done** (branch `docs/v15-comments`, not pushed). The owner's "Synced" check on V15 came through the PM. The PM approved the combined list, and settled the clash:
labels name the platform only ("iOS:", "Android:", "Website:", "Apps:"), a system version only where the behaviour depends on it, and YumTum's own versions out of comments.
- Ten comments that were wrong are right. The keyboard part starts with one list of its four cases. The main files start with what they are and why. The list of labels is in one
  place, "iOS and Android" in `app.html`.
- `native/README.md` is the showcase for the apps. The tests' guide has a "Where things are" table, and says what to run for a release of the website and of the apps.
- Only comments changed: every changed code file was parsed before and after and compared (74 files; the one difference is a comment inside the tests' page that `native/build.mjs`
  writes). The built page and demo are the live V15 ones, comments aside. Quick set and the apps' suites: 15 of 15.
- The nine points in the code are in the backlog (B11 to B19), each with how likely it is. B11 to B13 are for V15.1.
- Then matched to the tech lead's review, whose list the PM passed on: headers for the two Swift files Capacitor made (checked against its own template: unchanged), the six
  regression suites and `oracle-scenarios.js`; `native/README.md` in the review's shape; plain words for "first-fit decreasing" and CloseWatcher; the tests' guide says which files are
  tools. One change to code: `IOS_APP`, a name nothing used, is gone. Rerun after it: quick, apps and Summary suites, 27 of 27, and the page is the live one, comments and that name aside.
- Kept to the PM's rule over the review's wording: the regression headers don't name a version. The pointer to the overview is on `app.html`'s second line, because the build insists on the
  character set first.
