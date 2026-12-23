// Where the app meets the rest of the phone: the browser and the clipboard.
import assert from "node:assert/strict";
import { check, app, phone } from "../lib/check.mjs";
import { WELCOME } from "../lib/yumtum.mjs";
import { PKG, until } from "../lib/util.mjs";

check("21", "A link out opens the browser and leaves the app as it was", async () => {
  await phone.airplane(true); // the link is real; nothing is loaded from it
  await app.ask(() => { window.__qaSame = true; });
  await app.tap('[data-g="code"]');
  await until("another app to open", async () => { const top = await phone.onTop(); return top && !top.startsWith(PKG); }, { timeout: 15_000 });
  await until("the browser to have the screen", async () => { const f = (await phone.sh("dumpsys window | grep mCurrentFocus")) || ""; return /\//.test(f) && !f.includes(PKG); }, { timeout: 15_000 }); // until then, Back would still go to YumTum
  assert.match(await phone.sh("dumpsys activity activities"), /act=android\.intent\.action\.VIEW[^}]*dat=https:\/\/github\.com/, "it should be handed over as a web address");
  for (let i = 0; i < 3 && !(await phone.appOnTop()); i++) { await phone.back(); await until("YumTum again", () => phone.appOnTop(), { timeout: 3000 }).catch(() => {}); } // the browser may have a page of its own to close first
  assert.ok(await phone.appOnTop(), "Back from the browser should return to YumTum");
  assert.equal(await app.wait("the page to answer", () => window.__qaSame === true && !document.querySelector("#gate").hidden), true, "the Welcome page should still be there, not loaded again");
}, { address: WELCOME });

check("22", "“Copy all data” really copies all of it, with two years of entries", async ({ note }) => {
  const n = await app.ask(async () => {
    const { firestore, M } = window.__fbMock, like = M.docs["months/2026-10"].entries;
    for (let i = 0; i < 24; i++) {
      const ym = `${2026 + Math.floor((11 + i) / 12)}-${String(((11 + i) % 12) + 1).padStart(2, "0")}`;
      await firestore.setDoc({ path: "months/" + ym }, { schema: M.docs["months/2026-10"].schema, entries: like.filter((e) => !e.wk && +e.d.slice(8) <= 28).map((e, k) => ({ ...e, id: `two${i}x${k}`, d: ym + e.d.slice(7) })) });
    }
    return Object.entries(M.docs).filter(([p]) => p.startsWith("months/")).reduce((t, [, d]) => t + d.entries.length, 0);
  });
  await app.tab("settings");
  await app.tap('[data-setpage="backup"]');
  await app.wait(`all ${n} entries to have arrived`, (c) => [...document.querySelectorAll("#main .muted")].some((e) => e.textContent.startsWith(c + " entries")), n);
  await app.tap('[data-act="copyjson"]');
  const said = await app.wait("an answer", () => { const t = document.querySelector("#toastroot .toast"); return t && t.textContent.trim(); }, { timeout: 15_000 });
  let got;
  if (/^Copied/.test(said)) { // paste it somewhere, as a person would, and look
    await app.ask(() => { const t = document.createElement("textarea"); t.id = "qa-paste"; t.style.cssText = "position:fixed;top:120px;left:20px;width:200px;height:80px;z-index:99"; document.body.append(t); t.focus(); });
    await phone.key("KEYCODE_PASTE");
    got = await app.wait("something to be pasted", () => document.querySelector("#qa-paste").value || null, { timeout: 8000 }).catch(() => "");
  } else got = await app.value("#bak-text");
  note(`${n} entries; the app said “${said}”; ${got ? got.length : 0} characters came out`);
  assert.ok(got, `the app said “${said}”, but there is nothing to paste`);
  assert.equal(Object.values(JSON.parse(got).months).flat().length, n, "every entry should be in the copy");
});
