// Android stops, restarts and reshapes apps whenever it likes. What was typed or saved has to come through.
import assert from "node:assert/strict";
import { check, app, phone } from "../lib/check.mjs";
import { OFFLINE } from "../lib/yumtum.mjs";
import { until, settled, sleep } from "../lib/util.mjs";

/** An expense that's half written: an amount, a remark and a type other than the one the form starts with. */
async function halfWritten() {
  await app.openAdd();
  await app.fill("#f-amt", "23.45");
  await app.fill("#f-rm", "Half written");
  await phone.key("KEYCODE_ENTER");
  await phone.waitKeyboard(false);
  await app.tap('[data-f-type="breakfast"]');
  await app.wait("Breakfast to be picked", () => document.querySelector('[data-f-type="breakfast"]').getAttribute("aria-pressed") === "true");
}
const FORM = { open: true, amount: "23.45", remark: "Half written", type: "breakfast" };
const form = () => ({ open: !!document.querySelector("#sheet"), amount: (document.querySelector("#f-amt") || {}).value, remark: (document.querySelector("#f-rm") || {}).value, type: ((document.querySelector('[data-f-type][aria-pressed="true"]') || {}).dataset || {}).fType });

const CHANGES = [
  ["a", "the phone is turned and turned back", async () => { await phone.rotate(true); await app.wait("the page to be wide", () => innerWidth > innerHeight); await phone.rotate(false); await app.wait("the page to be tall", () => innerWidth < innerHeight); }],
  ["b", "the window shrinks to half the screen", async () => { const h = await app.ask(() => innerHeight); await phone.height(0.5); await app.wait("a shorter page", (was) => innerHeight < was * 0.7, h); }],
  ["c", "the display size changes", async () => { const d = await app.ask(() => devicePixelRatio); await phone.density(1.15); await app.wait("a larger display", (was) => devicePixelRatio > was * 1.05, d); }],
  ["d", "the font size changes", async () => { await phone.fontScale("1.3"); await until("the system to use the new size", async () => /mGlobalConfig[^{]*\{1\.3 |GlobalConfiguration[^{]*\{1\.3 |\{1\.3 \d/.test(await phone.sh("dumpsys activity activities"))); await settled("the page", () => app.wait("the page to answer", () => performance.timeOrigin), { gap: 1200, timeout: 20_000 }); }],
];
for (const [k, what, change] of CHANGES) check(`14${k}`, `A half-written expense is still there when ${what}`, async () => {
  await halfWritten();
  await change();
  assert.deepEqual(await app.wait("the page to answer", form, { timeout: 20_000 }), FORM);
  await app.tap('#sheet button[type="submit"]');
  await app.waitSheet(false);
  await app.wait("the expense to be in the Log once", () => [...document.querySelectorAll("#main .entry")].filter((e) => /Half written/.test(e.textContent) && /23\.45/.test(e.textContent)).length === 1);
});

/** After a restart: the change that was waiting is in the Log and in the ledger, once. */
async function keptAndSentOnce(remark) {
  app.drop();
  await phone.openFromIcon();
  await app.ready();
  await app.synced(20_000);
  assert.equal((await app.rows(remark)).length, 1, "the expense should be in the Log once");
  assert.equal((await app.inLedger(remark)).length, 1, "and reach the ledger once");
}
check("15", "Saved with no connection, then Android stops the app in the background", async () => {
  await app.add("7.35", "Waiting one");
  await app.add("7.45", "Waiting two");
  await app.wait("“2 changes waiting”", () => /Offline: 2 changes waiting/.test(document.querySelector("#sync").textContent), { timeout: 30_000 });
  await sleep(2000); // WebView writes to the phone up to a second later: within that second a change can be lost (measured; see RESULTS.md)
  await phone.home();
  await phone.waitPutAway();
  await phone.systemKill();
  await keptAndSentOnce("Waiting one");
  assert.equal((await app.inLedger("Waiting two")).length, 1);
}, { address: OFFLINE });

check("16", "Saved with no connection, then the app dies two seconds later", async () => {
  await app.add("9.15", "Sudden end");
  await app.wait("the row in the Log", () => [...document.querySelectorAll("#main .entry")].some((e) => /Sudden end/.test(e.textContent)));
  await sleep(2000); // the promise being tested: two seconds after “Added”, it's safe
  await phone.forceStop();
  await keptAndSentOnce("Sudden end");
}, { address: OFFLINE });

check("17", "A half-written expense, after Android stops the app in the background", async () => {
  await halfWritten();
  await phone.home();
  await phone.waitPutAway();
  await phone.systemKill();
  app.drop();
  await phone.openFromIcon();
  await app.ready();
  await app.openAdd(); // changed on 24 Dec 2026: the owner chose that it comes back on the next +, not by itself
  assert.deepEqual(await app.ask(form), FORM);
});

check("18", "The web engine dies while the app is open: the app recovers", async ({ note }) => {
  await app.ask(() => { window.__qaSame = true; });
  const page = await app.page(), pid = page.pid;
  page.send("Page.crash").catch(() => {}); // it can't answer: that's the point
  await until("the page to be gone", async () => !page.open || (await phone.pid()) !== pid, { timeout: 15_000 });
  app.drop();
  await sleep(1500);
  note(`the app is ${(await phone.appOnTop()) ? "still in front" : "gone from the screen"}; its process ${(await phone.pid()) === pid ? "lived" : "ended"}. ${await phone.exitReason()}`);
  assert.ok(await until("the app to be in front", () => phone.appOnTop(), { timeout: 5000 }).catch(() => false), "the app closed itself in front of the person using it");
  await app.ready();
});

check("19", "Left open overnight: the next morning is a new day", async () => {
  await app.ask(() => { window.__qaSame = true; });
  assert.equal(await app.ask(() => new Date().getDate()), 13);
  await phone.home();
  await phone.waitPutAway();
  await app.wait("the page to know it's in the background", () => document.hidden); // a second or so after it leaves the screen
  await phone.clockForward(13 * 3600); // from noon on the 13th, as the page has it, to one in the morning on the 14th
  await phone.openFromIcon();
  await phone.waitOnTop();
  assert.equal(await app.wait("the app to come back", () => window.__qaSame), true, "the app should have stayed open");
  await app.wait("one day fewer left this month", () => /17 days left/.test(document.querySelector("#budget").textContent));
  await app.add("5.55", "New day");
  const day = await app.wait("the row", () => { const e = [...document.querySelectorAll("#main .entry")].find((x) => /New day/.test(x.textContent)); return e && e.closest("[data-day]").dataset.day; });
  assert.equal(day, "2026-11-14", "a new expense should be dated today");
  assert.match(await app.text('[data-day="2026-11-14"] .dayhead'), /Today/);
});

check("20", "Offline and back: the page notices both, and sends what was waiting at once", async ({ note }) => {
  // the pretend ledger refuses saves while “offline”; the phone itself really is
  await app.ask(() => { window.__qaTries = 0; window.__fbMock.M.failPaths = (p, w) => { if (w && p.startsWith("months/")) { window.__qaTries++; return true; } return null; }; });
  await phone.airplane(true);
  await app.add("4.44", "No signal");
  const knew = await app.wait("the page to know it's offline", () => navigator.onLine === false, { timeout: 8000 }).then(() => true, () => false);
  await app.wait("three tries", () => window.__qaTries >= 3, { timeout: 40_000 }); // the next one is 9 to 15 s away
  assert.match(await app.text("#sync"), /Offline: 1 change waiting/);
  await app.ask(() => { window.__fbMock.M.failPaths = null; });
  await phone.airplane(false);
  await until("the phone to have a network again", async () => /NetworkAgentInfo.*(CONNECTED|VALIDATED)/i.test(await phone.sh("dumpsys connectivity")), { timeout: 20_000 });
  const t0 = Date.now(), sent = await app.synced(20_000).then(() => Date.now() - t0);
  note(`the page ${knew ? "knew" : "never knew"} it was offline; the change went out ${sent} ms after the network came back`);
  assert.equal((await app.inLedger("No signal")).length, 1);
  assert.ok(knew, "in airplane mode the page still thinks it's online (navigator.onLine)");
  assert.ok(sent < 5000, `the waiting change should go when the network does, not ${sent} ms later`);
});
