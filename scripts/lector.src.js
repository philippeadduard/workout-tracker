import * as ort from 'onnxruntime-web/wasm';

/**
 * FUENTE de www/vendor/ocr/lector.js. Para rearmarlo, con onnxruntime-web 1.31.1 y esbuild instalados:
 *   npx esbuild scripts/lector.src.js --bundle --minify --format=esm --outfile=www/vendor/ocr/lector.js
 *
 * Lector de texto en fotos (hilo aparte). Dos modelos PP-OCRv6: zonas.onnx encuentra dónde hay texto
 * y letras.onnx lo lee (recortado a las letras del español). Recibe una imagen y devuelve cajas:
 * { t: texto, s: seguridad, b: [4 esquinas] }.
 */
const LETTERS = ["", " ", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "á", "é", "í", "ó", "ú", "ü", "ñ", "Á", "É", "Í", "Ó", "Ú", "Ü", "Ñ", ".", ",", ":", ";", "%", "(", ")", "/", "-", "+", "*", "<", ">", "|", "&", "'", "\"", "¿", "?", "!", "=", "~", "°", "ç"];
const MIN_W = 160;
const here = (f) => new URL(f, self.location.href).href;

/** Primero lo guardado en el teléfono: Safari sin internet no le pasa a este hilo lo que guarda la app web. */
async function read(name) {
  const box = self.caches ? await caches.open('lector-1').catch(() => null) : null;
  const res = (box && await box.match(here(name)).catch(() => null)) || await fetch(here(name));
  if (!res.ok) throw new Error(`Falta ${name}`);
  return new Uint8Array(await res.arrayBuffer());
}

ort.env.wasm.numThreads = 1;
ort.env.logLevel = 'error';
const engine = read('ort-wasm.wasm').then((bin) => { ort.env.wasm.wasmBinary = bin; });
const load = async (name) => {
  const [model] = await Promise.all([read(name), engine]);
  return ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
};
const ready = Promise.all([load('zonas.onnx'), load('letras.onnx')]);
ready.catch(() => {});

/** Punto (x, y) de la imagen, mezclando los 4 vecinos. Suma en `out` azul, verde, rojo. */
function sample(img, x, y, out) {
  const { d, w, h } = img;
  const cx = Math.max(0, Math.min(w - 1.001, x));
  const cy = Math.max(0, Math.min(h - 1.001, y));
  const x0 = cx | 0;
  const y0 = cy | 0;
  const fx = cx - x0;
  const fy = cy - y0;
  const i = (y0 * w + x0) * 4;
  const j = i + w * 4;
  for (let c = 0; c < 3; c += 1) {
    const k = 2 - c;
    out[c] += (d[i + k] * (1 - fx) + d[i + 4 + k] * fx) * (1 - fy) + (d[j + k] * (1 - fx) + d[j + 4 + k] * fx) * fy;
  }
}

/** Recorta un paralelogramo (origen, vector ancho, vector alto) a W × H, listo para el modelo. */
function warp(img, o, u, v, W, H, padW = W) {
  const out = new Float32Array(3 * H * padW);     // lo que sobra a la derecha queda en gris medio (cero)
  const n = Math.max(1, Math.min(4, Math.round(Math.max(Math.hypot(u[0], u[1]) / W, Math.hypot(v[0], v[1]) / H))));
  const px = [0, 0, 0];
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      px[0] = 0;
      px[1] = 0;
      px[2] = 0;
      for (let a = 0; a < n; a += 1) {
        for (let b = 0; b < n; b += 1) {
          const s = (x + (a + 0.5) / n) / W;
          const t = (y + (b + 0.5) / n) / H;
          sample(img, o[0] + u[0] * s + v[0] * t - 0.5, o[1] + u[1] * s + v[1] * t - 0.5, px);
        }
      }
      for (let c = 0; c < 3; c += 1) out[c * H * padW + y * padW + x] = px[c] / (n * n) / 127.5 - 1;
    }
  }
  return out;
}

function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const st = [];
    for (const p of list) {
      while (st.length > 1 && (st.at(-1)[0] - st.at(-2)[0]) * (p[1] - st.at(-2)[1]) - (st.at(-1)[1] - st.at(-2)[1]) * (p[0] - st.at(-2)[0]) <= 0) st.pop();
      st.push(p);
    }
    st.pop();
    return st;
  };
  return half(pts).concat(half(pts.slice().reverse()));
}

/** Rectángulo más chico que encierra los puntos: { c: centro, ux, uy: dirección del ancho, w, h }. */
function minRect(points) {
  const edge = hull(points);
  if (edge.length < 3) return null;
  let best = null;
  edge.forEach((p, i) => {
    const q = edge[(i + 1) % edge.length];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (!len) return;
    const ux = (q[0] - p[0]) / len;
    const uy = (q[1] - p[1]) / len;
    const as = edge.map((r) => r[0] * ux + r[1] * uy);
    const bs = edge.map((r) => r[1] * ux - r[0] * uy);
    const a0 = Math.min(...as);
    const a1 = Math.max(...as);
    const b0 = Math.min(...bs);
    const b1 = Math.max(...bs);
    const area = (a1 - a0) * (b1 - b0);
    if (!best || area < best.area) best = { area, ux, uy, w: a1 - a0, h: b1 - b0, a: (a0 + a1) / 2, b: (b0 + b1) / 2 };
  });
  if (!best) return null;
  let { ux, uy, w, h } = best;
  const c = [best.a * ux - best.b * uy, best.a * uy + best.b * ux];
  // El ancho siempre es el lado más horizontal, hacia la derecha
  if (Math.abs(ux) < Math.abs(uy)) {
    [ux, uy] = [uy, -ux];
    [w, h] = [h, w];
  }
  if (ux < 0) {
    ux = -ux;
    uy = -uy;
  }
  return { c, ux, uy, w, h };
}

function findZones(prob, W, H) {
  const on = new Uint8Array(W * H);
  for (let y = 0, i = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1, i += 1) {
      if (prob[i] <= 0.3) continue;
      on[i] = 1;
      if (x + 1 < W) on[i + 1] = 1;
      if (y + 1 < H) {
        on[i + W] = 1;
        if (x + 1 < W) on[i + W + 1] = 1;
      }
    }
  }
  const zones = [];
  const stack = [];
  for (let s = 0; s < on.length; s += 1) {
    if (on[s] !== 1) continue;
    stack.push(s);
    on[s] = 2;
    const edge = new Map();
    let sum = 0;
    let n = 0;
    while (stack.length) {
      const i = stack.pop();
      const x = i % W;
      const y = (i - x) / W;
      sum += prob[i];
      n += 1;
      const e = edge.get(y);
      if (!e) edge.set(y, [x, x]);
      else if (x < e[0]) e[0] = x;
      else if (x > e[1]) e[1] = x;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(H - 1, y + 1); ny += 1) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(W - 1, x + 1); nx += 1) {
          const j = ny * W + nx;
          if (on[j] === 1) {
            on[j] = 2;
            stack.push(j);
          }
        }
      }
    }
    if (n < 12 || sum / n < 0.45) continue;
    const pts = [];
    edge.forEach(([a, b], y) => { pts.push([a, y], [b, y]); });
    const r = minRect(pts);
    if (!r || Math.min(r.w, r.h) < 3) continue;
    const grow = (r.w * r.h * 1.6) / (2 * (r.w + r.h));
    zones.push({ ...r, w: r.w + 2 * grow, h: r.h + 2 * grow });
  }
  return zones;
}

async function readText({ d, w, h, side }) {
  const [zonas, letras] = await ready;
  const img = { d, w, h };
  const k = Math.min(side / Math.max(w, h), Math.max(1, 736 / Math.min(w, h)));
  const W = Math.max(32, Math.round((w * k) / 32) * 32);
  const H = Math.max(32, Math.round((h * k) / 32) * 32);
  const map = await zonas.run({ x: new ort.Tensor('float32', warp(img, [0, 0], [w, 0], [0, h], W, H), [1, 3, H, W]) });
  const zones = findZones(Object.values(map)[0].data, W, H);
  const boxes = [];
  let tall = 0;                // largo de texto vertical menos horizontal: dice si la foto está de lado
  for (const z of zones) {
    if (z.h > z.w * 1.5) tall += z.h;
    else if (z.w > z.h * 1.5) tall -= z.w;
    // De vuelta al tamaño de la foto
    const u = [(z.ux * z.w * w) / W, (z.uy * z.w * h) / H];
    const v = [(-z.uy * z.h * w) / W, (z.ux * z.h * h) / H];
    const o = [((z.c[0] + 0.5) * w) / W - (u[0] + v[0]) / 2, ((z.c[1] + 0.5) * h) / H - (u[1] + v[1]) / 2];
    const rw = Math.max(8, Math.min(1600, Math.ceil((48 * Math.hypot(u[0], u[1])) / Math.hypot(v[0], v[1]))));
    const pad = Math.max(MIN_W, Math.ceil(rw / 8) * 8);
    const res = await letras.run({ x: new ort.Tensor('float32', warp(img, o, u, v, rw, 48, pad), [1, 3, 48, pad]) });
    const { data, dims } = Object.values(res)[0];
    const C = dims[2];
    let t = '';
    let last = 0;
    let s = 0;
    let n = 0;
    for (let i = 0; i < dims[1]; i += 1) {
      let best = 0;
      for (let c = 1; c < C; c += 1) if (data[i * C + c] > data[i * C + best]) best = c;
      if (best && best !== last) {
        t += LETTERS[best];
        s += data[i * C + best];
        n += 1;
      }
      last = best;
    }
    if (n && s / n > 0.5) boxes.push({ t, s: s / n, b: [o, [o[0] + u[0], o[1] + u[1]], [o[0] + u[0] + v[0], o[1] + u[1] + v[1]], [o[0] + v[0], o[1] + v[1]]] });
  }
  return { boxes, sideways: tall > 0 };
}

let queue = Promise.resolve();
self.onmessage = ({ data }) => {
  queue = queue.then(async () => {
    try {
      await ready;
      const out = data.pixels ? await readText({ d: new Uint8ClampedArray(data.pixels), w: data.w, h: data.h, side: data.side }) : { boxes: [] };
      self.postMessage({ id: data.id, ...out });
    } catch (err) {
      self.postMessage({ id: data.id, error: String((err && err.message) || err) });
    }
  });
};
