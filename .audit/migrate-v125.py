# V12.5 one-off: Repeat visits group members saved by V12 as whole names ("m:koi") become one member per F&B group the
# name was logged as ("m:koi|f:tea"), so Settings shows exactly what is grouped. A name not in the log keeps its V12 key.
# Usage: python3 .audit/migrate-v125.py <backup folder> <out settings.json>
import json, os, sys, unicodedata, re
src, out = sys.argv[1], sys.argv[2]
st = json.load(open(os.path.join(src, "config", "settings.json")))
ents = []
for f in os.listdir(os.path.join(src, "months")):
    ents += json.load(open(os.path.join(src, "months", f))).get("entries", [])
def rv_key(s):  # core.js normText + rvKey
    s = unicodedata.normalize("NFD", str(s).lower())
    s = re.sub(r"[̀-ͯ]", "", s)
    s = re.sub(r"[“”\"'’‘`]", "", s).replace("&", " and ")
    return re.sub(r"\s+", " ", s).strip()
MEALS = {"breakfast", "brunch", "lunch", "dinner"}
def fk(e):
    t = e.get("t")
    if t in MEALS: return "f:restaurant" if e.get("pl") else "f:everyday"
    if t == "drinks": return "f:" + e["sub"] if e.get("sub") else "f:drinks"
    return "f:" + t if t else "f:unsorted"
variants = {}
for e in ents:
    if e.get("c") == "fnb" and e.get("pl"):
        variants.setdefault(rv_key(e["pl"]), set()).add(fk(e))
mem = dict(st.get("rvMembers") or {}); changed = []
for k, v in list(mem.items()):
    if not k.startswith("m:") or "|" in k: continue
    nk = rv_key(k[2:])
    for f in sorted(variants.get(nk, [])):
        nkey = f"m:{nk}|{f}"
        if nkey not in mem: mem[nkey] = {"g": v["g"], "name": v["name"], "k": f, "at": v.get("at", "")}
        changed.append(f"{k} -> {nkey}")
    if variants.get(nk): del mem[k]
st["rvMembers"] = mem
json.dump(st, open(out, "w"), indent=1, ensure_ascii=False)
print("\n".join(changed) or "nothing to change")
