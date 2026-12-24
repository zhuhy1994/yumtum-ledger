// V15 (written before the changes): the demo's bar at the top, in two rows, and who made it, at the foot of the demo's Settings (the owner's words, 24 Dec).
// Runs on .audit/index-demo.html at 320, 360 and 440 wide, light and dark, and in the apps.
(async () => {
  const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms)), R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const css = (e) => getComputedStyle(e), box = (e) => e.getBoundingClientRect(), app = !!window.YumTumShell, CODE = "https://github.com/zhuhy1994/yumtum-ledger";
  const nums = (c) => c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), lum = (c) => { const [r, g, b] = nums(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  // how many lines the letters are on (only the letters: a link's tap area is taller than its line)
  const lines = (e) => { const tops = new Set(), w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const r = document.createRange(); r.selectNodeContents(n); [...r.getClientRects()].forEach((q) => tops.add(Math.round(q.bottom / 4))); } return tops.size; };
  await until(() => document.querySelectorAll(".entry").length > 3 && $("#demo-bar"));

  // ---- 1. the bar
  const bar = $("#demo-bar"), say = bar.querySelector("span"), code = bar.querySelector("a"), over = $("#demo-reset"), pills = [code, over, $("#demo-out")].filter(Boolean);
  t("B1", "the first row says it's a demo, on one line", say.textContent === `Demo · sample data, kept in this ${app ? "app" : "browser"}` && lines(say) === 1, [say.textContent, lines(say)]);
  t("B2", "the second row: See the code on GitHub on the left, Start over on the right", !!code && code.textContent === "See the code on GitHub" && over.textContent === "Start over" && box(code).top >= box(say).bottom - 1 && Math.abs(box(code).top - box(over).top) < 1 && box(code).right < box(over).left, code && [box(say).bottom, box(code).top, box(over).top]);
  t("B3", "the code opens beside the demo, not in its place", !!code && code.href === CODE && code.target === "_blank" && code.rel.includes("noopener"), code && [code.href, code.target]);
  t("B4", "both look the same, without an underline, and are 44 high", pills.every((p) => box(p).height >= 44 && !/underline/.test(css(p).textDecorationLine) && css(p).borderTopWidth === css(over).borderTopWidth && Math.abs(parseFloat(css(p).borderTopWidth) - 1) < 0.5 && css(p).borderTopLeftRadius === css(over).borderTopLeftRadius && css(p).fontSize === css(over).fontSize && css(p).fontWeight === css(over).fontWeight && css(p).color === css(over).color && lines(p) === 1), pills.map((p) => [box(p).height, css(p).borderTopWidth, css(p).textDecorationLine, css(p).fontWeight, lines(p)]));
  t("B5", "everything in it is on the screen and can be read (4.5 to 1)", [say, ...pills].every((p) => box(p).left >= 0 && box(p).right <= innerWidth) && document.documentElement.scrollWidth <= innerWidth && contrast(css(bar).color, css(bar).backgroundColor) >= 4.5, [pills.map((p) => [box(p).left, box(p).right]), innerWidth, contrast(css(bar).color, css(bar).backgroundColor)]);
  if (app) t("B6", "in the apps, Close demo is there too", !!$("#demo-out"));
  scrollTo(0, 600); await wait(300); t("B7", "it scrolls away with the page", box(bar).bottom <= 0, box(bar).bottom); scrollTo(0, 0); await wait(200);
  const atEdge = (x) => { const e = document.elementFromPoint(x, box(say).top + 2); return !!e && bar.contains(e); }; // what's drawn there: the page clips what goes past its own box
  t("B9", "the bar is drawn from side to side, up to the top", atEdge(1) && atEdge(innerWidth - 2) && box(bar).top <= 0.5, [atEdge(1), atEdge(innerWidth - 2), box(bar).top]);
  t("B8", "the label by the name still says where changes are kept", /Saved in this (browser|app)/.test($("#sync").textContent), $("#sync").textContent);

  // ---- 2. who made it
  $('[data-tab="settings"]').click(); await wait(400);
  const who = $(".credit"), ver = $(".appver"), P = who ? [...who.querySelectorAll("p")] : [], link = who && who.querySelector("a"), said = P.map((p) => p.textContent.replace(/\s+/g, " ").trim());
  t("C1", "it follows the version line, word for word", !!who && ver.nextElementSibling === who && said.join("|") === "Designed by Huaying, built with Claude.|© 2026 Huaying · PolyForm Noncommercial", said);
  t("C2", "in the version line's style: its size, colour and centring; each stays on one line", P.length === 2 && P.every((p) => css(p).fontSize === css(ver).fontSize && css(p).color === css(ver).color && css(p).textAlign === "center") && css(ver).fontSize === "13px" && css(link).color === css(ver).color && P.every((p) => lines(p) === 1), P.map((p) => [css(p).fontSize, css(p).color, lines(p)]));
  t("C3", "only the licence's name is a link, to the licence itself", !!link && who.querySelectorAll("a").length === 1 && link.textContent === "PolyForm Noncommercial" && link.href === CODE + "/blob/main/LICENSE" && link.rel.includes("noopener"), link && link.href);
  scrollTo(0, 1e6); await wait(400); const L = link ? box(link) : { height: 0 }, dock = box($(".tabbar")), hit = (y) => link && document.elementFromPoint(L.left + L.width / 2, y);
  t("C4", "the link is 44 high to tap, clear of the tab bar at the end of the page", L.height >= 44 && L.bottom <= dock.top && hit(L.top + 2) === link && hit(L.bottom - 2) === link, [L.height, L.bottom, dock.top]);
  t("C5", "every line fits, with nothing sideways", P.every((p) => { const r = document.createRange(); r.selectNodeContents(p); return [...r.getClientRects()].every((q) => q.left >= 0 && q.right <= innerWidth); }) && document.documentElement.scrollWidth <= innerWidth, [innerWidth, document.documentElement.scrollWidth]);
  t("C6", "it can be read (4.5 to 1)", contrast(css(ver).color, css(document.body).backgroundColor) >= 4.5, [css(ver).color, css(document.body).backgroundColor]);
  t("C7", "it isn't in the bar at the top", !/Designed by/.test(bar.textContent)); scrollTo(0, 0);
  for (const tab of ["log", "summary"]) { $(`[data-tab="${tab}"]`).click(); await wait(300); t("C8 " + tab, "nor on this screen", !$(".credit") && !/Designed by/.test(document.body.innerText)); }
  $('[data-tab="log"]').click();
  return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})();
