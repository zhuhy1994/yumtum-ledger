/* Builds the test data: .audit/db-seed.json and .audit/seed-*.json   (node .audit/make-seeds.mjs [out-folder])
   Everything in it is invented: the two people (Alex and Sam), the places, dates, amounts, notes, vouchers, budget and
   blocked dates. It reads no other data file. One made-up ledger (June to 12 November 2026) is generated from a fixed
   random seed, so every run writes the same files, and each seed file is that ledger as it stood on some day.
   The scenario seeds (seed-scen-*.json) are built from seed-live.json afterwards: node tests/oracle-seeds.js.
   Every place is made up too; Singapore areas are picked at random as notes.
   Change something here, and the suites that check worked-out figures (e2e, v115 to v125) need their figures updated. */
import { createRequire } from "module";
import { writeFileSync } from "fs";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";
const HERE = dirname(fileURLToPath(import.meta.url)), OUT = process.argv[2] ? resolve(process.argv[2]) : HERE;
const require = createRequire(import.meta.url);
require("../insights.js"); // core.js needs it loaded first
const C = require("../core.js");

let state = 2179; // any number works; changing it changes every figure below
const rnd = () => { state = (state + 0x6D2B79F5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const price = (lo, hi) => { const v = lo + rnd() * (hi - lo); return rnd() < 0.2 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100; };
const pad = (n) => String(n).padStart(2, "0"), clone = (v) => JSON.parse(JSON.stringify(v));
const range = (ym, a, b) => Array.from({ length: b - a + 1 }, (_, i) => `${ym}-${pad(a + i)}`);

/* ---------- calendar: weeks, and two blocked ranges ---------- */
const TRIP = { from: "2026-07-18", to: "2026-07-22" };       // a short trip: entries allowed on the first and last day
const AWAY = { from: "2026-09-15", to: "2026-09-22" };       // a long one: nothing on any of its days
let wn = 0;
const week = (name, ...parts) => ({ id: "week" + pad(++wn), name, days: parts.flat() });
const WEEKS = [
  week("June Week 1", range("2026-06", 1, 7)), week("June Week 2", range("2026-06", 8, 14)), week("June Week 3", range("2026-06", 15, 21)),
  week("June Week 4", range("2026-06", 22, 28)), week("June Week 5", range("2026-06", 29, 30)),
  week("July Week 1", range("2026-07", 1, 5)), week("July Week 2", range("2026-07", 6, 12)), week("July Week 3", range("2026-07", 13, 18)),
  week("July Week 4", range("2026-07", 22, 26)), week("July Week 5", range("2026-07", 27, 31)),
  week("August Week 1", range("2026-08", 1, 2)), week("August Week 2", range("2026-08", 3, 9)), week("August Week 3", range("2026-08", 10, 16)),
  week("August Week 4", range("2026-08", 17, 23)), week("August Week 5", range("2026-08", 24, 31)),
  week("September Week 1", range("2026-09", 1, 6)), week("September Week 2", range("2026-09", 7, 13)),
  week("September Week 3 & 4", range("2026-09", 14, 14), range("2026-09", 23, 27)), week("September Week 5", range("2026-09", 28, 30)),
  week("October Week 1", range("2026-10", 1, 4)), week("October Week 2", range("2026-10", 5, 11)), week("October Week 3", range("2026-10", 12, 18)),
  week("October Week 4", range("2026-10", 19, 25)), week("October Week 5", range("2026-10", 26, 31)),
  week("November Week 1", range("2026-11", 1, 8)), week("November Week 2", range("2026-11", 9, 15)),
];
const wk = (name) => WEEKS.find((w) => w.name === name);

/* ---------- settings ---------- */
const ALEX = "u_alex_sample_0000000000", SAM = "u_sam_sample_00000000000";
const V = { mall: "vmall0000000001", groc: "vgroc0000000002", dine: "vdine0000000003" };
const SETTINGS = {
  budgets: { "2026-06": 1600, "2026-08": 1600, "2026-10": 1600 },
  categories: [
    { color: "c6", excluded: false, id: "fnb", name: "F&B", weekly: false }, { color: "c2", excluded: false, id: "grocery", name: "Supermarket", weekly: true },
    { color: "c3", excluded: true, id: "social", name: "Friends", weekly: true }, { color: "c4", excluded: true, id: "travel", name: "Travel", weekly: false },
    { color: "c5", excluded: true, id: "other", name: "Other", weekly: false }],
  people: [{ id: "both", name: "Both" }, { id: "alex", name: "Alex" }, { id: "sam", name: "Sam" }],
  vouchers: [
    { created: "2026-06-01", id: V.mall, name: "Mall voucher", total: 230, spent: [{ a: 24.5, d: "2026-08-15", id: "xspent01", note: "Used outside the log" }] },
    { created: "2026-06-01", id: V.groc, name: "Grocery voucher", total: 140, spent: [{ a: 35, d: "2026-07-25", id: "xspent02", note: "Used outside the log" }, { a: 15.2, d: "2026-09-05", id: "xspent03", note: "Used outside the log" }] },
    { created: "2026-03-01", id: V.dine, name: "Dining card", total: 90, spent: [{ a: 18, d: "2026-06-13", id: "xspent04", note: "Used outside the log" }] }],
};

/* ---------- places ---------- */
// every place is invented. Areas are random Singapore neighbourhoods.
const AREAS = ["Toa Payoh", "Bedok", "Clementi", "Jurong East", "Punggol", "Pasir Ris", "Queenstown", "Woodlands", "Kallang", "Katong"];
const DINNERS = ["Satay Harbour", "Lotus Claypot", "Nonya Nook", "Golden Ladle Zi Char", "Laksa Lane", "Curry Compass", "Dumpling Dock", "Pho Pavilion", "Ramen Rooftop", "Kimchi Court",
  "Taco Terrace", "Pasta Pier", "Rendang Room", "Tofu Theatre", "Pepper Crab Shack", "Noodle Notebook", "Grill Garden", "Dan Wok Farm", "Anchor Grill", "Gecko Sushi", "Sizzle Yard", "Pizza Loft", "Nutmeg's", "Shake Shed",
  "Acorn Ramen", "Copper Jade", "Soup Spoon Studio", "Teppan Terrace", "Banana Leaf Bistro", "Mee Siam Social", "Oyster Omelette House", "Biryani Boulevard"];
const LUNCHES = ["Kaya Den", "Kaya Den", "Sandwich Bay", "Greens & Grains", "Fishball Union", "Bento Block"];

/* ---------- the ledger ---------- */
const entries = [], TYPES = C.DEFAULT_TYPES;
let seq = 0;
const put = (d, e) => { const x = { id: "syn" + (++seq).toString(36).padStart(4, "0"), d, vt: null, w: "both", ...e }; if (x.c === "fnb") x.n = C.entryName(x.t, x.pl, x.sub, TYPES); entries.push(x); return x; };
const fnb = (d, t, a, o = {}) => put(d, { c: "fnb", t, a, ...o });
const has = (d, t) => entries.some((e) => e.d === d && e.t === t);
const freeDay = (days, t) => { const open = days.filter((d) => !has(d, t)); return pick(open.length ? open : days); };
const groupOf = (e) => (["breakfast", "brunch", "lunch", "dinner"].includes(e.t) ? (e.pl ? "rest" : "every") : e.t === "drinks" ? ({ coffee: "coffee", tea: "tea" }[e.sub] || "drinks") : e.t);

// how many visits each group gets in each month, and what a named meal costs
const PLAN = {
  "2026-06": { days: range("2026-06", 1, 30), every: 58, rest: 22, coffee: 9, tea: 9, drinks: 8, bakery: 6, desserts: 5, bites: 8, rp: [16, 34], sam: 2 },
  "2026-07": { days: range("2026-07", 1, 31).filter((d) => !(d > TRIP.from && d < TRIP.to)), every: 60, rest: 10, coffee: 11, tea: 8, drinks: 10, bakery: 7, desserts: 5, bites: 8, rp: [12, 27], sam: 11 },
  "2026-08": { days: range("2026-08", 1, 31), every: 62, rest: 14, coffee: 10, tea: 9, drinks: 9, bakery: 7, desserts: 6, bites: 9, rp: [12, 30], sam: 12 },
  "2026-09": { days: range("2026-09", 1, 30).filter((d) => d < AWAY.from || d > AWAY.to), every: 44, rest: 12, coffee: 8, tea: 5, drinks: 3, bakery: 5, desserts: 2, bites: 6, rp: [9, 19], sam: 9 },
  "2026-10": { days: range("2026-10", 1, 31), every: 63, rest: 21, coffee: 12, tea: 13, drinks: 11, bakery: 8, desserts: 6, bites: 9, rp: [15, 33], sam: 12 },
  "2026-11": { days: range("2026-11", 1, 12), every: 24, rest: 7, coffee: 6, tea: 5, drinks: 5, bakery: 4, desserts: 2, bites: 5, rp: [13, 28], sam: 5 },
};
// what each month's smaller stops are, most telling first; the rest of a group's visits fill from the last list
const COFFEE = (ym) => { const alex = { w: "alex" }, old = ["Lantern Coffee", alex], now = ["Flint Coffee", alex], both = [["Explore Coffee"], ["Kopi & Crumbs"], ["Flint Coffee"], ["Lantern Coffee"]];
  const lead = { "2026-06": [old, old, old, old], "2026-07": [old, old, old], "2026-08": [old, old, old, old, now], "2026-09": [now, now, now, now], "2026-10": [now, now, now, now, now, now, old], "2026-11": [now, now] }[ym];
  return [...lead, ...both, ...both, ...both]; };
const TEA = [["Gilt Cha"], ["ClayMade", { w: "sam" }], ["Gilt Cha", { w: "sam" }], ["Catch A Cup"], ["OatHouse"], ["Bubble tea"], ["Gilt Cha"], ["Otter Sugar"], ["Leaf & Lychee"], ["OatHouse", { w: "sam" }], ["ClayMade"], ["Gilt Cha"], ["Bubble tea"]];
const DRINKS = [["Kopi & Crumbs"], ["Barley water", { w: "sam" }], ["Citrus Press"], ["Jellybean"], ["Kopi & Crumbs"], ["Citrus Press", { w: "alex" }], ["Barley water"], ["Jellybean"], ["Citrus Press"], ["", {}], ["Jellybean"]];
const BAKERY = [["Bun Parade"], ["Bun"], ["Bun Parade"], ["Bako"], ["Oven Lane"], ["Bun Parade"], ["Custard tart"], ["Bun"]];
const DESSERTS = [["Frozen yogurt"], ["Mango sago"], ["Frozen yogurt"], ["Soft serve", { w: "sam" }], ["Ice kacang"], ["Frozen yogurt"]];
const BITES = [["Pancake"], ["Pancake"], ["Curry puff"], ["Pancake"], ["Satay sticks"], ["Pancake", { w: "alex" }], ["Curry puff"], ["", {}], ["Pancake"]];

// fixed entries: ones a test looks for by name, date or amount
const PINS = {
  "2026-06": () => {
    fnb("2026-06-09", "bakery", 4.3, { pl: "Bun Parade" }); fnb("2026-06-11", "bakery", 5.6, { pl: "Custard tarts", rm: "Oven Lane" });
    fnb("2026-06-05", "breakfast", 7.9, { pl: "MOA Burger", w: "alex", rm: "After gym" }); fnb("2026-06-17", "breakfast", 8.4, { pl: "MOA Burger", w: "alex" });
    fnb("2026-06-06", "breakfast", 9.2, { pl: "Kopi & Crumbs" }); fnb("2026-06-14", "brunch", 14.6, { pl: "Kopi & Crumbs" }); fnb("2026-06-23", "breakfast", 8.8, { pl: "Kopi & Crumbs" });
    fnb("2026-06-12", "desserts", 6.1, { pl: "Sorbet cup", w: "sam" }); fnb("2026-06-20", "dinner", 17.4, { rm: "5 pax" });
    fnb("2026-06-10", "lunch", 8.6, { pl: "Kaya Den" }); fnb("2026-06-26", "bites", 3.6, { pl: "Banana cake" });
  },
  "2026-07": () => {
    // the day before the trip's blocked days: four entries; the last day of Week 4: five
    fnb("2026-07-18", "breakfast", 4.2); fnb("2026-07-18", "lunch", 9.6); fnb("2026-07-18", "drinks", 2.8, { pl: "Citrus Press" }); fnb("2026-07-18", "bites", 3.3, { pl: "Pancake" });
    fnb("2026-07-26", "breakfast", 4.6); fnb("2026-07-26", "lunch", 11.2); fnb("2026-07-26", "dinner", 14.8); fnb("2026-07-26", "drinks", 5.4, { pl: "Gilt Cha", sub: "tea" }); fnb("2026-07-26", "bakery", 3.9, { pl: "Bun" });
    fnb("2026-07-10", "dinner", 22.4, { pl: "Curry Compass", pay: "credit" }); fnb("2026-07-24", "dinner", 18.9, { pl: "Pizza Loft", pay: "credit" }); fnb("2026-07-29", "dinner", 30.1, { pl: "Gecko Sushi", pay: "credit" });
    fnb("2026-07-07", "breakfast", 8.1, { pl: "MOA Burger", w: "alex", rm: "After gym" }); fnb("2026-07-15", "breakfast", 9.4, { pl: "Kopi & Crumbs" });
    fnb("2026-07-14", "desserts", 5.7, { pl: "Snow Bean" }); fnb("2026-07-22", "lunch", 12.5, { rm: "5 pax" }); fnb("2026-07-16", "lunch", 8.9, { pl: "Kaya Den" });
  },
  "2026-08": () => {
    // six visits in nine days, and never again
    [4, 5, 7, 8, 10, 12].forEach((d, i) => fnb("2026-08-" + pad(d), "drinks", [3.2, 3.2, 4.1, 3.2, 4.1, 3.2][i], { pl: "Lemon Lane", w: i % 3 ? "both" : "sam" }));
    fnb("2026-08-09", "brunch", 15.3, { pl: "Kopi & Crumbs" }); fnb("2026-08-19", "bites", 4.8, { pl: "Pancakes" }); fnb("2026-08-21", "bites", 5.9, { pl: "Shemlin" });
    fnb("2026-08-20", "lunch", 9.9, { pl: "Kaya Denn" }); // a slip, so Settings has a spelling to show
    fnb("2026-08-13", "dinner", 26.7, { pl: "Grill Garden", pay: "credit" }); fnb("2026-08-27", "breakfast", 8.3, { pl: "MOA Burger", w: "alex" }); fnb("2026-08-06", "lunch", 9.1, { pl: "Kaya Den" });
  },
  "2026-09": () => {
    [[3, 2.1], [11, 1.9], [25, 2.6]].forEach(([d, a]) => fnb("2026-09-" + pad(d), "drinks", a, { pl: "Citrus Press" }));
    fnb("2026-09-24", "lunch", 8.7, { pl: "Kaya Den" }); fnb("2026-09-08", "breakfast", 9.1, { pl: "Kopi & Crumbs" });
  },
  "2026-10": () => {
    fnb("2026-10-15", "bakery", 2.9, { pl: "Bun" }); fnb("2026-10-13", "bites", 3.4, { pl: "Banana cake" }); fnb("2026-10-09", "lunch", 9.3, { pl: "Kaya Den" });
    fnb("2026-10-11", "brunch", 16.2, { pl: "Kopi & Crumbs" }); fnb("2026-10-06", "breakfast", 8.2, { pl: "MOA Burger", w: "alex", rm: "After gym" });
    [[3, "Dan Wok Farm", 48.2], [8, "Dumpling Dock", 36.5], [16, "Pasta Pier", 27.8], [21, "Rendang Room", 41.3], [27, "Sizzle Yard", 19.6], [30, "Laksa Lane", 12.9]].forEach(([d, pl, a]) => fnb("2026-10-" + pad(d), "dinner", a, { pl, pay: "credit" }));
    [5, 12, 18].forEach((d) => fnb("2026-10-" + pad(d), "bites", 4.5, { pl: "Pancake" })); // three by 20 October, so it's a repeat visit there too
  },
  "2026-11": () => {
    fnb("2026-11-01", "lunch", 10.8); fnb("2026-11-10", "dinner", 15.6); fnb("2026-11-11", "lunch", 9.4); fnb("2026-11-11", "dinner", 16.9); fnb("2026-11-03", "breakfast", 8.6, { pl: "Kopi & Crumbs" });
  },
};
const BUSY = ["2026-07-18", "2026-07-26"]; // days whose entries are all fixed, above

for (const [ym, P] of Object.entries(PLAN)) {
  PINS[ym]();
  const days = P.days.filter((d) => !BUSY.includes(d)), left = (g) => P[g] - entries.filter((e) => e.d.startsWith(ym) && groupOf(e) === g).length;
  // everyday meals: every logged day gets one, then the rest land where that meal is still free
  let sam = P.sam; const bare = shuffle(days.filter((d) => !entries.some((e) => e.d === d && groupOf(e) === "every")));
  for (let i = 0, n = left("every"); i < n; i++) {
    const t = pick(["breakfast", "lunch", "lunch", "dinner", "dinner"]), d = bare[i] && !has(bare[i], t) ? bare[i] : freeDay(bare[i] ? [bare[i]] : days, t);
    const w = sam > 0 && i % 3 === 1 ? (sam--, "sam") : rnd() < 0.32 ? "alex" : "both";
    fnb(d, t, t === "breakfast" ? price(3.2, 6.8) : w === "both" ? price(9, 16.5) : price(5.5, 10.5), { w });
  }
  // meals out: mostly dinners, at a different place almost every time
  const tables = shuffle(DINNERS.filter((pl) => !entries.some((e) => e.d.startsWith(ym) && e.pl === pl)));
  for (let i = 0, n = left("rest"); i < n; i++) {
    if (rnd() < 0.18) fnb(freeDay(days, "lunch"), "lunch", price(P.rp[0] * 0.7, P.rp[1] * 0.6), { pl: pick(LUNCHES), w: pick(["both", "alex", "sam"]) });
    else fnb(freeDay(days, "dinner"), "dinner", price(...P.rp), { pl: tables[i % tables.length], ...(rnd() < 0.3 ? { rm: pick(AREAS) } : {}) });
  }
  const fill = (g, t, list, lo, hi, sub) => { for (let i = 0, n = left(g); i < n; i++) { const [pl, o = {}] = list[i % list.length]; fnb(pick(days), t, price(lo, hi), { ...(pl ? { pl } : {}), ...(sub && pl ? { sub } : {}), ...o }); } };
  fill("coffee", "drinks", COFFEE(ym), ym === "2026-06" ? 7.2 : 3.4, ym === "2026-06" ? 9.6 : 6.2, "coffee");
  fill("tea", "drinks", TEA, 4.2, 7.4, "tea"); fill("drinks", "drinks", DRINKS, 1.8, 4.6);
  fill("bakery", "bakery", BAKERY, 2.2, 6.4); fill("desserts", "desserts", DESSERTS, 4.1, 8.3); fill("bites", "bites", BITES, 2.8, 6.2);
}
// vouchers: some plain lunches and dinners were paid with one
for (const [ym, v, n] of [["2026-06", V.mall, 4], ["2026-06", V.dine, 1], ["2026-07", V.mall, 6], ["2026-07", V.dine, 2], ["2026-08", V.mall, 5], ["2026-08", V.dine, 2], ["2026-09", V.mall, 2]])
  shuffle(entries.filter((e) => e.d.startsWith(ym) && ["lunch", "dinner"].includes(e.t) && !e.vt && !e.pay && !e.rm && !BUSY.includes(e.d))).slice(0, n).forEach((e) => { e.vt = v; });

// counted by week, on the week's last day: the supermarket, and (not counted) evenings with friends
const byWeek = (c, name, n, a, o = {}) => { const w = wk(name); return put(w.days[w.days.length - 1], { c, n, a, wk: w.id, ...o }); };
[["June Week 2", "Green Basket", 31.4], ["June Week 4", "Supermarket", 22.6], ["July Week 1", "Cool Larder", 27.9, V.groc], ["July Week 2", "Green Basket", 19.3], ["July Week 5", "Plum Mart", 24.8, V.groc], ["August Week 1", "Supermarket", 15.7],
  ["August Week 3", "Green Basket", 33.2, V.groc], ["August Week 5", "Cool Larder", 26.1], ["September Week 2", "Green Basket", 29.5], ["September Week 5", "Plum Mart", 18.4], ["October Week 1", "Supermarket", 12.3], ["October Week 2", "Green Basket", 21.7],
  ["October Week 4", "Cool Larder", 27.35], ["October Week 5", "Green Basket", 24.6], ["November Week 1", "Green Basket", 16.8], ["November Week 1", "Cool Larder", 9.9], ["November Week 2", "Green Basket", 20.2]].forEach(([w, n, a, vt]) => byWeek("grocery", w, n, a, vt ? { vt } : {}));
[["June Week 1", 38.5], ["June Week 4", 29.8], ["July Week 2", 35.6], ["July Week 5", 41.2], ["October Week 1", 26.4], ["October Week 3", 33.9], ["October Week 4", 52.6]].forEach(([w, a]) => byWeek("social", w, "Alex and friends", a));
const loose = put("2026-06-16", { c: "social", n: "Picnic with friends", a: 33.2 }); // in no week until V11.7: the app must not guess one
byWeek("social", "October Week 5", "Board games night", 47.3, { w: "alex" });

// spending on blocked dates sits on the range's first day
const trip = put(TRIP.from, { c: "travel", n: "Island trip", a: 268.4 });
const AWAY_SPEND = [12250, 64.58, 48.6, 41].map((a) => put(AWAY.from, { c: "travel", n: "Travel", a, bl: AWAY.to }));
// one expense deleted in October, kept in "Recently deleted"
const gone = put("2026-10-24", { c: "fnb", t: "lunch", n: "Lunch", a: 7.7, w: "alex" });

// order within a day, and who last saved it (older entries have neither, as in a ledger that grew with the app)
const byDay = {}; entries.forEach((e) => { (byDay[e.d] = byDay[e.d] || []).push(e); });
Object.values(byDay).forEach((l) => l.forEach((e, i) => { e.o = i + 1; }));
entries.filter((e) => e.d >= "2026-10-20").forEach((e, i) => { e.u = `${e.wk ? WEEKS.find((w) => w.id === e.wk).days[0] : e.d}T${pad(4 + (i % 9))}:${pad((i * 7) % 60)}:${pad((i * 13) % 60)}.000Z`; e.by = e.w === "sam" || i % 4 === 3 ? SAM : ALEX; });
AWAY_SPEND.forEach((e, i) => { e.u = `2026-11-09T11:0${i}:00.000Z`; e.by = ALEX; });
Object.assign(trip, { u: "2026-11-09T11:30:00.000Z", by: ALEX });

/* ---------- the seeds: the ledger as it stood on a given day ---------- */
const KEYS = ["id", "d", "n", "a", "c", "w", "vt", "t", "pl", "sub", "wk", "pay", "rm", "bl", "o", "u", "by"];
const tidy = (e, drop = []) => Object.fromEntries(KEYS.filter((k) => e[k] !== undefined && !drop.includes(k)).map((k) => [k, e[k]]));
const RV_AT = "2026-11-11T09:00:00.000Z";
const GROUPS = { rvtea000001: { name: "Bubble tea", at: RV_AT }, rvbread0001: { name: "Bread", at: RV_AT }, rvcold00001: { name: "Cold treats", at: RV_AT } };
const MEMBERS = [["Gilt Cha", "rvtea000001", "f:tea"], ["ClayMade", "rvtea000001", "f:tea"], ["Catch A Cup", "rvtea000001", "f:tea"], ["Otter Sugar", "rvtea000001", "f:tea"], ["Bubble tea", "rvtea000001", "f:tea"],
  ["Bun", "rvbread0001", "f:bakery"], ["Bun Parade", "rvbread0001", "f:bakery"], ["Bako", "rvbread0001", "f:bakery"], ["Frozen yogurt", "rvcold00001", "f:desserts"], ["Soft serve", "rvcold00001", "f:desserts"]];
function seed(file, o) {
  const docs = {}, upTo = o.upTo, inWeeks = WEEKS.slice(0, o.weeks), ids = new Set(inWeeks.map((w) => w.id));
  for (const ym of Object.keys(PLAN)) {
    const list = entries.filter((e) => e.d.startsWith(ym) && e !== gone && !AWAY_SPEND.includes(e) && (e.wk ? ids.has(e.wk) && e.d <= o.weekTo : e.d <= upTo));
    if (o.away === "logged" && ym === "2026-09") list.push(...AWAY_SPEND);
    if (!list.length) continue;
    if (o.away === "deleted" && ym === "2026-06") list.splice(list.indexOf(loose), 1, { ...loose, wk: wk("June Week 3").id, d: "2026-06-21" }); // put in its week by hand
    list.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.o - b.o));
    docs["months/" + ym] = { entries: list.map((e) => tidy(e, o.plain ? ["o", "u", "by"] : [])), schema: o.plain ? 45 : 46 };
    const del = (l, at) => { docs["months/" + ym].deleted = l.map((e) => ({ ...tidy(e), del: at, delBy: ALEX })); };
    if (ym === "2026-09" && o.away === "deleted") del(AWAY_SPEND, "2026-11-10T08:00:00.000Z");
    if (ym === "2026-10" && !o.plain) del([gone], "2026-10-25T03:00:00.000Z");
  }
  docs["config/weeks"] = { list: clone(inWeeks) };
  const s = clone(SETTINGS);
  if (o.blocked) { s.schema = 46; s.fnbTypes = clone(TYPES); s.categories[3].kind = "blocked";
    s.blocked = [o.blocked === "around" ? { from: "2026-07-19", to: "2026-07-21", allow: "around" } : { ...TRIP, allow: "ends" }, { ...AWAY }]; }
  if (o.groups) { s.rvGroups = clone(GROUPS); s.rvMembers = Object.fromEntries(MEMBERS.map(([name, g, k]) => (o.groups === "names" ? ["m:" + C.rvMemberKey(name, "").slice(2, -1), { g, name, at: RV_AT }] : [C.rvMemberKey(name, k), { g, k, name, at: RV_AT }]))); }
  docs["config/settings"] = s;
  writeFileSync(join(OUT, file), JSON.stringify(docs));
}
const at = (name) => WEEKS.indexOf(wk(name)) + 1;
seed("db-seed.json", { upTo: "2026-10-20", weeks: at("October Week 3"), weekTo: "2026-10-18", plain: true });
seed("seed-live.json", { upTo: "2026-11-01", weeks: at("November Week 1"), weekTo: "2026-10-31" });
seed("seed-v115.json", { upTo: "2026-11-10", weeks: at("November Week 1"), weekTo: "2026-11-08", blocked: "around" });
seed("seed-v116.json", { upTo: "2026-11-10", weeks: at("November Week 2"), weekTo: "2026-11-08", blocked: "ends", away: "logged" });
seed("seed-v117.json", { upTo: "2026-11-11", weeks: at("November Week 2"), weekTo: "2026-11-15", blocked: "ends", away: "deleted" });
seed("seed-v12.json", { upTo: "2026-11-12", weeks: at("November Week 2"), weekTo: "2026-11-15", blocked: "ends", away: "deleted" });
seed("seed-v125.json", { upTo: "2026-11-08", weeks: at("November Week 2"), weekTo: "2026-11-08", blocked: "ends", away: "deleted", groups: "names" });
seed("seed-rc.json", { upTo: "2026-11-12", weeks: at("November Week 2"), weekTo: "2026-11-15", blocked: "ends", away: "deleted", groups: "keys" });
console.log(`${entries.length} made-up entries; 8 seeds written to ${OUT}`);
