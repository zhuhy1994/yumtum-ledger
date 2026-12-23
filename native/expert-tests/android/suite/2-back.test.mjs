// Back: the one control every Android phone has and no other phone does. The page hears it only through the app's shell.
import assert from "node:assert/strict";
import { check, app, phone } from "../lib/check.mjs";
import { sleep, settled } from "../lib/util.mjs";

const page = () => app.ask(() => ({ sheet: !!document.querySelector("#sheet"), question: !!document.querySelector(".confirm"), search: !!document.querySelector(".searchpanel"), inner: !!document.querySelector("#main .backlink") }));
const same = () => app.ask(() => window.__qaSame === true); // set at the start of a test: gone if the page was loaded again

check("05", "Back closes one thing at a time, then puts the app away as it was", async () => {
  await app.ask(() => { window.__qaSame = true; });
  await app.tab("settings");
  await app.tap('[data-setpage="people"]');
  await app.wait("the People page", () => !!document.querySelector("#main .backlink"));
  await phone.back();
  await app.wait("Settings again", () => !document.querySelector("#main .backlink") && !!document.querySelector("#main .setlinks"));
  await app.tab("log");
  await app.tap("#searchbtn");
  await phone.waitKeyboard();
  await phone.type("dinner");
  await phone.key("KEYCODE_ENTER");
  await phone.waitKeyboard(false);
  await app.tap("#sres .entry");
  await app.waitSheet();
  await app.fill("#f-rm", "Half a note");
  await phone.key("KEYCODE_ENTER");
  await phone.waitKeyboard(false);
  // sheet over search: Back asks first, Back again takes the question away and keeps what was typed
  await phone.back();
  await app.wait("the question", () => !!document.querySelector(".confirm"));
  await phone.back();
  await app.wait("the question to go", () => !document.querySelector(".confirm"));
  assert.deepEqual(await page(), { sheet: true, question: false, search: true, inner: false });
  assert.equal(await app.value("#f-rm"), "Half a note", "“Keep editing” keeps what was typed");
  await sleep(500); // past the 0.4 s in which a second Back counts as an accident
  await phone.back();
  await app.wait("the question again", () => !!document.querySelector(".confirm"));
  await app.tap('.confirm [data-c="1"]');
  await app.waitSheet(false);
  assert.equal((await page()).search, true, "the search should still be there under the sheet");
  await phone.back();
  await app.wait("the search to close", () => !document.querySelector(".searchpanel"));
  assert.ok(await phone.appOnTop(), "closing the last thing shouldn't leave the app");
  await sleep(500);
  const pid = await phone.pid();
  await phone.back();
  await phone.waitPutAway();
  await phone.openFromIcon();
  await phone.waitOnTop();
  assert.equal(await phone.pid(), pid, "the app should have stayed open");
  assert.ok(await same(), "it should come back where it was, not start again");
});

check("06", "Back with the keyboard up only puts the keyboard away", async () => {
  await app.openAdd();
  await app.fill("#f-amt", "8.80");
  await phone.back();
  await phone.waitKeyboard(false);
  assert.equal(await app.value("#f-amt"), "8.80");
  assert.deepEqual(await page(), { sheet: true, question: false, search: false, inner: false });
  await phone.back();
  await app.wait("the question about what was typed", () => !!document.querySelector(".confirm"));
});

check("07", "The Back swipe: either side, changed your mind, and one swipe too many", async () => {
  const { w, h } = await phone.screen(), y = h * 0.45;
  const open = async () => { if (!(await app.sheetOpen())) await app.openAdd(); await settled("the sheet", () => app.onScreen("#sheet")); await sleep(500); };
  await open();
// at a person's pace: any faster and Android's own apps go back too (checked in its Settings)
  await phone.path([1, 40, 100, 180, 260, 320, 300, 260, 220, 180, 140, 100, 60, 30, 10, 3, 3, 3, 3].map((x) => [x, y]), 0.03);
  await sleep(700); // nothing should happen, and nothing is what this waits for
  assert.equal(await app.sheetOpen(), true, "a swipe that's taken back shouldn't close anything");
  await phone.swipe(1, y, w * 0.5, y, 200);
  await app.waitSheet(false);
  assert.ok(await phone.appOnTop());
  await open();
  await phone.swipe(w - 2, y, w * 0.5, y, 200);
  await app.waitSheet(false);
  assert.ok(await phone.appOnTop());
  await open();
  await phone.sh(`input swipe 1 ${Math.round(y)} ${Math.round(w * 0.5)} ${Math.round(y)} 120; input swipe 1 ${Math.round(y)} ${Math.round(w * 0.5)} ${Math.round(y)} 120`);
  await app.waitSheet(false);
  await sleep(700);
  assert.ok(await phone.appOnTop(), "a second quick swipe is an accident and shouldn't leave the app");
  await phone.swipe(1, y, w * 0.5, y, 200);
  await phone.waitPutAway();
});

check("08", "Back on the Welcome page and in the demo", async () => {
  await app.tap('[data-g="shots"]');
  await app.wait("the screenshots", () => !!document.querySelector("#shots:not([hidden])"));
  await phone.back();
  await app.wait("the Welcome page", () => !document.querySelector("#shots:not([hidden])") && !document.querySelector("#gate").hidden);
  await sleep(500);
  await app.tap('[data-g="try"]');
  await app.wait("the demo", () => /\/demo\//.test(location.pathname) && document.querySelectorAll("#main .entry").length > 0, { timeout: 20_000 });
  await app.openAdd();
  await phone.back();
  await app.waitSheet(false);
  assert.match(await app.ask(() => location.pathname), /\/demo\//, "closing a sheet shouldn't leave the demo");
  await sleep(500);
  await phone.back();
  await app.wait("the demo to be left", () => !/\/demo\//.test(location.pathname), { timeout: 20_000 });
  assert.ok(await phone.appOnTop(), "leaving the demo shouldn't leave the app");
}, { address: "web=1&now=2026-11-13" });
