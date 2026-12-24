# The iOS and Android apps

The website's own page, inside an iOS app and an Android app, in a [Capacitor](https://capacitorjs.com) shell: one page to write and test, and native code only where a page can't do the job.

**Built and tested on emulators with sample data. Not in an app store; Google sign-in reaches Google's screen but isn't yet tried with a real account.**

Why it was built this way: [`docs/native-app-plan.md`](../docs/native-app-plan.md), the decision record. What the tests found, and what became of it: [`docs/v15-expert-tests.md`](../docs/v15-expert-tests.md), the evidence.

## What's the same, and what differs
The page, its rules and its look are the same everywhere, and the website doesn't use this folder. These differ:

| | Website | iOS app | Android app |
|---|---|---|---|
| **Back** | Android: the browser tells the page (CloseWatcher). iOS has no Back | None. The demo has its own way out | The app hears it first. It closes what's open, then leaves the demo or puts the app away |
| **Keyboard** | Lies over the page. The form follows the part that's left | The same, and see-through, so the form's colour goes on underneath | Makes the whole page shorter, so the page compares its height with before |
| **Text size** | As designed | Follows the phone's, up to twice as large | The same |
| **Waiting changes** | In the browser's storage | In a file of the app's own | The same |
| **Sign-in** | Google's page | The system's sign-in window | Android's own account list |
| **Area behind the clock** | The browser's bar is there | The page starts below it | The same |

Each place in the code has a label ("iOS:", "Android:", "Apps:"). The list of labels is at "iOS and Android" in [`app.html`](../app.html).

## What the apps add (native code)
- **Keep**, files for what must outlast the page: changes waiting to save, and a half-typed expense. Inside an app, a page's own storage reaches the phone up to a second late, and may be cleared. Keep answers only once
  the file is written, and never takes a file it can't read for an empty one. [`KeepPlugin.swift`](ios/App/App/KeepPlugin.swift), [`KeepPlugin.java`](android/app/src/main/java/io/github/zhuhy1994/yumtum/KeepPlugin.java)
- **SignIn**, Google sign-in, because Google doesn't allow its page inside an app. The page gets a token to give to Firebase. [`SignInPlugin.swift`](ios/App/App/SignInPlugin.swift),
  [`SignInPlugin.java`](android/app/src/main/java/io/github/zhuhy1994/yumtum/SignInPlugin.java)
- **The Android screen** starts again if Android stops the page's process, and passes on a new text size. [`MainActivity.java`](android/app/src/main/java/io/github/zhuhy1994/yumtum/MainActivity.java). The iOS one only adds the two plugins:
  [`CapacitorView.swift`](ios/App/App/CapacitorView.swift)
- **Between the page and the phone:** [`shell.js`](shell.js), which the page knows as `window.YumTumShell`. It also asks again when an answer from the phone gets lost.

## How it's tested
The last full run was on 24 Dec 2026, on commit `68ace87`, on an iOS simulator and an Android 17 emulator. Everything passed. The commits since then changed words, one test's tolerance and the iOS app's name.

| What | Passed | Command, in the repo |
|---|---|---|
| Our suites, inside the Android app: real taps, keyboard and Back | 13 suites | `node .audit/run.mjs --app` |
| Our suites, inside the iOS app: no real touches | 5 suites | `node .audit/run.mjs --app-ios` |
| Independent set for iOS, written by a tester who hadn't seen ours: real touches and keyboard | 32 of 32 | `native/expert-tests/ios/run.sh` |
| Independent set for Android, the same way | 29 of 29 | `node native/expert-tests/android/run.mjs` |
| The apps' own files when they can't be read | iOS 4 of 4, Android 8 of 8 | `node native/device-tests/files-ios.mjs`, `files.mjs unread` |
| Android app closed right after "Added": is the expense still there? | 20 of 20 | `node native/device-tests/files.mjs kill 20` |
| Android's release build still has what's only called by name | 4 of 4 | `node native/check-release.mjs`, after `./gradlew assembleRelease` |

On a computer, `node .audit/run.mjs apps` plays the phone: files that can't be read or written, lost answers, and every way sign-in can fail. Which suite ran where: [`docs/v15-where-tests-ran.md`](../docs/v15-where-tests-ran.md).

## Build and run
Needs Xcode 27, Android Studio with Android 17's SDK, and Node 24.

1. `npm ci && node build.mjs` in the repo, then `npm ci` here.
2. `node build.mjs` here for the real app, or `node build.mjs --test` for the tests' app: made-up data, never the real ledger. It makes `www/`, the files inside the apps, from the website's build. Google's three database files go
   inside too, so nothing is fetched to open the app.
3. `npx cap sync`, which copies `www/` into both projects.
4. **iOS:** `xcodebuild -project ios/App/App.xcodeproj -scheme App -destination 'platform=iOS Simulator,name=iPhone 18 Pro Max' -derivedDataPath ios/DerivedData build`
5. **Android:** `./gradlew assembleDebug` in `android/`, with `JAVA_HOME` set to Android Studio's own Java.

**Sign-in needs three ids** in `native/google.json` (not in git): `{ "webClientId": "…", "iosClientId": "…", "apiKey": "…" }`, from `npx firebase apps:sdkconfig`. All three are public; the database rules decide who gets in. Without the
file, the app says sign-in isn't set up. The key is the one Firebase makes when an app is registered, limited to Firebase's APIs. The website's key only answers the website, and a key limited to one app doesn't work, because Firebase's web
code doesn't say which app it's in (tried 24 Dec).

Never commit `www/`, `google-services.json` or `GoogleService-Info.plist`. They're in `.gitignore`.

## Not done yet
- A sign-in with a real Google account, and one with an account that isn't a member.
- Real phones, Android 15 and 16, and two checks on a small iOS phone.
- Opening the ledger with no connection. The app opens; the ledger doesn't yet.
- An app store.
