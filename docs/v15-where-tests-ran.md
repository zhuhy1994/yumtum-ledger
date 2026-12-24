# Where each suite ran, for V15

The complete run of 24 Dec 2026, on one commit (`68ace87`), one part after another. **Every one of the 104 suites ran somewhere, and every check passed.** The numbers are the checks in that suite.

- **Mac:** Chrome, at the phone sizes in the suite's name. **Safari** and **iOS app:** the iPhone 18 Pro Max simulator, iOS 27.2. **Android web** and **Android app:** Android 17, with real touches, the keyboard and Back.
- A blank means it wasn't run there. A phone has one size, so a suite with several sizes runs once on it. Some need a real keyboard or Back, and the iOS runs have no real touches: the independent iOS set below has them.

| Suite | Area | Mac | Safari | iOS app | Android web | Android app |
|---|---|---|---|---|---|---|
| `ui` | log | 167/167 | 167/167 |  |  |  |
| `ui8b` | log | 11/11 | 11/11 |  |  |  |
| `ui99` | log | 51/51 | 51/51 |  |  |  |
| `h2` | log | 4/4 | 4/4 |  |  |  |
| `v113-320` | log | 7/7 | 7/7 |  |  |  |
| `v113-402` | log | 7/7 |  |  |  |  |
| `h1` | log | 8/8 | 8/8 |  | 8/8 |  |
| `v117-320` | log | 25/25 | 25/25 |  |  |  |
| `v117-402` | log | 25/25 |  |  |  |  |
| `ui9` | add | 33/33 | 33/33 |  |  |  |
| `e2e` | add | 124/124 | 113/113 |  | 124/124 |  |
| `sheet-402` | add | 58/58 | 25/25 |  |  |  |
| `sheet-840` | add | 58/58 |  |  |  |  |
| `h5` | add | 5/5 | 5/5 |  |  |  |
| `h6` | add | 6/6 | 6/6 |  |  |  |
| `v135-402` | add | 20/20 | 20/20 |  |  |  |
| `v135-320` | add | 20/20 |  |  |  |  |
| `v137-320` | add | 15/15 | 15/15 |  |  |  |
| `v137-390` | add | 15/15 |  |  |  |  |
| `v137-402` | add | 15/15 |  |  |  |  |
| `v132-402` | add | 9/9 | 9/9 |  |  |  |
| `v132-320` | add | 9/9 |  |  |  |  |
| `back` | add | 16/16 |  |  | 19/19 | 19/19 |
| `bubbles-440` | add | 11/11 | 11/11 |  |  |  |
| `bubbles-411` | add | 11/11 |  | 11/11 | 11/11 | 11/11 |
| `bubbles-393` | add | 11/11 |  |  |  |  |
| `bubbles-375` | add | 11/11 |  |  |  |  |
| `bubbles-360` | add | 11/11 |  |  |  |  |
| `draft-402` | add | 30/30 | 30/30 |  |  |  |
| `real-keys` | add | 9/9 |  |  |  |  |
| `late-keyboard-low` | add | 6/6 |  |  |  |  |
| `late-keyboard-side` | add | 6/6 |  |  |  |  |
| `late-keyboard` | add | 6/6 |  |  |  |  |
| `ui95` | summary | 22/22 | 22/22 |  |  |  |
| `layout-320` | summary | 24/24 | 24/24 |  |  |  |
| `layout-402` | summary | 24/24 |  |  |  |  |
| `regress-future-trend` | summary | pass | pass |  |  |  |
| `regress-ghost-person` | summary | pass | pass |  |  |  |
| `regress-sort-week` | summary | pass | pass |  |  |  |
| `regress-travel-flag` | summary | pass | pass |  |  |  |
| `regress-trip-avg` | summary | pass | pass |  |  |  |
| `regress-unsorted-note` | summary | pass | pass |  |  |  |
| `v125-320` | summary | 22/22 | 22/22 |  |  |  |
| `v125-402` | summary | 22/22 |  |  |  |  |
| `v15` | summary | 8/8 | 8/8 |  |  |  |
| `v126b-402` | summary | 2/2 | 2/2 |  |  |  |
| `accuracy` | summary | 123/123 | 123/123 |  |  |  |
| `h4` | settings | 2/2 | 2/2 |  |  |  |
| `v115-320` | settings | 46/46 | 46/46 |  |  |  |
| `v115-402` | settings | 46/46 |  |  |  |  |
| `v116-320` | settings | 40/40 | 40/40 |  |  |  |
| `v116-402` | settings | 40/40 |  |  |  |  |
| `v12-320` | settings | 63/63 | 61/61 |  |  |  |
| `v12-402` | settings | 63/63 |  |  |  |  |
| `v131-402` | settings | 18/18 | 18/18 |  |  |  |
| `ui75` | search | 45/45 | 45/45 |  |  |  |
| `h3` | search | 6/6 | 6/6 |  |  |  |
| `ui8` | saving | 19/19 | 19/19 |  |  |  |
| `v126-402` | saving | 72/72 | 72/72 |  |  |  |
| `v136-402` | saving | 21/21 | 21/21 |  |  |  |
| `v136-320` | saving | 21/21 |  |  |  |  |
| `waiting-402` | saving | 29/29 | 29/29 |  | 29/29 |  |
| `waiting-320` | saving | 29/29 | 29/29 |  |  |  |
| `waiting-held` | saving | 29/29 | 29/29 |  |  |  |
| `v142-402` | saving | 11/11 | 11/11 |  |  |  |
| `v126-320` | saving | 72/72 |  |  |  |  |
| `moved` | welcome | 3/3 | 3/3 |  |  |  |
| `web-visitor` | welcome | 47/47 | 47/47 |  |  |  |
| `web-visitor-390` | welcome | 47/47 |  | 46/46 | 47/47 | 46/46 |
| `web-visitor-320` | welcome | 47/47 |  |  |  |  |
| `web-visitor-dark` | welcome | 47/47 | 47/47 |  |  |  |
| `web-offline` | welcome | 22/22 | 22/22 |  |  |  |
| `web-failed` | welcome | 22/22 | 22/22 |  |  |  |
| `web-member` | welcome | 27/27 | 27/27 | 27/27 | 27/27 | 27/27 |
| `web-kept` | welcome | 3/3 | 3/3 |  |  |  |
| `back-welcome` | welcome | 2/2 |  |  | 4/4 | 4/4 |
| `web-private` | welcome | 25/25 | 25/25 |  |  |  |
| `demo-390` | demo | 26/26 | 26/26 | 28/28 | 26/26 | 28/28 |
| `demo-320` | demo | 26/26 |  |  |  |  |
| `demo-bar-320` | demo | 17/17 | 17/17 |  |  |  |
| `demo-bar-320-dark` | demo | 17/17 | 17/17 |  |  |  |
| `demo-bar-360` | demo | 17/17 |  |  |  |  |
| `demo-bar-360-dark` | demo | 17/17 |  |  |  |  |
| `demo-bar-440` | demo | 17/17 |  |  |  |  |
| `demo-bar-440-dark` | demo | 17/17 |  |  |  |  |
| `design-light` | look | 61/61 | 61/61 |  |  |  |
| `design-dark` | look | 61/61 | 61/61 |  |  |  |
| `big-text-316` | look | 22/22 | 22/22 |  |  |  |
| `big-text-411` | look | 22/22 |  |  |  |  |
| `big-text-some` | look | 22/22 | 22/22 |  |  |  |
| `sweep-light` | look | 18/18 |  |  |  |  |
| `sweep-dark` | look | 18/18 |  |  |  |  |
| `gestures` | phone |  |  |  | 14/14 | 14/14 |
| `android` | phone |  |  |  | 14/14 | 11/11 |
| `gestures-buttons` | phone |  |  |  | 7/7 | 7/7 |
| `keyboard` | phone |  |  |  | 18/18 | 18/18 |
| `keyboard-360` | phone |  |  |  | 18/18 |  |
| `keyboard-slow` | phone |  |  |  | 18/18 | 18/18 |
| `keyboard-buttons` | phone |  |  |  | 18/18 | 18/18 |
| `bubbles-phone-360` | phone |  |  |  | 11/11 |  |
| `shell` | apps |  |  | 16/16 |  | 20/20 |
| `keep` | apps | 7/7 | 7/7 |  |  |  |
| `app-files` | apps | 16/16 | 16/16 |  |  |  |
| `app-signin` | apps | 11/11 | 11/11 |  |  |  |
| **Suites run** | | **95** | **61** | **5** | **17** | **13** |

## Outside the suites, on the same commit

| What | Result |
|---|---|
| Independent Android set, Android 17 | 29 of 29 |
| Independent iOS set, on the same simulator | 32 of 32 |
| Android's release build: what's called by name is still there | 4 of 4 |
| The apps' files: a waiting list that can't be read | Android 8 of 8, iOS 4 of 4 |
| Android app killed right after "Added" | 20 of 20 kept |
| Security rules, saving through the real Firebase code, restoring a backup | 91, 6 and 6 |

Not in this run: Android 14 (28 of 29 that afternoon, on an earlier commit; the one failure was the test's own and hasn't been run there again), Android 15 and 16, the small iOS phone (30 of 32), real phones, and signing in: it's set up, reaches Google's screen, not yet tried with a real account.
