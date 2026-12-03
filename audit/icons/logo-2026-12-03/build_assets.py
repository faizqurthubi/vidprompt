import re, math, pathlib
SRC = pathlib.Path('/home/user/vidprompt-logo/src/rute1.svg')
OUT = pathlib.Path('/home/user/vidprompt-logo/out'); OUT.mkdir(exist_ok=True)
s = SRC.read_text(encoding='utf-8')
paths = re.findall(r'<path[^>]* d="([^"]+)"', s)
assert len(paths) == 3

def parse(d):
    """-> list of subpaths; tiap subpath = list of (x,y) hasil sampling Bézier (12 titik/kurva)."""
    toks = re.findall(r'[MLCZ]|-?\d+\.?\d*(?:e-?\d+)?', d); i = 0; cur = None; pts = None; subpaths = []
    def bez(p0, p1, p2, p3, n=24):
        out = []
        for k in range(1, n + 1):
            t = k / n; u = 1 - t
            out.append((u**3*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0], u**3*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
        return out
    while i < len(toks):
        c = toks[i]
        if c == 'M': cur = (float(toks[i+1]), float(toks[i+2])); i += 3; pts = [cur]; subpaths.append(pts)
        elif c == 'L': cur = (float(toks[i+1]), float(toks[i+2])); i += 3; pts.append(cur)
        elif c == 'C':
            p1 = (float(toks[i+1]), float(toks[i+2])); p2 = (float(toks[i+3]), float(toks[i+4])); p3 = (float(toks[i+5]), float(toks[i+6])); i += 7
            pts += bez(cur, p1, p2, p3); cur = p3
        else: i += 1
    return subpaths

def transform(d, k, tx, ty, nd=2):
    """skala seragam k + translasi (tx,ty) pada seluruh angka path; perintah dipertahankan apa adanya."""
    toks = re.findall(r'[MLCZ]|-?\d+\.?\d*(?:e-?\d+)?', d); out = []; i = 0
    while i < len(toks):
        t = toks[i]
        if t in 'MLCZ': out.append(t); i += 1
        else:
            out.append(f'{float(t)*k + tx:.{nd}f}'.rstrip('0').rstrip('.') if abs(float(t)) > 0 else '0'); i += 1
            out.append(f'{float(toks[i])*k + ty:.{nd}f}'.rstrip('0').rstrip('.') if abs(float(toks[i])) > 0 else '0'); i += 1
    # format: perintah + pasangan koordinat
    res = []; i = 0
    while i < len(out):
        if out[i] in 'MLCZ':
            cmd = out[i]; res.append(cmd); i += 1
            n = {'M': 1, 'L': 1, 'C': 3, 'Z': 0}[cmd]
            for _ in range(n):
                res.append(f'{out[i]} {out[i+1]}'); i += 2
        else: i += 1
    return ' '.join(res)

subpaths = [parse(d) for d in paths]
allp = [pt for path in subpaths for sub in path for pt in sub]
xs = [p[0] for p in allp]; ys = [p[1] for p in allp]
minX, maxX, minY, maxY = min(xs), max(xs), min(ys), max(ys)
W, H = maxX - minX, maxY - minY
cx, cy = (minX + maxX) / 2, (minY + maxY) / 2
R = max(math.hypot(p[0] - cx, p[1] - cy) for p in allp)
print(f'bbox x[{minX:.1f},{maxX:.1f}] y[{minY:.1f},{maxY:.1f}] w={W:.1f} h={H:.1f} rasio={W/H:.3f} pusat=({cx:.1f},{cy:.1f}) radius-maks={R:.1f}')

INK = '#0F1010'   # warna asli EPS (6.27%,5.73%,5.05%) ~ hitam; hanya untuk master/pratinjau
# 1) SVG master (bbox rapat, warna asli)
def svg_group(d_list, k=1, tx=0, ty=0, fill=INK, fillrule_attr=True):
    parts = []
    for n, d in enumerate(d_list):
        fr = ' fill-rule="evenodd"' if (fillrule_attr and n == 0) else ''
        parts.append(f'<path{fr} fill="{fill}" d="{transform(d, k, tx, ty, 2)}"/>')
    return '\n'.join(parts)
master = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" width="{W:.0f}" height="{H:.0f}">\n{svg_group(paths, 1, -minX, -minY)}\n</svg>\n'
(OUT / 'VidPrompt-logo-master.svg').write_text(master, encoding='utf-8')

# 2) Android: viewport 108, skala seragam agar titik terjauh = 33 (zona aman 66dp), pusat (54,54)
K = 33.0 / R; TX = 54 - cx * K; TY = 54 - cy * K
print(f'Android: k={K:.5f} -> lebar={W*K:.1f}dp tinggi={H*K:.1f}dp (kanvas 108, zona aman Ø66)')
def vector_xml(name, comment):
    body = []
    for n, d in enumerate(paths):
        ft = ' android:fillType="evenOdd"' if n == 0 else ''
        body.append(f'    <path{ft}\n        android:fillColor="#FFFFFF"\n        android:pathData="{transform(d, K, TX, TY, 2)}" />')
    return f'''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <!-- {comment}
         Sumber: VidPrompt_logo_icon.eps (pemilik, Illustrator 22, 2024-06-30) -> konversi vektor (Ghostscript -> PDF -> SVG).
         BENTUK TIDAK DIUBAH; hanya warna (putih di atas latar accent docs/DESIGN.md #0F5C5A) dan skala seragam
         (titik terjauh 33/108 = zona aman ikon adaptif Ø66dp). viewBox asli 4000pt, rasio 1,114:1. -->
{chr(10).join(body)}
</vector>
'''
(OUT / 'ic_launcher_foreground.xml').write_text(vector_xml('fg', 'Ikon launcher (foreground): logo pemilik – balon bicara + simbol prompt >_.'), encoding='utf-8')
(OUT / 'ic_launcher_monochrome.xml').write_text(vector_xml('mono', 'Monochrome (ikon bertema Android 13+): bentuk sama, sistem mewarnai.'), encoding='utf-8')

# 3) Sidebar (inline, fill mengikuti currentColor; viewBox rapat)
sidebar = f'<svg viewBox="0 0 {W:.0f} {H:.0f}" aria-hidden="true">{svg_group(paths, 1, -minX, -minY, fill=None) if False else ""}</svg>'
side_paths = []
for n, d in enumerate(paths):
    fr = ' fill-rule="evenodd"' if n == 0 else ''
    side_paths.append(f'<path{fr} d="{transform(d, 1, -minX, -minY, 2)}"/>')
sidebar = f'<svg viewBox="0 0 {W:.0f} {H:.0f}" aria-hidden="true">' + ''.join(side_paths) + '</svg>'
(OUT / 'sidebar-logo.svg.frag').write_text(sidebar, encoding='utf-8')

# 4) Favicon: kotak 64, radius 14 (pola lama), logo putih dengan padding 8 -> area 48x48
FK = min(48 / W, 48 / H); FX = (64 - W * FK) / 2 - minX * FK; FY = (64 - H * FK) / 2 - minY * FK
fav_parts = []
for n, d in enumerate(paths):
    fr = ' fill-rule="evenodd"' if n == 0 else ''
    fav_parts.append('<path' + fr + ' fill="#FFFFFF" d="' + transform(d, FK, FX, FY, 2) + '"/>')
fav_paths = ''.join(fav_parts)
fav = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0F5C5A"/>{fav_paths}</svg>'
(OUT / 'favicon.svg').write_text(fav, encoding='utf-8')
from urllib.parse import quote
(OUT / "favicon-datauri.txt").write_text("data:image/svg+xml," + quote(fav, safe=""), encoding="utf-8")
print('selesai:', sorted(p.name for p in OUT.iterdir()))
