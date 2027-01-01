"""Arma candidatos para la lista de productos desde la exportación oficial de Open Food Facts (ODbL).
Uso: python3 scripts/productos.py entrada.csv.gz salida.tsv.gz resumen.json"""
import collections, csv, gzip, json, sys
csv.field_size_limit(10**9)
HISPANOS = {'en:argentina': 'ar', 'en:peru': 'pe', 'en:mexico': 'mx', 'en:colombia': 'co', 'en:uruguay': 'uy', 'en:bolivia': 'bo', 'en:ecuador': 'ec', 'en:paraguay': 'py', 'en:spain': 'es'}
def num(v):
    try: return float(v)
    except (TypeError, ValueError): return None
stats, rows = collections.Counter(), []
with gzip.open(sys.argv[1], 'rt', encoding='utf-8', errors='replace', newline='') as fh:
    for r in csv.DictReader(fh, delimiter='\t', quoting=csv.QUOTE_NONE):
        stats['total'] += 1
        tags = set((r.get('countries_tags') or '').split(','))
        cl = 'en:chile' in tags or (r.get('code') or '').startswith('780') and len(r['code']) == 13
        where = 'cl' if cl else next((v for k, v in HISPANOS.items() if k in tags), 'xx')
        stats[f'{where} todos'] += 1
        name = ' '.join((r.get('product_name') or '').split())
        k, p, c, f = (num(r.get(x)) for x in ('energy-kcal_100g', 'proteins_100g', 'carbohydrates_100g', 'fat_100g'))
        if len(name) < 3 or None in (k, p, c, f): continue
        stats[f'{where} con datos'] += 1
        if not (0 <= k <= 910) or min(p, c, f) < 0 or max(p, c, f) > 100 or p + c + f > 104: continue
        calc = 4 * p + 4 * c + 9 * f
        fib, alc, pol = num(r.get('fiber_100g')) or 0, num(r.get('alcohol_100g')) or 0, num(r.get('polyols_100g')) or 0
        if abs(k - calc) > max(15, k * 0.15) and abs(k - (calc + 5.5 * alc - 2.4 * pol + 2 * fib)) > max(15, k * 0.15): continue
        if k == 0 and not cl and 'beverages' not in (r.get('categories_tags') or ''): continue
        stats[f'{where} coherentes'] += 1
        scans = int(num(r.get('unique_scans_n')) or 0)
        for n in (1, 5, 20, 50, 100):
            if scans >= n: stats[f'{where} escaneos>={n}'] += 1
        if not (cl or (where != 'xx' and scans >= 3) or scans >= 60): continue
        g = lambda v: ('%.1f' % v).rstrip('0').rstrip('.')
        rows.append([r['code'], name[:90], (r.get('brands') or '').split(',')[0].strip()[:40], (r.get('quantity') or '')[:24], g(k), g(p), g(c), g(f), (r.get('serving_size') or '')[:40], r.get('serving_quantity') or '', str(scans), where, (r.get('categories_tags') or '')[-160:], (r.get('last_modified_datetime') or '')[:10], '' if num(r.get('fiber_100g')) is None else g(num(r.get('fiber_100g')))])
rows.sort(key=lambda x: (x[11] != 'cl', -int(x[10])))
with gzip.open(sys.argv[2], 'wt', encoding='utf-8', compresslevel=9) as out:
    for x in rows: out.write('\t'.join(v.replace('\t', ' ') for v in x) + '\n')
stats['guardados'] = len(rows)
json.dump(dict(sorted(stats.items())), open(sys.argv[3], 'w'), ensure_ascii=False, indent=1)
