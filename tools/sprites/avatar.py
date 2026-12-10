"""Avatar paper-doll prototype on the 48x72 grid (art/ART_BIBLE.md). Run: py avatar.py <outdir>

Layers are drawn in reserved key colours for skin and hair; the game swaps them for the chosen ramp.
Head is fixed (box x16-31, y3-18) on every build, so hair and hats fit every body.
"""
import sys, os
from PIL import Image
from pixelkit import Canvas, R, hx, ramp

W, H = 48, 72
SKIN_KEY = ramp('00ff10', '40ff50', '80ff90', 'c0ffc8')
HAIR_KEY = ramp('ff00f0', 'ff40f4', 'ff80f8', 'ffc0fc')
INK = '#24151a'

def C():
    return Canvas(W, h=H)

def head(c):
    c.ellipse(14, 9, 18, 14, SKIN_KEY); c.ellipse(29, 9, 33, 14, SKIN_KEY)        # ears
    c.ellipse(16, 3, 31, 18, SKIN_KEY)                                           # head
    for x in (19, 27):                                                            # big eyes, white glint
        c.dots([(x, 10), (x + 1, 10), (x, 11), (x + 1, 11), (x, 12), (x + 1, 12)], INK)
        c.dots([(x + 1, 10)], '#ffffff')
    c.hline(18, 21, 8, SKIN_KEY[0]); c.hline(26, 29, 8, SKIN_KEY[0])            # brows (hair may cover)
    c.dots([(23, 13), (24, 14)], SKIN_KEY[0])                                     # nose
    c.hline(22, 25, 15, SKIN_KEY[0])                                              # mouth

# Build measurements (left side; the right side mirrors at x' = 47 - x). Bodies AND outfits read these,
# so every outfit gets a fitted version per build for free.
BUILDS = {
    'standard': dict(sh=13, waist=17, arm=[(14, 23), (11, 32), (11, 40)], aw=4, hand=(8, 38, 14, 45), leg=(17, 22), neck=21),
    'huge':     dict(sh=9,  waist=14, arm=[(12, 24), (8, 33), (8, 41)],   aw=6, hand=(4, 38, 12, 47), leg=(15, 22), neck=19),
}
M = lambda x: 47 - x

def body(build):
    g, c = BUILDS[build], C()
    for side in (1, -1):
        f = (lambda x: x) if side == 1 else M
        c.line([(f(x), y) for x, y in g['arm']], SKIN_KEY, w=g['aw'])            # arms behind torso
        x0, y0, x1, y1 = g['hand']; c.ellipse(min(f(x0), f(x1)), y0, max(f(x0), f(x1)), y1, SKIN_KEY)
        l0, l1 = sorted((f(g['leg'][0]), f(g['leg'][1])))
        c.rect(l0, 48, l1, 64, SKIN_KEY)                                           # leg
        c.ellipse(l0 - 3 if side == 1 else l0 - 1, 63, l1 + 1 if side == 1 else l1 + 3, 69, SKIN_KEY)  # foot, toes out
    sh, wa = g['sh'], g['waist']
    c.poly([(sh, 22), (M(sh), 22), (M(sh) - 2, 36), (M(wa), 43), (wa, 43), (sh + 2, 36)], SKIN_KEY)  # torso
    c.dots([(20, 29), (21, 30), (27, 29), (26, 30)], SKIN_KEY[0])                 # chest
    if build == 'huge':
        c.vline(23, 33, 40, SKIN_KEY[0])
    c.rect(wa - 1, 42, M(wa) + 1, 49, R['leather'])                               # plain shorts
    c.rect(g['neck'], 17, M(g['neck']), 22, SKIN_KEY, shade=False)               # neck
    head(c)
    return c

def hair_spiky():
    c = C()
    c.ellipse(15, 0, 32, 8, HAIR_KEY)                                            # mass stays above the eyes (rows 10-12)
    for pts in (((14, 8), (12, 2), (18, 4)), ((19, 2), (21, -2), (25, 2)), ((26, 2), (31, -1), (31, 5)), ((31, 4), (36, 6), (32, 10))):
        c.poly(list(pts), HAIR_KEY)
    c.poly([(16, 6), (18, 9), (20, 6), (23, 8), (25, 6), (28, 9), (31, 6), (31, 4), (16, 4)], HAIR_KEY)  # fringe, clears the eyes
    c.vline(15, 8, 13, HAIR_KEY[1]); c.vline(32, 8, 13, HAIR_KEY[1])            # sideburns
    return c

def hat_tricorn():
    c = C()
    c.poly([(10, 8), (16, 1), (24, -1), (31, 1), (37, 8), (31, 6), (24, 5), (16, 6)], R['black'])
    c.hline(12, 35, 7, R['gold'][1]); c.hline(16, 31, 6, R['black'][0])
    c.dots([(23, 2), (24, 2), (23, 3), (24, 3)], R['bone'][2])
    return c

def outfit_deckhand(build):
    g, c = BUILDS[build], C()
    sh, wa = g['sh'], g['waist']
    for side in (1, -1):
        f = (lambda x: x) if side == 1 else M
        l0, l1 = sorted((f(g['leg'][0]), f(g['leg'][1])))
        c.rect(l0 - 1, 47, l1 + 1, 61, R['navy'])                                  # trouser leg
        c.rect(l0 - 2, 58, l1 + 1, 66, R['leather'])                               # boot
        c.ellipse(l0 - 3 if side == 1 else l0 - 1, 62, l1 + 1 if side == 1 else l1 + 3, 69, R['leather'])
        c.hline(l0 - 2, l1 + 1, 58, R['leather'][3])                               # boot cuff
    c.rect(wa - 1, 42, M(wa) + 1, 48, R['navy'])
    c.hline(wa - 1, M(wa) + 1, 43, R['leather'][1]); c.rect(22, 42, 25, 44, R['gold'])  # belt
    c.poly([(sh + 1, 22), (20, 22), (21, 43), (wa, 42), (sh + 2, 36)], R['red'])  # open vest, chest shows
    c.poly([(M(sh) - 1, 22), (27, 22), (26, 43), (M(wa), 42), (M(sh) - 2, 36)], R['red'])
    c.vline(20, 23, 41, R['gold'][1]); c.vline(27, 23, 41, R['gold'][1])          # trim
    return c

LAYERS = {'body_standard': lambda: body('standard'), 'body_huge': lambda: body('huge'),
          'hair_spiky': hair_spiky, 'hat_tricorn': hat_tricorn,
          'outfit_deckhand_standard': lambda: outfit_deckhand('standard'),
          'outfit_deckhand_huge': lambda: outfit_deckhand('huge')}

def swap(im, key, to):
    px = im.load()
    m = {k[:3]: t for k, t in zip(key, to)}
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p[3] and p[:3] in m:
                px[x, y] = m[p[:3]]
    return im

def compose(layers, skin, hair):
    out = Image.new('RGBA', (W, H))
    for im in layers:
        out.alpha_composite(swap(swap(im.copy(), SKIN_KEY, R[skin]), HAIR_KEY, R[hair]))
    return out

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    L = {k: f().image(scale=1) for k, f in LAYERS.items()}
    for k, im in L.items():
        im.save(os.path.join(out, k + '.png'))
    # every layer must be the full canvas: that's what makes alignment free
    assert all(im.size == (W, H) for im in L.values())
    # preview sheet: build-up, then variants, then in-game x3 and close-up x6
    looks = [(['body_standard'], 'skin1', 'hair_dk'),
             (['body_standard', 'outfit_deckhand_standard'], 'skin1', 'hair_dk'),
             (['body_standard', 'outfit_deckhand_standard', 'hair_spiky'], 'skin1', 'hair_dk'),
             (['body_standard', 'outfit_deckhand_standard', 'hair_spiky', 'hat_tricorn'], 'skin1', 'hair_dk'),
             (['body_standard', 'outfit_deckhand_standard', 'hair_spiky'], 'skin3', 'red'),
             (['body_standard', 'outfit_deckhand_standard', 'hair_spiky'], 'skin2', 'gold'),
             (['body_huge', 'outfit_deckhand_huge', 'hair_spiky'], 'skin2', 'hair_br'),
             (['body_huge', 'outfit_deckhand_huge', 'hair_spiky', 'hat_tricorn'], 'skin3', 'hair_gr')]
    sheet = Image.new('RGBA', (len(looks) * (W * 4 + 8) + 8, H * 4 + 16), (94, 200, 225, 255))
    for i, (ls, s, h) in enumerate(looks):
        sheet.alpha_composite(compose([L[k] for k in ls], s, h).resize((W * 4, H * 4), Image.NEAREST), (8 + i * (W * 4 + 8), 8))
    sheet.save(os.path.join(out, '_preview.png'))
    print('layers ->', out)
