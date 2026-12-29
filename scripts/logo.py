#!/usr/bin/env python3
"""Logo de la app a partir de la figura de `www/bodymap.js`.

Uso: python3 scripts/logo.py            reescribe www/icon* y logo/res
     python3 scripts/logo.py prueba.png  solo una muestra, sin tocar nada
Necesita Playwright, Pillow y Chrome, como las pruebas."""
import os, re, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
FONDO, ROJO, CLARO = '#121417', '#d92f3e', '#f2f4f8'
HEX = '256.0,42.0 441.3,149.0 441.3,363.0 256.0,470.0 70.7,363.0 70.7,149.0'
CLAROS = ['pectoral', 'biceps', 'abdominales', 'deltFront', 'deltLateral']
ESTILO = ('.f .bm-body *,.f .bm-outline *,.f .bm-facet *{fill:#15171a}.f .bm-hair *{fill:#2b3037;stroke:#0b0c0e;stroke-width:1.6}'
          '.f .bm-muscle{fill:#2b3037;stroke:#0b0c0e;stroke-width:1.6}.f .bm-muscle.worked{fill:' + CLARO + '}')
UN_COLOR = ('.f .bm-body *,.f .bm-outline *,.f .bm-facet *,.f .bm-hair *,.f .bm-muscle{fill:#000;stroke:#000;stroke-width:1.6}'
            '.f .bm-muscle.worked{fill:#fff}')


def cabeza(pagina):
    """La mitad de arriba de la figura de frente, ya limpia."""
    svg = pagina.evaluate("""(claros) => {
      const d = document.createElement('div');
      WTBodyMap.render(d, { labels: false, fill: (id) => ({ color: '', opacity: claros.includes(id) ? 1 : 0 }) });
      const g = d.querySelector('svg > g');
      g.querySelectorAll('*').forEach((e) => { e.removeAttribute('style'); e.removeAttribute('data-muscle'); });
      return g.outerHTML;
    }""", CLAROS)
    return re.sub(r'\s*\n\s*', '', svg)


def dibujo(figuras, estilo=ESTILO, rojo=ROJO, fondo=True):
    dentro = ''.join(f'<svg class="f" x="{x}" y="{y}" width="{w}" height="{w}" viewBox="46 0 180 180">{g}</svg>' for g, x, y, w in figuras)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
            + (f'<rect width="512" height="512" fill="{FONDO}"/>' if fondo else '')
            + f'<defs><clipPath id="c"><polygon points="{HEX}"/></clipPath></defs><g clip-path="url(#c)">'
            + f'<rect width="512" height="512" fill="{rojo}"/><style>{estilo}</style>{dentro}</g></svg>')


def foto(pagina, svg, lado, destino, escala=1.0, forma=''):
    """`escala`: cuánto se agranda el dibujo dentro del cuadro. `forma`: recorte del ícono."""
    pagina.set_viewport_size(dict(width=lado, height=lado))
    t = lado * escala
    pagina.set_content(f'<style>body{{margin:0;overflow:hidden}}div{{width:{lado}px;height:{lado}px;overflow:hidden;position:relative;{forma}}}'
                       f'svg.l{{position:absolute;left:{(lado - t) / 2}px;top:{(lado - t) / 2}px;width:{t}px;height:{t}px}}</style>'
                       f'<div>{svg.replace("<svg ", "<svg class=l ", 1)}</div>')
    pagina.screenshot(path=str(destino), omit_background=True)


def main():
    with sync_playwright() as p:
        nav = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'))
        pag = nav.new_page()
        pag.set_content('<p></p>')
        pag.add_script_tag(content='let profile = { sex: "male" };')
        pag.add_script_tag(content=(RAIZ / 'www/bodymap.js').read_text())
        solo = [(cabeza(pag), 56, 92, 400)]
        if len(sys.argv) > 1:
            foto(pag, dibujo(solo), 512, sys.argv[1])
            return
        svg = dibujo(solo)
        (RAIZ / 'www/icon.svg').write_text(svg)
        for n in (180, 192, 512):
            foto(pag, svg, n, RAIZ / f'www/icon-{n}.png')
            Image.open(RAIZ / f'www/icon-{n}.png').convert('RGB').save(RAIZ / f'www/icon-{n}.png', optimize=True)
        libre = dibujo(solo, fondo=False)
        res = RAIZ / 'logo/res'
        for dpi, n in dict(mdpi=48, hdpi=72, xhdpi=96, xxhdpi=144, xxxhdpi=192).items():
            foto(pag, svg, n, res / f'mipmap-{dpi}/ic_launcher.png', forma='border-radius:22%')
            foto(pag, svg, n, res / f'mipmap-{dpi}/ic_launcher_round.png', forma='border-radius:50%')
            foto(pag, libre, n * 9 // 4, res / f'mipmap-{dpi}/ic_launcher_foreground.png', escala=0.681)
        # Ícono temático de Android: un solo color, con la claridad convertida en transparencia
        mono = res / 'mipmap-xxxhdpi/ic_launcher_monochrome.png'
        foto(pag, dibujo(solo, UN_COLOR, '#696969', False), 432, mono, escala=0.681)
        img = Image.open(mono).convert('RGBA')
        alfa = Image.composite(img.convert('L'), Image.new('L', img.size, 0), img.getchannel('A').point(lambda a: 255 if a > 127 else 0))
        Image.merge('RGBA', [Image.new('L', img.size, 255)] * 3 + [alfa]).save(mono, optimize=True)
        foto(pag, libre, 1024, res / 'drawable-nodpi/splash_icon.png', escala=0.681)
        foto(pag, libre, 640, res / 'drawable-xxxhdpi/splash_logo.png', escala=1.133)
        nav.close()


if __name__ == '__main__':
    main()
