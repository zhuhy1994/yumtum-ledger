// V13.6 H5: closing a new Add sheet with nothing typed (no amount, name or remarks) never asks to discard, even after
// tapping Credit card or a type; once anything is typed it asks, as before; editing an entry asks as before.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const setVal = (s, v) => { const el = $(s); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const open = async () => { $("#fab").click(); await wait(400); };
  const close = async () => { $('[data-act="close"]').click(); await wait(400); };
  await wait(800);
  await open();
  const credit = $$("#sheet button, #sheet label").find((b) => /Credit card/i.test(b.textContent)); if (credit) credit.click(); await wait(100);
  const typeChip = $("[data-f-type]:not([aria-pressed='true'])"); if (typeChip) typeChip.click(); await wait(100);
  await close();
  t("C1", "after only tapping Credit card and a type, it closes without asking", !$("#sheet") && !$(".confirm"), [!!credit, !!typeChip, !!$(".confirm")]);
  await open(); setVal("#f-amt", "4.5"); await close();
  t("C2", "with an amount typed it asks Discard expense / Keep editing", !!$(".confirm") && /Discard expense/.test($(".confirm").textContent));
  $('.confirm [data-c="0"]').click(); await wait(200); setVal("#f-amt", ""); await close();
  t("C3", "the amount cleared again: closes without asking", !$("#sheet") && !$(".confirm"));
  await open(); const nm = $("#f-venue") || $("#f-name"); setVal("#" + nm.id, "Somewhere"); await close();
  t("C4", "with only a name typed it asks", !!$(".confirm"), nm.id);
  $('.confirm [data-c="0"]').click(); await wait(200); setVal("#" + nm.id, ""); setVal("#f-rm", "a note"); await close();
  t("C5", "with only remarks typed it asks", !!$(".confirm"));
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
