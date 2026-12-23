# YumTum on Android: results

Android 17 (API 37) emulator, WebView 145, made-up data, 23 December 2026. One command: `node tests/run.mjs --runs 3`.
**22 of 29 tests passed every time; 7 failed every time (09b, 10, 13b, 14d, 17, 18, 20).** No result changed between the three runs.
The failures are left failing on purpose: each one is a finding below.

## Each run
| Id | Test | Run 1 | Run 2 | Run 3 |
|---|---|---|---|---|
| 01 | Adding an expense by touch | pass | pass | pass |
| 02 | Changing an entry, deleting it, and Undo | pass | pass | pass |
| 03 | Dragging an entry by its handle | pass | pass | pass |
| 04 | Searching, sorting with the phone's own list, and opening a result | pass | pass | pass |
| 05 | Back closes one thing at a time, then puts the app away as it was | pass | pass | pass |
| 06 | Back with the keyboard up only puts the keyboard away | pass | pass | pass |
| 07 | The Back swipe: either side, changed your mind, and one swipe too many | pass | pass | pass |
| 08 | Back on the Welcome page and in the demo | pass | pass | pass |
| 09a | What I'm typing in stays in view above the keyboard | pass | pass | pass |
| 09b | The same on a slower phone, for fields low on the screen | **FAIL** | **FAIL** | **FAIL** |
| 10 | The same with the phone turned on its side | **FAIL** | **FAIL** | **FAIL** |
| 11 | Nothing to tap or read sits under the status bar, the camera or the navigation bar | pass | pass | pass |
| 12 | Dark mode switched while the app is open | pass | pass | pass |
| 13a | Large text (130%) on a larger display setting | pass | pass | pass |
| 13b | The largest text (200%) and display Android offers | **FAIL** | **FAIL** | **FAIL** |
| 14a | A half-written expense is still there when the phone is turned and turned back | pass | pass | pass |
| 14b | A half-written expense is still there when the window shrinks to half the screen | pass | pass | pass |
| 14c | A half-written expense is still there when the display size changes | pass | pass | pass |
| 14d | A half-written expense is still there when the font size changes | **FAIL** | **FAIL** | **FAIL** |
| 15 | Saved with no connection, then Android stops the app in the background | pass | pass | pass |
| 16 | Saved with no connection, then the app dies two seconds later | pass | pass | pass |
| 17 | A half-written expense, after Android stops the app in the background | **FAIL** | **FAIL** | **FAIL** |
| 18 | The web engine dies while the app is open: the app recovers | **FAIL** | **FAIL** | **FAIL** |
| 19 | Left open overnight: the next morning is a new day | pass | pass | pass |
| 20 | Offline and back: the page notices both, and sends what was waiting at once | **FAIL** | **FAIL** | **FAIL** |
| 21 | A link out opens the browser and leaves the app as it was | pass | pass | pass |
| 22 | “Copy all data” really copies all of it, with two years of entries | pass | pass | pass |
| 25 | The release build asks for nothing extra and opens no doors | pass | pass | pass |
| 26 | The release build opens, and Back works in it | pass | pass | pass |
| | Free memory: before, after | 28%, 30% | 30%, 28% | 28%, 29% |
| | Time | 304 s | 302 s | 285 s |

An iPhone simulator was running on the same Mac.

## Findings, most serious first

### 1. The box you're typing in can disappear while the keyboard is up (tests 09b, 10, 13b)
**What a person sees:** they tap Remarks, the keyboard comes up, and the box is gone behind the Save row. What they type goes in, but they can't see it, and typing doesn't bring the box back.
In Settings, a box low on the screen ends up behind the dock in the same way. With the phone on its side, Amount, Name and Remarks are **all** hidden, every time.
**Repeat it:** turn the phone on its side, tap +, tap the amount. Upright: tap +, tap Remarks; a slower phone does it more often.
**How often, upright, normal text:** Remarks, page at this Mac's speed: 4 of 36 taps by hand. Slowed 4 times, to stand in for a mid-range phone: 7 of 8, and still hidden after typing in all 7.
Settings: 1 of 7, and 4 of 7 slowed. In the three runs of 09b (four tries each): hidden, out of 4 tries each: Remarks 2, Category 1; hidden, out of 4 tries each: Remarks 4, Category 0; hidden, out of 4 tries each: Remarks 2, Category 0.
**Why:** the page has a keyboard mode (`html.kb`) that moves the dock and the Save row out of the way. In this app it never turns on. The page looks for a gap between its own height and the
visible height (`kbMeasured` in `app.html`), but Capacitor makes the whole page shorter, so there's no gap (both 578 px with the keyboard up). The page then puts the box 12 px above the keyboard, where the Save row covers it.
**Pictures:** `evidence/1-*.png`. **Sure:** certain that it happens and why. How often on real phones is not known.

### 2. A half-written expense is lost if Android restarts the app or the font size changes (tests 14d, 17)
**What a person sees:** they've typed an amount and a remark, switch to another app, and come back to the Log with the form gone. Nothing says so. The same happens at once if they change the font size.
**Repeat it:** fill in the form, press Home, `adb shell am kill app.web.yumtumledger`, open the app. Or change Settings → Font size with the form open.
**Why:** the form is kept only in the page's memory. `fontScale` isn't in the manifest's `configChanges`, so Android makes the screen again. Turning the phone, a smaller window and a new display size are fine (14a–c).
**Sure:** certain. How often Android stops the app in the background depends on the phone's memory.

### 3. With the largest text and display size, “+” and the month arrows are off the screen (test 13b)
**What a person sees:** a sliver of “+” (9 of its 52 px), no month arrows, no “Synced” line and cut-off amounts. The page can't be moved sideways to reach them. “+” becomes reachable once the page is scrolled, because the dock shrinks.
**Where it starts:** at the normal display size everything fits up to 180% text; at 200% “+” is slightly cut. One display step up (1.15×) it breaks at 180%. At 1.3×, “+” is partly cut from 130% and the arrows from 150%.
**Pictures:** `evidence/2-*.png` (the keyboard's “font size updated” notice in one of them appears only once). **Sure:** certain.

### 4. If Android stops the web engine, the app closes in front of you (test 18)
**What a person sees:** YumTum vanishes to the home screen. Opening it again works, and saved changes are kept.
**Repeat it:** the test crashes the page's process on purpose. Android recorded `APP CRASH(NATIVE)` for the app each time.
**Why:** nothing answers `onRenderProcessGone`. Google's page on WebView termination calls handling it required, and says newer Androids stop these processes more often.
**Sure:** certain about what happens then; how often it happens in real use isn't known.

### 5. The app never knows it's offline, so waiting changes go out late (test 20)
**What a person sees:** after the signal comes back, “1 change waiting” stays for a while. In the runs: the page never knew it was offline; the change went out 12317 ms after the network came back; the page never knew it was offline; the change went out 8448 ms after the network came back; the page never knew it was offline; the change went out 8741 ms after the network came back.
From the code, the wait grows to about a minute after a long time offline. Nothing is lost.
**Why:** a WebView watches the network only if the app holds `ACCESS_NETWORK_STATE` (Chromium's `StartupTasks.java`), and the manifest has only `INTERNET`. In airplane mode for 20 s, `navigator.onLine` stayed true and no event came.
**Sure:** certain of the behaviour and the rule in Chromium's code. I didn't build a version with the permission to prove the cure.

### 6. For about a second after “Added”, a sudden end loses the change
Only while it's still waiting to be sent. Measured by hand: stopped within 0.65 s of saving, 0 of 12 kept; after 1.05 s or more, 4 of 4. Pressing Home first doesn't help: 0 of 4 kept within 0.5 s, 3 of 4 at 1 to 1.7 s, 4 of 4 after 1.8 s.
**Why:** a WebView writes localStorage one second after a change (Chromium's `ComputeCommitDelay`). **Sure:** certain, but hard to hit in real life. Tests 15 and 16 promise two seconds, and pass.

### Smaller things, seen by hand
- Settings always says “not protected. Wait for ‘Synced’ before closing.” In the app, the WebView refused the page's request to protect its storage, so the line worries people for nothing they can change.
- Some things to tap are smaller than the 48 dp Google asks for: bubbles and small buttons 36, colour dots and “+ Add to Week” 32, most fields 44.
- From Google's documentation only, not tried: `allowBackup="false"` may not stop a phone-to-phone copy on some makes. That would copy the waiting list and this phone's id. `dataExtractionRules` is the setting for it.

## What works well
Adding, changing, deleting, Undo, dragging, searching; Back in all its forms, by key and by swipe; both kinds of navigation bar, upright and on its side; dark mode while open;
waiting changes surviving a stop, sent once; a new day after a night in the background; the link to the browser; copying two years of entries; the release build and what it asks for.
By hand, also a change of time zone, and drink names typed on the phone's own keys while the page redraws the field.

## Unsteady
- An earlier set of three runs, before the last corrections (free memory 35%, 29%, 26%), changed on: 13a (pass, FAIL, pass), 15 (FAIL, pass, FAIL), 21 (FAIL, pass, pass). Causes: 13a was finding 1's race, now tested on purpose in 09b. 15 was finding 6: the test stopped the app within the second.
  21 was my mistake: it pressed Back before the browser had the screen.
- 09b always fails for now, but the number of tries that go wrong varies.

## Not done
- **Android 14 and older, and WebViews before 140:** not run (stopped early to save the owner's usage). The shell handles the bars differently there, and as far as I know phones on Android 8 and 9 no longer get newer WebViews (not checked). This is the largest gap.
- **Screen reader tests 23 and 24:** on hold by the owner's decision, never run.
- **Left out on purpose:** speed and smoothness (an emulator's numbers mean little), the pretend sign-in, a random-tapping test, and the white flash at start.
- **Needs a real phone:** how often findings 1 and 4 happen, other makers' keyboards and battery savers, a camera cut-out (this emulator has none), a weak signal, real speed.

## Good to know
The debug app I was given was slightly older than the page in the source (its test start-up line differed), so I built it again from the same source. The app's source, page and Gradle files are unchanged.
