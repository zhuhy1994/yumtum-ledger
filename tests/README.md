# Tests

Everything runs on made-up data. No test touches the live database.

## Which to run

| When | Run | Takes |
|---|---|---|
| Any change | `node .audit/run.mjs quick` | about a minute |
| Before a commit | `node .audit/run.mjs --changed` | only what your changes can break. It says which, and which phone runs are worth adding |
| Working on one part | `node .audit/run.mjs add saving` | those areas |
| Keyboard, Back, swipes, sheets | add `--android phone`, and `--webkit add` for iOS | a few minutes each |
| `native/` | `--app` and `--app-ios` | a few minutes each |
| A release of the website | `npm test` (every suite), `--webkit`, `--android`, and the rules tests below | everything on the website |
| A release of the apps | the same, then `--app`, `--app-ios`, the independent sets, `native/device-tests/` and `native/check-release.mjs` | everything |

Build first (`node build.mjs`). That also runs the core logic tests.

`--changed` compares with `main`. It reads which part of `app.html` each changed line is in, so a change to Summary doesn't run the Add form's suites.
A change to words only runs nothing. The map from parts to areas is in `.audit/groups.mjs`, and the runner stops if a suite has no area.

## Where things are

| What | Where |
|---|---|
| The suites: what's checked | `tests/*.test.js`, one file each. A suite can run at several sizes. `tests/hunt-entries-*.js` are suites too: six bugs from the pre-launch hunt that must never come back (`regress-…`) |
| The runner, and the list of suites with their size and data | `.audit/run.mjs` (`SUITES`) |
| Which suites a change needs | `.audit/groups.mjs` |
| The core logic tests, run by every build | `tests/core.test.js` |
| Made-up data | `.audit/make-seeds.mjs` writes `.audit/db-seed.json` and `.audit/seed-*.json` |
| Stand-ins | `.audit/fb-mock.js` (Firebase), `.audit/fake-db.js` (the Claude app's database), `.audit/fake-native.js` (the phone, for the apps) |
| The Android test phone | `.audit/android.mjs` |
| Security rules, the real Firebase SDK, restoring a backup | `tests/*.test.mjs` |
| The apps: their files on a phone, their release build | `native/device-tests/`, `native/check-release.mjs` |
| The independent sets | `native/expert-tests/` |
| What ran where for the last release | `docs/v15-where-tests-ran.md` |

**Tools, not suites.** Nothing runs these for you:
- `tests/oracle-*`: the Summary's figures worked out a second way, by code that shares nothing with ours. `node tests/oracle-run.mjs` compares the two (`oracle-scenarios.js` says on which made-up ledgers, `oracle-seeds.js`
  makes them, `oracle-page.js` reads the page, and `oracle-coverage.js` says how many of a rule's edges a ledger reaches).
- `.audit/insights-sim.mjs` and `insights-stress.mjs`: try a change to the Summary's rules on whole months.
- `.audit/user.mjs`: uses the app step by step, for a reviewer who doesn't know the code. `.audit/scale.js`: ten times the entries. `.audit/probe-*.js`: measure contrast, sizes and focus; `sweep` uses the first.
- `.audit/preview.html`, `open-sheet.html` and `frame.html`: pages to open by hand.

## The areas

| Area | What it covers |
|---|---|
| `log` | Entries, weeks, the budget card, dragging, the dock |
| `add` | The Add and Edit form, its bubbles, the keyboard, double taps |
| `summary` | Charts, the monthly report, Repeat visits. Figures are worked out a second way (`accuracy`) |
| `settings` | Names, groupings, blocked dates, budgets |
| `search` | Search and its filters |
| `saving` | Two phones at once, offline, changes waiting to save, backup and restore |
| `welcome` | The welcome page, signing in on a Firebase stand-in, the private page |
| `demo` | The demo |
| `look` | Colours, contrast, sizes, and nothing sideways, on every screen |
| `phone` | What only a real phone does: Back, swipes, its keyboard, turning it |
| `apps` | What only the iOS and Android apps do |

## Where each one runs

| | iOS | Android |
|---|---|---|
| **Website** | `--webkit`: Safari in the iOS Simulator. No real touches | `--android`: Chrome on the emulator, with real touches, the keyboard and Back |
| **App** | `--app-ios`: inside the app. No real touches | `--app`: inside the app, as above |

- With no phone named, suites run in Chrome on the Mac, at phone sizes, shared between four windows.
- A phone has one size, so a suite that runs at several sizes on the Mac runs once there.
- `keyboard-slow` runs the page at a quarter of the speed, like a slower phone. `late-keyboard-side` plays a phone on its side.
- Set up the phones: Android Studio with the Android 17 image (Google Play, arm64), and a booted iOS Simulator. The apps need building first: `native/README.md`.

## The independent sets
`native/expert-tests/` holds two sets, for the iOS and the Android app, written by testers who hadn't seen ours. They stay separate: they check us from outside.
Run them for a change in `native/`, the keyboard or sheets, and before a release of the apps. The iOS one has what ours lacks: real touches on iOS's own keyboard, in the same engine as Safari.

## Security rules and the real Firebase SDK
Needs Java 21.

```bash
npx firebase emulators:exec --only firestore --project demo-yumtum "node tests/rules.test.mjs && node tests/web-emulator.test.mjs && node tests/restore-script.test.mjs"
```

`rules` covers who can read and write what, `web-emulator` saves through the real SDK, and `restore-script` puts a computer backup back.

## Adding one
1. Write the test first and watch it fail.
2. Add it to `SUITES` in `.audit/run.mjs`, and to one area in `.audit/groups.mjs`.
3. For new made-up data, edit `.audit/make-seeds.mjs`, never the JSON files.

File names follow the version or round that added them (`v136`, `h3`). The areas are how to find them.
