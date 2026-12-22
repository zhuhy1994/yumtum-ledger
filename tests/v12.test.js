// V12: "Spellings and groupings" (Settings) and Repeat visits groupings, a lens on Summary → Repeat visits only, plus the
// mixed dot for a row logged under several F&B groups. Fixture: made-up data as of 12 Nov 2026.
// Every check that has a number gets it from the raw data (an oracle), not from the page.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const F = window.__fake, C = window.LedgerCore;
  const until = async (f, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(40); } return false; };
  const btn = (re, root = document) => [...root.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()));
  const tab = async (n) => { $(`[data-tab="${n}"]`).click(); await wait(220); };
  const setDoc = () => F.docs["config/settings"] || {};
  const cfm = async (n = 1) => { await until(() => $(".confirm"), 1000); const c = $(`.confirm [data-c="${n}"]`); if (c) c.click(); await wait(200); };
  const toastText = () => ($(".toast") || {}).textContent || "";
  const undo = async () => { const u = $("[data-act='rvgundo']") || $(".toast [data-act='undo']"); if (u) u.click(); await wait(250); };
  const noteText = () => [...(($(".rvg-note") || {}).children || [])].map((c) => c.textContent.trim()).join(" ");
  const MN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const idx = (l) => { const [m, y] = l.split(" "); return +y * 12 + MN.indexOf(m); };
  const goLog = async (label) => { await tab("log"); for (let i = 0; i < 12 && $("#mlabel").textContent !== label; i++) { $(idx(label) < idx($("#mlabel").textContent) ? "#prev" : "#next").click(); await wait(150); } };
  const goSet = async () => { await tab("settings"); const bk = $(".backlink"); if (bk) { bk.click(); await wait(80); } $('[data-setpage="places"]').click(); await wait(200); };
  const goRep = async (ym) => { await goLog(MN[+ym.slice(5) - 1] + " 2026"); await tab("summary"); const f = $('[data-act="sumtab"][data-v="food"]'); if (f && f.getAttribute("aria-pressed") !== "true") { f.click(); await wait(300); } };
  const rows = () => $$("#repcard tbody tr").map((r) => ({ r, name: r.querySelector(".nm").firstChild.textContent.trim(), n: +r.querySelector(".cnt").firstChild.textContent, chg: (r.querySelector(".chg") || {}).textContent || "", spend: r.querySelector(".pr").textContent.trim(), text: r.textContent.replace(/\s+/g, " ").trim() }));
  const rowOf = (name) => rows().find((x) => x.name === name);
  const fnbOf = (ym) => ((F.docs["months/" + ym] || {}).entries || []).filter((e) => e.c === "fnb");
  await wait(900);

  // ---- 0. what must never change: the Log, the rest of Summary, the budget page and the Add page's suggestions
  const snap = async () => {
    const out = {};
    await goLog("October 2026"); btn(/^Whole month/).click(); await wait(200); out.log = $("#main").innerText;
    await goRep("2026-10"); { const m = $("#main").cloneNode(true); const rc = m.querySelector("#repcard"); if (rc) rc.remove(); out.food = m.innerText; out.repOther = null; }
    const b = $('[data-act="sumtab"][data-v="budget"]'); b.click(); await wait(400); out.budget = $("#main").innerText;
    $('[data-act="sumtab"][data-v="food"]').click(); await wait(300);
    await tab("log"); $("#fab").click(); await wait(450); $('[data-f-type="drinks"]').click(); await wait(60);
    const v = $("#f-venue"); v.focus(); v.value = "KO"; v.dispatchEvent(new Event("input", { bubbles: true })); await wait(120); out.sugg = $("#f-suggest").textContent;
    v.value = "Bubble Tea"; v.dispatchEvent(new Event("input", { bubbles: true })); await wait(120); out.sugg2 = $("#f-suggest").textContent;
    v.blur(); const x = $('#sheetroot [data-act="close"]'); if (x) { x.click(); await wait(120); const d = $('.confirm [data-c="1"]'); if (d) d.click(); } await wait(400);
    return out;
  };
  const before = await snap();
  await goRep("2026-10");
  const plainOct = rows().map((x) => ({ name: x.name, n: x.n, chg: x.chg, spend: x.spend }));

  // ---- 1. the page: renamed, two boxes, honest captions, Keep apart asks and can be undone
  await tab("settings"); { const bk = $(".backlink"); if (bk) { bk.click(); await wait(80); } }
  const lnk = $('[data-setpage="places"]');
  t("S1", "the Settings link is “Spellings and groupings”", lnk && /^Spellings and groupings/.test(lnk.textContent.trim()), lnk && lnk.textContent);
  await goSet();
  t("S2", "two boxes: Place or item spellings, then Repeat visits groupings", $$(".settings .card h2").map((h) => h.firstChild.textContent.trim()).join("|") === "Place or item spellings|Repeat visits groupings", $$(".settings .card h2").map((h) => h.textContent));
  const cap = $$("#spellcard .sethint .hl").map((x) => x.textContent);
  const fam = $$("#spellcard .vrow b").map((b) => b.textContent);
  t("S3", "the example is a fold that is really there (no Explore Coffee, which has no other spelling now)", !/Explore Coffee/.test(cap.join(" ")) && fam.length && cap[1] === "For example, " + ($("#spellcard .vrow .s") || {}).textContent.split(" (")[0] + " counts as " + fam[0] + ".", [cap[1], fam]);
  t("S4", "…and a line says the groupings below use these spellings; short lines", cap.some((x) => /Repeat visits groupings, below, use these spellings/.test(x)) && cap.every((x) => x.length <= 70), cap);
  const kb = $("[data-keep]"), kn = kb && kb.dataset.keep;
  kb.click(); await until(() => $(".confirm"), 1000);
  const askTxt = ($(".confirm .cmsg") || {}).textContent || "";
  t("S5", "Keep apart asks first and says what changes", /^Count “.+” on its own\? Repeat visits, suggestions and drink styles stop adding it to .+\. Your entries don't change\.$/.test(askTxt), askTxt);
  await cfm(1); await until(() => (setDoc().placeKeep || []).includes(kn));
  t("S6", "…saves, with Undo", (setDoc().placeKeep || []).includes(kn) && /Kept “.+” apart/.test(toastText()) && !!$(".toast [data-act='undo']"), toastText());
  await undo(); await until(() => !(setDoc().placeKeep || []).includes(kn));
  t("S7", "Undo counts it together again", !(setDoc().placeKeep || []).includes(kn));

  // ---- 2. make "Bubble tea" the way a person would: + New group, name, then search and tap each one
  const search = async (q) => { const i = $("#rvg-q"); i.value = q; i.dispatchEvent(new Event("input", { bubbles: true })); await wait(80); };
  const cand = (name) => $$("#rvg-cands [data-rvg-add]").find((b) => b.querySelector(".rn").firstChild.textContent === name);
  const add = async (name) => { await search(name); const b = cand(name); if (!b) return false; b.click(); await wait(250); return true; };
  const mkGroup = async (name, members) => {
    $('[data-act="rvgnew"]').click(); await wait(150);
    $("#rvg-newname").value = name; $('[data-act="rvgcreate"]').click(); await wait(250);
    const got = []; for (const m of members) if (await add(m)) got.push(m);
    return got;
  };
  await goSet();
  $('[data-act="rvgnew"]').click(); await wait(150);
  $('[data-act="rvgcreate"]').click(); await wait(120);
  t("G1", "a group needs a name (nothing is saved without one)", /A group needs a name/.test($("#rvg-warn").textContent) && !Object.keys(setDoc().rvGroups || {}).length, $("#rvg-warn").textContent);
  $('[data-act="rvgcancel"]').click(); await wait(120);
  const BT = ["Gilt Cha", "ClayMade", "Catch A Cup", "Otter Sugar", "Bubble tea"];
  const gotBT = await mkGroup("Bubble tea", BT);
  await until(() => Object.values(setDoc().rvMembers || {}).length === 5);
  const gid = Object.keys(setDoc().rvGroups || {})[0];
  t("G2", "Bubble tea is saved with its five, each keyed once by its name and group (specialty drinks)", gotBT.length === 5 && setDoc().rvGroups[gid].name === "Bubble tea" && Object.entries(setDoc().rvMembers).every(([k, v]) => v.g === gid && v.k === "f:tea" && k === C.rvMemberKey(v.name, v.k)), JSON.stringify(setDoc().rvMembers));
  await search("");
  const shownRows = $$(`.rvg.on .rvm`).map((li) => li.querySelector(".rn").firstChild.textContent);
  const tea = $$(".rvg.on .rvm small").map((s) => s.textContent);
  t("G3", "its list reads like the Log, with each one's type and style and the coloured mark", shownRows.length === 5 && tea.every((x) => x === "Drinks: Specialty drinks") && $$(".rvg.on .rvm svg.mk").every((s) => s.getAttribute("fill") === "var(--t4)"), [shownRows, tea]);
  t("G4", "names already in the group drop out of the list to add", !BT.some((n) => cand(n)) && !$$("#rvg-cands .rn").some((x) => BT.includes(x.firstChild.textContent)));
  await search("kopi");
  const kts = $$("#rvg-cands [data-rvg-add]").filter((b) => b.querySelector(".rn").firstChild.textContent === "Kopi & Crumbs"), ktHow = kts.map((b) => b.querySelector(".rn small").textContent + " " + b.querySelector("svg.mk").getAttribute("fill"));
  t("G5", "a name logged as several groups is one item per group, each with its own colour and type/style (no mixed dot to pick)", ktHow.join("|") === "Drinks: Other drinks var(--t5)|Breakfast · Brunch var(--t2)|Drinks: Coffee var(--t3)" && !$("#rvg-cands svg.mix"), ktHow);
  await search("Zzz new place");
  t("G6", "typing a name the log doesn't have adds nothing: only logged names can join", !$("#rvg-cands [data-rvg-add]") && /Nothing logged twice or more matches “Zzz new place”/.test($("#rvg-cands").textContent), $("#rvg-cands").textContent);
  const onceNames = Object.entries(fnbOf("2026-10").concat(...["06", "07", "08", "09", "11"].map((m) => fnbOf("2026-" + m))).reduce((m, e) => { if (e.pl) m[e.pl] = (m[e.pl] || 0) + 1; return m; }, {})).filter(([, n]) => n === 1).map(([k]) => k);
  const once = onceNames.find((n) => !/[^A-Za-z ]/.test(n));
  await search(once || "zzz");
  t("G7", "a name logged only once isn't offered (twice or more, like the Add page)", !cand(once), once);
  $(`[data-rvg-open="${gid}"]`).click(); await wait(150);
  const gotBR = await mkGroup("Bread", ["Bun", "Bun Parade", "Bako"]);
  await until(() => Object.values(setDoc().rvMembers || {}).length === 8);
  const bid = Object.keys(setDoc().rvGroups).find((k) => k !== gid);
  t("G8", "a second group, Bread: Bun, Bun Parade and Bako", gotBR.length === 3 && ["bun", "bun parade", "bako"].every((k) => (setDoc().rvMembers["m:" + k + "|f:bakery"] || {}).g === bid));
  // a name in another group: shown with where it is, and moving it asks
  $(`[data-rvg-open="${bid}"]`).click(); await wait(120); $(`[data-rvg-open="${gid}"]`).click(); await wait(150);
  await search("bako");
  const kz = cand("Bako");
  t("G9", "a name in another group says so in the list", kz && /in Bread/.test(kz.textContent), kz && kz.textContent);
  kz.click(); await until(() => $(".confirm"), 1000);
  t("G10", "picking it asks to move it", /^Move “Bako” \(Bakery\) from Bread to Bubble tea\?/.test(($(".confirm .cmsg") || {}).textContent || ""), ($(".confirm .cmsg") || {}).textContent);
  await cfm(0); await wait(200);
  t("G11", "Cancel leaves it in Bread", (setDoc().rvMembers["m:bako|f:bakery"] || {}).g === bid);
  // remove: the same × as People (tap, then tap again), with Undo
  $(`[data-rvg-open="${gid}"]`).click(); await wait(120); $(`[data-rvg-open="${bid}"]`).click(); await wait(150);
  const xk = () => $('.rvg.on [data-rvg-rm="bako|f:bakery"]');
  xk().click(); await wait(150);
  t("G12", "× arms on the first tap (nothing removed yet)", xk() && xk().classList.contains("armed") && !!setDoc().rvMembers["m:bako|f:bakery"]);
  xk().click(); await until(() => !setDoc().rvMembers["m:bako|f:bakery"]);
  t("G13", "…the second tap removes it, with Undo in place under the search box", !setDoc().rvMembers["m:bako|f:bakery"] && /^Removed “Bako”\. Undo$/.test(noteText()) && !$(".toast"), [noteText(), toastText()]);
  await undo(); await until(() => !!setDoc().rvMembers["m:bako|f:bakery"]);
  t("G14", "Undo puts it back in Bread", (setDoc().rvMembers["m:bako|f:bakery"] || {}).g === bid);
  // rename: asks Save/Cancel, refuses a name another group has, and can be undone
  const nm = () => $("#rvg-name");
  const rename = async (v) => { const i = nm(); i.value = v; i.dispatchEvent(new Event("change", { bubbles: true })); await wait(150); };
  await rename("bubble TEA");
  t("G15", "a name another group has is refused (case doesn't matter), and the box goes back", !$(".confirm") && /There's already a group called “Bubble tea”/.test(toastText()) && nm().value === "Bread", [toastText(), nm().value]);
  await rename("   ");
  t("G16", "a blank name is refused", /can't be blank/.test(toastText()) && setDoc().rvGroups[bid].name === "Bread", toastText());
  await rename("Breads and buns");
  t("G17", "a rename asks first", /^Rename the group “Bread” to “Breads and buns”\?$/.test(($(".confirm .cmsg") || {}).textContent || ""), ($(".confirm .cmsg") || {}).textContent);
  await cfm(1); await until(() => setDoc().rvGroups[bid].name === "Breads and buns");
  t("G18", "…then saves just that group's name, with Undo", setDoc().rvGroups[bid].name === "Breads and buns" && setDoc().rvGroups[gid].name === "Bubble tea" && !!$(".toast [data-act='undo']"));
  await undo(); await until(() => setDoc().rvGroups[bid].name === "Bread");
  t("G19", "Undo gives the old name back", setDoc().rvGroups[bid].name === "Bread");
  $(`[data-rvg-open="${bid}"]`).click(); await wait(150);
  t("G20", "the Settings link counts what's there", /2 groups/.test(($(".backlink") ? (await (async () => { $(".backlink").click(); await wait(120); return $('[data-setpage="places"]').textContent; })()) : "")));

  // ---- 3. Summary → Repeat visits with the groups (October against September), every number from the raw data
  const look0 = C.rvLookup(C.rvGroups(setDoc()));
  // an entry's F&B group, from its type and style (named meals are meals out), independent of the page's code
  const fkOf = (e) => (["breakfast", "brunch", "lunch", "dinner"].includes(e.t) ? (e.pl ? "f:restaurant" : "f:everyday") : e.t === "drinks" ? (e.sub ? "f:" + e.sub : "f:drinks") : e.t ? "f:" + e.t : "f:unsorted");
  const look = (pl, e) => look0(pl, e ? fkOf(e) : null);
  const oracle = (ym, gName) => { const l = fnbOf(ym).filter((e) => e.pl && (look(e.pl, e) || {}).name === gName); return { n: l.length, a: Math.round(l.reduce((s, e) => s + e.a, 0) * 100) / 100, list: l }; };
  await goRep("2026-10");
  const r = rows(), bt = rowOf("Bubble tea"), br = rowOf("Bread"), oB = oracle("2026-10", "Bubble tea"), oS = oracle("2026-09", "Bubble tea"), oR = oracle("2026-10", "Bread"), oRs = oracle("2026-09", "Bread");
  t("R1", "none of the grouped names has its own row any more", !r.some((x) => ["Gilt Cha", "ClayMade", "Catch A Cup", "Otter Sugar", "Bun", "Bun Parade", "Bako"].includes(x.name)), r.map((x) => x.name));
  t("R2", "Bubble tea counts every visit and dollar of its five in October", bt && bt.n === oB.n && bt.spend === "$" + oB.a.toFixed(2), [bt && bt.n, bt && bt.spend, oB.n, oB.a]);
  const chgWant = (c, p) => (p === 0 ? "new" : c > p ? "▲ " + (c - p) : c < p ? "▼ " + (p - c) : "same");
  t("R3", "▲▼ compares with September grouped the same way", bt && bt.chg === chgWant(oB.n, oS.n) && br && br.chg === chgWant(oR.n, oRs.n), [bt && bt.chg, chgWant(oB.n, oS.n), br && br.chg, chgWant(oR.n, oRs.n)]);
  const memOrder = Object.entries(oB.list.reduce((m, e) => { m[e.pl] = (m[e.pl] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
  const gm = bt && bt.r.querySelector("small.gm");
  t("R4", "under its name, always the same words: grouped places or items (its items are in Settings)", gm && gm.textContent === "grouped places or items", [gm && gm.textContent, memOrder]);
  const btMark = bt && bt.r.querySelector("td.plc svg.mk");
  t("R5", "its mark follows its items: all specialty drinks, so the plain specialty drinks mark", btMark && !btMark.classList.contains("mix") && btMark.getAttribute("fill") === "var(--t4)" && btMark.dataset.shape === "drop");
  const maj = C.majority(oB.list), whoEl = bt && bt.r.querySelector(".who");
  const nameOf = (id) => ((setDoc().people || []).find((p) => p.id === id) || {}).name;
  t("R6", "the person tag counts the whole group (same rule as any row)", maj ? whoEl && whoEl.textContent === `${nameOf(maj.who)} · ${maj.n} of ${maj.total}` : !whoEl, [whoEl && whoEl.textContent, maj]);
  t("R7", "Bread: Bun, Bun Parade and Bako together", br && br.n === oR.n && br.spend === "$" + oR.a.toFixed(2), [br && br.n, oR.n]);
  const grouped = new Set(["Bubble tea", "Bread"]);
  const same = plainOct.filter((x) => !["Gilt Cha", "ClayMade", "Catch A Cup", "Otter Sugar", "Bubble tea", "Bun", "Bun Parade", "Bako"].includes(x.name)).every((x) => { const y = rowOf(x.name); return !y || (y.n === x.n && y.chg === x.chg && y.spend === x.spend); });
  t("R8", "rows that aren't grouped keep their visits, spend and change marks", same);
  const leg = $$("#repcard .tnotes .ttxt").map((li) => li.textContent.trim());
  const legMix = $("#repcard .tnotes svg.mix");
  t("R9", "legend: the mixed dot with every group colour, and a Grouped line", legMix && legMix.dataset.n === "7" && [...legMix.querySelectorAll("path")].map((p) => p.getAttribute("fill")).join() === "var(--t2),var(--t3),var(--t4),var(--t5),var(--t6),var(--t7),var(--t8)" && leg.some((x) => /^grouped places or items: set in Settings\.$/.test(x)) && leg.some((x) => /^Mixed: one slice per group logged\.$/.test(x)), leg);
  const kRow = rowOf("Kopi & Crumbs"), kList = fnbOf("2026-10").filter((e) => e.pl === "Kopi & Crumbs");
  t("R10", "Kopi & Crumbs: the mixed dot, one slice per group it was logged under (not by how many)", kRow && kRow.r.querySelector("svg.mix") && +kRow.r.querySelector("svg.mix").dataset.n === new Set(kList.map((e) => (e.t === "drinks" ? (e.sub || "drinks") : e.t))).size, kRow && kRow.text);
  // a one-off "Bubble Tea" with a capital T still joins; the Log keeps what was typed; suggestions never offer a group
  const nov = JSON.parse(JSON.stringify(F.docs["months/2026-11"]));
  nov.entries.push({ id: "v12bt1", d: "2026-11-10", n: "Bubble Tea", a: 5.2, c: "fnb", w: "both", vt: null, t: "drinks", pl: "Bubble Tea", sub: "tea" }, { id: "v12bt2", d: "2026-11-11", n: "bubble  tea", a: 4, c: "fnb", w: "both", vt: null, t: "drinks", pl: "bubble  tea", sub: "tea" });
  F.push("months/2026-11", nov); await wait(300);
  await goRep("2026-11");
  const oN = oracle("2026-11", "Bubble tea"), btN = rowOf("Bubble tea");
  t("R11", "a one-off “Bubble Tea” (capital T) joins the group, as do its spellings", btN && btN.n === oN.n && oN.list.some((e) => e.id === "v12bt1"), [btN && btN.n, oN.n]);
  t("R12", "groups never write an entry: every save so far went to settings only", !F.writes.some((w) => w.path.startsWith("months/")), F.writes.filter((w) => w.path.startsWith("months/")).map((w) => w.path));
  nov.entries = nov.entries.filter((e) => !/^v12bt/.test(e.id)); F.push("months/2026-11", nov); await wait(300);

  // ---- 4. the mixed dot, 2 to 8 shades
  const GT = [["lunch", ""], ["drinks", "coffee"], ["drinks", "tea"], ["drinks", ""], ["bakery", ""], ["desserts", ""], ["bites", ""]], TOK = ["t2", "t3", "t4", "t5", "t6", "t7", "t8"];
  const mixDoc = JSON.parse(JSON.stringify(F.docs["months/2026-11"]));
  for (let k = 2; k <= 7; k++) for (let i = 0; i < k; i++) for (let j = 0; j < 4; j++) mixDoc.entries.push({ id: `mx${k}_${i}_${j}`, d: "2026-11-0" + (1 + j), n: "Mix" + k, a: 1, c: "fnb", w: "both", vt: null, t: GT[i][0], pl: "Mix" + k, sub: GT[i][1] });
  // 8, the most a row can have: every group plus Unsorted (an F&B entry saved without a type), listed out of order
  [6, 0, 7, 1, 5, 2, 4, 3].forEach((i, j) => mixDoc.entries.push(i === 7 ? { id: `mx8_u${j}`, d: "2026-11-05", n: "Mix8", a: 1, c: "fnb", w: "both", vt: null, pl: "Mix8" } : { id: `mx8_${j}`, d: "2026-11-05", n: "Mix8", a: 1, c: "fnb", w: "both", vt: null, t: GT[i][0], pl: "Mix8", sub: GT[i][1] }));
  for (let j = 0; j < 20; j++) mixDoc.entries.push({ id: `mx8_x${j}`, d: "2026-11-06", n: "Mix8", a: 1, c: "fnb", w: "both", vt: null, t: "bites", pl: "Mix8", sub: "" });
  F.push("months/2026-11", mixDoc); await wait(300);
  await goRep("2026-11");
  const angles = (svg) => [...svg.querySelectorAll("path")].map((p) => { const m = p.getAttribute("d").match(/L([\d.]+) ([\d.]+)/); return (Math.atan2(+m[2] - 8, +m[1] - 8) * 180 / Math.PI + 450) % 360; });
  const mixOk = [2, 3, 4, 5, 6, 7].map((k) => { const x = rowOf("Mix" + k), s = x && x.r.querySelector("svg.mix"); if (!s) return "no row " + k;
    const fills = [...s.querySelectorAll("path")].map((p) => p.getAttribute("fill")), a = angles(s), step = 360 / k;
    return fills.join() === TOK.slice(0, k).map((c) => `var(--${c})`).join() && s.querySelectorAll("line").length === k && a.every((v, i) => Math.abs(v - i * step) < 0.6) && s.getAttribute("width") === "14" ? true : JSON.stringify({ k, fills, a }); });
  t("M1", "2 to 7 groups: that many equal slices, from 12 o'clock, in the groups' fixed order and colours, with gaps", mixOk.every((x) => x === true), mixOk);
  const m8 = rowOf("Mix8") && rowOf("Mix8").r.querySelector("svg.mix");
  t("M2", "8, the most there can be (with Unsorted): 8 equal slices, order fixed whatever order they were logged in, however many each", m8 && m8.querySelectorAll("path").length === 8 && [...m8.querySelectorAll("path")].map((p) => p.dataset.k).join() === "f:restaurant,f:coffee,f:tea,f:drinks,f:bakery,f:desserts,f:bites,f:unsorted" && angles(m8).every((v, i) => Math.abs(v - i * 45) < 0.6), m8 && [...m8.querySelectorAll("path")].map((p) => p.dataset.k));
  const m7 = rowOf("Mix7").r.querySelector("svg.mix");
  t("M3", "the dot names its groups for screen readers (colour isn't the only signal)", m7.getAttribute("role") === "img" && /^Mixed: .+, .+/.test(m7.getAttribute("aria-label")) && m7.getAttribute("aria-label").split(", ").length === 7, m7.getAttribute("aria-label"));
  t("M4", "a single-group row keeps its own mark", rows().filter((x) => !/^Mix/.test(x.name) && !x.r.querySelector("svg.mix")).every((x) => x.r.querySelector("svg.mk").dataset.shape !== "mix"));
  mixDoc.entries = mixDoc.entries.filter((e) => !/^mx/.test(e.id)); F.push("months/2026-11", mixDoc); await wait(300);

  // ---- 5. two phones: a group made on the other phone arrives, and my next change keeps it
  const remote = JSON.parse(JSON.stringify(setDoc()));
  remote.rvGroups.remote0001 = { name: "Juice", at: "2026-11-12T09:00:00Z" };
  remote.rvMembers["m:barley water"] = { g: "remote0001", name: "Barley water", at: "2026-11-12T09:00:01Z" };
  F.push("config/settings", remote); await wait(300);
  await goSet();
  t("Y1", "the other phone's group shows up", $$(".rvg-h b").map((b) => b.textContent).includes("Juice"));
  $(`[data-rvg-open="${gid}"]`).click(); await wait(150);
  $('.rvg.on [data-rvg-rm="claymade|f:tea"]').click(); await wait(80); $('.rvg.on [data-rvg-rm="claymade|f:tea"]').click();
  await until(() => !setDoc().rvMembers["m:claymade|f:tea"]);
  t("Y2", "my change and theirs both stand (each member merges on its own)", !setDoc().rvMembers["m:claymade|f:tea"] && (setDoc().rvMembers["m:barley water"] || {}).g === "remote0001" && !!setDoc().rvGroups.remote0001);
  await undo(); await until(() => !!setDoc().rvMembers["m:claymade|f:tea"]);
  $(`[data-rvg-open="${gid}"]`).click(); await wait(120);

  // ---- 6. whatever is stored is cleaned on read: bad shapes, huge names, markup, a name in two groups
  const hostile = JSON.parse(JSON.stringify(setDoc()));
  hostile.rvGroups["BAD ID!"] = { name: "Bad" }; hostile.rvGroups.hostile01 = { name: `<img src=x onerror="window.__pwned=1">${"x".repeat(200)}`, at: "2026-11-12T10:00:00Z" };
  hostile.rvGroups.badshape1 = "not an object"; hostile.rvMembers["m:gilt cha "] = { g: "hostile01", name: "Gilt Cha", at: "9" }; hostile.rvMembers["m:oven lane"] = { g: "hostile01", name: `<b onclick="window.__pwned=2">Oven Lane</b>`, at: "9" };
  hostile.rvMembers["m:orphan"] = { g: "nogroup1", name: "Orphan" }; hostile.rvMembers.junk = 5;
  F.push("config/settings", hostile); await wait(400);
  await goSet(); await goRep("2026-10");
  t("H1", "markup in stored names is shown as text, never run", window.__pwned === undefined && !$("img[src='x']") && !$("#main b[onclick]"));
  t("H2", "a name stored in two groups counts once (where it was put first)", rowOf("Bubble tea") && rowOf("Bubble tea").n === oB.n);
  t("H3", "a long name is cut to 30 characters; bad ids and shapes are ignored", C.rvGroups(setDoc()).every((g) => g.name.length <= 30) && !C.rvGroups(setDoc()).some((g) => g.id === "BAD ID!" || g.id === "badshape1"));
  F.push("config/settings", remote); await wait(300);

  // ---- 7. delete a group: asks, its names come back as their own rows, Undo restores it
  await goSet(); $(`[data-rvg-open="${bid}"]`).click(); await wait(150);
  $('[data-act="rvgdel"]').click(); await until(() => $(".confirm"), 1000);
  t("X1", "deleting asks and says what happens", /^Delete the group “Bread”\? Its 3 places or items show on their own in Repeat visits again\. Your entries don't change\.$/.test(($(".confirm .cmsg") || {}).textContent || ""), ($(".confirm .cmsg") || {}).textContent);
  await cfm(1); await until(() => !setDoc().rvGroups[bid]);
  t("X2", "the group and its members are gone from settings", !setDoc().rvGroups[bid] && !Object.values(setDoc().rvMembers).some((m) => m.g === bid));
  await undo(); await until(() => !!setDoc().rvGroups[bid] && Object.values(setDoc().rvMembers).filter((m) => m.g === bid).length === 3);
  t("X3", "Undo brings it back with its three", Object.values(setDoc().rvMembers).filter((m) => m.g === bid).length === 3);

  // ---- 8. nothing else moved
  const after = await snap();
  t("N1", "the Log is the same with groups as without", after.log === before.log);
  t("N2", "the rest of Summary (totals, groups, report, patterns) is the same", after.food === before.food, [before.food.length, after.food.length]);
  t("N3", "the budget page is the same", after.budget === before.budget);
  t("N4", "the Add page suggests exactly what it did (groups never become suggestions)", after.sugg === before.sugg && after.sugg2 === before.sugg2 && !/Bubble tea/.test(after.sugg), [before.sugg, after.sugg, before.sugg2, after.sugg2]);

  // ---- 8b. taps never land on the wrong thing: the list stays put after an add, and a tap meant for a closing Undo is ignored
  await goSet(); $(`[data-rvg-open="${gid}"]`).click(); await wait(200); await search("");
  { let y = -1; for (let i = 0; i < 40 && y !== scrollY; i++) { y = scrollY; await wait(120); } } // the picker eases into view first
  const q0 = $("#rvg-q").getBoundingClientRect().top, first = $("#rvg-cands [data-rvg-add]"), firstKey = first.dataset.rvgAdd;
  first.click(); await wait(300);
  t("T1", "after an add the search box and list stay where they were on screen (no jump under the finger)", Math.abs($("#rvg-q").getBoundingClientRect().top - q0) <= 2 && !!setDoc().rvMembers["m:" + firstKey], [q0, $("#rvg-q").getBoundingClientRect().top]);
  t("T2", "an add in an open group is confirmed in place under the search box, never in a floating message over the list", !$(".toast") && /^Added “.+”\. Undo$/.test(noteText()) && $(".rvg-note").getBoundingClientRect().top > $("#rvg-q").getBoundingClientRect().bottom - 1, [noteText(), toastText()]);
  await undo(); await until(() => !setDoc().rvMembers["m:" + firstKey]);
  t("T3", "its Undo takes it out again", !setDoc().rvMembers["m:" + firstKey]);
  if (window.__touch) {
    const i0 = $("#rvg-name"); i0.value = "Bubble teas"; i0.dispatchEvent(new Event("change", { bubbles: true })); await cfm(1); await until(() => $(".toast"));
    const n0 = Object.keys(setDoc().rvMembers).length, r2 = $(".toast").getBoundingClientRect(), cx = r2.left + r2.width / 2, cy = r2.top + r2.height / 2;
    t("T4", "a floating message never takes a tap itself (only its buttons do)", getComputedStyle($(".toast")).pointerEvents === "none" && getComputedStyle($(".toast [data-act='undo']")).pointerEvents === "auto");
    { const row = $("#rvg-cands [data-rvg-add]").getBoundingClientRect(); window.scrollBy(0, row.top + row.height / 2 - cy); await wait(150); } // a list row right under the message
    $(".toast").style.visibility = "hidden"; const under = document.elementFromPoint(cx, cy); $(".toast").style.visibility = "";
    const hit = under && under.closest("[data-rvg-add], [data-rvg-rm], button");
    await until(() => !$(".toast"), 11000); // it times out by itself
    await __touch([[cx, cy]], 40); await wait(400);
    t("T5", "a tap where a message with Undo just closed is ignored (it doesn't press what was under it)", hit && Object.keys(setDoc().rvMembers).length === n0 && !$(".confirm"), [n0, Object.keys(setDoc().rvMembers).length, hit && hit.outerHTML.slice(0, 60)]);
    const i1 = $("#rvg-name"); i1.value = "Bubble tea"; i1.dispatchEvent(new Event("change", { bubbles: true })); await cfm(1); await until(() => setDoc().rvGroups[gid].name === "Bubble tea");
  }
  $(`[data-rvg-open="${gid}"]`).click(); await wait(120);

  // ---- 9. it fits the phone
  await goSet(); $(`[data-rvg-open="${gid}"]`).click(); await wait(150); await search("k");
  const over = (sel) => $$(sel).filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.className);
  t("L1", "Settings with a group open: nothing wider than the screen", document.documentElement.scrollWidth <= innerWidth && !over(".rvm, .rvg-c button, .rvg-h").length, over(".rvm, .rvg-c button, .rvg-h"));
  t("L2", "touch targets: × and list rows at least 44px tall", $$(".rvg.on .x, #rvg-cands [data-rvg-add]").every((b) => b.getBoundingClientRect().height >= 43.5));
  $(`[data-rvg-open="${gid}"]`).click(); await wait(120);
  await goRep("2026-10");
  t("L3", "Repeat visits fits its card", document.documentElement.scrollWidth <= innerWidth && $("#repcard table").getBoundingClientRect().right <= $("#repcard").getBoundingClientRect().right + 0.5);
  if (window.__shot) { $("#repcard").scrollIntoView(); await wait(200); await window.__shot("repcard"); }
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
