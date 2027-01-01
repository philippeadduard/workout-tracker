/** El servidor en el simulador de Cloudflare, con un Gemini inventado. Uso: npm i --no-save miniflare@4 && node prueba.mjs */
import { Miniflare, Response } from 'miniflare';
import fs from 'node:fs';
let mode = 'ok'; const seen = [];
const persist = fs.mkdtempSync('/tmp/cupo-');
const options = (extra = {}, code = fs.readFileSync('src/index.js', 'utf8')) => ({
  modules: true, script: code, durableObjectsPersist: persist, compatibilityDate: '2026-07-01',
  durableObjects: { CUPO: { className: 'Cupo', useSQLite: true } },
  bindings: { GEMINI_KEY: 'secreta', POR_PERSONA: '3', POR_CONEXION: '6', ENTRE_TODOS: '8', ...extra },
  async outboundService(req) {
    seen.push([req.url, req.headers.get('x-goog-api-key'), await req.json()]);
    if (mode === 'dia') return new Response('{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}', { status: 429 });
    if (mode === 'minuto' || (mode === 'uno' && req.url.includes('3.5'))) return new Response('{"quotaId":"GenerateRequestsPerMinute"}', { status: 429 });
    return Response.json({ candidates: [{ content: { parts: [{ text: 'x', thought: true }, { text: '{"respuesta":"hola"}' }] } }] });
  }
});
const mf = new Miniflare(options());
let bad = 0;
const check = (label, ok, extra = '') => { console.log(ok ? 'OK   ' : 'FALLA', label, ok ? '' : extra); if (!ok) bad += 1; };
const send = async (id, { origin = 'https://localhost', ip = '1.1.1.1', country, body = {} } = {}) => {
  const res = await mf.dispatchFetch('https://ia.test/', { method: 'POST', headers: { origin, 'cf-connecting-ip': ip, 'content-type': 'application/json' }, cf: { country: country || 'CL' }, body: JSON.stringify({ id, system: 's', schema: { type: 'object' }, turns: [{ who: 'yo', text: 'hola', photo: 'QUJD' }], ...body }) });
  return [res.status, await res.json(), res];
};
let r = await send('persona-uno');
check('responde sin mostrar la clave', r[0] === 200 && r[1].text === '{"respuesta":"hola"}' && !JSON.stringify(r[1]).includes('secreta') && r[2].headers.get('access-control-allow-origin') === 'https://localhost', JSON.stringify(r[1]));
check('la clave va a Google con la foto', seen[0][1] === 'secreta' && seen[0][2].contents[0].parts[0].inlineData.data === 'QUJD');
mode = 'uno'; r = await send('persona-uno'); check('si un modelo se llena usa el otro', r[0] === 200 && seen.at(-1)[0].includes('3.1'));
mode = 'minuto'; r = await send('persona-uno'); check('muchos a la vez: espera', r[0] === 429 && r[1].error === 'espera');
mode = 'dia'; r = await send('persona-uno'); check('se acabó el día', r[1].error === 'todos');
mode = 'ok'; r = await send('persona-uno'); check('lo que falló no se descontó', r[0] === 200);
r = await send('persona-uno'); check('tope por persona', r[0] === 429 && r[1].error === 'persona', JSON.stringify(r[1]));
const many = await Promise.all(['persona-dos', 'persona-tres', 'persona-cuatro', 'persona-cinco', 'persona-seis'].map((id) => send(id)));
check('tope por conexión, aunque lleguen a la vez', many.filter((x) => x[0] === 200).length === 3, many.map((x) => x[0]).join());
const rest = [await send('persona-siete', { ip: '2.2.2.2' }), await send('persona-ocho', { ip: '2.2.2.2' }), await send('persona-nueve', { ip: '2.2.2.2' })];
check('tope entre todos', rest.map((x) => x[1].error || 'ok').join() === 'ok,ok,todos', JSON.stringify(rest.map((x) => x[1])));
const n = seen.length;
check('Europa no', (await send('persona-diez', { country: 'ES' }))[1].error === 'pais');
check('otra página no', (await send('persona-diez', { origin: 'https://otra.com' }))[0] === 403);
check('algo mal armado no', (await send('persona-diez', { body: { turns: [] } }))[0] === 400 && (await send('x'))[0] === 400);
check('nada de eso llegó a Google', seen.length === n);

const panel = async (key) => { const res = await mf.dispatchFetch('https://ia.test/admin', { headers: key ? { authorization: `Bearer ${key}` } : {} }); return [res.status, await res.json()]; };
const KEY = 'clave-de-prueba-larga';
r = await panel(KEY); check('panel: sin clave guardada no entrega nada', r[0] === 503 && !r[1].hoy);
await mf.setOptions(options({ ADMIN_KEY: 'corta' })); check('panel: una clave corta no sirve', (await panel('corta'))[0] === 503);
await mf.setOptions(options({ ADMIN_KEY: `${KEY}\n` }));
check('panel: clave mala o sin clave', (await panel('otra'))[0] === 401 && (await panel())[0] === 401 && !(await panel('otra'))[1].hoy);
r = await panel(KEY);
check('panel: cuenta de hoy', r[0] === 200 && r[1].hoy.usos === 8 && r[1].hoy.personas === 6 && r[1].hoy.llenos === 1 && r[1].hoy.google === 1 && r[1].topes.todos === 8, JSON.stringify(r[1]));
check('panel: sin huellas', !/p:|c:/.test(JSON.stringify(r[1])));
const HASH = (await import('node:crypto')).createHash('sha256').update(KEY).digest('hex');
await mf.setOptions(options({ ADMIN_HASH: 'no-es-una-huella' })); check('panel: una huella mala no sirve', (await panel(KEY))[0] === 503 && (await panel('no-es-una-huella'))[0] === 503);
await mf.setOptions(options({ ADMIN_HASH: HASH }));
check('panel: con la huella entra la clave', (await panel(KEY))[1].hoy?.usos === 8);
check('panel: la huella sola no entra', (await panel(HASH))[0] === 401 && (await panel('otra'))[0] === 401 && (await panel())[0] === 401);
await mf.setOptions(options({ ADMIN_KEY: 'otra-clave-bien-larga', ADMIN_HASH: HASH })); check('panel: sirven las dos', (await panel(KEY))[0] === 200 && (await panel('otra-clave-bien-larga'))[0] === 200);
const left = r[1].renueva - Date.now();
check('panel: se renueva a medianoche en California', left > 0 && left <= 25 * 3600000 && new Date(r[1].renueva).toLocaleTimeString('en-GB', { timeZone: 'America/Los_Angeles' }) === '00:00:00');
// El teléfono sin tope
await mf.setOptions(options({ ADMIN_KEY: KEY, ENTRE_TODOS: '30' }));
const free = async (id, libre, key = KEY) => (await mf.dispatchFetch('https://ia.test/admin', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ id, libre }) })).status;
const pool = async (id) => (await mf.dispatchFetch('https://ia.test/cupo', { method: 'POST', headers: { origin: 'https://localhost' }, cf: { country: 'CL' }, body: JSON.stringify({ id }) })).json();
const view = async (id) => (await mf.dispatchFetch('https://ia.test/admin', { headers: { authorization: `Bearer ${KEY}`, 'x-telefono': id } })).json();
check('sin la clave nadie se quita el tope', await free('persona-uno', true, 'otra') === 401 && await free('persona-uno', true, '') === 401 && (await send('persona-uno', { body: { libre: true } }))[1].error === 'persona');
check('a los demás no se les dice el cupo', JSON.stringify([await pool('persona-uno'), await pool()]) === '[{},{}]' && !('cupo' in (await send('persona-siete', { ip: '2.2.2.2' }))[1]));
check('el panel lo activa', await free('persona-uno', true) === 200 && await free('x', true) === 400);
const libres = []; for (let i = 0; i < 7; i++) libres.push((await send('persona-uno'))[1]);
check('sin tope, ni el de su conexión', libres.every((x) => x.text), libres.map((x) => x.error || 'ok').join());
const quedan = libres[6].cupo.quedan;
check('cada respuesta trae el cupo entre todos', libres[6].cupo.de === 30 && libres[0].cupo.quedan - quedan === 6, JSON.stringify(libres[6]));
check('mirar el cupo no gasta', (await pool('persona-uno')).cupo.quedan === quedan && (await pool('persona-uno')).cupo.quedan === quedan);
mode = 'dia'; r = await send('persona-uno'); mode = 'ok'; check('lo que falla tampoco se le descuenta', r[1].error === 'todos' && r[1].cupo.quedan === quedan);
const otra = []; for (let i = 0; i < 4; i++) otra.push((await send('persona-once', { ip: '3.3.3.3' }))[1].error || 'ok');
check('los demás siguen con su tope', otra.join() === 'ok,ok,ok,persona', otra.join());
const suyo = await view('persona-uno');
check('el panel dice quién es, y no cuenta como lleno', suyo.libre === true && (await view('persona-dos')).libre === false && suyo.hoy.llenos === 1, JSON.stringify(suyo));
await mf.setOptions(options({ ADMIN_KEY: KEY })); check('el tope entre todos también le vale', (await send('persona-uno'))[1].error === 'todos');
await mf.setOptions(options({ ADMIN_KEY: KEY, ENTRE_TODOS: '30' }));
check('cuánto usó cada uno, sin huellas', suyo.lista.length === suyo.hoy.personas && suyo.lista.filter((x) => x.tu).length === 1 && suyo.lista[0].tu && suyo.lista.reduce((t, x) => t + x.n, 0) === suyo.hoy.usos && suyo.lista.every((x) => Object.keys(x).every((k) => ['n', 'tu'].includes(k))), JSON.stringify(suyo.lista));
await free('persona-tres', true); check('es uno solo', (await view('persona-uno')).libre === false && (await view('persona-tres')).libre === true);
await free('persona-tres', false); check('se puede devolver el tope', (await view('persona-tres')).libre === false && !(await pool('persona-tres')).cupo && (await send('persona-uno'))[1].error === 'persona');
// Códigos para amigos
const post = async (path, data, o = {}) => { const res = await mf.dispatchFetch(`https://ia.test${path}`, { method: 'POST', headers: { origin: 'https://localhost', 'cf-connecting-ip': o.ip || '5.5.5.5', ...(o.key ? { authorization: `Bearer ${o.key}` } : {}) }, cf: { country: 'CL' }, body: JSON.stringify(data) }); return [res.status, await res.json()]; };
check('sin la clave nadie crea códigos', (await post('/admin', { codigo: true }))[0] === 401 && (await post('/admin', { codigo: true }, { key: 'mala' }))[0] === 401);
await mf.setOptions(options({ ADMIN_KEY: KEY, ENTRE_TODOS: '200' }));
const code = (await post('/admin', { codigo: true }, { key: KEY }))[1].codigo;
check('el panel crea un código', /^[A-HJKMNP-Z2-9]{8}$/.test(code) && (await view('x1234567')).codigos.length === 1 && !(await view('x1234567')).codigos[0].usado, code);
const gasta = async (id, n, ip) => { const o = []; for (let i = 0; i < n; i++) o.push((await send(id, { ip }))[1]); return o; };
const amigo = await gasta('amigo-uno', 4, '6.6.6.1'); check('antes del código, el tope de siempre', amigo[3].error === 'persona' && !('tope' in amigo[0]));
check('el amigo lo usa, escrito a su manera', JSON.stringify(await post('/codigo', { id: 'amigo-uno', codigo: ` ${code.slice(0, 4).toLowerCase()}-${code.slice(4)} ` })) === '[200,{"tope":30}]');
check('sirve una sola vez', (await post('/codigo', { id: 'amigo-dos', codigo: code }))[1].error === 'codigo' && (await post('/codigo', { id: 'amigo-uno', codigo: code }))[1].tope === 30);
const mas = []; for (let i = 0; i < 28; i++) mas.push((await send('amigo-uno', { ip: `6.6.7.${i}` }))[1]);
check('llega a 30 y ahí se detiene', mas.slice(0, 27).every((x) => x.text && x.tope === 30) && mas[27].error === 'persona' && mas[27].tope === 30, mas.map((x) => x.error || 'ok').join());
const conCodigo = await view('x1234567'); check('el panel lo ve usado, sin decir quién', conCodigo.codigos[0].usado === true && !JSON.stringify(conCodigo).match(/p:|quien/), JSON.stringify(conCodigo.codigos));
await post('/admin', { quitar: code }, { key: KEY }); check('al quitarlo vuelve al tope de siempre', (await view('x1234567')).codigos.length === 0 && !('tope' in (await send('amigo-uno', { ip: '6.6.8.1' }))[1]));
const azar = []; for (let i = 0; i < 12; i++) azar.push((await post('/codigo', { id: 'curioso-1', codigo: `AAAA${1000 + i}` }, { ip: '7.7.7.7' }))[1].error); check('no se pueden probar códigos al azar', azar.slice(0, 10).every((x) => x === 'codigo') && azar[10] === 'intentos', azar.join());
// Varias fotos: un uso por cada una del mensaje nuevo
await mf.setOptions(options({ ADMIN_KEY: KEY, ENTRE_TODOS: '200', POR_PERSONA: '10' }));
const fotos = (n, before = 0) => ({ ip: '8.8.8.1', body: { turns: [...(before ? [{ who: 'yo', text: 'a', photos: Array(before).fill('QUJD') }, { who: 'coach', text: 'b' }] : []), { who: 'yo', text: 'c', photos: Array(n).fill('QUJD') }] } });
const usos = async () => (await view('x1234567')).hoy.usos; const u0 = await usos();
await mf.setOptions(options({ ADMIN_KEY: KEY, ENTRE_TODOS: '200', POR_PERSONA: '10', POR_CONEXION: '100' }));
r = await send('fotos-uno', fotos(4)); check('cuatro fotos gastan cuatro y llegan las cuatro', r[0] === 200 && await usos() === u0 + 4 && seen.at(-1)[2].contents[0].parts.filter((p) => p.inlineData).length === 4);
await send('fotos-uno', fotos(0, 4)); check('seguir conversando gasta uno', await usos() === u0 + 5);
mode = 'minuto'; await send('fotos-uno', fotos(3)); mode = 'ok'; check('si falla se devuelven todas', await usos() === u0 + 5);
await send('fotos-uno', fotos(3)); r = await send('fotos-uno', fotos(3)); check('si no alcanza lo dice y no cobra', r[0] === 429 && r[1].error === 'persona' && r[1].quedan === 2 && await usos() === u0 + 8, JSON.stringify(r[1]));
check('máximo cinco', (await send('fotos-uno', fotos(6)))[0] === 400 && (await send('fotos-uno', { body: { turns: [{ who: 'yo', text: 'a', photos: [5] }] } }))[0] === 400);
await mf.setOptions(options({ ADMIN_KEY: KEY }));
const antes = (await view('persona-uno')).hoy;
// Al día siguiente: el mismo código con la fecha adelantada, sobre los datos ya guardados
const later = fs.readFileSync('src/index.js', 'utf8').replace('const quotaDay = () => new Date()', 'const quotaDay = () => new Date(Date.now() + 86400000)');
await mf.setOptions(options({ ADMIN_KEY: KEY }, later));
check('otro día: el cupo vuelve', (await send('persona-uno'))[0] === 200);
const [, next] = await panel(KEY);
check('otro día: ayer queda en el historial, una vez', next.hoy.usos === 1 && next.historial.length === 1 && ['usos', 'personas', 'llenos'].every((k) => next.historial[0][k] === antes[k]), JSON.stringify(next));
await mf.dispose(); fs.rmSync(persist, { recursive: true });
console.log(bad ? `${bad} fallas` : 'Todo OK'); process.exit(bad ? 1 : 0);
