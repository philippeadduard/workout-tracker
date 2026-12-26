"""Junta capturas en una hoja: python3 -I hoja.py salida.png alto archivo1 archivo2 ..."""
import sys
from PIL import Image
out, h = sys.argv[1], int(sys.argv[2])
ims = [Image.open(f).convert("RGB") for f in sys.argv[3:]]
ims = [i.resize((round(i.width * h / i.height), h), Image.LANCZOS) for i in ims]
W = sum(i.width for i in ims) + 14 * (len(ims) - 1)
o = Image.new("RGB", (W, h), (120, 120, 120)); x = 0
for i in ims: o.paste(i, (x, 0)); x += i.width + 14
o.save(out); print(o.size)
