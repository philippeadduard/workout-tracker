"""Celebraciones: subida de rango, récord, serie marcada, semana cumplida. Uso: celebrar.py <url> <salida>"""
import sys
from base import App
a = App(sys.argv[1], sys.argv[2], w=360, h=640, scale=1, motion=True); P, ev, ck = a.page, a.ev, a.check
START = """async (sets) => { await startSession({ name: 'Push', items: sets.map((s) => ({ name: s[0], sets: 1, reps: '6–8', rest: 60 })) });
  sets.forEach((s, i) => { session.exercises[i].sets[0].kg = String(s[1]); session.exercises[i].sets[0].reps = String(s[2]); }); await saveSession(); switchTab('entrenar'); }"""
mark = lambda: (P.locator('.sx.open .sx-grid .sx-row:not(.sx-hdr):not(.done) .sx-check').first.click(), a.wait(250))
toast = lambda: ev("document.getElementById('toast').className + '|' + document.getElementById('toastText').textContent")
up = lambda: ev("overlayStack.includes('rankUp')")

# Cálculo: solo hacia arriba, sin contar el primer rango de un músculo ni el peso corporal
ck('sin series nuevas no hay subida', ev("!muscleRises(records, records).length && !overallRise(records, records)"))
ck('borrar series no celebra', ev("!muscleRises(records, records.slice(0, 20)).length"))
ck('el primer rango de un músculo no cuenta', ev("!muscleRises([], records).length"))
ck('el primer rango general sí', ev("(() => { const u = overallRise([], records); return u.from === null && u.to.name === 'Plata'; })()"))
ck('bajar de peso no celebra', ev("(() => { const c = { ...rankContext(), bw: 45 }; return !muscleRises(records, records, c).length && !overallRise(records, records, c); })()"))
ck('volver a un rango que ya tuvo no se repite', ev("""(() => { const big = [['Press Banca', 200], ['Remo Con Barra', 160], ['Sentadilla Con Barra', 260]].map(([ejercicio, peso], i) => ({ id: 'x' + i, fecha: '2025-01-01', ejercicio, peso, reps: 5 }));
  const low = { id: 'y', fecha: '2025-01-02', ejercicio: 'Curl Con Barra', peso: 10, reps: 5 }, back = { ...low, id: 'z', fecha: '2025-01-03', peso: 90 };
  const t = (l) => STD().TIERS.indexOf(overallRank(rankContext(), bestByLift(l)).tier);
  return t([...big, low]) < t(big) && t([...big, low, back]) > t([...big, low]) && !overallRise([...big, low], [...big, low, back]); })()"""))

# En la sesión: avisos que no tapan toques
P.evaluate(START, [['Press Banca', 80, 7], ['Press Militar', 62, 6]]); a.wait(300)
mark(); ck('récord o rango avisa sin recibir toques', 'cheer' in toast() and ev("getComputedStyle(document.getElementById('toast')).pointerEvents") == 'none', toast())
mark(); ck('sube un músculo', 'Hombro frontal sube a Platino' in toast(), toast())
ck('a media sesión no hay pantalla completa', not up())
P.click('#btnFinishSession'); P.wait_for_function("() => overlayStack.includes('rankUp')")
ck('al terminar, la subida', ev("document.getElementById('ruTier').textContent") in ('Platino', 'Oro'))
a.wait(350); P.mouse.click(180, 300); a.wait(100); ck('un toque la salta', not up() and ev("overlayStack.includes('modalSummary')"))
ck('queda en el resumen', P.locator('#summaryRises .rise-row').count() >= 1)
P.click('#btnSummaryClose')
ev("showRankUp([{ name: 'Pectoral', from: STD().TIERS[0], to: STD().TIERS[1] }])"); a.wait(200)
ev("wtHandleBack()"); ck('atrás la cierra', not up())
ev("showRankUp([{ name: 'Pectoral', from: STD().TIERS[0], to: STD().TIERS[1] }])"); a.wait(3500); ck('se va sola', not up())
ev("showRankUp([{ overall: true, name: 'Tu rango', from: STD().TIERS[6], to: STD().TIERS[7] }, ...Array(5).fill({ name: 'Hombro frontal', to: STD().TIERS[4] })])"); a.wait(1700)
ck('todo cabe en 360 × 640, con seis subidas', ev("document.getElementById('ruTap').getBoundingClientRect().bottom <= innerHeight && document.getElementById('ruMore').getBoundingClientRect().bottom <= document.getElementById('ruTap').getBoundingClientRect().top"))
ev("closeOverlay('rankUp')")

# Semana cumplida: solo con el entrenamiento que la completa
W = """async (goal) => { const s = weekStats().days; records = records.filter((r) => !s.includes(r.fecha)); weekGoal = goal;
  await startSession({ name: 'Push', items: [{ name: 'Press Banca', sets: 1, reps: '6–8', rest: 60 }] }); const ex = session.exercises[0]; await toggleSet(ex, ex.sets[0], '60', '6'); await finishSession(); const n = document.querySelectorAll('.week-done').length; closeOverlay('modalSummary'); return n; }"""
ck('semana cumplida', P.evaluate(W, 1) == 1); ck('semana a medias, nada', P.evaluate(W, 3) == 0)

# Tendones: recién cuando dice cuánto molestó
T = """async () => { const real = tendonRises; tendonRises = () => [{ name: 'Aquiles', from: STD().TIERS[0], to: STD().TIERS[1] }]; const recs = [{ id: 'q', ejercicio: CAT().TENDON_EXERCISES[0].name }], f = todayISO(); const out = [];
  for (const n of [7, 2]) { document.getElementById('modalSummary').classList.remove('hidden'); askTendonPain(f, recs); document.querySelector(`[data-pain="${n}"]`).click(); await new Promise((r) => setTimeout(r, 700)); out.push(overlayStack.includes('rankUp')); closeOverlay('rankUp'); }
  document.getElementById('modalSummary').classList.add('hidden'); tendonRises = real; return out; }"""
ck('con molestia no se celebra; sin ella, sí', ev(T) == [False, True])
ck('cálculo de tendones', ev("Array.isArray(tendonRises(records, records)) && !tendonRises(records, records).length"))

# Con menos movimiento: sin pantalla, pero el resumen lo dice
P.emulate_media(reduced_motion='reduce')
ck('menos movimiento: sin pantalla', ev("showRankUp([{ name: 'x', from: null, to: STD().TIERS[1] }])") is False and not up())
a.end()
