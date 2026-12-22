# YumTum closed beta: plan and weekly log

Beta from V12.6. Testers: Alex and Sam, logging daily on iPhone, in YumTum on the web (https://yumtum-ledger.web.app, from the home-screen icon) since V13.

## Exit criteria (all met over 2 to 4 weeks)
- Both of you log every day, with no lost entries and no entry that appears twice.
- Both phones always end up showing the same entries. Any mismatch is explained and fixed.
- Nobody gets stuck: no sheet, keyboard or screen you can't get out of.
- One month-end total (November) matches a manual recount from the Log.
- Every note in Report bugs and ideas has been answered (Done, or moved to a later version).

## Known issues going in (from the 12 Nov RC test; none loses data)
- The type chips can change order after a type is renamed, and the suggestion chips can swap places after a save.
- Before anything is logged in a new month, Food habits shows only the empty donut. The report and the tables come back with the first entry.
- A trip is set in Settings → Blocked dates, which is hard to find the first time.
- Search switches the month to "Any month" as soon as you type, without saying so.
- The budget note "Carried over from June 2026" after "apply to all" reads oddly.
- During an outage the pill says "Saving 1 change…", not "offline". It recovers by itself.
- At 320 pt the Remarks hint is cut off.
- Closing the Add sheet after only tapping "Credit card" asks whether to discard.
- Messages can briefly cover a row or a calendar day. Taps go through them.
- **Watch:** if iOS freezes the app in the middle of a save for more than 10 seconds, the other phone's write in that gap could be overwritten. Note the time if an entry seems to vanish.

## What Claude checks each session
1. New notes in `feedback/` (Report bugs and ideas), read with `node scripts/feedback.mjs` and answered with `node scripts/feedback.mjs done <id> "<reply>"`.
2. `diag/weekmove`: the trace of week moves, save errors, backups (`backup`, `backup-error`) and restores.
3. `backup/meta`: that the day's copy holds the day before. A missing day means neither phone opened the app that day, which is fine.

## Weekly log
| Week | Logged daily (Alex / Sam) | Notes sent | Problems seen | Fixed in |
|---|---|---|---|---|
| 16 Nov | | | | |
