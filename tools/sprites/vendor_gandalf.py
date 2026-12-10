"""Pull the GandalfHardcore base model out of 'pixel ref/*.zip' into art/vendor/gh (git-ignored: the licence
forbids redistribution). Keeps one master per hair style (black colourway; the game palette-swaps it) and writes
manifest.json with skin/hair ramps and the layer lists.  py vendor_gandalf.py"""
import io, json, os, re, zipfile
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC, OUT = os.path.join(ROOT, 'pixel ref'), os.path.join(ROOT, 'art', 'vendor', 'gh')
FRAME = (80, 64)                                    # every sheet: 10 cols x 7 rows of 80x64

SKIN = [  # master = tone 1; 4 shades light -> dark, identical for both sexes
    ['#fef0e4', '#f3d0c4', '#dea99f', '#b86a6a'], ['#f4cfa9', '#e9b5a3', '#cc8b7e', '#8e5252'],
    ['#cc8d67', '#b97b67', '#a2675a', '#6a413d'], ['#af6a49', '#9a5c49', '#875548', '#533833'],
    ['#824a4d', '#713d45', '#5b3138', '#422433']]
HAIR = {  # master = black; 4 shades dark -> light
    'black': ['#0a0b08', '#171514', '#232220', '#383633'], 'brown': ['#140b0f', '#2c221d', '#402d20', '#523f2d'],
    'chestnut': ['#211209', '#593b1f', '#865828', '#b57736'], 'red': ['#2c0c0f', '#67191e', '#852820', '#993a20'],
    'blonde': ['#634219', '#a67730', '#c29a44', '#e6c963']}
hx = lambda p: '#%02x%02x%02x' % p[:3]

def pngs(zipname):
    with zipfile.ZipFile(os.path.join(SRC, zipname)) as z:
        for n in z.namelist():
            if n.lower().endswith('.png') and 'RATE' not in n:
                yield n, Image.open(io.BytesIO(z.read(n))).convert('RGBA')

def sex_of(path):
    return 'female' if re.search(r'female', path, re.I) else 'male' if re.search(r'male', path, re.I) else None

def to_black(im):
    """Re-key any stock colourway to the black master ramp so one file serves every colour."""
    m = {}
    for ramp in HAIR.values():
        for a, b in zip(ramp, HAIR['black']):
            m[a] = b
    m['#13131c'] = HAIR['black'][0]                 # pack-1 hair uses the body ink as its outline
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p[3] and hx(p) in m:
                c = m[hx(p)]; px[x, y] = (int(c[1:3], 16), int(c[3:5], 16), int(c[5:], 16), p[3])
    return im

def head_offsets(male, female):
    """Per-frame (dx, dy) that moves the male head onto the female head. Heads are the same shape (~98% overlap);
    frames where an arm crosses the head match badly, so those reuse the row's last good offset (or (0, 1))."""
    import numpy as np
    m, f = (np.array(b.getchannel('A')) > 0 for b in (male, female))
    def head(a):
        ys = np.where(a.any(1))[0]
        if not len(ys): return None
        h = a.copy(); h[ys[0] + 11:] = False; return h
    offs = {}
    for r in range(7):
        last = (0, 1)
        for c in range(10):
            A, B = (head(a[r*64:r*64+64, c*80:c*80+80]) for a in (m, f))
            if A is None or B is None: continue
            def iou(d):
                s = np.roll(np.roll(A, d[1], 0), d[0], 1); return (s & B).sum() / (s | B).sum()
            best = max(((dx, dy) for dx in range(-4, 5) for dy in range(-4, 5)), key=iou)
            if iou(best) >= 0.9: last = best
            offs[(r, c)] = last
    assert offs[(0, 0)] == (0, 1), offs[(0, 0)]          # self-check: idle female head is 1px lower
    return offs

def shift_frames(im, offs, sign):
    out = Image.new('RGBA', im.size)
    for (r, c), (dx, dy) in offs.items():
        fr = im.crop((c*80, r*64, c*80+80, r*64+64))
        cell = Image.new('RGBA', (80, 64)); cell.paste(fr, (sign*dx, sign*dy))
        out.paste(cell, (c*80, r*64))
    return out

def save(im, rel):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True); im.save(p)
    assert im.size == (800, 448), (rel, im.size)
    return rel.replace('\\', '/')

def main():
    man = {'frame': FRAME, 'skin': SKIN, 'hair_colours': HAIR, 'body': {}, 'hair': [],
           'hats': {'male': [], 'female': []}, 'clothing': {'male': [], 'female': []}}
    for n, im in pngs('GandalfHardcore Character Asset Pack.zip'):
        if 'Skin1' in n:
            man['body'][sex_of(n)] = save(im, f'body_{sex_of(n)}.png')
    # hair: dedupe styles by silhouette, keep the black-keyed master, then fit every style to both bodies
    offs = head_offsets(*(Image.open(os.path.join(OUT, man['body'][s])) for s in ('male', 'female')))
    seen, styles = set(), []
    for z in ('GandalfHardcore Character Asset Pack.zip', 'GandalfHardcore 58x Hair.zip'):
        for n, im in pngs(z):
            if '/Male Hair/' in n or '/Female Hair/' in n or '58x Hair' in n:
                sex = sex_of(n.split('/')[-2]) or sex_of(n)
                key = (sex, im.getchannel('A').tobytes())
                if key in seen: continue
                seen.add(key)
                fixed = re.sub(r'\W+', '_', os.path.basename(n)[:-4]).lower() in ('fancy_hair', 'queen_hair', 'shield_maiden_hair')
                styles.append((sex, im if fixed else to_black(im), fixed))   # fixed = multi-colour, not swappable
    man['hair'] = []
    for i, (sex, im, fixed) in enumerate(styles, 1):
        other = 'female' if sex == 'male' else 'male'
        files = {sex: save(im, f'hair/{sex}/hair_{i}.png'),
                 other: save(shift_frames(im, offs, 1 if sex == 'male' else -1), f'hair/{other}/hair_{i}.png')}
        man['hair'].append({'id': f'hair_{i}', 'name': f'Hair {i}', 'files': files, 'swap': not fixed})
    for n, im in pngs('GandalfHardcore 41x Hats.zip'):
        sex = sex_of(n.split('/')[-2])
        name = re.sub(r'\W+', '_', os.path.basename(n)[:-4]).lower()
        man['hats'][sex].append({'id': name, 'file': save(im, f'hats/{sex}/{name}.png')})
    for z in ('GandalfHardcore Character Asset Pack.zip', 'GandalfHardcore 7x Male Clothing.zip', 'GandalfHardcore 43x Female Clothing.zip'):
        for n, im in pngs(z):
            if 'Clothing' not in n: continue
            sex = 'female' if 'Female' in n else 'male'
            name = re.sub(r'\W+', '_', os.path.basename(n)[:-4]).lower()
            if any(c['id'] == name for c in man['clothing'][sex]): continue
            man['clothing'][sex].append({'id': name, 'file': save(im, f'clothing/{sex}/{name}.png')})
    import shutil; shutil.copy(os.path.join(os.path.dirname(__file__), "customizer.html"), os.path.join(OUT, "index.html"))
    with open(os.path.join(OUT, 'manifest.json'), 'w') as f:
        json.dump(man, f, indent=1)
    import body_types; body_types.build()           # body-type maps and touch-ups (adds 'body_types' to the manifest)
    print('hair', len(man['hair']), {k: {s: len(v) for s, v in man[k].items()} for k in ('hats', 'clothing')}, 'bodies', list(man['body']))

if __name__ == '__main__':
    main()
