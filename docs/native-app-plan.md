# Native app plan: one codebase for iPhone, Android and the web

> **On hold** since 20 Dec 2026 (the owner). Nothing here is being built.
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
| **Firestore** | Same documents (`months/{ym}`, `config/settings`, `config/weeks`) and the same live-snapshot model the page already uses | Built in | Yes | Free tier is far above your use (about 550 entries in 5 months) |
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
