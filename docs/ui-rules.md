# UI and data rules the owner has set

Standing rules, collected from Sep to Dec 2026. They came from daily use on a phone, often after a version got them wrong.
Check a design or a wording against this page before proposing it. Why the app works as it does is in `docs/history.md`.

## Layout and touch
- Never scroll sideways. Chips and rows wrap. Test at 320 px as well as the owner's 440 pt phone.
- Tap targets are at least 44 pt and text at least 13 pt. Measure, don't eyeball.
- Sheets are one fixed size with Save in the same spot. Don't add lines that make Add, Edit or Edit week scroll at 440 pt.
- Sheets drag only from the grabber at the top, never from blank space.
- Reorder entries by dragging them in the list. No Up and Down buttons in sheets: a sheet covers the list, so up and down are hard to picture there.
- Typed suggestions never move the field. The list fits between the field and the keyboard and scrolls inside.
- A chart's tooltip docks in a fixed spot on touch, clear of the chart and the finger.
- UI work gets real taps and swipes in the iOS Simulator, not only scripted clicks.

## Data
- Never change what was typed, and never add a tickbox to "help". Infer from the text (a named place is a "Non-everyday" meal).
- A suggestion is offered, never applied. Spellings are folded when the app reads the entries, never in what's saved.
- Name holds the item, or the place when no item is named. The shop goes in Remarks, unless it's a repeat brand on its own.
- For meals, food courts, areas and side notes are remarks, so the meal stays "Everyday".
- Official brand spellings, but keep the short forms already used in the ledger.
- Before changing old entries, ask about the unsure ones, with dates.
- Names, notes and colours come from editable data, never from code.

## Words
- Use the owner's exact labels: “Everyday” meals, “Non-everyday” meals, Specialty drinks.
- Sentence-case headers. Captions are legends only, one point per line.
- Legends are generated from the rules in code. They never show a real figure ("n×", "n of N"), and say "adjusted for days
  logged", never "a day" or "per logged day".
- A message must match what the phone can do (the decimal keypad has no operators).
- Use people's names, not pronouns.

## Colour and shape
- No food colours in the Log: neutral line shapes. Colour belongs to Summary.
- Two exceptions: people's name tags use each person's own colour (the owner's request, V7), and an entry that isn't food or
  drink always shows its colour-filled category tag, even when its name is the category.
- Change language, one look each: red ▲ up, green ▼ down, teal "Maintained", a filled ink pill for "new", a dashed neutral pill
  for too few visits. Never add a second style. The short "same" uses the exact "Maintained" colours.
- Never underline text buttons. Underlines are for web links.
- Don't force figures to line up if that wraps a label. Small marks in table cells sit under the number, right-aligned.

## Settings
- A message with Undo goes away by itself after a few seconds. No dangling undos.
- A half-typed expense comes back on the next + if the phone closed the page. Discard clears it, and nothing saves without a tap on Save. It's kept on that phone for 7 days, and cleared by signing out. On a later day it moves to today's date and says so; a day picked by hand stays.
- Every edit asks Save or Cancel, then offers Undo. Anything destructive or merging asks first.
- Fields start filled with the text in use, not a placeholder.
