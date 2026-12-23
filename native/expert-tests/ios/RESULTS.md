# Results: YumTum on iPhone

23 December 2026, iPhone 18 Pro Max simulator, iOS 27.2, Xcode 27.3, upright unless a test says otherwise. The whole set was run three times in a row with `RUNS=3 ./run.sh`.

**29 of 32 pass, the same in all three runs. The same 3 fail each time (A6, A7, B6), and each is a real problem in the app.** No result changed between the three runs. They took 11.0, 11.4 and 10.5 minutes of testing.

| Id | Test | Run 1 | Run 2 | Run 3 |
|---|---|---|---|---|
| A1 | opensFromCold | pass | pass | pass |
| A2 | clearOfClockAndHomeBar | pass | pass | pass |
| A3 | tapOnTheClockGoesToTheTop | pass | pass | pass |
| A4 | lightAndDarkWhileOpen | pass | pass | pass |
| A5 | turningThePhoneMidEntry | pass | pass | pass |
| A6 | nothingShowsThroughOnItsSide | **FAIL** | **FAIL** | **FAIL** |
| A7 | textFollowsTheTextSizeSetting | **FAIL** | **FAIL** | **FAIL** |
| B1 | addAnExpense | pass | pass | pass |
| B2 | theFieldIsNeverUnderTheKeyboard | pass | pass | pass |
| B3 | theKeyboardLeavesNothingShifted | pass | pass | pass |
| B4 | noFieldZoomsThePage | pass | pass | pass |
| B5 | commaKeypad | pass | pass | pass |
| B6 | tappingSaveTwice | **FAIL** | **FAIL** | **FAIL** |
| C1 | pullDownToClose | pass | pass | pass |
| C2 | theListBehindStaysPut | pass | pass | pass |
| C3 | dragByTheHandle | pass | pass | pass |
| C4 | scrollingOpensNothing | pass | pass | pass |
| C5 | deleteAndUndo | pass | pass | pass |
| C6 | tapAChart | pass | pass | pass |
| D1 | halfAnExpenseSurvivesLeaving | pass | pass | pass |
| D2 | offlineSaveSurvivesClosing | pass | pass | pass |
| D3 | iOSEndsThePageInTheBackground | pass | pass | pass |
| D4 | aNewDayWhileInTheBackground | pass | pass | pass |
| D5 | copyAllData | pass | pass | pass |
| E1 | ownerSignsIn | pass | pass | pass |
| E2 | strangerStaysOut | pass | pass | pass |
| E3 | demoKeepsItsOwnData | pass | pass | pass |
| E4 | startOverAsks | pass | pass | pass |
| E5 | linkLeavesTheApp | pass | pass | pass |
| E6 | screenshots | pass | pass | pass |
| F1 | search | pass | pass | pass |
| F2 | audit | pass | pass | pass |
| | **Passed, of 32** | 29 | 29 | 29 |

## Findings, most serious first

### 1. A second tap on Save opens an empty form, as if the expense was lost (B6)
- **What a person sees:** they type $41.17, tap Save, and tap again a moment later. The form is still there, but empty: $0.00. The "Added…" message is gone too. The expense *was* saved, but nothing says so, so the natural next step is to type it again and have it twice.
- **Repeat it:** tap +, type an amount, then tap Save twice, about 0.4 s apart.
- **Evidence:** all three runs, with 406 to 471 ms between the taps, plus four tries out of four in a separate check. The page's own log shows the second tap landing on the + button, and one more entry in the ledger than before. Picture: `evidence/B6-empty-form-after-second-tap.png`.
- **Why:** the + button lies right under Save. The app ignores taps for 300 ms after a form closes (`src/app.html` line 4216), and this tap comes just after that. Opening a form also closes the message (line 3587).
- **How sure:** certain that it happens. How often a real thumb does it, I can't tell from a simulator.

### 2. A half-typed expense disappears, with no message, if iOS ends the page
- **What a person sees:** they start an expense, switch to another app to check the price, and come back to the Log. The form and what they typed are gone.
- **Repeat it:** open the form, type, and end the page's process, which is what iOS does to apps in the background when memory is short.
- **Evidence:** seen twice by hand: the app comes back by itself, with no form and no message. An ordinary visit to another app is fine (D1), and so are saved changes that are still waiting (D3).
- **How sure:** certain about what happens. How often iOS does it depends on the phone. It isn't a test here because the app never promises to keep a draft: that's the owner's decision.

### 3. The iPhone's text size setting does nothing (A7)
- **What a person sees:** someone who has set larger text in Settings finds YumTum as small as ever. Pinching doesn't enlarge it either (Capacitor turns that off; read in its code, not tried).
- **Repeat it:** set a large size in Settings > Display & Brightness > Text Size, then open YumTum.
- **Evidence:** all three runs: the same words are 18 pt high at the usual size and at an accessibility size. As a check on the test, a piece of text that does follow the setting grew from 17 to 33 px in the same page, while the app's own text stayed at 16.
- **Why:** every size in `src/app.html` is a fixed number of pixels (line 79 and on). Apple asks for text that can grow, ideally by 200%.
- **How sure:** certain.

### 4. Settings always says that waiting changes are "not protected"
- **What a person sees:** at the foot of Settings: "Changes waiting to save: not protected. Wait for "Synced" before closing." In the app this never changes, so it's either a worry for nothing or a line people stop reading.
- **Evidence:** the same line on three openings out of three. The app asks iOS to protect its storage, and the answer inside the app is no. Meanwhile a change saved with no connection survived closing the app in every run (D2), and in a separate check it survived the app being closed 0 to 1.5 seconds after saving, four times out of four.
- **How sure:** certain about the line, on the simulator. Whether a real iPhone also answers no is likely but not checked. The line isn't untrue: without that protection iOS may clear the storage when the phone is nearly full.

### 5. With a physical keyboard connected, Save is left hanging in the middle of the screen
- **What a person sees:** with a Bluetooth keyboard connected, they tap a field, type, and leave it. Save then sits about 140 pt too high, with an empty gap under it, until they scroll the form. Save still works.
- **Repeat it:** in the simulator, turn on I/O > Keyboard > Connect Hardware Keyboard. Tap +, tap Remarks, then Done.
- **Evidence:** 9 times out of 9 when iOS kept its own keys hidden, 0 out of 9 when they were showing. Picture: `evidence/save-left-hanging.png`.
- **Why:** on iPhone the page takes it that a selected field always means a keyboard on the screen (`src/app.html` line 4098). When there is none it makes room for a guessed one, and keeps part of that room afterwards.
- **How sure:** certain on the simulator. It should be the same with a real Bluetooth keyboard, but that needs one. There's no test for it: the setting belongs to the simulator, and a test can't switch it.

### 6. On its side with the keyboard up, the Log shows behind the keys (A6)
- **What a person sees:** a strip of the Log ("Spent so far, F&B $463.15") between the form and the keys and faintly behind them. Search does the same. It looks broken, but everything still works.
- **Repeat it:** turn the phone on its side, tap +, tap the amount.
- **Evidence:** all three runs; the words can be read off the screenshot by text recognition. Picture: `evidence/A6-log-shows-behind-keys.png`.
- **Why:** the colour meant to cover that area starts 420 px down (`src/app.html` lines 622 and 623). That's right for a phone held upright, but on its side what you can see ends at 205 px.
- **How sure:** certain.

### 7. Small things in the demo and on the welcome page (seen by hand, no test)
- The demo says "Saved in this browser" at the top right. In the app there's no browser, and the green bar above it does say "in this app".
- That green bar stops 24 pt short of both edges, so it floats beside the clock instead of filling the top. Picture: `evidence/demo-top-bar.png`.
- On opening, "Try the demo" has a ring around it that's meant for keyboards (`src/web.js` line 94).

### On hold (VoiceOver)
- On hold, not checked further: in Summary, VoiceOver stops on a chart without a name and says only "Image".

## What was unsteady, and what I got wrong first

The three runs above are of the final tests. Before that:
- **First complete run (34 tests, two of them now on hold): 10 failed.** Two were findings 3 and 6. One, about double taps, led to finding 1. One was the chart without a name (on hold). Six were my own mistakes: a tab left over from an earlier test, a field scrolled out of view, an amount that already existed, two that waited for the wrong words in the demo, and a VoiceOver walk that was too short.
- **D3 failed once** in a later batch that I stopped and replaced. The expense was there, but its name had lost its last two letters. The page had received the keys up to 2 seconds late, while the app itself needs 1 ms per letter: this Mac was short of memory. Every test now waits until the field shows what was typed.
- **Done on the keyboard's bar was tapped too early** in a side check, while the bar was still sliding up. The tests now wait for it to stop.
- **An earlier version also gave the same 29 of 32 three times running.** Then B3 failed in a short check of the one command. That was finding 5: the simulator had gone over to the Mac's keyboard. The helper now asks for the iPhone's own keys, and the tests check that they're really there.
- **The next complete run then had 4 extra failures (B1, D1, E3, E4).** My tests moved to the next field while the form was still moving, or while that field was under the keys. They now press Done first and wait for the cursor. The three runs in the table came after that, with nothing changed since.
- **Not settled:** the test tool's own double tap, with only 2 to 3 ms between the taps, sometimes saved nothing and left the form open with everything in it. No finger is that fast, so I don't count it, but a quick double tap on Save is worth a try on a real iPhone.
- **Not a finding:** in light mode the screen is black for a moment while the app opens. Apple's own Contacts does the same on this simulator.

## What I chose not to test

- The sums, the week rules, backup and restore, and two phones changing the same thing. They're the same on every platform and are better tested without a phone.
- Swiping from the left edge to go back in Settings. The app doesn't offer it, and "‹ Settings" is there.
- Saves that are refused (as opposed to no connection). Nothing about that is particular to an iPhone.
- How fast it opens. On this Mac the numbers would say more about the Mac.
- **Other sizes of iPhone.** Everything ran on the largest one only; I left out a second simulator to spare the Mac's memory. A run on the smallest (`SIM=<id> ./run.sh` with an iPhone 17e) is the first thing I'd add.
- The folding iPhone, Reduce Motion, Increase Contrast and Reduce Transparency.

B5 types a comma on an English keypad. It proves that 12,50 is read as $12.50, not that the keypad shows a comma.

## What needs a real iPhone

- Real Google sign-in, a real connection that drops and returns, and iOS really running short of memory or storage.
- How dragging, the pull-down and double taps feel to a thumb; one-handed reach; vibration.
- Autocorrect, dictation, other keyboards, and pasting from other apps.
- Opening speed, scrolling smoothness, heat and battery.
- The link to GitHub opening in Safari: here it was caught and written down, not followed.
