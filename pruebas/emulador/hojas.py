"""Imprime las capturas en el registro como JPEG en base64 (hojas de 4)."""
import base64, glob, io
from PIL import Image
fs = sorted(glob.glob("capturas/*.png"))
for n in range(0, len(fs), 4):
    ims = [Image.open(f).convert("RGB") for f in fs[n:n + 4]]
    h = 1000
    ims = [i.resize((round(i.width * h / i.height), h), Image.LANCZOS) for i in ims]
    o = Image.new("RGB", (sum(i.width for i in ims) + 12 * (len(ims) - 1), h), (120, 120, 120)); x = 0
    for i in ims: o.paste(i, (x, 0)); x += i.width + 12
    b = io.BytesIO(); o.save(b, "JPEG", quality=62)
    t = base64.b64encode(b.getvalue()).decode()
    print("HOJA", n // 4, [f.split("/")[-1] for f in fs[n:n + 4]])
    for k in range(0, len(t), 3000): print(f"IMG{n // 4}|{t[k:k + 3000]}")
