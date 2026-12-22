// V13.1 (written before the fixes): the × in Settings name fields clears the box and keeps the cursor there, instead of
// putting the old name straight back; the question comes when the field is left, as for typing.
// Fixture: made-up data as of 12 Nov (fake db), 13 Nov.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const tab = async (n) => { $(`[data-tab="${n}"]`).click(); await wait(250); };
  const top = async () => { await tab("settings"); const bk = $(".backlink"); if (bk) { bk.click(); await wait(120); } };
  const toastTxt = () => ($("#toastroot") || {}).textContent || "";
  const clr = (el) => el.closest(".clrwrap").querySelector(".clr");
  // leaving a field as a phone does: the headless browser doesn't send focus events itself when its window isn't focused
  const leave = (el) => { el.blur(); el.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); };
  await wait(1200);

  const check = async (id, label, el) => {
    if (!el) { t(id, label + ": the field exists", false); return; }
    const was = el.value; el.focus(); await wait(60);
    const x = clr(el); x.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); x.click(); await wait(400);
    t(id + "a", `${label}: × empties the box and keeps the cursor there`, el.isConnected && el.value === "" && document.activeElement === el, [el.value, document.activeElement && document.activeElement.outerHTML.slice(0, 60)]);
    t(id + "b", `${label}: no question and no "can't be blank" yet`, !$(".confirm") && !/can.t be blank/.test(toastTxt()), [!!$(".confirm"), toastTxt()]);
    el.value = was + " 2"; el.dispatchEvent(new Event("input", { bubbles: true })); leave(el); await until(() => $(".confirm"), 1500);
    t(id + "c", `${label}: typing a new name and leaving asks Save/Cancel`, !!$(".confirm"));
    const c = $('.confirm [data-c="0"]'); if (c) c.click(); await wait(300);
    t(id + "d", `${label}: Cancel keeps the old name`, el.value === was, el.value);
  };

  // a style name (the reported one), a type, a category, a person
  await top(); { const b = $$("[data-setpage^='styles:']")[0]; if (b) { b.click(); await wait(300); } }
  await check("X1", "a style name", $("[data-st-name]"));
  await top(); await check("X2", "a type name", $("[data-ft-name]"));
  await top(); await check("X3", "a category name", $("[data-cat-name]"));
  await top(); { const b = $('[data-setpage="people"]'); if (b) { b.click(); await wait(300); } } await check("X4", "a person's name", $("[data-p-name]"));
  // leaving a cleared name empty still brings the old name back, with the message (the rule stays)
  { const el = $("[data-p-name]"), was = el.value; el.focus(); const x = clr(el); x.click(); await wait(200); leave(el); await wait(500);
    t("X5", "leaving it empty puts the old name back and says so", el.value === was && /can.t be blank/.test(toastTxt()), [el.value, toastTxt()]); }
  // the sheet's fields are as before: × clears what's typed
  await tab("log"); $("#fab").click(); await wait(400); const rm = $("#f-rm"); rm.focus(); rm.value = "note"; rm.dispatchEvent(new Event("input", { bubbles: true }));
  clr(rm).click(); await wait(200);
  t("X6", "in the Add sheet × still clears Remarks", rm.value === "" && document.activeElement === rm);
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
