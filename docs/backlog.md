# Backlog: every open item in one place

The single list of what's open. `docs/pm-log.md` keeps the story of what happened, and `docs/history.md` covers Sep to Dec
2026. When an item is done or dropped, remove it here and log it there. No spending data.

Sources: the two retired helper sessions of 14 and 15 Dec (code audit, UX analysis), passed on by the PM on 20 Dec, and this
builder's own records. Items marked **checked** were looked at again in the code on 20 Dec.

## Bugs (none loses data in normal use)
- **B8, checked:** a note's `by` isn't tied to the signed-in account in `firestore.rules`.
- **B9, from the code, 22 Dec:** the same browser with YumTum open in two tabs keeps one waiting list for both, so with no connection one tab can overwrite the
  other's waiting changes. Rare on a phone.
- **B10, from the code, 22 Dec:** when both phones change the same entry, the change saved last wins, even if it was made first. The PM's pick is
  "newest edit wins", still open to the owner's veto. Not built: it goes with step 1b.
- B1 to B4 were fixed in V13.6. B5 to B7 were fixed in V14.2 (22 Dec).

### From the blind test of the comments (24 Dec)
Found by the two experts while comparing their code with ours. None was seen on a real phone or in a simulator. None changes a saved entry; only B11 and B12 can lose one that was
never saved. The first three are planned for **V15.1** (the PM, 24 Dec), each with a test first.

| | What happens | Where | How likely |
|---|---|---|---|
| **B11, V15.1** | "Added" shows although the change couldn't be kept on the phone. The pill says so 1.5 s later, and a message once Undo has gone. If the app is closed before that, and before it synced, the entry is lost | Apps. The website does the same with its storage full or off | Very rare: no connection and no room on the phone at the same time |
| **B12, V15.1, with B11** | Android's last step of saving a file (the rename) can fail and only be written to its log. We then say "Added" | Android app | Very rare: only if the phone's storage is failing or full |
| **B13, V15.1** | Turned from its side to upright with the keys up, Save can end up half behind them until the keyboard is put away. The field stays in view. Seen on a pretend phone | iOS | Now and then: only if someone turns the phone while typing |
| B14 | On its side with less than about 200 px above the keys, two thin strips of the Log show behind them. Measured, with heights worked out for smaller phones | iOS, from the Home Screen and in the app | Rare: a smaller phone, on its side, while typing. Looks only |
| B15 | A field selected with the phone on its side is first put too high, until the keyboard has arrived. With a physical keyboard, spare room stays while a field is selected | iOS | Rare, and it rights itself. From reading the code: look before fixing |
| B16 | The phone's text size changed while the app is showing (split screen, quick settings): larger letters in the normal layout, until the app is left and opened again | Android app | Rare. From reading the code |
| B17 | Split screen opened or left with a field selected: the page thinks there's a keyboard when there isn't, or the other way round | Android app | Rare |
| B18 | A phone that's 0.1 s behind ignores a tap on + about 0.56 s after Save. The next tap works | Everywhere | Rare. Leave it unless someone notices: a shorter pause brings back the empty form after a double tap |
| B19 | A page that crashes at every start starts again without end | Android app | Very rare: nothing is known to crash it |

## Decisions for the owner
- **Recovery:** the paid plan with point-in-time recovery, or a scheduled weekly Mac backup.
- **Weeks are set by hand,** on purpose (see `docs/history.md`). Ask before building automatic Monday to Sunday weeks.
- **Next release:** the welcome page's new licence notice, the Add sheet's example text and the retaken Add screenshot go live
  with it, and need the owner's yes. Until then, the live site shows one real place as an example.

## Before the repo is public, in this order (PM, 20 Dec)
1. The PM's read-only setup check (a stranger's clone, run from the docs) and outside tech-lead and design reviews.
2. **The README:** a draft is on `public-prep`. It uses the parts the owner chose from their write-up and still needs their read-through,
   above all "How it was built". A plain explanation at the top of `core.js`, `insights.js` and the scripts, where one is missing.
3. Restrict the web API key to the site's domains. The owner does it in the console; the builder writes the steps.
4. **A fresh history for the public repo.** The current files are clean on `public-prep`, but the first commits keep the old text
   (two figures and some shop names). Needs its own yes from the owner.
5. Public only after the setup check passes and the owner says yes.

## Security, later
- **Database delete protection is off** (read on 20 Dec). Turning it on guards against deleting the whole database by mistake.
  Needs the owner's yes.
- **`localhost` is an allowed sign-in address** in Firebase (the default). Decide whether to remove it when the web key is
  restricted.
- App Check. Not needed before going public: the rules already allow only the two accounts.

## UX findings not started
- The Add sheet is dense.
- Summary is long and uses jargon.
- Settings asks for confirmation a lot: about 41 prompts by the UX session's count (not recounted). The owner asked for
  Save, Cancel and Undo on every Settings edit in V11, so check before removing any.

## Release goal: Android and iOS
- **Tap sizes, in a later release of their own** (the owner, 23 Dec): 48 on Android through invisible padding, and whether the 36-high bubbles stay on iOS. Both change
  how the bubbles line up, so they're built, tested and released together. At 320 wide “Breakfast” nearly touches its bubble's edge: look at that too.
- **Future releases work on both** (the owner, 20 Dec 2026). Since 22 Dec the goal is an iOS and Android app to show, built with Capacitor; the
  steps are in `docs/native-app-plan.md`.
- **V15.1: opening offline while signed in** (step 1b; the owner, 24 Dec: "Ship, offline in V15.1"). Scoped in `docs/native-app-plan.md`, not built. It goes with B10, and covers the website and the apps. Also in V15.1: B11, B12 and B13, above.
- **What the tests cover today:** Chrome on the Mac at phone sizes, Safari in the iOS simulator, and (V14.5) Chrome on Android 14 and 17 emulators: Back, the keyboard,
  everyday use, the welcome page and the demo.
- **To do on Android:** Add to Home Screen, on the owner's own phone. Sign-in and syncing work there (22 Dec).
- **Known limit:** Chrome before 126 (2024) can't tell a page about Back, so there it still leaves the app. Phones update Chrome by themselves; the native app will
  hear Back its own way.

- **Later, small:** Remarks has word suggestions switched off (`autocomplete="off"`), on both phones; the day strip's blur in the Log costs work on every scroll and barely shows
  (measure on a mid-range phone).
- **The apps (V15):** built, not released. Before anyone else gets them: a sign-in with a real account, a sign-in with an outsider's ("This YumTum is private"), real phones, Android 15 and 16, and a small iOS phone (two checks). The plan is in `docs/native-app-plan.md`.
- **For the designer:** when the Add form opens, Save hides the fields below it (Date and on, at 390 by 664), and nothing says there's more. Not changed in V15.
- **Screen reader tests (VoiceOver and TalkBack) are on hold** until a later release (the owner, 23 Dec). The names and roles already in the page stay, and so do the
  quick checks on them. Open question for then: in the iOS app, an automated tap on "+" with VoiceOver on didn't open the Add sheet. It may only be how the test tapped.
- **From the independent tests, still open:** only what `docs/v15-expert-tests.md` lists under Later.
- **Larger text on the website:** the apps follow the phone's text size (V15). The website keeps its own, as designed; nobody has asked for more there.
- **Phones still to test:** Android 15 and 16 (their system images need downloading, and Google's licence accepted), and any real phone.

## Small fix for the next change
- **The build doesn't clear old screenshots** from `public/shots/`. V14.1 deployed the retired Settings shot until it was deleted by hand and
  the site deployed again. `build.mjs` should empty the folder before copying.

## Small bug, not fixed
- **A $1 difference in a month in progress** (found 20 Dec, already there in V14.0). `node tests/oracle-run.mjs s3-burst`: the page's "about … by now in
  October" figure is $1 lower than the separate check. It looks like rounding at half a dollar; the cause isn't traced. The oracle
  run isn't part of `node .audit/run.mjs`, so run it before a release.

## Design rules the app breaks (proposals, nothing changed; 20 Dec)
- **Small text:** the rule is 13 pt. `app.html` sets 12 px 29 times, 12.5 px 6 times and 11 px once, and the welcome card's small
  print is 11.5 px. Its own header comment says "nothing under 12px". Proposal: 13 px for anything read (legends, tags, table marks),
  and write down the few exceptions.
- **Colour in the Log:** the rule allows category tags and people's name tags. Credit card tags (pink) and voucher tags (amber) are
  there too. Proposal: allow payment tags in the rule, or make them neutral.
- **Two change styles:** table marks use `.chg`, other lines use `.dl`, and legends use bare `.up` and `.down`. They share colours, but
  sizes and spacing differ. In the Repeat visits legend the "new" pill touches its text. Proposal: one component.
- **Budget words:** one idea has several names: "guide", "the week's share", "even pace", "On pace", "Recommended limit".
  Proposal: pick one word each for a week's amount, where you'd be today, and the card limit.
- **Singapore wording:** the "Everyday" note names coffeeshops, food courts and hawker centres. It's the owner's own wording, so it stays
  unless the owner says otherwise.

## Reviews
- **Overdue: the rule for a month in progress** (mid November and early December). Steps are in `docs/insights.md`, and
  the 20 Dec backup is ready for it.
- **Around Feb 2027:** the total spend band, the visits band and the $20 minimum for a spend bubble.

## Beta
- The weekly log in `docs/beta-log.md` has been empty since its first row (16 Nov).

## Closed, for the record
- V13.6, V13.7 and V14.0 are live, and the V14 "Synced" check on a phone is done. V14.1 is live (21 Dec), and its phone check is done.
- **Owners' notes:** the handover said notes after 13 Nov were never read. The 15 Dec backup shows five notes, from 13 to
  20 Nov, all marked done with a reply. The 20 Dec backup shows the same five and no new ones.
- `docs/beta-log.md` now says to read notes with `scripts/feedback.mjs`.
