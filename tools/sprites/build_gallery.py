"""Builds gallery/ (index.html + img/) listing every art file the game needs. py build_gallery.py"""
import json, os, shutil
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ASSETS = os.path.join(ROOT, 'MergePiece', 'assets')
GEN = os.path.join(ROOT, 'art', 'generated', 'items')
OUT = os.path.join(ROOT, 'art', 'gallery')
IMG = os.path.join(OUT, 'img')

ICONS = [
    ('crew', 'Crew', ['captain:Captain', 'first_mate:First Mate', 'navigator:Navigator', 'sniper:Sniper', 'chef:Chef',
                      'doctor:Doctor', 'archaeologist:Archaeologist', 'shipwright:Shipwright', 'musician:Musician', 'helmsman:Helmsman']),
    ('treasure', 'Treasure', ['coinage:Coinage', 'gemstones:Gemstones', 'silks:Fine Silks', 'spice:Rare Spice', 'weapons:Antique Weapons',
                              'idols:Sacred Idols', 'musicboxes:Music Boxes', 'trinkets:Curious Trinkets', 'charts:Old Sea Charts', 'ledger_pages:Ledger Pages']),
    ('ship', 'Ship', ['hull:Hull', 'sails:Sails', 'cannons:Cannons', 'wheel:Ship\'s Wheel', 'anchor:Anchor', 'figurehead:Figurehead',
                      'crowsnest:Crow\'s Nest', 'cargohold:Cargo Hold', 'rigging:Rigging', 'ensign:Ensign']),
    ('supplies', 'Supplies', ['rations:Rations', 'medical:Medical Supplies', 'armaments:Armaments', 'repair:Repair Materials',
                              'freshwater:Fresh Water', 'gunpowder:Gunpowder', 'rigging_stock:Rope & Rigging', 'tools:Tools',
                              'canvas:Canvas & Cloth', 'spirits:Spirits & Tobacco']),
]
ICON_SPEC = 'Merge tile icon, 24x24 on the 360x640 grid (shown x3), one per class for all 8 tiers. Cropped to a circle in a 28px tile.'
# The chibi prototype (avatar.py) and the old 240x280 avatar layers were
# replaced by the GandalfHardcore base, which must never be in the gallery.
SECTIONS = [
    ('ship', 'Ship dock', [
        ('ship/dock_background.png', 'Dock background', 'Ship tab scene, 1407x768. The flag is painted onto the main sail in code.'),
        *[(f'ship/part_{k}.png', f'Part: {n}', 'Full 1407x768 overlay with only this part drawn, in place over the dock ship. Shown once installed.')
          for k, n in (('hull', 'Hull'), ('sails', 'Sails'), ('cannons', 'Cannons'), ('wheel', "Ship's Wheel"), ('anchor', 'Anchor'),
                       ('figurehead', 'Figurehead'), ('crowsnest', "Crow's Nest"), ('cargohold', 'Cargo Hold'), ('rigging', 'Rigging'), ('ensign', 'Ensign'))],
    ]),
    ('crew_room', 'Crew quarters', [
        ('crew_room/room_1.png', 'Cramped Bunks', 'Starting room, 16:9. Crew portraits stand at fixed spots.'),
        ('crew_room/room_2.png', 'Modest Quarters', 'Same room renovated, 16:9, furniture where room 1 has it. Unlocks at 20/80 ranks.'),
        ('crew_room/room_3.png', 'Fine Cabin', 'Same layout, nicer. Unlocks at 45/80 ranks.'),
        ('crew_room/room_4.png', "Captain's Hall", 'Same layout, grandest. Unlocks at 70/80 ranks.'),
    ]),
    ('islands', 'Islands', [
        *[(f'islands/island_scene_{i}.png', f'Generic island {i}', 'Landscape scene reused across all seas (e.g. 280x160 or larger, same aspect).') for i in range(1, 7)],
        ('islands/island_scene_boss_shattered_reef.png', 'Boss: Shattered Reef', 'Sea 1 boss island, unique art.'),
        ('islands/island_scene_boss_ashfall_strait.png', 'Boss: Ashfall Strait', 'Sea 2 boss island, unique art.'),
        ('islands/island_scene_boss_drowned_expanse.png', 'Boss: Drowned Expanse', 'Sea 3 boss island, unique art.'),
        ('islands/island_scene_shop.png', 'Trading Post', 'Shared shop island scene.'),
    ]),
    ('world', 'Other screens', [
        ('character/changing_room.png', 'Changing room', 'Character tab backdrop.'),
        ('character/custom_background.png', 'Custom background', 'Character customisation backdrop.'),
        ('environment/shop.png', 'Shop interior', 'Shop tab scene.'),
        ('worldmap/map_background.png', 'World map', 'World map background.'),
        ('worldmap/ocean_monsters_mosaic.png', 'Ocean monsters', 'World map monster art.'),
        ('worldmap/shipsmall.png', 'Map ship marker', 'Player ship on the world map.'),
    ]),
]

def thumb(src, dst, maxw=900):
    im = Image.open(src).convert('RGBA')
    if im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    im.save(dst, optimize=True)
    return im.size

def main():
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(IMG)
    items = []
    for track, label, classes in ICONS:
        for kv in classes:
            k, n = kv.split(':')
            f = f'icon_{track}_{k}.png'
            new, old = os.path.join(GEN, f), os.path.join(ASSETS, 'items', f)
            src = new if os.path.exists(new) else old if os.path.exists(old) else None
            status = 'new' if src == new else 'existing' if src else 'missing'
            it = dict(id=f, sec='icons', grp=label, name=n, status=status, spec=ICON_SPEC, pixel=True)
            if src:
                shutil.copy(src, os.path.join(IMG, f)); it['img'] = 'img/' + f
            if k == 'freshwater':
                it['tiers'] = []
                for t in range(1, 9):
                    tf = f'icon_supplies_freshwater_{t}.png'
                    shutil.copy(os.path.join(ASSETS, 'items', tf), os.path.join(IMG, tf)); it['tiers'].append('img/' + tf)
            items.append(it)
    for sec, label, files in SECTIONS:
        for rel, n, spec in files:
            src = os.path.join(ASSETS, rel)
            placeholder = 'Placeholder' in spec
            it = dict(id=rel.replace('/', '__'), sec=sec, grp=label, name=n, spec=spec, file=rel,
                      status='placeholder' if placeholder else 'existing' if os.path.exists(src) else 'missing',
                      pixel=placeholder)
            if os.path.exists(src):
                dst = rel.replace('/', '__')
                it['w'], it['h'] = Image.open(src).size
                thumb(src, os.path.join(IMG, dst)); it['img'] = 'img/' + dst
            items.append(it)
    tpl = open(os.path.join(os.path.dirname(__file__), 'gallery_template.html'), encoding='utf-8').read()
    data = json.dumps(items, ensure_ascii=False).replace('<', '\\u003c')
    open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(tpl.replace('/*ITEMS*/[]', data))
    from collections import Counter
    print(Counter(i['status'] for i in items), len(os.listdir(IMG)), 'images')

if __name__ == '__main__':
    main()
