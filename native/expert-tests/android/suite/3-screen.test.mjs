// What Android puts on top of the page or does to its size: the keyboard, the bars, dark mode, large text.
import assert from "node:assert/strict";
import { check, app, phone, evidence } from "../lib/check.mjs";
import { settled, until, sleep } from "../lib/util.mjs";

const round = (b) => b && Object.fromEntries(Object.entries(b).map(([k, v]) => [k, typeof v === "number" ? Math.round(v) : v]));
/** With the keyboard up, a field has to be wholly between the clock and the keys, with nothing over it. */
async function fieldInTheClear(sel) {
  const keys = await app.tapField(sel), at = await settled(sel, async () => round(await app.onScreen(sel)), { gap: 500 }), { statusBars } = await phone.insets();
  const wrong = [];
  if (at.bottom > keys.top + 1) wrong.push(`its bottom (${at.bottom}) is under the keyboard, which starts at ${keys.top}`);
  if (at.top < statusBars.bottom - 1) wrong.push(`its top (${at.top}) is behind the status bar, which ends at ${statusBars.bottom}`);
  if (at.over) wrong.push(`${at.over} covers it`);
  return wrong.length ? [`${sel}: ${wrong.join("; ")}`] : [];
}
async function keyboardAway() { await phone.back(); await phone.waitKeyboard(false); }

// (Remarks, upright, is in 09b: whether it stays in view there depends on the phone's speed)
async function typingPlaces(dockToo) {
  const wrong = [], dock = () => settled("the dock", async () => round(await app.onScreen("#fab")));
  const before = dockToo && (await dock());
  await app.openAdd();
  for (const f of ["#f-amt", "#f-venue", ...(dockToo ? [] : ["#f-rm"])]) { wrong.push(...(await fieldInTheClear(f))); await keyboardAway(); await sleep(450); }
  // the last button is still reachable by touch once the keyboard has gone
  await app.tap('#sheet [data-act="close"]');
  await app.waitSheet(false);
  if (dockToo) {
    assert.deepEqual(await dock(), before, "with the keyboard gone, the dock should be back exactly where it was");
    await app.tab("settings");
    wrong.push(...(await fieldInTheClear("#budget-amt")));
    await keyboardAway();
    await app.tap('[data-setpage="report"]');
    await app.wait("the note box", () => !!document.querySelector("#fb-text"));
    wrong.push(...(await fieldInTheClear("#fb-text")));
    await keyboardAway();
    await app.tab("log");
    await app.tap("#searchbtn");
    wrong.push(...(await fieldInTheClear("#sq")));
  }
  assert.deepEqual(wrong, []);
}
check("09a", "What I'm typing in stays in view above the keyboard", () => typingPlaces(true));
check("09b", "The same on a slower phone, for fields low on the screen", async ({ note }) => {
  // The page and the WebView both scroll to the field, and which of them has the last word depends on speed. This Mac is quicker
  // than most phones, so the page's processor is slowed four times, as Chrome's own tools do to stand in for a mid-range phone.
  await (await app.page()).send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const wrong = [], tally = {}, look = async (what, sel) => {
    const w = await fieldInTheClear(sel);
    if (w.length && !tally[what]) await evidence(`09b-${what}-hidden`);
    tally[what] = (tally[what] || 0) + w.length; wrong.push(...w);
    await keyboardAway();
  };
  for (let i = 0; i < 4; i++) {
    await app.openAdd();
    await look("Remarks", "#f-rm");
    await app.tap('#sheet [data-act="close"]');
    await app.waitSheet(false);
  }
  await app.tab("settings");
  const low = '.setrow.cat [data-cat-name="4"]'; // a category's name, just above the dock when it's tapped
  for (let i = 0; i < 4; i++) {
    await app.ask((s) => { const e = document.querySelector(s), dock = document.querySelector("#fab").getBoundingClientRect(); scrollBy({ top: e.getBoundingClientRect().bottom - (dock.top - 40), behavior: "instant" }); }, low);
    await look("Category", low);
  }
  note(`hidden, out of 4 tries each: ${Object.entries(tally).map(([k, n]) => `${k} ${n}`).join(", ")}`);
  assert.deepEqual(wrong, []);
});
check("10", "The same with the phone turned on its side", async () => {
  await phone.rotate(true);
  await app.wait("the page to be wide", () => innerWidth > innerHeight);
  await typingPlaces(false);
});

check("11", "Nothing to tap or read sits under the status bar, the camera or the navigation bar", async () => {
  const wrong = [];
  for (const mode of ["gestural", "threebutton"]) for (const turned of [false, true]) {
    await phone.setNavMode(mode);
    await app.ready(); // (24 Dec 2026: Android 14 starts an app's screen again when this setting changes, seen in its log; Android 17 doesn't)
    await phone.rotate(turned);
    await app.wait("the page to turn", (t) => innerWidth > innerHeight === t, turned);
    const bars = await settled("the bars", () => phone.insets()), where = `${mode}, ${turned ? "on its side" : "upright"}`;
    const zones = [["the status bar", bars.statusBars], ["the navigation bar", bars.navigationBars], ...bars.cutouts.map((c) => ["the camera", c])].filter(([, z]) => z);
    const look = async (names) => { for (const s of names) {
      const at = await settled(s, async () => round(await app.onScreen(s)));
      if (!at) { wrong.push(`${where}: ${s} isn't there`); continue; }
      for (const [name, z] of zones) if (at.left < z.right - 1 && at.right > z.left + 1 && at.top < z.bottom - 1 && at.bottom > z.top + 1) wrong.push(`${where}: ${s} ${JSON.stringify(at)} is under ${name} ${JSON.stringify(z)}`);
      if (at.over) wrong.push(`${where}: ${s} is covered by ${at.over}`);
    } };
    await app.ask(() => scrollTo(0, 0));
    await look(["h1", "#sync", "#prev", "#next", "#tab-log", "#tab-settings", "#searchbtn", "#fab"]);
    await app.openAdd();
    await look(["#sh-title", '#sheet [data-act="close"]', '#sheet button[type="submit"]']);
    await app.tap('#sheet [data-act="close"]');
    await app.waitSheet(false);
  }
  assert.deepEqual(wrong, []);
});

const lum = ([r, g, b]) => { const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** How well the clock and icons stand out in the status bar: the best contrast that at least 40 pixels have. */
async function clockContrast() {
  const s = await phone.screen(), { statusBars, cutouts } = await phone.insets(), count = new Map(), px = [];
  for (let y = statusBars.top + 2; y < statusBars.bottom - 2; y += 2) for (let x = 2; x < s.w * 0.4; x += 2) {
    if (cutouts.some((c) => x >= c.left && x <= c.right && y >= c.top && y <= c.bottom)) continue;
    const c = s.at(x, y), k = c.join(); px.push(c); count.set(k, (count.get(k) || 0) + 1);
  }
  const back = [...count].sort((a, b) => b[1] - a[1])[0][0].split(",").map(Number);
  return { back, contrast: Math.round((px.map((c) => contrast(c, back)).sort((a, b) => b - a)[40] || 1) * 10) / 10 };
}
check("12", "Dark mode switched while the app is open", async ({ note }) => {
  await app.openAdd();
  await app.fill("#f-amt", "3.30");
  await phone.key("KEYCODE_ENTER");
  await phone.waitKeyboard(false);
  await app.tap('#sheet [data-act="close"]').then(() => app.wait("the question", () => !!document.querySelector(".confirm"))).then(() => app.tap('.confirm [data-c="1"]'));
  await app.waitSheet(false);
  await app.ask(() => { window.__qaSame = true; });
  for (const dark of [true, false]) {
    await phone.dark(dark);
    await app.wait(`the page to turn ${dark ? "dark" : "light"}`, (d) => matchMedia("(prefers-color-scheme: dark)").matches === d && getComputedStyle(document.body).backgroundColor === (d ? "rgb(11, 14, 12)" : "rgb(242, 244, 242)"), dark);
    const clock = await until(`the clock to be readable on a ${dark ? "dark" : "light"} bar`, async () => { const c = await clockContrast(); if (c.contrast >= 3 && lum(c.back) < 0.2 === dark) return c; throw new Error(`rgb(${c.back}), contrast ${c.contrast}`); }, { timeout: 8000, every: 400 });
    note(`${dark ? "dark" : "light"}: status bar rgb(${clock.back}), contrast of the clock ${clock.contrast}`);
  }
  assert.equal(await app.ask(() => window.__qaSame), true, "switching shouldn't start the page again");
});

/** Everything a person needs on the Log and in the form is on the screen, whole, and shows what's being typed. */
async function fitsAt(text, display, note, id, typing) {
  const letter = () => app.ask(() => { const e = document.querySelector("#main .entry .n").firstChild, r = document.createRange(); r.setStart(e, 0); r.setEnd(e, 1); return r.getBoundingClientRect().height; });
  const was = await letter(), ratio = await app.ask(() => devicePixelRatio), wrong = [];
  const zoom = async (n) => { await phone.density(n); await app.wait("the new display size", (d) => Math.abs(devicePixelRatio - d) < 0.05, ratio * n); };
  const fits = async (where, names) => {
    await evidence(`${id}-${where.replace(/ /g, "-")}`);
    for (const s of names) {
      await app.reveal(s);
      const r = await settled(s, () => app.spot(s)), { cut, w } = await app.ask((q) => { const e = document.querySelector(q); return { w: innerWidth, cut: e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== "visible" }; }, s);
      if (!r) { wrong.push(`${where}: ${s} isn't there`); continue; }
      if (r.x < -1 || r.x + r.w > w + 1) wrong.push(`${where}: ${s} runs off the side: ${Math.max(0, Math.round(Math.min(r.x + r.w, w) - Math.max(r.x, 0)))} of its ${Math.round(r.w)} px show`);
      else if (r.over) wrong.push(`${where}: ${s} is covered by ${r.over}`);
      if (cut) wrong.push(`${where}: the text in ${s} is cut off`);
    }
  };
  await phone.fontScale(text);
  await phone.forceStop(); // opened afresh: this is how someone with large text always sees it
  app.drop();
  await phone.openFromIcon();
  await app.ready();
  note(`a letter in the Log is ${((await letter()) / was).toFixed(2)}× as tall`);
  // the sheet is opened and closed at the normal display size, so a “+” that's out of reach doesn't hide what comes after it
  await zoom(display);
  await app.ask(() => scrollTo(0, 0)); // the dock first: it shrinks once the page is scrolled
  await fits("Log", ["#fab", "#searchbtn", "#tab-settings", "#tab-summary", "#tab-log", "#sync", "#prev", "#mlabel", "#next", "#budget .big"]);
  await zoom(1);
  await app.openAdd();
  await zoom(display);
  await fits("Add expense", ["#f-amt", '[data-f-type="lunch"]', '[data-f-type="dinner"]', "#f-venue", "#f-date-btn", "#f-rm", '[data-f-pay="@credit"]', '#sheet [data-act="saveadd"]', '#sheet button[type="submit"]']);
  if (typing) for (const f of ["#f-amt", "#f-rm"]) { wrong.push(...(await fieldInTheClear(f)).map((w) => "While typing: " + w)); await evidence(`${id}-typing-${f.slice(3)}`); await keyboardAway(); }
  await zoom(1);
  await app.tap('#sheet [data-act="close"]');
  await app.waitSheet(false);
  await app.add("6.40", "Large text");
  assert.equal(await app.wait("the new row", (t) => [...document.querySelectorAll("#main .entry")].filter((e) => e.textContent.includes(t)).length, "Large text"), 1);
  assert.deepEqual(wrong, []);
}
check("13a", "Large text (130%) on a larger display setting", ({ note }) => fitsAt("1.3", 1.15, note, "13a", false)); // typing: see 09b
check("13b", "The largest text (200%) and display Android offers", ({ note }) => fitsAt("2.0", 1.3, note, "13b", true));
