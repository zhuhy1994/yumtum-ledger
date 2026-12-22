// YumTum V13: the old copy in the Claude app, once the ledger lives on Firebase. It only says where YumTum is now,
// reads and writes nothing, and offers no way to log anything (an entry there would be lost). Page: .audit/index-moved.html
(async () => {
  const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake; await wait(1500);
  const m = $("#moved"), a = m && m.querySelector("a");
  t("V1", "it says YumTum has moved, with the new address as a button", !!m && /has moved/.test(m.textContent) && a && /^https:\/\/[a-z0-9-]+\.web\.app\/$/.test(a.href) && getComputedStyle(a).textDecorationLine === "none", m && m.textContent);
  t("V2", "nothing behind it can be reached or seen", $(".wrap").inert === true && getComputedStyle($(".wrap")).visibility === "hidden");
  t("V3", "it never reads or writes the old database", F.writes.length === 0 && F.listeners.length === 0, [F.writes.length, F.listeners.length]);
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
