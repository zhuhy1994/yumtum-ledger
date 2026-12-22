# History before the PM log (Sep to Dec 2026)

`docs/pm-log.md` starts on 14 Dec 2026. This page covers what came before it, so nobody has to guess why something is the
way it is. It holds decisions and lessons, not release notes (those are in `CHANGELOG.md`, with older detail in `docs/archive/`). No spending data.

## Timeline
| When | Version | What changed |
|---|---|---|
| late Sep | V1 to V2.1 | One ledger page inside the Claude app. One monthly budget for everything counted. The ledger starts in June 2026 |
| 9 Oct | V3.5 | The first UX audit and critique |
| 18 Oct | V4 to V6 | F&B types and groups, Search, the first Summary tables, iPhone fixes |
| 19 Oct | V6.5, V7 | Shapes in the Log and colour only in Summary. The monthly change report, Repeat visits, credit card payment |
| 20 Oct | V7.5, V8 | Every entry moved to type, place, style and remarks. Saves became per-entry changes with a queue |
| 26 Oct to 1 Nov | V9 to V9.10 | Beta preparation: keyboard, sheets, own calendar, week rules. A pre-launch audit fixed 30 proven bugs. Headless test runner |
| 1 to 3 Nov | V10 to V10.7 | Summary rebuilt on the change engine (`insights.js`). Little patterns replaced the Habits charts |
| 8 to 11 Nov | V11 to V11.7 | Settings ask before saving. Blocked dates and the Travel category. The week move asks inside the sheet. Git starts at V11.1 |
| 12 Nov | V12, V12.5 | Spellings and groupings, Repeat visits groups, days-logged tiles, card limit at 10% of the budget |
| 13 Nov | V12.6, V13 | Backup and restore, notes to the builder. Renamed YumTum and moved to the web: Firebase, Google sign-in for two |
| 15 to 28 Nov | V13.1 to V13.5 | Stay signed in, notes on blocked dates, vouchers logged and left, week ranges, fixes from the owners' notes |
| 14 Dec on | V13.6 onward | See `docs/pm-log.md` |

Before V13 the app ran in the Claude app with the Claude app's own database. That version is closed and only says it moved.

## Decisions that still hold
- **Never change what was typed.** A suggestion is offered, never applied. Spellings are folded when the app reads the entries, never in what's saved. That
  reading covers the Log's display, search, suggestions, Repeat visits, and the drink group of a misspelt place.
- **A named place makes a meal "Non-everyday".** It's inferred, with no tickbox. The owner set the exact labels: “Everyday” meals,
  “Non-everyday” meals, Specialty drinks.
- **Name and remarks:** Name holds the item or the place. Areas and side notes are remarks. Only Name decides: a shop
  written in Remarks never makes a meal "Non-everyday".
- **No food colours in the Log.** Shapes there, colour in Summary only. Two exceptions: people's name tags use their own colours
  (since V7), and an entry that isn't food or drink shows its colour-filled category tag. Red ▲ is up, green ▼ is down, teal is Maintained.
- **Legends come from the rules in code,** and never show a real figure.
- **Blocked dates are not logged days.** Ranges have two choices: allow the first and last day, or nothing.
- **By-week categories** (Supermarket, Friends) sit on the week's last day, so their dates are not visit dates.
- **Little patterns** read finished months only, and read a person's habits only from entries logged to one person.
- **Every Settings edit asks, then offers Undo.** Text buttons are never underlined.
- **One sheet size, Save in the same place.** Add and Edit should not need scrolling on a 440 pt phone.

## Lessons that cost time
- **A sheet must always be able to scroll by 1 px on iOS.** If the content fits exactly, the page feels frozen.
- **Database copies can be read-only.** The week move failed on phones until the app copied every document on arrival. The fake
  database freezes its data so tests catch this.
- **The layout can shift under a finger** when the keyboard closes. Questions inside the sheet work; pop-ups didn't.
- **Simulator screenshots lag one tap behind.** Wait about 1.5 s, or poll for the result.
- **Agents:** a few small ones with one risk each, and a failing script as proof, worked. Large fan-outs used up the plan.

## How the main features are meant to work, and why
- **Weeks are hand-made sets of dates.** The owner asked in September to choose the exact dates. A week stays inside one month,
  so it can be shorter or longer than 7 days, and can skip days. Two weeks never share or interleave dates. New week starts
  filled in up to Sunday, and the dates can be changed. Monday to Sunday weeks would break at month ends.
- **Trips are Blocked dates, not weeks** (since V11). Blocked days can't join a week and aren't logged days. The first and last
  day can be allowed. Trip spending is one total per trip, outside the budget and Summary. Before V11, trip days were simply
  left out of the weeks.
- **Vouchers** are one balance that counts down across months from a start date until it's used up. There is no top-up: more
  credit is a new voucher. Paying with one still counts toward the monthly budget, so a voucher is a way to pay, not extra
  budget. V13.5 shows both logged and left.
- **The ledger starts in June 2026** because the owner asked for no history before it (V2.1). June therefore has no earlier month
  to compare with.
- **Categories.** F&B is all food and drink, and is always logged by day. Supermarket is groceries, logged by week as one amount.
  Friends is social spending. Travel is left out of the budget. Other is the rest. Names, colours, "By week" and whether a
  category counts can all be changed in Settings, except for F&B.
- **F&B groups.** A meal (breakfast, brunch, lunch, dinner) is "Everyday" with no name and "Non-everyday" with one. Drinks split
  by the style picked: Coffee, Specialty drinks (bubble tea, fruit tea, yogurt drinks), or Other drinks (juice, soft drinks, or
  no style). Bakery, Desserts and Bites are their own groups. "Unsorted" is an F&B entry with no type.
- **"Both"** means the entry was shared. It's the default, it's never split in half, and it counts as neither person's own:
  filtering by one person leaves it out.
- **The budget is one monthly total,** not one per category. A new month takes the last budget, and a category can be left out.
- **Both people have the same rights** in the app and the rules: entries, weeks, settings, restore, notes. Product decisions
  come from the owner.
- **Version numbers:** a whole number is a big change or new direction, and a decimal is a round of refinements or fixes.

## Records: what is where
- **GitHub (`yumtum-ledger`):** everything needed to work on the app. The PM and a new session can rely on it alone.
- **The Mac only (`fnb-ledger`, never pushed):** the code history from V11.1 to V14.0, the data backups, and older docs that quote real
  figures (V4, V7 to V9, V10.7, the first UX audit, the insight evidence). What still matters from them is in this page,
  `docs/ui-rules.md` and `docs/insights.md`.
- **Not found:** the two retired helper sessions' transcripts. Their findings reached `docs/backlog.md` through the PM.

## What's easy to get wrong
- **Spellings and Repeat visits groups are separate on purpose.** A folded spelling also affects suggestions and can decide a
  drink's group, so it can move spend between groups. A group (such as several bubble tea shops) applies to the Repeat visits
  table only.
- **`docs/native-app-plan.md` is from before V13.** Its first four steps (Firestore, the data copy, sign-in, the web app) are
  done. What's left is the iPhone and Android apps, **on hold** since 20 Dec. Don't promise them anywhere.
- **The reason for the public repo** (the owner, 20 Dec): a portfolio piece with test data that strangers can take and try.
- **The owner's plan has a token limit.** No large agent fan-outs, and run only the tests a change needs until release.

Reviews still owed are in `docs/insights.md`.
