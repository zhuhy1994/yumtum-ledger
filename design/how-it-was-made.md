# How the rules were found

YumTum went from a first page to V14.5 between 29 September and 22 December 2026. The owner used it every day, set the rules and made the product decisions. Claude agents looked
up good practice, built, and measured. This page keeps the method, so the next round starts from it.

## The loop
1. **The owner reports what felt wrong,** in their own words, from real use.
2. **Look it up:** a design skill or a platform guide that fits the question.
3. **Adapt it to a ledger opened for a few seconds.** Some ideas were turned down for that reason: see below.
4. **Write the test, then the change.**
5. **Try it with a real finger or a simulator's,** then release when the owner says yes.
6. **Keep the rule with its reason.**

## Rounds of practice, and what each one left behind

The skills named here were written by others. They were read for guidance, and [credits](credits.md) says whose they are.

| Release | The question | What was consulted | What stayed |
|---|---|---|---|
| V3.5 | Is it easy, and is it right? | Skills for critique, interaction design, UX discovery and a measured audit. Nielsen's heuristics, WCAG 2.2 | N1, A1, A2, T7, L8, and measuring as a habit |
| V4 to V5 | How should kinds of food look? | A skill for charts and palettes. Apple's and Google's design guides | C2, C7, C11, T1, T3 |
| V6 to V6.5 | Where does colour belong, and how do charts work by touch? | Skills for UX writing, research and strategy | C1, C2, W3, N6, N7, T4, T8 |
| V7 to V7.5 | When is a change worth mentioning? How should suggestions behave? | Skills for data analysis and visual design. Guidance on small numbers and on suggestion lists | N8, C9, the first thresholds |
| V9 to V9.9 | Does it feel right on a phone? | A review skill for iOS apps. Apple on sheets, Material on message times | S3 to S5, S11, K1 to K5, L5 |
| V9.10 | What breaks between features? | Skills for test planning and debugging. Three agents with one risk each | T5, S10, S14, Q11 |
| V10 to V10.6 | Can change have one language? | Skills for design systems and accessibility | C3 to C6, N2 to N5, S1, L3 |
| V10.7 | Which habits are worth telling? | A skill for research synthesis. Three agents read the same data separately, and every claim was recounted | N9, W9 |
| V11 to V11.7 | Why does a form freeze? How should questions read? | Skills for debugging and UX copy | P2, S7, S8, W4 to W6 |
| V12.5 to V12.6 | Is it ready for daily use? | A skill for test strategy. Five agents, each with a role, and one to disprove them | S2, Q1, Q11 |
| V13.6 to V13.7 | What still annoys after a month? | Notes from inside the app. A critique of the category row | S5, S14, S16, and one joined row of categories |
| V14.5 | Is it as good on Android? | Google on Back, gestures and drawing under the bar. One agent reviewed the code: of its 12 claims, 8 were fixed, 2 didn't hold on the phone and 2 wait in the backlog | P7 to P15, K1, K4, L4, T5 |

## Lessons worth keeping
- **The late keyboard.** Remarks vanished behind the iOS keyboard while Android was being worked on, so the Android change got the blame. It wasn't guilty. The same thing happened
  in the released version whenever the keyboard took longer than 350 ms. Only repeating the same taps on both versions showed it. *Repeat first, explain second.*
- **The form that fitted too well.** Tightening the spacing made a form fit its sheet exactly, and it froze on iOS. A box with nothing to scroll lets touches through. *A good-looking
  change can break something underneath.*
- **The kind test database.** A feature passed every test and failed on phones, because the real database hands out copies that can't be edited. Now the stand-in does too.
- **Colour, taken away.** The list got calmer when colour left it in V6.5. With the food colours gone, the owner asked for people's colours back in V7.
- **One phone isn't the design.** The bubbles fitted the owner's wide phone for months. Every narrower one wrapped, and nobody had looked.
- **Say nothing when there's nothing to say.** Small counts wobble by themselves. Much of the work on Summary was deciding when a change isn't news.

## What we turned down, and why

| Idea | Why not |
|---|---|
| Correcting spellings as people type | It changes what they wrote. It's offered instead |
| A tickbox to say a meal was special | The name already says it. Another box is another step |
| Paged cards in Summary | They split facts that explain each other, and need sideways swipes |
| Projecting a month in progress | About five times the false alarms |
| Tap outside to close a form, whatever is in it | One stray tap would lose what was typed. For an empty form it's planned for V15 |
| Up and Down buttons to reorder entries | They'd sit in a sheet, which covers the list you're ordering. Dragging happens where the entries are |
| Undo that stays until it's closed | The owner wants no leftover messages. Destructive actions also ask first |
| Blocking Android's Back swipe near the edges | Google advises against it, and people rely on it |

## For the next round
- **Read first:** [`rules.md`](rules.md) for the area you're changing, then [`docs/backlog.md`](../docs/backlog.md) for what's open there.
- **Known weak spots:** text under 13 px, reordering without dragging, no screen-reader pass, payment tags in the calm list, and rules marked “By eye”.
- **When a rule changes:** update [`docs/ui-rules.md`](../docs/ui-rules.md) if it's the owner's, then `rules.md` with the new release and reason. Update the block in [`for-your-ai.md`](for-your-ai.md)
  only if it holds for other apps.
