# The independent tests for V15, finding by finding

Two testing agents, one for iOS and one for Android, wrote their own tests for the V15 apps from clean copies, without seeing ours (23 Dec 2026).
This page says what became of each finding. The tests are in `native/expert-tests/`, and their own reports are the `RESULTS.md` files there.

**How to read it**
- **Website** means the site as it was on 24 Dec, V14.5. "Yes" means it was repeated on that code: on Android in Chrome with real touches, unless it says otherwise.
- **Fixed** means on the branch `feature/v15-apps`. The rows marked **V14.6** are also live on the website, since 24 Dec.
- Each test named failed before its fix and passes after it.

## Fixed

| Finding | Website? | What was done | Tests |
|---|---|---|---|
| A second tap on Save, about 0.45 s later, opens an empty form over the saved expense (**V14.6**) | **Yes** | Taps where Save was are ignored for 0.5 s instead of 0.3. Someone adding two in a row taps + from about 0.54 s, and that still opens a new form. One form saves once, whatever the timing | `e2e G1c`, `G1e`; iOS B6; Android 15 |
| A half-typed expense is gone if the phone closes the page (**V14.6**) | **Yes** | The next + brings it back, with Discard. On that phone only, for up to 7 days, and nothing saves without Save (the owner's yes, 24 Dec) | `draft`; Android 17 |
| On its side with the keyboard up, the form's title covers the box being typed in (**V14.6**) | **Yes**, all three boxes | The box stays below the title. With under 170 px above the keys, the title scrolls away | `late-keyboard-side`, `late-keyboard-low`; Android 10 |
| + just after midnight can give yesterday's date, for up to a minute (**V14.6**) | Yes, from the code | Opening the form checks the day first | `draft H1`, which failed before the fix and passes after. iOS D4 can't show it: see below |
| The welcome page opens with a keyboard ring around "Try the demo" on phones (**V14.6**) | **Yes** | On a touch screen the focus starts on the card | `web G1f` |
| With a physical keyboard on iOS, Save hangs mid-screen | **Yes**, on iOS: in Safari in the simulator on the live demo, about 220 pt too high. Not on a Mac | The page kept room for keys that were never there. Now only where it can't measure them | `real-keys` |
| The Log shows behind the see-through iOS keyboard | From the Home Screen: likely, not shown | The form's colour goes on underneath, upright and sideways | iOS A6 |
| Android app: the box being typed in is hidden behind Save or the dock | No | The page now knows the keyboard is up there. The unseen dock takes no taps | `keyboard`, `keyboard-slow`; Android 09a, 09b, 10, three runs each |
| Android app: it never knows it's offline, so changes go out 8 to 12 s late | No | One permission was missing. They now go out in about 0.2 s | Android 20 |
| Android app: if the web engine stops, the app closes | No | The page is made again | Android 18 |
| The apps' demo says "in this browser", and its bar stops short of the sides | No | Its own wording, and the bar goes from side to side | `demo` in the apps |
| Android app: a save is lost if the app stops just after "Added" | Rarely: see below | Waiting changes and a half-typed expense are now in a file of the app's own, on both phones, and "Added" waits until it's written. App killed within half a second of "Added": 0 of 5 kept before, 5 of 5 after | `shell F1` to `F5`; Android 15, 16, 17; iOS D2 |
| Settings always says waiting changes are "not protected" | The website shows the browser's own answer | True now in the apps: the phone doesn't clear an app's own files, so it says "protected" | `shell F5` |
| Text ignores the phone's size (iOS A7). At the largest size, + and the month arrows go off the screen (Android 13b). Changing the font size closes the form (14d) | The first: yes. The other two: no, the website's text doesn't change | Both apps follow the phone's text size, up to twice as large. From about 1.35 times, rows are stacked. An open form stays open | `big-text-316`, `-411`, `-some`; iOS A7; Android 13a, 13b, 14d |
| A phone-to-phone copy might carry the waiting list along | No | That file is left out of backups and copies on both phones | From the phones' documentation, not tried |

## Later, with the reason

| Finding | Website? | Why later |
|---|---|---|
| On the website, an offline save is lost if the browser itself dies within a couple of seconds | 2 of 3 lost at 2.5 s, 0 of 3 at 9 s. With Home pressed first, 0 of 6 | The browser decides when its storage reaches the phone. Rare, and only while offline |
| Tap areas under 48 on Android | Yes | The owner: together with the bubbles, in a later release |
| Screen reader tests, and a chart without a name | – | On hold (the owner, 23 Dec) |

## Not accepted

| Finding | Why |
|---|---|
| A black moment as the iOS app opens | The tester's own check: Apple's Contacts does the same on that simulator |
| Two taps 2 to 3 ms apart sometimes save nothing | No finger is that fast. Taps 50 ms apart save once (`e2e G1`) |

## What they had that we didn't, and the other way round
- **They had:** the phone closing or crashing the app, a slow phone, real touches on iOS's own keyboard, the largest text, and tests that ask "is anything covering this?".
- **We have:** the website itself, in Chrome and Safari; widths from 320 to 440; two phones saving at once; backup and restore; the figures, worked out a second way; and the security rules.
- **Taken into ours:** the covered check, the slow phone, the phone on its side, and the slower double tap.
- **Changed in theirs, and why:** their iOS set also clears the app's own files before each test, since waiting changes are kept there now. Android 11 waits until the app is ready after the navigation style changes, because Android 14 starts the screen again.
- **Wrong or unsteady in theirs:** one Android helper relied on the keyboard bug, and is corrected. Android 17 now expects the owner's decision. iOS D4 failed 7 of 20 runs for a reason of its own: it tapped + in the first quarter of a second after returning, while iOS was still zooming the app open, and landed 30 to 40 points beside it (24 taps recorded, on a new day and on the same day). It now waits until + is still: 20 of 20. We first took it for proof of the midnight fault, from 4 runs. That fault was real, but `draft H1` is what shows it.

## Found by running the app on Android 14 (24 Dec)
| Finding | Website? | What was done | Tests |
|---|---|---|---|
| Enter in the middle of a word saves the expense by itself (web engine 113) | **Yes, in an old Chrome:** V14.6 in Chrome 113 on Android 14 saves on Enter and on the keyboard's own Done key. Chrome 145 doesn't | Enter in a box never saves by itself: it puts the keyboard away | `v15 E1`; Android 01, 05, 14a to 14d, 15 |

## Found by running everything on one commit (24 Dec)
| Finding | Website? | What was done | Tests |
|---|---|---|---|
| Android app: it sometimes stayed on "Connecting…" for good. New that day: the ledger waited for the phone's answer about kept changes, and that answer can get lost when a page opens right after another | No | What gets no answer is asked again, and a second try never writes an older value. Stuck 5 times in 45 before, 0 in 70 after | `keep`; Android 07, 14d, 22 |
| Android app: Google's sign-in library brought along two fingerprint permissions, and a service open to Google Play services | No | All three removed: YumTum doesn't use them. To check again once sign-in is set up | Android 25 |

## The tech-lead reviewer's second round (24 Dec)
| Finding | Website? | What was done | Tests |
|---|---|---|---|
| Waiting changes that can't be read at the start: the app went on with an empty list and wrote over them | A damaged list, yes. A file that can't be read, no | The old list is set aside as it is, the person is told, and it's tried again at every start. If nothing can be read at all, nothing is written | `app-files`; `native/device-tests/files.mjs unread` on Android 17, `files-ios.mjs` on iOS |
| "Added" waited only for the newest write, not for the save itself (found while testing the one above) | No | It waits for every write under way. After 1.5 s without an answer it's said anyway; after 4 s, or if the write failed, the app says to keep it open | `app-files E1` to `E3` |
| App killed right after "Added", 20 times instead of 5 | - | 20 of 20 kept, with the app gone 62 to 200 ms after the word | `files.mjs kill 20` |
| Sign-in blamed the connection for everything | No | It says what's wrong: not set up, no Google account, not finished, or no connection. Android's own words for a cancel were heard on Android 17 | `app-signin` |
| The release build throws away code that's only called by name | No | Keep rules for our plugins and Google's part, and a check that looks inside the build | `native/check-release.mjs` |

## The small iOS phone, with a Home button (the iPhone SE simulator, 24 Dec)
- **30 of 32 pass.** First 25: six tests expected a big phone (a tall clock strip, a home bar, Remarks clear of Save), and the new simulator ignored dark mode until it was restarted, in Apple's Settings too.
- **Open:** the keyboard's ⌄ arrow doesn't move from Amount to Name (iOS B2, 2 of 2). It does on the big one. Tapping Name works. Not looked into yet.
- **To run again:** A2, with its last line changed for a phone that has no home bar.
- **Both wait** (the owner, 24 Dec: is it necessary?). It isn't for the owners' phones. Do them before the app goes to anyone else.

## Not covered by anyone yet
Android 15 and 16, and anything that needs a real phone. Google sign-in in the apps is set up, reaches Google's screen, not yet tried with a real account.
