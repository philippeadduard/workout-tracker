"""Arranque común para capturas: abre la app con historial, perfil y peso de ejemplo."""
import json, os, random, time
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright

TZ = os.environ.get("WT_TZ", "America/Santiago")   # la misma hora para los datos y el navegador
os.environ['TZ'] = TZ; time.tzset()                  # y para las fechas que arma cada prueba

def seed():
    random.seed(7)
    plan = [("Press Banca", 70, 6), ("Remo Con Barra", 60, 8), ("Sentadilla Con Barra", 90, 5),
            ("Press Militar", 42.5, 6), ("Curl Con Barra", 32.5, 8), ("Peso Muerto Rumano", 95, 8)]
    recs, n, today = [], 0, datetime.now(ZoneInfo(TZ)).date()
    for d in range(40, 0, -2):
        day = today - timedelta(days=d)
        for ex, base, reps in random.sample(plan, 4):
            for s in range(3):
                n += 1
                recs.append({"id": f"d{n}", "fecha": day.isoformat(), "ejercicio": ex,
                             "peso": round((base + (40 - d) * 0.2) / 2.5) * 2.5, "reps": reps - (s == 2),
                             "createdAt": 1700000000000 + n * 60000})
    body = [{"id": f"b{i}", "fecha": (today - timedelta(days=35 - i * 5)).isoformat(), "peso": round(81.5 - i * 0.35, 1),
             "grasa": None, "musculo": None, "cintura": None} for i in range(8)]
    return recs, body

class App:
    def __init__(self, url, out, w=384, h=832, scale=2, profile=True, extra_args=(), perms=None, theme=None, split='ppl', motion=False, welcome=False, records=True):
        self.out = out
        self.p = sync_playwright().start()
        self.b = self.p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", *extra_args])
        self.ctx = self.b.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale, has_touch=True, is_mobile=True,
                                      locale="es-CL", timezone_id=TZ, permissions=perms or [],
                                      reduced_motion="no-preference" if motion else "reduce")
        recs, body = seed()
        if not records: recs = []
        self.ctx.add_init_script(f"""
          try {{ if (!localStorage.getItem('wt_seeded')) {{
            localStorage.setItem('wt_records_v1', {json.dumps(json.dumps(recs))});
            localStorage.setItem('wt_seeded', '1');
          }} }} catch {{}}""")
        self.page = self.ctx.new_page()
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.on("console", lambda m: self.errors.append("consola: " + m.text) if m.type == "error" and "navigator.vibrate" not in m.text else None)
        self.page.goto(url); self.page.wait_for_timeout(900)
        self.moved = self.ev("typeof overlayStack !== 'undefined' && overlayStack.includes('modalMoved')")
        if self.moved: self.ev("closeOverlay('modalMoved')")
        if welcome: self.fails = 0; return
        # La bienvenida tiene su propia prueba (bienvenida.py)
        self.ev("async () => { if (typeof closeWelcome === 'function') await closeWelcome(); }")
        # Al instalar, Entrenar pregunta la división; las pruebas parten con Push Pull Legs
        if split and self.ev("typeof applySplit === 'function' && !routines.length"):
            self.ev(f"applySplit(WTCatalog.SPLITS.find((s) => s.id === '{split}'), true)"); self.wait(200)
        if profile:
            self.ev(f"""async () => {{ profile = {{ sex: 'male', birthYear: 2003, heightCm: 178 }}; bodyLog = {json.dumps(body)};
              await saveProfile(); await saveBodyLog(); await WTDB.setSetting('lastBackupAt', Date.now()); settings.lastBackupAt = Date.now(); }}""")
        self.fails = 0
    def ev(self, code): return self.page.evaluate(code)
    def wait(self, ms=300): self.page.wait_for_timeout(ms)
    def shot(self, name, full=False, toast=False, ms=350):
        self.wait(ms)
        if not toast: self.ev("document.getElementById('toast').classList.remove('show')"); self.wait(220)
        self.page.screenshot(path=f"{self.out}/{name}.png", full_page=full)
    def check(self, label, ok, extra=""):
        print(("OK   " if ok else "FALLA"), label, f"— {extra}" if extra != "" else "")
        if not ok: self.fails += 1
    def end(self):
        self.check("sin errores de consola", not self.errors, " | ".join(self.errors[:4]))
        self.b.close(); self.p.stop()
        print("Todo OK" if not self.fails else f"{self.fails} fallas")
