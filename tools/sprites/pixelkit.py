"""Tiny pixel-art kit: draw shaded shapes on a small grid, auto-outline, export scaled.

Each shape is shaded on its own: pixels whose upper-left neighbour is outside the
shape get the light tone, lower-right gets the dark tone (light from top-left).
"""
from PIL import Image, ImageDraw

OUTLINE = (36, 21, 26, 255)

def hx(s):
    s = s.lstrip('#')
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), 255)

def ramp(*cols):
    return [hx(c) for c in cols]  # dark, mid, light, highlight

R = {
    'wood':   ramp('4a2a1a', '7a4a2a', 'a86a3a', 'd0915a'),
    'dwood':  ramp('2e1a12', '4e2e1e', '6e4428', '8e5c38'),
    'gold':   ramp('7a4a10', 'c08a20', 'f0c040', 'fff0a0'),
    'iron':   ramp('2a303c', '4e5868', '7e8a9a', 'c0c8d0'),
    'cream':  ramp('8a7a5a', 'c8b890', 'ece0c0', 'fffaf0'),
    'red':    ramp('5a1420', 'a02830', 'd04838', 'f08060'),
    'blue':   ramp('1a2a5a', '2a4a9a', '4a7ad0', '90c0f0'),
    'navy':   ramp('121a36', '22305a', '34487e', '5a72a8'),
    'green':  ramp('1a3a20', '2a6a30', '4a9a40', '90d070'),
    'jade':   ramp('0e3a2a', '1a6a4a', '2f9a6a', '8ae0b0'),
    'skin1':  ramp('8a4a30', 'd08a60', 'f0b088', 'ffd8b8'),
    'skin2':  ramp('6a3a22', 'b0704a', 'd89868', 'f0c090'),
    'skin3':  ramp('3e2014', '7a4628', 'a0663e', 'c88a5a'),
    'purple': ramp('3a1a4a', '6a2a8a', '9a50c0', 'd0a0f0'),
    'teal':   ramp('10403a', '1a7a6a', '30b0a0', '90f0e0'),
    'black':  ramp('121216', '24242e', '3c3c4c', '64647c'),
    'paper':  ramp('8a6a40', 'c8a870', 'ead4a4', 'fff4d8'),
    'rope':   ramp('5a4020', '9a7040', 'c8a060', 'ecd090'),
    'bone':   ramp('8a8070', 'c8c0b0', 'eeeae0', 'ffffff'),
    'spice':  ramp('6a2a10', 'b05a20', 'e08a30', 'f8c060'),
    'burlap': ramp('6a5030', 'a08050', 'c8a870', 'e8d0a0'),
    'water':  ramp('1a4a7a', '2a7ab0', '5ab0e0', 'b0e8ff'),
    'glass':  ramp('1a4a3a', '2a7a5a', '4ab088', 'c0ffe0'),
    'hair_dk':ramp('140e0c', '2a1c16', '44302a', '644a3e'),
    'hair_br':ramp('3a2010', '6a4020', '8a5a30', 'b07a48'),
    'hair_gr':ramp('5a5a60', '8a8a92', 'b8b8c0', 'e8e8f0'),
    'leather':ramp('3a2010', '6a3a1c', '8e5428', 'b87a42'),
    'white':  ramp('9aa0b0', 'd8dce4', 'f4f6fa', 'ffffff'),
}

class Canvas:
    """Draw in design coordinates (n x n); pixels land on an out x out grid (redrawn natively, not resampled)."""
    def __init__(self, n=32, out=None, h=None):
        self.design = n
        self.n = out or n          # width
        self.k = self.n / n
        self.h = h or self.n       # height (h is in output pixels; only used unscaled, k == 1)
        self.px = {}  # (x,y) -> rgba

    def _p(self, p):
        return (round(p[0] * self.k), round(p[1] * self.k))

    def _box(self, x0, y0, x1, y1):
        a, b = self._p((x0, y0)), self._p((x1, y1))
        return [a[0], a[1], max(a[0], b[0]), max(a[1], b[1])]

    def _w(self, w):
        return max(1, round(w * self.k))

    def _mask(self, draw_fn):
        m = Image.new('L', (self.n, self.h), 0)
        draw_fn(ImageDraw.Draw(m))
        w = m.load()
        return {(x, y) for y in range(self.h) for x in range(self.n) if w[x, y]}

    def fill(self, mask, rp, shade=True):
        """Paint a mask with a 4-tone ramp, shaded from the top-left."""
        for (x, y) in mask:
            lit = (x - 1, y) not in mask or (x, y - 1) not in mask
            dim = (x + 1, y) not in mask or (x, y + 1) not in mask
            if not shade or (lit and dim):
                c = rp[1]
            elif lit:
                c = rp[2]
            elif dim:
                c = rp[0]
            else:
                c = rp[1]
            self.px[(x, y)] = c
        return mask

    def ellipse(self, x0, y0, x1, y1, rp, shade=True):
        return self.fill(self._mask(lambda d: d.ellipse(self._box(x0, y0, x1, y1), fill=255)), rp, shade)

    def rect(self, x0, y0, x1, y1, rp, shade=True):
        return self.fill(self._mask(lambda d: d.rectangle(self._box(x0, y0, x1, y1), fill=255)), rp, shade)

    def poly(self, pts, rp, shade=True):
        return self.fill(self._mask(lambda d: d.polygon([self._p(p) for p in pts], fill=255)), rp, shade)

    def line(self, pts, rp, w=1, shade=None):
        if shade is None:
            shade = w >= 3
        return self.fill(self._mask(lambda d: d.line([self._p(p) for p in pts], fill=255, width=self._w(w))), rp, shade)

    def dots(self, pts, col):
        col = hx(col) if isinstance(col, str) else col
        for p in pts:
            self.px[self._p(p)] = col

    def hline(self, x0, x1, y, col):
        a, b = self._p((x0, y)), self._p((x1, y))
        col = hx(col) if isinstance(col, str) else col
        for x in range(a[0], b[0] + 1):
            self.px[(x, a[1])] = col

    def vline(self, x, y0, y1, col):
        a, b = self._p((x, y0)), self._p((x, y1))
        col = hx(col) if isinstance(col, str) else col
        for y in range(a[1], b[1] + 1):
            self.px[(a[0], y)] = col

    def erase(self, pts):
        """Erase design-coordinate points. Masks returned by shapes are output coords: use erase_out."""
        for p in pts:
            self.px.pop(self._p(p), None)

    def erase_out(self, pts):
        for p in pts:
            self.px.pop(tuple(p), None)

    def image(self, scale=6, outline=True):
        px = dict(self.px)
        if outline:
            for (x, y) in list(self.px):
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    q = (x + dx, y + dy)
                    if q not in self.px and 0 <= q[0] < self.n and 0 <= q[1] < self.h:
                        px[q] = OUTLINE
        im = Image.new('RGBA', (self.n, self.h), (0, 0, 0, 0))
        for (x, y), c in px.items():
            if 0 <= x < self.n and 0 <= y < self.h:
                im.putpixel((x, y), c)
        return im.resize((self.n * scale, self.h * scale), Image.NEAREST)
