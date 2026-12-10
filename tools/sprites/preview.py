"""Contact sheet: each icon large, plus at in-game size cropped to a circle. py preview.py <icondir> <out.png>"""
import sys, os
from PIL import Image, ImageDraw

src, out = sys.argv[1], sys.argv[2]
files = sorted(f for f in os.listdir(src) if f.endswith('.png'))
cols, cell = 8, 160
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGBA', (cols * cell, rows * cell), (34, 30, 44, 255))
d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    im = Image.open(os.path.join(src, f)).convert('RGBA')
    x, y = (i % cols) * cell, (i // cols) * cell
    big = im.resize((96, 96), Image.NEAREST)
    sheet.alpha_composite(big, (x + 4, y + 4))
    small = im.resize((52, 52), Image.LANCZOS)
    tile = Image.new('RGBA', (56, 56), (0, 0, 0, 0))
    ImageDraw.Draw(tile).ellipse([0, 0, 55, 55], fill=(70, 60, 50, 255), outline=(240, 192, 64, 255), width=2)
    m = Image.new('L', (52, 52), 0); ImageDraw.Draw(m).ellipse([0, 0, 51, 51], fill=255)
    tile.paste(small, (2, 2), Image.composite(small, Image.new('RGBA', (52, 52)), m))
    sheet.alpha_composite(tile, (x + 100, y + 20))
    d.text((x + 4, y + 104), f.replace('icon_', '').replace('.png', ''), fill=(230, 220, 200, 255))
sheet.save(out)
