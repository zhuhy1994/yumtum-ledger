# v4.5 test report

How it was run at the time (older tools; today `node build.mjs` runs the core tests and `node .audit/run.mjs` the rest, see `tests/README.md`):
- `jsc tests/core.test.js`: unit and property tests of `core.js`, the logic the page runs. (`jsc` is macOS JavaScriptCore.)
- `python3 tests/migration_test.py <v4 months dir>`: migration tests.
- Serve the folder, open `.audit/index-db.html`, then evaluate `tests/ui.test.js` in the page: integration tests against a fake database.
- Open `index.html` with data in localStorage, then evaluate `.audit/testcases.js`: the accuracy suite (independent re-computation of every total on screen).
- Build gate: every inline script in `index.html` must parse (checked with `jsc`) before anything else runs.

## Results (final build)

| Suite | Result | What it proves |
|---|---|---|
| Core unit and property tests | 44 / 44 | Grouping rules, names, type normalisation; 20,000 random entries partition into exactly one group each and add back to the cent; 3,000 random sums match a reference evaluator; malformed and huge input (5,000 nested brackets) returns null and never throws; 2,000 random strings escape safely and reversibly |
| Migration tests | 19 / 19 | Core fields and order unchanged; money conserved to the cent; meals keep their group; idempotent; schema-marked; a v4.5 restaurant survives a re-run; unknown brands stop the run; 5,000-entry fuzz; input never mutated; backup equals the live read |
| Integration tests (fake database) | 30 / 30 | New brand and style saved; known brand brings its style; no tickbox; meal with place = Restaurants; type switching; edits keep wording; 5 rapid saves never overlap and none is lost; an outage is reported and the next save recovers; remote changes render live; hostile names render as text; v1 and v4 rows still read; every write carries the schema marker; an oversized month fails with a clear message and writes nothing; no NaN on screen |
| Accuracy suite | 109 / 109 | Every big number, chip, day header, week total and voucher balance equals an independent sum of the raw data |
| Contrast sweep | 0 failures in 24 states × 2 themes | Every chip state, Log, Summary and Settings in light and dark |
| Palette validator (dataviz skill) | All gates pass, light and dark | Lightness band, chroma floor, colour-blind separation (worst 10.9 light, 8.2 dark; target 8), normal-vision floor (18.9 / 15.3; floor 15), 3:1 contrast, donut wrap included |

## Mutation checks (do the tests catch real bugs?)

| Planted bug | Caught by |
|---|---|
| Restaurants rule ignores place | U1 |
| Sum without operator precedence | P2 fuzz |
| Escape misses the single quote | P3 |
| Migration without the schema guard | M4, M5, M8 |
| Food courts keep their place | M2 (meal changed group) |
| Unknown drink silently defaults | M7 |
| Totals in float instead of cents | Not caught: an equivalent mutant. With 2-decimal amounts the float sum rounds to the same result even at 20,000 rows. M1 asserts the precondition (all amounts have at most 2 decimals). |

## Scale

| Scenario | Entries | Month switch (prev + next) | Food habits | Open drinks sheet | Keystroke |
|---|---|---|---|---|---|
| Real data | not listed | under 25 ms | under 25 ms | under 10 ms | under 1 ms |
| 5 years at real pace | about 6,500 | 21 ms | 13 ms | 8 ms | 0.6 ms |
| 10× per month (stress) | about 5,500 | 139 ms (was 332 ms before fixes) | 49 ms | 8 ms | 1.1 ms |
| 30× per month (stress) | about 16,500 | 359 ms | 121 ms | 17 ms | 0.6 ms |

- Storage: about 112 bytes per entry. One month holds about 2,300 entries before the 256 KB document limit. The busiest real month is far below that. Past the limit the app now says so plainly and writes nothing.
- Fixes this round: group list cached per settings revision, one classification pass per render, and a CSS drag handle instead of a per-row SVG (13,783 → 5,918 elements at 10×).

## Bugs found and fixed by this round of testing

1. Migration was not idempotent: a v4.5 restaurant looks like a v4 food court. Fixed with a schema version on each month document.
2. A syntax slip from extracting `calc` stopped the whole page. This added the parse gate to the build.
3. Selected tinted chips had white text at 3.43:1. Fixed with a coloured wash, a 2px border and ink text.
4. Rows rebuilt the group list twice each, so dense months were slow. Fixed with a cache.
5. An oversized month would have shown a misleading "view only" error. Fixed with a clear message.
6. Category and F&B colours that sit close together (ΔE 6.5–10.6) now differ by shape: categories are squares, F&B groups circles.
7. The test suite depended on saved view preferences. It now starts from a known view.
