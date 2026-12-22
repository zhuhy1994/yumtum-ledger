/* Oracle page extractor: runs INSIDE the real app (via .audit/run.mjs --script). Query: months=YYYY-MM,YYYY-MM,...
   Navigates to each month's Summary > Food and returns what is rendered, as plain text, one record per month. */
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const MN = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const q = new URLSearchParams(location.search), months = (q.get("months") || "").split(",").filter(Boolean);
  const v = (l) => { const [m, y] = l.split(" "); return +y * 12 + MN.indexOf(m); };
  const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : null);
  const out = {};
  $('[data-tab="log"]').click(); await wait(80);
  for (const ym of months) {
    const label = MN[+ym.slice(5) - 1] + " " + ym.slice(0, 4);
    for (let i = 0; i < 40 && $("#mlabel").textContent !== label; i++) { $(v(label) < v($("#mlabel").textContent) ? "#prev" : "#next").click(); await wait(30); }
    if ($("#mlabel").textContent !== label) { out[ym] = { error: "cannot reach " + label + " (at " + $("#mlabel").textContent + ")" }; continue; }
    $('[data-tab="summary"]').click(); await wait(60);
    const tab = $$('[data-act="sumtab"]').find((b) => /Food/.test(b.textContent)); if (tab) tab.click(); await wait(120);
    const rc = $("#reportcard"); if (!rc) { out[ym] = { error: "no reportcard" }; $('[data-tab="log"]').click(); await wait(40); continue; }
    const rec = { h2: txt(rc.querySelector("h2")), tile: txt(rc.querySelector(".rp-tile")), empty: txt(rc.querySelector(".empty")), calm: txt(rc.querySelector(".rp-calm")) };
    rec.rows = $$("#reportcard .rp-row").map((r) => ({ name: txt(r.querySelector(".rp-name")), amt: txt(r.querySelector(".rp-amt")), other: r.classList.contains("rp-other"),
      badges: [...r.querySelectorAll(".rp-badge")].map(txt), m: [...r.querySelectorAll(".rp-m")].map((m) => [txt(m.querySelector(".rp-k")), txt(m.querySelector(".rp-v"))]), l: txt(r.querySelector(".rp-l")) }));
    rec.alerts = $$("#reportcard .rp-alert").map((r) => ({ name: txt(r.querySelector(".rp-name")), badges: [...r.querySelectorAll(".rp-badge")].map(txt), m: [...r.querySelectorAll(".rp-m")].map((m) => [txt(m.querySelector(".rp-k")), txt(m.querySelector(".rp-v"))]) }));
    rec.shares = $$("#reportcard .rp-shares li").map((li) => [txt(li.querySelector(".rp-name")), txt(li.querySelector(".rp-v"))]);
    rec.sup = txt(rc.querySelector(".rp-sup"));
    out[ym] = rec;
    $('[data-tab="log"]').click(); await wait(40);
  }
  return JSON.stringify(out);
})()
