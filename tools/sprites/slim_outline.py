"""Split each pixel of a pixel-art icon into 4 (Scale2x) and cut its 1-pixel
ink outline, now 2 sub-pixels thick, back to 1 sub-pixel. The same step the
web game runs on the crew sprites (splitSlimOutline in js/avatar-data.js).

Run: py tools/sprites/slim_outline.py <in_dir> <out_dir> [--size 24]
Only images exactly --size square are converted (so re-running on its own
output does nothing); the result is twice that size.
"""
import os
import sys
from PIL import Image

OUTLINE_MAX_LUM = 35  # icons.py ink is #24151a, the vendor outline #13131c


def scale2x(im):
    im = im.convert('RGBA')
    w, h = im.size
    p = im.load()
    out = Image.new('RGBA', (w * 2, h * 2))
    o = out.load()
    g = lambda x, y: p[min(max(x, 0), w - 1), min(max(y, 0), h - 1)]
    for y in range(h):
        for x in range(w):
            E, B, D, F, H = p[x, y], g(x, y - 1), g(x - 1, y), g(x + 1, y), g(x, y + 1)
            e0 = e1 = e2 = e3 = E
            if B != H and D != F:
                e0 = D if D == B else E
                e1 = F if B == F else E
                e2 = D if D == H else E
                e3 = F if H == F else E
            o[2 * x, 2 * y], o[2 * x + 1, 2 * y] = e0, e1
            o[2 * x, 2 * y + 1], o[2 * x + 1, 2 * y + 1] = e2, e3
    return out


def is_ink(p):
    return p[3] > 0 and 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2] < OUTLINE_MAX_LUM


def slim(im):
    """Where a run of ink is exactly 2 sub-pixels wide (across x, then y), its
    left/top sub-pixel takes the colour before it (transparent at the edge)."""
    w, h = im.size
    src = im.load()
    out = im.copy()
    o = out.load()
    g = lambda x, y: src[x, y] if 0 <= x < w and 0 <= y < h else (0, 0, 0, 0)
    for y in range(h):
        for x in range(w):
            if not is_ink(src[x, y]):
                continue
            for dx, dy in ((1, 0), (0, 1)):
                before = g(x - dx, y - dy)
                if not is_ink(before) and is_ink(g(x + dx, y + dy)) and not is_ink(g(x + 2 * dx, y + 2 * dy)):
                    o[x, y] = before
                    break
    return out


def main():
    args = sys.argv[1:]
    size = 24
    if '--size' in args:
        i = args.index('--size')
        size = int(args[i + 1])
        del args[i:i + 2]
    src_dir, out_dir = args
    os.makedirs(out_dir, exist_ok=True)
    n = 0
    for name in sorted(os.listdir(src_dir)):
        if not name.lower().endswith('.png'):
            continue
        im = Image.open(os.path.join(src_dir, name))
        if im.size != (size, size):
            continue
        slim(scale2x(im)).save(os.path.join(out_dir, name))
        n += 1
    print(n, 'icons ->', out_dir)


if __name__ == '__main__':
    main()
