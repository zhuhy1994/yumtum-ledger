// Talks to the page inside the app's WebView, over the same connection chrome://inspect uses. Only debug builds allow it.
// Used to read the page and to put it in a situation; what a person would do is done with real touches (phone.mjs).
import { until } from "./util.mjs";

export class Page {
  static async attach(phone, pkg) {
    const pid = await phone.pid(pkg);
    if (!pid) throw new Error("the app isn't running");
    const port = await phone.forward(`localabstract:webview_devtools_remote_${pid}`);
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(3000) })).json();
    // after the activity is made again there can be two for a moment: take the one on the screen
    const seen = (t) => { try { const d = JSON.parse(t.description); return (d.attached ? 2 : 0) + (d.visible && !d.empty ? 1 : 0); } catch { return 0; } };
    const target = list.filter((t) => t.type === "page").sort((a, b) => seen(b) - seen(a))[0];
    if (!target) throw new Error("the WebView has no page yet");
    const page = new Page();
    page.pid = pid;
    page.ws = new WebSocket(target.webSocketDebuggerUrl);
    page.calls = new Map(); page.next = 1; page.open = true;
    page.ws.onclose = () => { page.open = false; for (const { fail } of page.calls.values()) fail(new Error("the page's connection closed")); page.calls.clear(); };
    page.ws.onmessage = (m) => {
      const { id, result, error } = JSON.parse(m.data), c = page.calls.get(id);
      if (!c) return;
      page.calls.delete(id);
      error ? c.fail(new Error(error.message)) : c.done(result);
    };
    await new Promise((ok, no) => { page.ws.onopen = ok; page.ws.onerror = () => no(new Error("couldn't connect to the page")); });
    return page;
  }

  send(method, params = {}, timeout = 8000) {
    return new Promise((done, fail) => {
      if (!this.open) return fail(new Error("the page's connection is closed"));
      const id = this.next++, t = setTimeout(() => { this.calls.delete(id); fail(new Error(`${method}: no answer in ${timeout} ms`)); }, timeout);
      this.calls.set(id, { done: (r) => { clearTimeout(t); done(r); }, fail: (e) => { clearTimeout(t); fail(e); } });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  /** Runs a function in the page and returns its (plain) result. */
  async eval(fn, ...args) {
    const r = await this.send("Runtime.evaluate", { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error("in the page: " + ((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text).split("\n")[0]);
    return r.result.value;
  }

  close() { try { this.ws.close(); } catch { /* already gone */ } }
}

export const attach = (phone, pkg, timeout = 20_000) => until("the app's page to answer", () => Page.attach(phone, pkg), { timeout, every: 200 });
