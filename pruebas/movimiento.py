"""Animaciones generales: que no dejen números a medias, ni corran la pantalla, ni bloqueen toques. Uso: movimiento.py <url> <salida>"""
import sys
from base import App
a = App(sys.argv[1], sys.argv[2], w=360, h=640, scale=1, motion=True); P, ev, ck = a.page, a.ev, a.check
ev("""async () => { foodLog = []; const F = (s) => FOODS().find('b:' + s);
  await addEntries([makeEntry(F('pechuga'), { fecha: todayISO(), meal: 'almuerzo', amount: 180, portion: null, qty: 180 }), makeEntry(F('arroz-blanco'), { fecha: shiftISO(todayISO(), -1), meal: 'almuerzo', amount: 200, portion: null, qty: 200 })]);
  const T = todayISO(); sleepLog = readSleepLog([0, 1, 2, 3, 4].map((i) => { const end = new Date(`${shiftISO(T, -i)}T07:30:00`).getTime(); return { id: 's' + i, fecha: shiftISO(T, -i), start: end - 27e6, end, min: 450, deep: 80, rem: 90, light: 280, nap: 0, createdAt: 1 }; })); switchTab('comida'); }""")
a.wait(800)
W = "Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) <= innerWidth"
tabs = ['entrenar', 'coach', 'musculos', 'progreso', 'nutricion', 'cuerpo', 'salud', 'ajustes', 'comida']
wide = [t for t in tabs if not ev(f"(async () => {{ switchTab('{t}'); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return {W}; }})()")]
ck('ninguna pantalla se corre de lado al entrar', not wide, wide)
ck('entra del lado de su pestaña', ev("[enterSide('comida', 'salud'), enterSide('salud', 'comida'), enterSide('musculos', 'cuerpo'), enterSide('comida', 'ayuno'), enterSide('ayuno', 'comida', true)].join()") == '1,-1,1,1,-1')

# Un número que ya venía subiendo termina en su valor, no en el de medio camino
txt = "document.querySelector('.fd-big b').textContent"
ev("switchTab('salud')"); a.wait(300)
ev("""async () => { await addEntries([makeEntry(FOODS().find('b:pechuga'), { fecha: todayISO(), meal: 'once', amount: 300, portion: null, qty: 300 })]); switchTab('comida'); }"""); a.wait(900)
end = ev(txt); ev("renderFood()"); a.wait(50)
ck('el total no queda a medias', end == ev(txt) and ev("[...document.querySelectorAll('#foodMeals .mc-kcal b')].map((b) => Number(b.textContent.replace('.', ''))).join() === MEALS.map((m) => Math.round(sumEntries(dayEntries(todayISO(), m.id)).kcal)).join()"), end)
running = "document.getAnimations().filter((x) => x.effect.target && x.effect.target.matches('[data-entry]')).length"
ev("async () => { await addEntries([makeEntry(FOODS().find('b:arroz-blanco'), { fecha: todayISO(), meal: 'once', amount: 100, portion: null, qty: 100 })]); refreshFood(); }")
ck('solo entra el alimento nuevo', ev(running) == 1, ev(running)); a.wait(700)
ev("refreshFood()"); ck('volver a dibujar no repite nada', ev(running) == 0)
ev("setFoodDate(shiftISO(todayISO(), -1))"); ev("setFoodDate(todayISO())"); a.wait(900)
ck('cambiar de día rápido deja el total bien', ev(txt) == ev("(renderFoodDay(), document.querySelector('.fd-big b').textContent)"))

ev("switchTab('salud')"); a.wait(900)
ck('sueño completo', ev("document.querySelector('.sl-big').textContent") == '7 h 30 min', ev("document.querySelector('.sl-big').textContent"))
ev("(() => { const e = sleepOf(todayISO()); e.min = 495; renderSalud(); })()"); a.wait(800)
ck('al corregir, llega a lo nuevo', ev("document.querySelector('.sl-big').textContent") == '8 h 15 min', ev("document.querySelector('.sl-big').textContent"))

# Coach: entra solo lo nuevo
ev("""() => { aiAsked = true; settings.aiOn = true; switchTab('coach'); }"""); a.wait(400)
cm = "document.getAnimations().filter((x) => x.effect.target && x.effect.target.matches('.cm')).length"
if ev("!document.getElementById('coachFoot').classList.contains('hidden')"):
    ev("() => { aiChat = [{ who: 'yo', text: 'Hola' }]; renderCoach(); }"); ck('entran tu mensaje y la espera', ev(cm) == 2); a.wait(500)
    ev("() => { aiChat.push({ who: 'coach', text: 'Hola, Victor', changes: [] }); renderCoach(); }"); ck('entra solo la respuesta', ev(cm) == 1); a.wait(500)
    ev("renderCoach()"); ck('sin nada nuevo, quieto', ev(cm) == 0); ev("newCoachChat()")
else: ck('Coach a la vista', False, ev("document.getElementById('coachLog').textContent")[:80])

# Los toques valen desde el primer cuadro
P.click('.nav-btn[data-tab="progreso"]'); P.click('[data-subtab="nutricion"]'); P.click('.nav-btn[data-tab="salud"]')
ck('toques seguidos', ev("activeTab") == 'salud')
P.emulate_media(reduced_motion='reduce'); a.wait(700); ev("switchTab('comida')"); a.wait(60)
ck('menos movimiento: nada se mueve', ev("document.getAnimations().filter((x) => x.playState === 'running' && !(x instanceof CSSTransition) && !(x instanceof CSSAnimation)).length") == 0)
a.end()
