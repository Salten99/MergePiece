"""Body types for the GandalfHardcore base, made by remapping pixels: rows are added or removed below the neck and
columns are added row by row (a belly, a chest, thicker thighs). The remap is measured once per frame from the BODY
sheet and applied identically to every layer (body, clothes, hair, hats), so every existing item still fits.

A map is stored as an 800x448 PNG per sex and type: for each output pixel, R = source x and G = source y inside the
same 80x64 frame, A = 0 where the output is empty. Applying it is one lookup per pixel (warp() in customizer.html).

Touch-ups: types/<sex>_<type>_touchup.png (every type, Standard included) is drawn over the warped body, before the
skin swap, so paint in the master skin ramp. Magenta #ff00ff pixels erase the body pixel under them (apply_touchup).
The build writes a first pass only when the file is missing (generated for Heavy and Muscular, empty for the rest), so
hand edits are kept. Edit them in editor.html: run tools/sprites/lab_server.py and open /editor.html.

    py body_types.py --build                                                     maps, touch-ups, manifest entry
    py body_types.py <study.png> [frames "r,c;r,c"] [types "Heavy,Muscular"]   study sheet, dressed and undressed
"""
import json, os, sys
import numpy as np
from PIL import Image

GH = os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'vendor', 'gh')
FW, FH = 80, 64
NECK, HIP = 11, 29          # rows below the head top: torso is NECK..HIP-1, legs are HIP and below

def span(a, b, v): return {r: v for r in range(a, b)}
EVEN = (14, 20, 25, 29, 32, 39)     # 6 of the 43 rows (~15%), spread evenly over torso, arms and legs, at the rows
                                    # that differ least from the next one, so adding or removing them shows least
# rows: {row below head top: rows to add (+) or remove (-)}, feet anchored.
# back / front: {row: columns added behind / in front of the body's centre}
# neck, arms, legs: {row: columns added to the neck / to each arm / to each leg, at its middle}
# chest 2 of ~13 columns narrower (~15%), easing in at the shoulders and out at the waist
SLIM_CHEST = dict(back={11: -1, **span(12, 22, -1)}, front={**span(12, 22, -1), 22: -1, 23: -1})
TYPES = {
    'Standard': dict(rows={}),
    'Short':    dict(rows={r: -1 for r in EVEN}, **SLIM_CHEST),
    'Slim':     dict(rows={r: 1 for r in EVEN}, **SLIM_CHEST),
    'Broad':    dict(rows={}, back=span(11, 29, 1), front=span(11, 29, 1),
                     neck={10: 1, 11: 1}, arms=span(16, 29, 1), legs=span(29, 43, 1)),
    'Heavy':    dict(rows={20: -1},                   # torso 1 row shorter than Standard
                     back={12: 1, 13: 1, 14: 1, **span(15, 26, 2), 26: 1, 27: 1, 28: 1},
                     front={11: 1, 12: 1, 13: 2, 14: 2, 15: 2, 16: 3, 17: 3, 18: 3, 19: 4, 20: 4, **span(21, 26, 5),
                            26: 4, 27: 4, 28: 3},
                     neck={9: 1, 10: 2, 11: 2},
                     arms={16: 1, **span(17, 21, 2), **span(21, 29, 1)},
                     legs={**span(29, 34, 2), **span(34, 43, 1)}),
    'Muscular': dict(rows={20: -1},                   # torso 1 row shorter than Standard
                     back={11: 1, **span(12, 17, 2), 17: 1, 18: 1},
                     front={11: 1, **span(12, 17, 2), **span(17, 29, 1)},
                     neck={10: 1, 11: 1},
                     arms={16: 1, 17: 2, 18: 2, 19: 1, 20: 1, 21: 2, 22: 2, **span(23, 29, 1)},   # biceps, forearm
                     legs={29: 1, **span(30, 34, 2), 34: 1, 35: 2, 36: 2, **span(37, 43, 1)}),      # thigh, calf
}

def runs(row):
    """[(start, end)] of filled stretches in a boolean row."""
    d = np.diff(np.concatenate([[0], row.astype(int), [0]]))
    return list(zip(np.where(d == 1)[0], np.where(d == -1)[0]))

def segments(filled, dark):
    """Stretches of a row between outlines: [(start, end)]."""
    return runs(filled & ~dark)

def middle(seg, n):
    """n columns to copy inside a segment: its middle first, then outwards (each copied once while they last)."""
    s, e = seg; m = (s + e - 1) // 2
    order = [m] + [x for d in range(1, e - s) for x in (m + d, m - d) if s <= x < e]
    return [(x, 1) for x in (order * n)[:n]]

def pick_columns(dark, lum, lo, hi, want, W):
    """Columns in [lo, hi], best first, to duplicate: few outline pixels (no thickened lines), light rather than
    shadow (no flat dark bands), near `want`. Each inserted column copies a different one, so the area stretches."""
    cols = sorted(range(max(lo, 0), min(hi, W - 1) + 1), key=lambda x: (dark[:, x].sum(), -round(lum[:, x].mean() / 24), abs(x - want)))
    clean = sorted([x for x in cols if dark[:, x].sum() <= 3], key=lambda x: (-round(lum[:, x].mean() / 24), abs(x - want))) \
        or cols[:1]                                                      # outline columns are never copied:
    return (clean * 8)[:8]                                               # the clean ones are copied twice instead

def upright_map(body, spec):
    """Source map (H, W, 2) of (y, x), -1 = empty, for an upright frame (head on top, facing right)."""
    H, W = body.shape[:2]
    a = body[..., 3] > 0
    ys = np.where(a.any(1))[0]
    src = np.stack(np.mgrid[0:H, 0:W], -1)
    if not len(ys) or not a[ys[0] + NECK + 1:ys[0] + HIP].any(): return src
    t = ys[0]
    torso = a[t + NECK + 1:t + HIP]
    cx = int(round(np.where(torso.any(0))[0].mean()))
    adark = a & (body[..., :3].max(2) < 60)
    dark = adark[t + NECK + 1:t + HIP]
    lum = (body[..., :3].astype(int).sum(2) * a)[t + NECK + 1:t + HIP]
    xb = pick_columns(dark, lum, cx - 5, cx - 1, cx - 2, W)    # behind the centre
    xf = pick_columns(dark, lum, cx, cx + 5, cx + 1, W)        # in front: the belly side, figures face right
    cols = []
    for y in range(H):
        rel, ops = y - t, []
        if NECK <= rel < HIP:
            for xs, n in ((xb, spec.get('back', {}).get(rel, 0)), (xf, spec.get('front', {}).get(rel, 0))):
                ops += [(x, 1 if n > 0 else -1) for x in xs[:abs(n)]]
        segs = segments(a[y], adark[y])
        if spec.get('neck', {}).get(rel) and segs:                   # the widest stretch: the neck itself
            ops += middle(max(segs, key=lambda g: g[1] - g[0]), spec['neck'][rel])
        if spec.get('arms', {}).get(rel) and len(segs) > 1:
            # the torso is the stretch at the body's centre; the outermost stretch on each side of it is an arm
            body_seg = min(segs, key=lambda g: (not g[0] <= cx < g[1], -(g[1] - g[0])))
            for g in (segs[0], segs[-1]):
                if g != body_seg and g[1] - g[0] <= 6: ops += middle(g, spec['arms'][rel])
        if rel >= HIP and spec.get('legs', {}).get(rel):           # the two widest stretches are the legs
            for g in sorted([g for g in segs if g[1] - g[0] >= 2], key=lambda g: g[0] - g[1])[:2]:
                ops += middle(g, spec['legs'][rel])
        idx = list(range(W))
        for x, n in sorted(ops, reverse=True):
            if n > 0: idx[x:x] = [x] * n
            else: del idx[x:x - n]
        left = sum(n for x, n in ops if x < cx)          # what is added behind the centre grows outwards to the left
        idx = idx[left:] if left >= 0 else [-1] * (-left) + idx
        cols.append((idx + [-1] * W)[:W])
    rows = list(range(H))
    for rel in sorted(spec['rows'], reverse=True):
        y, k = t + rel, spec['rows'][rel]
        if y not in rows or not abs(k) <= y < H: continue       # crouched: the row is off the frame
        p = rows.index(y)                                        # edits name original rows, not shifted positions
        if k > 0: rows = rows[k:p + 1] + [y] * k + rows[p + 1:]
        else: rows = [-1] * (-k) + rows[:p] + rows[p - k:]
    out = np.full((H, W, 2), -1)
    for y, r in enumerate(rows):
        if r < 0: continue
        for x, sx in enumerate(cols[r]):
            if sx >= 0: out[y, x] = (r, sx)
    return out

def lying_map(body, spec):
    """Lying frames (head on the left, on the floor): each column thickens upwards by the type's width at that point
    along the body (rows inside the body near the floor are repeated, so whatever is above, a raised arm included,
    moves up as a whole), and the 'rows' edits lengthen or shorten the body with the feet held in place."""
    a = body[..., 3] > 0
    H, W = a.shape
    x0 = np.where(a.any(0))[0][0]                                  # the head end
    floor = np.where(a.any(1))[0][-1]
    dark = a & (body[..., :3].max(2) < 60)
    band = slice(x0 + NECK, x0 + HIP + 8)
    # one row for every column, so stripes across the body stay straight: inside the body, fewest outline pixels
    yfix = min(range(floor - 7, floor - 1), key=lambda y: (-a[y, band].sum() // 3, dark[y, band].sum()))
    src = np.full((H, W, 2), -1)
    for x in range(W):
        rel = x - x0
        n = spec.get('back', {}).get(rel, 0) + spec.get('front', {}).get(rel, 0) if NECK <= rel < HIP else \
            spec.get('legs', {}).get(rel, 0) if rel >= HIP else 0
        ys = np.where(a[:, x])[0]
        idx = list(range(H))
        if n and len(ys):
            low = [r for r in runs(a[:, x]) if r[1] == ys[-1] + 1][0]   # the run resting on the floor
            y0 = yfix if low[0] <= yfix < low[1] else (low[0] + low[1]) // 2
            R = set(range(y0 - abs(n) + 1, y0 + 1))                    # one extra copy (or none) of each of n rows
            if n > 0: idx = [r for y in idx for r in ([y, y] if y in R else [y])][n:]
            else: idx = [-1] * (-n) + [y for y in idx if y not in R]
        for y, sy in enumerate(idx):
            if sy >= 0: src[y, x] = (sy, x)
    cols = list(range(W))
    for rel in sorted(spec['rows'], reverse=True):                 # lengthen: the head end moves left
        x, k = x0 + rel, spec['rows'][rel]
        if x not in cols or not abs(k) <= x < W: continue
        p = cols.index(x)
        if k > 0: cols = cols[k:p + 1] + [x] * k + cols[p + 1:]
        else: cols = [-1] * (-k) + cols[:p] + cols[p - k:]
    out = np.full((H, W, 2), -1)
    for x, c in enumerate(cols):
        if c >= 0: out[:, x] = src[:, c]
    return out

def frame_map(body, spec):
    """Source map (FH, FW, 2) for one body frame: lying frames (much wider than tall) or upright ones."""
    a = body[..., 3] > 0
    if a.any():
        ys, xs = np.where(a.any(1))[0], np.where(a.any(0))[0]
        if xs[-1] - xs[0] > 2 * (ys[-1] - ys[0]): return lying_map(body, spec)
    return upright_map(body, spec)

def sheet_map(body, spec):
    """Source map for a whole sheet, (448, 800, 2) in frame-local coordinates."""
    B = np.array(body.convert('RGBA'))
    out = np.full(B.shape[:2] + (2,), -1)
    for r in range(B.shape[0] // FH):
        for c in range(B.shape[1] // FW):
            out[r*FH:r*FH+FH, c*FW:c*FW+FW] = frame_map(B[r*FH:r*FH+FH, c*FW:c*FW+FW], spec)
    return out

def map_png(m):
    """Encode: R = source x, G = source y (frame-local), B = 0, A = 255 where filled."""
    ok = m[..., 0] >= 0
    im = np.zeros(m.shape[:2] + (4,), np.uint8)
    im[..., 0], im[..., 1], im[..., 3] = np.where(ok, m[..., 1], 0), np.where(ok, m[..., 0], 0), ok * 255
    return Image.fromarray(im)

def warp(layer, m):
    """Apply a sheet map to a layer sheet (PIL in, PIL out)."""
    L = np.array(layer.convert('RGBA'))
    H, W = m.shape[:2]
    gy, gx = np.mgrid[0:H, 0:W]
    ok = m[..., 0] >= 0
    sy = (gy // FH) * FH + np.where(ok, m[..., 0], 0)
    sx = (gx // FW) * FW + np.where(ok, m[..., 1], 0)
    out = L[sy, sx]; out[~ok] = 0
    return Image.fromarray(out)

SKIN0 = ['#fef0e4', '#f3d0c4', '#dea99f', '#b86a6a']          # master skin ramp, light -> dark
rgb = lambda h: tuple(int(h[i:i+2], 16) for i in (1, 3, 5))

def touchup(warped_body, name):
    """Generated first pass of hand touch-ups for one warped body sheet; returns an overlay of only the changed pixels.
    Heavy: a belly fold, the skin row just above the briefs in shade 3, across the front of the belly.
    Muscular: a chest line, shade 3 under the pecs, two rows below the armpits."""
    B = np.array(warped_body.convert('RGBA')).astype(int)
    out = np.zeros_like(B, dtype=np.uint8)
    skin = {rgb(h): i for i, h in enumerate(SKIN0)}
    for r in range(B.shape[0] // FH):
        for c in range(B.shape[1] // FW):
            f = B[r*FH:r*FH+FH, c*FW:c*FW+FW]
            a = f[..., 3] > 0
            ys = np.where(a.any(1))[0]
            if not len(ys) or np.ptp(np.where(a.any(0))[0]) > 2 * np.ptp(ys): continue     # empty or lying
            t = ys[0]
            def paint(y, x, shade):
                if 0 <= y < FH and a[y, x] and skin.get(tuple(f[y, x, :3]), -1) in (0, 1, 2):
                    out[r*FH + y, c*FW + x] = (*rgb(SKIN0[shade]), 255)
            torso = a[t + NECK + 2:t + HIP]
            if not torso.any(): continue
            xs = np.where(torso.any(0))[0]; cx = int(round(xs.mean()))
            if name == 'Heavy':
                for x in range(cx - 2, cx + 6):                    # front of the belly
                    col = f[t + 20:t + HIP + 3, x]
                    brief = [i for i, p in enumerate(col) if p[3] and p[2] > p[0] + 10]      # blue underwear
                    if brief: paint(t + 20 + brief[0] - 1, x, 2)
            elif name == 'Muscular':
                for x in range(cx - 3, cx + 3):
                    paint(t + NECK + 7 + (1 if x in (cx - 1, cx) else 0), x, 2)
    return Image.fromarray(out)

CUT = (255, 0, 255)          # a touch-up pixel in this colour removes the body pixel under it (and shows nothing)

def apply_touchup(warped_body, tu):
    """Body with its touch-up layer: painted pixels cover the body, CUT pixels clear it."""
    out = np.array(warped_body.convert('RGBA')); t = np.array(tu.convert('RGBA'))
    paint = t[..., 3] > 0
    cut = paint & (t[..., 0] == CUT[0]) & (t[..., 1] == CUT[1]) & (t[..., 2] == CUT[2])
    out[paint & ~cut] = t[paint & ~cut]; out[cut] = 0
    return Image.fromarray(out)

def build():
    """Write types/<sex>_<type>.png maps and first-pass touch-ups; add 'body_types' to manifest.json."""
    mf = os.path.join(GH, 'manifest.json')
    M = json.load(open(mf))
    os.makedirs(os.path.join(GH, 'types'), exist_ok=True)
    keep = {f'{s}_{n.lower()}{x}.png' for n in TYPES for s in ('male', 'female') for x in ('', '_touchup')}
    for f in os.listdir(os.path.join(GH, 'types')):                # files of types that no longer exist
        p = os.path.join(GH, 'types', f)
        if f in keep or not os.path.isfile(p): continue
        if f.endswith('_touchup.png'):                               # hand-painted: never delete, park it in types/old/
            os.makedirs(os.path.join(GH, 'types', 'old'), exist_ok=True)
            os.replace(p, os.path.join(GH, 'types', 'old', f))
        else:
            os.remove(p)
    M['body_types'] = []
    for name, spec in TYPES.items():
        entry = {'id': name.lower(), 'name': name, 'touchups': {}}
        for sex in ('male', 'female'):
            body = Image.open(os.path.join(GH, M['body'][sex]))
            m = sheet_map(body, spec)
            if name != 'Standard':                                  # Standard needs no map: it is the source
                entry.setdefault('maps', {})[sex] = f'types/{sex}_{name.lower()}.png'
                map_png(m).save(os.path.join(GH, entry['maps'][sex]))
            rel = f'types/{sex}_{name.lower()}_touchup.png'          # every type gets a touch-up layer to paint on
            if not os.path.exists(os.path.join(GH, rel)):
                (touchup(warp(body, m), name) if name in ('Heavy', 'Muscular') else Image.new('RGBA', body.size)).save(os.path.join(GH, rel))
            entry['touchups'][sex] = rel
        M['body_types'].append(entry)
    import shutil
    for src, dst in (('editor.html', 'editor.html'), ('customizer.html', 'index.html')):   # the lab pages
        shutil.copy(os.path.join(os.path.dirname(__file__), src), os.path.join(GH, dst))
    json.dump(M, open(mf, 'w'), indent=1)
    print('body types', [t['name'] for t in M['body_types']])

if __name__ == '__main__' and sys.argv[1:] == ['--build']:
    build()
elif __name__ == '__main__':
    M = json.load(open(os.path.join(GH, 'manifest.json')))
    P = lambda f: Image.open(os.path.join(GH, f))
    frames = [tuple(map(int, s.split(','))) for s in (sys.argv[2] if len(sys.argv) > 2 else '0,0;1,2').split(';')]
    names = sys.argv[3].split(',') if len(sys.argv) > 3 else list(TYPES)
    looks = []
    for sex, layers in (('male', ['clothing/male/pants.png', 'clothing/male/shirt.png', 'clothing/male/boots.png', M['hair'][3]['files']['male']]),
                        ('female', ['clothing/female/skirt.png', 'clothing/female/corset.png', 'clothing/female/boots.png', M['hair'][12]['files']['female']])):
        body = P(M['body'][sex])
        for name in names:
            m = sheet_map(body, TYPES[name])
            for dressed in (False, True):
                comp = Image.new('RGBA', body.size)
                for l in [body] + ([P(f) for f in layers] if dressed else []): comp.alpha_composite(warp(l, m))
                looks.append(comp)
    b = P(M['body']['male'])
    assert warp(b, sheet_map(b, TYPES['Standard'])).tobytes() == b.convert('RGBA').tobytes()
    S, cols = 3, len(names) * 2
    sheet = Image.new('RGBA', (cols * 64 * S, len(frames) * 2 * 64 * S), (94, 200, 225, 255))
    for fi, (r, c) in enumerate(frames):
        for i, comp in enumerate(looks):
            cell = comp.crop((c * FW + 8, r * FH, c * FW + 72, r * FH + 64)).resize((64 * S, 64 * S), Image.NEAREST)
            sheet.alpha_composite(cell, ((i % cols) * 64 * S, (fi * 2 + i // cols) * 64 * S))
    sheet.save(sys.argv[1]); print(sheet.size, names)
