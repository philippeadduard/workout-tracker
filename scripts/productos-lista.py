"""De los candidatos (scripts/productos.py) a www/productos.js: solo Chile, sin repetidos y con nombres ordenados.
Uso: python3 scripts/productos-lista.py candidatos.tsv.gz www/productos.js
Al final van los suplementos de scripts/suplementos.tsv y los productos de scripts/etiquetas.tsv.
Para sumar solo esos, sin bajar nada: python3 scripts/productos-lista.py www/productos.js www/productos.js"""
import gzip, json, re, sys, unicodedata
fold = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c))
SIZE = re.compile(r'\b(x\s*)?\d+([.,]\d+)?\s*(kg|g|gr|grs|gramos|ml|cc|cl|l|lt|lts|litros?|oz|un|und|unid|unidades)\b\.?', re.I)
CHAIN = {'watts': "Watt's", "watt's": "Watt's", 'lider': 'Líder', 'cuisine and co': 'Cuisine & Co', 'cuisine & co.': 'Cuisine & Co', 'bilzypap': 'Bilz y Pap', 'nestle': 'Nestlé', 'lays': "Lay's", 'wild protein': 'Wild Protein', 'coca cola': 'Coca-Cola', 'loncoleche': 'Lonco Leche', 'en linea': 'Enlinea'}
LOW = {'de', 'del', 'la', 'el', 'los', 'las', 'con', 'y', 'e', 'o', 'a', 'al', 'en', 'sin', 'por', 'para', 'sabor', 'co'}
FOREIGN = re.compile(r"\b(au|aux|des|et|avec|sans|lait|fromage|pain|farine|bio|mit|und|ohne|senza|latte|com|leite|sem|chocolat|noir|beurre|the|with|flavou?red|organic|free|sugar|unsweetened|cheese|chicken)\b", re.I)
def case(t):
    t = re.sub(r'\s*\b(tamaño|formato)\s+(xs|s|m|l|xl|individual|familiar)\b', '', t, flags=re.I).strip() or t
    if sum(len(w) > 3 and w.isupper() for w in t.split()) > 1: t = ' '.join(w.capitalize() if len(w) > 3 and w.isupper() else w for w in t.split())
    if sum(c.isupper() for c in t) < 0.6 * max(1, sum(c.isalpha() for c in t)) and not t.islower(): return t[0].upper() + t[1:]
    w = t.lower().split()
    return ' '.join(x if i and x in LOW else x[:1].upper() + x[1:] if (not i or len(x) > 3) else x for i, x in enumerate(w))
def liquid(*texts): return any(re.search(r'\d\s*(ml|cc|cl|l|lt|lts|litros?)\b', t, re.I) for t in texts)
def amount(t):
    m = re.search(r'(\d+(?:[.,]\d+)?)\s*(kg|g|gr|grs|ml|cc|cl|l|lt|lts|litros?)\b', t, re.I)
    if not m: return 0
    u = m[2].lower(); return float(m[1].replace(',', '.')) * (1000 if u in ('kg', 'l', 'lt', 'lts') or u.startswith('litro') else 10 if u == 'cl' else 1)
n = lambda v: ('%.1f' % v).rstrip('0').rstrip('.')
def fiber(name, k, p, c, f, raw):
    """Fibra por 100 g, o '' si no hay un dato creíble: la app lo muestra como "sin dato", nunca como cero."""
    if raw != '':
        v = round(float(raw), 1); calc = 4 * p + 4 * c + 9 * f
        fits = any(abs(calc + q * v - k) <= max(15, k * 0.15) for q in (0, 2, -2, -4))
        odd = v == 0 and re.search('integral|avena|fibra|salvado|poroto|lenteja|garbanzo|granola|linaza|chia|almendra|nuez|nueces|mani\\b|cacao', fold(name))
        if 0 <= v <= 60 and p + c + f + v <= 106 and fits and not odd: return n(v)
    return '0' if k < 3 or (c == 0 and abs(4 * p + 9 * f - k) <= max(4, k * 0.05)) else ''
out, seen, drop = [], {}, {}
def bad(why): drop[why] = drop.get(why, 0) + 1
ready = sys.argv[1].endswith('.js')   # la lista ya armada: solo se ponen al día los agregados a mano
for line in [] if ready else gzip.open(sys.argv[1], 'rt', encoding='utf-8'):
    code, name, brand, qty, k, p, c, f, serv, sq, scans, where, cats, _, fib = (line.rstrip('\n').split('\t') + [''])[:15]
    if where != 'cl': continue
    if not re.fullmatch(r'\d{8,14}', code): bad('código'); continue
    name = ' '.join(re.sub(r'[|*_"“”®™]+', ' ', SIZE.sub(' ', name.replace('&quot;', '').replace('&amp;', '&'))).split()).strip(' ,.-/()+')
    brand = ' '.join(brand.replace('&quot;', '').replace('&amp;', '&').split())
    brand = CHAIN.get(fold(brand), case(brand) if brand else '')
    if not re.search(r'[a-záéíóúñ]{3}', name, re.I) or re.search(r'[^\x00-\u024f‘’–€·]', name): bad('nombre'); continue
    if not code.startswith('780') and len(FOREIGN.findall(name)) >= 2: bad('otro idioma'); continue
    if not brand and not code.startswith('780'): bad('sin marca'); continue
    name = case(name)[:80].strip()
    if fold(name) == fold(brand) and len(name.split()) == 1: brand = ''
    k, p, c, f = map(float, (k, p, c, f))
    if k == 0 and not liquid(qty, serv) and not re.search('agua|zero|light|sin azucar|te |bebida|sal|stevia|edulcor|endulz', fold(name)): bad('cero sospechoso'); continue
    ml = liquid(qty, serv)
    fib = fiber(name, k, p, c, f, fib)
    portions = []
    try: s = float(sq)
    except ValueError: s = 0
    if 1 < s <= 1000 and not (s == 100 and '100' in serv):
        m = re.match(r'\s*(\d{1,2}|½|1/2)\s*(unidad(?:es)?|galletas?|vasos?|tazas?|rebanadas?|laminas?|láminas?|barras?|barritas?|cucharadas?|cucharaditas?|envases?|potes?|sobres?|cubos?)\b', serv, re.I)
        lab = (m[2].lower() if m[1] == '1' else f'{m[1]} {m[2].lower()}') if m else 'porción'
        portions.append(f'{lab}:{n(s)}')
    pack = amount(qty)
    if 15 <= pack <= (600 if ml else 400) and (not s or pack > s + 1): portions.append(f'envase:{n(pack)}')
    elif ml and not portions: portions.append('vaso:200')
    key = (fold(re.sub(r'[^\w% ]', '', name)), fold(brand), round(k / 6))
    key2 = (' '.join(sorted(set(key[0].split()))), key[1], key[2])
    if key2 in seen:
        o = out[seen[key2]]; o[0] += ',' + code; o[9] += int(scans); o[10] = o[10] or fib
        mine = [x for x in o[8].split(';') if x and x != 'vaso:200']
        sizes = [float(x.rsplit(':', 1)[1]) for x in mine]
        mine += [x for x in portions if x != 'vaso:200' and all(abs(float(x.rsplit(':', 1)[1]) - z) > 5 for z in sizes)]
        if mine: o[8] = ';'.join(mine[:4])
        bad('repetido (se junta)'); continue
    if not code.startswith('78'): scans = int(scans) // 20   # lo popular afuera no lo es acá
    seen[key2] = len(out)
    out.append([code, name, brand, n(k), n(p), n(c), n(f), 'l' if ml else '', ';'.join(portions), int(scans), fib])
out.sort(key=lambda r: -r[9])
# Segunda pasada: el mismo producto con números casi iguales, y "ceros" de algo que sí tiene calorías
brands = {}
for r in out: brands[fold(r[2])] = brands.get(fold(r[2]), 0) + 1
def own(r):
    w = fold(r[1]).split()
    return any(brands.get(' '.join(w[:i]), 0) >= 3 or brands.get('-'.join(w[:i]), 0) >= 3 for i in (1, 2, 3)) or brands.get(fold(r[2]), 0) == 0
groups, keep = {}, []
for r in out:
    key = ' '.join(re.sub(r"[^\w% ]", ' ', fold(r[1])).split()) + ('' if own(r) else '|' + fold(r[2]))
    k = float(r[3]); mates = groups.setdefault(key, [])
    top = max((float(m[3]) for m in mates), default=0)
    if k < 3 and top > 15 and not re.search(r'zero|light|sin|0|diet|free|agua', key): bad('cero de algo con calorías'); continue
    same = next((m for m in mates if abs(float(m[3]) - k) <= max(4, k * 0.08)), None)
    if same: same[0] += ',' + r[0]; same[8] = same[8] or r[8]; same[10] = same[10] or r[10]; bad('casi igual (se junta)'); continue
    mates.append(r); keep.append(r)
out = keep
if ready:
    rows = json.loads(re.search(r'window\.WTProductos = (".*");', open(sys.argv[1], encoding='utf-8').read())[1]).split('\n')
    out = [(x.split('\t') + [''] * 9)[:9] + [0, (x.split('\t') + [''] * 9)[9]] for x in rows]
# Suplementos a mano: valen los de la etiqueta, así que sus códigos salen de los demás
mine = [x.rstrip('\n').split('\t') for x in open(__file__.replace('productos-lista.py', 'suplementos.tsv'), encoding='utf-8') if x.strip() and x[0] != '#']
labels = [x.rstrip('\n').split('\t') for x in open(__file__.replace('productos-lista.py', 'etiquetas.tsv'), encoding='utf-8') if x.strip() and x[0] != '#']
if ready: mine = []   # ya están en la lista, con su fibra
codes = {c for x in mine + labels for c in x[0].split(',')}
for r in out: r[0] = ','.join(c for c in r[0].split(',') if c not in codes)
out = [r for r in out if r[0]]
for code, name, brand, g, *v, _ in mine:
    out.append([code, name, brand, *(n(float(x) * 100 / float(g)) for x in v), '', f'porción:{g}', 0, fiber(name, *(float(x) * 100 / float(g) for x in v), '')])
for code, name, brand, k, p, c, f, fib, ml, portions, _ in labels: out.append([code, name, brand, k, p, c, f, ml, portions, 0, fib, 'e'])
text = '\n'.join('\t'.join(map(str, r[:9] + r[10:])).rstrip('\t') for r in out)
with open(sys.argv[2], 'w', encoding='utf-8') as fh:
    fh.write("""'use strict';

/**
 * Productos envasados que se venden en Chile, los más escaneados primero. No editar a mano: la arma
 * scripts/productos-lista.py desde la exportación de Open Food Facts, más scripts/suplementos.tsv y scripts/etiquetas.tsv.
 * Fuente: © colaboradores de Open Food Facts (https://world.openfoodfacts.org), con licencia ODbL 1.0
 * (https://opendatacommons.org/licenses/odbl/1-0/). Esta lista se comparte con la misma licencia.
 *
 * Una línea por producto, separada por tabulaciones:
 *   códigos, nombre, marca, kcal, proteína, carbohidratos y grasa por 100 g o ml, 'l' si es líquido, porciones, fibra (vacía si no hay dato) y 'e' si los valores son de la etiqueta
 */
window.WTProductos = """ + json.dumps(text, ensure_ascii=False).replace('\\t', '\\t') + ';\n')
print(len(out), 'productos;', sum(r[0].count(',') + 1 for r in out), 'códigos;', drop)
