// Reads the manifest that is really inside an APK (after every library has added its part), with the SDK's own aapt2.
import path from "node:path";
import { readdir } from "node:fs/promises";
import { SDK, run } from "./util.mjs";

export async function buildTool(name) { const all = (await readdir(path.join(SDK, "build-tools"))).sort((a, b) => a.localeCompare(b, "en", { numeric: true })); return path.join(SDK, "build-tools", all.at(-1), name); }

export async function manifest(apk) {
  const text = await run(await buildTool("aapt2"), ["dump", "xmltree", apk, "--file", "AndroidManifest.xml"]);
  const root = { tag: "", attrs: {}, kids: [], depth: -1 }, open = [root];
  for (const line of text.split("\n")) {
    const e = line.match(/^(\s*)E: ([\w.-]+)/), a = line.match(/^\s*A: (?:http:\/\/schemas\.android\.com\/apk\/res\/android:)?([\w.-]+)(?:\(0x[0-9a-f]+\))?=(.*)$/);
    if (e) { const n = { tag: e[2], attrs: {}, kids: [], depth: e[1].length }; while (open.at(-1).depth >= n.depth) open.pop(); open.at(-1).kids.push(n); open.push(n); }
    else if (a) { const v = a[2].replace(/ \(Raw: .*\)$/, "").replace(/^"(.*)"$/, "$1"); open.at(-1).attrs[a[1]] = v; }
  }
  const all = (n) => [n, ...n.kids.flatMap(all)];
  return { all: (tag) => all(root).filter((n) => n.tag === tag) };
}
