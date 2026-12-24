// YumTum on the phone: opening it in a situation, and doing things in it with a finger.
import { PKG, until, settled, sleep } from "./util.mjs";
import { attach } from "./cdp.mjs";

export const HOME_TZ = "Asia/Singapore";
export const LEDGER = "web=1&now=2026-11-13&fbuser=alex&signedin=1"; // Alex's ledger, as the app opens by itself
export const OFFLINE = LEDGER + "&fbfail=offline";                    // saves can't be sent
export const WELCOME = "web=1&now=2026-11-13";                        // a signed-out visitor

export class YumTum {
  constructor(phone) { this.phone = phone; this.link = null; }

  /* ---------- the page ---------- */
  async page() {
    if (this.link && this.link.open) return this.link;
    return (this.link = await attach(this.phone, PKG));
  }
  async ask(fn, ...args) { return (await this.page()).eval(fn, ...args); }
  /** Waits for something to be true in the page; follows the app through a reload or a restart. */
  wait(what, fn, ...rest) {
    const o = rest.length && typeof rest[rest.length - 1] === "object" && rest[rest.length - 1] && "timeout" in rest[rest.length - 1] ? rest.pop() : {};
    return until(what, async () => {
      try { return await this.ask(fn, ...rest); } catch (e) { if (/connection|isn't running|no answer|context|navigat/i.test(e.message)) { if (this.link) this.link.close(); this.link = null; } throw e; }
    }, o);
  }
  drop() { if (this.link) this.link.close(); this.link = null; }

  /* ---------- opening it ---------- */
  /** A new phone: nothing kept, the app opened from its icon, the ledger showing. */
  async fresh(address = LEDGER) {
    this.drop();
    await this.phone.sh(`am force-stop ${PKG}; pm clear ${PKG}`);
    // clearing also removes the app's old window, a moment later: opened too soon, the new one goes with it
    await until("the old window to go", async () => !(await this.phone.sh(`dumpsys activity recents | grep -c "realActivity={${PKG}" || true`)).match(/[1-9]/));
    await until("the app to open", async () => { if (await this.phone.pid()) return this.phone.appOnTop(); await this.phone.openFromIcon(); return false; }, { timeout: 30_000, every: 700 });
    await this.ready();
    if (address !== LEDGER) await this.go(address);
  }
  ready(timeout = 40_000) {
    return this.wait("the ledger to open", () => /signedin=1/.test(location.search) && document.readyState === "complete" && document.querySelectorAll("#main > *").length > 0 && /Synced|waiting/.test(document.querySelector("#sync").textContent), { timeout });
  }
  /** Another situation, by its page address (see BRIEF.md). */
  async go(address, path = "/index.html") {
    await this.ask((to) => { setTimeout(() => location.assign(to), 0); }, `${path}?${address}`);
    await this.wait(`the page ${path}?${address}`, (p, q) => location.pathname === p && location.search === "?" + q && document.readyState === "complete", path, address, { timeout: 20_000 });
    if (/signedin=1/.test(address)) await this.ready();
    else if (path === "/index.html") await this.wait("the Welcome page", () => !!document.querySelector('#gate:not([hidden]) [data-g="signin"]'));
  }
  async tab(name) { await this.tap(`#tab-${name}`); await this.wait(`the ${name} tab`, (n) => document.querySelector(`#tab-${n}`).getAttribute("aria-selected") === "true", name); }

  /* ---------- fingers ---------- */
  /**
   * Where an element is, and what a finger on its middle would really touch.
   * { x, y, w, h } in the page's own (CSS) pixels; `over` names whatever covers it, or is null.
   */
  spot(sel) {
    return this.ask((s) => {
      const el = document.querySelector(s);
      if (!el || !el.getClientRects().length) return null;
      const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      const own = hit && (el === hit || el.contains(hit) || (hit.tagName === "LABEL" && hit.control === el) || (hit.tagName === "SELECT" && el.contains(hit)));
      const name = (e) => (e ? `<${e.tagName.toLowerCase()}${e.id ? " #" + e.id : ""}${typeof e.className === "string" && e.className ? " ." + e.className.trim().replace(/\s+/g, ".") : ""}>` : "nothing (it's outside the page's window)");
      return { x: r.x, y: r.y, w: r.width, h: r.height, over: own ? null : name(hit) };
    }, sel);
  }
  /** The page's measure of itself, to turn its pixels into the screen's. */
  async scale() {
    const v = await this.ask(() => ({ d: devicePixelRatio, w: innerWidth, h: innerHeight, x: visualViewport.offsetLeft, y: visualViewport.offsetTop, vh: visualViewport.height, z: visualViewport.scale }));
    const key = JSON.stringify(v);
    if (!this.at || this.at.key !== key || this.at.pid !== this.link.pid) this.at = { key, pid: this.link.pid, frame: await this.phone.webviewFrame() };
    return { ...v, frame: this.at.frame };
  }
  /** An element's place on the screen, in the screen's pixels. */
  async onScreen(sel) {
    const s = await this.spot(sel);
    if (!s) return null;
    const v = await this.scale(), k = v.d * v.z, left = v.frame.x + (s.x - v.x) * k, top = v.frame.y + (s.y - v.y) * k;
    return { left, top, right: left + s.w * k, bottom: top + s.h * k, over: s.over };
  }
  /** Scrolls an element into the room there is for it (in a sheet: between its title and its Save row), as a person would before tapping it. */
  reveal(sel) {
    return this.ask((s) => {
      const e = document.querySelector(s); if (!e) return;
      const sheet = e.closest(".sheet"), head = sheet && sheet.querySelector(".sh"), foot = sheet && sheet.querySelector(":scope > .btnrow:last-child");
      if ((head && head.contains(e)) || (foot && foot.contains(e)) || e.closest(".tabbar, .confirm, .toast, .sp-head, #gate")) return;
      const r = e.getBoundingClientRect(), top = head ? head.getBoundingClientRect().bottom : 90, dock = document.querySelector(".tabbar .fab");
      const bottom = foot ? Math.min(foot.getBoundingClientRect().top, innerHeight - 20) : sheet || document.querySelector(".searchpanel") ? innerHeight - 20 : dock.getBoundingClientRect().top - 8;
      if (r.top >= top && r.bottom <= bottom) return;
      (sheet || e.closest(".sp-body") || document.scrollingElement).scrollBy({ top: (r.top + r.bottom) / 2 - (top + bottom) / 2, behavior: "instant" });
    }, sel);
  }
  /**
   * Taps an element with a finger. It has to be there, still, and not covered by anything.
   * The short wait is a person's: the page ignores a second tap within 0.3 s of a sheet opening or closing.
   */
  async tap(sel, { x = 0.5, y = 0.5 } = {}) {
    const at = await until(`${sel} to be where a finger can reach it`, async () => {
      if (!(await this.spot(sel))) throw new Error("it isn't on the page");
      await this.reveal(sel); // again if the page has moved meanwhile, as a person would
      const now = await settled(sel, () => this.onScreen(sel));
      if (now.over) throw new Error(`a tap would land on ${now.over}`);
      return now;
    });
    await sleep(350);
    await this.phone.tapAt(at.left + (at.right - at.left) * x, at.top + (at.bottom - at.top) * y);
  }
  /** Taps a text field and waits for the keyboard. */
  async tapField(sel) {
    await this.tap(sel);
    await this.wait(`${sel} to be chosen`, (s) => document.activeElement === document.querySelector(s), sel);
    return this.phone.waitKeyboard();
  }
  async fill(sel, text) {
    await this.tapField(sel);
    await this.phone.type(text);
    await this.wait(`${sel} to say ${text}`, (s, t) => document.querySelector(s).value === t, sel, text);
  }

  /* ---------- what's showing ---------- */
  value(sel) { return this.ask((s) => (document.querySelector(s) || {}).value ?? null, sel); }
  text(sel) { return this.ask((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, " ").trim() : null; }, sel); }
  sheetOpen() { return this.ask(() => !!document.querySelector("#sheet, #wsheet")); }
  waitSheet(open = true) { return this.wait(open ? "the sheet to open" : "the sheet to close", (o) => !!document.querySelector("#sheet, #wsheet") === o, open); }
  asking() { return this.ask(() => { const c = document.querySelector(".confirm"); return c ? c.textContent.replace(/\s+/g, " ").trim() : null; }); }
  synced(timeout = 10_000) { return this.wait("“Synced”", () => document.querySelector("#sync").textContent.trim() === "Synced", { timeout }); }
  /** Money left this month, from the top of the Log. */
  left() { return this.ask(() => { const b = document.querySelector("#budget .big"), t = b.textContent.replace(/[^\d.−-]/g, "").replace("−", "-"); return Math.round(parseFloat(t) * 100); }); }
  /** The Log's rows that contain a text: [{ id, day, text }]. */
  rows(text) { return this.ask((t) => [...document.querySelectorAll("#main .entry[data-edit]")].filter((e) => e.textContent.includes(t)).map((e) => ({ id: e.dataset.edit, day: (e.closest("[data-day]") || { dataset: {} }).dataset.day, text: e.textContent.replace(/\s+/g, " ").trim() })), text); }
  /** Entries in the pretend database with this remark: what really reached "the ledger". */
  inLedger(remark) { return this.ask((r) => Object.entries(window.__fbMock.M.docs).filter(([p]) => p.startsWith("months/")).flatMap(([, d]) => d.entries || []).filter((e) => e.rm === r), remark); }

  /* ---------- things a person does ---------- */
  async openAdd() { await this.tap("#fab"); await this.waitSheet(); }
  /** Writes an expense and saves it. Its remark is how a test finds it again (with a capital: Android's keyboard may add one). */
  async add(amount, remark) {
    await this.openAdd();
    await this.fill("#f-amt", amount);
    await this.fill("#f-rm", remark);
    await this.phone.key("KEYCODE_ENTER"); // the keyboard's Done
    await this.phone.waitKeyboard(false);
    await this.tap('#sheet button[type="submit"]');
    await this.waitSheet(false);
  }
}
