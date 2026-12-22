// The layout half of the design lab: the Summary report on the made-up ledger, measured at the narrowest and a large phone.
// Nothing may stick out past the card's padding, and every month name must fit beside the days-logged tile.
(async () => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const W = innerWidth, MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  await wait(700);
  $('[data-tab="log"]').click(); await wait(60);
  for (let i = 0; i < 6 && $("#mlabel").textContent !== "October 2026"; i++) { $("#prev").click(); await wait(40); }
  $('[data-tab="summary"]').click(); await wait(200);
  $$('[data-act="sumtab"]').find((b) => /Food/.test(b.textContent)).click(); await wait(250);

  // everything that must keep inside the card's padding, month by month
  const PARTS = ".dl,.rp-by,.rp-badge,.rp-tile,.kept,.rp-amt,.rp-name,.rp-k,.tnotes .ttxt";
  for (const ym of ["Oct", "Sep", "Aug", "Jul"]) {
    const card = $("#reportcard"), cs = getComputedStyle(card), box = card.getBoundingClientRect();
    const right = box.right - parseFloat(cs.paddingRight) + 0.5, left = box.left + parseFloat(cs.paddingLeft) - 0.5;
    const out = $$(PARTS, card).filter((el) => { const r = el.getBoundingClientRect(); return r.width && (r.right > right || r.left < left); }).map((el) => el.textContent.trim().slice(0, 24));
    t(`fit-${ym}`, `${W}px ${ym}: every part keeps inside the card's padding`, !out.length, out);
    const k = $$(".rp-k", card).filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent);
    t(`label-${ym}`, `${W}px ${ym}: labels wrap in their column`, !k.length, k);
    t(`zero-${ym}`, `${W}px ${ym}: no "(+0)" or "(+$0)"`, !/\(\+\$?0\)/.test(card.textContent), card.textContent.match(/.{20}\(\+\$?0\)/));
    t(`side-${ym}`, `${W}px ${ym}: no sideways scroll`, document.documentElement.scrollWidth <= W);
    $("#prev").click(); await wait(250);
  }

  // Little patterns: every reading inside its card
  { const pc = $("#patterncard"); if (pc) { const b = pc.getBoundingClientRect(), pad = parseFloat(getComputedStyle(pc).paddingRight);
    const out = $$(".rd, .rd-ba span, .rd-k .tag", pc).filter((el) => el.getBoundingClientRect().right > b.right - pad + 0.5).map((el) => el.textContent.trim().slice(0, 24));
    t("patterns-fit", `${W}px: every reading keeps inside its card`, !out.length, out); } }

  // every month name against the tile, the longest in the widest days. "Oct" is where the tile is known to show.
  for (let i = 0; i < 4; i++) { $("#next").click(); await wait(120); }
  await wait(150);
  const h2 = $("#reportcard .rp-head h2"), tile = $("#reportcard .rp-tile"), keep = h2 && h2.firstChild.nodeValue;
  t("tile-there", `${W}px: the tile shows on a month with different days logged`, !!tile);
  if (tile) {
    tile.firstElementChild.textContent = "31 days logged"; tile.lastElementChild.textContent = "vs 31 days logged";
    const bad = [], lines = {};
    MONTHS.forEach((m, i) => {
      const words = `${m} vs ${MONTHS[(i + 11) % 12]}`; h2.firstChild.nodeValue = words;
      const a = h2.getBoundingClientRect(), b = tile.getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(h2.firstChild); lines[m] = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
      if (a.right > b.left || h2.scrollWidth > h2.clientWidth + 1) bad.push(words);
    });
    h2.firstChild.nodeValue = keep;
    t("month-names", `${W}px: all 12 month names clear the tile`, !bad.length, bad);
    t("month-lines", `${W}px: a title takes at most 2 lines`, Object.values(lines).every((n) => n <= 2), lines);
    const b = tile.getBoundingClientRect(), a = $("#reportcard .rp-head").getBoundingClientRect();
    t("tile-top", `${W}px: tile sits at the title's top right`, Math.abs(b.right - a.right) < 1 && b.top - a.top < 2, [b.right, a.right, b.top, a.top]);
  }
  $('[data-tab="settings"]').click(); await wait(120);
  const rows = $$(".setrow.ft").map((r) => { const box = r.querySelector(".infield").getBoundingClientRect(), tick = r.querySelector(".toggle, .ftgap").getBoundingClientRect(), x = r.querySelector(".x, .xgap").getBoundingClientRect(); return { one: Math.abs(box.top - tick.top) < 24 && Math.abs(box.top - x.top) < 24, w: Math.round(box.width) }; });
  t("types-row", `${W}px: every F&B type sits in one row: name, Meal, ×`, rows.length > 4 && rows.every((r) => r.one), rows);
  t("types-len", `${W}px: every name box is one length`, new Set(rows.map((r) => r.w)).size === 1, rows.map((r) => r.w));
  const ib = $$(".infbtn span").map((b) => { const r = b.getBoundingClientRect(), f = b.closest(".infield").getBoundingClientRect(); return r.left >= f.left && r.right <= f.right + 0.5; });
  t("types-btn", `${W}px: the styles button stays inside its box`, ib.length && ib.every(Boolean), ib);
  if (window.__shot) await __shot("layout-" + W);
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
