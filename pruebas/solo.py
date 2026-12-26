"""Deja degradados solo en un grupo de piezas (o los quita solo de ese grupo): python3 solo.py styles.css solo|quita grupo"""
import sys
G = {
 "cabecera": ".app-header", "botones": ".btn-primary, .btn-secondary, .nav-add span", "barra": ".bottom-nav", "filas": ".ml-row, .fd-week button",
 "tarjetas": ".week-card, .ml-card, .td-row, .rt-row, .rs-row, .day-card, .pf, .pf-goal, .chart-card, .kpi-card, .body-hero, .or-card, .progress-rank, .mission, .ladder, .entry-card, .sx, .qa-btn, .ms-stats > *, .modal-card, .fd-nums, .goal-proj, .hd-chip, .multi-bar, .exercise-head",
 "luz": "html" }
p, modo, g = sys.argv[1:4]; g = "".join(c for c in g if not c.isdigit()); todos = ", ".join(G.values())
if modo == "solo" and g == "otros": css = "".join(f"{x.strip()},{x.strip()}::before,{x.strip()}::after" + "{background-image:none!important}\n" for x in todos.split(","))
elif modo == "solo": css = f":not({G[g]}), :not({G[g]})::before, :not({G[g]})::after " + "{background-image:none!important}\n"
else: css = "".join(f"{x.strip()},{x.strip()}::before,{x.strip()}::after" + "{background-image:none!important}\n" for x in G[g].split(","))
open(p, "a", encoding="utf-8").write("\n" + css); print(css[:300])
