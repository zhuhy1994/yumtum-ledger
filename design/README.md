# Design notes

What YumTum learned about designing an app for phones, from the first version to V14.5: the rules, why each one exists, and which release it came from. They're for the
next round of work on this app, and for anyone who wants to borrow them.

| You want | Read |
|---|---|
| Every rule, with its reason, its release and how it's checked | [`rules.md`](rules.md) |
| To use the rules in your own app, or give them to your AI | [`for-your-ai.md`](for-your-ai.md) |
| How the rules were found, which practices were consulted, and the lessons | [`how-it-was-made.md`](how-it-was-made.md) |
| Whose work it builds on | [`credits.md`](credits.md) |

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
- **94 rules, 11 testing practices.** Tests measure 68 of the rules and part of another 9. The other 17 are marked “By eye”: a change can break them without any test failing.
- **No skill is packaged yet,** for Claude or any other AI. [`for-your-ai.md`](for-your-ai.md) has a plain block to paste, and says which files can be reused.
- **It comes from one app.** The rules fit a ledger opened for a few seconds at a time. They haven't been tried on another app.
- **Free to reuse:** this folder is under [CC BY 4.0](LICENSE), with credit to Huaying. The code it links to isn't: that's PolyForm Noncommercial.
- **The owner's own list comes first:** [`docs/ui-rules.md`](../docs/ui-rules.md). These pages explain it and add the rest.
