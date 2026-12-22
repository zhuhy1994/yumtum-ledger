// v8 integration tests: sync and data integrity (docs/archive/v8.md). Each one reproduces a v7.5 audit finding.
// Run in .audit/index-db.html (fake db; window.__fake.device() is a second phone on the same store). Evaluate in the page.
(async () => {
  const F = window.__fake, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const pendingNow = () => { try { return Object.keys(JSON.parse(localStorage.getItem("yumtum-pending-v8") || "{}")).length; } catch (e) { return 0; } };
  const idle = async (max = 400) => { await wait(5); for (let i = 0; i < max && (pendingNow() || Object.values(F.inflight).some((n) => n > 0)); i++) await wait(10); await wait(40); };
  const R = []; const t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const setVal = (sel, v) => { const el = $(sel); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const ym = (() => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); })();
  const doc = (y) => F.docs["months/" + y] || { entries: [] };
  const has = (y, pred) => doc(y).entries.some(pred);
  const add = async (type, amt, name) => { $("#fab").click(); await wait(40); $(`[data-f-type="${type}"]`).click(); await wait(10); setVal("#f-amt", amt); if (name) setVal("#f-venue", name); $("#sheet").requestSubmit(); await wait(20); };
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const goNow = async () => { const want = MONTHS[+ym.slice(5) - 1] + " " + ym.slice(0, 4); for (let i = 0; i < 6 && $("#mlabel").textContent !== want; i++) { $("#next").click(); await wait(30); } };
  const otherPhone = F.device();
  const otherAdds = async (y, entry) => { const ref = otherPhone.db.doc("months/" + y); const got = (await ref.get()).data(), cur = got ? JSON.parse(JSON.stringify(got)) : { entries: [] }; cur.entries.push(entry); await ref.set(cur); };
  await wait(300);
  $('[data-tab="log"]').click(); await wait(30);

  // S1 two phones, one behind: neither loses the other's entry (v7.5: whole-month rewrite wiped it)
  F.hold();
  await otherAdds(ym, { id: "sam-s1", d: ym + "-02", n: "Lunch", a: 9.9, c: "fnb", w: "sam", vt: null, t: "lunch" });
  await add("dinner", "23.4", "S1 Place");
  await idle(); F.release(); await wait(120);
  t("S1a", "the other phone's entry survives this phone's save", has(ym, (e) => e.id === "sam-s1"));
  t("S1b", "this phone's entry is saved too, stamped with who and when", has(ym, (e) => e.pl === "S1 Place" && e.u && e.by === F.me));
  t("S1c", "both show on screen", $$(".entry").some((b) => b.textContent.includes("$9.90")) && $$(".entry").some((b) => b.textContent.includes("S1 Place")));

  // S2 a failed save stays queued (also across a reload, in localStorage) and lands on retry
  { let once = true; F.failSet = (p) => (p.startsWith("months/") && once ? !(once = false) : false); } await add("lunch", "7.77"); // the save itself fails once (not a background read)
  await wait(150);
  t("S2a", "after a failure the change waits, and the pill says so", pendingNow() === 1 && /Saving 1 change/.test($("#sync").textContent), $("#sync").textContent);
  await idle();
  t("S2b", "it is retried and lands", has(ym, (e) => e.a === 7.77) && /Synced/.test($("#sync").textContent));

  // S3 a listener error never strands saves on this device (v7.5: stuck "Offline", localStorage only)
  F.errs.forEach((f) => f({ code: "unavailable", message: "bridge stopped" })); await wait(60);
  t("S3a", "a dropped connection shows Reconnecting", /Reconnect/.test($("#sync").textContent), $("#sync").textContent);
  await add("lunch", "6.66"); await idle();
  t("S3b", "a save while reconnecting still reaches the db", has(ym, (e) => e.a === 6.66));
  await wait(3600);
  t("S3c", "it reconnects by itself", /Synced/.test($("#sync").textContent), $("#sync").textContent);

  // S4 moving an entry to another month, the old month's write failing: it ends up in exactly one month
  const prevYm = (() => { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 2, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); })();
  const mover = doc(ym).entries.find((e) => e.c === "fnb" && !e.wk && e.id !== "sam-s1");
  $(`.entry[data-edit="${mover.id}"]`).click(); await wait(60);
  F.failNext = 1; setVal("#f-date", prevYm + "-28"); $("#sheet").requestSubmit();
  await wait(200);
  t("S4a", "half-way, the entry is never lost (it may show in both months)", has(prevYm, (e) => e.id === mover.id) || has(ym, (e) => e.id === mover.id));
  await idle();
  t("S4b", "after the retry it's in the new month only, with no Recently deleted trace", has(prevYm, (e) => e.id === mover.id) && !has(ym, (e) => e.id === mover.id) && !(doc(ym).deleted || []).some((e) => e.id === mover.id));
  const counted = $$(".entry").filter((b) => b.dataset.edit === mover.id).length;
  t("S4c", "on screen it shows once", counted <= 1, counted);

  // S5 delete → Recently deleted → restore; Undo never duplicates (v7.5 R10)
  await goNow();
  await add("bites", "3.21", "S5 Snack"); await idle();
  const s5 = doc(ym).entries.find((e) => e.pl === "S5 Snack");
  $(`.entry[data-edit="${s5.id}"]`).click(); await wait(60);
  $('[data-act="delete"]').click(); await wait(40); document.querySelector('.confirm [data-c="1"]').click(); await idle();
  t("S5a", "a delete keeps the entry in Recently deleted", !has(ym, (e) => e.id === s5.id) && (doc(ym).deleted || []).some((e) => e.id === s5.id && e.del && e.delBy === F.me));
  await otherAdds(ym, { ...s5, u: new Date().toISOString() }); await wait(120); // the other phone puts it back first
  const undo = $(".toast button"); if (undo) undo.click(); await idle();
  t("S5b", "Undo after the other phone restored it: still one copy", doc(ym).entries.filter((e) => e.id === s5.id).length === 1);
  $('[data-tab="settings"]').click(); await wait(80);
  const otherDel = doc(ym).entries.find((e) => e.c === "fnb" && e.id !== s5.id && e.id !== "sam-s1");
  $('[data-tab="log"]').click(); await wait(40); await goNow();
  $(`.entry[data-edit="${otherDel.id}"]`).click(); await wait(60); $('[data-act="delete"]').click(); await wait(40); document.querySelector('.confirm [data-c="1"]').click(); await idle();
  $('[data-tab="settings"]').click(); await wait(80); { const bk = $(".backlink"); if (bk) { bk.click(); await wait(40); } } $('[data-setpage="deleted"]').click(); await wait(60);
  const rb = $(`[data-undelete="${otherDel.id}"]`);
  t("S5c", "Settings lists it under Recently deleted", !!rb && /Recently deleted/.test($("#main").textContent));
  if (rb) rb.click(); await idle();
  t("S5d", "Restore puts it back", has(ym, (e) => e.id === otherDel.id) && !(doc(ym).deleted || []).some((e) => e.id === otherDel.id));
  $('[data-tab="log"]').click(); await wait(40); await goNow();

  // S6 an edit keeps fields this version doesn't know (a newer version's), and a newer document makes this page read-only
  const keepE = doc(ym).entries.find((e) => e.c === "fnb" && !e.wk);
  const withExtra = JSON.parse(JSON.stringify(doc(ym))); withExtra.entries = withExtra.entries.map((e) => (e.id === keepE.id ? { ...e, split: [1, 2], future: "x" } : e));
  F.push("months/" + ym, withExtra); await wait(120);
  $(`.entry[data-edit="${keepE.id}"]`).click(); await wait(60); setVal("#f-amt", "12.34"); $("#sheet").requestSubmit(); await idle();
  const kept = doc(ym).entries.find((e) => e.id === keepE.id);
  t("S6a", "editing keeps unknown fields", kept && kept.a === 12.34 && kept.future === "x" && JSON.stringify(kept.split) === "[1,2]", kept);
  const newer = JSON.parse(JSON.stringify(doc(prevYm))); newer.schema = 99;
  F.push("months/" + prevYm, newer); await wait(150);
  t("S6b", "a document from a newer version: this page stops writing and asks for a reload", /Reload to edit/.test($("#sync").textContent), $("#sync").textContent);
  const wN = F.writes.length; await add("lunch", "4.44"); await wait(400);
  t("S6c", "…and writes nothing", F.writes.length === wN);
  t("S6d", "the newer document itself is untouched", F.docs["months/" + prevYm].schema === 99);

  // ---- the rest runs on a writable page again: undo S6's newer-version document ----
  const back = JSON.parse(JSON.stringify(doc(prevYm))); back.schema = 46; F.push("months/" + prevYm, back);
  localStorage.removeItem("yumtum-pending-v8");
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
