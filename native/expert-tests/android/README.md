# YumTum on Android: an independent set of tests

Results and findings: [RESULTS.md](RESULTS.md).

## The one command
```
node tests/run.mjs
```
It builds the debug and release apps if they're out of date, starts the emulator, runs everything (about 5 minutes), puts the emulator's settings back and stops it.
It **clears and removes YumTum** on that emulator. On a Mac it waits if less than 15% of the memory is free.
`--runs 3` runs the set three times and names any result that changed. `--only 05,14c` runs just those. `--avd YumTum_Android_14` uses the older Android.
`--no-window` hides the emulator.
`--serial <id>` uses a phone or emulator that's already running. Pictures and details of failures go to `tests/.work/`.

Needed: Node 22 or later, the Android SDK (`ANDROID_HOME`, or its usual place), Android Studio's Java for the builds, and the emulator. There is nothing to install.

## The tools, and why
The tests run on the computer and use the real app from outside:
- **adb** for what a person or Android does: touches, swipes, the Back key, the keyboard, rotation, font size, airplane mode, stopping the app.
- **The WebView's own debugging connection** (Chrome DevTools Protocol, what `chrome://inspect` uses) to read the page and to put it in a situation. Never to press a button.
- **`uiautomator dump`** for what a screen reader is told, and for the release build, which allows no debugging connection.
- **`aapt2`** for the manifest that's really inside the package.

Why not Espresso-Web or UI Automator inside Gradle, the usual choice? Android's biggest risks to this app are the process being killed, the web engine dying and the
settings changing around it. A test inside the app's process dies with it. UI Automator from a separate module survives, but can't open the page's test situations
(offline, signed out) or read the page. Appium does all of this in the same way as here, with a server and drivers to install and keep up to date. This way also needs
no change to the Gradle project, no Gradle while the emulator runs, and it's the language the project already uses.
Macrobenchmark is left out: its numbers mean little on an emulator.

Rules the tests keep: wait for a condition, not for a time (the few fixed waits are a person's pace, or are the thing being tested, and say so); before every tap,
check the element is still and that a finger would really hit it; start every test from a cleared app and a plain phone; leave animations on, because with
them off the page switches to its reduced-motion ways.

## The tests
| Id | Name | What it protects, and why it matters on Android |
|---|---|---|
| 01 | Adding an expense by touch | The one thing done every day, with real touches and Android's keyboard coming and going between fields. Checks the row, the money left and what reached the ledger. |
| 02 | Changing an entry, deleting it, and Undo | The page ignores quick second taps after a sheet moves; on a slower phone that guard could swallow a real one. |
| 03 | Dragging an entry by its handle | Android's WebView takes a drag over as a scroll unless the page claims it in time; then the drag is silently cancelled. |
| 04 | Searching, sorting with the phone's own list, and opening a result | The sort list is drawn by Android, not by the page, over an invisible control and with the keyboard up. |
| 05 | Back closes one thing at a time, then puts the app away as it was | Back reaches the page only through the app's shell. Wrong, it loses a form or throws people out. Coming back mustn't start again. |
| 06 | Back with the keyboard up only puts the keyboard away | The most common Back of all. It mustn't close the sheet or ask to discard. |
| 07 | The Back swipe: either side, changed your mind, one swipe too many | Most phones have no Back button. Swipes can be taken back halfway, and often come in twos. |
| 08 | Back on the Welcome page and in the demo | Different code answers Back there; the demo is a second page inside the app. |
| 09a | What I'm typing in stays in view above the keyboard | The shell and the WebView each make room for the keyboard, and how depends on the WebView's version. Five fields; the dock must come back to its place. |
| 09b | The same on a slower phone, for fields low on the screen | The page and the WebView both scroll to the field. Who comes last depends on speed, so the page is slowed four times and each field is tried four times. |
| 10 | The same with the phone turned on its side | Only a strip is left above the keys. |
| 11 | Nothing to tap or read sits under the status bar, the camera or the navigation bar | From Android 15 the page is drawn behind the bars. Buttons or gestures, upright or turned: four different shapes. |
| 12 | Dark mode switched while the app is open | It switches by itself at sunset. The page, the bar and the clock's colour are changed by three different pieces of code. |
| 13a | Large text (130%) on a larger display setting | A common choice. Android enlarges a WebView's text; everything must still fit, and an expense can still be added. |
| 13b | The largest text (200%) and display Android offers | The far end of the same, for people who can't read without it. Also checks that what's typed can be seen. |
| 14a–d | A half-written expense is still there when the phone is turned, the window shrinks, the display size changes, the font size changes | Android makes the screen again from nothing for any change the manifest doesn't list, and the form goes with it. |
| 15 | Saved with no connection, then Android stops the app in the background | The waiting list is the only copy. Two changes must survive (two seconds after saving), and be sent once, not twice. |
| 16 | Saved with no connection, then the app dies two seconds later | WebView writes its storage a moment after the page does. This is how long “Added” may be untrue. |
| 17 | A half-written expense, after Android stops the app in the background | Answer a message, come back: Google's quality guidelines expect the form to still be there. |
| 18 | The web engine dies while the app is open | Android can stop the WebView's own process. If the app doesn't handle that, Android closes the app too. |
| 19 | Left open overnight: the next morning is a new day | Android keeps an app open for days. The phone's clock is moved past midnight while the app is in the background; a new expense must get today's date. |
| 20 | Offline and back | A WebView may not be told about the network. Then the page can't say “Offline”, or send what's waiting when the signal returns. |
| 21 | A link out opens the browser and leaves the app as it was | A page that opened inside the app would have no address bar and no way back. |
| 22 | “Copy all data” really copies all of it, with two years of entries | Android limits how much can go through the clipboard, and the page may not be told it failed. It's the only way to get the data out. |
| 25 | The release build asks for nothing extra and opens no doors | A library update can add a permission or an open screen without anyone writing a line. |
| 26 | The release build opens, and Back works in it | It's the build people get, and the only one that's shrunk. Capacitor finds its plugins by name, which shrinking can break. |

### On hold
Screen reader (TalkBack) tests wait for a later release, by the owner's decision. They're in `on-hold/`, written but never run, and the one command skips them.
- **23** Every control has a name a screen reader can say.
- **24** With a sheet open, a screen reader can't wander to the page behind it.

## Sources
- [Core app quality](https://developer.android.com/docs/quality-guidelines/core-app-quality): Back_Button_Nav, Back_Gesture_Nav, State_Preservation, Orientation_Transitions, Theme_Support, Content_Description, Minimize_Permissions, Component_Export
- [Android 17: changes for apps that target it](https://developer.android.com/about/versions/17/behavior-changes-17) and [Handle configuration changes](https://developer.android.com/guide/topics/resources/runtime-changes)
- [WebView and window insets](https://developer.android.com/develop/ui/views/layout/webapps/understand-window-insets): bars from WebView 136 and 144, the keyboard from 139
- [Handle WebView termination](https://developer.android.com/develop/ui/views/layout/webapps/handle-termination)
- [Predictive back](https://developer.android.com/guide/navigation/custom-back/predictive-back-gesture)
- [Save UI states](https://developer.android.com/topic/libraries/architecture/saving-states) and [Auto Backup](https://developer.android.com/identity/data/autobackup)
- [UI Automator](https://developer.android.com/training/testing/other-components/ui-automator), [Espresso-Web](https://developer.android.com/training/testing/espresso/web), [Testing strategies](https://developer.android.com/training/testing/fundamentals/strategies)
- Chromium's source, read in December 2026: `storage_area_impl.cc` (`ComputeCommitDelay`: a WebView writes localStorage one second after a change) and WebView's `StartupTasks.java`
  (it watches the network only if the app holds `ACCESS_NETWORK_STATE`)
- Capacitor 9's own Android source, in `app/native/node_modules/@capacitor/android` (SystemBars, Bridge, BridgeWebViewClient)
