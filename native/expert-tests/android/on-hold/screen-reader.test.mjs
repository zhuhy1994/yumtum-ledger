// ON HOLD until a later release (the owner's decision). Written, never run. The one command doesn't run this folder.
// To take it up again: move it back to ../suite/.
import assert from "node:assert/strict";
import { check, app, phone } from "../lib/check.mjs";
import { PKG, until } from "../lib/util.mjs";

const said = (n) => [n.text, n.desc, n.hint, ...n.kids.map(said)].filter(Boolean).join(" ").trim();
check("23", "Every control has a name a screen reader can say", async () => {
  const nameless = [];
  const look = async (where, expect) => {
    const all = await until(`${where} in the accessibility tree`, async () => { const t = await phone.a11y(); return t.some((n) => expect.test(said(n))) && t; }, { timeout: 30_000, every: 500 });
    const here = all.filter((n) => n.inWeb && n.pkg === PKG && n.right > n.left && n.bottom > n.top && (n.clickable || /EditText|CheckBox|Spinner|RadioButton/.test(n.cls)));
    assert.ok(here.length > 4, `${where}: only ${here.length} controls reach the screen reader`);
    for (const n of here) if (!said(n)) nameless.push(`${where}: ${n.cls} at ${n.left},${n.top}–${n.right},${n.bottom}`);
  };
  await look("Log", /Add an entry/);
  await app.openAdd();
  await look("Add expense", /Remarks/);
  await app.tap('#sheet [data-act="close"]');
  await app.waitSheet(false);
  await app.tab("summary");
  await look("Summary", /Food habits|Budget/i);
  await app.tab("settings");
  await look("Settings", /Monthly budget/);
  await app.tab("log");
  await app.tap("#searchbtn");
  await look("Search", /Best match/);
  assert.deepEqual(nameless, []);
});

check("24", "With a sheet open, a screen reader can't wander to the page behind it", async () => {
  const names = async () => (await phone.a11y()).filter((n) => n.inWeb).map(said);
  const behind = /Previous month|Search the log|Add an entry/;
  assert.ok((await until("the Log's controls", async () => { const l = await names(); return l.some((t) => behind.test(t)) && l; }, { timeout: 30_000 })).length);
  await app.openAdd();
  const open = await until("the sheet's controls", async () => { const l = await names(); return l.some((t) => /Remarks/.test(t)) && l; }, { timeout: 30_000 });
  assert.deepEqual(open.filter((t) => behind.test(t) && t.length < 60), []);
});
