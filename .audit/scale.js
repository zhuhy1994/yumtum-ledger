// Scale run in index.html, in three calls with a reload between each:
//   1. ({prepare}) => prepare(10)  : backs up the stored data, writes it multiplied 10× (fresh ids, same dates)
//   2. reload, then ({measure}) => measure() : times the heavy screens and the search
//   3. ({restore}) => restore()    : puts the backup back exactly (checked), then reload
({
  KEY: "yumtum-ledger-v2", BAK: "yumtum-ledger-v2.scale-backup",
  prepare(FACTOR) {
    const orig = localStorage.getItem(this.BAK) || localStorage.getItem(this.KEY);
    localStorage.setItem(this.BAK, orig);
    const S = JSON.parse(orig);
    for (const ym of Object.keys(S.months)) { const base = S.months[ym], out = []; for (let k = 0; k < FACTOR; k++) base.forEach((e) => out.push({ ...e, id: e.id + "_x" + k })); S.months[ym] = out; }
    localStorage.setItem(this.KEY, JSON.stringify(S));
    return Object.values(S.months).flat().length + " entries written";
  },
  async measure() {
    const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const t = async (fn, reps = 5) => { const ts = []; for (let i = 0; i < reps; i++) { const a = performance.now(); await fn(); ts.push(performance.now() - a); } ts.sort((x, y) => x - y); return +ts[Math.floor(reps / 2)].toFixed(1); };
    const n = Object.values(JSON.parse(localStorage.getItem(this.KEY)).months).flat().length;
    const food = await t(async () => { $('[data-tab="summary"]').click(); const f = $('[data-act="sumtab"][data-v="food"]'); if (f) f.click(); $('[data-tab="log"]').click(); });
    const month = await t(async () => { $("#prev").click(); $("#next").click(); });
    $("#searchbtn").click(); await wait(30);
    const sms = []; for (const q of ["soragan", "marlin", "lunch alex", "brambled", "oct"]) { const i = $("#sq"); i.value = q; i.dispatchEvent(new Event("input", { bubbles: true })); await wait(150); sms.push(window.__lastSearchMs); }
    $('[data-act="sclose"]').click(); sms.sort((a, b) => a - b);
    return JSON.stringify({ entries: n, foodHabitsMs: food, monthSwitchMs: month, searchMs: { median: +sms[2].toFixed(1), max: +sms[4].toFixed(1) } });
  },
  restore() {
    const b = localStorage.getItem(this.BAK); if (!b) return "no backup (nothing to restore)";
    localStorage.setItem(this.KEY, b); const ok = localStorage.getItem(this.KEY) === b; if (ok) localStorage.removeItem(this.BAK);
    return ok ? "restored exactly" : "RESTORE MISMATCH";
  },
})
