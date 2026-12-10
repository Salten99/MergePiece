"""Proportion study: realistic front-view mannequins at several heights, on the 360x640 grid.
Not final art. py mannequin.py <out.png>"""
import sys
from PIL import Image, ImageDraw
from pixelkit import Canvas, R

def mannequin(H, build='male'):
    u = H / 7.5                                  # one head = 1/7.5 of height
    W = int(H * 0.55) + 4
    cx = W / 2
    c = Canvas(W, h=H + 2)
    sk = R['skin2']
    sh = 1.0 if build == 'male' else 0.85         # half shoulder width, in heads
    hip = 0.8 if build == 'male' else 0.9
    wa = 0.62 if build == 'male' else 0.55
    y = lambda k: round(k * u)
    X = lambda k: round(cx + k * u)
    # arms (behind torso)
    for s in (-1, 1):
        c.line([(X(s * (sh - 0.1)), y(1.45)), (X(s * (sh + 0.12)), y(2.9)), (X(s * (sh + 0.15)), y(4.0))], sk, w=max(2, round(u * 0.38)))
        c.ellipse(X(s * (sh + 0.15)) - round(u * 0.22), y(3.95), X(s * (sh + 0.15)) + round(u * 0.22), y(4.75), sk)
    # legs
    for s in (-1, 1):
        c.poly([(X(s * 0.05), y(3.9)), (X(s * (hip - 0.02)), y(3.9)), (X(s * 0.5), y(5.6)), (X(s * 0.42), y(7.2)),
                (X(s * 0.18), y(7.2)), (X(s * 0.12), y(5.6))], sk)
        c.ellipse(min(X(s * 0.12), X(s * 0.55)), y(7.05), max(X(s * 0.12), X(s * 0.55)), H, sk)
    # torso
    c.poly([(X(-sh), y(1.4)), (X(sh), y(1.4)), (X(wa + 0.1), y(2.6)), (X(wa), y(3.2)), (X(hip), y(3.9)),
            (X(-hip), y(3.9)), (X(-wa), y(3.2)), (X(-wa - 0.1), y(2.6))], sk)
    c.rect(X(-hip), y(3.55), X(hip), y(4.15), R['leather'])     # shorts
    c.rect(X(-0.2), y(0.85), X(0.2), y(1.45), sk, shade=False)  # neck
    c.ellipse(X(-0.36), 0, X(0.36), y(1.0), sk)                 # head
    ey = y(0.5)
    c.dots([(X(-0.16), ey), (X(0.16), ey)], '#24151a')
    return c.image(scale=1)

if __name__ == '__main__':
    heights = [(48, 'GandalfHardcore size'), (64, '64px'), (80, '80px'), (96, '96px')]
    figs = [(mannequin(h), mannequin(h, 'female'), lbl) for h, lbl in heights]
    S = 3                                        # game scale
    panel_w = sum(a.width + b.width + 10 for a, b, _ in figs) + 40
    sheet = Image.new('RGBA', (panel_w * S, (100 + 24) * S), (94, 200, 225, 255))
    d = ImageDraw.Draw(sheet)
    x = 10
    for a, b, lbl in figs:
        for im in (a, b):
            sheet.alpha_composite(im.resize((im.width * S, im.height * S), Image.NEAREST), (x * S, (104 - im.height) * S))
            x += im.width + 2
        d.text(((x - a.width - b.width - 4) * S, 108 * S), lbl, fill=(20, 20, 30, 255))
        x += 8
    # ruler: the 360px-wide game screen at the same scale
    d.rectangle([0, sheet.height - 6, min(sheet.width - 1, 360 * S - 1), sheet.height - 1], fill=(36, 21, 26, 255))
    sheet.save(sys.argv[1])
    print(sheet.size)
