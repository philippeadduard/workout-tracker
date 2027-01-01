'use strict';

/**
 * Rango de los tendones, aparte del de músculos. Mixto, como lo eligió el dueño:
 * se compara con otras personas donde hay datos y, donde no, cuenta el avance propio.
 *
 * Mide cuánta fuerza o aguante pasa por el tendón, no su salud.
 * src: 'estudio'    misma prueba que en el estudio
 *      'conversion' el dato es de una prueba parecida y se convierte con una cuenta conocida
 *      'estimado'   falta un dato y lo puse yo (se dice cuál)
 * Para corregir la tabla basta cambiar aquí los promedios (m) y desviaciones (sd).
 */
const WTTendons = (() => {
  // Los cinco cortes van en los percentiles 5, 20, 50, 80 y 95, como en los músculos
  const Z = [-1.645, -0.842, 0, 0.842, 1.645];
  const G = 9.81;

  /**
   * Qué parte de la fuerza máxima es una carga que se aguanta t segundos.
   * Frey-Law y Avin 2010: t = b0 · fracción^b1. https://myosuite.readthedocs.io/en/latest/fatigue_validation.html
   */
  const CURVE = { general: [21.92, -1.98], ankle: [34.71, -2.06], knee: [19.38, -1.88], shoulder: [14.86, -1.83], elbow: [17.98, -2.21], grip: [33.55, -1.61] };
  const part = (joint, t) => Math.min(1, Math.pow(t / CURVE[joint][0], 1 / CURVE[joint][1]));
  /** Segundos que se aguantarían sin el peso extra: la carga baja en esa proporción. */
  const without = (joint, t, ratio) => t * Math.pow(ratio, -CURVE[joint][1]);

  const lerpAge = (age, a, b) => a + (b - a) * Math.min(1, Math.max(0, ((age || 30) - 25) / 30));
  const by = (c, male, female) => (c.sex === 'female' ? female : male);
  const FOREARM = 0.2;      // codo a palma, sobre la estatura
  const TO_WRIST = 0.146;   // codo a muñeca (tablas de Winter)
  const HAND = 0.054;       // muñeca a palma

  // value(kg, reps, c) → la marca en la unidad del dato; norm(c) → [promedio, desviación]
  const M = {
    colgado: {
      src: 'estudio', from: '38 adultos', url: 'https://www.mdpi.com/2076-3417/16/19/9926',
      note: 'Misma prueba: colgarse de la barra hasta soltarse. La muestra es chica.',
      norm: (c) => by(c, [77.7, 37.4], [44.4, 23.2]), value: (kg, t, c) => without('grip', t, (c.bw + kg) / c.bw)
    },
    pared: {
      src: 'estudio', from: '400 adultos', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8273050/',
      note: 'Misma prueba: espalda en la pared y rodillas en 90 grados, con las dos piernas.',
      norm: (c) => by(c, [lerpAge(c.age, 93.6, 69), 28], [lerpAge(c.age, 88.7, 64.8), 31]), value: (kg, t) => t
    },
    paredPeso: {
      src: 'conversion', from: '400 adultos', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8273050/',
      note: 'El estudio es sin peso: calculo cuánto aguantarías sin él. Rodillas en 90 grados para que compare bien.',
      norm: (c) => M.pared.norm(c), value: (kg, t, c) => without('knee', t, (c.bw + kg) / c.bw)
    },
    puente: {
      src: 'conversion', from: '400 adultos', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8273050/',
      note: 'El estudio usa un puente parecido, con las dos piernas y sin peso. Calculo cuánto aguantarías sin él.',
      norm: (c) => by(c, [lerpAge(c.age, 274.1, 204.9), 73], [lerpAge(c.age, 261.4, 189.3), 88]), value: (kg, t, c) => without('general', t, (0.8 * c.bw + kg) / (0.8 * c.bw))
    },
    puenteUna: {
      src: 'conversion', from: '77 adultos', url: 'https://ijspt.scholasticahq.com/article/154592-establishing-normative-values-and-clinician-assessment-accuracy-for-the-single-leg-bridge-endurance-test',
      note: 'El estudio es con la rodilla más doblada, que es más fácil, y casi todos tenían unos 20 años. No separa hombres y mujeres.',
      norm: () => [65.2, 32.7], value: (kg, t) => t
    },
    talon: {
      src: 'conversion', from: '91 adultos', url: 'https://www.mdpi.com/2075-4663/14/11/482',
      note: 'El estudio mide la fuerza máxima del tobillo, sentado. La calculo con tu peso, la carga y los segundos.',
      norm: (c) => by(c, [16.02, 2.37], [16.5, 2.84]), value: (kg, t, c, x) => ((c.bw + kg) / (x.one ? 1 : 2)) * G / c.bw / part('ankle', t)
    },
    copenhagen: {
      src: 'conversion', from: '61 corredores', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13559690/',
      note: 'Con la rodilla apoyada, este ejercicio carga cerca de 1 Nm por kilo de tu peso, y 1,5 con la pierna estirada. Con eso y los segundos calculo tu fuerza máxima.',
      norm: (c) => by(c, [1.98, 0.43], [1.4, 0.28]), value: (kg, t, c, x) => (x.nm || 1) / part('general', t)
    },
    rotacion: {
      src: 'conversion', from: '400 adultos', url: 'https://ijspt.scholasticahq.com/api/v1/articles/83938-normative-values-of-isometric-shoulder-strength-among-healthy-adults.pdf',
      note: 'El estudio mide la fuerza máxima en la muñeca. La calculo con el peso y los segundos.',
      norm: (c) => by(c, [1.53, 0.31], [1.31, 0.28]), value: (kg, t, c) => (kg * G * FOREARM / TO_WRIST) / part('shoulder', t) / c.bw
    },
    munecaArriba: {
      src: 'estimado', from: '210 adultos', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13502766/',
      note: 'El promedio sale del estudio, pero no publica cuánto varía la gente: ese 25 % es estimación mía. También leí la fuerza en newtons, porque la unidad del texto no calza.',
      norm: (c) => { const m = 63.95 - 0.47 * (c.age || 30) + 0.48 * c.bw + by(c, 20.4, 0); return [m, 0.25 * m]; },
      value: (kg, t, c, x) => (kg * G) / (x.two ? 2 : 1) / part('general', t)
    },
    munecaDentro: {
      src: 'conversion', from: '178 adultos', url: 'https://paulogentil.com/pdf/Maximal%20isokinetic%20and%20isometric%20muscle%20strength%20of%20major%20muscle%20groups%20related%20to%20age,%20body%20mass,%20height,%20and%20sex%20in%20178%20healthy%20subjects.pdf',
      note: 'El estudio mide la fuerza máxima de la muñeca. La calculo con el peso, tu estatura y los segundos.',
      norm: (c) => by(c, [-6.9 - 0.07 * (c.age || 30) + 10 * c.h + 0.21 * c.bw, 7.05], [-22.2 - 0.04 * (c.age || 30) + 23 * c.h, 3.6]),
      value: (kg, t, c, x) => (kg * G * HAND * c.h) / (x.two ? 2 : 1) / part('general', t)
    },
    curl: {
      src: 'conversion', from: '178 adultos', url: 'https://paulogentil.com/pdf/Maximal%20isokinetic%20and%20isometric%20muscle%20strength%20of%20major%20muscle%20groups%20related%20to%20age,%20body%20mass,%20height,%20and%20sex%20in%20178%20healthy%20subjects.pdf',
      note: 'El estudio mide la fuerza máxima con el codo doblado. La calculo con el peso, tu estatura y los segundos.',
      norm: (c) => by(c, [-23.8 - 0.13 * (c.age || 30) + 22 * c.h + 0.51 * c.bw, 12.3], [6.9 - 0.13 * (c.age || 30) + 9 * c.h + 0.18 * c.bw, 4.99]),
      value: (kg, t, c, x) => (kg * G * FOREARM * c.h) / (x.two ? 2 : 1) / part('elbow', t)
    },
    pierna: {
      src: 'estudio', from: '66 universitarios', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8637266',
      note: 'Misma prueba: de lado, con la pierna a 30 grados. Eran personas de 18 a 35 años, algunas con dolor lumbar.',
      norm: (c) => by(c, [92.5, 29.6], [111, 34.8]), value: (kg, t) => t
    },
    flexion: {
      src: 'conversion', from: '400 adultos', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8273050/',
      note: 'El estudio usa una flexión sostenida de rodillas. No pude leer el ángulo exacto de los codos, así que la cuento como prueba parecida.',
      norm: (c) => by(c, [lerpAge(c.age, 75.2, 50.2), 16], [lerpAge(c.age, 74.5, 49.8), 27]), value: (kg, t) => t
    },
    talonLento: {
      src: 'conversion', from: '483 adultos', url: 'https://researchcommons.waikato.ac.nz/server/api/core/bitstreams/d9c358fe-a056-4e3a-8868-20d71acd84d9/content',
      note: 'El estudio cuenta talones a una pierna a ritmo normal. Lento cuesta más, así que tu rango sale algo más bajo.',
      norm: (c) => by(c, [Math.log(26), 0.34], [Math.log(24), 0.305]), value: (kg, n) => Math.log(n)
    },
    // Lentos: las mismas tablas de los músculos (Strength Level). A 3 segundos por fase se mueve menos peso, así que sale algo bajo.
    lento: {
      src: 'conversion', from: 'Strength Level', url: 'https://strengthlevel.com/strength-standards',
      note: 'Los datos son a ritmo normal. Lento se mueve menos peso, así que tu rango sale algo más bajo.'
    }
  };

  const LOADED = { kg: true };
  const USE = {
    'Talones Arriba Con Barra': ['talon', LOADED], 'Talones Arriba Con Mancuernas': ['talon', { kg: true, pair: true }], 'Talones Arriba Con Pesa Rusa': ['talon', LOADED], 'Talón Arriba A Una Pierna': ['talon', { one: true }],
    'Pared Sostenida Con Mancuernas': ['paredPeso', { kg: true, pair: true }], 'Pared Sostenida Con Pesa Rusa': ['paredPeso', LOADED], 'Pared Sostenida Sin Peso': ['pared', {}], 'Sentadilla En La Pared': ['pared', {}],
    'Puente Largo Con Barra': ['puente', LOADED], 'Puente Largo Con Mancuerna': ['puente', LOADED], 'Puente Largo Con Pesa Rusa': ['puente', LOADED], 'Puente Largo A Una Pierna': ['puenteUna', {}],
    'Copenhagen Sostenida': ['copenhagen', {}],
    'Sentadilla Lenta Con Barra': ['lento', { kg: true, lift: 'squat' }], 'Sentadilla Lenta Con Mancuerna': ['lento', { kg: true, lift: 'goblet' }], 'Sentadilla Lenta Con Pesa Rusa': ['lento', { kg: true, lift: 'goblet' }],
    'Rotación Externa Sostenida En Polea': ['rotacion', LOADED], 'Rotación Externa Sostenida Con Mancuerna': ['rotacion', LOADED],
    'Muñeca Arriba Con Mancuerna': ['munecaArriba', LOADED], 'Muñeca Arriba Con Barra': ['munecaArriba', { kg: true, two: true }], 'Muñeca Arriba Con Pesa Rusa': ['munecaArriba', LOADED],
    'Colgado Sostenido': ['colgado', {}], 'Colgarse De La Barra': ['colgado', {}],
    'Agarre Sostenido Con Mancuerna': ['munecaDentro', LOADED], 'Agarre Sostenido Con Barra': ['munecaDentro', { kg: true, two: true }], 'Agarre Sostenido Con Pesa Rusa': ['munecaDentro', LOADED],
    'Curl Sostenido Con Barra': ['curl', { kg: true, two: true }], 'Curl Sostenido Con Mancuernas': ['curl', LOADED], 'Curl Sostenido En Polea': ['curl', { kg: true, two: true }], 'Curl Sostenido Con Pesa Rusa': ['curl', { kg: true, two: true }],
    'Extensión De Tríceps Lenta En Polea': ['lento', { kg: true, lift: 'pushdown' }], 'Extensión De Tríceps Lenta Con Mancuerna': ['lento', { kg: true, lift: 'dbTriExt' }], 'Extensión De Tríceps Lenta Con Pesa Rusa': ['lento', { kg: true, lift: 'dbTriExt' }],
    'Flexiones Diamante Lentas': ['lento', { lift: 'diamond' }],
    'Talones Lentos Con Barra': ['lento', { kg: true, lift: 'calf' }], 'Talones Lentos Con Mancuernas': ['lento', { kg: true, lift: 'calfDb' }], 'Talón Lento A Una Pierna': ['talonLento', {}],
    'Sentadilla Búlgara Lenta': ['lento', { kg: true, lift: 'bulgarian' }],
    'Peso Muerto Rumano Lento Con Barra': ['lento', { kg: true, lift: 'rdl' }], 'Peso Muerto Rumano Lento Con Mancuernas': ['lento', { kg: true, lift: 'dbRdl' }],
    'Copenhagen Larga Sostenida': ['copenhagen', { nm: 1.5 }], 'Pierna Arriba De Lado': ['pierna', {}], 'Flexión Sostenida De Rodillas': ['flexion', {}],
    'Press Banca Lento Con Barra': ['lento', { kg: true, lift: 'bench' }], 'Press Banca Lento Con Mancuernas': ['lento', { kg: true, lift: 'dbBench' }],
    'Jalón Lento En Polea': ['lento', { kg: true, lift: 'latPull' }], 'Remo Lento Con Barra': ['lento', { kg: true, lift: 'row' }],
    'Press Militar Lento Con Barra': ['lento', { kg: true, lift: 'ohp' }], 'Press De Hombros Lento Con Mancuernas': ['lento', { kg: true, lift: 'dbShoulder' }],
    'Muñeca Lenta Con Barra': ['lento', { kg: true, lift: 'wristCurl' }],
    'Curl Lento Con Barra': ['lento', { kg: true, lift: 'curl' }], 'Curl Lento Con Mancuernas': ['lento', { kg: true, lift: 'dbCurl' }], 'Curl Lento En Polea': ['lento', { kg: true, lift: 'cableCurl' }]
  };
  // Los del catálogo de músculos que son la misma prueba
  const EXTRA = { 'Sentadilla En La Pared': 'rodilla', 'Colgarse De La Barra': 'codoDentro' };

  /** Puntaje de 0 a 6 de una serie frente a otras personas, o null si no hay con qué comparar. */
  function score(name, kg, reps, c) {
    const [id, x] = USE[name] || [];
    if (!id || !c || !(reps > 0) || (x.kg && !(kg > 0) && id !== 'talon')) return null;
    if (x.lift) {
      const mark = STD().mark(x.lift, kg, reps, c.bw, calcular1RM);
      return mark === null ? null : STD().score(x.lift, mark, c.bw, c.sex, c.age);
    }
    if (!c.h && ['curl', 'munecaDentro'].includes(id)) return null;
    const [m, sd] = M[id].norm(c);
    const th = Z.map((z) => m + z * sd);
    const v = M[id].value(x.pair ? kg * 2 : kg, reps, c, x);
    if (v < th[0]) return Math.max(0, v / th[0]);
    for (let i = 1; i < 5; i++) if (v < th[i]) return i + (v - th[i - 1]) / (th[i] - th[i - 1]);
    return Math.min(6, 5 + (v - th[4]) / (th[4] - th[3]));
  }

  /** Lo que hace falta para llegar a un puntaje: más peso con la misma dosis o, sin peso, más segundos o repeticiones. */
  function goal(name, target, c) {
    const [id, x] = USE[name] || [];
    if (!x) return null;
    if (id === 'talon' && !x.one) return goal('Talón Arriba A Una Pierna', target, c);   // con las dos piernas haría falta demasiado peso
    const timed = isTimed(name);
    const at = timed ? 45 : 8;
    const max = x.kg ? 500 : MAX_REPS;
    const step = x.kg ? 0.5 : 1;
    let lo = 0;
    let hi = Math.round(max / step);
    const ok = (n) => (x.kg ? score(name, n * step, at, c) : score(name, 0, n * step, c)) >= target;
    if (!ok(hi)) return null;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ok(mid)) hi = mid; else lo = mid; }
    const unit = timed ? 's' : hi === 1 ? 'rep' : 'reps';
    return x.kg ? { kg: hi * step, reps: at, unit } : { kg: 0, reps: hi * step, unit };
  }
  const goalText = (g) => (g.kg ? `${formatKg(g.kg)} kg × ${g.reps} ${g.unit}` : `${g.reps} ${g.unit}`);

  // ---------- Avance propio ----------
  // Un punto por día válido y dos más si ese día se mejora una marca. Cerca de un año hasta Leyenda. Criterio mío, sin estudio detrás.
  const STEPS = [6, 18, 40, 75, 120];
  const PAIN_MAX = 4;
  const daysApart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

  /** pain: { 'aaaa-mm-dd': 0 a 10 } */
  function ownProgress(list, pain) {
    const days = new Map();
    list.forEach((r) => { if (!days.has(r.fecha)) days.set(r.fecha, []); days.get(r.fecha).push(r); });
    const best = new Map();
    const valid = [];
    let points = 0;
    [...days.keys()].sort().forEach((d) => {
      const recs = days.get(d);
      const rested = !valid.length || daysApart(valid.at(-1), d) >= 2;
      const week = valid.filter((v) => daysApart(v, d) < 7).length;
      if (recs.length < 2 || !rested || week >= 3 || pain[d] > PAIN_MAX) return;
      let better = false;
      recs.forEach((r) => {
        const v = (r.peso || 0) * 1000 + r.reps;
        if (best.has(r.ejercicio) && v > best.get(r.ejercicio).before) better = true;
      });
      recs.forEach((r) => {
        const v = (r.peso || 0) * 1000 + r.reps;
        best.set(r.ejercicio, { before: Math.max(v, best.get(r.ejercicio)?.before || 0) });
      });
      valid.push(d);
      points += better ? 3 : 1;
    });
    let s = 0;
    for (let i = 0; i < 5; i++) {
      const from = i ? STEPS[i - 1] : 0;
      if (points >= STEPS[i]) s = i + 1;
      else { s = i + (points - from) / (STEPS[i] - from); break; }
    }
    return { points, days: valid.length, score: s };
  }
  const pointsFor = (s) => { const i = Math.min(4, Math.floor(s)); const from = i ? STEPS[i - 1] : 0; return Math.ceil(from + (s >= 5 ? STEPS[4] - from : (s - i) * (STEPS[i] - from))); };

  /** Rango de un tendón: la mejor serie comparable; si no hay ninguna, el avance propio. */
  function rank(id, list, c, pain) {
    const mine = list.filter((r) => EXTRA[r.ejercicio] === id || CAT().tendonsOf(r.ejercicio).some((t) => t.id === id));
    if (!mine.length) return { status: 'no-data' };
    let top = null;
    mine.forEach((r) => {
      if (pain[r.fecha] > PAIN_MAX) return;
      if (EXTRA[r.ejercicio] !== id && CAT().tendonsOf(r.ejercicio)[0]?.id !== id) return;   // de paso no se compara
      const s = score(r.ejercicio, r.peso, r.reps, c);
      if (s !== null && (!top || s > top.score)) top = { score: s, rec: r };
    });
    const own = ownProgress(mine, pain);
    const base = top
      ? { status: 'ok', kind: M[USE[top.rec.ejercicio][0]].src, score: top.score, rec: top.rec, data: M[USE[top.rec.ejercicio][0]] }
      : { status: 'ok', kind: 'avance', score: own.score, rec: mine.at(-1) };
    const tier = STD().tierFor(base.score);
    const next = STD().TIERS[STD().TIERS.indexOf(tier) + 1] || null;
    return { ...base, own, tier, next, progress: next ? (base.score - tier.min) / (next.min - tier.min) : 1 };
  }

  return { rank, score, goal, goalText, pointsFor, USE, METHODS: M, PAIN_MAX, EXTRA };
})();

const TENDON_SRC = { estudio: 'Estudio', conversion: 'Conversión', estimado: 'Estimado', avance: 'Tu avance' };
let tendonPain = {};      // molestia del día, de 0 a 10

function readTendonPain(v) {
  const out = {};
  if (v && typeof v === 'object') Object.entries(v).forEach(([d, n]) => { if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isInteger(n) && n >= 0 && n <= 10) out[d] = n; });
  return out;
}

function tendonContext() {
  const c = rankContext();
  return c ? { ...c, h: profile.heightCm ? profile.heightCm / 100 : 0 } : null;
}
const tendonRank = (id, c = tendonContext()) => WTTendons.rank(id, records, c, tendonPain);
const srcTag = (kind) => `<em class="td-src ${kind}">${TENDON_SRC[kind]}</em>`;

/** Lo que va bajo la figura de Progreso cuando muestra los tendones, y sus colores. */
function renderTendonRank() {
  const c = tendonContext();
  const list = CAT().TENDONS.map((t) => ({ t, r: tendonRank(t.id, c) }));
  const ok = list.filter((x) => x.r.status === 'ok');
  document.querySelectorAll('#bodyMap .bm-tendon').forEach((p) => {
    const x = ok.find((y) => y.t.figs.includes(p.dataset.tendon));
    if (x) p.style.setProperty('--tendon', x.r.tier.color); else p.style.removeProperty('--tendon');
  });
  // Las mismas piezas que en Músculos, en su mismo lugar: al cambiar no se mueve nada
  const avg = ok.length ? ok.reduce((a, x) => a + x.r.score, 0) / ok.length : null;
  const o = c && { ok, avg, tier: avg === null ? null : STD().tierFor(avg), next: avg === null ? null : STD().TIERS.find((t) => t.min > avg) || null };
  const head = document.getElementById('rankHead');
  head.innerHTML = o ? rankHeadHtml(o) : '';
  document.getElementById('rankPts').innerHTML = o ? rankPointsHtml(o, 'haz un día de tendones para empezar') : '';
  const title = head.querySelector('.or-tier');
  if (title) title.style.fontSize = `${slabTitleSize(title.textContent, head.clientWidth, 104)}px`;
  document.getElementById('bodyMap').style.setProperty('--tc', o && o.tier ? o.tier.color : '#8b94a0');
  document.querySelector('.bodymap-wrap').style.setProperty('--rk', o && o.tier ? o.tier.color : '');
  document.getElementById('rankLow').innerHTML = '';
  const legend = document.getElementById('groupLegend');
  legend.className = 'or-legend';
  legend.innerHTML = rankLadderListHtml(o);
  document.getElementById('muscleHelp').classList.add('hidden');
  const note = document.getElementById('rankNote');
  note.classList.toggle('hidden', Boolean(c));
  if (!c) { note.className = 'note rank-note-prompt'; note.innerHTML = rankProfilePromptHtml(); bindRankProfilePrompt(note, () => {}); }

  const box = document.getElementById('muscleList');
  box.innerHTML = '<div class="section-head"><h2>Tus tendones</h2></div>';
  list.sort((a, b) => (b.r.status === 'ok' ? b.r.score : -1) - (a.r.status === 'ok' ? a.r.score : -1)).forEach(({ t, r }) => {
    const has = r.status === 'ok';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mt-row ranked tendon-row';
    b.innerHTML = `${rankBadge(has ? r.tier : null, 26)}<b>${escapeHtml(t.name)}</b><span class="mt-bar"><i style="width:${has ? Math.max(3, Math.min(100, r.score * 20)) : 0}%;background:${has ? r.tier.color : 'none'}"></i></span><span class="mt-tier"${has ? ` style="color:${r.tier.color}"` : ''}>${has ? r.tier.name : 'Sin rango'}${has ? srcTag(r.kind) : ''}</span>`;
    b.addEventListener('click', () => openTendonSheet(t.id));
    box.appendChild(b);
  });
  box.insertAdjacentHTML('beforeend', `<div class="td-legend">
    <p>${srcTag('estudio')}Comparado con la misma prueba.</p>
    <p>${srcTag('conversion')}Comparado con una prueba parecida, con una cuenta de por medio.</p>
    <p>${srcTag('estimado')}Falta un dato y es aproximado.</p>
    <p>${srcTag('avance')}Sin datos para comparar: sube con tus días y tus mejoras.</p>
    <p>El rango mide fuerza y aguante, no la salud del tendón.</p></div>`);
}

function openTendonSheet(id) {
  const t = CAT().TENDONS.find((x) => x.id === id);
  const c = tendonContext();
  const r = tendonRank(id, c);
  const ok = r.status === 'ok';
  const compared = ok && r.kind !== 'avance';
  // La tabla es del ejercicio que da el rango; sin series, del primero que se puede hacer
  const options = CAT().TENDON_EXERCISES.filter((e) => e.tendons[0] === id && WTTendons.USE[e.name] && e.equipment.every((q) => q === 'corporal' || settings.equipment.includes(q)));
  const used = compared ? r.rec.ejercicio : options[0]?.name;
  const name = id === 'aquiles' && used && !used.startsWith('Sentadilla') ? 'Talón Arriba A Una Pierna' : used;
  const data = name && WTTendons.METHODS[WTTendons.USE[name][0]];
  const goals = name && c ? STD().TIERS.slice(1).map((tier) => ({ tier, g: WTTendons.goal(name, tier.min, c) })) : [];
  const next = compared && r.next ? WTTendons.goal(name, r.next.min, c) : null;
  const where = next && name !== used ? ' a una pierna' : '';
  const left = ok && !compared && r.next ? WTTendons.pointsFor(r.next.min) - r.own.points : 0;
  const foot = next ? `${WTTendons.goalText(next)}${where} para ${r.next.name}` : left ? `${left === 1 ? 'Falta 1 punto' : `Faltan ${left} puntos`} para ${r.next.name}` : ok && !r.next ? 'Rango máximo' : '';
  document.getElementById('muscleSheetTitle').textContent = t.name;
  document.getElementById('muscleSheetHead').innerHTML = `
    <div class="ms-hero hero"${ok ? ` style="--c:${r.tier.color}"` : ''}>
      <div class="ms-tier">${rankBadge(ok ? r.tier : null, 92)}<div><span>Tu rango</span>${ok ? `<b>${r.tier.name}</b>` : '<p>Aún sin series</p>'}</div></div>
      ${ok ? `<div class="xp-bar cells"><i style="width:${Math.round(r.progress * 100)}%"></i></div><p class="hero-foot"><span>${foot}</span></p>` : ''}
    </div>
    <p class="td-what">${t.what}</p>
    ${ok ? `<div class="plates">
      <div class="plate"><span>${compared ? 'Tu marca' : 'Última serie'}</span><p><b>${r.rec.peso ? formatKg(r.rec.peso) : r.rec.reps}</b> ${r.rec.peso ? `kg × ${r.rec.reps}` : ''}${isTimed(r.rec.ejercicio) ? ' s' : r.rec.peso ? '' : ' reps'}</p></div>
      <div class="plate"><span>Días que cuentan</span><p><b>${r.own.days}</b></p></div></div>` : ''}`;
  document.getElementById('muscleSheetBody').innerHTML = `
    ${goals.length ? `<section class="ms-section"><div class="ms-section-head"><h4>${escapeHtml(name)}</h4>${srcTag(data.src)}</div>
      <ol class="td-table">${goals.map(({ tier, g }) => `<li class="${ok && compared && r.tier === tier ? 'now' : ''}" style="--tc:${tier.color}">${rankBadge(tier, 24)}<span>${tier.name}</span><b>${g ? WTTendons.goalText(g) : 'Fuera de escala'}</b></li>`).join('')}</ol>
      <p class="caption">${data.note} <a href="${data.url}" target="_blank" rel="noopener">${data.from}</a>.</p></section>` : ''}
    <p class="caption">${ok && !compared ? 'Un punto por cada día con dos series o más, y dos extra si mejoras una marca. ' : ''}Cuentan hasta 3 días por semana, con uno de descanso entre medio. Si molestó más de ${WTTendons.PAIN_MAX} de 10, ese día no suma. No busques tu máximo en cada sesión: con una vez al mes basta.</p>`;
  renderTendonExercises(id);
  openOverlay('sheetMuscle');
  rankSheetMotion();
}

/** En la ficha de un tendón: los que ya hiciste abren su progreso; los demás, para entrenarlos. */
function renderTendonExercises(id) {
  const body = document.getElementById('muscleSheetBody');
  const mine = getExercisesSortedByRecent().filter((st) => st.last && CAT().tendonsOf(st.name).some((t) => t.id === id));
  const done = new Set(mine.map((st) => st.name));
  const rest = CAT().TENDON_EXERCISES.filter((e) => e.tendons.includes(id) && !done.has(e.name) && (hasEquipment(e) || e.equipment[0] === 'corporal'))
    .sort((a, b) => a.tendons.indexOf(id) - b.tendons.indexOf(id));
  const section = (title, cls, nodes) => {
    const sec = document.createElement('section');
    sec.className = 'ms-section';
    sec.innerHTML = `<div class="ms-section-head"><h4>${title}</h4><span class="caption">${nodes.length}</span></div><div class="${cls}"></div>`;
    nodes.forEach((n) => sec.lastElementChild.appendChild(n));
    return sec;
  };
  if (mine.length) body.prepend(section('Tus ejercicios', 'td-mine', mine.map((st) => progressRow(st, tendonExerciseRank(st.name), () => {
    closeOverlay('sheetMuscle');
    selectedExerciseFilter = st.name;
    switchTab('progreso');
  }))));
  if (rest.length) body.appendChild(section(mine.length ? 'Otros para este tendón' : 'Ejercicios para este tendón', 'ex-grid', rest.map((e) => exTile(e.name, {
    role: e.tendons[0] === id ? 'primary' : 'secondary', sub: isTimed(e.name) ? 'Sostenido' : 'Lento', color: 'var(--accent)', isNew: true
  }))));
}

// ---------- Un ejercicio de tendones en Progreso ----------

/** La mejor serie: la de más kilos y, a igual peso, la más larga. */
const tendonBest = (name) => records.filter((r) => r.ejercicio === name).reduce((m, r) => (!m || r.peso > m.peso || (r.peso === m.peso && r.reps > m.reps) ? r : m), null);

/** Rango de un ejercicio por su mejor serie comparable, o null si no hay con qué comparar. */
function tendonExerciseRank(name, c = tendonContext()) {
  let top = null;
  records.forEach((r) => {
    if (r.ejercicio !== name || tendonPain[r.fecha] > WTTendons.PAIN_MAX) return;
    const score = WTTendons.score(name, r.peso, r.reps, c);
    if (score !== null && (!top || score > top.score)) top = { score, rec: r };
  });
  return top && { ...top, tier: STD().tierFor(top.score) };
}

let tendonMode = '';           // el gráfico de un tendón: 'kg' | 'best' | 'total' | 'pain'

/** Lo mismo que un ejercicio de músculos, pero en segundos o repeticiones, con la molestia en vez del 1RM. */
function renderTendonProgress(name, rows) {
  const set = (id, text) => { document.getElementById(id).textContent = text; };
  const timed = isTimed(name);
  const unit = timed ? 's' : 'reps';
  const days = new Map();
  rows.forEach((r) => {
    const d = days.get(r.fecha) || { ts: r.ts, fecha: r.fecha, top: r, best: 0, total: 0, count: 0, pain: tendonPain[r.fecha] };
    if (r.peso > d.top.peso || (r.peso === d.top.peso && r.reps > d.top.reps)) d.top = r;
    d.kg = d.top.peso;
    d.best = Math.max(d.best, r.reps);
    d.total += r.reps;
    d.count += 1;
    days.set(r.fecha, d);
  });
  const list = [...days.values()].sort((a, b) => a.ts - b.ts);
  const weighted = rows.some((r) => r.peso > 0);
  const best = tendonBest(name);

  renderProgressNext(name);
  set('kpiMaxPesoLabel', 'Mejor marca');
  set('kpiMaxPeso', best.peso ? `${formatKg(best.peso)} kg` : `${best.reps} ${unit}`);
  set('kpiMaxPesoSub', best.peso ? `× ${best.reps} ${unit}` : formatDateFriendly(best.fecha));
  const delta = document.getElementById('kpiDelta');
  delta.classList.toggle('hidden', list.length < 2);
  if (list.length > 1) {
    const [prev, last] = list.slice(-2).map((d) => d.top);
    const byKg = last.peso !== prev.peso;
    const diff = byKg ? last.peso - prev.peso : last.reps - prev.reps;
    delta.className = `diff ${!diff ? '' : diff > 0 ? 'up' : 'down'}`;
    delta.innerHTML = `<b>${diff ? `${formatKg(Math.abs(diff))} ${byKg ? 'kg' : unit}` : 'Igual'}</b><span>vs anterior</span>`;
  }
  const goal = renderTendonExerciseRank(name, best);

  const hurt = list.filter((d) => d.pain !== undefined);
  const lastPain = hurt.at(-1);
  document.querySelector('#kpi1RM').previousElementSibling.textContent = 'Molestia';
  set('kpi1RM', lastPain ? `${lastPain.pain} de 10` : '—');
  set('kpi1RMSub', lastPain ? formatDateFriendly(lastPain.fecha) : 'Se anota al terminar el día');
  document.querySelector('#kpiTotalSets').previousElementSibling.textContent = 'Series';
  set('kpiTotalSets', String(rows.length));
  set('kpiDeltaSub', `en ${list.length} ${list.length === 1 ? 'sesión' : 'sesiones'}`);
  document.getElementById('rmInfo').classList.add('hidden');

  const modes = [weighted && ['kg', 'Peso'], ['best', timed ? 'Segundos' : 'Reps'], ['total', 'Total'], hurt.length && ['pain', 'Molestia']].filter(Boolean);
  const mode = modes.some(([id]) => id === tendonMode) ? tendonMode : modes[0][0];
  const box = document.getElementById('tendonMode');
  box.innerHTML = modes.map(([id, label]) => `<button class="seg-btn${id === mode ? ' active' : ''}" type="button" data-tendon-mode="${id}">${label}</button>`).join('');
  box.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { tendonMode = b.dataset.tendonMode; haptic('tick'); renderProgress(); }));

  const text = (d) => {
    const pain = d.pain === undefined ? '' : `, molestia ${d.pain}`;
    if (mode === 'total') return `${d.total} ${unit} en ${d.count} ${d.count === 1 ? 'serie' : 'series'}${pain}`;
    return `${setText(mode === 'best' ? rows.find((r) => r.fecha === d.fecha && r.reps === d.best) : d.top)}${pain}`;
  };
  const line = mode === 'pain' ? { y: WTTendons.PAIN_MAX, label: `HASTA ${WTTendons.PAIN_MAX} ESTÁ BIEN`, color: '#8b94a0' }
    : goal && (mode === 'kg' ? goal.g.kg : mode === 'best' && !goal.g.kg && !weighted) ? { y: goal.g.kg || goal.g.reps, label: `${goal.tier.name.toUpperCase()} ${WTTendons.goalText(goal.g)}`, color: goal.tier.color } : null;
  progressChart?.setData({
    mode, unit: mode === 'pain' ? '' : mode === 'kg' ? 'kg' : unit, goal: line, bySession: true, noPr: mode === 'pain', fromZero: mode === 'total',
    points: (mode === 'pain' ? hurt : list).map((d) => ({ ...d, y: d[mode], mode: 'tendon', text: text(d), shortDate: formatDateShort(d.fecha) }))
  });
}

/** El rango en Progreso: el del ejercicio si se puede comparar; si no, el del tendón por su avance. Devuelve la próxima meta. */
function renderTendonExerciseRank(name, best) {
  const el = document.getElementById('progressRank');
  const c = tendonContext();
  const t = CAT().tendonsOf(name)[0];
  const mine = tendonExerciseRank(name, c);
  const r = mine || tendonRank(t.id, c);
  const own = !mine;
  el.classList.toggle('hidden', !c);
  if (!c) { el.innerHTML = ''; return null; }
  const next = STD().TIERS.find((x) => x.min > r.score) || null;
  const pct = next ? Math.max(4, Math.min(100, Math.round(((r.score - r.tier.min) / (next.min - r.tier.min)) * 100))) : 100;
  const g = !own && next ? WTTendons.goal(name, next.min, c) : null;
  // En los talones con las dos piernas, la meta es a una sola
  const one = WTTendons.USE[name]?.[0] === 'talon' && !WTTendons.USE[name][1].one;
  const points = own && next && r.kind === 'avance' ? WTTendons.pointsFor(next.min) - r.own.points : 0;
  const foot = !next ? '<span>Rango máximo</span>'
    : g ? `${!g.kg && !one && !best.peso && g.reps > best.reps ? `<b>+${g.reps - best.reps} ${g.unit}</b>` : ''}<span>${!g.kg && !one ? 'para' : 'Para'} ${next.name}: ${WTTendons.goalText(g)}${one ? ' a una pierna' : ''}</span>`
    : points ? `<b>+${points} ${points === 1 ? 'punto' : 'puntos'}</b><span>para ${next.name}</span>` : '';
  el.style.setProperty('--tc', r.tier.color);
  el.innerHTML = `
    ${rankBadge(r.tier, 72)}
    <div class="pr-body">
      <p class="pr-tier">${r.tier.name}</p>
      <div class="pr-line"><div class="xp-bar tier"><i style="width:${pct}%;--b1:${r.tier.color};--b2:${r.tier.color}"></i></div>${next ? rankBadge(next, 26) : ''}</div>
      <p class="pr-next">${foot}</p>
      <button type="button" class="pr-link">${own ? 'Rango del tendón: ' : 'Ver '}${escapeHtml(t.name)}</button>
    </div>`;
  el.querySelector('.pr-link').addEventListener('click', () => openTendonSheet(t.id));
  return g && !one ? { tier: next, g } : null;
}

/** Al terminar un día con tendones, cuánto molestó. */
function askTendonPain(fecha, recs) {
  let cheered = false;
  const box = document.getElementById('summaryPain');
  const show = recs.some((r) => CAT().tendonsOf(r.ejercicio).length);
  box.classList.toggle('hidden', !show);
  if (!show) return;
  const paint = () => {
    const v = tendonPain[fecha];
    box.innerHTML = `<p class="list-heading">¿Te molestó algún tendón?</p>
      <div class="pain-row" role="group" aria-label="Molestia de 0 a 10">${Array.from({ length: 11 }, (_, i) => `<button type="button" data-pain="${i}" class="${v === i ? 'on' : ''}${i > WTTendons.PAIN_MAX ? ' high' : ''}" aria-pressed="${v === i}">${i}</button>`).join('')}</div>
      <p class="caption">${v > WTTendons.PAIN_MAX ? 'Este día no suma al rango y la próxima vez no te propondré más peso. Si sigue doliendo, consulta a un kinesiólogo.' : '0 es nada y 10 es lo peor. Hasta 4 está bien.'}</p>`;
    box.querySelectorAll('[data-pain]').forEach((b) => b.addEventListener('click', async () => {
      tendonPain[fecha] = Number(b.dataset.pain);
      haptic('tick');
      paint();
      await window.WTDB.setSetting('tendon_pain', tendonPain);
      if (activeTab === 'musculos') renderMuscles();
      // Recién con la respuesta se sabe si el día suma: antes no se celebra
      if (cheered || tendonPain[fecha] > WTTendons.PAIN_MAX) return;
      const ids = new Set(recs.map((r) => r.id));
      const ups = tendonRises(records.filter((r) => !ids.has(r.id)), records);
      cheered = ups.length > 0;
      showRankUp(ups);
    }));
  };
  paint();
}
