"""Variantes del encabezado: python3 cabeza.py styles.css a|b|c|d|e|f"""
import sys
p, v = sys.argv[1], sys.argv[2][0]
Z = "color-mix(in srgb, var(--zone) 30%, var(--bg))"
C = {
 "a": ".app-header{background:var(--bg)!important}",
 "b": f".app-header{{background:linear-gradient(100deg, var(--bg) 26%, {Z} 100%)!important}}",
 "c": f".app-header{{background:linear-gradient(180deg, var(--bg) 4%, transparent 92%), linear-gradient(100deg, color-mix(in srgb, var(--bg) 97%, transparent) 26%, color-mix(in srgb, {Z} 97%, transparent) 100%)!important}}",
 "d": ".app-header::after{display:none!important}",
 "e": f".app-header{{background:radial-gradient(90% 100% at 100% 100%, {Z}, var(--bg))!important}}",
 "f": f".app-header{{background:var(--bg)!important}} .app-header::before{{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg, var(--bg) 4%, transparent 92%), linear-gradient(100deg, var(--bg) 26%, {Z} 100%)}}",
}
open(p, "a", encoding="utf-8").write("\n" + C[v] + "\n"); print(C[v])
