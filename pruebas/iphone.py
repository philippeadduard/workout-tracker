"""Versión web como en un iPhone: python3 iphone.py [chrome|webkit]. WebKit es el motor de Safari (corre en GitHub)."""
import sys, os, re, shutil, tempfile, threading, http.server, functools
from playwright.sync_api import sync_playwright
MOTOR = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ('chrome', 'webkit') else 'chrome'
OUT = '/tmp/wt-fotos'; os.makedirs(OUT, exist_ok=True)
AQUI = os.path.dirname(os.path.abspath(__file__)); WWW = os.path.join(AQUI, '..', 'www')
fallas = 0
def check(n, ok, extra=''):
    global fallas
    print('OK   ' if ok else 'FALLA', n, f'— {extra}' if extra != '' else ''); fallas += not ok

# Igual que en GitHub Pages: dentro de una carpeta, no en la raíz
raiz = tempfile.mkdtemp(); app = os.path.join(raiz, 'workout-tracker'); shutil.copytree(WWW, app)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=raiz))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://localhost:{srv.server_port}/workout-tracker/?web'

sw = open(os.path.join(WWW, 'sw.js')).read(); lista = set(re.findall(r"'([\w./-]+\.\w+)'", sw[sw.index('FILES'):sw.index('];')]))
real = {os.path.relpath(os.path.join(d, f), WWW) for d, _, fs in os.walk(WWW) for f in fs if not f.endswith('.txt')} - {'sw.js'}; real = {f for f in real if not f.startswith('vendor/ocr/')}
check('sw.js guarda todos los archivos', lista == real, sorted(lista ^ real))
ver = re.search(r"APP_VERSION = '([\d.]+)'", open(os.path.join(WWW, 'app.js')).read())[1]
check('la misma versión en todas partes', f"VERSION = '{ver}'" in sw and f'name="app-version" content="{ver}"' in open(os.path.join(WWW, 'index.html')).read(), ver)

with sync_playwright() as p:
    b = p.webkit.launch() if MOTOR == 'webkit' else p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    dev = {k: v for k, v in p.devices['iPhone 14'].items() if k != 'default_browser_type'}
    ctx = b.new_context(**dev, locale='es-CL', timezone_id='America/Santiago', reduced_motion='reduce')
    P = ctx.new_page(); err = []
    P.on('pageerror', lambda e: err.append(str(e)))
    P.on('console', lambda m: err.append(m.text) if m.type == 'error' else None)
    ev = P.evaluate
    P.goto(URL); P.wait_for_timeout(1500)
    check('en Safari explica cómo agregarla al inicio', P.is_visible('#modalInstall')); P.screenshot(path=f'{OUT}/ip-instalar.png')
    P.click('#btnInstallOk'); P.wait_for_timeout(300)
    # Desde el ícono: sin aviso, y con los bordes de un iPhone con isla
    ctx.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true}); addEventListener('DOMContentLoaded',()=>{document.documentElement.style.cssText+=';--safe-top:59px;--safe-bottom:34px'})")
    P.set_viewport_size({'width': 390, 'height': 844}); P.reload(); P.wait_for_timeout(1500)
    check('desde el ícono abre directo', not P.is_visible('#modalInstall'))
    check('y sale la bienvenida', P.is_visible('#welcome')); ev('()=>closeWelcome()'); P.wait_for_timeout(200)
    ev("()=>applySplit(WTCatalog.SPLITS.find((s)=>s.id==='ppl'),true)"); P.wait_for_timeout(300); ev("()=>{document.getElementById('toast').style.display='none'}")
    malas = []
    for t in ('comida', 'entrenar', 'musculos', 'progreso', 'nutricion', 'cuerpo', 'salud', 'historial', 'ajustes', 'ayuno'):
        ev(f"()=>switchTab('{t}')"); P.wait_for_timeout(350); P.screenshot(path=f'{OUT}/ip-{t}.png')
        x = ev("()=>[document.documentElement.scrollWidth-innerWidth,document.querySelector('.hd-back:not(.hidden), #headerTitle').getBoundingClientRect().top]")
        if x[0] > 0 or x[1] < 59: malas.append((t, x))
    check('todo cabe y nada queda bajo la cámara', not malas, malas)
    ev("()=>switchTab('entrenar')"); P.wait_for_timeout(300)
    m = ev("()=>[document.querySelector('#trainHero .slab-go').getBoundingClientRect().bottom,document.querySelector('.bottom-nav').getBoundingClientRect().top]")
    check('Empezar pegado a la barra', abs(m[0] - m[1]) <= 1, m)
    ev("()=>switchTab('ajustes')"); P.click('#pfUpdate summary'); P.wait_for_timeout(250)
    check('sin el repositorio del APK', not P.is_visible('#repoInput') and P.is_visible('#btnBuscarUpdate'))
    ev("()=>switchTab('ayuno')"); P.wait_for_timeout(200)
    check('sin avisos que en la web no existen', not P.is_visible('#fastRemind + .slider') and not P.is_visible('#fastNotify + .slider'))
    ev("()=>startSessionFromRoutine(routines[0])"); P.wait_for_timeout(400); P.screenshot(path=f'{OUT}/ip-sesion.png')
    check('se puede entrenar', ev("()=>Boolean(session)&&session.exercises.length>0"))
    lee = ev("""async()=>{await loadZXing();const c=document.createElement('canvas');c.width=c.height=60;const x=c.getContext('2d');x.fillRect(0,0,60,60);return await readFrame(x.getImageData(0,0,60,60))===''}""")
    check('el lector de códigos carga', lee)
    # Foto de la tabla nutricional: envase curvo, con la porción antes que los 100 g
    ev("()=>{while(overlayStack.length)closeOverlay(overlayStack.at(-1));switchTab('comida');openFoodForm({barcode:'7801234567890'})}"); P.wait_for_timeout(300)
    P.set_input_files('#inputLabel', os.path.join(AQUI, 'etiqueta.jpg'))
    P.wait_for_function("()=>!/Leyendo/.test(document.getElementById('labelStatus').textContent)", timeout=120000)
    leido = ev("()=>[...['Kcal','P','C','F','Grams'].map((k)=>parseNumberFlexible(document.getElementById('foodForm'+k).value)),ff.basis]")
    check('la foto llena la tabla nutricional', leido == [367, 13.5, 58, 7.2, 40, 'g'], leido); P.screenshot(path=f'{OUT}/ip-etiqueta.png')
    P.set_input_files('#inputLabel', os.path.join(WWW, 'icon-512.png')); P.wait_for_function("()=>!/Leyendo/.test(document.getElementById('labelStatus').textContent)", timeout=120000)
    P.wait_for_function("async()=>(await (await caches.open('lector-1')).keys()).length>=4", timeout=60000) if ev("()=>'serviceWorker' in navigator") else None
    check('si no es una tabla, no inventa', 'no llené nada' in P.inner_text('#labelStatus'), P.inner_text('#labelStatus'))
    ev("()=>closeOverlay('sheetFoodForm')")
    check('sin errores', not err, ' | '.join(err[:3])); err.clear()

    if ev("()=>'serviceWorker' in navigator"):
        ev("()=>navigator.serviceWorker.ready.then(()=>1)"); P.wait_for_timeout(500)
        # Con un entrenamiento abierto no cambia de versión; al cerrarlo y volver a abrir, sí
        for f in ('index.html', 'app.js', 'sw.js'):
            r = os.path.join(app, f); s = open(r).read(); open(r, 'w').write(s.replace(f"VERSION = '{ver}'", "VERSION = '99.0.0'").replace(f'content="{ver}"', 'content="99.0.0"'))
        ev("()=>webReg.update().then(()=>downloaded(webReg))"); P.wait_for_timeout(500); P.reload(); P.wait_for_timeout(1500)
        check('no cambia de versión en pleno entrenamiento', ev("()=>APP_VERSION") == ver and ev("()=>Boolean(session)"), ev("()=>APP_VERSION"))
        ev("()=>closeSession()"); P.wait_for_timeout(300); P.reload(); P.wait_for_timeout(2500)
        check('después se actualiza sola y conserva las rutinas', ev("()=>APP_VERSION") == '99.0.0' and ev("()=>routines.length") == 3, ev("()=>APP_VERSION"))
        srv.shutdown(); srv.server_close()
        P.reload(); P.wait_for_timeout(1500)
        check('abre sin internet y con los datos', ev("()=>typeof switchTab==='function' && routines.length===3 && document.fonts.check('700 20px \"Barlow Condensed\"')"))
        ev("()=>{askOcr();ocr.worker.terminate();ocr=null}")
        r = ev("()=>Promise.race([askOcr().then(()=>'ok',(e)=>e.message),new Promise((r)=>setTimeout(()=>r('sin respuesta'),30000))])")
        check('el lector de etiquetas queda guardado', r == 'ok', [r, ev("async()=>(await (await caches.open('lector-1')).keys()).map((k)=>k.url.split('/').pop())")])
        ev("()=>checkWebUpdate()"); t = ev("()=>document.getElementById('updateStatus').textContent"); check('sin internet lo dice', 'No se pudo' in t, t)
    else: print('--   este motor no trae service worker: se omite sin internet')
    b.close()
shutil.rmtree(raiz)
print('Todo OK' if not fallas else f'{fallas} fallas'); sys.exit(bool(fallas))
