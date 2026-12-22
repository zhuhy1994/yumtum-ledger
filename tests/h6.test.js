// V13.6 H6: in the Add sheet, a type's name chips keep the order they first showed in while the app is open (a save
// that changes the counts never swaps them), and the type chips follow the order in Settings (renaming one moves none).
(async () => {
  const F = window.__fake, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const open = async (type) => { $("#fab").click(); await wait(400); $(`[data-f-type="${type}"]`).click(); await wait(200); };
  const close = async () => { $('[data-act="close"]').click(); await wait(300); if ($(".confirm")) { $('.confirm [data-c="1"]').click(); await wait(300); } };
  const names = () => $$("[data-f-venue]").filter((b) => !b.hidden).map((b) => b.dataset.fVenue);
  const typeIds = () => $$("[data-f-type]").map((b) => b.dataset.fType);
  await wait(800);
  const types = (F.docs["config/settings"].fnbTypes || []).filter((x) => !x.archived).map((x) => x.id);
  // a type with at least two name chips (3+ visits each) to compare
  let TY = null;
  for (const id of types) { await open(id); if (names().length >= 2) { TY = id; break; } await close(); }
  t("T1", "type chips follow the order in Settings", JSON.stringify(typeIds()) === JSON.stringify(types), [typeIds(), types]);
  const before = names();
  t("N0", "a type has at least two name chips to compare", before.length >= 2, before);
  await close();
  // the last chip gets logged often (as a save from this phone would), enough to outrank the first
  const ym = "2026-11", cur = F.docs["months/" + ym].entries, last = before[before.length - 1];
  const more = Array.from({ length: 40 }, (_, i) => ({ id: "h6x" + i, d: "2026-11-2" + (i % 8), a: 5, c: "fnb", t: TY, pl: last, n: last, w: "both", o: 50 + i, vt: null }));
  F.push("months/" + ym, { ...F.docs["months/" + ym], entries: [...cur, ...more] }); await wait(400);
  await open(TY);
  const after = names();
  t("N1", "after the counts change, the chips that were there keep their order", JSON.stringify(after.filter((v) => before.includes(v))) === JSON.stringify(before.filter((v) => after.includes(v))), [before, after]);
  await close();
  // rename a type in the middle of the others: nothing moves
  const s = JSON.parse(JSON.stringify(F.docs["config/settings"])), mid = s.fnbTypes.filter((x) => !x.archived && !["breakfast", "brunch", "lunch", "dinner"].includes(x.id))[1];
  if (mid) { mid.name = "A much longer type name here"; F.push("config/settings", s); await wait(400); }
  await open(TY);
  t("T2", "renaming a type moves no chip", !!mid && JSON.stringify(typeIds()) === JSON.stringify(types), typeIds());
  const box = $('[aria-label="Other types"]'), rows = box ? [...box.children].map((b) => Math.round(b.getBoundingClientRect().top)) : [];
  t("T3", "other types read row by row in that order (no chip sits above an earlier one)", rows.every((y, i) => !i || y >= rows[i - 1]), rows);
  t("T4", "and none is hidden", box && [...box.children].every((b) => !b.hidden), box && box.children.length);
  await close();
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
