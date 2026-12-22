#!/usr/bin/env node
// Drive the app like a person on a phone, for outside reviewers who don't know its code.
//   node .audit/user.mjs steps.json [--out dir] [--dark] [--w 402 --h 874] [--now 2026-11-10]
// Every run starts the app fresh on the made-up test data (nothing is saved anywhere). steps.json is a list of:
//   {"look": true}                       report what is on screen: text, and every tappable thing with its label and spot
//   {"tap": "label"} or {"tap": "label", "nth": 2}   tap the visible control whose label matches (exact first, then contains)
//   {"tapAt": [x, y]}                    tap a spot
//   {"type": "text", "into": "label or placeholder"}  tap the field, then type (replaces what's there); "into" optional = focused field
//   {"key": "Enter"}                     press a key on the focused field (Enter, Backspace, Escape)
//   {"done": true}                       put the keyboard away
//   {"swipe": [[x1, y1], [x2, y2]], "ms": 300}  drag a finger
//   {"scroll": 300, "at": [x, y]}        scroll the content under that spot by 300 px (negative = up)
//   {"wait": 500}                        wait (ms)
//   {"shot": "name"}                     save a screenshot as <out>/name.png (look at it with your image viewer)
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const steps = JSON.parse(readFileSync(resolve(args[0]), "utf8"));
const out = resolve(opt("--out", join(ROOT, ".audit/user-shots"))); mkdirSync(out, { recursive: true });
const page = `(async (STEPS) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = [];
  const clean = (s) => String(s || "").replace(/\\s+/g, " ").trim();
  const onScreen = (el) => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return null;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || +cs.opacity === 0) return null;
    const x = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1), y = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1);
    if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return null;
    const top = document.elementFromPoint(x, y); if (!top || !(el === top || el.contains(top) || top.contains(el) && top.tagName === "LABEL")) return null;
    return { x: Math.round(x), y: Math.round(y) }; };
  const labelOf = (el) => { const id = el.id && document.querySelector('label[for="' + el.id + '"]');
    return clean(el.getAttribute("aria-label") || (el.matches("input,textarea,select") ? (id && id.innerText) || el.placeholder || el.title || el.name : el.innerText || el.title || el.value)); };
  const tappable = () => { const all = [...document.querySelectorAll("body *")].filter((el) => { if (el.matches("input,textarea,select,button,a[href],[role=button],[role=tab],[role=switch],[role=checkbox],[tabindex]:not([tabindex='-1'])")) return true;
      const c = getComputedStyle(el).cursor; return c === "pointer" && getComputedStyle(el.parentElement).cursor !== "pointer"; });
    return all.map((el) => { const p = onScreen(el); if (!p) return null; const st = [];
      if (el.disabled || el.getAttribute("aria-disabled") === "true") st.push("disabled");
      if (el.getAttribute("aria-pressed") === "true" || el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-checked") === "true" || el.checked) st.push("on");
      if (el.matches("input,textarea")) st.push("field" + (el.value ? ' holding "' + el.value + '"' : " (empty)"));
      if (el.matches("select")) st.push('picker showing "' + clean(el.selectedOptions[0] && el.selectedOptions[0].text) + '" of ' + [...el.options].map((o) => clean(o.text)).join(" / "));
      if (document.activeElement === el) st.push("focused");
      return { el, label: labelOf(el) || "(no label)", at: [p.x, p.y], st }; }).filter(Boolean); };
  const screenText = () => { const lines = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { const t = clean(n.textContent); if (!t) continue; const el = n.parentElement; const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect();
      if (b.width < 1 || b.bottom <= 0 || b.top >= innerHeight || b.right <= 0 || b.left >= innerWidth) continue; const cs = getComputedStyle(el); if (cs.visibility === "hidden" || +cs.opacity === 0) continue;
      const top = document.elementFromPoint(Math.min(Math.max(b.left + 2, 1), innerWidth - 1), Math.min(Math.max(b.top + b.height / 2, 1), innerHeight - 1)); if (top && !el.contains(top) && !top.contains(el) && top !== el) continue;
      lines.push({ y: Math.round(b.top), x: Math.round(b.left), t }); }
    lines.sort((a, b) => a.y - b.y || a.x - b.x); const rows = []; for (const l of lines) { const last = rows[rows.length - 1]; if (last && Math.abs(last.y - l.y) < 6) last.t += "  " + l.t; else rows.push({ ...l }); }
    return rows.map((r) => "y" + r.y + ": " + r.t); };
  const find = (q, nth = 1) => { const list = tappable(), Q = clean(q).toLowerCase();
    let hit = list.filter((c) => c.label.toLowerCase() === Q); if (!hit.length) hit = list.filter((c) => c.label.toLowerCase().includes(Q));
    return { c: hit[nth - 1], n: hit.length }; };
  const tapAt = async (x, y, el) => { let clicked = false; const h = () => { clicked = true; }; document.addEventListener("click", h, true);
    await __touch([[x, y]], 60); await wait(80); document.removeEventListener("click", h, true);
    if (!clicked) { const t = el || document.elementFromPoint(x, y); if (t) { if (t.matches("input,textarea")) t.focus(); t.click(); } } };
  const setValue = (el, v) => { const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement : HTMLInputElement; Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true })); };
  await wait(900);
  for (const [i, s] of STEPS.entries()) {
    const tag = "step " + (i + 1) + " " + JSON.stringify(s);
    try {
      if (s.look) log.push({ step: i + 1, screen: screenText(), tappable: tappable().map((c) => c.label + " @" + c.at.join(",") + (c.st.length ? " [" + c.st.join(", ") + "]" : "")) });
      else if (s.tap !== undefined) { const { c, n } = find(s.tap, s.nth || 1); if (!c) { log.push({ step: i + 1, problem: 'nothing on screen labelled "' + s.tap + '" (scroll? use look)' }); continue; }
        await tapAt(c.at[0], c.at[1], c.el); if (n > 1 && !s.nth) log.push({ step: i + 1, note: n + ' controls match "' + s.tap + '"; tapped the first: ' + c.label }); }
      else if (s.tapAt) await tapAt(s.tapAt[0], s.tapAt[1]);
      else if (s.type !== undefined) { let el = document.activeElement;
        if (s.into) { const { c } = find(s.into); const f = c && (c.el.matches("input,textarea") ? c.el : c.el.querySelector("input,textarea")); if (!f) { log.push({ step: i + 1, problem: 'no field labelled "' + s.into + '" on screen' }); continue; } await tapAt(c.at[0], c.at[1], f); el = f; }
        if (!el || !el.matches("input,textarea")) { log.push({ step: i + 1, problem: "no field is focused to type into" }); continue; }
        el.focus(); setValue(el, ""); for (const ch of String(s.type)) { setValue(el, el.value + ch); await wait(15); } }
      else if (s.key) { const el = document.activeElement || document.body; for (const t of ["keydown", "keyup"]) el.dispatchEvent(new KeyboardEvent(t, { key: s.key, bubbles: true }));
        if (s.key === "Enter" && el.form) el.form.requestSubmit && el.form.requestSubmit(); if (s.key === "Backspace" && el.matches("input,textarea")) setValue(el, el.value.slice(0, -1)); }
      else if (s.done) { const el = document.activeElement; if (el && el.blur) { el.dispatchEvent(new Event("change", { bubbles: true })); el.blur(); } }
      else if (s.swipe) { await __touch(Array.from({ length: 10 }, (_, k) => [s.swipe[0][0] + (s.swipe[1][0] - s.swipe[0][0]) * k / 9, s.swipe[0][1] + (s.swipe[1][1] - s.swipe[0][1]) * k / 9]), s.ms || 300); }
      else if (s.scroll) { const [x, y] = s.at || [innerWidth / 2, innerHeight / 2]; await __scroll(x, y, s.scroll); }
      else if (s.wait) await wait(Math.min(s.wait, 5000));
      else if (s.shot) await __shot(String(s.shot).replace(/[^\\w-]/g, "_"));
      await wait(s.wait ? 0 : 350);
    } catch (e) { log.push({ step: i + 1, problem: "error: " + e.message, at: tag }); }
  }
  return JSON.stringify(log, null, 1);
})(${JSON.stringify(steps)})`;
const tmp = join(out, ".run.js"); writeFileSync(tmp, page);
const r = spawnSync(process.execPath, [join(ROOT, ".audit/run.mjs"), "--script", tmp, "--query", `seed=${opt("--seed", "seed-live.json")}&now=${opt("--now", "2026-11-10")}`, "--w", opt("--w", "402"), "--h", opt("--h", "874"), "--touch", ...(args.includes("--dark") ? ["--dark"] : [])], { env: { ...process.env, SHOTS: out }, encoding: "utf8", maxBuffer: 1 << 26 });
process.stdout.write((r.stdout || "") + (r.stderr || ""));
