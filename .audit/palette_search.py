"""Pick F&B group colours with the dataviz validator: fixed semantic order, every gate in both modes,
adjacency as the charts draw it (stack order + donut wrap-around), maximise worst colour-blind separation."""
import itertools, os, sys
sys.path.insert(0, os.environ["DATAVIZ_SCRIPTS"])  # the folder holding validate_palette.py (Claude's dataviz skill)
import validate_palette as V

ORDER = ["Everyday meals", "Restaurants", "Coffee", "Bubble tea", "Other drinks", "Bakery", "Desserts", "Bites"]
# (light, dark) candidate pairs per group, chosen by meaning
CAND = {
  "Everyday meals": [("#6752B5", "#A792F2"), ("#6250D6", "#9085E9")],
  "Restaurants":    [("#D0532A", "#FF8A5C"), ("#EB6834", "#D95926")],
  "Coffee":         [("#8B5523", "#C08552"), ("#9C5B2E", "#B5763F"), ("#A0522D", "#C78A55"), ("#7A4A24", "#B07A4E")],
  "Bubble tea":     [("#1BAF7A", "#199E70"), ("#12A39A", "#2BB3A8"), ("#0B93BF", "#4CCBF2")],
  "Other drinks":   [("#2A78D6", "#3987E5"), ("#5B8FD9", "#6FA3EE")],
  "Bakery":         [("#B8860B", "#D9A520"), ("#C08A00", "#C98500"), ("#EDA100", "#C98500")],
  "Desserts":       [("#D14D8A", "#E07FB0"), ("#E87BA4", "#D55181"), ("#C2417F", "#E57AB5")],
  "Bites":          [("#008300", "#2E9E3A"), ("#7F8F12", "#A9BA3A"), ("#4E8B1F", "#7DB24A")],
}
SURF = {"light": "#FFFFFF", "dark": "#171F1A"}
BAND = {"light": (0.43, 0.77), "dark": (0.48, 0.67)}

def score(pal, mode):
    pairs = list(zip(pal, pal[1:])) + [(pal[-1], pal[0])]   # donut wraps
    for h in pal:
        L, C = V.oklch(h)
        if not (BAND[mode][0] <= L <= BAND[mode][1]) or C < 0.10 or V.contrast(h, SURF[mode]) < 3.0:
            return None
    cvd = min(min(V.deltaE(a, b, "protan"), V.deltaE(a, b, "deutan")) for a, b in pairs)
    nrm = min(V.deltaE(a, b) for a, b in pairs)
    if nrm < 15 or cvd < 8: return None
    return cvd, nrm

best = None
for combo in itertools.product(*[CAND[g] for g in ORDER]):
    l = [c[0] for c in combo]; d = [c[1] for c in combo]
    sl, sd = score(l, "light"), score(d, "dark")
    if sl and sd:
        key = min(sl[0], sd[0])
        if not best or key > best[0]: best = (key, combo, sl, sd)
if not best: print("no passing combination"); sys.exit(1)
key, combo, sl, sd = best
for g, (l, d) in zip(ORDER, combo): print(f"{g:15s} light {l}  dark {d}")
print("light worst CVD %.1f normal %.1f | dark worst CVD %.1f normal %.1f" % (sl[0], sl[1], sd[0], sd[1]))
