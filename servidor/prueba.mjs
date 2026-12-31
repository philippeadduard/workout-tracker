/** El servidor en el simulador de Cloudflare, con un Gemini inventado. Uso: npm i --no-save miniflare@4 && node prueba.mjs */
import { Miniflare, Response } from 'miniflare';
let mode = 'ok'; const seen = [];
const mf = new Miniflare({
  modules: true, scriptPath: 'src/index.js', compatibilityDate: '2026-07-01',
  durableObjects: { CUPO: { className: 'Cupo', useSQLite: true } },
  bindings: { GEMINI_KEY: 'secreta', POR_PERSONA: '3', POR_CONEXION: '6', ENTRE_TODOS: '8' },
  async outboundService(req) {
    seen.push([req.url, req.headers.get('x-goog-api-key'), await req.json()]);
    if (mode === 'dia') return new Response('{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}', { status: 429 });
    if (mode === 'minuto' || (mode === 'uno' && req.url.includes('3.5'))) return new Response('{"quotaId":"GenerateRequestsPerMinute"}', { status: 429 });
    return Response.json({ candidates: [{ content: { parts: [{ text: 'x', thought: true }, { text: '{"respuesta":"hola"}' }] } }] });
  }
});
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
await mf.dispose();
console.log(bad ? `${bad} fallas` : 'Todo OK'); process.exit(bad ? 1 : 0);
