"""Movimiento constante: que se mueva solo cuando toca, se detenga a tiempo y no estorbe. Uso: ambiente.py <url> <salida>"""
import sys
from base import App
a = App(sys.argv[1], sys.argv[2], w=360, h=740, scale=1, motion=True); P, ev, ck = a.page, a.ev, a.check
ev("""async () => { const T = todayISO(); sleepLog = readSleepLog([0, 1, 2].map((i) => { const end = new Date(`${shiftISO(T, -i)}T07:30:00`).getTime(); return { id: 's' + i, fecha: shiftISO(T, -i), start: end - 27e6, end, min: 450, deep: 80, rem: 90, light: 280, nap: 0, createdAt: 1 }; }));
  aiAsked = true; switchTab('comida'); await addWater(2); }""")
# Lo que se repite sin fin, a la vista y andando
LOOP = """[...new Set(document.getAnimations().filter((x) => x instanceof CSSAnimation && x.playState === 'running' && x.effect.getTiming().iterations === Infinity && x.effect.target.checkVisibility()).map((x) => x.animationName))]"""
go = lambda t: (ev(f"switchTab('{t}')"), a.wait(700))
for tab, want in {'comida': 'wave', 'salud': 'moonSpin', 'musculos': 'coin', 'coach': 'turn', 'ajustes': 'coin'}.items():
    go(tab); got = ev(LOOP); ck(f'{tab} se mueve sola', want in got, got)
W = "Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) <= innerWidth"
wide = [t for t in ('comida', 'entrenar', 'salud', 'musculos', 'coach', 'ajustes') if not (go(t), ev(W))[1]]
ck('nada corre la pantalla de lado', not wide, wide)

# El emblema no junta dos movimientos en la misma pieza: eso gastaba 10 veces más
ev("switchTab('comida')"); ev("switchTab('musculos')"); a.wait(200)
ck('el emblema salta en su img', ev("(() => { const b = document.querySelector('.or-ladder .now .rank-badge'); return b.getAnimations().length === 1 && b.querySelector('img').getAnimations().length === 1; })()"))

# Se detiene con una ventana o el teclado, y sigue al cerrar
a.wait(500); ev("openOverlay('modalMoved')"); a.wait(100); ck('con una ventana, quieto', not ev(LOOP), ev(LOOP))
ev("closeOverlay('modalMoved')"); a.wait(400); ck('al cerrar, sigue', 'coin' in ev(LOOP))
ev("openMuscleSheet('pectoral')"); a.wait(500); ck('en la hoja de un músculo gira su emblema', 'coin' in ev(LOOP), ev(LOOP))
ev("closeOverlay('sheetMuscle')"); a.wait(400)
ev("document.body.classList.add('keyboard-open')"); ck('con el teclado, quieto', not ev(LOOP)); ev("document.body.classList.remove('keyboard-open')")

# App fuera de la vista
ev("() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }")
ck('fuera de la vista, quieto', not ev(LOOP))
ev("() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }"); ck('al volver, sigue', bool(ev(LOOP)))

# 45 segundos sin tocar (con el reloj adelantado)
ev("() => { const real = setTimeout; window.__wait = 0; window.setTimeout = (f, ms, ...r) => { if (ms === AMBIENT_IDLE) { __wait = ms; ms = 150; } return real(f, ms, ...r); }; window.__back = () => { window.setTimeout = real; }; syncAmbient(); }")
a.wait(350); ck('descansa a los 45 segundos', ev("__wait") == 45000 and not ev(LOOP)); ev("__back()")
P.touchscreen.tap(180, 700); a.wait(100); ck('un toque lo despierta', bool(ev(LOOP)))

# Dentro de la sesión, nada; en las otras pestañas, el punto de la franja
ev("async () => { await startSession({ name: 'Push', items: [{ name: 'Press Banca', sets: 2, reps: '6–8', rest: 120 }] }); switchTab('entrenar'); }"); a.wait(700)
ck('en la sesión no se mueve nada', not ev(LOOP), ev(LOOP))
ev("switchTab('comida')"); a.wait(700); ck('la franja avisa que sigue abierta', 'rep' in ev(LOOP), ev(LOOP))
ev("switchTab('entrenar')"); a.wait(500)
# El descanso: la línea baja pareja, los discos entran de a pares y los botones mueven el reloj
line = "(() => { const m = new DOMMatrix(getComputedStyle(document.getElementById('restFill')).transform); return Math.round(m.a * 100); })()"
discs = "[...document.querySelectorAll('.rb-disc')].filter((d) => Math.abs(new DOMMatrix(getComputedStyle(d).transform).e) < 6).length"
txt = "document.getElementById('restTime').textContent"
ev("startRest(20)"); a.wait(1000); full = [ev(line), ev(discs)]; a.wait(4000); mid = [ev(line), ev(discs)]
ck('el descanso baja parejo y carga la barra', 92 <= full[0] <= 97 and full[1] == 0 and 70 <= mid[0] <= 78 and mid[1] == 2, [full, mid])
ev("document.getElementById('btnRestPlus').click()"); a.wait(600); ck('más 15 suma y no saca los discos', ev(txt) in ('0:29', '0:30') and ev(discs) == 2, [ev(txt), ev(discs)])
for _ in range(2): ev("document.getElementById('btnRestMinus').click()")
a.wait(700); ck('menos 15 acaba el descanso', ev("document.getElementById('restTimer').classList.contains('hidden')"))
ev("startRest(4)"); a.wait(1200); ck('los últimos segundos se agrandan', ev("document.getElementById('restTimer').classList.contains('last')") and ev(txt) in ('0:03', '0:02'), ev(txt)); ev("stopRest()")
ev("async () => { session = null; await saveSession(); switchTab('comida'); }"); a.wait(400)

# Agua: los totales valen aunque se toque rápido
before = ev("document.querySelector('#foodWater .mc-kcal b').textContent")
for _ in range(3): ev("addWater(1)")
a.wait(1000); ev("addWater(-3)"); a.wait(1000)
ck('sumar y quitar vasos deja el total igual', before == ev("document.querySelector('#foodWater .mc-kcal b').textContent"), before)

# Aguantar: el tendón se dibuja solo mientras corre el reloj
ev("async () => { await startSession({ name: 'Tendones', items: [{ name: 'Pared Sostenida Sin Peso', sets: 2, reps: '8–12', rest: 60 }] }); switchTab('entrenar'); startHold(session.exercises[0]); hold.start = Date.now() - 9000; }"); a.wait(300)
red = "(() => { const c = document.getElementById('holdCord'), d = c.getContext('2d').getImageData(0, Math.round(c.height / 2) - 12, c.width, 24).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 100) n++; return n; })()"
ck('lo que llevas se pinta en el tendón', ev(red) > 500 and ev("cordRun > 0"), ev(red))
ev("document.getElementById('btnHoldCancel').click()"); a.wait(150); ck('al cerrar deja de dibujar', ev("cordRun === 0"))
ev("async () => { session = null; await saveSession(); switchTab('comida'); }"); a.wait(400)

# Al anotar una comida, el mordisco va solo en su franja y no queda nada puesto
ev("async () => { await addEntries([makeEntry(FOODS().find('b:pechuga'), { fecha: todayISO(), meal: 'once', amount: 100, portion: null, qty: 100 })]); refreshFood(); }"); a.wait(200)
ck('el mordisco va solo en esa comida', ev("document.querySelectorAll('#foodMeals .bite').length") == 1 and ev("Boolean(document.querySelector('#foodMeals [data-meal=\"once\"] .bite'))")); a.wait(1100)
ck('y se va', ev("document.querySelectorAll('#foodMeals .bite').length") == 0)

# La figura viva: quieta es la misma de siempre, al posar se mueven los brazos y cada músculo se puede tocar
go('musculos')
pose = """(t) => { document.getAnimations().filter((x) => (x.animationName || '').startsWith('rg-')).forEach((x) => { x.pause(); x.currentTime = t; }); const box = document.querySelector('.rg-box').getBoundingClientRect(); return ['biceps', 'antebrazos', 'gemelos'].map((id) => { const r = document.querySelector(`.rg-box [data-muscle="${id}"]`).getBoundingClientRect(); return Math.round(((r.top - box.top) / box.height) * 100); }); }"""
still, flex = P.evaluate(pose, 0), P.evaluate(pose, 2400)
ck('al posar sube el brazo y los pies no se mueven', flex[1] < still[1] - 20 and abs(flex[2] - still[2]) <= 1, [still, flex])
ck('frente y espalda, con todas sus piezas', ev("document.querySelectorAll('.rg-box .bm-muscle').length") == ev("(() => { const d = document.createElement('div'); WTBodyMap.render(d, { fill: () => ({ color: 'red', opacity: 1 }) }); return d.querySelectorAll('.bm-muscle').length; })()"))
hit = P.evaluate("""(() => { const r = document.querySelector('.rg-box [data-muscle="biceps"]').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e && e.dataset.muscle; })()""")
ck('se toca el músculo donde está ahora', hit == 'biceps', hit)

# El Coach pensando: el emblema, no su código
ev("() => { aiChat = [{ who: 'yo', text: 'Hola' }]; switchTab('coach'); renderCoach(); }"); a.wait(300)
ck('pensando gira el emblema del Coach', ev("document.querySelector('.cm.wait').textContent.trim()") == 'Pensando' and ev("document.querySelectorAll('.cm.wait .coach-orb svg').length") == 2); ev("newCoachChat()")

# El interruptor de Perfil
ev("switchTab('ajustes')"); ev("document.getElementById('toggleAmbient').click()"); a.wait(300)
off = []
for t in ('comida', 'entrenar', 'salud', 'musculos', 'coach', 'ajustes'): go(t); off += ev(LOOP)
ck('apagado en Perfil, nada se mueve', not off, off)
P.reload(); a.wait(900); ck('sigue apagado al abrir de nuevo', ev("settings.ambient === false && !document.getElementById('toggleAmbient').checked && document.body.classList.contains('still')") and not ev(LOOP))
ev("switchTab('ajustes')"); ev("document.getElementById('toggleAmbient').click()"); a.wait(700); ck('y se puede prender', 'coin' in ev(LOOP))
P.emulate_media(reduced_motion='reduce'); a.wait(200); off = []
for t in ('comida', 'entrenar', 'salud', 'musculos', 'coach', 'ajustes'): go(t); off += ev(LOOP)
ck('con menos movimiento en el teléfono, nada', not off, off)
a.end()
