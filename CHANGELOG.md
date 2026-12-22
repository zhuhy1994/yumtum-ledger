# Changelog

What changed in YumTum, newest first. Each entry opens with the change that matters most, then the smaller fixes. A whole
number is a big step or a new direction, a decimal is a round of refinements, and small releases with one purpose share an
entry. Skipped numbers (such as V13.3) were never released.

The app was called Makan Ledger until V13. V1 to V12.6 ran as a private page inside the Claude app.
Some versions have longer notes in [`docs/archive/`](docs/archive/).

## V14.3 (22 Dec 2026): the code is one tap away

**The welcome page links to this repo,** so anyone who opens the app from a shared address can find the code too.

- The private page, shown to accounts that aren't members, has the same link.
- The first line, and the preview of a shared link, now say what the app is: a food and drinks budget app, used every day.
- The licence note and the version number in Settings are easier to read.
- On a short screen, the top of the welcome page can always be scrolled to.

## V14.2 (22 Dec 2026): safer backups

**The daily backup and Undo restore no longer trip over each other** when two phones are in use at the same moment.

- Undo stays available after a restore, even if another phone is still tidying up the day's older copies.
- When two phones start the day's backup together, one keeps it and the other steps aside. That used to show up as a
  failed backup.
- The script that restores a backup from a computer now also removes months added since that backup. A dry run names them
  first.

## V14.1 (21 Dec 2026): the demo comes first

**The welcome page leads with the demo,** so anyone can try the app before signing in.

- A shared link shows a preview with the name, one line and a picture.
- The demo says "Saved in this browser", because that's where its data stays.
- New screenshots, and made-up names in every example.
- 22 Dec: the site tells Firebase which site a request comes from, so its web key can be limited to the site's addresses.

## V14.0 (15 Dec 2026): a demo for everyone

**The whole app runs as a demo at `/demo/`,** with made-up data and no sign-in. Nothing typed there leaves
the browser.

- A new welcome page, with a full-screen gallery of screenshots.
- The demo keeps its data apart from the real app's, even in the same browser.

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
