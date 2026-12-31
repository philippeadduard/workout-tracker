'use strict';

/**
 * Celebraciones: subir de rango, marcar una serie y cerrar el entrenamiento.
 * Todo está ya puesto en index.html y solo se mueve con transform y opacity. Nada se celebra a
 * medias: durante la sesión, un aviso que no tapa toques; la pantalla completa, al terminar.
 * El peso corporal es el mismo antes y después, así que bajar de peso nunca cuenta como subir.
 */

const RISE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const RANK_HIT = 620;      // cuándo cae el emblema nuevo
let rankUpTimer = null;
let rankUpAt = 0;

/** Músculos que pasan a un rango mejor entre dos listas de series. El primer rango de un músculo no cuenta. */
function muscleRises(before, after, ctx = rankContext()) {
  if (!ctx) return [];
  const was = bestByLift(before);
  const now = bestByLift(after);
  return Object.keys(STD().MUSCLE_LIFTS)
    .map((id) => ({ name: CAT().muscle(id).name, a: muscleRank(id, ctx, was), b: muscleRank(id, ctx, now) }))
    .filter((x) => x.a.status === 'ok' && x.b.status === 'ok' && x.b.tierIndex > x.a.tierIndex)
    .sort((x, y) => y.b.score - x.b.score)
    .map((x) => ({ name: x.name, from: x.a.tier, to: x.b.tier }));
}

/**
 * El rango general es un promedio: baja al estrenar un músculo flojo y después vuelve. Por eso se
 * compara con el mejor que hubo en cualquier día anterior, y no se celebra dos veces lo mismo.
 */
function overallRise(before, after, ctx = rankContext()) {
  const now = ctx && overallRank(ctx, bestByLift(after));
  if (!now || !now.tier) return null;
  const tiers = STD().TIERS;
  const top = tiers.indexOf(now.tier);
  const was = overallRank(ctx, bestByLift(before)).tier;
  if (was && tiers.indexOf(was) >= top) return null;
  const days = new Map();
  before.forEach((r) => { if (!days.has(r.fecha)) days.set(r.fecha, []); days.get(r.fecha).push(r); });
  const best = new Map();
  for (const d of [...days.keys()].sort()) {
    bestByLift(days.get(d)).forEach((b, id) => { if (!best.has(id) || b.e1rm > best.get(id).e1rm) best.set(id, b); });
    const t = overallRank(ctx, best).tier;
    if (t && tiers.indexOf(t) >= top) return null;
  }
  return { overall: true, name: 'Tu rango', from: was, to: now.tier };
}

function tendonRises(before, after) {
  const c = tendonContext();
  const tiers = STD().TIERS;
  return CAT().TENDONS
    .map((t) => ({ name: t.name, a: WTTendons.rank(t.id, before, c, tendonPain), b: WTTendons.rank(t.id, after, c, tendonPain) }))
    .filter((x) => x.a.status === 'ok' && x.b.status === 'ok' && tiers.indexOf(x.b.tier) > tiers.indexOf(x.a.tier))
    .sort((x, y) => y.b.score - x.b.score)
    .map((x) => ({ name: x.name, from: x.a.tier, to: x.b.tier }));
}

const riseRow = (u) => `<p class="rise-row" style="--tc:${u.to.color}">${rankBadge(u.to, 30)}<span>${escapeHtml(u.name)}</span><b>${u.to.name}</b></p>`;

/** Aviso con emblema. No recibe toques: lo de abajo se sigue usando. */
function cheerToast(text, icon, color) {
  showToast(text, 'cheer');
  const el = document.getElementById('toast');
  el.style.setProperty('--tc', color);
  const box = document.getElementById('toastIcon');
  box.innerHTML = icon;
  motion(box, [{ transform: 'scale(0.4)' }, { transform: 'scale(1.2)', offset: 0.6 }, { transform: 'none' }], { duration: 380, easing: 'ease-out', delay: 60, fill: 'backwards' });
}

const recordToast = (text) => cheerToast(text, '<i class="cheer-star">★</i>', 'var(--gold)');

function riseToast(ups) {
  const same = ups.filter((u) => u.to === ups[0].to);
  const names = same.length === 2 ? `${same[0].name} y ${same[1].name}` : ups[0].name;
  const rest = ups.length - (same.length === 2 ? 2 : 1);
  cheerToast(`${names} ${same.length === 2 ? 'suben' : 'sube'} a ${ups[0].to.name}${rest ? ` y ${rest} más` : ''}`, rankBadge(ups[0].to, 34), ups[0].to.color);
}

/** Pantalla de subida de rango. Se va sola, con un toque o con atrás. `ups[0]` es la protagonista. */
async function showRankUp(ups) {
  if (!ups.length || calmMotion()) return false;
  const el = (id) => document.getElementById(id);
  const [main, ...others] = ups;
  const size = (t) => (t && t.id === 'leyenda' ? 'big' : '');
  el('ruOld').src = `rangos/${main.from ? main.from.id : 'sin'}.svg`;
  el('ruNew').src = `rangos/${main.to.id}.svg`;
  el('ruOld').className = size(main.from);
  el('ruNew').className = size(main.to);
  el('rankUp').style.setProperty('--tc', main.to.color);
  el('ruWhat').textContent = !main.overall ? `${main.name} sube a` : main.from ? 'Subiste de rango' : 'Tu primer rango';
  el('ruTier').textContent = main.to.name;
  el('ruMore').innerHTML = others.slice(0, 3).map(riseRow).join('') + (others.length > 3 ? `<p class="rise-rest">y ${others.length - 3} más</p>` : '');
  // Los emblemas se preparan antes de partir: si no, el primer cuadro llega tarde
  await Promise.race([Promise.all([el('ruOld').decode(), el('ruNew').decode()]).catch(() => {}), new Promise((r) => setTimeout(r, 400))]);

  clearTimeout(rankUpTimer);
  el('toast').classList.remove('show');
  openOverlay('rankUp');
  rankUpAt = Date.now();
  const at = (id, frames, delay, duration, easing = RISE, fill = 'both') => motion(el(id), frames, { delay, duration, easing, fill });
  at('rankUp', [{ opacity: 0 }, { opacity: 1 }], 0, 140, 'ease-out');
  at('ruOld', [
    { opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'none', offset: 0.25 },
    { opacity: 1, transform: 'scale(0.84)', offset: 0.8 }, { opacity: 0, transform: 'scale(1.3)' }
  ], 0, RANK_HIT + 60, 'ease-in-out');
  at('ruSlabA', [{ transform: 'rotate(-9deg) translateX(-115%)' }, { transform: 'rotate(-9deg)' }], RANK_HIT - 60, 460);
  at('ruSlabB', [{ transform: 'rotate(-9deg) translateX(115%)' }, { transform: 'rotate(-9deg)' }], RANK_HIT, 460);
  at('ruRing', [{ opacity: 0.9, transform: 'scale(0.6)' }, { opacity: 0, transform: 'scale(2.3)' }], RANK_HIT, 620, 'ease-out', 'none');
  at('ruShards', [{ opacity: 1, transform: 'scale(0.45)' }, { opacity: 1, transform: 'scale(1.1)', offset: 0.5 }, { opacity: 0, transform: 'scale(1.35)' }], RANK_HIT, 720, 'ease-out', 'none');
  at('ruNew', [{ opacity: 0, transform: 'scale(1.8)' }, { opacity: 1, transform: 'scale(0.94)', offset: 0.6 }, { opacity: 1, transform: 'none' }], RANK_HIT, 400, 'ease-out');
  at('ruWhat', [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], RANK_HIT + 160, 300);
  at('ruTier', [{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }], RANK_HIT + 220, 360);
  at('ruMore', [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], RANK_HIT + 420, 300);
  at('ruTap', [{ opacity: 0 }, { opacity: 1 }], RANK_HIT + 600, 300, 'ease-out');
  setTimeout(() => { if (overlayStack.includes('rankUp')) buzz([40, 50, 90]); }, RANK_HIT);
  rankUpTimer = setTimeout(() => closeOverlay('rankUp'), 3000 + others.length * 350);
  return true;
}

/** La serie recién marcada: el visto salta. Si cerró el ejercicio, salta su número y entra el que sigue. */
function cheerSet(exIdx, setIdx) {
  if (calmMotion()) return;
  const cards = document.querySelectorAll('#sessionExercises .sx');
  const card = cards[exIdx];
  if (!card) return;
  const pop = [{ transform: 'scale(0.55)' }, { transform: 'scale(1.18)', offset: 0.55 }, { transform: 'none' }];
  if (card.classList.contains('open')) {
    motion(card.querySelectorAll('.sx-grid .sx-row:not(.sx-hdr)')[setIdx]?.querySelector('.sx-check'), pop, { duration: 280, easing: 'ease-out' });
    return;
  }
  motion(card.querySelector('.sx-num'), pop, { duration: 320, easing: 'ease-out' });
  const next = document.querySelector('#sessionExercises .sx.open');
  if (next) motion(next, [{ opacity: 0.25, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: RISE });
}

/** La semana quedó cumplida con este entrenamiento: una celda por día de la meta. */
function weekDoneHtml(recs) {
  const w = weekStats();
  const mine = new Set(recs.map((r) => r.id));
  const others = new Set(records.filter((r) => !mine.has(r.id)).map((r) => r.fecha));
  if (!w.thisWeekMet || w.days.filter((d) => others.has(d)).length >= weekGoal) return '';
  return `<p class="week-done"><span class="week-cells" aria-hidden="true">${'<i></i>'.repeat(weekGoal)}</span><b>Semana cumplida</b><span>${w.streak > 1 ? `${w.streak} semanas seguidas` : 'parte tu racha'}</span></p>`;
}

function summaryMotion() {
  if (calmMotion()) return;
  const box = document.getElementById('modalSummary');
  box.querySelectorAll('.summary-stats b').forEach((b) => countUp(b));
  box.querySelectorAll('.week-cells i').forEach((c, i) => motion(c, [{ opacity: 0, transform: 'skewX(-14deg) scale(0.3)' }, { opacity: 1, transform: 'skewX(-14deg) scale(1.25)', offset: 0.6 }, { opacity: 1, transform: 'skewX(-14deg)' }], { duration: 300, delay: 150 + i * 90, easing: 'ease-out', fill: 'backwards' }));
  box.querySelectorAll('.rise-row, .summary-pr').forEach((p, i) => motion(p, [{ opacity: 0, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 200 + Math.min(i, 6) * 60, easing: RISE, fill: 'backwards' }));
}

function initCelebrate() {
  overlayCloseHooks.rankUp = () => {
    clearTimeout(rankUpTimer);
    if (overlayStack.includes('modalSummary')) summaryMotion();
  };
  // El segundo toque de "Terminar" no debe saltársela sin haberla visto
  document.getElementById('rankUp').addEventListener('click', () => { if (Date.now() - rankUpAt > 300) closeOverlay('rankUp'); });
}
