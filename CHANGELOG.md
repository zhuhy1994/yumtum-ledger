# Changelog

What changed in YumTum, newest first. Each entry opens with the change that matters most, then the smaller fixes. A whole
number is a big step or a new direction, a decimal is a round of refinements, and small releases with one purpose share an
entry. Skipped numbers (such as V13.3) were never released.

The app was called Makan Ledger until V13. V1 to V12.6 ran as a private page inside the Claude app.
Some versions have longer notes in [`docs/archive/`](docs/archive/).

## Next: V15.1, opening offline (planned)

Opening the ledger with no connection, on the website and in the apps. Today a phone needs a connection to open YumTum; changes made after that wait
on the phone until they can be saved. Also planned: "Added" only when the change is safe on the phone, and Save staying in view on iOS when the phone is turned while typing.

## V15 (24 Dec 2026): iOS and Android apps, from the same code

**YumTum now also builds as an iOS app and an Android app, from the same code as the website.** The apps are built and tested on emulators with sample
data, and aren't released. Signing in with Google in the apps is set up, but not yet tried with a real account.

On the website:
- The keyboard's Enter or Done no longer saves an expense by itself in the middle of a word. This happened in an old Chrome on Android.
- With a physical keyboard connected to a phone, Save goes back to the foot of the form after you type.
- Changes waiting to be saved are never written over if they can't be read: they're set aside, you're told, and YumTum tries again.
- A share under 1% says "<1%" instead of 0%, amounts over $10,000 show one "~", and a note about blocked dates wraps instead of shrinking.
- On iOS, opened from the Home Screen, the Log should no longer show through behind the keyboard.
- The demo links to the code, and says who made it.

In the apps:
- "Added" appears once the entry is safely on the phone, and waiting changes are kept where the phone doesn't clear them.
- Text follows the phone's own size, up to twice as large.

## V14.6 (24 Dec 2026): a half-typed expense comes back

**If your phone closes YumTum while you're typing a new expense, the next + brings it back.** It stays on that phone for up to
7 days, Discard clears it, and nothing is saved until you tap Save.

- Reopened on a later day, the expense moves to today's date and says so, unless you had picked the date yourself.
- A second tap on Save, up to half a second after the first, no longer opens an empty form over the entry you just saved.
- With the phone on its side, the form's title no longer covers the box you're typing in.
- Just after midnight, + always starts on the new day.
- The Add form reaches the bottom of the screen. Search results and Summary's tables have slightly more room, as the demo already had.
- On a phone, the welcome page opens without a ring around "Try the demo".

Most of these were found by two independent sets of tests, one for iOS and one for Android.

## V14.5 (22 Dec 2026): at home on Android

**YumTum is now tested and fixed on Android, with both navigation styles:** swiping and the three buttons. Back closes one thing
at a time, and leaves the app only when nothing is open.

- On every phone: a keyboard that's slow to appear no longer covers the field you tapped, and a double tap on Save no longer opens
  something underneath on a slow phone.
- "Bites" stays in its row on phones from 360 wide.
- The tests now run on Android 14 and 17 emulators too. Android 14's own Chrome is too old to hear Back, so Back is tested on 17.

## V14.4 (22 Dec 2026): entries waiting to sync

**YumTum now asks the phone to protect entries that are waiting to sync, and warns you if one can't be kept,** until it's saved.

- Settings shows the phone's answer. In the iOS simulator it was yes for YumTum opened from the home screen, and no in a browser tab.
- A Repeat visits group waiting to save now counts as waiting. Before, the app could say "Synced" too early.

## V14 to V14.3 (15 to 22 Dec 2026): open to everyone, and safer backups

**Anyone can try YumTum without signing in and read how it's built.** The whole app runs as a demo with made-up data, and the
code is public on GitHub.

- The demo at `/demo/` keeps its data in the browser, apart from the real app's. The build refuses to ship a demo that contains
  Firebase code or the live site's address.
- Two phones starting the day's backup at the same moment no longer collide: one keeps it and the other steps aside. Undo stays
  available after a restore while another phone is tidying up. The tests were written before the fix.
- The script that restores a backup from a computer also removes months added since that backup, and names them first in a dry run.
- The welcome page leads with the demo and links to this repo, and so does the page shown to accounts that aren't members.
- A shared link shows a preview with the name, one line and a picture. New screenshots, with made-up names in every example.
- The site's web key only works from the site's own addresses, and the site now sends the header that makes that check possible.
  The security rules are still what protects the data.
- Smaller: the licence note and version number in Settings are easier to read, and the top of the welcome page can always be
  scrolled to.

## V13.6 to V13.7 (15 Dec 2026): saves that can't overwrite each other

**Every save became one database transaction.** If another phone saves in between, the change is applied again to the newer
copy, so neither is lost.

- The sync label tells the truth when a save is refused, and the app no longer locks itself because of it.
- The security rules stop a wrong clock from unlocking the day's backup.
- Adding a trip total has its own Expense | Blocked dates switch, and the categories sit in one joined row.
- Search says when it's looking in all months, with one tap back to this month.
- Closing an expense with nothing typed no longer asks to discard it.

## V13.1 to V13.5 (15 to 28 Nov 2026): fixes from daily use

**The app stays signed in and opens straight to the ledger.** The rest came from notes sent from inside the app.

- Vouchers show what's been logged and what's left.
- Trips can carry a note, and Little patterns can pick up a remark that keeps coming back.
- Week dates read as ranges, with skipped days in brackets.
- Every active category is offered when adding an expense.

## V13 (13 Nov 2026): YumTum, on the web

**The app got its own name, its own site and its own database.** It moved out of the Claude app to Firebase, with Google
sign-in limited to the ledger's members.

- Security rules check who is asking and what is being written. They were attacked on purpose before launch, and the gaps
  found were closed.
- The data was copied across and compared, document by document.
- It can be added to a smartphone's home screen.

## V12 to V12.6 (12 to 13 Nov 2026): groups, backup and restore

**The ledger keeps a daily copy of itself, and Restore goes back to it,** with one Undo.

- Repeat visits can be grouped, such as several bubble tea shops counted as one. Groups never change what was logged.
- Spellings and groupings have their own page in Settings.
- Report bugs and ideas sends a note from inside the app.
- Moving a day between weeks works on phones again.

## V11 to V11.7 (8 to 11 Nov 2026): trips and calmer settings

**Trips became blocked dates:** days kept out of weeks and logged days, with one total per trip outside the budget.

- Settings ask before saving, and every change can be undone.
- A budget change can apply to one month or to every recorded month.
- Drink styles can be renamed or added, and other types can have their own.
- Moving a day between weeks asks inside the sheet instead of in a pop-up.
- Fixed a freeze when a form exactly fitted the screen.

## V10 to V10.7 (2 to 3 Nov 2026): a Summary that explains change

**Summary was rebuilt around one question: what changed, and is it worth noticing?** A separate engine decides what counts
as up, down or maintained, and adjusts for the days logged.

- Little patterns replaced the habit charts with short readings, each with the numbers behind it.
- Too little data says so, instead of showing a large percentage.
- Legends are written from the rules themselves, so they can't drift from the code.

## V9 to V9.10 (26 Oct to 1 Nov 2026): ready for daily use on a phone

**Forms, keyboard and calendar were rebuilt for touch,** and a pre-launch audit fixed 30 proven bugs.

- Sheets swipe closed, stay above the keyboard and ask before discarding.
- The app has its own calendar, which only offers dates that can be used.
- Weeks got rules: they never overlap, and moving a day between two of them asks first and can be undone.
- Editing an entry changes only what was edited, so it can't undo someone else's change.
- An automatic test runner opens the app at phone sizes, in light and dark.

## V7.5 to V8 (20 Oct 2026): no lost entries

**Saving moved from whole months to single changes.** Two phones can save at once and both entries stay.

- Unsaved changes survive a reload and keep retrying until they land.
- Deleted entries can be brought back for 30 days.
- Older entries were reviewed and moved to separate fields: type, place, style and remarks.
- Misspelt places are matched more carefully, and stay fast over several years of data.

## V6.5 to V7 (19 Oct 2026): the monthly report

**Each month is compared with the one before,** group by group: visits, spend, share and average.

- Every kind of food and drink has its own shape. The Log stays free of colour, and Summary uses it.
- Repeat visits lists the places and items that come up most.
- Credit card became a way to pay.
- Charts work by tapping, not hovering.

## V4 to V6 (18 Oct 2026): what kind of meal was it?

**Every food entry got a type,** and meals split into "Everyday" and "Non-everyday". That's still the heart of Summary.

- Search across every month, with filters that only offer what can be found.
- Misspelt places count together in analysis, but what was typed is never changed.
- Tap a group in Summary to see its trend by month.
- The first automated tests, and a build that stops when one fails.

## V1 to V3.5 (29 Sep to 9 Oct 2026): from notes to an app

**It replaced expenses typed by hand into a notes app.** The first version already had tap-to-pick categories, people,
months and weeks, automatic totals and a budget countdown.

- V2: one monthly budget, vouchers that count down until they're used up, and weeks with dates chosen by hand.
- V3: groceries logged by the week, and voucher spending outside the log.
- V3.5: the first design audit. The same week now shows the same total on every screen.
