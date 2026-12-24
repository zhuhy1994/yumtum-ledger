// V15 (written before the changes): small wording fixes. A share under 1% says so instead of 0%; "~" is never doubled on $10,000 and more; and the
// readings' caption doesn't talk about "you". Runs on .audit/index-web.html as Alex, with made-up data.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms)), R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const set = (q, v) => { const e = $(q); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); };
  const tab = async (n) => { $(`[data-tab="${n}"]`).click(); await wait(500); };
  const add = async (type, amt) => { await tab("log"); $("#fab").click(); await until(() => $("#sheet")); await wait(350); $(`[data-f-type="${type}"]`).click(); set("#f-amt", amt); await wait(100); $("#sheet").requestSubmit(); await until(() => !$("#sheet")); await wait(400); };
  await until(() => $$(".entry").length > 5);
  await tab("summary"); t("W1", "the readings say who favours what", /^Little patterns\s*Who favours what, and what changed/.test($("#patterncard h2").textContent), $("#patterncard h2").textContent.slice(0, 80));


  await tab("settings"); set("#budget-amt", "123456"); await wait(200); const save = $$("#main button").find((b) => /^Save/.test(b.textContent.trim()) && b.offsetParent); if (save) save.click(); await wait(400);
  const ok = $$(".confirm button").find((b) => /November|only|Save|Yes/.test(b.textContent)); if (ok) ok.click(); await wait(500);
  await add("dinner", "45678.91"); await tab("log"); const card = $("#budget").textContent;
  t("M1", "a week's guide over $10,000 has one ~", /~\$[\d.]+k/.test(card) && !/~~/.test(card), card.slice(0, 260));
  await tab("summary");
  const row = $$("#splitcard .li").find((x) => /Bites/.test(x.textContent)); t("P1", "a share under 1% says so, not 0%", !!row && /<1% of F&B/.test(row.textContent) && !/\b0% of F&B/.test($("#main").textContent), row && row.textContent);
  const rep = $$("#main .rp-shares li, #main .rp-row").filter((x) => /Bites/.test(x.textContent)).map((x) => x.textContent); t("P2", "in the monthly report too", rep.length > 0 && rep.every((x) => !/(^|[^\d.])0%/.test(x)), rep);
  $("#splitcard .li[data-trend]").click(); await wait(500); const all = $("#main").textContent + $$("#main svg text").map((x) => x.textContent).join(" "), at = all.indexOf("~~"); t("M2", "nor is it doubled where a trend says what the month is on pace for", /on pace for ~\$[\d.]+k/.test(all) && at < 0, at < 0 ? "no pace" : all.slice(at - 30, at + 20));
  // found by running the app on Android 14 (web engine 113): Enter while the keyboard still underlines a word saved the expense by itself
  await tab("log"); $("#fab").click(); await until(() => $("#sheet")); await wait(300); set("#f-amt", "2.34");
  for (const id of ["f-amt", "f-venue", "f-rm"]) { const f = $("#" + id); f.focus(); const go = f.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true })); t("E1 " + id, "Enter never saves by itself, not even in the middle of a word", !go && !!$("#sheet"), [go, !!$("#sheet")]); }
  $('#sheetroot [aria-label="Close"]').click(); await wait(300); const c = $('.confirm [data-c="1"]'); if (c) c.click();
  return JSON.stringify({ total: R.length, passed: R.filter((q) => q.pass).length, failed: R.filter((q) => !q.pass) });
})();
