# Native app plan: one codebase for iPhone, Android and the web

> **Started again** on 22 Dec 2026 (the owner): an iOS and Android app to show, built with Capacitor, with no store fees for now.
> The order is in "Steps from 22 Dec" at the end; the rest of this page is the older plan.
>
> Written before V13. The move to Firestore, the data copy, sign-in and the web app are done. The iPhone and Android apps are
> what would be left.

## Recommendation

1. **Wrap the existing page with Capacitor** for the iOS and Android apps. Serve the same files as the web app.
2. **Move the data to Firebase Firestore** with Google sign-in for Alex and Sam.

The app code stays one codebase: `app.html` + `core.js` + `parser.js`. Only the storage adapter changes.

## Why Capacitor

| Option | Codebases | Reuses v5 | Verdict |
|---|---|---|---|
| **Capacitor** (native iOS/Android shell around the web app) | 1 | 100% | **Recommended.** Real installable apps with safe areas, status bar, haptics and offline. The same build is the web app. |
| PWA only (install from the browser) | 1 | 100% | Free and quick. On iPhone it's a home-screen web app, not an App Store app. Fine as a first step or a fallback. |
| React Native / Flutter | 1 | ~0% (rewrite) | Months of rework for no gain at this size. |
| SwiftUI + Jetpack Compose | 2 | 0% | Native Liquid Glass and Material You for free, but two apps to maintain. That rules it out. |

Liquid Glass is Apple's native material, and a web view can't use it. v5 already follows its rules in CSS:
- glass only on the floating layer;
- tinted, not opaque;
- solid fallbacks for Reduce Transparency and Increase Contrast.

On Android the same layer reads as a Material 3 floating toolbar.

## Why the data has to move

The current database only exists inside claude.ai artifacts. A phone app can't reach it. Options:

| Backend | Fit with today's code | Offline | Two people syncing live | Cost at your size |
|---|---|---|---|---|
| **Firestore** | Same documents (`months/{ym}`, `config/settings`, `config/weeks`) and the same live-snapshot model the page already uses | Built in | Yes | Free tier is far above your use |
| Supabase (Postgres) | Needs tables or JSON columns, and a new sync layer | Manual | Yes | Free tier fits |
| Local only (each phone keeps its own) | Already works (`localStorage`) | Yes | **No.** You and Sam would keep separate ledgers. | Free |

Firestore keeps the safety rules the ledger relies on:
- **Atomic, version-pinned writes** become transactions or update preconditions.
- **One write at a time per month:** the existing queue stays.
- **Size guard:** the existing 250 KB check stays under Firestore's 1 MiB document limit.
- **Daily backups:** a scheduled export.

## Steps (after you choose)

1. **Storage adapter:**
   - Add a Firestore implementation behind the existing `Store` interface (subscribe, write with version, size guard).
   - The UI code doesn't change.
   - The fake-database integration tests run against it unchanged.
2. **One-time copy:**
   - Export the artifact database (a backup JSON, as before every migration).
   - Import it into Firestore, then verify ids, amounts and counts match one for one.
   - The artifact stays as a read-only fallback until you're happy.
3. **Sign-in and rules:** Google sign-in. Security rules allow only your two accounts.
4. **Web app:** host the same `index.html` (e.g. Firebase Hosting) and make it installable (manifest + offline cache).
5. **Capacitor shells:**
   - iOS (Xcode) and Android (Android Studio) from the same files.
   - Test on the iOS Simulator and an Android emulator.
   - Then TestFlight or an APK for your phones.
6. **Distribution:**
   - iPhone: Apple Developer Program ($99/year) for TestFlight or the App Store. Without it, a free install from Xcode must be re-signed every 7 days.
   - Android: install the APK directly (free), or Google Play ($25 once).

## Decisions needed from you

1. **Backend:** Firestore (recommended), Supabase, or local-only?
2. **iPhone install route:** Apple Developer account, or start with the home-screen web app?
3. **Sign-in:** Google accounts for both of you?

## Steps from 22 Dec 2026

Each step has its own branch, with tests first. Nothing is released without the owner's yes.

1. **Waiting entries.**
   - **1a, live in V14.4:** the app asks the browser to protect its storage, and says so when a change can't be kept on the phone.
   - **1b, scoped below, not built:** opening offline while signed in. It waits until after step 2 (the PM, 22 Dec).
2. **Android, live in V14.5:** `node .audit/run.mjs --android` runs the suites on an Android 17 emulator, and on Android 14 with `--device android-14`.
   Back (button and swipe), the keyboard, the dock and the bubbles are fixed there. Google sign-in, saving and syncing work on the owner's own Android phone (22 Dec). Still to do there: Add to Home Screen.
3. **The Capacitor apps:** projects, then free builds on the owner's devices and on emulators. Sign in with Apple, a privacy policy page and data
   deletion are prepared, so the stores need only the fee and the form.

### 1b: opening offline while signed in

Today a phone with no connection can't open the app at all: the page and Google's sign-in and database files are fetched every time, and
membership is checked with the server before anything shows.

| Part | What it needs | Used by the native apps too |
|---|---|---|
| **App files** | A service worker that keeps the page and the three Firebase files, takes the new version whenever there's a connection, and leaves sign-in's own addresses (`/__/`) and the demo alone. | No: they carry their files inside |
| **Sign-in** | Firebase already keeps a person signed in without a connection (read in its code; to be proved by a test). The app has to remember the member's id and names, open on those, and check with the server once there's a connection. | Yes |
| **The ledger** | A last copy on the phone, which is new: today none is kept. Signing out, or losing access, must delete it. | Yes |
| **Waiting entries** | They're already laid over whatever the app shows, so they appear in the Log as soon as the ledger opens. The pill needs a wording for "last copy from…". | Yes |
| **Backups** | The daily copy must only ever be made from the server's data, never from the phone's last copy. | Yes |

- **Double entries:** a waiting entry keeps its id, so sending it twice still gives one entry. Doubles come from people typing it again because
  they can't see it; showing waiting entries fixes that.
- **Use the app's own copy, not Firestore's offline cache.** That cache also keeps its own list of unsent writes, so an old backup or trace could be
  sent days later.
- **An older edit can win.** If both phones change the same entry, the one that saves last wins, even if it was changed first. That's so today; long offline
  spells make it likelier. The PM's pick is that the newest edit
  wins instead (22 Dec); the owner can still veto it.
- **It can't work** the first time a phone opens the app, or after signing out.
- **Verdict: it isn't small.** It touches the welcome card, the Store, backups, sign-out and the build. It needs its own branch and its own yes.

## V15 plan (23 Dec 2026)

Branch `feature/v15-apps`, on GitHub since 24 Dec. The apps are in `native/` (see its README): built and tested on emulators with sample data, not released.

### Done: the shell
Both apps open the welcome page, the demo and, on the tests' stand-in, the ledger. Android's Back, the keyboard and the space under the clock work.

### Next: opening offline (1b)
| Part | How |
|---|---|
| **The last copy** | Each time the server sends a document, the phone keeps it, with the time and the member's id and names. |
| **Where it's kept** | Website: the browser's storage, as the waiting entries are. Apps: a file of the app's own as well, for the waiting entries too, because a phone short of space can clear an app's web storage. |
| **Opening** | The last copy shows at once, with the waiting entries on top and the time of the copy in the pill. The server's version replaces it when it arrives. |
| **Membership** | Checked as soon as there's a connection. Refused, or signed out: the copy is deleted. |
| **Backups and restore** | Only ever from the server's data. With no connection they wait. |
| **Newest edit wins** | One small function in `core.js`, called in one place, inside the save's transaction. To go back to today's rule, that function returns "mine". |
| **The website's files** | A service worker, last and on its own, because it's the only part that can affect people already using the site. |

"Newest" goes by each phone's own clock. It covers entries. Settings and weeks carry no time per item, so there the last one saved still wins.

### Risks
- **Google sign-in:** set up, reaches Google's screen, not yet tried with a real account. Both apps are registered (the owner, 24 Dec). Seen on Android 17: Google's own page for adding an account. Seen on iOS: Apple's question, and Cancel; Google
  accepts the iOS app's request (asked from the Mac). The check with an outsider's account ("This YumTum is private") was skipped for now: Google's new-device verification got in the way.
- **The apps have a Firebase key of their own,** because the website's only answers the website.
- **The app's id** is `io.github.zhuhy1994.yumtum` on both phones (the owner, 24 Dec: "io.github one"), registered in Firebase. Changing it means registering again.
- **iPhone:** a free install stops after 7 days and has to be put on again from the Mac.
- **Phone backups:** Android's are off for the app, so an old waiting list can't come back on a new phone and be sent again. iPhone's need a small piece of code.
- **Website and app on one phone** are two devices to the ledger, each with its own waiting entries.

### What needs the owner's phones
Real Google sign-in, syncing between two real phones, how fast it opens, and how the swipes feel. Before that, the real database code can be
tested in both apps against Firebase's emulator.
