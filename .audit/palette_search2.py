import math, os, sys
sys.path.insert(0, os.environ["DATAVIZ_SCRIPTS"])  # the folder holding validate_palette.py (Claude's dataviz skill)
import validate_palette as V
ORDER = ["Everyday meals", "Restaurants", "Coffee", "Bubble tea", "Other drinks", "Bakery", "Desserts", "Bites"]
HUE = {"Everyday meals": [285, 292], "Restaurants": [35, 42], "Coffee": [55, 62], "Bubble tea": [170, 182],
       "Other drinks": [245, 255], "Bakery": [80, 88], "Desserts": [350, 358], "Bites": [130, 140]}
SURF = {"light": "#FFFFFF", "dark": "#171F1A"}
BAND = {"light": (0.43, 0.77), "dark": (0.48, 0.67)}
def oklch2hex(L, C, h):
    a, b = C * math.cos(math.radians(h)), C * math.sin(math.radians(h))
    l_ = L + 0.3963377774 * a + 0.2158037573 * b; m_ = L - 0.1055613458 * a - 0.0638541728 * b; s_ = L - 0.0894841775 * a - 1.2914855480 * b
    l, m, s = l_ ** 3, m_ ** 3, s_ ** 3
    r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    bb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    out = []
    for c in (r, g, bb):
        if c < -1e-4 or c > 1 + 1e-4: return None
        out.append(round(max(0, min(1, V.lin2s(max(0, c)))) * 255))
    return "#%02X%02X%02X" % tuple(out)
def cands(g, mode, cmin):
    lo, hi = BAND[mode]; res = []
    for h in HUE[g]:
        for L in [x / 100 for x in range(int(lo * 100) + 1, int(hi * 100), 3)]:
            for C in [0.11, 0.13, 0.15, 0.17]:
                hx = oklch2hex(L, C, h)
                if hx and V.contrast(hx, SURF[mode]) >= cmin and V.oklch(hx)[1] >= 0.10: res.append(hx)
    return sorted(set(res))
def pair(a, b):
    return min(V.deltaE(a, b, "protan"), V.deltaE(a, b, "deutan")), V.deltaE(a, b)
def solve(mode, cmin):
    C = [cands(g, mode, cmin) for g in ORDER]
    best = None
    for f in C[0]:
        dp = {f: (99, 99, [f])}
        for i in range(1, len(ORDER)):
            nd = {}
            for x in C[i]:
                for p, (cv, nr, path) in dp.items():
                    pc, pn = pair(p, x)
                    if pn < 15: continue
                    v = (min(cv, pc), min(nr, pn), path + [x])
                    if x not in nd or v[0] > nd[x][0]: nd[x] = v
            dp = nd
        for x, (cv, nr, path) in dp.items():
            wc, wn = pair(x, f)
            if wn < 15: continue
            v = (min(cv, wc), min(nr, wn), path)
            if not best or v[0] > best[0]: best = v
    return best
for mode in ("light", "dark"):
    for cmin in (3.0, 2.5):
        b = solve(mode, cmin)
        if b:
            print(mode, "contrast>=", cmin, "worst CVD %.1f normal %.1f" % (b[0], b[1]))
            for g, h in zip(ORDER, b[2]): L, Cc = V.oklch(h); print("  %-15s %s L%.2f C%.3f contrast %.1f" % (g, h, L, Cc, V.contrast(h, SURF[mode])))
            break
        else: print(mode, "contrast>=", cmin, "no solution")
