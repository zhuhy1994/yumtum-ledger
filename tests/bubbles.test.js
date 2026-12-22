// V14.5 (written before the fix): the Add sheet's bubbles line up on every phone as they do on the owner's (iPhone, 440 wide):
// the four meals share a row, and so do Drinks, Bakery, Desserts and Bites. From 360 wide up, in the phone's own font.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const box = (el) => el.getBoundingClientRect(), shown = (b) => [...b.children].filter((k) => box(k).width > 0);
  const rows = (b) => { const out = []; shown(b).forEach((k) => { const y = box(k).top, r = out.find((x) => Math.abs(x.y - y) < 6); r ? r.k.push(k) : out.push({ y, k: [k] }); }); return out.map((r) => r.k); };
  const say = (b) => rows(b).map((r) => r.map((k) => k.textContent.trim() + " " + box(k).width.toFixed(0)).join(", ")).join(" / ") + " in " + b.clientWidth;
  // whole words, inside their bubble; the bubble inside its box; nothing under 13 px
  const whole = (b) => shown(b).every((k) => k.scrollWidth <= k.clientWidth + 1 && box(k).right <= box(b).right + 1 && box(k).left >= box(b).left - 1 && parseFloat(getComputedStyle(k).fontSize) >= 13);
  const marks = (b) => shown(b).filter((k) => { const m = k.querySelector(".mk"); return m && box(m).width > 0; }).length;
  await until(() => $$(".entry").length > 5); $('[data-tab="log"]').click(); await wait(200); $("#fab").click(); await until(() => !!$("#sheet")); await wait(500);
  const meals = $("#f-fnb .chips.meals"), types = $("#f-fnb .chips[data-pack='order']");

  t("M1", "the four meals share one row, whole", meals && rows(meals).length === 1 && shown(meals).length === 4 && whole(meals), meals && say(meals));
  t("M2", "with their dots wherever there's room, all or none", [0, 4].includes(marks(meals)) && (meals.clientWidth < 345 || marks(meals) === 4), [marks(meals), meals.clientWidth]);
  t("T1", "Drinks, Bakery, Desserts and Bites share one row, in that order", rows(types).length === 1 && rows(types)[0].map((k) => k.textContent.trim()).join() === "Drinks,Bakery,Desserts,Bites", say(types));
  t("T2", "each one whole, inside the sheet, with its mark", whole(types) && marks(types) === 4, [say(types), marks(types)]);
  t("T3", "they start at the sheet's left edge, like the row above", Math.abs(box(shown(types)[0]).left - box(shown(meals)[0]).left) < 1.5, [box(shown(types)[0]).left, box(shown(meals)[0]).left]);
  t("T4", "bubbles in a row are the same height, evenly spaced", (() => { const r = rows(types)[0], h = r.map((k) => Math.round(box(k).height)), g = r.slice(1).map((k, i) => Math.round(box(k).left - box(r[i]).right)); return new Set(h).size === 1 && new Set(g).size <= 1; })(), say(types));
  const edge = box($("#f-mode") || $("#f-cats")).right, late = [["meals", meals], ["types", types], ["name", $("#f-venue") && box($("#f-venue")).width ? $("#f-venue") : $("#f-name")], ["date", $("#f-date-btn")]].map(([n, e]) => [n, Math.round((box(e).right - edge) * 10) / 10]);
  t("T6", "every row ends at the sheet's right edge or before it: nothing sticks out", late.every(([, d]) => d < 1.5), late);
  // choosing one changes no positions: a bubble never jumps to another row under the finger
  const before = shown(types).map((k) => Math.round(box(k).top)); shown(types)[3].click(); await wait(400);
  const again = $("#f-fnb .chips[data-pack='order']");
  t("T5", "choosing Bites keeps everything in its row", rows(again).length === 1 && whole(again) && shown(again).map((k) => Math.round(box(k).top)).every((y, i) => Math.abs(y - before[i]) < 3), say(again));
  shown($("#f-fnb .chips.meals"))[2].click(); await wait(300);
  t("P1", "From and Paid with: every bubble whole and inside the sheet", ["#f-who", "#f-pay"].every((s) => whole($(s))), ["#f-who", "#f-pay"].map((s) => say($(s))));
  t("P2", "no row holds one bubble that would fit on the row above", ["#f-who", "#f-pay"].every((s) => { const b = $(s), r = rows(b), gap = parseFloat(getComputedStyle(b).columnGap); return r.every((x, i) => !i || x.length > 1 || r[i - 1].reduce((n, k) => n + box(k).width + gap, 0) + box(x[0]).width > b.clientWidth); }), say($("#f-pay")));
  t("Z1", "nothing scrolls sideways", document.documentElement.scrollWidth <= innerWidth && $(".sheet").scrollWidth <= $(".sheet").clientWidth + 1);
  $('#sheetroot [aria-label="Close"]').click(); await wait(400);
  return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})();
