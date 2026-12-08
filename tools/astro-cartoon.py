"""Usage : python tools/astro-cartoon.py <dossier des photos .jpg> <dossier de sortie>
(photos : moon, earth, mars, jupiter, neptune, sun, saturn ; voir assets/img/CREDITS.md ; nécessite numpy et Pillow)

Transforme des photos NASA d'astres en illustrations « cartoon » détourées (PNG transparent).
Lissage + aplats de couleurs (posterisation), ombre franche en croissant, reflet, contour encre
et liseré crème façon autocollant."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw, ImageChops

SRC, OUT = sys.argv[1], sys.argv[2]
INK = (31, 28, 92)
CREAM = (255, 250, 240)
SS = 3  # suréchantillonnage des formes

def lum(a):
    return a[..., 0] * .299 + a[..., 1] * .587 + a[..., 2] * .114

def ellipse_mask(size, cx, cy, rx, ry):
    w, h = size
    m = Image.new('L', (w * SS, h * SS), 0)
    ImageDraw.Draw(m).ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=255)
    return m.resize((w, h), Image.LANCZOS)

def toonify(img, mask, body, colors=8, lines=.2, sat=1.35, down=2.6, palette=None):
    """img RGB, mask L (forme totale), body = (cx, cy, rx, ry) pour l'ombre et le reflet."""
    w, h = img.size
    small = img.resize((max(8, int(w / down)), max(8, int(h / down))), Image.LANCZOS)
    small = small.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MedianFilter(5))
    small = ImageEnhance.Color(small).enhance(sat)
    small = ImageEnhance.Contrast(small).enhance(1.1)
    if palette:
        pal = Image.new('P', (1, 1)); flat = [v for c in palette for v in c]; pal.putpalette(flat + flat[-3:] * (256 - len(palette)))
        q = small.convert('RGB').quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')
    else:
        q = small.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    q = q.filter(ImageFilter.ModeFilter(3))
    q = q.resize((w, h), Image.NEAREST).filter(ImageFilter.ModeFilter(7)).filter(ImageFilter.ModeFilter(7))
    q = q.filter(ImageFilter.SMOOTH_MORE)
    a = np.asarray(q).astype(np.float32)
    e = np.asarray(q.convert('L').filter(ImageFilter.FIND_EDGES)).astype(np.float32)
    e = (e > 26).astype(np.uint8) * 255
    e = np.asarray(Image.fromarray(e).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8))).astype(np.float32) / 255
    inner = np.asarray(mask.filter(ImageFilter.MinFilter(9))).astype(np.float32) / 255
    k = (e * lines * inner)[..., None]
    a = a * (1 - k) + np.array(INK, np.float32) * k
    # ombre franche (croissant en bas à droite) et reflet
    cx, cy, rx, ry = body
    bm = np.asarray(ellipse_mask((w, h), cx, cy, rx, ry)).astype(np.float32) / 255
    lit = np.asarray(ellipse_mask((w, h), cx - rx * .2, cy - ry * .2, rx * 1.02, ry * 1.02)).astype(np.float32) / 255
    shadow = (bm * (1 - lit))[..., None] * .42
    a = a * (1 - shadow) + np.array(INK, np.float32) * shadow
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    hl = Image.new('L', (w * SS, h * SS), 0)
    d = ImageDraw.Draw(hl)
    bx = [(cx - rx * .72) * SS, (cy - ry * .72) * SS, (cx + rx * .72) * SS, (cy + ry * .72) * SS]
    d.arc(bx, 200, 250, fill=200, width=int(max(3, rx * .07) * SS))
    d.ellipse([(cx - rx * .62) * SS, (cy - ry * .66) * SS, (cx - rx * .5) * SS, (cy - ry * .54) * SS], fill=170)
    hl = hl.resize((w, h), Image.LANCZOS)
    out = Image.composite(Image.new('RGB', (w, h), (255, 255, 255)), out, hl)
    return out

def sticker(art, mask, ink=6, border=5):
    """Contour encre + liseré crème autour de la forme, fond transparent."""
    w, h = art.size
    pad = ink + border + 4
    W, H = w + 2 * pad, h + 2 * pad
    m = Image.new('L', (W, H), 0); m.paste(mask, (pad, pad))
    a = Image.new('RGB', (W, H), INK); a.paste(art, (pad, pad))
    m_ink = m.filter(ImageFilter.MaxFilter(2 * ink + 1)).filter(ImageFilter.GaussianBlur(.7))
    m_border = m_ink.filter(ImageFilter.MaxFilter(2 * border + 1)).filter(ImageFilter.GaussianBlur(.7))
    base = Image.new('RGBA', (W, H), CREAM + (0,))
    base.putalpha(m_border)
    inkl = Image.new('RGBA', (W, H), INK + (255,)); inkl.putalpha(m_ink)
    base = Image.alpha_composite(base, inkl)
    body = a.convert('RGBA'); body.putalpha(m)
    return Image.alpha_composite(base, body)

def earth_colors(im):
    """Carte de couleurs : océans bleus, terres ocre/vertes, nuages blancs (d'après la photo Apollo 17)."""
    a = np.asarray(im).astype(np.float32)
    L = lum(a)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    chroma = a.max(-1) - a.min(-1)
    ocean = np.array([38, 96, 205]); deep = np.array([24, 56, 150]); land = np.array([205, 158, 92]); green = np.array([96, 152, 84]); cloud = np.array([250, 251, 255])
    t = np.clip((L - 25) / 90, 0, 1)[..., None]
    out = deep * (1 - t) + ocean * t
    d = r - b
    cand = (L > 40) & (chroma > 18)
    warm = cand & (d > -13) & (L < 200)
    k = max(3, (im.width // 160) | 1)
    wm = Image.fromarray((warm * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MinFilter(k))
    warm = np.asarray(wm) > 127
    out = np.where(warm[..., None], land, out)
    out = np.where((warm & (g > r * .9))[..., None], green, out)
    c = np.clip((L - 135) / 55, 0, 1) * np.clip((60 - chroma) / 40, 0, 1)
    c = c * (1 - warm * .9)  # le désert reste ocre, seuls les vrais nuages le recouvrent
    out = out * (1 - c[..., None]) + cloud * c[..., None]
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))

def round_body(name, thr=25, colors=12, size=400, sat=1.35, down=2.6, palette=None):
    im = Image.open(os.path.join(SRC, name + '.jpg')).convert('RGB')
    L = lum(np.asarray(im).astype(np.float32))
    ys, xs = np.where(L > thr)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    cx, cy, r = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0) / 2
    s = size / (2 * r)
    crop = im.crop((int(cx - r), int(cy - r), int(cx + r), int(cy + r))).resize((size, size), Image.LANCZOS)
    if name == 'earth': crop = earth_colors(crop)
    c = size / 2
    mask = ellipse_mask((size, size), c, c, c - 1, c - 1)
    art = toonify(crop, mask, (c, c, c - 1, c - 1), colors=colors, sat=sat, down=down, palette=palette)
    return sticker(art, mask)

def saturn():
    """Saturne reconstruite à partir des vraies couleurs de la photo Cassini :
    profil des bandes de la planète (par latitude) et profil radial des anneaux."""
    im = Image.open(os.path.join(SRC, 'saturn.jpg')).convert('RGB')
    a = np.asarray(im).astype(np.float32)
    # bandes : colonne éclairée x=770, de y=112 à 528 ; anneaux : rangée y=318, de x=905 (int.) à 1152 (ext.)
    low = a[330:470, 760:781].mean(axis=1)
    low = low.mean(0) + (low - low.mean(0)) * 1.8   # bandes plus contrastées   # hémisphère sud bien éclairé (sous les anneaux)
    band = np.concatenate([low[::-1], low])   # symétrie de part et d'autre de l'équateur
    ringp = a[314:323, 972:1150].mean(axis=0)
    ringp = np.clip(ringp.mean(0) * np.array([1.08, 1.0, .82]) * (ringp.mean(1, keepdims=True) / ringp.mean()), 0, 255)  # teinte sable
    W, H = 640, 300
    cx, cy = W / 2, H / 2 + 4
    prx, pry = 132, 120
    orx, ory, irx = 312, 82, 178
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # planète
    t = np.clip((yy - (cy - pry)) / (2 * pry), 0, 1)
    planet = band[(t * (len(band) - 1)).astype(int)]
    # anneaux : rayon elliptique normalisé
    r = np.sqrt(((xx - cx) / orx) ** 2 + ((yy - cy) / ory) ** 2)
    rin = irx / orx
    u = np.clip((r - rin) / (1 - rin), 0, 1)
    ring = ringp[(u * (len(ringp) - 1)).astype(int)]
    ringm = ((r <= 1) & (r >= rin)).astype(np.float32)
    # assombrir les divisions sombres comme sur la photo (déjà dans le profil), un peu de lumière
    pm = np.asarray(ellipse_mask((W, H), cx, cy, prx, pry)).astype(np.float32) / 255
    ringm_s = np.asarray(Image.fromarray((ringm * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))).astype(np.float32) / 255
    front = ringm_s * (yy > cy)            # moitié avant, passe devant la planète
    back = ringm_s * (yy <= cy) * (1 - pm)  # moitié arrière, cachée par la planète
    img = planet * pm[..., None]
    img = img * (1 - back[..., None]) + ring * back[..., None]
    img = img * (1 - front[..., None]) + ring * front[..., None]
    # ombre portée de la planète sur l'anneau arrière droit (petit croissant sombre)
    m = np.clip(pm + ringm_s, 0, 1)
    art_src = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    mask = Image.fromarray((m * 255).astype(np.uint8))
    art = toonify(art_src, mask, (cx, cy, prx, pry), colors=9, lines=.25, sat=1.45, down=1.6)
    # l'ombre du croissant ne doit pas assombrir l'anneau avant : on recolle l'anneau avant
    ring_t = toonify(art_src, mask, (-999, -999, 1, 1), colors=9, lines=.25, sat=1.45, down=1.6)
    fm = Image.fromarray((np.clip(front, 0, 1) * 255).astype(np.uint8))
    art = Image.composite(ring_t, art, fm)
    return sticker(art, mask, ink=5, border=4)

EARTH_PAL = [(24, 56, 150), (31, 76, 178), (38, 96, 205), (80, 140, 225), (205, 158, 92), (170, 120, 70), (96, 152, 84), (250, 251, 255), (196, 210, 235)]
os.makedirs(OUT, exist_ok=True)
jobs = {
    'moon': lambda: round_body('moon', 30, 6, 360, 1.0),
    'earth': lambda: round_body('earth', 30, 10, 400, 1.0, 1.4, EARTH_PAL),
    'mars': lambda: round_body('mars', 25, 7, 300, 1.5),
    'jupiter': lambda: round_body('jupiter', 25, 8, 400, 1.6),
    'neptune': lambda: round_body('neptune', 25, 6, 300, 1.3),
    'sun': lambda: round_body('sun', 110, 6, 400, 1.35),
    'saturn': saturn,
}
for n, f in jobs.items():
    im = f()
    im = im.quantize(colors=200, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE) if False else im
    im.save(os.path.join(OUT, f'astro-{n}.png'), optimize=True)
    print(n, im.size, os.path.getsize(os.path.join(OUT, f'astro-{n}.png')) // 1024, 'Ko')
