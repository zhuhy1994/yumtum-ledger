// The ledger's rules, with nothing of the page in them: merging changes, weeks, matching places, backups.
// Why apart: the same code runs in the page and in the tests, so what decides about the data can be checked without a browser
// (tests/core.test.js, before every build). No DOM, no storage, no globals read.
//
// F&B entry fields: t (type id), pl (place or brand, optional), sub (drink style: "coffee" | "tea", drinks only).
// Groups are derived, never stored:
//   meal type + place  -> “Non-everyday” meals      meal type, no place -> “Everyday” meals
//   drinks + sub       -> Coffee / Specialty drinks / Other drinks (no style = Other drinks)
//   any other type     -> its own group (Bakery, Desserts, Bites, custom types)
(function (root) {
  const r2 = (n) => Math.round(n * 100) / 100;
  const cents = (n) => Math.round(n * 100);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const DEFAULT_TYPES = [
    { id: "breakfast", name: "Breakfast", kind: "meal" }, { id: "brunch", name: "Brunch", kind: "meal" },
    { id: "lunch", name: "Lunch", kind: "meal" }, { id: "dinner", name: "Dinner", kind: "meal" },
    { id: "drinks", name: "Drinks", kind: "drink" }, { id: "bakery", name: "Bakery", kind: "other" },
    { id: "desserts", name: "Desserts", kind: "other" }, { id: "bites", name: "Bites", kind: "other" },
  ];
  // "tea" is the stored id for specialty drinks (bubble tea, tea chains, yogurt shakes); only the label changed in v5
  const DRINK_STYLES = [{ id: "coffee", name: "Coffee" }, { id: "tea", name: "Specialty drinks" }, { id: "", name: "Other drinks" }];
  // Colour slots validated as an ordered set (dataviz validator, light and dark, donut wrap-around included).
  const GROUP_COLOR = { "f:everyday": "t1", "f:restaurant": "t2", "f:coffee": "t3", "f:tea": "t4", "f:drinks": "t5",
                        "f:bakery": "t6", "f:desserts": "t7", "f:bites": "t8", "f:unsorted": "muted" };

  // Settings may predate a built-in type; add any missing built-ins without touching the person's own edits.
  function normTypes(list) {
    const out = Array.isArray(list) && list.length ? list.map((t) => ({ ...t })) : DEFAULT_TYPES.map((t) => ({ ...t }));
    DEFAULT_TYPES.forEach((d) => { if (!out.some((t) => t.id === d.id)) out.push({ ...d }); });
    out.forEach((t) => { if (t.id === "drinks") t.kind = "drink"; delete t.color; });
    return out;
  }
  const typeOf = (types, id) => types.find((t) => t.id === id) || null;

  // inferSub (optional): for a drink saved without a style, the style its place usually has (used for misspelt places only)
  function groupKey(e, types, inferSub) {
    if (!e || e.c !== "fnb") return e ? e.c : "";
    const T = e.t ? typeOf(types, e.t) : null;
    if (!T) return "f:unsorted";
    if (T.kind === "meal") return e.pl ? "f:restaurant" : "f:everyday";
    if (T.kind === "drink") { const sub = e.sub || (inferSub && e.pl ? inferSub(e) : ""); return sub === "coffee" ? "f:coffee" : sub === "tea" ? "f:tea" : "f:drinks"; }
    return "f:" + T.id;
  }
  // The five derived groups: default name and a one-line note; both can be renamed in Settings (settings.groupLabels).
  const DERIVED = [
    { key: "f:everyday", name: "“Everyday” meals", note: "No place named, usually coffeeshops, food courts and hawker centres" },
    { key: "f:restaurant", name: "“Non-everyday” meals", note: "Any meal at a named place" },
    { key: "f:coffee", name: "Coffee", note: "Coffee from any café or brand" },
    { key: "f:tea", name: "Specialty drinks", note: "Bubble tea, fruit tea and yogurt drinks" },
    { key: "f:drinks", name: "Other drinks", note: "Juice, soft drinks and drinks with no style picked" }];
  // Ordered as the charts stack them; custom types fold to a neutral colour (more than 8 hues stop being readable).
  function groups(types, labels) {
    const lab = (k) => (labels && labels[k]) || {};
    const g = DERIVED.map((d) => ({ key: d.key, name: (lab(d.key).name || "").trim() || d.name, note: (lab(d.key).note || "").trim() || d.note }));
    types.filter((t) => t.kind === "other").forEach((t) => g.push({ key: "f:" + t.id, name: t.name, note: "" }));
    g.push({ key: "f:unsorted", name: "Unsorted", note: "" });
    return g.map((x) => ({ ...x, color: GROUP_COLOR[x.key] || "c5" }));
  }
  // Display name in the notes' style: "Lunch (Curry Compass)", "Marlin Coffee", "Specialty drink", "Bakery".
  function entryName(t, pl, sub, types) {
    const T = typeOf(types, t);
    if (!T) return pl || "F&B";
    if (pl) return T.kind === "meal" ? `${T.name} (${pl})` : pl;
    if (T.kind === "drink" && sub) return { coffee: "Coffee", tea: "Specialty drink" }[sub] || T.name;
    return T.name;
  }
  // Every entry lands in exactly one bucket and the buckets add back up to the whole, to the cent.
  function totalsByGroup(entries, types, inferSub) {
    const m = {};
    entries.forEach((e) => { const k = groupKey(e, types, inferSub); m[k] = (m[k] || 0) + cents(e.a); });
    Object.keys(m).forEach((k) => { m[k] = m[k] / 100; });
    return m;
  }

  // Amount box arithmetic: digits, . , $ and spaces; + - * x / and brackets. Returns a 2dp number or null.
  function calc(str) {
    // "1,234.50" is thousands; a lone comma before 1–2 digits at the end is a decimal comma ("4,5", "12,50" on a
    // comma-decimal keypad); anything over $1,000,000 is a typo, not a meal
    let s = String(str).replace(/\s|\$/g, "");
    if (/^[\d+\-*x/().]*\d,\d{1,2}$/.test(s) && !s.includes(".")) s = s.replace(/,(\d{1,2})$/, ".$1");
    s = s.replace(/,/g, "");
    if (!s || s.length > 200) return null;
    let i = 0, depth = 0;
    const num = () => { const m = s.slice(i).match(/^(\d+\.?\d*|\.\d+)/); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]); };
    const factor = () => {
      if (s[i] === "(") { if (++depth > 20) throw 0; i++; const v = expr(); if (s[i++] !== ")") throw 0; depth--; return v; }
      if (s[i] === "-") { i++; return -factor(); }
      return num();
    };
    const term = () => { let v = factor(); while (s[i] === "*" || s[i] === "x" || s[i] === "/") { const op = s[i++]; const f = factor(); v = op === "/" ? v / f : v * f; } return v; };
    const expr = () => { let v = term(); while (s[i] === "+" || s[i] === "-") { const op = s[i++]; const t = term(); v = op === "+" ? v + t : v - t; } return v; };
    try { const v = expr(); if (i !== s.length || !isFinite(v) || Math.abs(v) > 1e6) return null; return r2(v); } catch (e) { return null; }
  }

  /* ---------- text matching: one normaliser for places, analysis and search ---------- */
  // lowercase, accents off, quotes off, "&" read as "and"; hyphens kept inside words ("non-everyday" stays one word)
  const normText = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[“”"'’‘`]/g, "").replace(/&/g, " and ");
  const words = (s) => normText(s).replace(/\s+/g, " ").trim();
  const tokens = (s) => normText(s).split(/[^a-z0-9-]+/).map((t) => t.replace(/^-+|-+$/g, "")).filter(Boolean);
  // Optimal-string-alignment distance (insert, delete, substitute, swap neighbours), stopping once past `max`.
  function editDistance(a, b, max) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = null, p1 = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let rowMin = i;
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + cost);
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        cur[j] = v; if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
      p2 = p1; p1 = cur;
    }
    return Math.min(p1[b.length], max + 1);
  }
  // Allowed typos grow with length; short names (MIO, Pico) must match exactly so they never swallow each other.
  const typoBudget = (len) => (len < 5 ? 0 : len < 9 ? 1 : 2);
  // A place's identity: generic words dropped ("Bramble Coffee" -> "bramble"), spaces and punctuation gone.
  const GENERIC = new Set(["the", "coffee", "cafe", "tea", "restaurant", "kitchen", "bakery", "sg", "singapore", "bar", "house", "shop", "store", "and"]);
  // only long generic words absorb a one-letter slip ("cofee", "resturant"), and never as a name's first word:
  // "Herne Coffee", "Story Coffee", "Toffee nut latte" and "Bakers Broth" keep every word
  const GENERIC_FUZZY = [...GENERIC].filter((g) => g.length >= 6);
  const genericOf = (x, i) => GENERIC.has(x) ? x : i > 0 && x.length >= 5 ? GENERIC_FUZZY.find((g) => editDistance(x, g, 1) <= 1) || null : null;
  function placeKey(s) {
    const t = tokens(s);
    const core = t.filter((x, i) => !genericOf(x, i));
    return (core.length ? core : t).join("");
  }
  // the whole name with spaces and punctuation dropped: "CoffeeBarn" and "Coffee Barn" are the same words run together
  const fullKey = (s) => tokens(s).join("");
  function placeParts(s) {
    const t = tokens(s), core = [], gen = [];
    t.forEach((x, i) => { const g = genericOf(x, i); if (g) gen.push(g); else core.push(x); });
    return core.length ? { t, core, gen, full: t.join(""), key: core.join("") } : { t, core: t, gen: [], full: t.join(""), key: t.join("") };
  }
  const within = (a, b, m) => a === b || (m > 0 && Math.abs(a.length - b.length) <= m && editDistance(a, b, m) <= m);
  // How two names relate (v8, from a 36-month stress test: docs/archive/v8.md):
  //   "exact"  same words apart from case, accents, spacing, punctuation, "the"/"and", or an added generic word on a 6+ letter core
  //            ("Marlin" / "Marlin Coffee"; never "Milk" / "Milk tea", and a generic word is never swapped: "Iced tea" ≠ "Iced coffee")
  //   "plural" the same with an s/es ("Waffle" / "Waffles", "Cake" / "Cakes")
  //   "fuzzy"  a typo: same word count, each differing word within its own budget (under 5 letters: none), so "Sushi Nei" ≠ "Sushi Nai";
  //            or words run together with at most one slip on 7+ letters ("CofeeBarn" / "Coffee Barn")
  //   "short"  one slip in one short word while every other word matches ("Pocket Chen" / "Pocket Chan"): analysis only, while rare
  //   null     different names
  function relate(A, B) {
    if (A.full === B.full) return "exact";
    // plurals: s / es / y→ies, of the whole name or of single words in it ("Waffles with ice cream", "Pastries")
    const pl = (x, y) => x === y + "s" || x === y + "es" || (y.endsWith("y") && x === y.slice(0, -1) + "ies");
    const plw = (x, y) => x === y || pl(x, y) || pl(y, x);
    if (pl(A.full, B.full) || pl(B.full, A.full)) return "plural";
    if (A.t.length === B.t.length && A.t.length > 1 && A.t.every((x, i) => plw(x, B.t[i]))) return "plural";
    if (A.key === B.key) {
      const sa = new Set(A.gen), sb = new Set(B.gen), light = (g) => g === "the" || g === "and";
      const aInB = [...sa].every((g) => sb.has(g) || light(g)), bInA = [...sb].every((g) => sa.has(g) || light(g));
      if (aInB && bInA) return "exact";
      return (aInB || bInA) && A.key.length >= 6 ? "exact" : null;
    }
    const sameGen = A.gen.join() === B.gen.join(), addGen = !sameGen && Math.min(A.key.length, B.key.length) >= 6 &&
      (A.gen.every((g) => B.gen.includes(g)) || B.gen.every((g) => A.gen.includes(g)));
    if (A.core.length === B.core.length && (sameGen || addGen)) {
      let edits = 0, short = 0;
      for (let i = 0; i < A.core.length; i++) {
        const x = A.core[i], y = B.core[i];
        if (x === y) continue;
        if (within(x, y, typoBudget(Math.min(x.length, y.length)))) { edits++; continue; }
        if (A.core.length >= 2 && Math.min(x.length, y.length) >= 3 && within(x, y, 1)) { short++; continue; }
        return A.t.length !== B.t.length ? runTogether(A, B) : null;
      }
      if (short) return short === 1 && !edits ? "short" : null;
      return edits ? "fuzzy" : "exact"; // (same core words with an added generic word was settled above)
    }
    return runTogether(A, B);
  }
  function runTogether(A, B) {
    if (A.t.length === B.t.length) return null;
    if (A.key === B.key) return "exact";
    if (Math.min(A.key.length, B.key.length) >= 7 && within(A.key, B.key, 1)) return "fuzzy";
    return Math.min(A.full.length, B.full.length) >= 7 && within(A.full, B.full, 1) ? "fuzzy" : null;
  }
  const placeRelation = (a, b) => relate(placeParts(a), placeParts(b));
  const samePlace = (a, b) => { const r = placeRelation(a, b); return r === "exact" || r === "plural" || r === "fuzzy"; };
  // While typing: the closest known place, if any. score 3 = same place, 2 = what you're typing is its start, 1 = likely typo.
  function suggestPlace(input, known) {
    const P = placeParts(input);
    if (P.key.length < 3) return null;
    let best = null;
    for (const p of known) {
      const name = typeof p === "string" ? p : p.v, n = typeof p === "string" ? 0 : p.n || 0;
      const Q = placeParts(name);
      if (!Q.key) continue;
      let score = 0;
      if (Q.full === P.full) score = 3;
      else { const r = relate(P, Q); if (r === "exact" || r === "plural") score = 3; else if (Q.full.startsWith(P.full) || Q.key.startsWith(P.key)) score = 2; else if (r === "fuzzy") score = 1; }
      if (score && (!best || score > best.score || (score === best.score && n > best.n))) best = { name, score, n };
    }
    return best;
  }
  // Which names relate depends only on the set of names, so the links are kept and extended one new name at a time
  // (a save that adds no new name costs nothing here; a new name is compared with the others once).
  function placeLinks(prev) {
    const parts = prev ? new Map(prev.parts) : new Map(), links = prev ? new Map([...prev.links].map(([k, v]) => [k, new Map(v)])) : new Map();
    return {
      parts, links,
      add(name) {
        if (parts.has(name)) return;
        const P = placeParts(name), mine = new Map();
        if (P.key) for (const [o, Q] of parts) {
          if (!Q.key) continue;
          // cheap guard before the edit distance: related names have close lengths unless their cores match exactly
          if (P.key !== Q.key && Math.abs(P.key.length - Q.key.length) > 2 * Math.max(P.core.length, 1) && Math.abs(P.full.length - Q.full.length) > 2) continue;
          const r = relate(P, Q);
          if (r) { mine.set(o, r); links.get(o).set(name, r); }
        }
        parts.set(name, P); links.set(name, mine);
      },
      has: (name) => parts.has(name),
    };
  }
  // Spellings of one place grouped under its most-used spelling. Raw data is never rewritten.
  // Star clustering, most used first: a name joins the most-used head it relates to, and heads never join later names,
  // so a one-off slip can never bridge two places ("Mr Pen" no longer glues "Mr Pun" to "Mr Pean").
  // A typo ("fuzzy"/"short") joins only while it is rare: used at most twice, in at most one month, and at most half as
  // often as the head; typed a third time or in a second month, it's a place of its own.
  // counts: [{ name, n }] · keep: names kept apart in Settings · months: { name: months used } · opts.plurals / opts.short
  function clusterPlaces(counts, keep, months, opts = {}, links) {
    const { plurals = true, short = true } = opts;
    const L = links || placeLinks();
    counts.forEach((c) => L.add(c.name));
    const kept = new Set([...(keep || [])].map((s) => s.toLowerCase()));
    const order = counts.map((c, i) => i).sort((a, b) => counts[b].n - counts[a].n || a - b);
    const canon = {}, isKept = (nm) => kept.has(nm.toLowerCase());
    // pass 1: same words (case, spacing, plurals) pool under the most-used spelling; their counts add up
    const pool = new Map(), heads1 = [];
    for (const i of order) {
      const { name: nm, n } = counts[i]; canon[nm] = nm;
      const mo = (months && months[nm]) || 1;
      let head = null;
      if (!isKept(nm)) for (const [o, r] of L.links.get(nm) || []) {
        if (!pool.has(o) || isKept(o) || !(r === "exact" || (r === "plural" && plurals))) continue;
        if (head === null || pool.get(o).n > pool.get(head).n) head = o;
      }
      if (head === null) { pool.set(nm, { n, mo, names: [nm] }); heads1.push(nm); }
      else { const p = pool.get(head); p.n += n; p.mo = Math.max(p.mo, mo); p.names.push(nm); canon[nm] = head; }
    }
    // pass 2: a rare typo joins the busiest established spelling it's a slip of (star: no chains)
    heads1.sort((a, b) => pool.get(b).n - pool.get(a).n);
    const isHead = new Set();
    for (const h of heads1) {
      const me = pool.get(h);
      let best = null;
      if (!isKept(h) && me.n <= 2 && me.mo <= 1) for (const nm of me.names) for (const [o, r] of L.links.get(nm) || []) {
        const head = canon[o];
        if (!isHead.has(head) || isKept(head) || !(r === "fuzzy" || (r === "short" && short))) continue;
        const hn = pool.get(head).n;
        if (me.n * 2 > hn) continue;
        if (best === null || hn > pool.get(best).n) best = head;
      }
      if (best === null) isHead.add(h);
      else me.names.forEach((nm) => { canon[nm] = best; });
    }
    return canon;
  }

  // Display spelling (the Log and search rows): stricter than analysis. Never plurals or short-word slips, and the usual spelling
  // must itself be established (logged in 2+ months). canon: the display cluster's head for this name.
  function confidentSpelling(name, canon, months, minMonths = 2) {
    if (!name || !canon || canon === name) return name;
    const r = placeRelation(name, canon);
    if (!r || r === "plural" || r === "short") return name;
    return ((months && months[canon]) || 0) >= minMonths ? canon : name;
  }

  // Everything the page derives from the Name field, in one pass (unit-tested; the page caches it per data revision):
  //   canon  name -> spelling it counts under in analysis (Summary, Repeat visits, drink style)
  //   shown  name -> spelling the Log shows (stricter: no plurals, no short-word slips, usual spelling in 2+ months)
  //   sub    usual spelling -> its most common drink style (the form and analysis use this same rule)
  //   months name -> months it was logged in; counts name -> times logged
  // links: the previous placeLinks(), reused so only new names are compared.
  function placeIndex(entries, keep, links) {
    const counts = {}, styles = {}, mset = {};
    for (const e of entries) {
      if (!e.pl) continue;
      counts[e.pl] = (counts[e.pl] || 0) + 1;
      (mset[e.pl] = mset[e.pl] || new Set()).add(e.d.slice(0, 7));
      if (e.t === "drinks" || e.sub) { const st = (styles[e.pl] = styles[e.pl] || {}); st[e.sub || ""] = (st[e.sub || ""] || 0) + 1; }
    }
    const months = {}; for (const n in mset) months[n] = mset[n].size;
    const rows = Object.keys(counts).map((name) => ({ name, n: counts[name] }));
    const L = links || placeLinks();
    const canon = clusterPlaces(rows, keep, months, {}, L);
    const disp = clusterPlaces(rows, keep, months, { plurals: false, short: false }, L);
    const pool = {};
    for (const n in styles) { const c = canon[n] || n; pool[c] = pool[c] || {}; for (const k in styles[n]) pool[c][k] = (pool[c][k] || 0) + styles[n][k]; }
    const sub = {};
    for (const c in pool) { const best = Object.entries(pool[c]).sort((a, b) => b[1] - a[1])[0]; if (best) sub[c] = best[0]; }
    const shown = {};
    for (const n in counts) shown[n] = confidentSpelling(n, disp[n] || n, months);
    return { canon, shown, sub, months, counts, links: L };
  }

  // A type word on its own ("lunch", "Diner") names the type, not a place: it's never saved as a name.
  const isTypeWord = (x, types) => types.some((t) => { const a = normText(x).trim(), b = normText(t.name); return a === b || (a.length >= 5 && editDistance(a, b, 1) <= 1); });

  /* ---------- search over log entries ---------- */
  // index: [{ e, fields: [{ toks, w }] }] built by the page with describe(e) -> [{ text, w }]
  // fieldsOf(e) (optional) returns cached [{ toks, w }] for an entry, so an unchanged entry is never re-tokenised.
  function buildIndex(entries, describe, fieldsOf) {
    const idx = entries.map((e) => ({ e, fields: fieldsOf ? fieldsOf(e) : describe(e).map((f) => ({ toks: tokens(f.text), w: f.w })) }));
    // inverted index: word -> entries containing it; the vocabulary sorted, so a prefix is a binary search
    const inv = new Map();
    idx.forEach((x, i) => { for (const f of x.fields) for (const t of f.toks) { let l = inv.get(t); if (!l) inv.set(t, (l = [])); if (l[l.length - 1] !== i) l.push(i); } });
    idx.inv = inv;
    idx.vocab = [...inv.keys()].sort();
    return idx;
  }
  const lowerBound = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; };
  // vocabulary words that start with p
  function prefixWords(vocab, p) { const out = []; for (let i = lowerBound(vocab, p); i < vocab.length && vocab[i].startsWith(p); i++) out.push(vocab[i]); return out; }
  // Every query word must match some field word: exactly, as its start, or within the typo budget.
  // Typo matching is only for words the log doesn't contain: "soragan" finds Sorangan, but "dinner" never brings in "Diner".
  // With the inverted index only entries holding a matching word are scored (a keystroke costs words, not entries).
  function searchIndex(index, query) {
    const q = tokens(query);
    if (!q.length) return index.map((x) => ({ e: x.e, score: 0, hits: [] }));
    const vocab = index.vocab || [], inv = index.inv;
    const hasPrefix = (p) => (inv ? prefixWords(vocab, p).length > 0 : vocab.some((t) => t.startsWith(p)));
    const typoOk = q.map((qt) => qt.length >= 5 && !hasPrefix(qt));
    const joined = q.length > 1 ? q.join("") : "", joinedTypo = joined.length >= 5 && !hasPrefix(joined);
    // candidate entries for one query word
    const cands = (qt, ok, cap) => {
      const words = new Set(prefixWords(vocab, qt));
      if (ok) for (const t of vocab) { const m = Math.min(cap, typoBudget(Math.min(qt.length, t.length))); if (m && Math.abs(t.length - qt.length) <= m && editDistance(qt, t, m) <= m) words.add(t); }
      const set = new Set(); words.forEach((w) => inv.get(w).forEach((i) => set.add(i))); return set;
    };
    let pool = null;
    if (inv) {
      for (let qi = 0; qi < q.length; qi++) { const c = cands(q[qi], typoOk[qi], 2); pool = pool ? new Set([...pool].filter((i) => c.has(i))) : c; if (!pool.size) break; }
      if (joined) cands(joined, joinedTypo, 1).forEach((i) => pool.add(i));
    }
    const out = [];
    const scan = pool ? [...pool].sort((a, b) => a - b).map((i) => index[i]) : index;
    for (const x of scan) {
      let score = 0; const hits = []; let all = true;
      const scoreTok = (qt, ok, cap = 2) => { let best = 0, hit = null;
        for (const f of x.fields) for (const t of f.toks) {
          let s = 0;
          if (t === qt) s = 1;
          else if (t.startsWith(qt)) s = 0.8;
          else if (ok) { const m = Math.min(cap, typoBudget(Math.min(qt.length, t.length))); if (m && editDistance(qt, t, m) <= m) s = 0.5; }
          if (s * f.w > best) { best = s * f.w; hit = t; }
        }
        return [best, hit]; };
      for (let qi = 0; qi < q.length; qi++) {
        const [best, hit] = scoreTok(q[qi], typoOk[qi]);
        if (!best) { all = false; break; }
        score += best; hits.push(hit);
      }
      // words typed apart that the log writes as one ("Wing Spot" finds Wingspot)
      if (!all && joined) { const [best, hit] = scoreTok(joined, joinedTypo, 1); if (best) { all = true; score = best; hits.length = 0; hits.push(hit); } }
      if (all) out.push({ e: x.e, score, hits });
    }
    return out;
  }

  // One person "owns" a habit when they logged at least minN of the entries alone, at least `share` of all solo entries,
  // and at least half of everything (so a mostly shared habit never gets a name). "both" = shared.
  function majority(entries, minN = 3, share = 0.75) {
    if (entries.length < minN) return null;
    const c = {}; let solo = 0;
    entries.forEach((e) => { if (e.w && e.w !== "both") { c[e.w] = (c[e.w] || 0) + 1; solo++; } });
    const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
    if (!top || top[1] < minN || top[1] / solo < share || top[1] / entries.length < 0.5) return null;
    return { who: top[0], n: top[1], total: entries.length, shared: entries.filter((e) => e.w === "both").length };
  }

  /* ---------- month-over-month report ---------- */
  // The rules live in insights.js (docs/insights.md). This reads them over entries and groups.
  const I = root.ChangeInsights;
  // Two policies. F&B: everything the engine has. Other categories: no minimums (let them swing), and only a spend alert.
  const PROFILES = { fnb: I.POLICY, other: I.policy({ count: { minBase: 0 }, amount: { minBase: 0 }, alert: { count: null, amount: { minDelta: 0, ratioBase: 10 } } }) };
  const median = (xs) => { const s = xs.slice().sort((a, b) => a - b), n = s.length; return !n ? 0 : n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const stats = (list) => { const a = list.reduce((t, e) => t + cents(e.a), 0) / 100; return { n: list.length, a, avg: list.length ? a / list.length : 0 }; };
  const pctOf = (x, y) => (y ? (x - y) / y * 100 : null);
  // cur, prev: entry lists for the two months (already narrowed, e.g. to F&B); keys: groups to report; keyOf(e) -> group.
  // opts.partial: true for the month in progress (alerts against what the month before had reached by this point).
  function monthReport(cur, prev, keys, keyOf, opts = {}) {
    const P = opts.policy || PROFILES.fnb;
    const tot = (l) => l.reduce((t, e) => t + cents(e.a), 0) / 100;
    const totC = tot(cur), totP = tot(prev);
    const daysC = opts.daysCur ?? new Set(cur.map((e) => e.d)).size, daysP = opts.daysPrev ?? new Set(prev.map((e) => e.d)).size;
    const rows = keys.map((k) => {
      const c = stats(cur.filter((e) => keyOf(e) === k)), p = stats(prev.filter((e) => keyOf(e) === k));
      const shareC = totC ? c.a / totC * 100 : 0, shareP = totP ? p.a / totP * 100 : 0;
      const r = { key: k, c, p, shareC, shareP, dn: c.n - p.n, da: Math.round((c.a - p.a) * 100) / 100, dShare: shareC - shareP, dAvg: c.avg - p.avg, dAvgPct: pctOf(c.avg, p.avg),
        empty: !c.n && !p.n, isNew: !p.n && c.n > 0, gone: p.n > 0 && !c.n,
        visits: I.classifyCount(p.n, c.n, P), spend: I.classifyAmount(p.a, c.a, P), share: I.classifyShare(shareP, shareC, P), avg: I.classifyUnit(p.avg, c.avg, p.n, c.n, P) };
      r.alerts = (opts.partial
        ? [["visits", I.pace("count", p.n, c.n, daysP, daysC, P)], ["spend", I.pace("amount", p.a, c.a, daysP, daysC, P)]]
        : [["visits", I.alert("count", p.n, c.n, daysP, daysC, r.visits, P)], ["spend", I.alert("amount", p.a, c.a, daysP, daysC, r.spend, P)]]
      ).filter(([, a]) => a).map(([measure, a]) => ({ measure, ...a }));
      return r;
    });
    return { rows, totC, totP, daysC, daysP };
  }

  // Average per visit for each person (one group's entries, two months), for people with entries in either.
  const avgByPerson = (cur, prev, ids, P = PROFILES.fnb) => ids.map((id) => {
    const c = stats(cur.filter((e) => e.w === id)), p = stats(prev.filter((e) => e.w === id));
    return { id, c, p, avg: I.classifyUnit(p.avg, c.avg, p.n, c.n, P) };
  }).filter((x) => x.c.n || x.p.n);

  /* ---------- repeat visits ---------- */
  // Anything logged at least `min` times in a month, except "everyday" meals: a place (grouped by its usual spelling via
  // canon) or, for logs without a place, the item name, matched loosely like places (case, spacing, small typos).
  // Generic names that only repeat a type or group ("Bites", "Coffee", "Drinks") say nothing and are skipped.
  function repeatVisits(list, opts) {
    // groupOf (optional): a Repeat visits grouping lens, label -> { id, name } (see rvLookup). Applied after spelling
    // folding, so it only ever renames and merges rows; every visit still lands in exactly one row.
    const { keyOf, canon = (s) => s, generic = [], min = 2, exclude = ["f:everyday"], groupOf = null } = opts;
    const skip = new Set(generic.map((g) => normText(g).trim()));
    // an entry with a type and no name is just its type ("Bites"), whatever the type was called then: never an item
    const items = list.filter((e) => !exclude.includes(keyOf(e)) && !(e.t && !e.pl));
    // names are matched across every list given in opts.context (e.g. this month and last), so a spelling is stable month to month
    const unnamed = (opts.context || list).filter((e) => !exclude.includes(keyOf(e)) && !e.pl && !e.t && !skip.has(normText(e.n).trim()));
    const nameCounts = {}; unnamed.forEach((e) => { const n = e.n.trim(); nameCounts[n] = (nameCounts[n] || 0) + 1; });
    const nameCanon = clusterPlaces(Object.entries(nameCounts).map(([name, n]) => ({ name, n })), []);
    const out = {};
    items.forEach((e) => {
      let label, kind;
      if (e.pl) { label = canon(e.pl); kind = "place"; }
      else { const n = e.n.trim(); if (skip.has(normText(n).trim())) return; label = nameCanon[n] || n; kind = "item"; }
      let id = kind + ":" + normText(label), member = null;
      const g = groupOf ? groupOf(label, keyOf(e)) : null;
      if (g) { member = label; id = "group:" + g.id; label = g.name; kind = "group"; }
      const o = (out[id] = out[id] || { id, label, kind, list: [], a: 0, groups: {}, spell: new Set(), members: {} });
      o.list.push(e); o.a += cents(e.a); o.groups[keyOf(e)] = (o.groups[keyOf(e)] || 0) + 1; o.spell.add(e.pl || e.n.trim());
      if (member) { const k = rvKey(member); (o.members[k] = o.members[k] || { name: member, n: 0 }).n++; }
    });
    return Object.values(out).filter((o) => o.list.length >= min).map((o) => ({ ...o, n: o.list.length, a: o.a / 100, g: Object.entries(o.groups).sort((a, b) => b[1] - a[1])[0][0] }))
      .sort((a, b) => b.n - a.n || b.a - a.a);
  }

  /* ---------- Repeat visits groupings: several places or items counted as one row of that table ---------- */
  // A lens on Repeat visits only: entries, spellings, suggestions, search and totals never read it. Stored in settings as
  // two maps, so each group and each member merges on its own (two phones editing different groups never undo each other):
  //   rvGroups:  { [id]: { name, at } }
  //   rvMembers: { ["m:" + rvKey(name) + "|" + fnbGroup]: { g: groupId, name, k: fnbGroup, at } }
  // A member is one name as one F&B group: Kopi & Crumbs as Other drinks and as Coffee are two members, so each
  // can go to a different group. It is keyed by its matching key, so it sits in one group at most by construction.
  // A key with no "|group" (saved by an older version) stands for the name as every group; a member with its group wins over it.
  // Whatever is stored (any phone, any version, a hand edit) is cleaned on read: bad shapes dropped, sizes bounded,
  // members of a missing group ignored. Nothing here writes.
  const RV = { groups: 30, members: 60, name: 30, member: 60 };
  const RV_ID = /^[a-z0-9]{6,24}$/;
  const rvKey = (s) => normText(s).replace(/\s+/g, " ").trim();
  const rvName = (s, max) => (typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "");
  const isMap = (o) => !!o && typeof o === "object" && !Array.isArray(o);
  const byAt = (a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.k < b.k ? -1 : a.k > b.k ? 1 : 0);
  // "kopi and tarts|f:drinks" -> name key and F&B group (null: every group, an older key)
  const RV_FK = /^f:[a-z0-9_-]{1,24}$/;
  function rvSplit(raw) {
    const i = raw.lastIndexOf("|"), fk = i > 0 ? raw.slice(i + 1) : "";
    return RV_FK.test(fk) ? { nk: rvKey(raw.slice(0, i)).slice(0, RV.member * 2), fk } : { nk: rvKey(raw).slice(0, RV.member * 2), fk: null };
  }
  const rvMemberKey = (name, fk) => "m:" + rvKey(name) + "|" + fk;
  function rvGroups(settings) {
    const G = isMap(settings && settings.rvGroups) ? settings.rvGroups : {}, M = isMap(settings && settings.rvMembers) ? settings.rvMembers : {};
    const str = (v) => (typeof v === "string" ? v.slice(0, 40) : "");
    const groups = Object.keys(G).filter((id) => RV_ID.test(id) && !(id in {}) && isMap(G[id])).map((id) => ({ k: id, at: str(G[id].at), raw: G[id] })).sort(byAt)
      .slice(0, RV.groups).map(({ k, at, raw }) => ({ id: k, name: rvName(raw.name, RV.name) || "Group", at, members: [] }));
    const byId = new Map(groups.map((g) => [g.id, g])), seen = new Set();
    Object.keys(M).filter((k) => k.startsWith("m:") && k.length <= 2 + RV.member * 4 && isMap(M[k]))
      .map((k) => ({ k, at: str(M[k].at), raw: M[k] })).sort(byAt)
      .forEach(({ k, at, raw }) => {
        const g = typeof raw.g === "string" ? byId.get(raw.g) : null, { nk, fk } = rvSplit(k.slice(2)), key = nk + (fk ? "|" + fk : "");
        if (!g || !nk || seen.has(key) || g.members.length >= RV.members) return;
        seen.add(key);
        const name = rvName(raw.name, RV.member);
        g.members.push({ key, nk, k: fk, name: name && rvKey(name) === nk ? name : nk, at });
      });
    return groups;
  }
  // Repeat visits' lookup: a row's label (after spelling folding) -> its group, matched ignoring case, accents and spacing
  function rvLookup(groups) {
    const m = new Map();
    groups.forEach((g) => g.members.forEach((x) => { if (!m.has(x.key)) m.set(x.key, { id: g.id, name: g.name }); }));
    return (label, fk) => { const nk = rvKey(label); return (fk && m.get(nk + "|" + fk)) || m.get(nk) || null; };
  }

  /* ---------- little patterns: readings of behaviour, not more totals ---------- */
  // Each detector asks what a person reading the log would ask: whose place is this, what took over, what goes with what.
  // A reading carries the numbers that prove it, and a before/after when something changed. Thresholds are data.
  // Only F&B entries up to the day being read. Person readings need solo entries: a log where everything was "both"
  // says nothing about who prefers what, so nothing is read from that.
  const READINGS = { ownMin: 6, ownShare: 0.8, oursMin: 4, oursMonths: 3, leadMin: 3, riseMin: 8, riseX: 3, flingMin: 4, flingDays: 14, flingQuiet: 30,
    pairDays: 15, pairLift: 1.4, exploreMin: 15, exploreOnce: 0.6, leanMin: 15, leanCount: 5, leanX: 3, rhythmLast: 6, rhythmNow: 5, rhythmBefore: 0.5, rhythmMinBefore: 6, noteMin: 3, noteDays: 2, show: 12 };
  // list: F&B entries up to `today`; recentFrom: the first month (YYYY-MM) counted as "lately"; together: the shared person id
  function readings(list, opts) {
    const R = { ...READINGS, ...(opts.t || {}) }, { keyOf, canon, generic = [], today, recentFrom, together = "both", treat = [] } = opts;
    const day = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5, ym = (e) => e.d.slice(0, 7);
    const items = repeatVisits(list, { keyOf, canon, generic, min: 1, exclude: ["f:everyday", "f:unsorted"] });
    const months = [...new Set(list.map(ym))].sort(), recent = months.filter((m) => m >= recentFrom), before = months.filter((m) => m < recentFrom);
    const count = (l, f) => l.filter(f).length, out = [];
    const solo = (id) => id !== together;
    // whose: a place or item one person keeps to themselves
    items.forEach((o) => {
      const by = {}; o.list.forEach((e) => { by[e.w] = (by[e.w] || 0) + 1; });
      const [who, k] = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
      if (o.n >= R.ownMin && solo(who) && k / o.n >= R.ownShare) out.push({ kind: "own", who, label: o.label, g: o.g, n: o.n, k, shared: by[together] || 0, last: o.list.reduce((m, e) => (e.d > m ? e.d : m), "") });
      const ms = new Set(o.list.map(ym)).size;
      if (o.n >= R.oursMin && (by[together] || 0) === o.n && ms >= R.oursMonths) out.push({ kind: "ours", who: together, label: o.label, g: o.g, n: o.n, months: ms });
    });
    // the go-to changed: who leads a person's choices in a group, month by month
    const people = [...new Set(list.map((e) => e.w))];
    people.forEach((who) => [...new Set(items.map((o) => o.g))].forEach((g) => {
      const lead = months.map((m) => { const c = items.filter((o) => o.g === g).map((o) => ({ o, n: count(o.list, (e) => e.w === who && ym(e) === m) })).sort((a, b) => b.n - a.n);
        return c[0] && c[0].n >= R.leadMin && (!c[1] || c[0].n > c[1].n) ? { m, o: c[0].o, n: c[0].n } : null; }).filter(Boolean);
      if (lead.length < 3) return;
      const now = lead[lead.length - 1], run = []; for (let i = lead.length - 1; i >= 0 && lead[i].o === now.o; i--) run.unshift(lead[i]);
      const was = lead.slice(0, lead.length - run.length).filter((x) => x.o !== now.o);
      if (run.length < 2 || !was.length || run[0].m < recentFrom) return;
      const top = was.reduce((m, x) => { m[x.o.id] = m[x.o.id] || { o: x.o, ms: [], n: 0 }; m[x.o.id].ms.push(x.m); m[x.o.id].n += x.n; return m; }, {});
      const from = Object.values(top).sort((a, b) => b.n - a.n)[0];
      out.push({ kind: "switch", who, g, from: { label: from.o.label, months: from.ms, n: from.n }, to: { label: now.o.label, months: run.map((x) => x.m), n: run.reduce((t, x) => t + x.n, 0) } });
    }));
    // took off lately: a place or item far more often than before (or new, and already a regular)
    items.forEach((o) => {
      const r = count(o.list, (e) => ym(e) >= recentFrom), b = o.n - r;
      if (r < R.riseMin || !recent.length) return;
      const rate = r / recent.length, was = before.length ? b / before.length : 0;
      if (b === 0 || rate >= R.riseX * was) out.push({ kind: "rise", who: null, label: o.label, g: o.g, before: b, recent: r, first: o.list.reduce((m, e) => (e.d < m ? e.d : m), "9") });
    });
    // a fling: a burst, nothing before it, quiet ever since
    items.forEach((o) => {
      const ds = o.list.map((e) => e.d).sort(), n = ds.length;
      if (n < R.flingMin || day(ds[n - 1]) - day(ds[0]) > R.flingDays || day(today) - day(ds[n - 1]) < R.flingQuiet) return;
      out.push({ kind: "fling", who: null, label: o.label, g: o.g, n, days: day(ds[n - 1]) - day(ds[0]) + 1, from: ds[0], to: ds[n - 1] });
    });
    // what goes with what: a treat on the days there's a dinner out, against other days
    const days = {}; list.forEach((e) => { (days[e.d] = days[e.d] || []).push(e); });
    const out1 = Object.keys(days).filter((d) => days[d].some((e) => keyOf(e) === "f:restaurant" && e.t === "dinner")), rest = Object.keys(days).filter((d) => !out1.includes(d));
    const hasTreat = (d) => days[d].some((e) => treat.includes(keyOf(e)));
    if (out1.length >= R.pairDays && rest.length >= R.pairDays) {
      const a = count(out1, hasTreat), b = count(rest, hasTreat);
      if (b && (a / out1.length) / (b / rest.length) >= R.pairLift) out.push({ kind: "pair", who: null, a, A: out1.length, b, B: rest.length });
    }
    // explorers at meals, regulars at small stops
    const meals = items.filter((o) => o.g === "f:restaurant"), visits = meals.reduce((t, o) => t + o.n, 0), once = count(meals, (o) => o.n === 1);
    if (visits >= R.exploreMin && once / meals.length >= R.exploreOnce) out.push({ kind: "explore", who: null, once, places: meals.length, loyal: items.filter((o) => o.g !== "f:restaurant").slice(0, 3).map((o) => ({ label: o.label, n: o.n, g: o.g })) });
    // leanings: what one person's own picks run to, against the other's, lately (where both log on their own)
    const mine = (who) => list.filter((e) => e.w === who && ym(e) >= recentFrom);
    const soloPeople = people.filter((w) => solo(w) && mine(w).length >= R.leanMin);
    if (soloPeople.length >= 2) soloPeople.forEach((who) => {
      const me = mine(who), them = soloPeople.filter((w) => w !== who).flatMap(mine);
      const best = [...new Set(me.map(keyOf))].filter((g) => !["f:everyday", "f:restaurant", "f:unsorted"].includes(g)).map((g) => { const k = count(me, (e) => keyOf(e) === g), j = count(them, (e) => keyOf(e) === g);
        return { g, k, j, x: (k / me.length) / ((j || 0.5) / them.length) }; }).filter((v) => v.k >= R.leanCount && v.x >= R.leanX).sort((a, b) => b.x - a.x)[0];
      if (best) out.push({ kind: "lean", who, g: best.g, k: best.k, K: me.length, j: best.j, J: them.length });
    });
    // a weekday that became a dinner-out night
    for (let wd = 0; wd < 7; wd++) {
      const ds = Object.keys(days).filter((d) => new Date(d + "T00:00").getDay() === wd).sort(), isOut = (d) => out1.includes(d);
      const last = ds.slice(-R.rhythmLast), prev = ds.slice(0, -R.rhythmLast);
      if (last.length < R.rhythmLast || prev.length < R.rhythmMinBefore) continue;
      const k = count(last, isOut), k0 = count(prev, isOut);
      if (k >= R.rhythmNow && k0 / prev.length <= R.rhythmBefore) out.push({ kind: "rhythm", who: null, wd, k, n: last.length, k0, n0: prev.length, since: last[0] });
    }
    // one reading per place or item (the most telling), shifts first, then who and what, then the general picture
    // noted: a note (remarks) written 3+ times on 2+ days. Spellings and capitals fold (normText), and a short note
    // also counts inside a longer one ("Pasir Ris" in "Pasir Ris sport hall"); type and group names aren't notes
    {
      const gen = new Set(generic.map((g) => words(g))), notes = list.filter((e) => e.d <= today && typeof e.rm === "string")
        .map((e) => ({ e, k: words(e.rm) })).filter((x) => x.k.length >= 2 && !gen.has(x.k));
      const found = [...new Set(notes.map((x) => x.k))].map((k) => {
        const mem = notes.filter((x) => x.k === k || x.k.startsWith(k + " ")), days = new Set(mem.map((x) => x.e.d)).size;
        return { k, mem, n: mem.length, days };
      }).filter((f) => f.n >= R.noteMin && f.days >= R.noteDays);
      found.filter((f) => !found.some((o) => o !== f && f.k.startsWith(o.k + " "))).forEach((f) => {
        const forms = {}; f.mem.filter((x) => x.k === f.k).forEach((x) => { const s = x.e.rm.trim(); forms[s] = (forms[s] || 0) + 1; });
        const nice = (s) => (/^[A-Z]/.test(s) ? 1 : 0) + (s !== s.toUpperCase() ? 1 : 0); // "Pasir Ris" before "pasir ris" or "PASIR RIS"
        const label = Object.keys(forms).sort((a, b) => forms[b] - forms[a] || nice(b) - nice(a))[0];
        const tally = (fn) => { const m = {}; f.mem.forEach((x) => { const v = fn(x.e); m[v] = (m[v] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1])[0]; };
        const [g, gk] = tally(keyOf), [w, wk] = tally((e) => e.w);
        out.push({ kind: "noted", label, n: f.n, days: f.days, g, gk, who: solo(w) && wk / f.n >= R.ownShare ? w : undefined, last: f.mem.reduce((m, x) => (x.e.d > m ? x.e.d : m), "") });
      });
    }
    const ORDER = ["switch", "rhythm", "rise", "fling", "own", "lean", "ours", "pair", "explore", "noted"], seen = new Set(), kept = [];
    out.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (b.n || b.recent || 0) - (a.n || a.recent || 0)).forEach((r) => {
      const keys = [r.label, r.to && r.to.label, r.from && r.from.label].filter(Boolean);
      if (keys.some((k) => seen.has(k)) || kept.filter((x) => x.kind === r.kind).length >= (r.kind === "own" || r.kind === "lean" || r.kind === "noted" ? 2 : 1)) return;
      keys.forEach((k) => seen.add(k)); kept.push(r);
    });
    return kept.slice(0, R.show);
  }

  /* ---------- sync: per-entry changes merged into the latest copy of a document (v8) ---------- */
  // Month documents keep their shape ({ entries: [...] }) so any page version can read them; v8 adds per entry:
  //   u  (ISO time of the last change), by (who: the viewer's opaque id), o (order within the day)
  // and per document: deleted (entries removed in the last 30 days, for "Recently deleted"), schema 46.
  // A device never writes its whole view of a month: it records changes (put an entry / delete an id), then, holding a
  // short lease on the document, reads the latest copy, applies its changes and writes that back.
  const SCHEMA = 46;
  const KEEP_DELETED_DAYS = 30;
  const byDayOrder = (a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.o ?? 0) - (b.o ?? 0));
  // Give entries without an order key one from their position, so a day's order survives (older page versions omit o).
  function withOrder(list) {
    const seen = {};
    return (list || []).map((e) => {
      const k = e.d; seen[k] = (seen[k] || 0) + 1;
      return typeof e.o === "number" ? e : { ...e, o: seen[k] };
    });
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // What changed between two views of one month: entries to write, ids to delete.
  function diffEntries(base, cur) {
    const b = new Map((base || []).map((e) => [e.id, e])), c = new Map((cur || []).map((e) => [e.id, e]));
    const put = [], del = [];
    c.forEach((e, id) => { if (!b.has(id) || !same(b.get(id), e)) put.push(e); });
    b.forEach((e, id) => { if (!c.has(id)) del.push(id); });
    return { put, del };
  }
  // ops: { put: { id: entry }, del: { id: tombstone | { moved: true } } } — later ops replace earlier ones per id.
  function mergeOps(into, add) {
    const out = { put: { ...(into && into.put) }, del: { ...(into && into.del) } };
    for (const id in add.put || {}) { out.put[id] = add.put[id]; delete out.del[id]; }
    for (const id in add.del || {}) { out.del[id] = add.del[id]; delete out.put[id]; }
    return out;
  }
  // The latest document with these changes applied. now: ISO time (prunes deleted entries older than 30 days).
  function applyMonthOps(doc, ops, now) {
    const entries = new Map(((doc && doc.entries) || []).map((e) => [e.id, e]));
    const deleted = new Map(((doc && doc.deleted) || []).map((e) => [e.id, e]));
    for (const id in ops.put || {}) { entries.set(id, ops.put[id]); deleted.delete(id); }
    for (const id in ops.del || {}) {
      const t = ops.del[id], had = entries.get(id);
      entries.delete(id);
      // a move to another month leaves no trace here; a real delete keeps the entry for 30 days so it can be restored
      if (t.moved) deleted.delete(id); // it lives in another month now: not deleted here (an edit after the other phone's delete)
      else if (had || t.entry) deleted.set(id, { ...(had || t.entry), del: t.u || now, delBy: t.by || null });
    }
    const cutoff = now ? new Date(Date.parse(now) - KEEP_DELETED_DAYS * 864e5).toISOString() : "";
    // live again (restored on another phone) means it's not deleted any more
    const keptDeleted = [...deleted.values()].filter((e) => !entries.has(e.id) && (!cutoff || (e.del || "") >= cutoff));
    const out = { ...(doc || {}), entries: withOrder([...entries.values()]).sort(byDayOrder), schema: Math.max(SCHEMA, (doc && doc.schema) || 0) };
    if (keptDeleted.length) out.deleted = keptDeleted; else delete out.deleted;
    return out;
  }
  // A week's days as one range with the month once ("Mon 23 – Mon 30 Nov"); days missing in between go in brackets,
  // in runs ("2–4"), as blocked or "not in this week" (isBlk: is that day blocked)
  function weekRangeLabel(days, isBlk = () => false) {
    const DW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const ds = [...new Set(days || [])].sort(); if (!ds.length) return "";
    const p = (d) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)));
    const next = (d) => { const x = p(d); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
    const f = (d, m) => { const x = p(d); return `${DW[x.getUTCDay()]} ${x.getUTCDate()}${m ? " " + MO[x.getUTCMonth()] : ""}`; };
    const a = ds[0], b = ds[ds.length - 1], one = a.slice(0, 7) === b.slice(0, 7);
    if (ds.length === 1) return f(a, true);
    const lab = `${f(a, !one)} – ${f(b, true)}`, have = new Set(ds), miss = [];
    for (let d = next(a); d < b; d = next(d)) if (!have.has(d)) miss.push(d);
    if (!miss.length) return lab;
    const n = (d) => `${+d.slice(8, 10)}${one ? "" : " " + MO[+d.slice(5, 7) - 1]}`;
    const runs = (list) => { const out = []; list.forEach((d) => { const r = out[out.length - 1]; if (r && next(r[1]) === d) r[1] = d; else out.push([d, d]); });
      return out.map(([x, y]) => (x === y ? n(x) : `${one || x.slice(0, 7) === y.slice(0, 7) ? +x.slice(8, 10) : n(x)}–${n(y)}`)).join(", "); };
    const bl = miss.filter((d) => isBlk(d)), other = miss.filter((d) => !isBlk(d)), parts = [];
    if (bl.length) parts.push(`${runs(bl)} blocked`);
    if (other.length) parts.push(`${runs(other)} not in this week`);
    return `${lab} (${parts.join("; ")})`;
  }
  // Edits in ops that land on an entry the other phone deleted (the edit wins and is kept; the page says so).
  // skip: ids this phone is restoring on purpose (Undo, Recently deleted).
  function revivedIds(doc, ops, skip) {
    if (!doc) return [];
    const live = new Set((doc.entries || []).map((e) => e.id)), gone = new Set((doc.deleted || []).map((e) => e.id));
    return Object.keys((ops && ops.put) || {}).filter((id) => gone.has(id) && !live.has(id) && !(skip && skip.has(id)));
  }
  // Backup: one copy a day of every document, as it was at the end of the day before ("day" = that day).
  // Ids: "<day>~months~<ym>", "<day>~config~settings|weeks", "undo~..." (before a restore), and "meta".
  const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
  const prevDay = (day) => { const [y, m, d] = day.split("-").map(Number), t = new Date(Date.UTC(y, m - 1, d - 1)); return t.toISOString().slice(0, 10); };
  // after today: a wrong clock
  const backupDue = (meta, today) => { const want = prevDay(today); return !meta || !ISO_DAY.test(meta.day || "") || meta.day < want || meta.day > today ? want : null; };
  const backupId = (day, path) => day + "~" + path.replace("/", "~");
  function backupPath(id) {
    const m = /^(\d{4}-\d{2}-\d{2}|undo)~(months~\d{4}-\d{2}|config~settings|config~weeks)$/.exec(id || "");
    return m ? { day: m[1], path: m[2].replace("~", "/") } : null;
  }
  // the older days' copies. Never an Undo: the other phone may have restored in the meantime
  const backupPrune = (ids, keepDay) => ids.filter((id) => ISO_DAY.test(id.split("~")[0]) && !id.startsWith(keepDay + "~"));
  // An entry found in two months (a move whose second write never landed) counts once: in the month its date says.
  function dedupeMonths(months) {
    const where = {};
    for (const ym in months) for (const e of months[ym]) (where[e.id] = where[e.id] || []).push(ym);
    const drop = {};
    for (const id in where) {
      if (where[id].length < 2) continue;
      const own = where[id].filter((ym) => months[ym].find((e) => e.id === id).d.slice(0, 7) === ym);
      const keep = own.length ? own.sort((a, b) => ((months[b].find((e) => e.id === id).u || "") > (months[a].find((e) => e.id === id).u || "") ? 1 : -1))[0] : where[id][0];
      where[id].forEach((ym) => { if (ym !== keep) (drop[ym] = drop[ym] || new Set()).add(id); });
    }
    if (!Object.keys(drop).length) return { months, dropped: 0 };
    const out = { ...months }; let dropped = 0;
    for (const ym in drop) { out[ym] = months[ym].filter((e) => !drop[ym].has(e.id)); dropped += drop[ym].size; }
    return { months: out, dropped };
  }
  // Settings: changes are per top-level key, except budgets, which change per month, so two phones editing different
  // things never undo each other. ops: { set: { key: value }, budgets: { ym: amount | null } }
  // Map-shaped keys change per item too (ops.maps: { key: { id: value | null } }), like budgets per month.
  const MAP_KEYS = ["rvGroups", "rvMembers"];
  const safeId = (k) => typeof k === "string" && k.length <= 260 && k !== "__proto__" && k !== "constructor" && k !== "prototype";
  function diffSettings(base, cur) {
    const set = {}, budgets = {}, maps = {};
    const keys = new Set([...Object.keys(base || {}), ...Object.keys(cur || {})]);
    keys.forEach((k) => {
      if (k === "budgets") {
        const b = (base && base.budgets) || {}, c = (cur && cur.budgets) || {};
        new Set([...Object.keys(b), ...Object.keys(c)]).forEach((ym) => { if (b[ym] !== c[ym]) budgets[ym] = ym in c ? c[ym] : null; });
      } else if (MAP_KEYS.includes(k)) {
        const b = isMap(base && base[k]) ? base[k] : {}, c = isMap(cur && cur[k]) ? cur[k] : {}, ch = {};
        new Set([...Object.keys(b), ...Object.keys(c)]).forEach((id) => { if (!same(b[id], c[id])) ch[id] = Object.prototype.hasOwnProperty.call(c, id) ? c[id] : null; });
        if (Object.keys(ch).length) maps[k] = ch;
      } else if (!same(base && base[k], cur && cur[k])) set[k] = cur ? cur[k] : undefined;
    });
    return { set, budgets, maps };
  }
  function mergeSettingsOps(into, add) {
    const maps = { ...((into && into.maps) || {}) };
    for (const k in add.maps || {}) maps[k] = { ...(maps[k] || {}), ...add.maps[k] };
    return { set: { ...(into && into.set), ...add.set }, budgets: { ...(into && into.budgets), ...add.budgets }, maps };
  }
  // What's waiting in one document's queue. Every kind of change is in OPS or in maps, so none can be left out of the
  // count, or cleared before it's written.
  const OPS = ["put", "del", "set", "budgets"], keysIn = (o) => Object.keys(o || {});
  function opsCount(ops) {
    const o = ops || {};
    return OPS.reduce((t, sec) => t + keysIn(o[sec]).length, 0) + keysIn(o.maps).reduce((t, k) => t + keysIn(o.maps[k]).length, 0);
  }
  // the queue once `sent` has been written: exactly that goes, anything changed meanwhile stays; null when nothing is left
  function opsLeft(cur, sent) {
    const rest = (c, s) => Object.fromEntries(keysIn(c).filter((k) => !same(c[k], s && s[k])).map((k) => [k, c[k]])), out = { ...cur }, was = sent || {};
    OPS.forEach((sec) => { if (cur[sec]) out[sec] = rest(cur[sec], was[sec]); });
    if (cur.maps) {
      out.maps = {};
      keysIn(cur.maps).forEach((k) => { const m = rest(cur.maps[k], was.maps && was.maps[k]); if (keysIn(m).length) out.maps[k] = m; });
    }
    return opsCount(out) ? out : null;
  }
  function applySettingsOps(doc, ops) {
    const out = { ...(doc || {}) };
    for (const k in ops.set || {}) { if (ops.set[k] === undefined) delete out[k]; else out[k] = ops.set[k]; }
    for (const k in ops.maps || {}) {
      if (!MAP_KEYS.includes(k) || !isMap(ops.maps[k])) continue;
      const m = { ...(isMap(out[k]) ? out[k] : {}) };
      for (const id of Object.keys(ops.maps[k])) { if (!safeId(id)) continue; if (ops.maps[k][id] === null) delete m[id]; else m[id] = ops.maps[k][id]; }
      out[k] = m;
    }
    if (Object.keys(ops.budgets || {}).length) {
      out.budgets = { ...(out.budgets || {}) };
      for (const ym in ops.budgets) { if (ops.budgets[ym] === null) delete out.budgets[ym]; else out.budgets[ym] = ops.budgets[ym]; }
    }
    return out;
  }
  // Weeks: per week id. ops: { put: { id: week }, del: { id: true } }
  function applyWeekOps(doc, ops) {
    const m = new Map(((doc && doc.list) || []).map((w) => [w.id, w]));
    for (const id in ops.put || {}) m.set(id, ops.put[id]);
    for (const id in ops.del || {}) m.delete(id);
    return { ...(doc || {}), list: [...m.values()] };
  }

  /* ---------- weeks: order is always by date, never by a week's name (names are free text) ---------- */
  const sortedDays = (w) => w.days.slice().sort();
  const weeksOfMonth = (weeks, ym, exceptId) => weeks.filter((w) => w.id !== exceptId && w.days.some((d) => d.startsWith(ym)))
    .sort((a, b) => (sortedDays(a)[0] < sortedDays(b)[0] ? -1 : 1));
  // Why day d can't join this week (null: it can). "order": it would sit past a neighbouring week's dates.
  function weekDayProblem(weeks, draft, d, ym) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return "invalid";
    if (!d.startsWith(ym)) return "month";
    if (draft.days.includes(d)) return "already";
    const others = weeks.filter((w) => w.id !== draft.id).flatMap((w) => w.days);
    if (others.includes(d)) return "taken";
    // never inside another week's span, even in a gap it left on purpose: weeks don't interleave
    if (weeks.some((w) => { if (w.id === draft.id || !w.days.length) return false; const x = sortedDays(w); return x[0] < d && d < x[x.length - 1]; })) return "order";
    if (draft.days.length) {
      const own = sortedDays(draft), before = others.filter((x) => x < own[0]).sort().pop(), after = others.filter((x) => x > own[own.length - 1]).sort()[0];
      if ((before && d < before) || (after && d > after)) return "order";
    }
    return null;
  }
  // Only a week's first or last date can pass to the week beside it, in the same month, and a week keeps at least one date.
  function weekMove(weeks, draft, d) {
    const own = sortedDays(draft);
    if (own.length < 2 || !own.includes(d)) return null;
    const others = weeksOfMonth(weeks, d.slice(0, 7), draft.id);
    if (d === own[own.length - 1]) { const to = others.find((w) => sortedDays(w)[0] > d); if (to) return { dir: "next", to }; }
    if (d === own[0]) { const to = others.slice().reverse().find((w) => sortedDays(w).pop() < d); if (to) return { dir: "prev", to }; }
    return null;
  }
  // The week a loose day belongs beside, in its month: the one spanning it, else the one before, else the one after.
  function weekForDay(weeks, d) {
    const ws = weeksOfMonth(weeks, d.slice(0, 7));
    return ws.find((w) => { const x = sortedDays(w); return x[0] < d && d < x[x.length - 1]; })
      || ws.slice().reverse().find((w) => sortedDays(w).pop() < d) || ws.find((w) => sortedDays(w)[0] > d) || null;
  }
  // Save merges three ways: what this sheet changed (from the dates it opened with) onto the week as it is now, so a date
  // the other phone moved away meanwhile doesn't come back.
  const weekRebase = (origDays, draftDays, savedDays) => [...new Set([...savedDays.filter((d) => origDays.includes(d) ? draftDays.includes(d) : true), ...draftDays.filter((d) => !origDays.includes(d))])].sort();
  // Dates that are in more than one week (two phones can each save one offline).
  const weekOverlaps = (weeks) => { const seen = new Set(), dup = new Set(); weeks.forEach((w) => w.days.forEach((d) => { if (seen.has(d)) dup.add(d); seen.add(d); })); return [...dup].sort(); };
  // Checked again on Save (another phone may have changed the weeks): the first new date that no longer fits, or null.
  function weekProblem(weeks, draft, origDays, ym) {
    for (const d of draft.days.filter((x) => !origDays.includes(x))) {
      const code = weekDayProblem(weeks, { ...draft, days: draft.days.filter((x) => x !== d) }, d, ym);
      if (code) return { d, code };
    }
    return null;
  }

  root.LedgerCore = { weekDayProblem, weekMove, weekForDay, weekProblem, weekRebase, weekOverlaps, weeksOfMonth, r2, cents, esc, DEFAULT_TYPES, DRINK_STYLES, DERIVED, GROUP_COLOR, normTypes, typeOf, groupKey, groups, entryName, totalsByGroup, calc,
    readings, READINGS, normText, tokens, editDistance, typoBudget, placeKey, placeParts, placeRelation, samePlace, suggestPlace, placeLinks, clusterPlaces, confidentSpelling, placeIndex, isTypeWord, buildIndex, searchIndex, majority, PROFILES, monthReport, avgByPerson, repeatVisits, median, RV, rvKey, rvName, rvSplit, rvMemberKey, rvGroups, rvLookup, MAP_KEYS,
    SCHEMA, byDayOrder, withOrder, diffEntries, mergeOps, applyMonthOps, dedupeMonths, weekRangeLabel, revivedIds, prevDay, backupDue, backupId, backupPath, backupPrune, diffSettings, mergeSettingsOps, applySettingsOps, opsCount, opsLeft, applyWeekOps };
  if (typeof module !== "undefined") module.exports = root.LedgerCore;
})(typeof window !== "undefined" ? window : globalThis);
