// YumTum V13 on the web (written before web.js): the sign-in gate, the members' ledger on Firebase, the private screen
// for any other Google account, and the demo anyone can look around in, which never touches the real database.
// Runs on .audit/index-web.html with .audit/fb-mock.js. ?fbuser= picks the visit: (none) = a stranger, alex = a member,
// stranger = someone who signs in with an account that isn't one of the two.
(async () => {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const R = [], t = (id, name, pass, info) => R.push({ id, name, pass: !!pass, info: pass ? undefined : info });
  const until = async (f, ms = 5000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (f()) return true; } catch (e) {} await wait(50); } return false; };
  const FB = window.__fbMock, M = FB.M, who = new URLSearchParams(location.search).get("fbuser") || "";
  const vis = (el) => !!el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
  const btn = (re, root = document) => [...root.querySelectorAll("button")].find((b) => re.test(b.textContent));
  const text = () => document.body.innerText;
  const setVal = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  await wait(800);

  // ---- everyone starts at the gate: the name, one line, sign in, or look around; nothing of the ledger behind it
  const gate = $("#gate"); let REPO, codeOk, smalls;
  if (!new URLSearchParams(location.search).has("signedin")) {
  const labels = [...gate.querySelectorAll(".gbtns .btn")].map((b) => b.textContent.trim());
  t("G1", "the gate: YumTum, then Try the demo, View screenshots, See the code on GitHub and, last, Sign in with Google (V14.3)", vis(gate) && /YumTum/.test(gate.textContent.replace(/\s/g, "")) && labels.join("|") === "Try the demo|View screenshots|See the code on GitHub|Sign in with Google", labels);
  const bg = (re) => getComputedStyle([...gate.querySelectorAll(".gbtns .btn")].find((b) => re.test(b.textContent))).backgroundColor, clear = /rgba\(0, 0, 0, 0\)|transparent/;
  t("G1e", "Try the demo is the one filled button; Sign in is quiet (no fill, no border, never underlined)", gate.querySelectorAll(".gbtns .btn.primary").length === 1 && /Try the demo/.test(gate.querySelector(".gbtns .btn.primary").textContent) && clear.test(bg(/Sign in/)) && clear.test(getComputedStyle(btn(/Sign in/, gate)).borderTopColor) && getComputedStyle(btn(/Sign in/, gate)).textDecorationLine === "none", [bg(/Try/), bg(/Sign in/)]);
  // V14.6: on a touch screen it starts on the card, so no button wears the ring that's meant for keyboards
  t("G1f", "the focus starts on Try the demo, or on a touch screen on the card, with no ring", matchMedia("(pointer: coarse)").matches ? document.activeElement === gate && !gate.querySelector(":focus-visible") : document.activeElement === gate.querySelector('[data-g="try"]'), document.activeElement && document.activeElement.textContent);
  t("G1b", "the caption: Only the owners can sign in (bold, own line), then where the code is (V14.3)", (gate.querySelector(".gnote") || {}).textContent === "Only the owners can sign in.The code is public at github.com/zhuhy1994/yumtum-ledger" && getComputedStyle(gate.querySelector(".gnote b")).display === "block", (gate.querySelector(".gnote") || {}).textContent);
  // V14.3: the public repo, for a stranger who only got the app's address
  REPO = "https://github.com/zhuhy1994/yumtum-ledger"; codeOk = (root) => { const a = root.querySelector('[data-g="code"]'), s = root.querySelector('[data-g="shots"]'), k = ["backgroundColor", "borderTopColor", "color", "fontSize", "minHeight", "borderRadius"]; return !!a && a.tagName === "A" && a.href === REPO && a.target === "_blank" && /noopener/.test(a.rel) && getComputedStyle(a).textDecorationLine === "none" && k.every((p) => getComputedStyle(a)[p] === getComputedStyle(s)[p]); };
  t("R1", "See the code on GitHub is a link to the public repo in a new tab, looking like View screenshots, never underlined", codeOk(gate), (gate.querySelector('[data-g="code"]') || {}).outerHTML);
  const addr = gate.querySelector(".gnote .gaddr"); smalls = (root) => [...root.querySelectorAll("p,b,span,a,button")].filter((el) => el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 13).map((el) => el.textContent.trim().slice(0, 30));
  t("R2", "the address is plain text on one line of its own", !!addr && addr.textContent === "github.com/zhuhy1994/yumtum-ledger" && !addr.closest("a") && getComputedStyle(addr).display === "block" && addr.getBoundingClientRect().height < 1.9 * parseFloat(getComputedStyle(addr).fontSize) && addr.scrollWidth <= addr.clientWidth, addr && [addr.getBoundingClientRect().height, addr.scrollWidth, addr.clientWidth]);
  t("R3", "the welcome line says what the app is", gate.querySelector(".gcard p").textContent === "A food and drinks budget app, used every day.", gate.querySelector(".gcard p").textContent);
  t("R4", "nothing on the welcome page is smaller than 13 px", smalls(gate).length === 0, smalls(gate));
  t("R5", "the welcome page doesn't scroll sideways, and its last line can be reached", gate.scrollWidth <= gate.clientWidth && document.documentElement.scrollWidth <= innerWidth && (gate.scrollTop = 1e5, gate.querySelector(".gfoot").getBoundingClientRect().bottom <= innerHeight) && (gate.scrollTop = 0, gate.querySelector(".glogo").getBoundingClientRect().top >= 0), [gate.scrollWidth, gate.clientWidth]);
  const mid = (el) => { const r = document.createRange(); r.selectNodeContents(el); const a = r.getBoundingClientRect(), b = el.getBoundingClientRect(); return Math.abs(a.top + a.height / 2 - (b.top + b.height / 2)); };
  t("R6", "the words sit in the middle of every button, links included", [...gate.querySelectorAll(".gbtns .btn")].every((b) => mid(b) <= 1.5), [...gate.querySelectorAll(".gbtns .btn")].map(mid));
  { const p = gate.querySelector(".gcard p"), r = document.createRange(), n = p.firstChild, w = []; r.setStart(n, n.length - 4); r.setEnd(n, n.length); const last = r.getBoundingClientRect(); r.setStart(n, 0); for (const x of r.getClientRects()) w.push([x.top, x.width]);
    t("R7", "the welcome line doesn't leave one short word on its own line", w.length === 1 || w[w.length - 1][1] > 60, [w, last.top]); }
  t("G1c", "every button is a full-width 48 pt tap target", [...gate.querySelectorAll(".gbtns .btn")].every((b) => b.getBoundingClientRect().height >= 48 && b.getBoundingClientRect().width >= gate.querySelector(".gbtns").getBoundingClientRect().width - 1));
  t("G1d", "the card shows the YumTum logo", !!gate.querySelector("svg.glogo") && gate.querySelector("svg.glogo").getBoundingClientRect().width >= 48);
  t("G2", "nothing was read from the database before signing in", M.reads.length === 0, M.reads);
  t("G3", "no entries or totals are on the page behind it", $$(".entry").length === 0 && !/\$\d/.test(($("#main") || {}).innerText || ""), $$(".entry").length);
  t("G4", "the gate is a dialog that holds the focus (the app behind can't be tabbed to)", gate.getAttribute("role") === "dialog" && ($(".wrap") || {}).inert === true);
  }

  // ---- the gate's footer: the owner's notice, exactly as written
  if (!new URLSearchParams(location.search).has("signedin")) {
    const ft = $("#gate .gfoot"), txt = ft ? [...ft.querySelectorAll("p")].map((p) => p.textContent.trim()).join(" ").replace(/\s+/g, " ") : ""; // as written (the © line shows in capitals)
    t("N1", "the gate ends with the licence notice, word for word, the © line in small caps (V14; licence wording after V14)", txt === "© 2026 Huaying YumTum is licensed under the PolyForm Noncommercial License 1.0.0. You may use, change and share it for noncommercial purposes. Any other use needs the owner's permission." && ft.querySelectorAll("p").length === 2 && getComputedStyle(ft.querySelector(".c")).fontVariantCaps === "small-caps", txt);
    const fs = ft && parseFloat(getComputedStyle(ft.querySelector("p:last-child")).fontSize);
    t("N2", "it sits below the card, in small print (13 px since V14.3), no wider than 330", ft && ft.getBoundingClientRect().top >= $("#gate .gcard").getBoundingClientRect().bottom && fs === 13 && ft.getBoundingClientRect().width <= 330.5, [fs, ft && ft.getBoundingClientRect().width]);
    // contrast of the small print against the page (WCAG AA for small text: 4.5:1), in whichever theme this run uses
    const rgb = (c) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number), lum = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const fg = getComputedStyle(ft.querySelector("p:last-child")).color, bg = getComputedStyle(gate).backgroundColor, L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    t("N3", `the small print is readable: contrast ${ratio.toFixed(2)}:1 (4.5 or more)`, ratio >= 4.5, [fg, bg]);
  }

  if (!who) {
    // ---- V14: "Check the screenshots" opens a full-screen gallery; "Try with the demo" goes to /demo/; the V13
    // in-memory demo is gone
    t("D0", "the V13 in-memory demo is gone", !gate.querySelector('[data-g="demo"]') && !$("#demo-bar") && !/Look around the demo/.test(text()));
    const tryA = gate.querySelector('[data-g="try"]');
    t("D1", "Try with the demo is a link to /demo/ next to this page", !!tryA && tryA.tagName === "A" && new URL(tryA.href).pathname === new URL(window.YumTumShell ? "demo/index.html" : "demo/", location.href).pathname, /* the apps need the file's name */ tryA && tryA.href);
    const opener = btn(/View screenshots/, gate); opener.click(); await wait(300);
    const sh = $("#shots"), img = () => sh.querySelector("img"), n = () => sh.querySelector(".sn").textContent, cap = () => sh.querySelector("figcaption").textContent;
    t("S1", "the gallery opens full screen, as a dialog", vis(sh) && sh.getAttribute("role") === "dialog" && Math.abs(sh.getBoundingClientRect().width - innerWidth) < 1 && Math.abs(sh.getBoundingClientRect().height - innerHeight) < 1);
    t("S2", "headed Screenshots, it starts on 1 of 5 with its caption", sh.querySelector("#shots-t").textContent === "Screenshots" && sh.getAttribute("aria-labelledby") === "shots-t" && n() === "1 of 5" && cap() === "Log: every expense, day by day", [n(), cap()]);
    t("S3", "the screenshot loads, and fits the screen", await until(() => img().complete && img().naturalWidth > 0, 4000) && img().getBoundingClientRect().right <= innerWidth + 0.5 && img().getBoundingClientRect().bottom <= innerHeight, img().src);
    t("S4", "the picture says what it shows (alt text)", img().alt === "YumTum Log screen with sample data", img().alt);
    t("S5", "Close is focused, and Close, Back and Next are 44 pt or more", document.activeElement === sh.querySelector('[data-s="close"]') && [...sh.querySelectorAll("button")].every((b) => b.getBoundingClientRect().height >= 44));
    t("S6", "on the first, Back can't be used", sh.querySelector('[data-s="back"]').disabled);
    sh.querySelector('[data-s="next"]').click(); await wait(100);
    t("S7", "Next goes to 2 of 5", n() === "2 of 5" && /shots\/2-/.test(img().src) && cap() === "Add an expense in seconds" && img().alt === "Add expense sheet with the Expense and Blocked dates switch", [n(), img().src, cap()]);
    sh.querySelector('[data-s="back"]').click(); await wait(100);
    t("S8", "Back goes to 1 of 5", n() === "1 of 5");
    const fig = sh.querySelector("figure"), r = fig.getBoundingClientRect(), y = r.top + r.height / 2;
    const swipe = (x0, x1) => { fig.dispatchEvent(new PointerEvent("pointerdown", { clientX: x0, clientY: y, bubbles: true })); fig.dispatchEvent(new PointerEvent("pointerup", { clientX: x1, clientY: y, bubbles: true })); };
    swipe(300, 120); await wait(100);
    t("S9", "a swipe to the left goes forward", n() === "2 of 5", n());
    swipe(120, 300); await wait(100);
    t("S10", "a swipe to the right goes back", n() === "1 of 5", n());
    swipe(200, 185); await wait(100);
    t("S11", "a tap or a short drag doesn't turn the page", n() === "1 of 5", n());
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); await wait(100);
    t("S12", "the arrow keys turn the pages too", n() === "2 of 5", n());
    t("S13", "the page never scrolls sideways", document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth, [document.documentElement.scrollWidth, innerWidth]);
    for (let i = 0; i < 3; i++) { sh.querySelector('[data-s="next"]').click(); await wait(60); }
    t("S14", "the last one, Repeat visits: Next can't be used, the buttons are Back, Next and Close", n() === "5 of 5" && cap() === "Repeat visits: your regular places" && sh.querySelector('[data-s="next"]').disabled && [...sh.querySelectorAll("button")].map((b) => b.textContent).sort().join("|") === "Back|Close|Next", [n(), cap()]);
    swipe(300, 120); await wait(100);
    t("S14b", "a swipe past the last one stays on it", n() === "5 of 5" && vis(sh));
    sh.querySelector('[data-s="close"]').click(); await wait(150);
    t("S15", "Close goes back to the welcome card, focus on View screenshots", !vis(sh) && vis(gate) && document.activeElement === opener, [vis(sh), document.activeElement && document.activeElement.textContent]);
    opener.click(); await wait(150);
    t("S16", "it opens again on the first one", vis(sh) && n() === "1 of 5", n());
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await wait(150);
    t("S17", "Escape closes it", !vis(sh) && vis(gate));
    opener.click(); await wait(150); sh.querySelector('[data-s="close"]').click(); await wait(150);
    t("S18", "Close closes it", !vis(sh));
    t("S19", "looking at the screenshots reads nothing from the database", M.reads.length === 0 && M.writes.length === 0, [M.reads, M.writes]);
    const meta = (k) => (document.querySelector(`meta[name="${k}"],meta[property="${k}"]`) || {}).content || "";
    t("M1", "a description and link-preview tags: title, description, address and a picture with alt text", meta("description") === "A food and drinks budget app, used every day. Try the demo with sample data." && meta("og:title") === "YumTum" && meta("og:description") === meta("description") && /^https:\/\/[a-z0-9-]+\.web\.app\/$/.test(meta("og:url")) && meta("og:image") === meta("og:url") + "og.png" && !!meta("og:image:alt") && meta("twitter:card") === "summary_large_image", ["description", "og:title", "og:url", "og:image", "twitter:card"].map(meta));
    const pic = new Image(); pic.src = "og.png"; await until(() => pic.complete, 4000);
    if (!window.YumTumShell) t("M2", "the preview picture is there, 1200 by 630", pic.naturalWidth === 1200 && pic.naturalHeight === 630, [pic.naturalWidth, pic.naturalHeight]);
    const icons = [...document.querySelectorAll('link[rel="icon"]')].map((l) => l.getAttribute("href")), tc = [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => [m.content, m.media]);
    t("I1", "a tab icon (SVG, with a PNG fallback) and the home-screen icon as before", icons.includes("favicon.svg") && icons.includes("icon-192.png") && document.querySelector('link[rel="apple-touch-icon"]').getAttribute("href") === "icon-180.png", icons);
    t("I2", "theme colours for light (green) and dark (black)", JSON.stringify(tc) === JSON.stringify([["#1E7A4C", "(prefers-color-scheme: light)"], ["#000000", "(prefers-color-scheme: dark)"]]), tc);
    const fav = await (await fetch("favicon.svg")).text();
    t("I3", "the SVG tab icon turns black with a green smiley in dark mode", /prefers-color-scheme: ?dark/.test(fav) && /\.bg\{fill:#000000\}/.test(fav.replace(/\s/g, "")), fav.slice(0, 200));
    const logoBg = getComputedStyle(gate.querySelector(".glogo .bg")).fill, dark = matchMedia("(prefers-color-scheme: dark)").matches;
    t("I4", `the welcome card's logo: ${dark ? "black" : "green"} in ${dark ? "dark" : "light"} mode`, dark ? logoBg === "rgb(0, 0, 0)" : logoBg === "rgb(30, 122, 76)", logoBg);
  }

  // ---- V14: the offline and failed cards read the same: Can't connect right now; Try again, Try the demo
  const qs = new URLSearchParams(location.search);
  if (qs.get("fbfail") === "people" || qs.get("fbsignin") === "fail") {
    btn(/Sign in with Google/, gate).click(); await until(() => /Can't connect right now/.test($("#gate").textContent), 5000);
    const card = $("#gate .gcard").innerText, bl = [...$("#gate").querySelectorAll(".gbtns .btn")].map((b) => b.textContent.trim());
    t("C1", `${qs.has("fbsignin") ? "failed" : "offline"} card: Can't connect right now. Check your connection and try again.`, /Can't connect right now\.\s*Check your connection and try again\./.test(card), card);
    t("C2", "its buttons: Try again, Try the demo", bl.join("|") === "Try again|Try the demo", bl);
    M.failPaths = null; btn(/Try again/, $("#gate")).click();
    t("C3", "Try again gets in once it can", await until(() => !vis($("#gate")) && $$(".entry").length > 5, 6000), $("#gate") && $("#gate").textContent.slice(0, 80));
    return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
  }

  if (who === "alex" && new URLSearchParams(location.search).has("signedin")) {
    t("K1", "a phone still signed in opens straight to the ledger: no sign-in card at all", !vis($("#gate")) && !/Signing in|Sign in with Google/.test(text()), $("#gate") && $("#gate").textContent);
    { const lg = $('[data-tab="log"]'); if (lg) lg.click(); } // (the tab last used in this browser may be another one)
    t("K2", "the ledger loads", await until(() => $$(".entry").length > 5, 6000) && /Synced|Connecting/.test($("#sync").textContent), [$$(".entry").length, $("#sync").textContent]);
    t("K3", "…and only after the account is confirmed (no data before)", M.reads[0] === "config/people", M.reads.slice(0, 3));
    return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
  }

  if (who === "alex") {
    // ---- a member: sign in, and it's the shared ledger, saved to Firebase as Alex
    btn(/Sign in with Google/, gate).click(); await until(() => !vis($("#gate")) && $$(".entry").length > 5, 6000); await wait(500);
    t("H1", "after signing in the gate is gone and the ledger is there", !vis($("#gate")) && $$(".entry").length > 5, $$(".entry").length);
    t("H2", "the pill says Synced", await until(() => /Synced/.test($("#sync").textContent), 4000), $("#sync").textContent);
    t("H3", "no gallery or demo for a member", !vis($("#demo-bar")) && !vis($("#shots")));
    // the new entry is found by its id: the sample data may hold another one at the same price
    const had = new Set((M.docs["months/2026-11"].entries || []).map((e) => e.id)), fresh = () => (M.docs["months/2026-11"].entries || []).find((e) => !had.has(e.id) && e.a === 3.37);
    $("#fab").click(); await wait(400); setVal($("#f-amt"), "3.37"); $("#sheet").requestSubmit();
    await until(fresh, 5000);
    const e = fresh() || {};
    t("H4", "a save goes to Firebase, stamped as Alex's existing id (history stays Alex's)", e.by === "u_alex_sample_0000000000", e);
    t("H5", "it took the month's lease first (one write at a time across phones)", !!M.docs["leases/months~2026-11"] && typeof M.docs["leases/months~2026-11"].until === "number", Object.keys(M.docs).filter((k) => /lease/.test(k)));
    t("H6", "the day's backup was kept on Firebase", !!M.docs["backup/meta"] && M.docs["backup/meta"].day === "2026-11-12", M.docs["backup/meta"]);
    t("H7", "nothing was refused along the way", M.denied.length === 0, M.denied);
    $('[data-tab="settings"]').click(); await wait(300);
    t("H8", "Settings says who is signed in and offers Sign out", /alex@example\.com/.test(text()) && !!btn(/Sign out/), text().slice(-400));
  }

  if (who === "stranger") {
    // ---- any other Google account: a polite private screen, no data, and the demo
    btn(/Sign in with Google/, gate).click(); await until(() => /This YumTum is private/.test($("#gate").textContent), 5000); // (the footer says "private application" too)
    t("P1", "another account gets the private screen, naming the account", vis($("#gate")) && /This YumTum is private/.test($("#gate").textContent) && /curious\.person@example\.com/.test($("#gate").textContent), $("#gate").textContent);
    t("P2", "no data reached the page", $$(".entry").length === 0 && M.reads.length === 0, [M.reads, $$(".entry").length]);
    t("P3", "it says the account isn't authorised, and offers Try the demo, View screenshots, See the code on GitHub and Sign out (V14.3)", /This YumTum is private\.\s*curious\.person@example\.com is not an authorised account\./.test($("#gate .gcard").innerText) && [...$("#gate").querySelectorAll(".gbtns .btn")].map((b) => b.textContent.trim()).join("|") === "Try the demo|View screenshots|See the code on GitHub|Sign out", $("#gate .gcard").innerText);
    const g = $("#gate"); // (an account name can be long: the card is checked at 320 too)
    g.style.right = "auto"; g.style.width = "320px";
    t("P5", "the private card links the code the same way, and fits a 320 px phone", codeOk(g) && g.scrollWidth <= g.clientWidth && [...g.querySelectorAll(".gbtns .btn")].every((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height < 60), [g.scrollWidth, g.clientWidth]);
    t("P6", "nothing on it is smaller than 13 px", smalls(g).length === 0, smalls(g));
    g.style.right = ""; g.style.width = "";
    btn(/Sign out/, $("#gate")).click(); await until(() => !!btn(/Sign in with Google/, $("#gate")), 3000);
    t("P4", "Sign out goes back to the gate", !!btn(/Sign in with Google/, $("#gate")) && !M.user);
  }
  return JSON.stringify({ total: R.length, passed: R.filter((x) => x.pass).length, failed: R.filter((x) => !x.pass) });
})();
