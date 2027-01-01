'use strict';

/**
 * Agua del día en Comida: un vaso con cada toque. Se guarda en ml por día ({ '2027-01-01': 750 }).
 * Solo cuenta: sin meta, sin racha y sin avisos.
 */

let waterLog = {};

const GLASS_ML = 250;
const WATER_MAX = 10000;     // por día, para que un toque de más no llene el número
const saveWaterLog = () => window.WTDB.setSetting('water_log', waterLog);

/** Guardado o de un respaldo: un total por día, y lo que no se entiende se bota. */
function readWaterLog(raw) {
  const log = {};
  for (const [day, v] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    const fecha = normalizeDate(day);
    const ml = Math.min(WATER_MAX, Math.round(Number(v)));
    if (fecha && ml > 0) log[fecha] = ml;
  }
  return log;
}

const mlText = (ml) => (ml < 1000 ? `${ml} ml` : `${(ml / 1000).toLocaleString('es-CL', { maximumFractionDigits: 2 })} L`);

/** Un bloque como los de las comidas, del día que se mira. En los días planificados no va: el agua se anota al tomarla. */
function renderWater() {
  const box = document.getElementById('foodWater');
  const iso = viewDate();
  if (iso > todayISO()) { box.innerHTML = ''; return; }
  const ml = waterLog[iso] || 0;
  const n = Math.round(ml / GLASS_ML);
  box.innerHTML = `<article class="mc wa${n ? '' : ' empty'}" aria-label="Agua">
    <div class="mc-top">
      <div class="mc-head">${n ? waveHtml() : ''}<b class="mc-name">Agua</b><span class="mc-kcal" aria-live="polite"><b>${n}</b> ${n === 1 ? 'vaso' : 'vasos'}</span><span class="wa-ml">${ml ? mlText(ml) : '250 ml cada uno'}</span></div>
      ${ml ? '<button type="button" class="mc-btn less" data-water="-1" aria-label="Quitar un vaso">−</button>' : ''}
      <button type="button" class="mc-btn add" data-water="1" aria-label="Agregar un vaso">${PLUS_ICON}</button>
    </div>
  </article>`;
}

async function addWater(glasses) {
  const iso = viewDate();
  const ml = Math.min(WATER_MAX, Math.max(0, (waterLog[iso] || 0) + glasses * GLASS_ML));
  if (ml) waterLog[iso] = ml;
  else delete waterLog[iso];
  haptic('tick');
  renderWater();
  splash(glasses);
  await saveWaterLog();
}

function initWater(initSettings) {
  waterLog = readWaterLog(initSettings.water_log);
  document.getElementById('foodWater').addEventListener('click', (e) => {
    const b = e.target.closest('[data-water]');
    if (b) addWater(Number(b.dataset.water));
  });
}
