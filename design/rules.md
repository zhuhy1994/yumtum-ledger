# The rules, and why

Every design rule in force in V14.5. Most came from daily use of the app on a phone, often after a version got it wrong.

**How to read the tables**
- **Since:** the release whose notes first record the rule. Two releases mean it was tightened later.
- **Check:** how we know it still holds.
  - A name like `sheet K5` is a test that **measures** it: file `tests/sheet.test.js`, check K5. `sweep` is `.audit/sweep-v5.js`, which opens 18
    screens and states at 320 px, in light and dark.
  - **Part** means a test covers some places, not all.
  - **By eye** means no test fails if it breaks. Someone has to look.
- **Why** comes from the release notes, the first design audit, the code or the owner's own requests. A dated quote is the owner's own words, with typing slips fixed. **Guidance** is
  someone else's, with a link. Six rules had no written reason (L3, L7, N7, W5, A3, A5). Theirs were filled in on 23 Dec 2026, after the rules were already in use.
- Sizes are CSS px: the same as points on iOS and dp on Android.

The owner's own short list is [`docs/ui-rules.md`](../docs/ui-rules.md). If the two ever differ, that one wins.

## Layout

| # | Rule | Why | Since | Check |
|---|---|---|---|---|
| L1 | Nothing scrolls sideways. Bubbles and rows wrap. One exception: a zoomed trend chart scrolls inside its own card | The owner's rule from the first version. It also ruled out paged cards, which need sideways swipes | V1, V5 | `sweep`, `layout`, `bubbles Z1`, `ui X7b` |
| L2 | Check at 320 wide and at the 440-wide phone it was designed on, and on Android at 360 and 411 | A row that fits one width wraps on another. “Bites” fitted at 440 and dropped to a new line on everything narrower | V5, V14.5 | `layout`, `bubbles` |
| L3 | One spacing scale: sheets and tiles use gaps of 4, 8, 12 or 16. Older CSS still has 6, 10 and 14, and a sheet has 10 at its top and 20 above its title | The owner, 1 Nov: “check around your spacings and wrappings used to see which are the settings that need to be universally applied”. Guidance: a small set of steps keeps spacing consistent across layouts ([Atlassian](https://atlassian.design/foundations/spacing)) | V10 | By eye |
| L4 | Bubbles fill the width in as few rows as possible. A row gives up side padding, then goes to 13 px text, before it wraps | The owner asked for the fewest rows, and for narrow phones to match the wide one | V9, V14.5 | `ui9 A3`, `ui9 L4`, `bubbles T1` |
| L5 | One component per job: one week tile, one calendar, one table builder | A new pairing becomes a one-line change | V6.5, V9.9 | By eye |
| L6 | What you tapped stays under your finger. A redraw never moves it | Sheets jumped while a choice was being tapped | V9.5 | `ui95 P1`, `v12 T1` |
| L7 | You come back to where you were: each tab, the page behind a sheet, and Settings after an inner page | The owner, 1 Nov, when an opening calendar pushed the page away: “user flow wont be broken abruptly”. Guidance: people expect a screen to stay as it was until they dismiss it ([Android](https://developer.android.com/topic/libraries/architecture/saving-states)) | V6.5, V11.6 | `ui Y5a`, `ui X8c`, `v116 S8` |
| L8 | The main actions sit at the foot: tabs, search, Add | The first audit found that controls at the top need a change of grip. The month arrows are still up there | V5 | By eye |
| L9 | A long label stays on one line with its value after it, rather than wrapping to make figures line up | The owner preferred the words unbroken | V10.6 | By eye |
| L10 | Every part stays inside its card | Tables ran past their cards at 320, and long month names past their space | V6.5, V10.5 | `layout`, `ui Y1a` |
| L11 | In a table, small marks like “new” and “same” sit under the number, right-aligned with it | The owner asked for it | V10.6 | `design new-under` |

## Touch and type sizes

| # | Rule | Why | Since | Check |
|---|---|---|---|---|
| T1 | Tap targets are at least 44 high: buttons, links, toggles, fields. Small bubbles are 36 with 8 between them | [Apple's](https://developer.apple.com/design/human-interface-guidelines/accessibility) size for iOS. [Google's](https://m3.material.io/foundations/designing/structure) for Android is 48, which the app doesn't reach. That's for a later release, together with how the bubbles line up | V5 | Part: `v115 A2`, `v137 C3`, `v12 L2`, `h3 S2`. `sweep` fails anything under 24 |
| T2 | Text is at least 13 | The owner's rule. It started at 12 in V5 | V5, V13.5 | Part: `v135 A4`, `bubbles M1`, `h1 V1`. `sweep` only fails under 12. **Still broken** in `app.html`: 28 places at 12 px, 6 at 12.5 and one fallback at 11 |
| T3 | Text fields use 16 px text | iOS zooms the page when a smaller field is tapped | V5 | Part: `v126 U5` |
| T4 | On a chart, a tap counts only if the finger moved less than 10 px within half a second | Starting to scroll on a chart opened its tooltip | V6.5 | By eye |
| T5 | Taps are ignored for 0.3 s after a sheet, question or search opens or closes, counted from when the finger landed. For 0.5 s in the same place, if that tap opened or closed it | The second tap of a double tap hit whatever appeared underneath. On a busy phone the tap is handled late, so its own time is what counts. A slower second tap on Save, 0.45 s later, opened an empty form over a saved expense | V9.10, V14.5, V14.6 | `e2e G1`, `e2e G1b`, `e2e G2`, `e2e G1c` |
| T6 | Taps where a message with Undo just closed are ignored for 0.7 s | Found with real taps: the finger pressed what was under the message | V12 | `v12 T5` |
| T7 | Every button answers a press by shrinking slightly, within 80 ms | The first audit found that taps gave no sign at all | V3.5 | By eye |
| T8 | Hover styles apply only where there's a real mouse | A phone leaves the hover colour stuck after a tap | V6.5 | By eye |
| T9 | Entries are put in order by dragging them in the list. No Up and Down buttons in sheets | The owner, 23 Dec: “it's more visual for people to interact right with the content there”. A sheet covers the list, so up and down are hard to picture | V9 | By eye |

## Sheets, messages and finding your way

| # | Rule | Why | Since | Check |
|---|---|---|---|---|
| S1 | Every sheet is one size, with Save in the same place. The common forms fit without scrolling on the 440-wide phone where they can | The owner asked for the same space and wrapping in every form | V10 | `e2e F1`, `e2e F3` |
| S2 | Save stays in view at the foot, whatever the form shows | The pre-launch test found Save below the fold after picking a drink or a credit card | V12.6 | `v126 X1`, `sheet` |
| S3 | A sheet drags down only from the grabber at the top | Dragging on blank space closed forms by accident | V10.5 | `e2e F4`, `e2e F5` |
| S4 | A tap outside never closes a sheet. Planned for V15: it closes one with nothing typed, and asks first if something would be lost | The owner's rule: one stray tap lost what was typed. An empty sheet has nothing to lose | V9 | `ui9 A10` |
| S5 | Closing asks first only if something typed would be lost | One stray tap on × lost what was typed. With nothing typed, there's nothing to lose | V9, V13.6 | `h5 C1`, `h5 C2`, `ui9 A14` |
| S6 | The page behind a sheet is pinned and out of reach | The keyboard focus reached the list behind, and the whole page slid about under the form | V3.5, V6.5 | `ui X8a`, `ui V7b` |
| S7 | A question about something in a sheet is asked inside the sheet | Pop-ups failed on phones: the layout moved under the finger as the keyboard closed | V11.7 | `v116 K1` |
| S8 | Every Settings edit asks Save or Cancel, then offers Undo | Names were easily changed or cleared by accident | V11 | `e2e V11c`, `e2e V11e`, `e2e V11f` |
| S9 | Anything destructive or merging asks first and says what will happen. Deleted entries can come back for 30 days | Losing data by accident was an early worry | V8, V9 | `ui9 E3`, `ui99 R1`, `v12 S5` |
| S10 | Undo puts back only what that change did | Undo used to overwrite what the other phone had saved since | V9.10 | `e2e M2` |
| S11 | A message stays 4 to 10 s by its length. It never covers the field in use, and only its buttons take taps | [Material](https://m3.material.io/components/snackbar/guidelines) gives this range for messages without a button. For Undo, see S17. Ours covered the amount and swallowed taps | V9.9, V12.5 | Part: `e2e G3`, `v125 M1`, `v12 T4` |
| S12 | After you add something, its message takes you to it | A message on its own wasn't enough: the new entry could be out of sight | V9.9 | `ui99 T4`, `ui99 T6` |
| S13 | Filters offer only what can be found, with counts | A list full of options that match nothing looked broken | V6 | `ui W3a`, `ui W3b` |
| S14 | Say when something is hidden or widened: a filter that hides everything names itself, and search says when it looks in all months, with one tap back | “Nothing logged” was untrue, and newcomers didn't notice the wider search | V9.10, V13.6 | `h3 S2`, `h3 S3` for search. Filters: Part |
| S15 | Saving with nothing changed says so, and writes nothing | “Last changed” would otherwise lie | V9.9 | `ui99 S1` |
| S16 | The sync label tells the truth: saving, offline with how many are waiting, refused, or not yet kept on the phone | It has said “Synced” with a change still waiting, and “Offline” when nothing was being kept | V8, V13.6, V14.4 | `v136 O1`, `v136 R1`, `waiting W1`, `waiting P1` |
| S17 | A message with Undo goes away by itself too, after 6 to 10 s | The owner, 23 Dec: “No dangling undos”. Material advises the opposite: a message with a button stays until it's used or closed. Anything destructive also asks first, and deleted entries can come back for 30 days (S9) | V9.9 | By eye |
| S18 | If the phone closes the page while a new expense is being typed, the next + brings it back, with Discard. It stays on that phone, for up to 7 days, and signing out clears it. On a later day its date moves to today, and the form says so | The owner, 24 Dec: “Yes, build it”. A phone short of memory closes a page without a word, and what was typed was gone. [Chrome's guide](https://developer.chrome.com/docs/web-platform/page-lifecycle-api) says to keep unsaved work when a page is hidden | V14.6 | `draft` |

## Keyboard

| # | Rule | Why | Since | Check |
|---|---|---|---|---|
| K1 | The field in use is always above the keyboard, however late the keyboard comes or however tall it grows, and never behind the form's title or Save | Until V14.5 the page moved 350 ms after the tap, so a slower keyboard covered the field. Until V14.6, on a phone turned sideways the form's title covered it | V9, V14.5, V14.6 | `late-keyboard`, `real-keys`, `keyboard A6` |
| K2 | Save or Send can be reached with the keyboard up, and one tap is enough | Part of fixing a form that froze on iOS | V11.1, V14.5 | `keyboard A7`, `keyboard A8`, `sheet` |
| K3 | Suggestions never move the field. At most 3, between the field and the keyboard | The owner's rule: the field stays still while the list changes | V9.9 | `ui99 S2`, `keyboard A5` |
| K4 | Amounts get the number keyboard, and its key says Done | The first keyboard lacked the keys the app asked for. Later, Android's own key jumped to the next field, past the type | V9, V14.5 | `android K1`, `android K2` |
| K5 | Scrolling keeps the keyboard up. A deliberate drag down into it puts it away | People scroll to check something, then go back to the same field. The app also guessed the keyboard's height 90 px too tall, so it vanished “sometimes” | V9.9 | `sheet K5`, `sheet K8`, `sheet K9` |
| K6 | When the keyboard goes, nothing is left behind: no gap, and the dock is back | A blank space under lists turned out to be our own cushion | V10, V14.5 | `keyboard A9`, `keyboard S3`, `late-keyboard after` |
| K7 | On a phone no field takes the focus by itself, except search | A selected field with no keyboard makes iOS scroll back to it on every redraw | V9 | By eye |

## Colour, shape and the language of change

| # | Rule | Why | Since | Check |
|---|---|---|---|---|
| C1 | The list you use every day is calm: neutral shapes, no food-group colours. Colour belongs to Summary | There were already too many shapes and colours, and every new person would have added more | V6.5 | `ui X1a` |
| C2 | One shape per kind of thing, the same on every screen | The owner asked for one set of shapes across the app | V6.5 | `ui X1b`, `ui X2` |
| C3 | Colour is never the only signal. There's always a word, an arrow or a shape | Colour only supports what's written | V6, V10.5 | `design`, `v12 M3` |
| C4 | Change has one look each, everywhere: red ▲ up, green ▼ down, teal “Maintained”, a filled ink pill for “new”, a dashed pill for too little to compare | One set of pieces for all of Summary | V10, V10.5 | `design`, `e2e V10i` |
| C5 | A short form is painted exactly like the long one (“same” and “Maintained”) | A short word showed too little of the gradient, and looked like a different colour | V10.5, V10.6 | `design same-paint` |
| C6 | No group colour sits near the app's own green | A drinks group was green, like the theme | V10 | `design hues-vs-theme` |
| C7 | The palette was picked by script for the best separation for colour-blind viewers, in light and dark | Two groups had been almost identical to them | V4, V10 | By eye since: the script isn't part of the tests |
| C8 | A person keeps one colour, and their name is always written | The name is always there, so colour only helps. The owner asked for people's colours back in the Log in V7 | V6, V7 | `ui W14d`, `ui W14e` |
| C9 | Budget warnings use the share left: amber, orange, red. The same everywhere, and in words | A fixed sum turned a two-day week amber before anything was spent | V7, V9 | `ui9 W1` |
| C10 | Text contrast is at least 4.5:1, and a selected state 3:1 against its track, in light and dark | WCAG 2.2 | V3.5, V6.5 | `sweep`, `design` |
| C11 | Glass is only for what floats: the dock, search and Add. It turns solid if the phone asks for less transparency or more contrast | [Apple's guidance](https://developer.apple.com/design/human-interface-guidelines/materials): glass is for what floats, not for content | V5 | By eye |

**Exceptions to C1:** an entry that isn't food or drink always shows its coloured category tag, and people keep their quiet colours. Both are the owner's choice. Payment tags are coloured too, and
that isn't settled: see [`docs/backlog.md`](../docs/backlog.md).

## Numbers and charts

| # | Rule | Why | Since | Check |
|---|---|---|---|---|
| N1 | The same thing shows the same figure on every screen | The first audit found a week with two different totals | V3.5 | `accuracy` (`.audit/testcases.js`), `node tests/oracle-run.mjs` |
| N2 | Too little data says so, in words, with no arrow and no percentage | 1 to 4 is “up 300%”: true, and no use | V10, V10.5 | `e2e V10f`, `core` |
| N3 | Compare like with like: adjust for the days logged | A month with more days logged looks like more spending | V10 | `core` |
| N4 | A month in progress is compared with the same point last month. It's never projected | Multiplying a few early days gave about five times the false alarms | V10.6 | `e2e V10p`, `core` |
| N5 | Legends are written by the rules in the code, and never show a real figure | A real figure is too specific to explain a rule, and a legend typed by hand drifts from the code | V10.5 | `e2e V10h3` |
| N6 | A chart's tooltip docks in one place, clear of the finger. The same tap again, or a tap elsewhere, clears it | On a tap, the box covered the chart beside it | V6.5 | `ui X6a`, `ui X6c`, `ui X6d` |
| N7 | Chart labels never overlap. If there's no room, the less important ones go | The owner, 18 Oct, asking for the trend graph: “simple but clear”. Guidance: on a small screen, hide the least important annotations ([Datawrapper](https://www.datawrapper.de/blog/text-in-data-visualizations)) | V6.5 | `ui X7a`, `ui X7d`, `v113 A7` |
| N8 | Facts that explain each other stay in one list | Shares add up to a whole, so splitting them over pages hides why one moved | V7 | By eye |
| N9 | A short reading about habits must be countable from the entries, fair to each person, and not repeat a card above | Early drafts guessed from side notes, or read a change in logging as a change in habit | V10.7 | `core` |
| N10 | An amount shortened to thousands says “~” when that rounds it: $10,123.45 is ~$10.12k. So do estimates, with one “~”, not two | The owner asked for it | V9.5, V15 | Part: `ui95 N1` for amounts, `v15 M1` and `M2` for two of the estimates |

The thresholds behind N2 to N5, and the reasons, are in [`docs/insights.md`](../docs/insights.md).

## Words

| # | Rule | Why | Since | Check |
|---|---|---|---|---|
| W1 | Use the owner's exact labels | The owner turned down a near-synonym and set the words | V5 | By eye |
| W2 | Never change what someone typed. Offer the usual spelling, and fold spellings only when reading | Tidying names on save could overwrite what someone had typed | V5, V8 | `ui D3b`, `ui75 E5b` |
| W3 | Headers in sentence case. Legends, one point per line, instead of captions in prose | Wordy captions were hard to read, so they were skipped | V6.5 | `ui X4a`, `ui X4b` |
| W4 | A message asks only for what the phone can do | An error listed + and ×, which the number keyboard doesn't have | V11 | `e2e K2` |
| W5 | Questions name the thing and the result. Buttons say the action: “Discard expense”, “Keep editing” | The owner, 1 Nov, on adding a date back to a week: “letting user know that "the logged record will be added"”. Guidance: say what will happen, and label the buttons with the result instead of Yes and No ([Nielsen Norman Group](https://www.nngroup.com/articles/confirmation-dialog/)) | V9 | `ui9 A11`, `v12 S5` |
| W6 | Text buttons are never underlined. Underlines are for web links | The owner's rule: a button shouldn't look like a link | V11.1 | `e2e V11z6`, `web G1e` |
| W7 | A name is never saved blank. It comes back, and says why | Cleared names were saved as empty | V9.10 | `e2e E1`, `e2e E2` |
| W8 | A field you edit starts with the text in use. Placeholders are for empty fields, with made-up examples | So you edit a text instead of typing it again | V11, V14.1 | Part: `e2e` (group names) |
| W9 | People's names, not pronouns | Part of keeping readings about people fair | V10.7 | By eye |
| W10 | Say only what's true here: the demo says “Saved in this browser”, not “Synced” | It isn't synced to anything | V14.1 | `demo` |
| W11 | Names, notes and colours come from the lists people edit in Settings, never from the code | Renaming a group has to change it on every screen | V6.5 | `ui X3c`, `ui X3d` |

What goes in Name and what goes in Remarks is a convention of this ledger, not a design rule. It's in [`docs/ui-rules.md`](../docs/ui-rules.md).

## iOS and Android

One app serves both. Where they differ, the comment in the code starts with “iOS:” or “Android:”. The full list is under “iOS and Android” in [`app.html`](../app.html).

| # | Rule | Why | Since | Check |
|---|---|---|---|---|
| P1 | **Both:** try a shared rule on both phones before changing it | The owner's rule for Android: no lower standard than on iOS | V14.5 | By eye |
| P2 | **iOS:** a sheet can always scroll by at least 1 px | If the content fits exactly, touches fall through to the page behind and the form feels frozen | V11.1 | `sheet` |
| P3 | **iOS:** open the keyboard inside the tap itself | A focus set even 30 ms later is ignored | V6 | `ui W1a` |
| P4 | **iOS:** use our own calendar | The phone's date wheel ignores the earliest and latest date | V9.5 | Part: `ui99 D1` |
| P5 | **iOS:** listen for the finger lifting, not for a click, when tapping elsewhere should close something | Plain areas get no click event | V6.5 | By eye |
| P6 | **iOS:** the dock may use part of the space above the home bar | The bar is thin and low | V9 | By eye |
| P7 | **Android:** Back closes one thing at a time, by button or by swipe, and leaves the app only when nothing is open | It used to leave the app with a form still open | V14.5 | `back`, `gestures` |
| P8 | **Android:** nothing to drag within 30 px of either side, and don't block the swipe | Google's guidance. That's the Back zone we measured on an Android 17 emulator | V14.5 | `gestures F2` |
| P9 | **Android:** a second quick swipe is an accident, and is caught | The first swipe closed the sheet, and the second left the app | V14.5 | `gestures A5` |
| P10 | **Android:** the dock clears the whole bar at the foot, and sits just above the three buttons for those who use them | The bar is higher than on iOS, and ran through the dock | V14.5 | `gestures F1` |
| P11 | **Android:** a selected field doesn't mean a keyboard. Measure it: the page's height less the visible height | Back puts the keyboard away and leaves the field selected | V14.5 | `keyboard A3`, `android N1` |
| P12 | **Android:** always treat it as touch | Some phones report their screen as a mouse | V14.5 | `keyboard`, on Android 14 |
| P13 | **Android:** redraw only when the width changes | The address bar hiding changes the height on every scroll | V14.5 | `android B1` |
| P14 | **Android:** the status bar dims with the page behind a sheet | It glowed above it | V14.5 | `android T1` |
| P15 | **Android:** offer a maskable icon, and switch off the blue flash on taps | Otherwise the icon is shrunk onto white | V14.5 | `android I1`, `android H1` |

**Known limit:** Chrome before 126 lacks CloseWatcher, so there Back leaves the app. Back is tested on Android 17 only.

## Accessibility

| # | Rule | Why | Since | Check |
|---|---|---|---|---|
| A1 | Every control has a name, and repeated controls say which one they are | Five switches all called “Counts” can't be told apart | V3.5 | Part: `sweep` for missing names. Repeats are checked by eye |
| A2 | A sheet or dialog holds the focus and hands it back when it closes | The focus wandered to the list behind | V3.5 | `ui V7b`, `ui V7n`, `web G4` |
| A3 | Charts work without touch or a mouse: the arrow keys step along, Escape closes | Guidance: people who are blind or have limited movement often use only a keyboard ([WCAG 2.1.1](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html)) | V5 | `ui V6d`, `ui V6e` |
| A4 | Movement stops when the phone asks for less motion | It's the phone's own setting | V3.5, V9.9 | By eye |
| A5 | Changes are read out by screen readers, which speak the screen for people who can't see it. Dialogs are marked as dialogs | Guidance: people should learn of a change they can't see, without being interrupted ([WCAG 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)) | V5 | Part: `web G4` |

C3, C10, C11, T1 and T2 belong here too.

**Known gaps:**
- Entries can only be reordered by dragging, by choice (T9). [WCAG 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) asks for a way without dragging too, so this doesn't meet it.
- A message with Undo goes away by itself, by choice (S17). Some people need longer to reach it.
- Text doesn't follow the phone's own text size. That's planned for V15, not built yet. Apple suggests at least [200%](https://developer.apple.com/design/human-interface-guidelines/accessibility).
- Some text is still 12 px (T2).
- There's no record of a full pass with a screen reader.

## Testing

| # | Practice | Why | Since |
|---|---|---|---|
| Q1 | Write the test first and watch it fail | The owner's rule | V12.6 for every change. Earlier fixes were shown to fail on the old version |
| Q2 | Measure, don't eyeball: heights, contrast, positions | The owner's rule | V3.5 |
| Q3 | Use real taps, swipes and the phone's own keyboard, in a simulator or emulator | The owner's rule. Scripted clicks also missed bugs that real taps found | V6.5, V14.5 |
| Q4 | Put the bug back now and then, and check that the test notices | One test missed the very bug it was written for | V6 |
| Q5 | Make stand-ins as strict as the real thing | The real database hands out read-only copies. Ours didn't, and a feature failed only on phones | V12 |
| Q6 | Work out important figures a second way, with separate code | So the app never checks itself | V3.5, V10.6 |
| Q7 | Freeze the date and use made-up data | Tests that depend on today's date go stale, and the repo is public | V9.9, V14.1 |
| Q8 | Wait for things to appear, not for a fixed time, and start every suite clean | Otherwise tests fail when the computer is busy or the order changes | V14.5 |
| Q9 | Look at the picture as well | All checks passed while a row stuck out 6 px at 360 wide | V14.5 |
| Q10 | Repeat a failure before explaining it | The first explanation of the late keyboard was wrong | V14.5 |
| Q11 | Give each testing agent one risk, and have another try to disprove what it finds | In the pre-launch round only 5 of 12 rechecked claims were real problems | V9.10, V12.5 |
