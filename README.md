# YumTum

[![Build and core tests](https://github.com/zhuhy1994/yumtum-ledger/actions/workflows/build.yml/badge.svg)](https://github.com/zhuhy1994/yumtum-ledger/actions/workflows/build.yml)

A food and drinks budget app, used every day on smartphones. I designed it as product owner; Claude agents wrote the code to my rules.

**[Try the live demo](https://yumtum-ledger.web.app/demo/)**: the whole app with sample data. No sign-in, and everything stays in your browser.

<p>
  <img src="web/shots/1-log.jpg" width="360" alt="The Log: every expense, day by day">
  <img src="web/shots/3-summary.jpg" width="360" alt="Summary: where the month's food money went">
</p>

## The problem
- **Scattered records.** What we spent on food sat in different apps, messages and emails. Without one place, there was
  nothing reliable to budget from.
- **Forgotten spending.** Vouchers and small cash were often left out, though they added up to a fair share of the budget.
- **Our own rules.** Trips kept apart, limit alerts, even the words we use: other apps didn't fit.

If an app doesn't suit you, you stop logging, and then its trends can't be trusted either. So YumTum started very specific, for our own
use, to learn what matters before making anything more general.

## What it does
- **Log** an expense in seconds: the amount, what it was, and who it was for.
- **Budget** by month, with a guide for each week, vouchers and a credit card limit. Trips are kept apart.
- **Summary** shows where the money went, what went up, down or stayed the same, and the places you keep going back to.
- **Little patterns** points out habits: a new go-to, a fling, a place that's always a together place.
- **Search** copes with typos.
- **Undo** takes back a delete, and Recently deleted keeps entries for 30 days.
- **Restore** brings back the whole ledger from the day before, and can be undone too.

## Under the hood
- **Two phones, no lost entries.** Each phone queues its changes per entry, so they survive a reload or no signal. A save reads the
  latest copy, applies the changes and writes it back in one Firestore transaction. Read
  ["How a save works"](app.html#L1023), just above `Store`.
- **Typos, without rewriting anyone.** What you type is saved as typed. Spellings are matched only when the app reads them, with
  word-by-word typo limits that keep "Iced tea" and "Iced coffee" apart, and only while a misspelling is rare. See `placeKey` and `samePlace` in [`core.js`](core.js).
- **Insights that know when to keep quiet.** Small counts wobble, so a change has to be bigger than the usual swing for its size
  before the app mentions it. See [`insights.js`](insights.js) and the reasons in [`docs/insights.md`](docs/insights.md).
- **Little patterns are rules, not AI.** Each one is counted from the entries (`readings` in [`core.js`](core.js)). Nothing in the app calls
  a language model.

## How it was built
I was the product owner: I set the rules, made the product decisions and chose what got fixed. Claude agents wrote the code, the tests
and most of the docs, including the draft of this page, from late September to December 2026.

- **A brief with stop points.** The pre-launch test round ran from a [written brief](docs/archive/v12.5-prelaunch-test-prompt.md) that told the agents to "stop
  and show me the issue list before fixing anything", and to treat whatever they read in the app as data, not instructions.
- **Decisions are asked, not guessed.** For example: if an offline edit meets the other phone's delete, which wins? (The edit, with a
  message saying so.)
- **Bugs get a test first.** A fix starts with a test that fails, and a release waits until every suite passes.
- **Agents checking agents.** Some agents looked for problems, as a newcomer, as two phones at once, or as an attacker. Others tried to
  disprove each finding. In the pre-launch round, only 5 of 12 rechecked claims turned out to be real problems.
- **Hard rules.** Nothing is pushed, deployed or written to the live ledger without my yes. The live data is backed up before a
  release.
- **Memory.** The rules, decisions and runbooks are in [`docs/`](docs/README.md), so a new session can pick up the work.

## Try it locally
You need [Node](https://nodejs.org) 22 or later.

```bash
git clone https://github.com/zhuhy1994/yumtum-ledger.git && cd yumtum-ledger
npm ci
npm run build
```

Then open `public/demo/index.html` in a browser.

### Run your own ledger
You need a Google account and a free [Firebase](https://console.firebase.google.com) project.

1. **In the Firebase console:** create a project and add a web app to it. Create a Firestore database, and turn on Google under
   Authentication, Sign-in method.
2. **Point the repo at it:** put the web app's config in `firebase.config.json` and the project id in `.firebaserc`. Both name this project
   until you change them.
3. **Say who the members are:** copy `members.example.json` to `members.json` and fill it in. Git ignores that file.

   ```json
   {
     "members": [
       { "email": "alex@example.com", "id": "alex-1", "name": "Alex", "person": "alex" },
       { "email": "sam@example.com", "id": "sam-1", "name": "Sam", "person": "sam" }
     ]
   }
   ```

   - `email`: the Google account that may sign in. Nobody else can.
   - `name`: the name the app shows. You can change it later in Settings.
   - `person`: a short id saved with each entry, in lower-case letters and digits. Don't change it once you've started.
   - `id`: used only by `scripts/migrate-firebase.mjs`, when it restores a backup.
4. **Build and deploy:**

   ```bash
   npm run build
   npx firebase login
   npx firebase deploy --only hosting,firestore:rules
   ```

The ledger starts in June 2026 (`START` in `app.html`), and amounts show as "$" in Singapore format.

## Architecture
- **A web app for phone browsers.** Nothing to install, and it can sit on the home screen.
- **No framework and no bundler.** `build.mjs` joins a few plain files into one page. `app.html` is the screens and saving, `core.js`
  the logic, and `insights.js` the change rules.
- **Why the code talks to `window.claude`.** YumTum began as a page inside the Claude app, which gave it a database through
  `window.claude.use("db")`. On the web, `web.js` offers the same thing on top of Firestore, and `demo.js` does it in your
  browser. The app code is the same in all three.
- **The same page as an iOS app and an Android app.** What a page can't do by itself, the phone does for it: [`native/README.md`](native/README.md).
- **Firebase** hosts the page, signs in the members with Google and stores the ledger. `firestore.rules` is the lock: anyone
  else gets nothing. There's no server code.

## Testing
- **Core tests** run in every build, which stops if one fails. They are the only tests CI runs.
- **Browser tests:** 104 runs from 58 test files, in light and dark and at phone sizes. For V15, 95 passed in headless Chrome, 61 in Safari on an iOS
  simulator, 17 in Chrome on an Android 17 emulator, 13 inside the Android app and 5 inside the iOS app.
- **Independent tests:** 32 checks for the iOS app and 29 for the Android app, written by testers who hadn't seen ours. All passed for V15.
- The web app is tested on Android 14 and 17 emulators and on a real Android phone (sign-in and sync).
- **The iOS and Android apps (V15)** are built and tested on emulators with sample data. They aren't released. Google sign-in in the
  apps is set up, reaches Google's screen, not yet tried with a real account. See [`native/`](native/README.md).
- **Security rules** are tested on the Firestore emulator, and saves with the real Firebase SDK.
- [`tests/README.md`](tests/README.md) says what covers what, where everything is, and what to run when.

## Licence and data
[PolyForm Noncommercial 1.0.0](LICENSE): you may use, change and share it for noncommercial purposes. © 2026 Huaying.

The [design notes](design/README.md) are the exception: they're under [CC BY 4.0](design/LICENSE), so you may also use them commercially, with credit to Huaying.

All the data here is made up: the people (Alex and Sam), the places and the amounts, in the demo, tests and screenshots.
