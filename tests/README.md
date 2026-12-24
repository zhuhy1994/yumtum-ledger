# Tests

Everything runs on made-up data. No test touches the live database.

| What | Run | Needs |
|---|---|---|
| Core logic (`core.test.js`) | `npm run build` | Node 22+ |
| Every browser suite, about 12 minutes | `npm test` | Google Chrome (or set `CHROME`) |
| Some browser suites | `node .audit/run.mjs ui9 web-visitor` | a build first |
| On an Android phone | `node .audit/run.mjs --android` | a build first, and Android Studio with its emulator and the Android 17 image (Google Play, arm64) |
| Security rules and the real Firebase SDK | see below | Java 21 |

```bash
npx firebase emulators:exec --only firestore --project demo-yumtum "node tests/rules.test.mjs && node tests/web-emulator.test.mjs && node tests/restore-script.test.mjs"
```

## What covers what
- **`core.test.js`:** merging two phones' changes, spelling matches, groups, backups, the change rules.
- **`ui*`, `e2e`, `v1*`, `h1` to `h6`:** the app in a browser, on a stand-in database (`.audit/fake-db.js`). The names follow the version
  or round that added them. `v136` covers saves that overlap.
- **`waiting.test.js`:** changes waiting to save: protected storage (the browser says yes, no, or already), a full phone, and a Repeat visits group that's waiting.
- **`back.test.js`:** Android's Back button closes one thing at a time. The real button on the Android phone, Escape on a computer.
- **`gestures.test.js`:** swiping Back from both sides, swipes by accident, the three buttons, and what sits near the edges and the foot. Android phone only.
- **`keyboard.test.js`:** the Android phone's keyboard never hides the field or its Save button; also at 360 wide and with three buttons. Android phone only.
- **`android.test.js`:** turning the phone, no on-screen keyboard, the Done key, the address bar, the icon. Android phone only.
- **`late-keyboard.test.js`:** a keyboard that comes late or grows never covers the field, on any phone, upright or on its side. Played on the Mac.
- **`draft.test.js`:** a half-typed expense comes back after the phone closes the page, and nothing is saved without Save.
- **`bubbles.test.js`:** the Add sheet's bubbles keep the rows of a 440-wide iPhone, from 360 wide up, in each phone's own font.
- **`web.test.js`, `demo.test.js`, `moved.test.js`:** the welcome card and sign-in (on a Firebase stand-in), the demo, and the closed copy
  in the Claude app.
- **`oracle-*`:** works out Summary's figures a second way and compares.
- **`layout`, `sheet`, `design`:** nothing scrolls sideways, the Add sheet fits, and colours have enough contrast.
- **`hunt-*`:** six bugs from the pre-launch hunt, one file each, so they can't return.
- **`rules.test.mjs`:** who can read and write what. **`web-emulator.test.mjs`:** saves through the real SDK.
  **`restore-script.test.mjs`:** putting a computer backup back.

The same file can run more than once, at different sizes or in dark mode. `SUITES` in `.audit/run.mjs` lists every run.

## Adding one
Write the test first and watch it fail. Add it to `SUITES`. For new made-up data, edit `.audit/make-seeds.mjs`, never the JSON files.
