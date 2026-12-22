// The design lab: every state of Summary's change language, rendered with the app's real CSS, measured in the current theme.
// Add a state by adding one line to SPECIMENS. Try a colour without touching the app:
//   LAB_CSS=':root{--chg-note:#7C3AED}' SHOTS=/tmp node .audit/run.mjs design-dark     (the sheet is saved as design-dark.png)
(async () => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)], wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const SPECIMENS = [ // id, html, and which other states it must stay apart from at a glance (ΔE)
    { id: "up", html: `<span class="dl up">▲ up 46%</span>` },
    { id: "down", html: `<span class="dl down">▼ down 23%</span>`, apart: ["up"] },
    { id: "kept", html: `<span class="kept">Maintained</span>`, gradient: ["--kept-a", "--kept-b"] },
    { id: "same", html: `<table class="tbl"><tr><td><small class="chg kept">same</small></td></tr></table>`, gradient: ["--kept-a", "--kept-b"] },
    { id: "new", html: `<span class="dl new">new</span>` },
    { id: "newCell", html: `<table class="tbl"><tr><td class="cnt">7<small class="chg new">new</small></td></tr></table>` },
    { id: "few", html: `<span class="dl few">Few visits in Sep</span>` },
    { id: "little", html: `<span class="dl few">Little spend in Sep</span>` },
    { id: "more", html: `<span class="rp-badge more">More visits · 1.6×</span>` },
    { id: "less", html: `<span class="rp-badge less">Less spend · 1.8×</span>`, apart: ["more"] },
    { id: "tile", html: `<span class="rp-tile"><span>31 days logged</span><span>vs 20 days logged</span></span>`, apart: ["more", "less"] },
    { id: "person", html: `<span class="tag ptag" style="--pc:var(--p1)">Alex</span>` },
    { id: "cat", html: `<span class="tag cat" style="--tc:var(--c2)">Supermarket</span>` },
    { id: "card", html: `<span class="tag cc">Credit card</span>` },
    { id: "badge", html: `<span class="ncbadge">Not counted</span>` },
    { id: "chgUp", html: `<table class="tbl"><tr><td><small class="chg up">▲ $2.40</small></td></tr></table>` },
    { id: "chgDown", html: `<table class="tbl"><tr><td><small class="chg down">▼ 23%</small></td></tr></table>` },
  ];
  const HUES = ["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8"];

  // colours as the browser resolved them (color-mix included), blended over what's behind
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (css) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = "#000"; cv.fillStyle = css; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lin = (c) => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
  const lum = (c) => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const oklab = (c) => { const [r, g, b] = c.slice(0, 3).map(lin), l = .4122 * r + .5363 * g + .0514 * b, m = .2119 * r + .6807 * g + .1074 * b, s = .0883 * r + .2817 * g + .63 * b, [a, d, e] = [l, m, s].map(Math.cbrt); return [.2105 * a + .7936 * d - .0041 * e, 1.978 * a - 2.4286 * d + .4506 * e, .0259 * a + .7828 * d - .8087 * e]; };
  const dE = (a, b) => { const A = oklab(a), B = oklab(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) * 100; };
  const token = (name) => rgba(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
  const behind = (el) => { const stack = []; for (let n = el; n; n = n.parentElement) stack.push(rgba(getComputedStyle(n).backgroundColor)); return stack.reverse().reduce((acc, c) => over(c, acc), [255, 255, 255, 1]); };

  await wait(500);
  const dark = matchMedia("(prefers-color-scheme: dark)").matches, theme = dark ? "dark" : "light";
  const lab = document.createElement("div"); lab.id = "lab"; lab.className = "card";
  lab.style.cssText = "position:fixed;inset:0;z-index:99;overflow:auto;border-radius:0;display:grid;grid-template-columns:1fr auto;gap:10px 12px;align-content:start;padding:16px";
  lab.innerHTML = `<h2 style="grid-column:1/-1;margin:0">Design lab · ${theme}</h2>` + SPECIMENS.map((s) => `<span class="muted" style="font-size:12px">${s.id}</span><span class="spec" data-id="${s.id}">${s.html}</span>`).join("") +
    `<span class="muted" style="font-size:12px">groups</span><span class="spec-hues">${HUES.map((h) => `<i style="display:inline-block;width:14px;height:14px;border-radius:50%;margin-left:4px;background:var(--${h})"></i>`).join("")}</span>`;
  document.body.appendChild(lab); await wait(60);

  const seen = {};
  SPECIMENS.forEach((s) => {
    const box = lab.querySelector(`[data-id="${s.id}"]`), el = box.querySelector("small") || box.firstElementChild, cs = getComputedStyle(el), bg = behind(el);
    const cols = s.gradient ? s.gradient.map(token) : [over(rgba(cs.color), bg)];
    cols.forEach((c, i) => { const r = contrast(c, bg); t(`${s.id}-contrast${s.gradient ? i : ""}`, `${theme}: ${s.id} text is readable on its background (4.5:1)`, r >= 4.5, r.toFixed(2)); });
    t(`${s.id}-words`, `${s.id} says it in a word or an arrow, so colour is never the only signal`, /[\w▲▼]/.test(el.textContent));
    t(`${s.id}-size`, `${s.id} is at least 12 px`, parseFloat(cs.fontSize) >= 12, cs.fontSize);
    seen[s.id] = { col: cols[0], bg, cols };
  });
  // told apart at a glance: by hue, or by shape where a state has its own
  SPECIMENS.filter((s) => s.apart).forEach((s) => s.apart.forEach((o) => { const tone = { tile: "--chg-note", more: "--chg-more", less: "--chg-less" }, d = tone[s.id] && tone[o] ? dE(token(tone[s.id]), token(tone[o])) : dE(seen[s.id].col, seen[o].col); t(`${s.id}-vs-${o}`, `${theme}: ${s.id} and ${o} look different (ΔE ≥ 8)`, d >= 8, d.toFixed(1)); }));
  const paint = (id) => { const box = lab.querySelector(`[data-id="${id}"]`), el = box.querySelector(".kept"); return getComputedStyle(el).backgroundImage; };
  { const nc = lab.querySelector('[data-id="newCell"]'), num = document.createRange(); num.selectNode(nc.querySelector("td").firstChild); const a = num.getBoundingClientRect(), b = nc.querySelector("small").getBoundingClientRect();
    t("new-under", `${theme}: in a table cell "new" sits under the number, as wide as the word`, b.top >= a.bottom - 2 && b.width < 44 && parseFloat(getComputedStyle(nc.querySelector("small")).paddingLeft) >= 6 && b.width > 30, [a.bottom, b.top, b.width]); }
  t("same-paint", `${theme}: "same" is painted exactly like "Maintained"`, paint("same") === paint("kept"), [paint("same"), paint("kept")]);
  // no group hue may be confused with the app's own green
  const accent = token("--accent"), near = HUES.map((h) => [h, dE(token("--" + h), accent)]).filter(([, d]) => d < 8);
  t("hues-vs-theme", `${theme}: no group colour sits on the theme green (ΔE ≥ 8)`, !near.length, near);
  const nw = lab.querySelector('[data-id="new"] .dl'), nwBg = rgba(getComputedStyle(nw).backgroundColor), nearNew = HUES.filter((h) => dE(token("--" + h), nwBg) < 20);
  t("new-shape", `${theme}: "new" is a filled pill, far from every group colour`, nwBg[3] === 1 && !nearNew.length, nearNew);
  if (window.__shot) await __shot("design-" + theme);
  lab.remove();
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
