"""Dónde se cayó el emulador: lee el volcado de crashpad y muestra módulo y pila aproximada."""
import glob, struct, sys
fs = [f for p in ("/tmp/android-runner/emu-crash*/**/*.dmp", "/tmp/**/*.dmp") for f in glob.glob(p, recursive=True)]
print("VOLCADOS", len(set(fs)))
for f in sorted(set(fs))[:2]:
    d = open(f, "rb").read(); n, off = struct.unpack_from("<II", d, 8); S = {}
    for i in range(n):
        t, size, rva = struct.unpack_from("<III", d, off + 12 * i); S[t] = (size, rva)
    mods = []; _, r = S[4]; c, = struct.unpack_from("<I", d, r)
    for i in range(c):
        b = r + 4 + 108 * i; base, size = struct.unpack_from("<QI", d, b); nr, = struct.unpack_from("<I", d, b + 20); ln, = struct.unpack_from("<I", d, nr)
        mods.append((base, base + size, d[nr + 4:nr + 4 + ln].decode("utf-16le", "replace").split("/")[-1]))
    who = lambda a: next((f"{m[2]}+0x{a - m[0]:x}" for m in mods if m[0] <= a < m[1]), None)
    if 6 not in S: print("sin excepción"); continue
    _, r = S[6]; tid, _, code, flags, _, addr = struct.unpack_from("<IIIIQQ", d, r); ctx_size, ctx_rva = struct.unpack_from("<II", d, r + 160)
    rip, = struct.unpack_from("<Q", d, ctx_rva + 0xF8); rsp, = struct.unpack_from("<Q", d, ctx_rva + 0x98)
    print(f"CAIDA señal {code} dirección 0x{addr:x} en {who(rip) or hex(rip)} hilo {tid}")
    _, r = S[3]; c, = struct.unpack_from("<I", d, r)
    for i in range(c):
        b = r + 4 + 48 * i; t, = struct.unpack_from("<I", d, b)
        if t != tid: continue
        start, size, rva = struct.unpack_from("<QII", d, b + 24); k = 0
        for a in range(max(0, rsp - start) & ~7, size - 8, 8):
            v, = struct.unpack_from("<Q", d, rva + a); m = who(v)
            if m: print("PILA", m); k += 1
            if k >= 45: break
