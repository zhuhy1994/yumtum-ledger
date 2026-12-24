// V15 (written before the layout; the tech-lead reviewer's rule, 24 Dec): with the phone's largest text nothing runs off the side, on any screen.
// The apps follow the phone's text size: letters grow, boxes don't. Here Chrome is told to draw letters 2 (or ?text=) times as large, which is what
// Android's web view does; 316 wide is Android's largest text and largest display together. The website's own text keeps its size.
(async () => {
  const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms)), R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const scale = () => { const d = document.body.appendChild(Object.assign(document.createElement("div"), { textContent: "X", style: "position:absolute;visibility:hidden;font-size:100px;line-height:1" })), h = d.getBoundingClientRect().height; d.remove(); return h / 100; }; // a 100 px letter, measured
  const root = document.documentElement, k = +(new URLSearchParams(location.search).get("text") || 2);
  // every letter and every button on the screen that's open: off the side, wider than its own button, or cut
  const audit = () => { const out = [], seen = new Set(), add = (e, why) => { const id = e.id ? "#" + e.id : e.tagName.toLowerCase() + (e.classList.length ? "." + [...e.classList].slice(0, 2).join(".") : ""), k = id + why.split(" ")[0]; if (!seen.has(k)) { seen.add(k); out.push(id + " " + why + " «" + e.textContent.trim().slice(0, 22) + "»"); } };
  const top = document.querySelector(".confirm") || document.querySelector("#sheet") || document.querySelector(".searchpanel") || document.querySelector(".wrap");
  for (const e of [...top.querySelectorAll("*"), ...document.querySelectorAll(".tabbar *")]) { if (e.closest("svg,option,script,style,.vh,[hidden]")) continue; const s = getComputedStyle(e); if (s.visibility === "hidden" || s.display === "none" || +s.opacity === 0) continue; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    let sc = e.parentElement, inside = false; while (sc && sc !== document.body) { const o = getComputedStyle(sc); if (/auto|scroll/.test(o.overflowX) && !/sheet|sp-body/.test(sc.className + sc.id) && sc.scrollWidth > sc.clientWidth + 1) inside = true; sc = sc.parentElement; } if (inside) continue;
    const texts = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    for (const n of texts) { const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) if (q.right > innerWidth - 2 || q.left < 2) add(e, "off-the-side " + Math.round(q.left) + "–" + Math.round(q.right)); }
    if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) { if (r.right > innerWidth + 1 || r.left < -1) add(e, "off-the-side " + Math.round(r.left) + "–" + Math.round(r.right)); if (e.tagName === "BUTTON" && e.scrollWidth > e.clientWidth + 2) add(e, "overflows " + e.scrollWidth + ">" + e.clientWidth); }
    if (texts.length && /hidden|clip/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 2) add(e, "cut"); }
  return { n: out.length, out: out.slice(0, 16), page: document.documentElement.scrollWidth - innerWidth }; };
  await until(() => document.querySelectorAll(".entry").length > 5); t("A1", "on the website the text keeps its size, and nothing is rearranged", scale() === 1 && !root.classList.contains("big"), scale());
  for (const p of ["text-size-adjust", "-webkit-text-size-adjust"]) root.style.setProperty(p, k * 100 + "%"); dispatchEvent(new Event("resize")); await wait(300);
  t("A2", `the text is ${k} times as large, and the page knows`, Math.abs(scale() - k) < 0.05 && root.classList.contains("big") === (k >= 1.35), [scale(), root.className]);
  const look = async (id, name) => { await wait(700); const a = audit(); t(id, `${name}: every word and button is on the screen, whole`, !a.n && a.page <= 0, a); };
  $('[data-tab="log"]').click(); await look("B1", "the Log");
  const dock = [...document.querySelectorAll(".tabbar button")].map((b) => b.getBoundingClientRect()); t("B2", "the dock's five buttons are at least 44 by 44", dock.length === 5 && dock.every((r) => r.width >= 44 && r.height >= 44), dock.map((r) => [r.width, r.height]));
  $("#fab").click(); await until(() => $("#sheet")); await look("C1", "the Add form"); $(".sheet").scrollTop = 1e6; await look("C2", "its lower half"); $(".sheet").scrollTop = 0;
  const amt = $("#f-amt"); amt.value = "3.21"; amt.dispatchEvent(new Event("input", { bubbles: true })); $('#sheetroot [aria-label="Close"]').click(); await until(() => $(".confirm")); await look("C3", "a question"); $('.confirm [data-c="1"]').click(); await until(() => !$("#sheet")); await wait(700);
  $("#searchbtn").click(); await until(() => $("#sq")); await look("D1", "Search"); [...document.querySelectorAll("#searchroot button")].find((b) => /^Done$/.test(b.textContent.trim())).click(); await wait(500);
  $('[data-tab="summary"]').click(); await look("E1", "Summary, Food habits"); $('[data-act="sumtab"][data-v="budget"]').click(); await look("E2", "Summary, Budget");
  $('[data-tab="settings"]').click(); await look("F1", "Settings");
  for (const b of [...document.querySelectorAll("#main [data-setpage]")].map((x) => x.dataset.setpage)) { const x = $(`#main [data-setpage="${b}"]`); if (!x) continue; x.click(); await look("F2 " + b, "Settings, " + b); const back = $("#main .backlink"); if (back) back.click(); await wait(250); }
  return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})();
