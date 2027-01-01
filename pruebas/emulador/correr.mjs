// Corre los guiones de prueba en orden; cada uno termina con código 1 si algo falla.
import { spawnSync } from 'node:child_process';
const apk = process.argv[2];
let mal = 0;
const todos = ['atras.mjs', 'comida.mjs', 'escaner.mjs', 'camara.mjs', 'meta.mjs', 'salud.mjs', 'pantallas.mjs', 'logo.mjs'];
const uno = process.env.GUION;
if (uno && !todos.includes(uno)) throw new Error('No existe el guion ' + uno);
for (const f of uno ? [uno] : todos) {
  console.log(`\n===== ${f} =====`);
  const r = spawnSync('node', [`pruebas/emulador/${f}`, apk], { stdio: 'inherit', timeout: 12 * 60 * 1000 });
  if (r.status !== 0) mal++;
}
process.exit(mal ? 1 : 0);
