// What someone does with YumTum every day, by touch, with the phone's own keyboard.
import assert from "node:assert/strict";
import { check, app, phone } from "../lib/check.mjs";
import { until } from "../lib/util.mjs";

check("01", "Adding an expense by touch", async () => {
  const before = await app.left();
  await app.openAdd();
  await app.fill("#f-amt", "12.50");
  await app.tap('[data-f-type="dinner"]');
  await phone.waitKeyboard(false);
  await app.fill("#f-venue", "Noodle Bar");
  await phone.key("KEYCODE_ENTER");
  await phone.waitKeyboard(false);
  await app.tap('#sheet button[type="submit"]');
  await app.waitSheet(false);
  const [row, ...more] = await app.wait("the new row in the Log", () => {
    const r = [...document.querySelectorAll('#main [data-day="2026-11-13"] .entry')].filter((e) => /Noodle Bar/.test(e.textContent)).map((e) => ({ id: e.dataset.edit, text: e.textContent }));
    return r.length ? r : null;
  });
  assert.equal(more.length, 0, "it was added more than once");
  assert.match(row.text, /\$12\.50/);
  assert.equal(await app.left(), before - 1250, "the money left should go down by what was spent");
  await app.synced();
  const stored = await app.ask((id) => window.__fbMock.M.docs["months/2026-11"].entries.filter((e) => e.id === id), row.id);
  assert.equal(stored.length, 1, "the ledger should have it once");
  assert.deepEqual([stored[0].a, stored[0].t, stored[0].pl, stored[0].d], [12.5, "dinner", "Noodle Bar", "2026-11-13"]);
});

check("02", "Changing an entry, deleting it, and Undo", async () => {
  const row = (await app.rows("Kopi & Crumbs"))[0], sel = `#main .entry[data-edit="${row.id}"]`;
  await app.tap(sel);
  await app.waitSheet();
  await app.tapField("#f-amt");
  await phone.key("KEYCODE_MOVE_END", ...Array(8).fill("KEYCODE_DEL"));
  await phone.type("4.25");
  await phone.key("KEYCODE_ENTER");
  await phone.waitKeyboard(false);
  await app.tap('#sheet button[type="submit"]');
  await app.waitSheet(false);
  await app.wait("the row to say $4.25", (s) => /\$4\.25/.test(document.querySelector(s).textContent), sel);
  await app.tap(sel);
  await app.waitSheet();
  await app.tap('#sheet [data-act="delete"]');
  await app.wait("the question", () => !!document.querySelector(".confirm"));
  await app.tap('.confirm [data-c="1"]');
  await app.wait("the row to go", (s) => !document.querySelector(s), sel);
  await app.tap("#toastroot .toast-undo");
  await app.wait("the row to come back, as it was", (s) => /\$4\.25/.test((document.querySelector(s) || { textContent: "" }).textContent), sel);
  await app.synced();
  assert.equal(await app.ask((id) => Object.values(window.__fbMock.M.docs).flatMap((d) => d.entries || []).filter((e) => e.id === id).length, row.id), 1);
});

check("03", "Dragging an entry by its handle", async () => {
  const day = '#main [data-day="2026-11-12"]', ids = () => app.ask((d) => [...document.querySelectorAll(`${d} .entry[data-drag]`)].map((e) => e.dataset.edit), day);
  const was = await ids();
  assert.ok(was.length >= 3, "the sample day needs three entries");
  await app.reveal(`${day} .entry[data-edit="${was[1]}"]`);
  const grip = await until("the handle", () => app.onScreen(`${day} .entry[data-edit="${was[0]}"] .grip`)), last = await app.onScreen(`${day} .entry[data-edit="${was.at(-1)}"]`), y0 = await app.ask(() => scrollY);
  const x = (grip.left + grip.right) / 2;
  await phone.swipe(x, (grip.top + grip.bottom) / 2, x, last.bottom + 6, 900);
  await app.wait("the first entry to be last", (d, id) => [...document.querySelectorAll(`${d} .entry[data-drag]`)].at(-1).dataset.edit === id, day, was[0]);
  assert.deepEqual(await ids(), [...was.slice(1), was[0]], "only the dragged entry should move");
  assert.equal(await app.ask(() => scrollY), y0, "the page should stay where it was while the entry is dragged");
  assert.equal(await app.sheetOpen(), false, "letting go shouldn't open the entry");
  assert.equal(await app.ask(() => document.querySelectorAll(".ghost,.dropline,.is-dragging").length), 0, "nothing of the drag should be left behind");
  await app.synced();
  const kept = await app.ask((list) => window.__fbMock.M.docs["months/2026-11"].entries.filter((e) => list.includes(e.id)).sort((a, b) => a.o - b.o).map((e) => e.id), was);
  assert.deepEqual(kept, [...was.slice(1), was[0]], "the new order should be saved");
});

check("04", "Searching, sorting with the phone's own list, and opening a result", async () => {
  await app.tap("#searchbtn");
  await phone.waitKeyboard();
  await phone.type("kopi");
  await app.wait("results for kopi", () => document.querySelectorAll("#sres .entry").length > 1 && /entries/.test(document.querySelector("#ssum").textContent));
  await app.tap("#ssort");
  const pick = await until("the phone's list of sorts", async () => (await phone.a11y()).find((n) => !n.inWeb && /^Highest amount$/.test(n.text || n.desc)), { timeout: 20_000 });
  await phone.tapAt((pick.left + pick.right) / 2, (pick.top + pick.bottom) / 2);
  const amounts = await app.wait("the highest first", () => { const a = [...document.querySelectorAll("#sres .amt")].map((e) => parseFloat(e.textContent.replace(/[^\d.]/g, ""))); return document.querySelector("#ssort").value === "high" && a.length ? a : null; });
  assert.deepEqual(amounts, [...amounts].sort((a, b) => b - a));
  await app.tap("#sres .entry");
  await app.waitSheet();
  assert.match(await app.text("#sh-title"), /Edit expense/);
});
