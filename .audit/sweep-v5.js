// v5 sweep: every screen state, measured with probe-core (contrast, tap targets, overflow) plus font floor and sideways scroll.
(async () => {
  const src = await fetch("/.audit/probe-core.js?" + Date.now()).then((r) => r.text());
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const q = (s) => document.querySelector(s);
  const click = async (el) => { if (!el) throw new Error("missing control"); el.click(); await wait(120); };
  const states = [
    ["log", async () => { await click(q('[data-tab="log"]')); }],
    // v7.5: the longest row: name, remark, person and credit card tags together, at 320 px
    ["log long remark", async () => { await click(q("#fab")); const set = (sel, v) => { const i = q(sel); i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); };
      await click(q('[data-f-type="dinner"]')); set("#f-amt", "88.8"); set("#f-venue", "Grandma Orchid Thai Food Restaurant"); set("#f-rm", "Punggol hawker, 4 pax, delivery, after the film");
      await click(q('[data-f-who="sam"]')); await click(q('[data-f-pay="@credit"]')); q("#sheet").requestSubmit(); await wait(300); }],
    ["edit sheet with remark", async () => { const b = [...document.querySelectorAll(".entry")].find((x) => x.querySelector(".rm")); await click(b); }],
    ["edit sheet suggestions", async () => { const i = q("#f-venue"); i.focus(); i.value = "S"; i.dispatchEvent(new Event("input", { bubbles: true })); await wait(100); }],
    ["edit sheet close", async () => { await click(q('[data-act="close"]')); }],
    ["log+filter", async () => { await click(q('[data-act="ftoggle"]')); }],
    ["summary food", async () => { await click(q('[data-tab="summary"]')); await click(q('[data-act="sumtab"][data-v="food"]')); }],
    ["summary trend", async () => { await click(q('.legend .li[data-trend="f:coffee"]')); }],
    ["summary prev month", async () => { await click(q('.mstep [data-v="-1"]')); }],
    ["summary back", async () => { await click(q('.mstep [data-v="1"]')); await click(q('[data-act="trendclose"]')); }],
    ["summary budget", async () => { await click(q('[data-act="sumtab"][data-v="budget"]')); }],
    // v8: delete one entry so Settings shows "Recently deleted"
    ["deleted one", async () => { await click(q('[data-tab="log"]')); await click(q(".entry[data-edit]")); await click(q('[data-act="delete"]')); await click(q('.confirm [data-c="1"]')); await wait(400); }],
    ["settings", async () => { await click(q('[data-tab="settings"]')); }],
    ["search empty", async () => { await click(q("#searchbtn")); }],
    ["search typo", async () => { const i = q("#sq"); i.value = "explored"; i.dispatchEvent(new Event("input", { bubbles: true })); await wait(200); }],
    ["search what panel", async () => { await click(q('[data-act="spanel"][data-v="what"]')); }],
    ["search close", async () => { await click(q('[data-act="sclose"]')); }],
    ["add sheet", async () => { await click(q("#fab")); }],
  ];
  const out = [];
  for (const [name, go] of states) {
    try { await go(); } catch (e) { out.push({ name, error: String(e) }); continue; }
    const r = JSON.parse(eval(src));
    const vis = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
    // rendered size: SVG text scales with its chart, so multiply by the drawn width ÷ the viewBox width
    const px = (el) => { const f = parseFloat(getComputedStyle(el).fontSize), svg = el.closest && el.closest("svg"); if (!svg || !svg.viewBox || !svg.viewBox.baseVal || !svg.viewBox.baseVal.width) return f; return f * svg.getBoundingClientRect().width / svg.viewBox.baseVal.width; };
    const tiny = [...document.querySelectorAll("body *")].filter((el) => el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && vis(el) && px(el) < 11.9).map((el) => el.tagName + ":" + px(el).toFixed(1) + "px:" + el.textContent.trim().slice(0, 20));
    const vw = document.documentElement.clientWidth;
    const over = [...document.querySelectorAll("body *")].filter((el) => vis(el) && el.getBoundingClientRect().right > vw + 0.5 && !el.closest(".tip")).slice(0, 5).map((el) => el.tagName + "." + el.className);
    // selected states must read at a glance: the selected segment vs its track (WCAG 1.4.11 asks 3:1 for state indicators)
    const cv = document.createElement("canvas").getContext("2d");
    const rgb = (c) => { cv.fillStyle = "#000"; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
    const solid = (el) => { let e = el, layers = []; while (e) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } e = e.parentElement; } let out = [255, 255, 255]; for (const c of layers.reverse()) out = out.map((v, i) => v * (1 - c[3]) + c[i] * c[3]); return out; };
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const seg = document.querySelector(".subtabs .chip[aria-pressed=true]");
    // the indicator is the segment's fill or its outline, whichever stands out more from the track
    const ringCol = seg ? (getComputedStyle(seg).boxShadow.match(/rgba?\([^)]*\)|color\([^)]*\)/g) || []).map((c) => rgb(c)).filter((c) => c[3] > 0.5).map((c) => c.slice(0, 3)) : [];
    const segRatio = seg ? +Math.max(ratio(solid(seg), solid(seg.parentElement)), ...ringCol.map((c) => ratio(c, solid(seg.parentElement)))).toFixed(2) : null;
    const dark = matchMedia("(prefers-color-scheme: dark)").matches;
    const segOk = segRatio === null || segRatio >= 3;
    out.push({ name, segRatio, segOk, sideways: document.documentElement.scrollWidth > vw, over, contrastFail: r.contrast.failures.length, contrast: r.contrast.failures.slice(0, 4), tapSmall: r.tapTargets.tooSmall.slice(0, 6), unnamed: r.naming.unnamed.slice(0, 4), tiny: tiny.slice(0, 5) });
  }
  const sh = q("#sheetroot .sheet"); if (sh) { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await wait(150); }
  return JSON.stringify(out);
})()
