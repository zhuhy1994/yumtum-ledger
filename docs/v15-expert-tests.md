# The independent tests for V15, finding by finding

Two testing agents, one for iOS and one for Android, wrote their own tests for the V15 apps from clean copies, without seeing ours (23 Dec 2026).
This page says what became of each finding. The tests are in `native/expert-tests/`, and their own reports are the `RESULTS.md` files there.

**How to read it**
- **Website** means the site people use now. "Yes" means it was repeated on V14.5's code: on Android in Chrome with real touches, unless it says otherwise.
- **Fixed** means on the branch `feature/v15-apps`. Nothing is released.
- Each test named failed before its fix and passes after it.

## Fixed

| Finding | Website? | What was done | Tests |
|---|---|---|---|
| A second tap on Save, about 0.45 s later, opens an empty form over the saved expense | **Yes** | Taps where Save was are ignored for 0.6 s instead of 0.3. Tapping + 0.75 s after Save still opens a new form | `e2e G1c`, `G1e`; iOS B6 |
| A half-typed expense is gone if the phone closes the page | **Yes** | The next + brings it back, with Discard. On that phone only, for up to 7 days, and nothing saves without Save (the owner's yes, 24 Dec) | `draft`; Android 17 |
| On its side with the keyboard up, the form's title covers the box being typed in | **Yes**, all three boxes | The box stays below the title. With under 170 px above the keys, the title scrolls away | `late-keyboard-side`, `late-keyboard-low`; Android 10 |
| + just after midnight can give yesterday's date, for up to a minute | Yes, from the code | Opening the form checks the day first | `draft H1`; iOS D4 failed 1 of 4 runs before, 0 of 3 after |
| The welcome page opens with a keyboard ring around "Try the demo" on phones | **Yes** | On a touch screen the focus starts on the card | `web G1f` |
| The Log shows behind the see-through iOS keyboard | From the Home Screen: likely, not shown | The form's colour goes on underneath, upright and sideways | iOS A6 |
| Android app: the box being typed in is hidden behind Save or the dock | No | The page now knows the keyboard is up there. The unseen dock takes no taps | `keyboard`, `keyboard-slow`; Android 09a, 09b, 10, three runs each |
| Android app: it never knows it's offline, so changes go out 8 to 12 s late | No | One permission was missing. They now go out in about 0.2 s | Android 20 |
| Android app: if the web engine stops, the app closes | No | The page is made again | Android 18 |
| The apps' demo says "in this browser", and its bar stops short of the sides | No | Its own wording, and the bar goes from side to side | `demo` in the apps |

## Later, with the reason

| Finding | Website? | Why later |
|---|---|---|
| Text ignores the phone's size (iOS A7). At the largest size, + and the month arrows go off the screen (Android 13b). Changing the font size closes the form (14d) | The first: yes. The other two: no, the website's text doesn't change | All three are R5, larger text, planned for V15 and not built yet. The tests stay as its target |
| An offline save is lost if the app stops within about a second | Only if the browser itself dies: 2 of 3 lost at 2.5 s, 0 of 3 at 9 s. With Home pressed first, 0 of 6 | Rare, and only while offline. Opening offline reworks where waiting changes are kept, so it's fixed there |
| Settings always says waiting changes are "not protected" | The website shows the browser's own answer. Not checked on the owners' phones | The apps will keep them in a file of their own (opening offline), and then the line can be true |
| With a physical keyboard on iOS, Save hangs mid-screen | Same code, so likely. Not repeated here | Needs a real keyboard to check. Save still works and nothing is lost |
| Tap areas under 48 on Android | Yes | The owner: together with the bubbles, in a later release |
| A phone-to-phone copy might carry the waiting list along | No | From Google's documentation, not tried. One setting, before any app release |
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
- **Wrong or unsteady in theirs:** one Android helper relied on the keyboard bug, and is corrected. Android 17 now expects the owner's decision. iOS D4 was a real race, not a bad test.

## Not covered by anyone yet
A small iPhone, Android 14 and older web views in the app, and anything that needs a real phone.
