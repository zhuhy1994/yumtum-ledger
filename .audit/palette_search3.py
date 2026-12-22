import functools
import sys, math
exec(open("palette_search2.py").read().split("def cands")[0])
TARGET = {"Everyday meals": (0.52, 0.15), "Restaurants": (0.63, 0.17), "Coffee": (0.47, 0.11), "Bubble tea": (0.63, 0.12),
          "Other drinks": (0.57, 0.15), "Bakery": (0.67, 0.13), "Desserts": (0.61, 0.17), "Bites": (0.57, 0.16)}
def cands(g, mode, cmin):
    lo, hi = BAND[mode]; res = []
    for h in range(HUE[g][0] - 4, HUE[g][1] + 5, 4):
        for L in [x / 100 for x in range(int(lo * 100) + 1, int(hi * 100), 2)]:
            for C in [0.10, 0.11, 0.12, 0.13, 0.14, 0.15, 0.16, 0.17, 0.18]:
                hx = oklch2hex(L, C, h)
                if hx and V.contrast(hx, SURF[mode]) >= cmin and V.oklch(hx)[1] >= 0.10: res.append(hx)
    return sorted(set(res))
def cost(g, hx, mode):
    L, C = V.oklch(hx); tL, tC = TARGET[g]
    if mode == "dark": tL = min(tL + 0.06, 0.66)
    return abs(L - tL) * 3 + abs(C - tC) * 4
@functools.lru_cache(maxsize=None)
def ok(a, b):
    cv, nr = min(V.deltaE(a, b, "protan"), V.deltaE(a, b, "deutan")), V.deltaE(a, b)
    return cv >= 8 and nr >= 15
def solve(mode, cmin):
    C = [sorted(cands(g, mode, cmin), key=lambda h, g=g: cost(g, h, mode))[:40] for g in ORDER]
    best = None
    for f in C[0][:10]:
        dp = {f: (cost(ORDER[0], f, mode), [f])}
        for i in range(1, len(ORDER)):
            nd = {}
            for x in C[i]:
                for p, (c, path) in dp.items():
                    if not ok(p, x): continue
                    v = (c + cost(ORDER[i], x, mode), path + [x])
                    if x not in nd or v[0] < nd[x][0]: nd[x] = v
            dp = nd
        for x, (c, path) in dp.items():
            if ok(x, f) and (not best or c < best[0]): best = (c, path)
    return best
res = {}
for mode in ("light", "dark"):
    for cmin in (3.0, 2.5, 2.2):
        b = solve(mode, cmin)
        if b: res[mode] = (cmin, b[1]); break
for mode, (cmin, pal) in res.items():
    print(mode, "min contrast", cmin, ",".join(pal))
    for g, h in zip(ORDER, pal): L, Cc = V.oklch(h); print("  %-15s %s L%.2f C%.3f contrast %.1f" % (g, h, L, Cc, V.contrast(h, SURF[mode])))
