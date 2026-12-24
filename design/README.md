# Design notes

What YumTum learned about designing an app for phones, from the first version to V14.5: the rules, why each one exists, and which release it came from. They're for the
next round of work on this app, and for anyone who wants to borrow them.

| You want | Read |
|---|---|
| Every rule, with its reason, its release and how it's checked | [`rules.md`](rules.md) |
| To use the rules in your own app, or give them to your AI | [`for-your-ai.md`](for-your-ai.md) |
| How the rules were found, which practices were consulted, and the lessons | [`how-it-was-made.md`](how-it-was-made.md) |
| Whose work it builds on | [`credits.md`](credits.md) |

## See it
**[Try the demo](https://yumtum-ledger.web.app/demo/)**, the whole app with made-up data. The pictures come from it.

Up, down and unchanged each have one look, used everywhere, and colour is never the only sign:

<img src="pictures/change.png" width="440" alt="A month so far compared with the month before. First what is worth noting: specialty drinks, more spend, 2.1 times. Then seven kinds of food and drink with their share, four with a red up or green down triangle, and three under 1%, marked Maintained">

The same choices on a narrow phone and on a wide one. The meals drop their dots to stay on one line, and nothing scrolls sideways:

<img src="pictures/widths.png" width="870" alt="The eight food and drink types as bubbles, in two rows of four at 360 wide and at 440 wide. At 360 the four meals have no dots">

## If you read only ten
1. Nothing scrolls sideways.
2. The field in use and its Save button stay above the keyboard.
3. What you tapped stays under your finger.
4. Save is always in the same place.
5. Ask before losing something typed, and only then. Offer Undo for the rest.
6. Colour means something, and is never the only signal.
7. The same thing shows the same figure on every screen.
8. Too little data says so, instead of showing a big percentage.
9. Never change what someone typed.
10. Write the test first, then look at the screen as well.

## Where it stands
- **97 rules, 11 testing practices.** Tests measure 69 of the rules and part of another 9. The other 19 are marked “By eye”: a change can break them without any test failing.
- **No skill is packaged yet,** for Claude or any other AI. [`for-your-ai.md`](for-your-ai.md) has a plain block to paste, and says which files can be reused.
- **It comes from one app.** The rules fit a ledger opened for a few seconds at a time. They haven't been tried on another app.
- **Free to reuse:** this folder is under [CC BY 4.0](LICENSE), with credit to Huaying. The code it links to isn't: that's PolyForm Noncommercial.
- **The owner's own list comes first:** [`docs/ui-rules.md`](../docs/ui-rules.md). These pages explain it and add the rest.
