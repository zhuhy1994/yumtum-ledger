# The iOS and Android apps

**Built and tested on emulators with sample data. Not released.**

## What this is, and why
YumTum is one web page. Here the same page runs inside an iOS app and an Android app, in a [Capacitor](https://capacitorjs.com) shell: a small native app
that shows a page and lets it ask the phone for things.

- **One page, not three apps.** A fix or a new feature is written once, and the website's tests check it for all three.
- **The website doesn't notice.** Its build, tests and hosting don't use this folder.
- **Native code only where a page can't do the job.** That turned out to be four things, below.

## What the phone does for the page

| The page needs | Why the page can't | What does it |
|---|---|---|
| Changes waiting to save, and a half-typed expense, safely on the phone | Inside an app, a page's storage reaches the phone up to a second late, and the phone may clear it when it's short of space | `KeepPlugin.java`, `KeepPlugin.swift`: one small file each, and an answer only once it's written |
| Google sign-in | Google doesn't allow its sign-in page inside an app | `SignInPlugin.java` (Android's own account list), `SignInPlugin.swift` (the system's sign-in window, OAuth 2.0 with PKCE) |
| Back, on Android | It goes to the app before the page | `shell.js`: closes what's open, then leaves the demo or puts the app away |
| The phone's text size | iOS doesn't pass it on to a page. Android only does when the page is made | `shell.js` on iOS, `MainActivity.java` on Android |

The page asks for all of it through one object, `window.YumTumShell`, made by `shell.js`. On the website it isn't there.

## Where iOS and Android differ
The whole list, and the labels that mark each place in the code, are at "iOS and Android" in [`app.html`](../app.html). The keyboard differs most: iOS lays a see-through keyboard over
the page, while Android makes the whole page shorter.

## Problems the tests found, and what fixed them

| What happened | The fix |
|---|---|
| Android: 2 starts in 20 stayed on "Connecting…", because the phone's answer got lost while a page was opening | The files are asked again until there's an answer, each time with what's current. 0 in 70 since |
| A waiting list that couldn't be read was taken for an empty one, and written over | It's set aside as it is, the person is told, and it's tried again at every start |
| "Added" waited only for the newest write to the phone | It waits for every write under way. Closed right after "Added", the app kept the expense 20 times out of 20 |
| Android's release build removes code that's only called by name, which would break saving and sign-in | Keep rules (`proguard-rules.pro`), and `check-release.mjs`, which looks inside the release build |
| Android closes the app when it stops the page's process | The screen is made again, and what was waiting is still there |
| iOS: the Log showed through the keyboard | The form's own colour goes on underneath |

Two sets of tests written by testers who hadn't seen ours, one for each app, found some of these. The rest of their findings: [`docs/v15-expert-tests.md`](../docs/v15-expert-tests.md).

## What's in this folder

| File | What it is |
|---|---|
| `build.mjs` | Makes `www/`, the files inside the apps, from the website's build. Google's three database files go inside too, so nothing is fetched to open the app |
| `shell.js` | What the page needs from the phone, in front of the page |
| `ios/`, `android/` | The two projects. Written by Capacitor, then given YumTum's icon, colours and plugins |
| `capacitor.config.json` | The app's id and name |
| `device-tests/`, `check-release.mjs` | The apps' files on a phone, and the release build |
| `expert-tests/` | The two independent sets |

## Build and run
Needs Xcode 27, Android Studio with Android 17's SDK, and Node 24.

1. `npm ci && node build.mjs` in the repo, then `npm ci` here.
2. `node build.mjs` here for the real app, or `node build.mjs --test` for the tests' app: made-up data, never the real ledger.
3. `npx cap sync`, which copies `www/` into both projects.
4. **iOS:** `xcodebuild -project ios/App/App.xcodeproj -scheme App -destination 'platform=iOS Simulator,name=iPhone 18 Pro Max' -derivedDataPath ios/DerivedData build`
5. **Android:** `./gradlew assembleDebug` in `android/`, with `JAVA_HOME` set to Android Studio's own Java.

## Test
With the tests' app built, in the repo:

| What | Command |
|---|---|
| On a computer, with a pretend phone: files that can't be read or written, lost answers, every way sign-in can fail | `node .audit/run.mjs apps` |
| Android app, on the emulator, with the real Back and keyboard | `node .audit/run.mjs --app [suites]` |
| iOS app, on the booted simulator. No real touches, so the keyboard is checked by the independent set | `node .audit/run.mjs --app-ios [suites]` |
| The apps' own files | `node native/device-tests/files.mjs` (Android), `files-ios.mjs` (iOS) |
| The release build, after `./gradlew assembleRelease` | `node native/check-release.mjs` |
| The independent sets | `expert-tests/android/run.mjs`, `expert-tests/ios/run.sh` |

The last complete run is in [`docs/v15-where-tests-ran.md`](../docs/v15-where-tests-ran.md): every suite, and both independent sets (32 checks on iOS, 29 on Android), passed on one commit.

## Not there yet
- **Real phones.** Everything here ran on a simulator and emulators.
- **Google sign-in: set up, reaches Google's screen, not yet tried with a real account.** Both apps are registered in the Firebase project. The ids go in `native/google.json` (not in git):
  `{ "webClientId": "…", "iosClientId": "…", "apiKey": "…" }`, from `npx firebase apps:sdkconfig`. All three are public ids; the rules decide who gets in. Without the file, the app says sign-in isn't set up.
- **The apps' Firebase key.** The website's key only answers the website: it refuses the Android app (`https://localhost`) and the iOS app, which sends no address (tried 24 Dec). A key restricted to an Android or iOS *app*
  won't work either: Firebase's web code doesn't send the app's name or certificate. So the apps use the key Firebase makes when an app is registered, limited to Firebase's APIs and with no app restriction.
- **Opening the ledger offline.** The app opens; the ledger doesn't yet. See [`docs/native-app-plan.md`](../docs/native-app-plan.md).
- Never commit `www/`, `google-services.json` or `GoogleService-Info.plist`. They're in `.gitignore`.
