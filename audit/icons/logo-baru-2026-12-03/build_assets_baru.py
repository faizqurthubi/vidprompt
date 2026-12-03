# Generator aset ikon launcher dari logo_icon_vidprompt_baru.eps (CorelDRAW X7, 408x408pt)
# Pola mengikuti audit/icons/logo-2026-12-03/build_assets.py: transformasi similaritas saja,
# bentuk tidak diubah. Sumber geometri: logo_baru.svg (pdftocairo -svg dari PDF hasil ps2pdf).
import re, math, pathlib

SRC = pathlib.Path('/home/user/vidprompt-logo-baru/src/logo_baru.svg')
OUT = pathlib.Path('/home/user/vidprompt-logo-baru/out'); OUT.mkdir(exist_ok=True)
REPO = pathlib.Path('/home/user/workspace/vidprompt')

s = SRC.read_text(encoding='utf-8')
raw_paths = re.findall(r'<path[^>]*/?>', s)
assert len(raw_paths) == 9, len(raw_paths)

def parse_color(c):
    m = re.match(r'rgb\(([\d.]+)%,([\d.]+)%,([\d.]+)%\)', c.strip())
    if m:
        return '#{:02X}{:02X}{:02X}'.format(*(round(float(x) / 100 * 255) for x in m.groups()))
    return c.strip()

items = []
for tag in raw_paths:
    d = re.search(r' d="([^"]*)"', tag).group(1)
    fill = parse_color(re.search(r'fill:([^;"]*)', tag).group(1))
    fr = 'evenodd' if 'evenodd' in tag else 'nonzero'
    items.append({'d': d, 'fill': fill, 'fr': fr})

def nums(d):
    return [float(x) for x in re.findall(r'-?\d+\.?\d*(?:e-?\d+)?', d)]

def bbox(d):
    n = nums(d); xs = n[0::2]; ys = n[1::2]
    return min(xs), max(xs), min(ys), max(ys)

def sample_points(d, n=12):
    """titik kurva Bézier untuk menghitung radius terjauh (bukan titik kontrol)."""
    toks = re.findall(r'[MLC]|-?\d+\.?\d*(?:e-?\d+)?', d)
    pts = []; i = 0; cur = None
    while i < len(toks):
        c = toks[i]
        if c == 'M':
            cur = (float(toks[i+1]), float(toks[i+2])); pts.append(cur); i += 3
        elif c == 'L':
            cur = (float(toks[i+1]), float(toks[i+2])); pts.append(cur); i += 3
        elif c == 'C':
            p1 = (float(toks[i+1]), float(toks[i+2])); p2 = (float(toks[i+3]), float(toks[i+4])); p3 = (float(toks[i+5]), float(toks[i+6]))
            for k in range(1, n + 1):
                t = k / n; u = 1 - t
                pts.append((u**3*cur[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t**3*p3[0], u**3*cur[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t**3*p3[1]))
            cur = p3; i += 7
        else:
            i += 1
    return pts

def transform(d, k, tx, ty, nd=2):
    """skala seragam k + translasi; perintah M/L/C dipertahankan apa adanya."""
    toks = re.findall(r'[MLC]|-?\d+\.?\d*(?:e-?\d+)?', d)
    out = []; i = 0
    while i < len(toks):
        t = toks[i]
        if t in 'MLC':
            out.append(t); i += 1
        else:
            out.append(f'{float(toks[i])*k + tx:.{nd}f}'.rstrip('0').rstrip('.') or '0'); i += 1
            out.append(f'{float(toks[i])*k + ty:.{nd}f}'.rstrip('0').rstrip('.') or '0'); i += 1
    return ' '.join(out)

# pisahkan latar (bbox ~seluruh artboard) dan karakter
bg_items, char_items = [], []
for it in items:
    x0, x1, y0, y1 = bbox(it['d'])
    if (x1 - x0) > 380 and (y1 - y0) > 380:
        bg_items.append(it)
    else:
        char_items.append(it)
assert len(bg_items) == 1, 'latar harus tepat satu'
print('latar:', bg_items[0]['fill'], '| karakter:', len(char_items), 'path ->', sorted({c['fill'] for c in char_items}))

# 1) master svg: seluruh karya, warna asli, geometri tanpa perubahan (hanya rapikan origin)
allp = [p for it in items for p in sample_points(it['d'])]
xs = [p[0] for p in allp]; ys = [p[1] for p in allp]
minX, maxX, minY, maxY = min(xs), max(xs), min(ys), max(ys)
W, H = maxX - minX, maxY - minY
master = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}">\n'
for it in items:
    master += f'  <path fill-rule="{it["fr"]}" fill="{it["fill"]}" d="{transform(it["d"], 1, -minX, -minY)}"/>\n'
master += '</svg>\n'
(OUT / 'VidPrompt-logo-master-baru.svg').write_text(master, encoding='utf-8')

# 2) android adaptive: kanvas 108, karakter di zona aman (titik terjauh 33 dari pusat 54,54)
cpts = [p for it in char_items for p in sample_points(it['d'])]
cxs = [p[0] for p in cpts]; cys = [p[1] for p in cpts]
cx, cy = (min(cxs) + max(cxs)) / 2, (min(cys) + max(cys)) / 2
R = max(math.hypot(p[0] - cx, p[1] - cy) for p in cpts)
K = 33.0 / R; TX = 54 - cx * K; TY = 54 - cy * K
print(f'karakter bbox x[{min(cxs):.1f},{max(cxs):.1f}] y[{min(cys):.1f},{max(cys):.1f}] rasio={(max(cxs)-min(cxs))/(max(cys)-min(cys)):.3f}')
print(f'android: k={K:.5f} -> {(max(cxs)-min(cxs))*K:.1f}x{(max(cys)-min(cys))*K:.1f} dp pada kanvas 108')

def vector_xml(comment, mono=False):
    body = []
    for it in char_items:
        fr = ' android:fillType="evenOdd"' if it['fr'] == 'evenodd' else ''
        color = '#FFFFFF' if mono else it['fill']
        body.append(f'    <path{fr}\n        android:fillColor="{color}"\n        android:pathData="{transform(it["d"], K, TX, TY)}" />')
    return f'''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <!-- {comment}
         Sumber: logo_icon_vidprompt_baru.eps (pemilik, CorelDRAW X7, 3 Des 2026) -> konversi vektor
         (Ghostscript -> PDF -> SVG). BENTUK TIDAK DIUBAH; hanya skala seragam ke zona aman ikon
         adaptif (titik terjauh 33/108 = Ø66dp) dan penempatan di pusat (54,54). Warna karakter
         dipertahankan apa adanya; latar limau disediakan layer background (ic_launcher_background). -->
{chr(10).join(body)}
</vector>
'''
(OUT / 'ic_launcher_foreground.xml').write_text(vector_xml('Ikon launcher (foreground): karakter balon prompt logo baru.'), encoding='utf-8')
(OUT / 'ic_launcher_monochrome.xml').write_text(vector_xml('Monochrome (ikon bertema Android 13+): siluet karakter, sistem mewarnai.', mono=True), encoding='utf-8')

# 3) sidebar (inline, warna asli karakter, viewBox rapat)
side = f'<svg viewBox="0 0 {W:.0f} {H:.0f}" aria-hidden="true">'
for it in char_items:
    fr = f' fill-rule="{it["fr"]}"' if it['fr'] == 'evenodd' else ''
    side += f'<path{fr} fill="{it["fill"]}" d="{transform(it["d"], 1, -minX, -minY)}"/>'
side += '</svg>'
(OUT / 'sidebar-logo.svg.frag').write_text(side, encoding='utf-8')

# 4) favicon: kotak 64 rx14 latar limau + karakter warna asli area 48
FK = min(48 / (max(cxs) - min(cxs)), 48 / (max(cys) - min(cys)))
FX = (64 - (max(cxs) - min(cxs)) * FK) / 2 - min(cxs) * FK
FY = (64 - (max(cys) - min(cys)) * FK) / 2 - min(cys) * FK
fav = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="{bg_items[0]["fill"]}"/>'
for it in char_items:
    fr = f' fill-rule="{it["fr"]}"' if it['fr'] == 'evenodd' else ''
    fav += f'<path{fr} fill="{it["fill"]}" d="{transform(it["d"], FK, FX, FY)}"/>'
fav += '</svg>'
(OUT / 'favicon.svg').write_text(fav, encoding='utf-8')
from urllib.parse import quote
(OUT / 'favicon-datauri.txt').write_text('data:image/svg+xml,' + quote(fav, safe=''), encoding='utf-8')

print('warna latar:', bg_items[0]['fill'], '| warna karakter:', sorted({c['fill'] for c in char_items}))
print('selesai:', sorted(p.name for p in OUT.iterdir()))
