// La cámara de la app (coach y plato), con su galería, y la del teléfono en la tabla nutricional.
import { PKG, adb, sh, dump, sleep, connect, ev, until, untilNative, tapEl, webviewOrigin, foreground, launch, shot, check, fallas } from './lib.mjs';

const apk = process.argv[2];
if (!sh('pm list packages').includes(PKG)) adb('install', '-r', apk);
sh(`am force-stop ${PKG}`); await sleep(800);
sh(`pm revoke ${PKG} android.permission.CAMERA`);
await launch(); await connect(); await sleep(2500); webviewOrigin();
// Sin gastar usos de la IA: lo que se prueba es la cámara
await ev("(async () => { setAge(30); aiAsked = true; askPlate = () => renderPlate(); renderAi(); renderCoach(); })()");

const tocar = (re) => {
  const nodo = dump().split('<node').find((x) => re.test(x));
  const m = nodo && /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(nodo);
  if (m) sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`);
  return Boolean(m);
};
const arriba = () => sh('dumpsys activity activities | grep -E "topResumedActivity|ResumedActivity:" | head -1');
const viva = "document.getElementById('camScreen').classList.contains('live') && document.getElementById('camVideo').videoWidth > 0";

// El plato: pide el permiso, se ve la cámara y la foto queda puesta
await ev("(async () => { switchTab('comida'); openPlate(); })()"); await sleep(1200);
await tapEl('#btnPlateCamera', 2500); shot('cam-1-permiso');
check('Android pregunta por la cámara', tocar(/text="(While using the app|Mientras[^"]*|Only this time)"/i));
check('se ve la cámara', await until(viva, 20000)); await sleep(1500); shot('cam-2-abierta');
await tapEl('#btnCamShoot', 800);
check('la foto queda en el plato', await until("Boolean(plate && plate.photo) && document.getElementById('plateImg').naturalWidth > 0", 10000)); await sleep(500); shot('cam-3-plato');

// El coach: la galería desde la cámara, y al volver sin elegir la cámara sigue
await ev("(async () => { while (closeTopOverlay()); switchTab('coach'); })()"); await sleep(1200);
await tapEl('#btnCoachPhoto', 1500); await until(viva, 15000);
await tapEl('#btnCamGallery', 500); check('abre la galería', await untilNative(() => /photopicker|picker|documentsui|photos|gallery/i.test(arriba()), 15000), arriba()); await sleep(2000); shot('cam-4-galeria');
sh('input keyevent 4'); await sleep(1500); if (!foreground()) { sh('input keyevent 4'); await sleep(1500); }
check('vuelve a la cámara', foreground() && (await until(viva, 15000))); shot('cam-5-vuelta');
await tapEl('#btnCamShoot', 800);
check('la foto queda en el coach', await until("aiPhotos.length === 1 && document.querySelector('#coachShots img').naturalWidth > 0", 10000)); await sleep(500); shot('cam-6-coach');
check('la cámara queda apagada', await ev('cam === null'));

// La tabla nutricional usa la cámara del teléfono, no la galería
await ev("(async () => { while (closeTopOverlay()); switchTab('comida'); openFoodForm({}); })()"); await sleep(1000);
await tapEl('#btnLabelPhoto', 500); await untilNative(() => !foreground(), 15000); await sleep(1500);
check('la tabla abre la cámara del teléfono', /camera/i.test(arriba()) && !/picker|documentsui/i.test(arriba()), arriba());

console.log(fallas() ? `\n${fallas()} fallas` : '\nTodo OK');
process.exit(fallas() ? 1 : 0);
