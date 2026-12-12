"""Copy the GandalfHardcore layers (with our body-type maps and touch-ups) into the web game.

    py tools/sprites/game_assets.py

Source: art/vendor/gh (built by vendor_gandalf.py and body_types.py; hand items from the
Hand Items zip are extracted to art/vendor/gh/hand/). Destination: MergePiece/assets/gh/, which is
git-ignored. The licence allows shipping this art inside the game, but never committing or
publishing it, so this folder must stay out of git. Rerun after changing touch-ups or body types.
"""
import io, os, shutil, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(REPO, 'art', 'vendor', 'gh')
DST = os.path.join(REPO, 'MergePiece', 'assets', 'gh')
HAND_ZIP = os.path.join(REPO, 'pixel ref', 'GandalfHardcore 36x Hand Items.zip')


def extract_hand_items():
    """Hand-held items, one 800x448 sheet per item, aligned to the body frames."""
    from PIL import Image
    if not os.path.exists(HAND_ZIP): return
    z = zipfile.ZipFile(HAND_ZIP)
    for n in z.namelist():
        if not n.endswith('.png') or 'RATE' in n: continue
        sex = 'female' if 'Female Hand' in n else 'male'
        out = os.path.join(SRC, 'hand', sex, os.path.basename(n)[:-4].lower().replace(' ', '_') + '.png')
        if os.path.exists(out): continue
        os.makedirs(os.path.dirname(out), exist_ok=True)
        Image.open(io.BytesIO(z.read(n))).convert('RGBA').save(out)


def main():
    extract_hand_items()
    if os.path.exists(DST): shutil.rmtree(DST)
    n = 0
    for d, _, files in os.walk(SRC):
        for f in files:
            if not f.endswith('.png'): continue
            src = os.path.join(d, f)
            out = os.path.join(DST, os.path.relpath(src, SRC))
            os.makedirs(os.path.dirname(out), exist_ok=True)
            shutil.copy2(src, out); n += 1
    print(f'copied {n} PNGs to {DST}')


if __name__ == '__main__':
    main()
