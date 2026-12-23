# YumTum on iPhone: an independent set of tests

32 tests that use the real app on an iPhone simulator with real touches and the iPhone's own keyboard.

## Run it

```
./run.sh
```

It builds the app as it is, installs it on the simulator that's on, runs everything once (about 10 minutes, on a busy Mac) and lists what passed and failed.
`RUNS=3 ./run.sh` runs it three times; `./run.sh D_KeepingTests` runs one group; `./run.sh B_AddingTests/testB1_addAnExpense` runs one test.
Exit code 0 means everything passed. A picture of the screen at each failure is in `../build/run-1.xcresult`.

**Needed:** Xcode 27 or later, and one iPhone simulator with iOS 27 that's already on (`SIM=<id>` picks one of several). No account, signing, network or extra tools.
If a test says that the on-screen keyboard isn't up: Simulator > I/O > Keyboard > turn off "Connect Hardware Keyboard".

**What it touches:** it replaces YumTum on that simulator and clears the app's own saved data there before each test. It turns the phone and switches light and dark, and puts both back.
It needs the made-up test build: many tests look for its people, dates and amounts.

## The tests

| Id | Test | What it protects, and why it matters on an iPhone |
|---|---|---|
| A1 | `opensFromCold` | Opens by itself, with no test helper, twice in a row. Everything it needs has to be inside the app. |
| A2 | `clearOfClockAndHomeBar` | Nothing hides behind the clock or the home bar, at rest or scrolled. A web page in an app draws there unless told not to. |
| A3 | `tapOnTheClockGoesToTheTop` | A tap on the clock goes back to the top. Every iPhone user knows it, and a fixed strip or a locked page breaks it. |
| A4 | `lightAndDarkWhileOpen` | Turning dark mode on or off while the app is open changes the page and the clock together, so both can be read. |
| A5 | `turningThePhoneMidEntry` | Turning the phone with a half-filled form and the keyboard up keeps what was typed, keeps the field in view, and Save works. |
| A6 | `nothingShowsThroughOnItsSide` | On its side with the keyboard up, the Log can't be read behind the form or behind Search. The iPhone's keyboard is see-through, so whatever is behind it shows. |
| A7 | `textFollowsTheTextSizeSetting` | Text follows the iPhone's own text size (Settings > Display & Brightness > Text Size). People who set it larger need it in every app. |
| B1 | `addAnExpense` | The ordinary way, on the real keys: +, amount, name, Save. The row, the budget and "Synced" all follow. |
| B2 | `theFieldIsNeverUnderTheKeyboard` | Whichever field is in use, tapped or reached with the arrows on the keyboard's bar, it is in view: above the keys and below the clock. |
| B3 | `theKeyboardLeavesNothingShifted` | After Done, everything is back where it was: Save in its place, and the bottom buttons after closing. iOS 26 and later can leave a page shifted. |
| B4 | `noFieldZoomsThePage` | Tapping a field never zooms the page. iPhones zoom in on any field with small text, and don't zoom back out. |
| B5 | `commaKeypad` | On an iPhone set to a region that writes 12,50, the keypad has a comma and no full stop. It must mean $12.50, not $1,250. |
| B6 | `tappingSaveTwice` | A second, impatient tap on Save adds nothing and opens nothing. The + button lies right under Save, so once the form is gone the tap lands there. |
| C1 | `pullDownToClose` | Pulling the form down closes it when it's empty, and asks first when something was typed. A slip mustn't lose an expense. |
| C2 | `theListBehindStaysPut` | With the form open, the list behind stays put, however the form is scrolled, and is where it was afterwards. |
| C3 | `dragByTheHandle` | An entry dragged by its handle changes place, the page doesn't scroll along, and the new order is saved. |
| C4 | `scrollingOpensNothing` | A finger that starts on an entry and moves is scrolling: it opens nothing and moves nothing. |
| C5 | `deleteAndUndo` | Delete asks, then offers Undo, and Undo brings the entry back whole. Undo is a small target near the bottom buttons. |
| C6 | `tapAChart` | A tap on a chart shows its numbers, and a tap on a plain area clears them. iPhones send a page no click for plain areas, so the app listens for this itself. |
| D1 | `halfAnExpenseSurvivesLeaving` | Half an expense is still there after a visit to another app, e.g. to look up the price. |
| D2 | `offlineSaveSurvivesClosing` | Saved with no connection, app closed at once (swiped away): it's still there next time, says it's waiting, and goes out once when there's a connection. |
| D3 | `iOSEndsThePageInTheBackground` | iOS ends the web page of an app in the background when memory is short. Coming back mustn't be a blank screen, and waiting changes must still be there. |
| D4 | `aNewDayWhileInTheBackground` | Left open overnight: iOS stops the app's timers, so the new day has to be noticed on the way back in. Otherwise breakfast is dated yesterday. |
| D5 | `copyAllData` | “Copy all data” really puts the whole ledger on the clipboard. It's the only copy a person can keep, and apps' web pages often may not use the clipboard. |
| E1 | `ownerSignsIn` | An owner signs in and lands in the ledger, with the welcome page gone. Inside the app this goes a different way from the website (a token from the phone). |
| E2 | `strangerStaysOut` | Anyone else is told so, can't reach anything of the ledger, and can get back to the start. |
| E3 | `demoKeepsItsOwnData` | The demo opens inside the app, clear of the clock, keeps what was added after the app is closed, and closes again. There's no Back button on an iPhone. |
| E4 | `startOverAsks` | “Start over” asks with an iPhone alert. In an app a page's own questions only appear if the shell shows them; without that the button does nothing, or wipes at once. |
| E5 | `linkLeavesTheApp` | The link to the code opens outside the app, once, and the app stays where it was. A page that loads in place would trap people: there's no Back. |
| E6 | `screenshots` | All five screenshots really show (they're files inside the app), by button and by swipe, and Close goes back. |
| F1 | `search` | Search: one tap brings the keyboard, typing finds, and one tap on a result opens it even with the keyboard up. |
| F2 | `audit` | Apple's audit on the four main screens, in light and dark: text that can be read against its background, and nothing too small to tap. |

A letter is a file: A the app around the page, B adding, C touch, D keeping data, E visitors, F search and legibility.

## On hold

The owner has put every VoiceOver (screen reader) test on hold until a later release. They are in `on-hold/VoiceOverTests.swift`, outside the project, so `run.sh` never builds or runs them.

- F3 `voiceOverInTheForm`: VoiceOver names each field and what's picked, and can't leave the form. It passed the one time it ran.
- F4 `voiceOverInTheLog`: VoiceOver reads an entry in one go. When it last ran, its walk stopped before the first entry; it needs more steps.
- F5 `everythingHasAName`: Apple's audit finds nothing without a name on the main screens. Never run in this form.

## Tools, and why

- **XCUITest, written with XCTest.** Most of what can go wrong here is between the page and the iPhone: keyboard, sheets, dragging, turning, the background, being ended. Only real touches on the real app show that. Everything is Apple's own, so there's nothing to install or keep up to date.
- **Not Swift Testing, yet.** Xcode 27.3 is the first version that allows UI tests in it, and developers report that a second launch in one run doesn't attach. Worth another look later.
- **Apple's accessibility audit** for contrast and the size of tap targets (F2), and **Apple's text recognition** on a screenshot for "can this be read?" (A6).
- **A project of its own** (`YumTumExpert.xcodeproj`). The app's project and page stay untouched, and `cap sync` can't remove the tests.
- **`Stage/Stage.m`, a small helper** loaded into the app only while a test runs, on the simulator only. It opens the test build's other addresses (signed out, no connection), clears what an earlier test kept, ends the page's process as iOS does when memory is short, answers a question about the page, writes down links instead of following them, gives the app a clipboard of its own so the Mac's isn't replaced, and asks for the iPhone's own keyboard. A1 runs without it.

Tests wait for something to happen, not for a number of seconds. Three places have a short fixed wait, because "nothing more happens" has no signal: B4, B6, and coming back from the background.

## Sources

- [Xcode 27.3 release notes](https://developer.apple.com/documentation/xcode-release-notes/xcode-27_3-release-notes): UI tests in Swift Testing, the new VoiceOver service
- [XCUIAutomation](https://developer.apple.com/documentation/xcuiautomation)
- [Performing accessibility audits for your app](https://developer.apple.com/documentation/accessibility/performing-accessibility-audits-for-your-app)
- Human Interface Guidelines: [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) (text that can grow by 200%), [Typography](https://developer.apple.com/design/human-interface-guidelines/typography), [Layout](https://developer.apple.com/design/human-interface-guidelines/layout)
- [webViewWebContentProcessDidTerminate](https://developer.apple.com/documentation/webkit/wknavigationdelegate/webviewwebcontentprocessdidterminate(_:)): iOS can end a page's process (D3)
- [WebKit: Updates to Storage Policy](https://webkit.org/blog/14403/updates-to-storage-policy/): when stored data may be cleared, and when protection is granted
- Apple Developer Forums, [Testing](https://developer.apple.com/forums/tags/testing) (Swift Testing and second launches) and [Dynamic Type in a web view](https://developer.apple.com/forums/thread/97651): developers' reports, not Apple's word
- Capacitor 9's own iOS source in `app/native/node_modules/@capacitor/ios`: links, alerts, the clock tap, a page that ended
