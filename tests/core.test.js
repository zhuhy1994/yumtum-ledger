// Unit and property tests for core.js and insights.js. The build runs them first: node build.mjs
load("insights.js");
load("core.js");
const C = globalThis.LedgerCore;
let pass = 0, fail = 0; const failures = [];
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : (fail++, failures.push(`${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`)); };
const ok = (name, cond, info) => { cond ? pass++ : (fail++, failures.push(`${name}${info ? ": " + info : ""}`)); };
// deterministic PRNG so failures reproduce
let seed = 20261018; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pickOne = (a) => a[Math.floor(rnd() * a.length)];
const T = C.normTypes();

// W: week rules. Names are deliberately unhelpful: order must come from dates alone.
{
  const rng = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `2026-11-${String(a + i).padStart(2, "0")}`);
  const w1 = { id: "a", name: "Weeks 9 and 2", days: rng(1, 8) }, w2 = { id: "b", name: "Alpha", days: rng(9, 15) }, w3 = { id: "c", name: "Week 1", days: rng(23, 30) };
  const oct = { id: "o", name: "October Week 5", days: ["2026-10-26", "2026-10-31"] }, all = [oct, w3, w1, w2];
  const P = (draft, d) => C.weekDayProblem(all, draft, d, "2026-11");
  eq("W1 another month can't join", P(w2, "2026-12-01"), "month");
  eq("W1b nor the month before", P(w1, "2026-10-30"), "month");
  eq("W2 a date already in this week", P(w2, "2026-11-10"), "already");
  eq("W3 a date in another week", P(w2, "2026-11-08"), "taken");
  eq("W4 can't jump past the next week", P(w1, "2026-11-20"), "order");
  eq("W4b can't go before the previous week", P({ id: "x", name: "x", days: ["2026-11-20"] }, "2026-11-08"), "taken");
  const gap = [{ id: "p", name: "p", days: rng(1, 3) }, { id: "m", name: "m", days: rng(10, 12) }, { id: "n", name: "n", days: rng(20, 22) }];
  eq("W4c free day past the next week is out of order", C.weekDayProblem(gap, gap[1], "2026-11-25", "2026-11"), "order");
  eq("W4d free day before the previous week is out of order", C.weekDayProblem([{ id: "p", name: "p", days: rng(5, 6) }, gap[1]], gap[1], "2026-11-02", "2026-11"), "order");
  eq("W5 a free day between neighbours is fine", P(w2, "2026-11-16"), null);
  eq("W6 an empty week can start on any free day", P({ id: "x", name: "x", days: [] }, "2026-11-20"), null);
  eq("W7 a malformed date", P(w2, "soon"), "invalid");
  eq("W8 first date of the first week: nothing to move to", C.weekMove(all, w1, "2026-11-01"), null);
  eq("W9 last date with a next week", C.weekMove(all, w1, "2026-11-08").to.id, "b");
  eq("W9b …moves forward", C.weekMove(all, w1, "2026-11-08").dir, "next");
  eq("W10 first date with a previous week", C.weekMove(all, w2, "2026-11-09").to.id, "a");
  eq("W11 a middle date can't move", C.weekMove(all, w1, "2026-11-04"), null);
  eq("W12 last date of the last week: nothing", C.weekMove(all, w3, "2026-11-30"), null);
  eq("W13 a previous month's week is never a neighbour", C.weekMove([oct, w1], w1, "2026-11-01"), null);
  eq("W14 only date in a week can't move (no empty week)", C.weekMove(all, { id: "s", name: "s", days: ["2026-11-20"] }, "2026-11-20"), null);
  eq("W15 no next week yet", C.weekMove([w1], w1, "2026-11-08"), null);
  // after moving 8 Nov into b, 9 Nov stops being first, and 8 Nov becomes the one that can go back
  const a2 = { ...w1, days: rng(1, 7) }, b2 = { ...w2, days: rng(8, 15) }, after = [a2, b2, w3];
  eq("W16 after a move, the old first date can't move", C.weekMove(after, b2, "2026-11-09"), null);
  eq("W16b the moved date can go back", C.weekMove(after, b2, "2026-11-08").to.id, "a");
  eq("W17 weekForDay: spanned by a gappy week", C.weekForDay([{ id: "g", name: "g", days: ["2026-11-01", "2026-11-07"] }, w3], "2026-11-04").id, "g");
  eq("W18 weekForDay: the week before", C.weekForDay(all, "2026-11-18").id, "b");
  eq("W19 weekForDay: the week after, when none before", C.weekForDay([w3], "2026-11-02").id, "c");
  eq("W20 weekForDay: never another month's week", C.weekForDay([oct], "2026-11-02"), null);
  eq("W21 save: a new date another phone took", C.weekProblem(all, { ...w2, days: [...w2.days, "2026-11-23"] }, w2.days, "2026-11"), { d: "2026-11-23", code: "taken" });
  eq("W22 save: unchanged dates aren't rechecked", C.weekProblem(all, w2, w2.days, "2026-11"), null);
  eq("W24 a free day inside another week's gap is out of order", C.weekDayProblem([{ id: "g", name: "g", days: ["2026-09-01", "2026-09-12"] }], { id: "x", name: "x", days: [] }, "2026-09-05", "2026-09"), "order");
  eq("W24b a week's own gap is fine", C.weekDayProblem([{ id: "g", name: "g", days: ["2026-09-01", "2026-09-12"] }], { id: "g", name: "g", days: ["2026-09-01", "2026-09-12"] }, "2026-09-05", "2026-09"), null);
  eq("W25 rebase: only a rename, the other phone took the 8th", C.weekRebase(rng(5, 8), rng(5, 8), rng(5, 7)), rng(5, 7));
  eq("W25b rebase: my removal and my addition both stick", C.weekRebase(rng(5, 8), ["2026-11-05", "2026-11-06", "2026-11-09"], rng(5, 8)), ["2026-11-05", "2026-11-06", "2026-11-09"]);
  eq("W25c rebase: the other phone's addition stays", C.weekRebase(rng(5, 6), rng(5, 6), rng(5, 7)), rng(5, 7));
  eq("W26 overlaps found", C.weekOverlaps([{ days: rng(1, 3) }, { days: rng(3, 4) }]), ["2026-11-03"]);
  eq("W26b none", C.weekOverlaps([{ days: rng(1, 2) }, { days: rng(3, 4) }]), []);
  eq("W23 save: an old date from another month stays allowed", C.weekProblem(all, { ...w2, days: ["2026-12-01", ...w2.days] }, ["2026-12-01", ...w2.days], "2026-11"), null);
}

// U1 groupKey: one example per rule, plus the edges
const g = (e) => C.groupKey(e, T);
eq("U1 everyday meal", g({ c: "fnb", t: "lunch" }), "f:everyday");
eq("U1 meal with place = restaurant", g({ c: "fnb", t: "dinner", pl: "Curry Compass" }), "f:restaurant");
eq("U1 legacy tier is ignored", g({ c: "fnb", t: "dinner", tier: "extra" }), "f:everyday");
eq("U1 coffee", g({ c: "fnb", t: "drinks", sub: "coffee" }), "f:coffee");
eq("U1 bubble tea", g({ c: "fnb", t: "drinks", sub: "tea" }), "f:tea");
eq("U1 other drinks", g({ c: "fnb", t: "drinks" }), "f:drinks");
eq("U1 unknown style falls to other drinks", g({ c: "fnb", t: "drinks", sub: "juice" }), "f:drinks");
eq("U1 style on a non-drink is ignored", g({ c: "fnb", t: "bakery", sub: "coffee" }), "f:bakery");
eq("U1 desserts", g({ c: "fnb", t: "desserts" }), "f:desserts");
eq("U1 bites", g({ c: "fnb", t: "bites" }), "f:bites");
eq("U1 no type = unsorted", g({ c: "fnb" }), "f:unsorted");
eq("U1 unknown type = unsorted", g({ c: "fnb", t: "brunchy" }), "f:unsorted");
eq("U1 non-F&B keeps its category", g({ c: "grocery", t: "lunch" }), "grocery");
eq("U1 null entry", g(null), "");

// U2 entryName follows the notes' style
const n = (t, pl, sub) => C.entryName(t, pl, sub, T);
eq("U2 meal", n("lunch", "", ""), "Lunch");
eq("U2 meal + place", n("dinner", "Curry Compass", ""), "Dinner (Curry Compass)");
eq("U2 drink brand", n("drinks", "Marlin Coffee", "coffee"), "Marlin Coffee");
eq("U2 brandless specialty drink", n("drinks", "", "tea"), "Specialty drink");
eq("U2 brandless other drink", n("drinks", "", ""), "Drinks");
eq("U2 bakery brand", n("bakery", "BreadWalk", ""), "BreadWalk");
eq("U2 unknown type keeps place", n("zzz", "Somewhere", ""), "Somewhere");

// U3 normTypes: defaults, adds missing built-ins, keeps the person's edits, forces drinks kind, idempotent
eq("U3 defaults", C.normTypes(undefined).map((t) => t.id), ["breakfast", "brunch", "lunch", "dinner", "drinks", "bakery", "desserts", "bites"]);
const v4saved = [{ id: "breakfast", name: "Brekkie", kind: "meal" }, { id: "drinks", name: "Drinks", kind: "other", color: "t3" }, { id: "bites", name: "Bites", kind: "other", color: "t4" }, { id: "ftx", name: "Fruit", kind: "other", color: "t5" }];
const nt = C.normTypes(v4saved);
eq("U3 keeps renamed type", nt.find((t) => t.id === "breakfast").name, "Brekkie");
eq("U3 drinks becomes drink kind", nt.find((t) => t.id === "drinks").kind, "drink");
ok("U3 adds bakery and desserts", ["bakery", "desserts", "lunch"].every((id) => nt.some((t) => t.id === id)));
ok("U3 keeps custom type", nt.some((t) => t.id === "ftx"));
ok("U3 strips stored colours", nt.every((t) => !("color" in t)));
eq("U3 idempotent", C.normTypes(nt), nt);
ok("U3 does not mutate input", v4saved[1].kind === "other" && "color" in v4saved[1]);

// U4 groups: validated slots in chart order, custom types fold to a neutral colour, unsorted last
const gs = C.groups(nt);
eq("U4 first eight keys", gs.slice(0, 5).map((x) => x.key), ["f:everyday", "f:restaurant", "f:coffee", "f:tea", "f:drinks"]);
eq("U4 colour slots", C.groups(T).map((x) => x.color), ["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "muted"]);
eq("U4 custom type colour", gs.find((x) => x.key === "f:ftx").color, "c5");
eq("U4 unsorted last", gs[gs.length - 1].key, "f:unsorted");

// P1 partition + conservation over 20,000 random entries: one bucket each, buckets add up to the cent
const cats = ["fnb", "fnb", "fnb", "grocery", "social", "travel"];
const types = ["breakfast", "brunch", "lunch", "dinner", "drinks", "bakery", "desserts", "bites", "bogus", undefined];
const entries = [];
for (let i = 0; i < 20000; i++) entries.push({ c: pickOne(cats), t: pickOne(types), pl: rnd() < 0.4 ? "P" + (i % 50) : undefined, sub: pickOne(["coffee", "tea", "", undefined, "x"]), a: Math.round(rnd() * 99999 + 1) / 100 });
const keys = new Set([...C.groups(T).map((x) => x.key), ...cats]);
ok("P1 every entry has a known bucket", entries.every((e) => keys.has(g(e))));
const tot = C.totalsByGroup(entries, T);
const sumCents = (xs) => xs.reduce((t, e) => t + C.cents(e.a), 0);
eq("P1 buckets add back to the whole (cents)", Math.round(Object.values(tot).reduce((t, v) => t + v * 100, 0)), sumCents(entries));
ok("P1 every bucket is an exact amount to the cent (no float drift)", Object.values(tot).every((v) => Number(v.toFixed(2)) === v), JSON.stringify(Object.values(tot).filter((v) => Number(v.toFixed(2)) !== v).slice(0, 3)));
eq("P1 0.10 + 0.20 is exactly 0.30", C.totalsByGroup([{ c: "fnb", t: "lunch", a: 0.1 }, { c: "fnb", t: "lunch", a: 0.2 }], T)["f:everyday"], 0.3);
eq("P1 0.1 × 10,000 is exactly 1000.00", C.totalsByGroup(Array.from({ length: 10000 }, () => ({ c: "fnb", t: "lunch", a: 0.1 })), T)["f:everyday"], 1000);

// P2 calc fuzz: random well-formed expressions vs the JS evaluator; malformed input returns null, never throws
const gen = (d) => { if (d > 3 || rnd() < 0.35) return (Math.round(rnd() * 5000) / 100).toString(); const op = pickOne(["+", "-", "*", "/"]); const e = gen(d + 1) + op + gen(d + 1); return rnd() < 0.3 ? "(" + e + ")" : e; };
let calcBad = 0, calcFirst = "";
for (let i = 0; i < 3000; i++) {
  const ex = gen(0); const want = eval(ex); const got = C.calc(ex);
  if (!isFinite(want) || Math.abs(want) > 1e6) { if (got !== null) { calcBad++; calcFirst = calcFirst || ex; } continue; } // over $1,000,000 is a typo
  if (got === null || Math.abs(got - Math.round(want * 100) / 100) > 0.0051) { calcBad++; calcFirst = calcFirst || `${ex} -> ${got} vs ${want}`; }
}
ok("P2 3,000 random expressions match", calcBad === 0, calcFirst);
const malformed = ["", "abc", "5-", "+", "((1)", "1)", "1..2", "1++2", "2**3", "1/0", "$", "12,5", "(".repeat(5000) + "1" + ")".repeat(5000), "-".repeat(5000) + "1", "9".repeat(400)];
let threw = 0; const results = malformed.map((m) => { try { return C.calc(m); } catch (e) { threw++; return "THREW"; } });
eq("P2 malformed input never throws", threw, 0);
eq("P2 malformed results", results.map((r) => (r === null ? null : r)), [null, null, null, null, null, null, null, null, null, null, null, 12.5, null, null, null]); // "12,5" = decimal comma (v8)
eq("P2 forgiving formats", ["$8.90", " 1,234.5 ", "7.5x2", "0.1+0.2", "(2+3)*2"].map(C.calc), [8.9, 1234.5, 15, 0.3, 10]);

// P3 escaping: random strings never keep markup characters, and escaping is reversible
const unesc = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
let escBad = 0;
for (let i = 0; i < 2000; i++) {
  let s = ""; const len = Math.floor(rnd() * 30); for (let j = 0; j < len; j++) s += pickOne(["<", ">", "&", '"', "'", "a", "é", "😀", " ", "/", "=", "script", "&amp;"]);
  const e = C.esc(s); if (/[<>"']/.test(e) || unesc(e) !== s) escBad++;
}
ok("P3 2,000 random strings escape safely and reversibly", escBad === 0);
eq("P3 null/undefined", [C.esc(null), C.esc(undefined), C.esc(0)], ["", "", "0"]);

// U5 labels (v5 wording); keys unchanged
eq("U5 group labels", C.groups(T).slice(0, 4).map((x) => x.name), ["“Everyday” meals", "“Non-everyday” meals", "Coffee", "Specialty drinks"]);
eq("U5 drink style labels", C.DRINK_STYLES.map((x) => x.name), ["Coffee", "Specialty drinks", "Other drinks"]);
// U8 group names and notes come from settings when set, defaults otherwise (renaming never changes the data)
const gl = C.groups(T, { "f:tea": { name: "Fancy drinks", note: "  " }, "f:everyday": { name: "  ", note: "Kopitiams" } });
const byK = Object.fromEntries(gl.map((g) => [g.key, g]));
eq("U8 rename a group", [byK["f:tea"].name, byK["f:tea"].note], ["Fancy drinks", "Bubble tea, fruit tea and yogurt drinks"]);
eq("U8 blank name keeps the default, a note can change alone", [byK["f:everyday"].name, byK["f:everyday"].note], ["“Everyday” meals", "Kopitiams"]);
eq("U8 keys and colours never change with names", [byK["f:tea"].key, byK["f:tea"].color], ["f:tea", "t4"]);
eq("U8 no labels = the defaults", C.groups(T).map((g) => g.name).slice(0, 5), ["“Everyday” meals", "“Non-everyday” meals", "Coffee", "Specialty drinks", "Other drinks"]);
// U6 no style chosen = Other drinks (insights default)
eq("U6 drinks without style group as Other drinks", [g({ c: "fnb", t: "drinks", sub: "" }), g({ c: "fnb", t: "drinks" })], ["f:drinks", "f:drinks"]);
// U7 a misspelt place with no style borrows its usual style; an explicit style always wins; no place = no hint
const hint = (e) => (e.pl === "brambled" ? "coffee" : "");
const gi = (e) => C.groupKey(e, T, hint);
eq("U7 typo place takes its usual style", gi({ c: "fnb", t: "drinks", pl: "brambled" }), "f:coffee");
eq("U7 explicit style wins over the hint", gi({ c: "fnb", t: "drinks", pl: "brambled", sub: "tea" }), "f:tea");
eq("U7 unknown place stays Other drinks", gi({ c: "fnb", t: "drinks", pl: "Juice Bar" }), "f:drinks");
eq("U7 no place stays Other drinks", gi({ c: "fnb", t: "drinks" }), "f:drinks");
eq("U7 meals ignore the hint", gi({ c: "fnb", t: "lunch", pl: "brambled" }), "f:restaurant");
eq("U7 totals use the hint", C.totalsByGroup([{ c: "fnb", t: "drinks", pl: "brambled", a: 5.3 }], T, hint)["f:coffee"], 5.3);

// F1 place keys and typo matching
eq("F1 placeKey drops generic words", [C.placeKey("Bramble Coffee"), C.placeKey("The Otter tea"), C.placeKey("Coffee Barn"), C.placeKey("MIO")], ["bramble", "otter", "barn", "mio"]);
eq("F1 edit distance with swaps", [C.editDistance("breadwalk", "breadwlak", 2), C.editDistance("bramble", "brambled", 1), C.editDistance("abc", "xyz", 1)], [1, 1, 2]);
ok("F1 brambled = Bramble Coffee", C.samePlace("brambled", "Bramble Coffee"));
ok("F1 a slip in the generic word still matches (bramble cofee)", C.samePlace("bramble cofee", "Bramble Coffee") && C.samePlace("Marlin Cofee", "Marlin Coffee"));
ok("F1 different places sharing a generic word stay apart", !C.samePlace("Coffee Barn", "Bramble Coffee") && !C.samePlace("Marlin Coffee", "Sorangan Coffee"));
ok("F1 short names never fuzzy-merge", !C.samePlace("MIO", "MIA") && !C.samePlace("otea", "oteo"));
ok("F1 different places stay apart", !C.samePlace("Bako", "MIO") && !C.samePlace("Lemon Lane", "Lemon! Dessert Club") && !C.samePlace("Marlin Coffee", "Sorangan Coffee"));
const kn = [{ v: "Bramble Coffee", n: 3 }, { v: "Marlin Coffee", n: 21 }, { v: "Moonbarks", n: 2 }, { v: "MIO", n: 6 }];
eq("F1 suggest typo", C.suggestPlace("brambled", kn), { name: "Bramble Coffee", score: 1, n: 3 });
eq("F1 suggest prefix", C.suggestPlace("moonb", kn).name, "Moonbarks");
eq("F1 suggest nothing for unknown", C.suggestPlace("Totally New Place", kn), null);
eq("F1 suggest needs 3+ letters", C.suggestPlace("st", kn), null);
// F2 clustering for analysis: merges spellings, keeps the most-used, respects "keep separate"
const cl = C.clusterPlaces([{ name: "Bramble Coffee", n: 3 }, { name: "brambled", n: 1 }, { name: "MIO", n: 6 }, { name: "Bako", n: 2 }], []);
eq("F2 typo joins its place", cl["brambled"], "Bramble Coffee");
eq("F2 others untouched", [cl["MIO"], cl["Bako"]], ["MIO", "Bako"]);
eq("F2 keep separate wins", C.clusterPlaces([{ name: "Bramble Coffee", n: 3 }, { name: "brambled", n: 1 }], ["brambled"])["brambled"], "brambled");
// F3 search
const ents = [
  { id: 1, n: "Marlin Coffee", pl: "Marlin Coffee", g: "Coffee", w: "Alex" }, { id: 2, n: "Dinner (Curry Compass)", pl: "Curry Compass", g: "“Non-everyday” meals", w: "Both" },
  { id: 3, n: "Lunch", g: "“Everyday” meals", w: "Sam" }, { id: 4, n: "brambled", pl: "brambled", g: "Coffee", w: "Alex" }];
const idx = C.buildIndex(ents, (e) => [{ text: e.n, w: 3 }, { text: e.pl || "", w: 3 }, { text: e.g, w: 2 }, { text: e.w, w: 1.5 }]);
const ids = (q) => C.searchIndex(idx, q).map((r) => r.e.id).sort();
eq("F3 exact word", ids("marlin"), [1]);
eq("F3 case and prefix", ids("MARL"), [1]);
eq("F3 typo tolerant", ids("mariln"), [1]);
eq("F3 everyday excludes non-everyday", ids("everyday"), [3]);
eq("F3 non-everyday", ids("non-everyday"), [2]);
eq("F3 quotes ignored", ids('"Non-everyday"'), [2]);
eq("F3 all words must match", ids("coffee alex"), [1, 4]);
eq("F3 typo finds the misspelt entry too", ids("bramble"), [4]);
eq("F3 no match", ids("zzzz"), []);
const idx2 = C.buildIndex([{ id: 1, n: "Lunch" }, { id: 2, n: "Brunch (Nook)" }, { id: 3, n: "Sorangan Coffee" }, { id: 4, n: "Dinner" }, { id: 5, n: "Kim's Diner" }], (e) => [{ text: e.n, w: 3 }]);
const ids2 = (q) => C.searchIndex(idx2, q).map((r) => r.e.id).sort();
eq("F3 a real word gets no typo matches (dinner is not diner)", [ids2("dinner"), ids2("diner"), ids2("lunch")], [[4], [5], [1]]);
eq("F3 a word the log lacks still gets typo help", ids2("lunhc"), [1]);
eq("F3 soragan -> Sorangan", ids2("soragan"), [3]);
eq("F3 empty query returns all", ids("  "), [1, 2, 3, 4]);
eq("F3 hostile query is just text", ids("<script>alert(1)</script>"), []);
// F4 majority: only a clear single-person majority counts
const mk = (ws) => ws.map((w) => ({ w }));
eq("F4 Alex 19 of 21", C.majority(mk([...Array(19).fill("alex"), "sam", "both"])), { who: "alex", n: 19, total: 21, shared: 1 });
eq("F4 split is not a majority", C.majority(mk(["alex", "alex", "sam", "sam"])), null);
eq("F4 two solo is too few", C.majority(mk(["alex", "alex", "both", "both"])), null);
eq("F4 too few entries", C.majority(mk(["sam", "sam"])), null);
eq("F4 solo-heavy with shared (4 of 7)", C.majority(mk(["sam", "sam", "sam", "sam", "both", "both", "both"])), { who: "sam", n: 4, total: 7, shared: 3 });
eq("F4 mostly shared gets no name", C.majority(mk(["sam", "sam", "sam", "both", "both", "both", "both"])), null);
eq("F4 other person's solo visits block it", C.majority(mk(["alex", "alex", "alex", "sam", "sam"])), null);
eq("F4 3 of 4 solo is enough", C.majority(mk(["alex", "alex", "alex", "sam"])), { who: "alex", n: 3, total: 4, shared: 0 });
// F5 performance: 16,000 entries searched with a typo in under 150 ms
const big = []; for (let i = 0; i < 16000; i++) big.push({ id: i, n: pickOne(["Lunch", "Dinner", "Marlin Coffee", "MIO", "BreadWalk", "Sorangan Coffee"]), g: "x", w: "Alex" });
const bidx = C.buildIndex(big, (e) => [{ text: e.n, w: 3 }, { text: e.g, w: 2 }, { text: e.w, w: 1 }]);
const t0 = Date.now(); const r1 = C.searchIndex(bidx, "soragan"); const ms = Date.now() - t0;
ok("F5 16k-entry typo search under 150 ms", ms < 150 && r1.length > 0, ms + " ms");

{
// R: month-over-month report rules (thresholds in insights.js)
const mkE = (k, a, n, d = "2026-07-0") => Array.from({ length: n }, (_, i) => ({ k, a, d: d + ((i % 9) + 1) }));
const kOf = (e) => e.k;
const rp = (cur, prev, o) => C.monthReport(cur, prev, ["x", "y"], kOf, o).rows;
// I: the insights engine. One rule per branch, with the numbers that decided it.
const I = globalThis.ChangeInsights;
const st = (o) => o.state;
eq("I1 count: nothing, new", [st(I.classifyCount(0, 0)), st(I.classifyCount(0, 3))], ["none", "new"]);
eq("I2 count: a base under 5 is thin, whatever happens", [st(I.classifyCount(4, 40)), st(I.classifyCount(3, 2))], ["thin", "thin"]);
eq("I3 count: 5 to 6 and 6 to 7 are kept (one more visit is nothing)", [st(I.classifyCount(5, 6)), st(I.classifyCount(6, 7))], ["kept", "kept"]);
eq("I4 count: √ to 10 visits, then 10%, and it never shrinks", [5, 10, 11, 30, 40, 50, 70].map((n) => I.countBand(n)), [2, 3, 3, 3, 4, 5, 7]);
eq("I4b count: just past the band moves", [st(I.classifyCount(50, 55)), st(I.classifyCount(50, 56)), st(I.classifyCount(50, 44))], ["kept", "up", "down"]);
eq("I5 a high base can collapse below the minimum: it's still a real fall", [st(I.classifyCount(20, 3)), st(I.classifyAmount(200, 4))], ["down", "down"]);
eq("I6 amount: thin under $10, kept under 5%", [st(I.classifyAmount(9.99, 50)), st(I.classifyAmount(100, 104.99)), st(I.classifyAmount(100, 105))], ["thin", "kept", "up"]);
eq("I7 unit: under the pivot, ±$2 inclusive in money", [I.classifyUnit(7, 9, 5, 5).state, I.classifyUnit(7.3, 5.2, 5, 5).state, I.classifyUnit(7.3, 5.2, 5, 5).inMoney], ["kept", "down", true]);
eq("I8 unit: from the pivot up, 20% in percent", [I.classifyUnit(10, 12, 5, 5).state, I.classifyUnit(10, 12.01, 5, 5).state, I.classifyUnit(10, 12.01, 5, 5).inMoney], ["kept", "up", false]);
eq("I8b unit: money and percent meet at the pivot (no jump)", [I.POLICY.unit.pivot * I.POLICY.unit.bandPct / 100], [I.POLICY.unit.bandAbs]);
eq("I9 unit: few purchases in either period, and which", [I.classifyUnit(9, 9, 4, 9).thinIn, I.classifyUnit(9, 9, 9, 4).thinIn, I.classifyUnit(9, 0, 9, 0).state], ["prev", "cur", "none"]);
eq("I10 share: 2 points", [st(I.classifyShare(50, 51.9)), st(I.classifyShare(50, 52))], ["kept", "up"]);
const al = (k, p, c, ep = 20, ec = 20) => { const line = k === "count" ? I.classifyCount(p, c) : I.classifyAmount(p, c), a = I.alert(k, p, c, ep, ec, line); return a && [a.dir, a.gone ? "gone" : a.inMoney ? "money" : Math.round(a.x * 10) / 10]; };
eq("I11 more visits: 1.5×, base 5+, 5 more", [al("count", 10, 15), al("count", 10, 14), al("count", 8, 12), al("count", 4, 20)], [["more", 1.5], null, null, null]);
eq("I12 mirrored for fewer", [al("count", 15, 10), al("count", 8, 5), al("count", 27, 12, 30, 27)], [["less", 1.5], null, ["less", 2]]);
eq("I13 adjusted for exposure: twice as many on twice the days is nothing", [al("count", 10, 20, 10, 20), al("amount", 100, 200, 10, 20)], [null, null]);
eq("I14 spend: $20 more; under the $10 base it shows money", [al("amount", 40, 60), al("amount", 40, 59.99), al("amount", 8, 60), al("amount", 9, 28)], [["more", 1.5], null, ["more", "money"], null]);
eq("I15 a fall to nothing still alerts", al("amount", 50, 0), ["less", "gone"]);
eq("I16 Maintained always wins over an alert", I.alert("count", 45, 47, 30, 20, I.classifyCount(45, 47)), null);
const O = C.PROFILES.other;
eq("I17 other categories have no minimums", [st(I.classifyCount(2, 9, O)), st(I.classifyAmount(4, 40, O))], ["up", "up"]);
eq("I18 other categories alert on spend at 1.5× only", [I.alert("count", 2, 9, 20, 20, I.classifyCount(2, 9, O), O), I.alert("amount", 58.4, 123.5, 20, 20, I.classifyAmount(58.4, 123.5, O), O).dir], [null, "more"]);
eq("I19 still warming up under 7 days logged", [I.warmingUp(6), I.warmingUp(7)], [true, false]);
const words = I.explain(I.POLICY, { count: "visits", amount: "spend", money: (x) => "$" + x, exposure: "adjusted for days logged", exposureUnit: "days" });
ok("I20 legends come from the policy", /±2 at 5, ±3 at 10, ±5 at 50/.test(words.kept) && /within 5%/.test(words.kept) && /\$2 under \$10, 20% above/.test(words.kept) && /Under 5 visits or \$10/.test(words.thin) && /at least 5 more or fewer visits, or \$20/.test(words.alert), JSON.stringify(words));
const words2 = I.explain(I.policy({ amount: { bandPct: 9 }, alert: { amount: { minDelta: 33 } } }), { count: "visits", amount: "spend", money: (x) => "$" + x, exposure: "x", exposureUnit: "days" });
ok("I21 change the number and the words follow", /within 9%/.test(words2.kept) && /\$33/.test(words2.alert), JSON.stringify(words2));
const mkD = (a, n, days) => Array.from({ length: n }, (_, i) => ({ k: "x", a, d: "2026-07-" + String((i % days) + 1).padStart(2, "0") }));
const mr = C.monthReport(mkD(10, 20, 20), mkD(10, 8, 20), ["x"], kOf, { daysCur: 20, daysPrev: 20 }).rows[0];
eq("R1 the report carries each measure's state and its alerts", [mr.visits.state, mr.spend.state, mr.alerts.map((a) => a.measure + ":" + a.dir).join()], ["up", "up", "visits:more,spend:more"]);
const w = (who, a, n) => Array.from({ length: n }, () => ({ w: who, a }));
const ab = C.avgByPerson([...w("both", 16, 6), ...w("alex", 13, 6), ...w("sam", 8, 2)], [...w("both", 15, 6), ...w("alex", 10, 6)], ["both", "alex", "sam", "gone"]);
eq("R2 average per person: kept, moved, few", [ab.map((x) => x.id).join(), ab[0].avg.state, ab[1].avg.state, ab[2].avg.state], ["both,alex,sam", "kept", "up", "thin"]);
// month in progress: what the month before had reached by now, already past the minimums, rises only
const mkDays = (a, n, days, ym) => Array.from({ length: n }, (_, i) => ({ k: "x", a, d: ym + "-" + String((i % days) + 1).padStart(2, "0") }));
const part = (cur, prev) => C.monthReport(cur, prev, ["x"], kOf, { partial: true }).rows[0];
const sameP = part(mkDays(10, 7, 7, "2026-10"), mkDays(10, 30, 30, "2026-09"));
eq("R8 same pace: no alert", sameP.alerts, []);
const burst = part(mkDays(10, 14, 7, "2026-10"), mkDays(10, 30, 30, "2026-09"));
eq("R9 double the pace after a week: alert, against what was usual by now", burst.alerts.map((a) => [a.measure, a.dir, Math.round(a.x * 10) / 10, Math.round(a.expected)]), [["visits", "more", 2, 7], ["spend", "more", 2, 70]]);
const small = part(mkDays(2, 5, 7, "2026-10"), mkDays(2, 7, 30, "2026-09"));
eq("R10 a high ratio but barely any more yet: no alert", small.alerts, []);
const slow = part(mkDays(10, 2, 7, "2026-10"), mkDays(10, 30, 30, "2026-09"));
eq("R11 a slow start isn't an alert", slow.alerts, []);
const early = part(mkDays(10, 12, 5, "2026-10"), mkDays(10, 30, 30, "2026-09"));
eq("R12 still warming up: no alert", early.alerts, []);

// Exact edges, found by an independent recalculation: a float can't decide these
eq("S3 exactly 5% is a move, not Maintained", [st(I.classifyAmount(36, 34.2)), st(I.classifyAmount(81, 85.05)), st(I.classifyAmount(116, 121.8))], ["down", "up", "up"]);
eq("S4 exactly 1.5× alerts, both ways", [I.alert("amount", 46.4, 69.6, 7, 7, { state: "up" }).dir, I.alert("amount", 38.8, 87.3, 10, 15, { state: "up" }).dir, I.alert("count", 15, 10, 7, 7, { state: "down" }).dir, I.alert("amount", 54, 81, 20, 20, { state: "up" }).dir], ["more", "more", "less", "more"]);
eq("S5 exactly 1.5× part-way too", I.pace("amount", 100, 150, 7, 7).dir, "more");
eq("S6 other categories under $10 show dollars, not a huge multiple", I.alert("amount", 0.04, 8, 20, 20, { state: "up" }, C.PROFILES.other).inMoney, true);
// Little patterns: each detector on a small made-up log, and what must never be read
{ const gk = (e) => e.k, D = (m, d) => `2026-${m}-${String(d).padStart(2, "0")}`, E = (k, n, w, d, extra = {}) => ({ k, n, pl: k === "f:restaurant" ? n : undefined, t: k === "f:restaurant" ? "dinner" : undefined, w, d, a: 5, ...extra });
  const rd = (l, o = {}) => C.readings(l, { keyOf: gk, today: "2026-11-03", recentFrom: "2026-09", together: "both", treat: ["f:desserts"], t: { show: 20, ...(o.t || {}) }, ...o });
  const log = [];
  ["06", "07", "08"].forEach((m) => { for (let i = 1; i <= 4; i++) log.push(E("f:coffee", "Kopi A", "alex", D(m, i))); });
  ["09", "10"].forEach((m) => { for (let i = 1; i <= 6; i++) log.push(E("f:coffee", "Kopi B", "alex", D(m, i + 10))); });
  ["06", "08", "10"].forEach((m, i) => { log.push(E("f:restaurant", "Thai Place", "both", D(m, 20)), E("f:restaurant", "Thai Place", "both", D(m, 21))); });
  [1, 3, 5, 8].forEach((d) => log.push(E("f:tea", "Lemon Bar", "both", D("07", d))));
  const got = rd(log), kinds = got.map((r) => r.kind);
  eq("RD1 a go-to that changed: from, to, the months and counts", got.find((r) => r.kind === "switch") && [got.find((r) => r.kind === "switch").from.label, got.find((r) => r.kind === "switch").to.label, got.find((r) => r.kind === "switch").to.n], ["Kopi A", "Kopi B", 12]);
  eq("RD2 a place only ever visited together", got.some((r) => r.kind === "ours" && r.label === "Thai Place"), true);
  eq("RD3 a burst with nothing before and quiet since is a fling", got.some((r) => r.kind === "fling" && r.label === "Lemon Bar" && r.n === 4 && r.days === 8), true);
  eq("RD4 one reading per place: Kopi B's switch isn't repeated as its own or a rise", got.filter((r) => [r.label, r.to && r.to.label].includes("Kopi B")).length, 1);
  const allBoth = log.map((e) => ({ ...e, w: "both" }));
  eq("RD5 a log where everything is shared says nothing about who prefers what", rd(allBoth).filter((r) => ["own", "lean"].includes(r.kind) || (r.who && r.who !== "both")).length, 0);
  eq("RD6 nothing logged, nothing read", rd([]), []);
  eq("RD7 the numbers behind each reading are whole and finite", got.every((r) => Object.values(r).every((v) => typeof v !== "number" || Number.isFinite(v))), true); }

// Stress: rules that must hold for any numbers (seeded)
let sd = 7; const rn = (m) => { sd = (sd * 1664525 + 1013904223) >>> 0; return Math.floor(sd / 4294967296 * m); };
const bad = { kept: 0, nan: 0, exposure: 0, mirror: 0, low: 0, match: 0 };
for (let i = 0; i < 20000; i++) {
  const p = rn(90), c = rn(90), a = rn(40000) / 100, b = rn(40000) / 100, eP = 1 + rn(31), eC = 1 + rn(31);
  const lc = I.classifyCount(p, c), la = I.classifyAmount(a, b);
  const av = I.alert("count", p, c, eP, eC, lc), as = I.alert("amount", a, b, eP, eC, la);
  if ((lc.state === "kept" && av) || (la.state === "kept" && as)) bad.kept++;
  for (const o of [lc, la, av, as, I.pace("count", p, c, eP, eC), I.pace("amount", a, b, eP, eC), I.classifyUnit(a, b, p, c)]) if (o && Object.values(o).some((v) => typeof v === "number" && !Number.isFinite(v))) bad.nan++;
  if ((eP < 7 || eC < 7) && (av || as || I.pace("count", p, c, eP, eC))) bad.low++;
  const dbl = I.alert("count", p, c, eP * 2, eC * 2, lc);
  if (eP >= 7 && eC >= 7 && !!dbl !== !!av) bad.exposure++;
  if (p >= 5 && c >= 5 && eP >= 7 && eC >= 7) { const back = I.alert("count", c, p, eC, eP, I.classifyCount(c, p)); if (av && back && av.dir === back.dir) bad.mirror++; }
  if (eP >= 7 && eP === eC && p >= 5) { const pc = I.pace("count", p, c, eP, eC), al = I.alert("count", p, c, eP, eC, lc); if (al && al.dir === "more" && !pc) bad.match++; }
}
eq("S1 any numbers: Maintained never alerts, nothing is NaN or infinite, under a week never alerts, doubling both exposures changes nothing, direction mirrors, pace agrees with month-end", bad, { kept: 0, nan: 0, exposure: 0, mirror: 0, low: 0, match: 0 });
eq("S2 the visits band never shrinks as the base grows", [...Array(500).keys()].slice(5).every((n) => I.countBand(n + 1) >= I.countBand(n)), true);

// RV: repeat visits
const rvE = [{ n: "Waffle", a: 2, k: "f:bites" }, { n: "waffle ", a: 2.2, k: "f:bites" }, { n: "Wafle", a: 2, k: "f:bites" },
  { n: "Lunch", a: 8, k: "f:everyday" }, { n: "Lunch", a: 9, k: "f:everyday" }, { n: "Bites", a: 3, k: "f:bites" }, { n: "Bites", a: 3, k: "f:bites" },
  { n: "Marlin Coffee", pl: "Marlin Coffee", a: 4, k: "f:coffee" }, { n: "marlin", pl: "marling", a: 4, k: "f:coffee" }, { n: "Bread", a: 3, k: "f:bakery" }];
const canonPl = (pl) => (C.samePlace(pl, "Marlin Coffee") ? "Marlin Coffee" : pl);
const rv = C.repeatVisits(rvE, { keyOf: kOf, canon: canonPl, generic: ["Bites", "Lunch"] });
eq("RV1 items repeat by name, loosely; places by usual spelling", rv.map((x) => x.label + " " + x.n), ["Waffle 3", "Marlin Coffee 2"]);
eq("RV2 everyday meals, generic names and one-offs are left out", rv.some((x) => /Lunch|Bites|Bread/.test(x.label)), false);
eq("RV3 totals to the cent", rv[0].a, 6.2);
const sepK = [{ n: "kaya toasts", a: 2, k: "f:bites" }, { n: "kaya toasts", a: 2, k: "f:bites" }, { n: "kaya toast", a: 2, k: "f:bites" }];
const octK = [{ n: "kaya toast", a: 2, k: "f:bites" }, { n: "kaya toast", a: 2, k: "f:bites" }, { n: "kaya toast", a: 2, k: "f:bites" }];
const ctx = [...octK, ...sepK];
const idO = C.repeatVisits(octK, { keyOf: kOf, context: ctx })[0].id, idS = C.repeatVisits(sepK, { keyOf: kOf, context: ctx })[0].id;
eq("RV4 one spelling across both months (no false “new”)", idO === idS, true);
// SP: display spelling (v7.5): the usual spelling shows only with confidence: logged in 2+ months; plurals are other items
{
  const names = ["Bo Lun", "Bo Lun", "Bo Lun", "Bolun", "BoLun", "BreadWalk", "BreadWalk", "Breadwalk", "Bako", "Bako", "Boko", "Waffle", "Waffle", "Waffles", "Egg tart", "Egg tart", "Egg tarts", "Coffee Barn", "Coffee Barn", "CofeeBarn", "CoffeeBarn"];
  const counts = {}; names.forEach((n) => (counts[n] = (counts[n] || 0) + 1));
  const canon = C.clusterPlaces(Object.entries(counts).map(([name, n]) => ({ name, n })), []);
  const months = { "Bo Lun": 3, "BreadWalk": 5, "Bako": 1, "Waffle": 3, "Egg tart": 2, "Coffee Barn": 2 };
  const show = (n) => C.confidentSpelling(n, canon[n] || n, months);
  eq("SP1 slips of a name logged across months show its usual spelling", ["Bolun", "BoLun", "Breadwalk", "CofeeBarn", "CoffeeBarn"].map(show), ["Bo Lun", "Bo Lun", "BreadWalk", "Coffee Barn", "Coffee Barn"]);
  eq("SP2 a usual spelling from one month only is not confident (Boko stays)", show("Boko"), "Boko");
  eq("SP3 plurals stay as typed", [show("Waffles"), show("Egg tarts")], ["Waffles", "Egg tarts"]);
  eq("SP4 the usual spelling itself and unknown names are untouched", [show("Bo Lun"), show("Curry Compass"), C.confidentSpelling("", "", months)], ["Bo Lun", "Curry Compass", ""]);
  const ix = C.buildIndex([{ id: 1, n: "Dinner (Wingspot)" }, { id: 2, n: "Egg tarts", pl: "Oven Lane" }, { id: 3, n: "Lunch" }],
    (e) => [{ text: e.n, w: 3 }, { text: e.pl || "", w: 3 }, { text: (e.pl || "").replace(/[^A-Za-z0-9]/g, ""), w: 2.5 }]);
  eq("SP6 words typed apart find a name written as one (Wing Spot → Wingspot)", C.searchIndex(ix, "Wing Spot").map((r) => r.e.id), [1]);
  eq("SP7 words typed together find a name written apart (Ovenlane → Oven Lane)", C.searchIndex(ix, "Ovenlane").map((r) => r.e.id), [2]);
  eq("SP8 a wrong word near nothing finds nothing", C.searchIndex(ix, "xyzburgerz").length, 0);
  // ---- v8: name matching over years (docs/archive/v8.md, pairs labelled by hand) ----
  const apart = [["Sushi Nei", "Sushi Nai"], ["Marlin Coffee", "Marly Coffee"], ["Chicken rice", "Chicken pie"], ["Iced tea", "Iced coffee"], ["Milk tea", "Milk coffee"],
    ["Coffee Hut", "Tea Hut"], ["Stone Grill", "Grill"], ["Kopi O", "Kopi C"], ["Fern Coffee", "Herne Coffee"], ["Bakers Broth", "Broth"], ["Toffee nut latte", "Nut latte"], ["Milk", "Milk tea"], ["Bread", "BreadWalk"]];
  eq("N1 different places never count as one (samePlace)", apart.filter(([a, b]) => C.samePlace(a, b)).map((p) => p.join(" / ")), []);
  const together = [["Bo Lun", "Bolun"], ["Toast Den", "Toastden"], ["Gilt Cha", "Giltcha"], ["The Coffee Barn", "Coffee Barn"], ["Moonbarks", "Moonbark"], ["Marlin", "Marlin Coffee"], ["Marlin Cofee", "Marlin Coffee"], ["CofeeBarn", "Coffee Barn"], ["lola lola", "lolalola"], ["Kopi & Crumbs", "Kopi Crumbs"]];
  eq("N2 same place, other spellings still count as one", together.filter(([a, b]) => !C.samePlace(a, b)).map((p) => p.join(" / ")), []);
  const chain = C.clusterPlaces([{ name: "Mr Pean", n: 5 }, { name: "Mr Pun", n: 3 }, { name: "Mr Pen", n: 1 }], []);
  eq("N3 a one-off slip never bridges two places (star clustering)", chain["Mr Pun"], "Mr Pun");
  const rare = (n, mo) => C.clusterPlaces([{ name: "Sushi Nei", n: 6 }, { name: "Pocket Chen", n }, { name: "Pocket Chan", n: 8 }], [], { "Pocket Chen": mo, "Pocket Chan": 4, "Sushi Nei": 3 })["Pocket Chen"];
  eq("N4 a short-word slip folds in analysis only while rare (1×, 1 month)", [rare(1, 1), rare(3, 2)], ["Pocket Chan", "Pocket Chen"]);
  const pl = C.placeIndex([...Array(4)].map((_, i) => ({ pl: "Waffle", d: `2026-0${6 + i}-01` })).concat([{ pl: "Waffles", d: "2026-09-02" }]), []);
  eq("N5 plurals: same item in analysis, as typed in the Log", [pl.canon.Waffles, pl.shown.Waffles], ["Waffle", "Waffles"]);
  const kp = C.placeIndex([{ pl: "MIO", d: "2026-06-01" }, { pl: "MIO", d: "2026-07-01" }, { pl: "mio", d: "2026-08-01" }], []);
  eq("N6 a case-only variant shows in the usual spelling", kp.shown.mio, "MIO");
  const L0 = C.placeLinks(); C.clusterPlaces([{ name: "Bo Lun", n: 3 }, { name: "Bolun", n: 1 }], [], null, {}, L0);
  eq("N7 name links are reused: a known name is never compared again", [L0.has("Bolun"), L0.links.get("Bolun").get("Bo Lun")], [true, "exact"]);
  eq("N8 a type word is never a name", [C.isTypeWord("Diner", T), C.isTypeWord("lunch", T), C.isTypeWord("Lunch place", T)], [true, true, false]);
  // ---- v8: sync helpers ----
  const m0 = { entries: [{ id: "a", d: "2026-10-01", a: 1 }, { id: "b", d: "2026-10-01", a: 2 }], schema: 45 };
  const m1 = C.applyMonthOps(m0, { put: { c: { id: "c", d: "2026-10-02", a: 3 } }, del: { a: { u: "2026-10-20T00:00:00Z", by: "u1", entry: m0.entries[0] } } }, "2026-10-20T00:00:00Z");
  eq("Y1 a change merges into the latest copy: others' entries stay", m1.entries.map((e) => e.id), ["b", "c"]);
  eq("Y2 a delete is kept 30 days for Recently deleted, then dropped", [m1.deleted.map((e) => e.id), (C.applyMonthOps(m1, {}, "2026-12-01T00:00:00Z").deleted || []).length], [["a"], 0]);
  eq("Y3 a move leaves no trace in Recently deleted", (C.applyMonthOps(m0, { del: { a: { moved: true } } }, "2026-10-20T00:00:00Z").deleted || []).length, 0);
  eq("Y4 order within a day: kept, and given to entries without one", C.applyMonthOps(m0, {}, null).entries.map((e) => [e.id, e.o]), [["a", 1], ["b", 2]]);
  const twice = C.dedupeMonths({ "2026-09": [{ id: "x", d: "2026-09-30", u: "2" }], "2026-10": [{ id: "x", d: "2026-10-03", u: "1" }, { id: "y", d: "2026-10-04" }] });
  eq("Y5 an entry found in two months counts once, in its date's month", [twice.months["2026-09"].length, twice.months["2026-10"].map((e) => e.id), twice.dropped], [1, ["y"], 1]);
  const sd = C.diffSettings({ budgets: { "2026-10": 1750 }, people: [1], categories: [1] }, { budgets: { "2026-10": 1800, "2026-11": 1750 }, people: [1, 2], categories: [1] });
  eq("Y6 settings change per key (budgets per month), so two phones don't undo each other", [Object.keys(sd.set), sd.budgets], [["people"], { "2026-10": 1800, "2026-11": 1750 }]);
  eq("Y7 applying settings changes keeps everything else", C.applySettingsOps({ budgets: { "2026-09": 1900 }, vouchers: ["v"] }, sd), { budgets: { "2026-09": 1900, "2026-10": 1800, "2026-11": 1750 }, vouchers: ["v"], people: [1, 2] });
  eq("Y8 calc: decimal comma, thousands comma, typo-sized amounts", [C.calc("4,5"), C.calc("12,50"), C.calc("1,234.50"), C.calc("99999999999")], [4.5, 12.5, 1234.5, null]);
  // the indexed search returns exactly what scanning every entry returns
  const sEntries = [...Array(400)].map((_, i) => ({ id: i, n: ["Dinner (Wingspot)", "Lunch", "Marlin Coffee", "Egg tarts", "Sorangan Coffee", "Chicken rice"][i % 6], pl: i % 5 ? "" : "Oven Lane" }));
  const descS = (e) => [{ text: e.n, w: 3 }, { text: e.pl, w: 3 }, { text: e.pl.replace(/[^A-Za-z0-9]/g, ""), w: 2.5 }];
  const ixS = C.buildIndex(sEntries, descS), scan = (q) => { const x = ixS.slice(); x.vocab = ixS.vocab; return C.searchIndex(x, q).map((r) => r.e.id).join(); };
  eq("Y9 indexed search = full scan", ["soragan", "wing spot", "ovenlane", "egg", "lunch marlin", "chicken pie", "zzz"].map((q) => C.searchIndex(ixS, q).map((r) => r.e.id).join() === scan(q)), [true, true, true, true, true, true, true]);
  eq("N9 plurals: -ies and words inside a longer name", [C.placeRelation("Pastry", "Pastries"), C.placeRelation("Waffles with ice cream", "Waffle with ice cream"), C.placeRelation("Egg tart", "Egg tarts")], ["plural", "plural", "plural"]);
  eq("N10 a slip in a brand's generic word still gets “Use …” (score 3)", C.suggestPlace("Marlin Cofee", [{ v: "Marlin Coffee", n: 9 }]), { name: "Marlin Coffee", score: 3, n: 9 });
  eq("N11 a true start of a name is a prefix (score 2)", C.suggestPlace("Marl", [{ v: "Marlin Coffee", n: 9 }]).score, 2);
  eq("SP5 a name kept separate in Settings never folds", C.clusterPlaces([{ name: "Bako", n: 3 }, { name: "Boko", n: 1 }], ["Boko"]).Boko, "Boko");
}
}
// RG: Repeat visits groupings (V12). A lens on one table: it may only rename and merge rows, never lose or add a visit.
{
  const kOf = (e) => e.k;
  const S0 = { rvGroups: { gbubble01: { name: "Bubble tea", at: "2026-11-12T01:00:00Z" }, gbread001: { name: "Bread", at: "2026-11-12T02:00:00Z" } },
    rvMembers: { "m:mio": { g: "gbubble01", name: "MIO", at: "1" }, "m:otea": { g: "gbubble01", name: "oTEA", at: "2" }, "m:bubble tea": { g: "gbubble01", name: "Bubble tea", at: "3" },
      "m:bread": { g: "gbread001", name: "Bread", at: "4" }, "m:breadwalk": { g: "gbread001", name: "BreadWalk", at: "5" } } };
  const G0 = C.rvGroups(S0), look = C.rvLookup(G0);
  eq("RG1 groups in the order made, members in the order added", G0.map((g) => g.name + ":" + g.members.map((m) => m.name).join("+")), ["Bubble tea:MIO+oTEA+Bubble tea", "Bread:Bread+BreadWalk"]);
  eq("RG2 matching ignores case, accents and spacing (a one-off “Bubble  Tea” still joins)", ["Bubble Tea", "bubble  tea", "MIO", "Mio", "Bako"].map((x) => (look(x) || {}).name || null), ["Bubble tea", "Bubble tea", "Bubble tea", "Bubble tea", null]);
  const ent = (pl, k, w = "both", a = 3) => ({ pl, n: pl, t: "x", a, k, w });
  const L = [ent("MIO", "f:tea"), ent("MIO", "f:tea"), ent("oTEA", "f:tea"), ent("Bubble Tea", "f:tea"), ent("Bako", "f:bakery"), ent("Bako", "f:bakery"), ent("BreadWalk", "f:bakery"), ent("Mr Pean", "f:restaurant"), ent("Mr Pean", "f:bites")];
  const plain = C.repeatVisits(L, { keyOf: kOf, min: 1 }), grouped = C.repeatVisits(L, { keyOf: kOf, min: 1, groupOf: look });
  const tot = (rs) => [rs.reduce((t, r) => t + r.n, 0), Math.round(rs.reduce((t, r) => t + r.a, 0) * 100)];
  eq("RG3 visits and spend are conserved: grouped rows add up to the plain rows", tot(grouped), tot(plain));
  const bt = grouped.find((r) => r.id === "group:gbubble01");
  eq("RG4 the group row: its name, every member's visits, members counted by name", [bt.label, bt.kind, bt.n, Object.values(bt.members).map((m) => m.name + " " + m.n).join(", ")], ["Bubble tea", "group", 4, "MIO 2, oTEA 1, Bubble Tea 1"]);
  eq("RG5 one member visited once still counts (a group of one-offs can repeat)", grouped.find((r) => r.id === "group:gbread001").n, 1);
  eq("RG6 an ungrouped place is untouched; its groups say it is mixed", [grouped.find((r) => r.label === "Mr Pean").id, Object.keys(grouped.find((r) => r.label === "Mr Pean").groups).length], ["place:mr pean", 2]);
  eq("RG7 min applies after grouping (MIO 2 + oTEA 1 + Bubble Tea 1 = 4 qualify; Bako 2 stays its own row)", C.repeatVisits(L, { keyOf: kOf, groupOf: look }).map((r) => r.label + " " + r.n), ["Bubble tea 4", "Bako 2", "Mr Pean 2"]);
  // random property: any data, any grouping, the lens conserves every visit and puts each entry in exactly one row
  const NAMES = ["MIO", "mio", "oTEA", "Polly Tea", "Bubble tea", "Bread", "BreadWalk", "Bako", "Mr Pean", "Kopi & Crumbs", "Kopi and Crumbs", "Bo Lun"], KS = ["f:tea", "f:bakery", "f:bites", "f:restaurant", "f:coffee"];
  let consOk = true, oneRow = true;
  for (let r = 0; r < 60; r++) {
    const Lr = [...Array(5 + Math.floor(rnd() * 40))].map((_, i) => ({ ...ent(pickOne(NAMES), pickOne(KS), "both", Math.round(rnd() * 900) / 100), id: i }));
    const gs = {}, ms = {}; [...Array(1 + Math.floor(rnd() * 4))].forEach((_, j) => { gs["grp" + j + "xyz"] = { name: "G" + j, at: String(j) }; });
    NAMES.forEach((n, i) => { if (rnd() < 0.5) ms["m:" + C.rvKey(n)] = { g: "grp" + Math.floor(rnd() * 5) + "xyz", name: n, at: String(i) }; });
    const lk = C.rvLookup(C.rvGroups({ rvGroups: gs, rvMembers: ms }));
    const a = C.repeatVisits(Lr, { keyOf: kOf, min: 1 }), b = C.repeatVisits(Lr, { keyOf: kOf, min: 1, groupOf: lk });
    if (JSON.stringify(tot(a)) !== JSON.stringify(tot(b))) consOk = false;
    const ids = b.flatMap((x) => x.list.map((e) => e.id)); if (ids.length !== Lr.length || new Set(ids).size !== Lr.length) oneRow = false;
  }
  ok("RG8 property (60 random months × groupings): visits and spend conserved", consOk);
  ok("RG9 property: every entry lands in exactly one row", oneRow);
  // whatever is stored is cleaned on read
  const hostile = JSON.parse(`{"rvGroups":{"__proto__":{"name":"x"},"constructor":{"name":"y"},"BAD ID":{"name":"z"},"okgroup1":{"name":"  Tea\\u0000  shops  ","at":"1"},"okgroup2":"oops","okgroup3":{"name":"${"N".repeat(300)}","at":"2"},"okgroup4":{"at":"3"},"okgroup5":{"name":["arr"],"at":"4"}},
    "rvMembers":{"m:MIO":{"g":"okgroup1","name":"MIO","at":"1"},"m:mio":{"g":"okgroup3","name":"mio","at":"2"},"m:orphan":{"g":"nogroup","name":"Orphan"},"m:":{"g":"okgroup1"},"x:otea":{"g":"okgroup1"},"m:__proto__":{"g":"okgroup1","name":"__proto__","at":"3"},"m:tampered":{"g":"okgroup1","name":"Something else","at":"4"}}}`);
  const H = C.rvGroups(hostile);
  eq("RG10 hostile data: bad ids, shapes and names dropped or cleaned; sizes bounded", H.map((g) => [g.id, g.name.length <= C.RV.name ? g.name.slice(0, 9) : "LONG"]), [["okgroup1", "Tea shops"], ["okgroup3", "NNNNNNNNN"], ["okgroup4", "Group"], ["okgroup5", "Group"]]);
  eq("RG11 one group per name even if stored twice (first added wins); orphans and bad keys ignored; a mismatched name shows its key", H[0].members.map((m) => m.name), ["MIO", "__proto__", "tampered"]);
  ok("RG12 nothing leaked onto Object.prototype", ({}).name === undefined && ({}).g === undefined);
  const big = { rvGroups: {}, rvMembers: {} }; for (let i = 0; i < 80; i++) big.rvGroups["gbig" + String(i).padStart(4, "0")] = { name: "G" + i, at: String(1000 + i) };
  for (let i = 0; i < 200; i++) big.rvMembers["m:name " + i] = { g: "gbig0000", name: "Name " + i, at: String(i) };
  const B = C.rvGroups(big);
  eq("RG13 bounded: at most 30 groups, 60 members each", [B.length, B[0].members.length], [30, 60]);
  eq("RG14 nothing stored, nothing grouped", [C.rvGroups({}).length, C.rvGroups(null).length, C.rvGroups({ rvGroups: [1, 2], rvMembers: "x" }).length], [0, 0, 0]);
  // sync: each group and each member merges on its own
  const base = JSON.parse(JSON.stringify(S0));
  const phoneA = JSON.parse(JSON.stringify(S0)); phoneA.rvGroups.gbubble01 = { ...phoneA.rvGroups.gbubble01, name: "Bubble Tea" };
  const phoneB = JSON.parse(JSON.stringify(S0)); phoneB.rvMembers["m:polly tea"] = { g: "gbubble01", name: "Polly Tea", at: "9" }; delete phoneB.rvMembers["m:breadwalk"];
  const dA = C.diffSettings(base, phoneA), dB = C.diffSettings(base, phoneB);
  eq("RG15 a change is one item, not the whole list", [Object.keys(dA.set).length, Object.keys(dA.maps.rvGroups), Object.keys(dB.maps.rvMembers).sort()], [0, ["gbubble01"], ["m:breadwalk", "m:polly tea"]]);
  const both = C.applySettingsOps(C.applySettingsOps(base, dA), dB);
  eq("RG16 two phones, different items: both changes kept", [both.rvGroups.gbubble01.name, !!both.rvMembers["m:polly tea"], !!both.rvMembers["m:breadwalk"], !!both.rvMembers["m:mio"]], ["Bubble Tea", true, false, true]);
  eq("RG17 queued changes merge per item (a later change to the same item wins)", C.mergeSettingsOps(dB, { set: {}, budgets: {}, maps: { rvMembers: { "m:polly tea": null } } }).maps.rvMembers, { "m:breadwalk": null, "m:polly tea": null });
  eq("RG18 changes queued by an older version (no maps) still merge", C.mergeSettingsOps({ set: { people: [1] }, budgets: {} }, dA).maps.rvGroups.gbubble01.name, "Bubble Tea");
  const evil = C.applySettingsOps({}, JSON.parse(`{"maps":{"rvMembers":{"__proto__":{"polluted":1},"m:ok":{"g":"g1"}},"people":{"x":1},"__proto__":{"y":2}}}`));
  ok("RG19 applying changes: only known map keys, never __proto__, no pollution", JSON.stringify(evil) === `{"rvMembers":{"m:ok":{"g":"g1"}}}` && ({}).polluted === undefined && ({}).y === undefined, JSON.stringify(evil));
  eq("RG20 the doc's other settings are untouched by map changes", Object.keys(C.applySettingsOps({ budgets: { "2026-11": 1750 }, people: [1] }, dA)).sort(), ["budgets", "people", "rvGroups"]);
}
// RG2x: V12.5 members are a name as one F&B group
{
  const S1 = { rvGroups: { gdrinks01: { name: "Drinks out", at: "1" }, gmeals001: { name: "Breakfasts", at: "2" } },
    rvMembers: { [C.rvMemberKey("Kopi & Crumbs", "f:drinks")]: { g: "gdrinks01", name: "Kopi & Crumbs", k: "f:drinks", at: "1" }, [C.rvMemberKey("Kopi & Crumbs", "f:restaurant")]: { g: "gmeals001", name: "Kopi & Crumbs", k: "f:restaurant", at: "2" },
      "m:mio": { g: "gdrinks01", name: "MIO", at: "3" } } };
  const lk = C.rvLookup(C.rvGroups(S1));
  eq("RG21 one name, two groups: each F&B group of it goes where it was put", [(lk("Kopi & Crumbs", "f:drinks") || {}).name, (lk("Kopi and Crumbs", "f:restaurant") || {}).name, lk("Kopi & Crumbs", "f:coffee")], ["Drinks out", "Breakfasts", null]);
  eq("RG22 a V12 key (no group) still means the name as every group", [(lk("MIO", "f:tea") || {}).name, (lk("mio", "f:coffee") || {}).name], ["Drinks out", "Drinks out"]);
  const kOf = (e) => e.k, L = [{ pl: "Kopi & Crumbs", n: "x", t: "x", a: 2, k: "f:drinks" }, { pl: "Kopi & Crumbs", n: "x", t: "x", a: 3, k: "f:restaurant" }, { pl: "Kopi & Crumbs", n: "x", t: "x", a: 4, k: "f:coffee" }];
  eq("RG23 the rows split by group, and every visit stays in one row", C.repeatVisits(L, { keyOf: kOf, min: 1, groupOf: lk }).map((r) => r.label + ":" + r.n).sort(), ["Breakfasts:1", "Drinks out:1", "Kopi & Crumbs:1"]);
  eq("RG24 a group name in the key is checked: junk after | is part of the name", [C.rvSplit("a|b").fk, C.rvSplit("kopi and crumbs|f:drinks").fk, C.rvSplit("x|f:<script>").fk], [null, "f:drinks", null]);
}
// V12.6: an edit that lands on an entry the other phone deleted, and the one-day backup's rules
{
  const cur = { entries: [{ id: "a1", n: "Kopi", a: 2, d: "2026-11-12" }], deleted: [{ id: "b2", n: "Toast", a: 3, d: "2026-11-12", del: "2026-11-12T09:00:00Z" }] };
  eq("BK1 an edit of an entry deleted on the other phone is found (a new or live one isn't)", C.revivedIds(cur, { put: { a1: {}, b2: {}, c3: {} } }, new Set()), ["b2"]);
  eq("BK2 an entry this phone restores on purpose is not reported", C.revivedIds(cur, { put: { b2: {} } }, new Set(["b2"])), []);
  eq("BK3 no document yet, nothing revived", C.revivedIds(null, { put: { x: {} } }, new Set()), []);
  eq("BK4 the day before, across month and year ends", [C.prevDay("2026-11-13"), C.prevDay("2026-12-01"), C.prevDay("2027-01-01"), C.prevDay("2028-03-01")], ["2026-11-12", "2026-11-30", "2026-12-31", "2028-02-29"]);
  eq("BK5 a backup is due when none exists or it holds an older day", [C.backupDue(null, "2026-11-13"), C.backupDue({ day: "2026-11-10" }, "2026-11-13"), C.backupDue({ day: "2026-11-12" }, "2026-11-13"), C.backupDue({ day: "2026-11-13" }, "2026-11-13")], ["2026-11-12", "2026-11-12", null, null]);
  eq("BK6 backup ids name the day and the document, and read back", [C.backupId("2026-11-12", "months/2026-11"), C.backupId("2026-11-12", "config/settings"), JSON.stringify(C.backupPath("2026-11-12~months~2026-11")), C.backupPath("meta")], ["2026-11-12~months~2026-11", "2026-11-12~config~settings", JSON.stringify({ day: "2026-11-12", path: "months/2026-11" }), null]);
  eq("BK7 a prune removes the older days only (the kept day, any undo copy and meta stay)", C.backupPrune(["meta", "2026-11-11~months~2026-11", "2026-11-12~months~2026-11", "undo~months~2026-11", "2026-11-12~config~settings"], "2026-11-12"), ["2026-11-11~months~2026-11"]);
  eq("BK9 a copy dated after today (a phone with a wrong clock) is replaced; one a day ahead (another time zone) is kept", [C.backupDue({ day: "2030-01-01" }, "2026-11-13"), C.backupDue({ day: "2026-11-14" }, "2026-11-13"), C.backupDue({ day: "2026-11-13" }, "2026-11-13")], ["2026-11-12", "2026-11-12", null]);
  { const d0 = { entries: [], deleted: [{ id: "m1", n: "x", a: 1, d: "2026-11-10", del: "2026-11-12T09:00:00Z" }] }, d1 = C.applyMonthOps(d0, { del: { m1: { moved: true, u: "2026-11-13T01:00:00Z" } } }, "2026-11-13T01:00:00Z");
    eq("BK10 an entry moved out of a month (edited on another phone after a delete) leaves no Recently deleted row there", (d1.deleted || []).map((e) => e.id), []); }
  eq("BK8 junk ids are never read as a backup path", [C.backupPath("2026-11-12~months~../x"), C.backupPath("2026-11-12~evil~x"), C.backupPath("x~months~2026-11")], [null, null, null]);
}
// V13.2: Little patterns reads the notes (remarks): a note that comes up 3+ times, on 2+ days, in the months read
{
  const T = C.DEFAULT_TYPES, kO = (e) => C.groupKey ? C.groupKey(e, T) : (e.pl ? "f:restaurant" : "f:everyday");
  const E = (d, rm, o = {}) => ({ c: "fnb", t: "lunch", a: 6, d, w: "both", rm, ...o });
  const base = { keyOf: kO, canon: (x) => x, generic: ["Lunch", "Dinner", "Drinks"], today: "2026-10-31", recentFrom: "2026-09" };
  const rd = (list, o = {}) => C.readings(list, { ...base, ...o }).filter((r) => r.kind === "noted");
  const xi = ["2026-10-01", "2026-10-03", "2026-10-08", "2026-10-20"].map((d) => E(d, "Ma’s noodles"));
  const r1 = rd(xi);
  eq("NR1 a note written on 4 days is read, with its count, last day and group", r1.map((r) => [r.label, r.n, r.last, r.g]), [["Ma’s noodles", 4, "2026-10-20", kO(xi[0])]]);
  eq("NR2 spellings and capitals fold, and a short note counts inside a longer one", rd([E("2026-10-01", "pasir ris"), E("2026-10-02", "Pasir Ris"), E("2026-10-05", "Pasir Ris sport hall"), E("2026-10-09", "PASIR RIS ")]).map((r) => [r.label, r.n]), [["Pasir Ris", 4]]);
  eq("NR3 twice is not a pattern; three times on one day isn't either", [rd([E("2026-10-01", "teh"), E("2026-10-02", "teh")]).length, rd([E("2026-10-01", "teh"), E("2026-10-01", "teh"), E("2026-10-01", "teh")]).length], [0, 0]);
  eq("NR4 empty, one-letter and type-name notes are ignored", rd(["", " ", "x", "Lunch", "lunch"].flatMap((n, i) => [E("2026-10-0" + (i + 1), n), E("2026-10-1" + (i + 1), n), E("2026-10-2" + (i + 1), n)])).length, 0);
  eq("NR5 a note one person writes (4 of 4) names them; a shared one doesn't", [rd(xi.map((e) => ({ ...e, w: "alex" })))[0].who, r1[0].who || null], ["alex", null]);
  const many = ["teh", "kopi o", "after gym"].flatMap((n, k) => Array.from({ length: 3 + k }, (_, i) => E(`2026-10-${String(i * 3 + 1 + k).padStart(2, "0")}`, n)));
  eq("NR6 at most two, the most written first", rd(many).map((r) => r.label), ["after gym", "kopi o"]);
  eq("NR7 only up to the day read (a month in progress isn't read)", rd(xi, { today: "2026-10-05" }).map((r) => r.n), []);
}
// V13.5: a week's days as one range, the month once, gaps in brackets (blocked ones say so)
{
  const W = (ds, blk) => C.weekRangeLabel(ds, blk ? (d) => blk.includes(d) : () => false);
  const nov = (...n) => n.map((x) => `2026-11-${String(x).padStart(2, "0")}`);
  eq("WR1 a full week in one month: the month once", W(nov(23, 24, 25, 26, 27, 28, 29)), "Mon 23 – Sun 29 Nov");
  eq("WR2 across two months: both months", W(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-06"].slice(0, 3)), "Mon 30 Nov – Wed 2 Dec");
  eq("WR3 a day taken out: one range, the gap in brackets", W(nov(23, 24, 25, 27, 28, 29, 30)), "Mon 23 – Mon 30 Nov (26 not in this week)");
  eq("WR4 a blocked day says blocked", W(nov(23, 24, 25, 27), nov(26)), "Mon 23 – Fri 27 Nov (26 blocked)");
  eq("WR5 runs of missing days join", W(nov(1, 5, 6, 7)), "Sun 1 – Sat 7 Nov (2–4 not in this week)");
  eq("WR6 both kinds", W(nov(1, 3, 5), nov(2)), "Sun 1 – Thu 5 Nov (2 blocked; 4 not in this week)");
  eq("WR7 a gap across the month end names its month", W(["2026-11-29", "2026-12-01"]), "Sun 29 Nov – Tue 1 Dec (30 Nov not in this week)");
  eq("WR8 one day", W(nov(5)), "Thu 5 Nov");
  // random weeks: the ends always shown, every missing day named once, never more than the ends listed by name
  let bad = 0;
  for (let k = 0; k < 300; k++) {
    let x = 7 + (k % 11); const pick = (n) => { x = (x * 1103515245 + 12345) % 2147483648; return x % n; };
    const start = 1 + pick(20), len = 2 + pick(9), all = Array.from({ length: len }, (_, i) => start + i);
    const kept = all.filter((d, i) => i === 0 || i === len - 1 || pick(3)), miss = all.filter((d) => !kept.includes(d)), blk = miss.filter(() => pick(2));
    const lab = W(nov(...kept), nov(...blk)), named = (lab.match(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/g) || []).length;
    const inside = (lab.match(/\((.*)\)/) || [, ""])[1], nums = inside.replace(/not in this week|blocked|Nov|Dec/g, "").split(/[^0-9–]+/).filter(Boolean).flatMap((r) => { const [a, b] = r.split("–").map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a]; });
    if (named > 2 || !lab.startsWith(lab.split(" – ")[0]) || JSON.stringify(nums.sort((a, b) => a - b)) !== JSON.stringify(miss) || (!miss.length && /\(/.test(lab))) bad++;
  }
  eq("WR9 300 random weeks with days taken out: ends named, each gap day once, nothing else listed", bad, 0);
}
// V14.4: what's still waiting to save. Every kind of change counts, Repeat visits groupings too (they were left out: the app said
// "Synced" with one waiting, and one made while another was being saved could drop out of the queue)
{
  const e = { id: "a1", a: 5 }, g = (name) => ({ id: "g1", name });
  eq("Q1 entries, deletes, settings and budgets are counted", C.opsCount({ put: { a1: e }, del: { b2: { u: "t" } }, set: { people: [1] }, budgets: { "2026-11": 1500 } }), 4);
  eq("Q2 so is each grouping change", C.opsCount({ set: {}, budgets: {}, maps: { rvGroups: { g1: g("Tea") }, rvMembers: { "m:x": "g1", "m:y": null } } }), 3);
  eq("Q3 nothing waiting is 0", [C.opsCount(undefined), C.opsCount({}), C.opsCount({ set: {}, budgets: {}, maps: { rvGroups: {} } })], [0, 0, 0]);
  const sent = { set: {}, budgets: {}, maps: { rvGroups: { g1: g("Tea") } } };
  eq("Q4 what was written leaves the queue", C.opsLeft(JSON.parse(JSON.stringify(sent)), sent), null);
  eq("Q5 a grouping changed while another was being saved stays queued", C.opsCount(C.opsLeft(C.mergeSettingsOps(sent, { set: {}, budgets: {}, maps: { rvMembers: { "m:x": "g1" } } }), sent)), 1);
  eq("Q6 the same grouping changed again meanwhile stays, with the later name", C.opsLeft(C.mergeSettingsOps(sent, { set: {}, budgets: {}, maps: { rvGroups: { g1: g("Bubble Tea") } } }), sent).maps.rvGroups.g1.name, "Bubble Tea");
  eq("Q7 a grouping already written isn't sent again with the next setting", C.opsLeft(C.mergeSettingsOps(sent, { set: { people: [1] }, budgets: {}, maps: {} }), sent), { set: { people: [1] }, budgets: {}, maps: {} });
  eq("Q8 entries: only what was written goes; an edit made meanwhile stays", C.opsLeft({ put: { a1: { ...e, a: 6 }, a2: { id: "a2", a: 1 } }, del: {} }, { put: { a1: e, a2: { id: "a2", a: 1 } }, del: {} }), { put: { a1: { ...e, a: 6 } }, del: {} });
}
print(`core.test.js: ${pass} passed, ${fail} failed`);
failures.forEach((f) => print("  FAIL " + f));
