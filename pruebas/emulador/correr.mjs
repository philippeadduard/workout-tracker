// Corre los guiones de prueba en orden; cada uno termina con código 1 si algo falla.
import { spawnSync } from 'node:child_process';
const apk = process.argv[2];
let mal = 0;
for (const f of ['atras.mjs', 'comida.mjs', 'escaner.mjs', 'meta.mjs', 'salud.mjs', 'pantallas.mjs', 'logo.mjs']) {
  console.log(`\n===== ${f} =====`);
  const r = spawnSync('node', [`pruebas/emulador/${f}`, apk], { stdio: 'inherit', timeout: 12 * 60 * 1000 });
  if (r.status !== 0) mal++;
}
process.exit(mal ? 1 : 0);
