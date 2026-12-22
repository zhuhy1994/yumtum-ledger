// V13.6 H3: when typing switches search from the month on screen to every month, the summary says "Searching all
// months", with one tap back to the month it came from. Picking months by hand doesn't show it.
(async () => {
  const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const type = async (v) => { const q = $("#sq"); q.value = v; q.dispatchEvent(new Event("input", { bubbles: true })); await wait(250); };
  const sum = () => ($("#ssum") ? $("#ssum").innerText.replace(/\s+/g, " ").trim() : "");
  const when = () => ($('[data-act="spanel"][data-v="when"]') || {}).textContent || "";
  await wait(800);
  $("#searchbtn").click(); await wait(300);
  t("S0", "search opens on the month on screen", !!$("#sq") && /Nov/.test(when()), when());
  await type("lunch");
  t("S1", "typing says Searching all months", /^Searching all months · Only November 2026/.test(sum()), sum());
  const b = $('[data-act="sonly"]'), r = b && b.getBoundingClientRect();
  t("S2", "the way back is one button, a full tap target", !!b && r.height >= 44 && r.right <= innerWidth, r && [r.height, r.right]);
  const n1 = +((sum().match(/(\d+) entr/) || [])[1] || 0);
  b.click(); await wait(300);
  const n2 = +((sum().match(/(\d+) entr/) || [])[1] || 0);
  t("S3", "one tap goes back to this month, keeping the words", /Nov/.test(when()) && $("#sq").value === "lunch" && !/Searching all months/.test(sum()) && n2 > 0 && n2 < n1, [when(), $("#sq").value, n1, n2]);
  await type(""); await type("kopi");
  t("S4", "typing again after clearing says it again", /Searching all months/.test(sum()), sum());
  $('[data-act="spanel"][data-v="when"]').click(); await wait(200); const any = $('[data-sm=""]'); any.click(); await wait(250);
  t("S5", "choosing Any month by hand doesn't add the note", !/Searching all months/.test(sum()), sum());
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
