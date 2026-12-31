/** Intermediario entre la app y Gemini: guarda la clave y reparte el cupo gratis. Ver README.md. */
import { DurableObject } from 'cloudflare:workers';

const ORIGINS = ['https://localhost', 'https://philippeadduard.github.io'];
// Los livianos tienen el cupo gratis más grande, y cada uno el suyo
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const MAX_BODY = 1500000;
const MAX_TEXT = 60000;
// Espacio Económico Europeo, Suiza y Reino Unido: ahí Google exige el plan pagado
const NO_FREE = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB'.split(' '));

/** El día de Google: el cupo se renueva a medianoche en California. */
const quotaDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });

/** Cuenta los usos del día. Hay uno solo, así dos pedidos a la vez no se saltan el tope. */
export class Cupo extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS usos (dia TEXT, quien TEXT, n INTEGER, PRIMARY KEY (dia, quien))');
  }

  /** limits: [[quién, tope, motivo]]. Suma uno a cada uno, o devuelve el motivo del que llegó al tope. */
  take(day, limits) {
    this.sql.exec('DELETE FROM usos WHERE dia <> ?', day);
    for (const [who, max, why] of limits) {
      const [row] = this.sql.exec('SELECT n FROM usos WHERE dia = ? AND quien = ?', day, who).toArray();
      if (row && row.n >= max) return why;
    }
    for (const [who] of limits) this.sql.exec('INSERT INTO usos VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', day, who);
    return '';
  }

  /** Lo que no tuvo respuesta no se cobra. */
  giveBack(day, limits) {
    for (const [who] of limits) this.sql.exec('UPDATE usos SET n = n - 1 WHERE dia = ? AND quien = ? AND n > 0', day, who);
  }
}

async function fingerprint(text) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Lo que manda la app → lo que pide Gemini, o null si no tiene la forma esperada. */
function toGemini(body) {
  const { system, turns, schema } = body || {};
  if (typeof system !== 'string' || system.length > MAX_TEXT || !Array.isArray(turns) || !turns.length || turns.length > 12) return null;
  if (!schema || typeof schema !== 'object' || JSON.stringify(schema).length > 4000) return null;
  if (!turns.every((t) => t && typeof t.text === 'string' && t.text.length <= 6000 && (!t.photo || typeof t.photo === 'string'))) return null;
  if (turns.filter((t) => t.photo).length > 1) return null;
  return JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({
      role: t.who === 'yo' ? 'user' : 'model',
      parts: [...(t.photo ? [{ inlineData: { mimeType: 'image/jpeg', data: t.photo } }] : []), { text: t.text }]
    })),
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema, maxOutputTokens: 4096, thinkingConfig: { thinkingLevel: 'low' } }
  });
}

/** { text } o { error }: 'todos' (se acabó el día), 'espera' (muchos a la vez), 'bloqueado' o 'fallo'. */
async function askGemini(body, key) {
  let error = 'fallo';
  for (const model of MODELS) {
    let res;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body, signal: AbortSignal.timeout(25000)
      });
    } catch { continue; }
    if (res.ok) {
      const data = await res.json();
      const text = (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
      return text ? { text } : { error: 'bloqueado' };
    }
    const why = await res.text();
    // Con que un modelo solo pida esperar, no se acabó el día
    if (res.status === 429) error = /PerDay/i.test(why) && error !== 'espera' ? 'todos' : 'espera';
  }
  return { error };
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], vary: 'origin' };
    const say = (status, data) => Response.json(data, { status, headers: { ...cors, 'cache-control': 'no-store' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    if (req.method === 'GET') return new Response(env.GEMINI_KEY ? 'Servidor de la IA de Workout Tracker: listo.' : 'Falta guardar GEMINI_KEY.');
    if (req.method !== 'POST' || !ORIGINS.includes(origin)) return say(403, { error: 'fallo' });
    if (NO_FREE.has(req.cf?.country)) return say(451, { error: 'pais' });
    if (Number(req.headers.get('content-length') || 0) > MAX_BODY) return say(413, { error: 'fallo' });
    const raw = await req.text();
    if (raw.length > MAX_BODY) return say(413, { error: 'fallo' });
    let body = null;
    try { body = JSON.parse(raw); } catch { /* sigue como inválido */ }
    const ask = toGemini(body);
    if (!ask || !/^[\w-]{8,64}$/.test(body.id || '')) return say(400, { error: 'fallo' });

    const day = quotaDay();
    const limits = [
      [`p:${await fingerprint(body.id)}`, Number(env.POR_PERSONA) || 20, 'persona'],
      [`c:${await fingerprint(`${day} ${req.headers.get('cf-connecting-ip') || ''}`)}`, Number(env.POR_CONEXION) || 100, 'persona'],
      ['todos', Number(env.ENTRE_TODOS) || 950, 'todos']
    ];
    const cupo = env.CUPO.get(env.CUPO.idFromName('uno'));
    const full = await cupo.take(day, limits);
    if (full) return say(429, { error: full });
    const out = await askGemini(ask, env.GEMINI_KEY);
    if (out.error && out.error !== 'bloqueado') await cupo.giveBack(day, limits);
    return out.error ? say(out.error === 'todos' || out.error === 'espera' ? 429 : 502, out) : say(200, out);
  }
};
