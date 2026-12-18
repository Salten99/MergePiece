"""Export the per-tier progression sprites as merge-tile icons.

Reads  art/prog icons/<folder>/transparent/<name>_<tier>.png  (made from the
progression sheets) and writes icon_<track>_<class>_<tier>.png into both
games' assets/items/. Both games already prefer a tier file over the class
icon on merge tiles, so nothing else is needed to show them.

Each icon is a 200x200 transparent square (like the Fresh Water set) with
the item scaled to fit the middle, so the round tile crop never cuts it.

Run from any folder:  py tools/sprites/export_tier_icons.py
"""
import os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'art', 'prog icons')
OUTS = [os.path.join(ROOT, 'MergePiece', 'assets', 'items'),
        os.path.join(ROOT, 'MergePieceGodot', 'assets', 'items')]
SIZE, FIT = 200, 164   # canvas, and the box the item is scaled into

# art folder -> (track, class key, file prefix inside transparent/)
MAP = {
    'food':            ('supplies', 'rations',    'food'),
    'medicine':        ('supplies', 'medical',    'medicine'),
    'material':        ('supplies', 'tools',      'material'),
    'textile':         ('supplies', 'canvas',     'textile'),
    'weaponry':        ('supplies', 'armaments',  'weaponry'),
    'ship hull':       ('ship',     'hull',       'ship_hull'),
    'gold':            ('treasure', 'coinage',    'gold'),
    'gem':             ('treasure', 'gemstones',  'gem'),
    'idols':           ('treasure', 'idols',      'idols'),
    'sea charts':      ('treasure', 'charts',     'sea_charts'),
    'weapon(aid req)': ('treasure', 'weapons',    'weapon'),
}


def icon(path):
    im = Image.open(path).convert('RGBA')
    im = im.crop(im.getbbox())
    s = FIT / max(im.size)
    w, h = max(1, round(im.width * s)), max(1, round(im.height * s))
    # premultiplied resize so transparent edges don't pick up dark fringes
    im = im.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    out = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    out.alpha_composite(im, ((SIZE - w) // 2, (SIZE - h) // 2))
    return out


def main():
    for folder, (track, key, prefix) in MAP.items():
        for tier in range(1, 9):
            src = os.path.join(SRC, folder, 'transparent', f'{prefix}_{tier}.png')
            if not os.path.exists(src):
                print('missing', src)
                continue
            im = icon(src)
            for out in OUTS:
                im.save(os.path.join(out, f'icon_{track}_{key}_{tier}.png'))
        print(f'{folder:16} -> icon_{track}_{key}_1..8.png')


if __name__ == '__main__':
    main()
