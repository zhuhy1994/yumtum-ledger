# The iOS and Android apps (V15)

**Built and tested on emulators with sample data. Not released.**

The same page as the website, in a [Capacitor](https://capacitorjs.com) shell. The website's build, tests and hosting don't use this folder.

| File | What it is |
|---|---|
| `build.mjs` | Makes `www/`, the files inside the apps, from the website's build. Google's three database files go inside too, so nothing is fetched to open the app |
| `shell.js` | What the page needs from the phone: Android's Back, the way out of the demo and, later, Google sign-in. The page asks for `window.YumTumShell` |
| `KeepPlugin.java`, `KeepPlugin.swift` | Waiting changes and a half-typed expense, one small file each, in the app's own folder. The page's storage reaches the phone late and can be cleared; Capacitor's Preferences answers before the file is written |
| `ios/`, `android/` | The two projects. Written by Capacitor, then given YumTum's icon and colours |
| `capacitor.config.json` | The app's id and name |

## Build and run
Needs Xcode 27, Android Studio with Android 17's SDK, and Node 24.

1. `npm ci && node build.mjs` in the repo, then `npm ci` here.
2. `node build.mjs` here for the real app, or `node build.mjs --test` for the tests' app: made-up data, never the real ledger.
3. `npx cap sync`, which copies `www/` into both projects.
4. **iPhone:** `xcodebuild -project ios/App/App.xcodeproj -scheme App -destination 'platform=iOS Simulator,name=iPhone 18 Pro Max' -derivedDataPath ios/DerivedData build`
5. **Android:** `./gradlew assembleDebug` in `android/`, with `JAVA_HOME` set to Android Studio's own Java.

## Test
With the tests' app built, in the repo:
- **Android:** `node .audit/run.mjs --app [suites]`, on the emulator, with the real Back and keyboard.
- **iPhone:** `node .audit/run.mjs --app-ios [suites]`, on the booted simulator. No real touches there, so the keyboard is checked by eye.

`shell` (`tests/shell.test.js`) covers what only the apps can get wrong. The other suites are the website's own.
- **On the Mac:** `node .audit/run.mjs apps` runs the apps' page with a pretend phone (`.audit/fake-native.js`): files that can't be read or written, lost answers, and every way sign-in can fail.
- **The apps' files, for real:** `node native/device-tests/files.mjs` (Android emulator) and `files-ios.mjs` (iOS Simulator).
- **The release build:** `node native/check-release.mjs`, after `./gradlew assembleRelease`.

## Not there yet
- **Google sign-in: set up, reaches Google's screen, not yet tried with a real account.** The phone shows its own sign-in and gives a token to Firebase (`SignInPlugin`). Both apps are registered in the Firebase project. The ids go in
  `native/google.json` (not in git): `{ "webClientId": "…", "iosClientId": "…", "apiKey": "…" }`, from `npx firebase apps:sdkconfig`. All three are public ids; the rules decide who gets in. Without the file, the app says sign-in isn't set up.
- **The apps' Firebase key.** The website's key only answers the website: it refuses the Android app (`https://localhost`) and the iOS app, which sends no address (tried 24 Dec). A key restricted to an Android or iOS *app*
  won't work either: Firebase's web code doesn't send the app's name or certificate. So the apps use the key Firebase makes when an app is registered, limited to Firebase's APIs and with no app restriction.
- **Opening the ledger offline.** The app opens; the ledger doesn't yet. See `docs/native-app-plan.md`.
- Never commit `www/`, `google-services.json` or `GoogleService-Info.plist`. They're in `.gitignore`.
