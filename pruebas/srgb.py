"""Pone la interpolación en sRGB a todos los degradados (para probar): python3 srgb.py styles.css"""
import re, sys
p = sys.argv[1]; s = open(p, encoding="utf-8").read(); n = 0
def fin(t, i):
    d = 0
    for k in range(i, len(t)):
        if t[k] == "(": d += 1
        elif t[k] == ")":
            if d == 0: return k, False
            d -= 1
        elif t[k] == "," and d == 0: return k, True
out, i = [], 0
for m in re.finditer(r"(linear|radial|conic)-gradient\(", s):
    a = m.end(); e, _ = fin(s, a); first = s[a:e].strip()
    pre = bool(re.match(r"^(-?[\d.]+(deg|turn|rad)|to |circle|ellipse|closest|farthest|at |from |-?[\d.]+(%|px|rem)\s+-?[\d.]+(%|px|rem))", first))
    if " in " in first: continue
    out.append(s[i:a]); out.append((s[a:e].rstrip() + " in srgb") if pre else ("in srgb, " + s[a:e])); i = e; n += 1
out.append(s[i:]); open(p, "w", encoding="utf-8").write("".join(out)); print("degradados cambiados", n)
