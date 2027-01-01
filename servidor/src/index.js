/** Intermediario entre la app y Gemini: guarda la clave y reparte el cupo gratis. Ver README.md. */
import { DurableObject } from 'cloudflare:workers';

const ORIGINS = ['https://localhost', 'https://philippeadduard.github.io'];
// Los livianos tienen el cupo gratis más grande, y cada uno el suyo
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
// Lo que da un código para un amigo, en vez del tope de siempre
const FRIEND = 30;
const CODE_DAYS = 7;
const MAX_BODY = 4000000;
const MAX_PHOTOS = 5;
const MAX_TEXT = 60000;
// Espacio Económico Europeo, Suiza y Reino Unido: ahí Google exige el plan pagado
const NO_FREE = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB'.split(' '));

/** El día de Google: el cupo se renueva a medianoche en California. */
const quotaDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
/** Cuándo empieza el próximo: las 7 u 8 en hora universal, según el horario de verano. */
function quotaRenews(day) {
  const at = Date.parse(`${day}T07:00:00Z`) + 86400000;
  return new Date(at).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }) === day ? at + 3600000 : at;
}

/** Cuenta los usos del día. Hay uno solo, así dos pedidos a la vez no se saltan el tope. */
export class Cupo extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS usos (dia TEXT, quien TEXT, n INTEGER, PRIMARY KEY (dia, quien))');
    // Historial del panel: solo totales, sin huellas de nadie
    this.sql.exec('CREATE TABLE IF NOT EXISTS dias (dia TEXT PRIMARY KEY, usos INTEGER, personas INTEGER, llenos INTEGER, google INTEGER)');
    // El teléfono sin tope por persona: uno solo, el del dueño, y lo pone el panel
    this.sql.exec('CREATE TABLE IF NOT EXISTS libre (quien TEXT PRIMARY KEY)');
    // Códigos para darle más cupo a un amigo: quién lo usó, o nada si sigue libre. Quitarlo le devuelve el tope de siempre
    this.sql.exec('CREATE TABLE IF NOT EXISTS codigos (codigo TEXT PRIMARY KEY, tope INTEGER, creado INTEGER, quien TEXT)');
  }

  isFree(who) {
    return this.sql.exec('SELECT 1 FROM libre WHERE quien = ?', who).toArray().length > 0;
  }

  /** Lo especial de una persona: sin tope, o el que le dio un código (0: el de siempre). */
  rights(who) {
    return { free: this.isFree(who), cap: this.sql.exec('SELECT MAX(tope) n FROM codigos WHERE quien = ?', who).one().n || 0 };
  }

  /** Los códigos del panel. Sirven una vez; los que nadie usó vencen. */
  codes() {
    this.sql.exec('DELETE FROM codigos WHERE quien IS NULL AND creado < ?', Date.now() - CODE_DAYS * 86400000);
    return this.sql.exec('SELECT codigo, creado, quien IS NOT NULL usado FROM codigos ORDER BY creado DESC').toArray()
      .map((c) => ({ ...c, usado: c.usado === 1 }));
  }

  addCode(code) {
    if (this.codes().length >= 50) return false;
    this.sql.exec('INSERT INTO codigos VALUES (?, ?, ?, NULL)', code, FRIEND, Date.now());
    return true;
  }

  dropCode(code) {
    this.sql.exec('DELETE FROM codigos WHERE codigo = ?', code);
  }

  /** El tope nuevo, o el motivo. from: la conexión, que tiene 10 intentos por día para que nadie pruebe códigos al azar. */
  redeem(day, who, from, code) {
    const { cap } = this.rights(who);
    if (cap) return { tope: cap };
    const key = `k:${from}`;
    if ((this.sql.exec('SELECT n FROM usos WHERE dia = ? AND quien = ?', day, key).toArray()[0]?.n || 0) >= 10) return { error: 'intentos' };
    this.sql.exec('INSERT INTO usos VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', day, key);
    if (!this.codes().some((c) => c.codigo === code && !c.usado)) return { error: 'codigo' };
    this.sql.exec('UPDATE codigos SET quien = ? WHERE codigo = ?', who, code);
    return { tope: FRIEND };
  }

  setFree(who, on) {
    if (on) this.sql.exec('DELETE FROM libre');
    this.sql.exec(on ? 'INSERT INTO libre VALUES (?)' : 'DELETE FROM libre WHERE quien = ?', who);
  }

  /** Cuántos van hoy entre todos. */
  used(day) {
    return this.sql.exec("SELECT n FROM usos WHERE dia = ? AND quien = 'todos'", day).toArray()[0]?.n || 0;
  }

  /** Totales por día. max: el tope por persona. */
  totals(where, day, max) {
    return this.sql.exec(`SELECT dia, SUM(IIF(quien = 'todos', n, 0)) usos, SUM(quien LIKE 'p:%' AND n > 0) personas,
      SUM(quien LIKE 'p:%' AND n >= COALESCE((SELECT MAX(tope) FROM codigos c WHERE c.quien = usos.quien), ?) AND quien NOT IN (SELECT quien FROM libre)) llenos, SUM(IIF(quien = 'google', n, 0)) google FROM usos WHERE dia ${where} ? GROUP BY dia`, max, day).toArray();
  }

  /** Deja los días que ya pasaron en sus totales y borra sus huellas. */
  close(day, max) {
    for (const d of this.totals('<', day, max)) {
      this.sql.exec(`INSERT INTO dias VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET usos = usos + excluded.usos,
        personas = MAX(personas, excluded.personas), llenos = MAX(llenos, excluded.llenos), google = google + excluded.google`, d.dia, d.usos, d.personas, d.llenos, d.google);
    }
    this.sql.exec('DELETE FROM usos WHERE dia < ?', day);
  }

  /** Para el panel: hoy y los últimos 30 días con uso. */
  summary(day, max) {
    this.close(day, max);
    const [hoy] = this.totals('=', day, max);
    return {
      hoy: hoy || { dia: day, usos: 0, personas: 0, llenos: 0, google: 0 },
      historial: this.sql.exec('SELECT * FROM dias ORDER BY dia DESC LIMIT 30').toArray().reverse()
    };
  }

  /** Los usos de hoy de cada persona, de más a menos. Sin huellas: solo el número y si es la de quien mira. */
  people(day, me) {
    return this.sql.exec("SELECT quien, n FROM usos WHERE dia = ? AND quien LIKE 'p:%' AND n > 0 ORDER BY n DESC", day).toArray()
      .map(({ quien, n }) => (quien === me ? { n, tu: true } : { n }));
  }

  /** Google dijo que se acabó el día: el cupo de verdad puede ser menor que el tope de aquí. */
  noteGoogle(day) {
    this.sql.exec("INSERT INTO usos VALUES (?, 'google', 1) ON CONFLICT DO UPDATE SET n = n + 1", day);
  }

  /**
   * limits: [[quién, tope, motivo]], la persona primero. Suma n a cada uno, o devuelve { why, left }: el motivo del que no
   * alcanza y cuántos le quedan.
   * rights: a la persona sin tope solo se la cuenta; la que tiene un código llega hasta el suyo.
   */
  take(day, limits, { free = false, cap = 0 } = {}, n = 1) {
    this.close(day, limits[0][1]);
    for (const [who, max, why] of free ? limits.slice(1) : limits) {
      const [row] = this.sql.exec('SELECT n FROM usos WHERE dia = ? AND quien = ?', day, who).toArray();
      const left = Math.max(0, (who === limits[0][0] && cap ? cap : max) - (row?.n || 0));
      if (left < n) return { why, left };
    }
    for (const [who] of limits) this.sql.exec('INSERT INTO usos VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET n = n + excluded.n', day, who, n);
    return null;
  }

  /** Lo que no tuvo respuesta no se cobra. */
  giveBack(day, limits, n = 1) {
    for (const [who] of limits) this.sql.exec('UPDATE usos SET n = MAX(0, n - ?) WHERE dia = ? AND quien = ?', n, day, who);
  }
}

async function sha256(text) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const fingerprint = async (text) => (await sha256(text)).slice(0, 24);

/** Las fotos de un mensaje: varias en `photos`, o una en `photo`, como la mandan las versiones anteriores a la 3.24. */
const photosOf = (t) => (Array.isArray(t.photos) ? t.photos : t.photo ? [t.photo] : []);

/** Lo que manda la app → lo que pide Gemini, o null si no tiene la forma esperada. */
function toGemini(body) {
  const { system, turns, schema } = body || {};
  if (typeof system !== 'string' || system.length > MAX_TEXT || !Array.isArray(turns) || !turns.length || turns.length > 12) return null;
  if (!schema || typeof schema !== 'object' || JSON.stringify(schema).length > 4000) return null;
  if (!turns.every((t) => t && typeof t.text === 'string' && t.text.length <= 6000 && photosOf(t).every((p) => p && typeof p === 'string'))) return null;
  if (turns.flatMap(photosOf).length > MAX_PHOTOS) return null;
  return JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({
      role: t.who === 'yo' ? 'user' : 'model',
      parts: [...photosOf(t).map((data) => ({ inlineData: { mimeType: 'image/jpeg', data } })), { text: t.text }]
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

const perPerson = (env) => Number(env.POR_PERSONA) || 10;
const perDay = (env) => Number(env.ENTRE_TODOS) || 950;
const person = async (id) => `p:${await fingerprint(id)}`;
/** Ocho letras y números al azar, sin los que se confunden (0 y O, 1, I y L). */
const newCode = () => {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  while (out.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(8))) if (b < 248 && out.length < 8) out += abc[b % 31];
  return out;
};
const validId = (id) => typeof id === 'string' && /^[\w-]{8,64}$/.test(id);
const counter = (env) => env.CUPO.get(env.CUPO.idFromName('uno'));

/**
 * El panel de la app privada: solo totales, y solo con su clave. Aquí se guarda la clave (ADMIN_KEY, secreto) o solo su
 * huella SHA-256 (ADMIN_HASH): la crea la app con 192 bits al azar, así que de la huella no se puede volver a ella.
 */
async function admin(req, env) {
  const say = (status, data) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
  const key = (env.ADMIN_KEY || '').trim();
  const hash = (env.ADMIN_HASH || '').trim().toLowerCase();
  const keys = [key.length >= 16 && await sha256(key), /^[0-9a-f]{64}$/.test(hash) && hash].filter(Boolean);
  if (!keys.length) return say(503, { error: 'sin-clave' });
  const sent = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!keys.includes(await sha256(sent))) return say(401, { error: 'clave' });
  // El teléfono de quien mira el panel, para quitarle o devolverle el tope por persona
  if (req.method === 'POST') {
    const { id, libre, codigo, quitar } = await req.json().catch(() => null) || {};
    if (codigo === true) {
      const code = newCode();
      return await counter(env).addCode(code) ? say(200, { codigo: code }) : say(409, { error: 'muchos' });
    }
    if (typeof quitar === 'string') { await counter(env).dropCode(quitar); return say(200, { quitado: true }); }
    if (!validId(id) || typeof libre !== 'boolean') return say(400, { error: 'error' });
    await counter(env).setFree(await person(id), libre);
    return say(200, { libre });
  }
  const phone = req.headers.get('x-telefono') || '';
  const me = validId(phone) ? await person(phone) : '';
  const libre = Boolean(me) && await counter(env).isFree(me);
  const day = quotaDay();
  return say(200, { libre, codigos: await counter(env).codes(), amigo: FRIEND, lista: await counter(env).people(day, me), ...await counter(env).summary(day, perPerson(env)), topes: { todos: perDay(env), persona: perPerson(env) }, renueva: quotaRenews(day) });
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], vary: 'origin' };
    const say = (status, data) => Response.json(data, { status, headers: { ...cors, 'cache-control': 'no-store' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    const path = new URL(req.url).pathname;
    if (path === '/admin' && ['GET', 'POST'].includes(req.method)) return admin(req, env);
    if (req.method === 'GET') return new Response(env.GEMINI_KEY ? 'Servidor de la IA de Workout Tracker: listo.' : 'Falta guardar GEMINI_KEY.');
    if (req.method !== 'POST' || !ORIGINS.includes(origin)) return say(403, { error: 'fallo' });
    if (NO_FREE.has(req.cf?.country)) return say(451, { error: 'pais' });
    if (Number(req.headers.get('content-length') || 0) > MAX_BODY) return say(413, { error: 'fallo' });
    const raw = await req.text();
    if (raw.length > MAX_BODY) return say(413, { error: 'fallo' });
    let body = null;
    try { body = JSON.parse(raw); } catch { /* sigue como inválido */ }
    const ask = toGemini(body);
    const cupo = counter(env);
    const day = quotaDay();
    /** El cupo entre todos, solo para el teléfono sin tope. */
    const pool = async () => ({ cupo: { quedan: Math.max(0, perDay(env) - await cupo.used(day)), de: perDay(env) } });
    // Mirar el cupo no gasta un uso; a los demás no les dice nada
    if (path === '/cupo') return say(200, validId(body?.id) && await cupo.isFree(await person(body.id)) ? await pool() : {});
    const from = await fingerprint(`${day} ${req.headers.get('cf-connecting-ip') || ''}`);
    if (path === '/codigo') {
      const code = String(body?.codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!validId(body?.id) || code.length > 20) return say(400, { error: 'codigo' });
      const out = await cupo.redeem(day, await person(body.id), from, code);
      return say(!out.error ? 200 : out.error === 'intentos' ? 429 : 404, out);
    }
    if (!ask || !validId(body.id)) return say(400, { error: 'fallo' });

    const who = await person(body.id);
    // Si esto fallara, la persona sigue con su tope de siempre
    const rights = await cupo.rights(who).catch(() => ({ free: false, cap: 0 }));
    const { free, cap } = rights;
    const limits = [
      [who, perPerson(env), 'persona'],
      // El que no tiene tope tampoco gasta el de su conexión, que puede ser de varios
      ...free ? [] : [[`c:${from}`, Number(env.POR_CONEXION) || 100, 'persona']],
      ['todos', perDay(env), 'todos']
    ];
    // Un uso por foto del mensaje nuevo; las de antes, que van de nuevo para seguir la conversación, ya se contaron
    const cost = Math.max(1, photosOf(body.turns.at(-1)).length);
    const full = await cupo.take(day, limits, rights, cost);
    // El uso ya se contó: si el cupo no se puede leer, la respuesta sale igual
    const extra = async () => (free ? await pool().catch(() => ({})) : cap ? { tope: cap } : {});
    if (full) return say(429, { error: full.why, ...full.left ? { quedan: full.left } : {}, ...await extra() });
    const out = await askGemini(ask, env.GEMINI_KEY);
    if (out.error && out.error !== 'bloqueado') await cupo.giveBack(day, limits, cost);
    if (out.error === 'todos') await cupo.noteGoogle(day);
    return say(!out.error ? 200 : out.error === 'todos' || out.error === 'espera' ? 429 : 502, { ...out, ...await extra() });
  }
};
