# How Summary decides what to say, and the reviews owed

`insights.js` compares a month with the one before. The fuller write-up and the evidence from real months stay in the private
archive, because they quote real figures. This page has the rules, the reasons and the review steps.

## The rules (settings: `POLICY` in `insights.js`)
Each measure gets exactly one state, and the first match wins: nothing, new, too few to compare, Maintained, up or down.

| Measure | Too few | Maintained when it moves by | Why |
|---|---|---|---|
| Visits | under 5 the month before | up to √n for 10 or fewer (±2 at 5 to 8, ±3 at 9 and 10), then 10% but at least ±3 | Small counts wobble by about √n. Larger ones are read as a share |
| Spend | under $10 the month before | under 5% | A plain share. **Under review** |
| Average price | under 5 purchases in either month | $2 below $10, 20% from $10 up | The two rules meet at $10, so there's no jump |
| Share of total | – | under 2 points | Already comparable |

**Bubbles** (More or Fewer visits, More or Less spend) are rarer. They need 1.5× the month before, adjusted for days logged,
and a change of at least 5 visits (for visits) or $20 (for spend). Visits also need 5 the month before. Both months need 7 days logged. A line that reads Maintained never gets one.

**A month in progress** compares with what the month before had reached by the same point. It shows rises only, and the gap must
already have happened. It is never projected.

**Expect some noise.** In simulated ordinary months, about 3 bubbles a month appeared by chance. A bubble is a prompt to look,
not proof of a change.

**Rejected:** one percentage for everything, raw totals for bubbles (months have different numbers of logged days), projecting a
part month (about five times the false flags by day 10), and significance tests (too much machinery for 8 groups).

## Little patterns (`Core.readings`)
Short readings such as New go-to, New rhythm, A fling, Signature and Together. A reading must be countable from the entries,
use fields every entry has (never remarks), say something the cards above don't, and be fair to both people. At most 9.

## Reviews owed
| Review | When | What to ask the owner |
|---|---|---|
| Month in progress | **Overdue** (mid Nov, then early Dec 2026) | Did each bubble match something real? Was a burst missed? Did the mid-month bubbles survive to month-end? |
| Spend "Maintained" at 5% | Feb 2027 | Which months felt the same, and did the card agree? Candidates: 10%, or a dollar floor |
| Visits "Maintained" | Feb 2027 | Does the ±3 floor up to 39 visits feel right? |
| $20 minimum for a spend bubble | Feb 2027, or sooner if noisy | If more than about 1 in 3 bubbles meant nothing, try $30 |

**Known weak spot** for the month in progress: if logging starts late and entries bunch on fewer days, a bubble can appear that
the full month doesn't back up. Options: keep it, hide a bubble while the plain total is still Maintained, or use calendar days.

**To run one** (read-only, on the Mac, after a backup; checked on 20 Dec that both run). The output has real figures, so it
stays on the Mac:

```bash
node .audit/insights-sim.mjs <backup folder>
node .audit/insights-stress.mjs <backup folder> 400
```

**If a setting changes:** change the separately written rule in `tests/oracle-lib.js` first, then `insights.js` and the I and S
tests in `tests/core.test.js`. Then run `node tests/oracle-seeds.js` and `node tests/oracle-run.mjs`, and read the legend on
screen. Log the decision in `docs/pm-log.md`.
