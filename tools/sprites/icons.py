"""Merge-deck class icons (one per class, all tiers). Run: py icons.py <outdir>

Designed on a 32-unit grid, drawn natively on the 24x24 art grid (see art/ART_BIBLE.md),
exported at native size. Light from top-left, auto outline.
Subjects stay inside the central circle: the game crops icons round.
"""
import sys, os
from pixelkit import Canvas, R, hx

OUT = 24
C = lambda: Canvas(32, OUT)
DK = '#24151a'  # eye / line ink

# ---------- crew busts ----------
def bust(c, skin, shirt, beard=None):
    c.ellipse(4, 22, 27, 38, R[shirt])            # shoulders
    c.rect(13, 18, 18, 23, R[skin])                # neck
    c.ellipse(10, 7, 21, 20, R[skin])              # head
    c.dots([(10, 13), (21, 13)], R[skin][0])       # ears shadow
    c.dots([(13, 13), (18, 13)], DK)               # eyes
    c.dots([(15, 16), (16, 16)], R[skin][0])       # nose shadow
    c.hline(14, 17, 18, R[skin][0])                # mouth
    if beard:
        c.poly([(10, 14), (12, 19), (15, 21), (16, 21), (19, 19), (21, 14), (19, 17), (12, 17)], R[beard])
        c.hline(14, 17, 18, R[beard][0])

def crew_captain():
    c = C(); bust(c, 'skin2', 'red', beard='hair_dk')
    c.poly([(11, 23), (15, 31), (16, 31), (20, 23), (16, 26), (15, 26)], R['cream'])   # shirt V
    c.dots([(12, 26), (12, 29), (19, 26), (19, 29)], R['gold'][2])                     # buttons
    c.poly([(5, 10), (16, 3), (26, 10), (21, 9), (16, 8), (10, 9)], R['black'])        # tricorn
    c.hline(7, 24, 10, R['gold'][1])
    c.dots([(15, 5), (16, 5), (15, 6), (16, 6)], R['bone'][2])                          # skull badge
    return c

def crew_first_mate():
    c = C(); bust(c, 'skin1', 'white', beard=None)
    for y in (25, 28, 31):
        c.hline(5, 26, y, R['navy'][1])                                                 # stripes
    c.ellipse(9, 5, 22, 13, R['red'])                                                   # bandana
    c.rect(10, 10, 21, 11, R['red'])
    c.poly([(21, 9), (26, 12), (24, 15), (21, 12)], R['red'])                          # knot tail
    c.dots([(13, 7), (17, 8), (15, 10)], R['cream'][2])                                 # polka dots
    c.dots([(12, 16), (13, 17), (18, 17), (19, 16)], R['skin1'][0])                     # stubble
    return c

def crew_navigator():
    c = C(); bust(c, 'skin3', 'navy')
    c.ellipse(9, 4, 22, 11, R['navy']); c.rect(8, 9, 23, 10, R['navy'])                 # cap
    c.rect(9, 10, 22, 10, R['black'])
    c.dots([(15, 6), (16, 6)], R['gold'][2])
    c.ellipse(17, 20, 28, 31, R['gold'])                                                # compass
    c.ellipse(19, 22, 26, 29, R['cream'], shade=False)
    c.dots([(22, 23), (22, 24), (22, 25)], R['red'][1]); c.dots([(23, 26), (23, 27)], R['iron'][1])
    return c

def crew_sniper():
    c = C()
    c.line([(3, 28), (27, 4)], R['dwood'], w=2)                                         # musket behind
    c.line([(20, 11), (27, 4)], R['iron'], w=2)
    bust(c, 'skin2', 'green')
    c.poly([(8, 13), (10, 5), (16, 3), (22, 5), (24, 13), (21, 9), (10, 9)], R['green'])# hood
    c.rect(17, 12, 20, 14, R['black'], shade=False)                                     # eyepatch
    c.line([(10, 11), (17, 13)], R['black'])
    c.dots([(13, 13)], DK)
    return c

def crew_chef():
    c = C(); bust(c, 'skin1', 'white')
    c.rect(11, 8, 20, 10, R['white'])                                                   # toque band
    c.ellipse(9, 1, 22, 9, R['white'])                                                  # puff
    c.poly([(11, 16), (15, 15), (16, 15), (20, 16), (19, 17), (12, 17)], R['hair_br'])  # moustache
    c.poly([(14, 23), (17, 23), (18, 26), (13, 26)], R['red'])                          # neckerchief
    return c

def crew_doctor():
    c = C(); bust(c, 'skin3', 'white')
    c.ellipse(10, 4, 21, 9, R['hair_gr']); c.rect(10, 8, 11, 12, R['hair_gr']); c.rect(20, 8, 21, 12, R['hair_gr'])
    c.dots([(12, 12), (14, 12), (17, 12), (19, 12), (15, 13), (16, 13)], R['gold'][2])  # spectacle rims, eyes show through
    c.dots([(13, 13), (18, 13)], DK)
    c.rect(19, 25, 24, 30, R['white']); c.rect(21, 26, 22, 29, R['red'], shade=False); c.rect(20, 27, 23, 28, R['red'], shade=False)
    return c

def crew_archaeologist():
    c = C(); bust(c, 'skin1', 'burlap')
    c.ellipse(6, 7, 25, 13, R['paper'])                                                 # pith helmet brim
    c.ellipse(9, 2, 22, 11, R['paper'])
    c.hline(9, 22, 9, R['leather'][1])
    c.line([(8, 24), (8, 31)], R['leather'], w=1)                                       # satchel strap
    c.rect(3, 27, 9, 31, R['leather'])
    return c

def crew_shipwright():
    c = C(); bust(c, 'skin2', 'leather', beard='hair_br')
    c.ellipse(10, 6, 21, 11, R['hair_br'])                                              # hair
    c.rect(10, 9, 21, 10, R['iron'], shade=False)                                       # goggles strap
    c.ellipse(11, 7, 15, 11, R['teal']); c.ellipse(16, 7, 20, 11, R['teal'])
    c.line([(20, 30), (27, 21)], R['wood'], w=2)                                        # hammer
    c.rect(23, 18, 29, 21, R['iron'])
    return c

def crew_musician():
    c = C()
    c.line([(4, 30), (12, 19)], R['wood'], w=2)                                         # lute neck
    bust(c, 'skin3', 'purple')
    c.ellipse(1, 24, 11, 33, R['wood']); c.ellipse(4, 26, 7, 29, R['dwood'], shade=False)
    c.ellipse(7, 4, 23, 11, R['purple']); c.rect(9, 9, 22, 10, R['purple'])             # beret
    c.line([(20, 6), (27, 1)], R['gold'], w=2)                                          # feather
    c.dots([(13, 17), (18, 17)], R['skin3'][0]); c.hline(14, 17, 18, R['red'][2])        # smile
    return c

def crew_helmsman():
    c = C()
    c.ellipse(1, 1, 30, 30, R['wood']); c.erase([(x, y) for x in range(32) for y in range(32)
        if (x - 15.5) ** 2 + (y - 15.5) ** 2 < 12.5 ** 2])                               # wheel rim behind
    for (x0, y0) in ((15, 0), (0, 15), (30, 15)):
        c.line([(x0, y0), (15, 15)], R['wood'], w=1)
    bust(c, 'skin2', 'navy', beard='hair_gr')
    c.ellipse(10, 4, 21, 11, R['teal']); c.rect(10, 9, 21, 10, R['teal'])               # knit cap
    c.dots([(15, 3), (16, 3)], R['cream'][2])
    return c

# ---------- treasure ----------
def treasure_coinage():
    c = C()
    for i in range(4):
        c.ellipse(5, 22 - 3 * i, 18, 27 - 3 * i, R['gold'])
    c.ellipse(14, 8, 27, 26, R['gold']); c.ellipse(17, 11, 24, 23, R['gold'], shade=False)
    c.dots([(20, 13), (20, 14), (21, 15), (20, 16), (21, 17), (20, 18), (21, 19), (20, 20)], R['gold'][0])
    c.dots([(16, 11), (6, 13)], R['gold'][3])
    return c

def treasure_gemstones():
    c = C()
    c.poly([(3, 17), (7, 13), (12, 14), (10, 22)], R['blue'])
    c.poly([(21, 14), (26, 13), (29, 18), (24, 23)], R['green'])
    c.poly([(8, 11), (12, 6), (20, 6), (24, 11), (16, 26)], R['red'])
    c.hline(10, 22, 11, R['red'][2])
    if c.k >= 1:  # facet lines only fit on the larger grid
        c.line([(12, 11), (16, 25)], R['red'][0]); c.line([(20, 11), (16, 25)], R['red'][0])
    c.dots([(13, 8), (14, 8), (13, 9)], R['red'][3]); c.dots([(6, 15), (24, 15)], R['bone'][3])
    return c

def treasure_silks():
    c = C()
    c.rect(5, 20, 26, 26, R['purple']); c.hline(5, 26, 23, R['gold'][2])
    c.rect(7, 14, 25, 19, R['teal']); c.hline(7, 25, 16, R['gold'][2])
    c.rect(9, 8, 23, 13, R['red']); c.hline(9, 23, 10, R['gold'][2])
    c.poly([(23, 8), (27, 11), (26, 15), (23, 13)], R['red'])                          # loose fold
    return c

def treasure_spice():
    c = C()
    c.poly([(8, 15), (24, 15), (27, 26), (24, 28), (8, 28), (5, 26)], R['burlap'])
    c.ellipse(8, 9, 24, 18, R['spice'])
    c.dots([(12, 11), (17, 10), (20, 13), (14, 14)], R['red'][1])
    c.hline(8, 24, 18, R['rope'][1])
    c.dots([(11, 22), (19, 24), (15, 25)], R['burlap'][0])
    c.ellipse(23, 21, 29, 26, R['spice'])                                              # spilled pile
    return c

def treasure_weapons():
    c = C()
    for a, b, g in (((7, 25), (25, 6), ((5, 21), (11, 27))), ((25, 25), (7, 6), ((21, 27), (27, 21)))):
        c.line([a, b], R['iron'], w=2)
        c.line([g[0], g[1]], R['gold'], w=2)
        c.dots([(a[0] + (1 if a[0] < 16 else -1) * -2, a[1] + 2)], R['leather'][1])
    c.ellipse(13, 13, 19, 19, R['red'])                                                 # gem at the cross
    return c

def treasure_idols():
    c = C()
    c.rect(7, 26, 25, 29, R['dwood'])
    c.rect(11, 21, 21, 26, R['jade'])                                                    # squat body
    c.ellipse(7, 2, 25, 14, R['jade']); c.rect(7, 8, 25, 22, R['jade'])                  # tall tiki head
    c.hline(8, 24, 9, R['jade'][0])                                                      # carved brow
    c.ellipse(10, 10, 14, 14, R['gold']); c.ellipse(18, 10, 22, 14, R['gold'])          # big eyes
    c.dots([(12, 12), (20, 12)], R['black'][0])
    c.poly([(15, 13), (17, 13), (18, 17), (14, 17)], R['jade'])                          # nose
    c.rect(10, 18, 22, 21, R['black'], shade=False)                                      # grin
    c.hline(11, 21, 19, R['bone'][2])
    c.dots([(15, 4), (16, 4), (15, 5), (16, 5)], R['red'][2])                            # forehead gem
    return c

def treasure_musicboxes():
    c = C()
    c.poly([(7, 16), (24, 16), (27, 7), (10, 7)], R['dwood'])                            # open lid
    c.rect(6, 16, 25, 27, R['wood'])
    c.rect(8, 17, 23, 19, R['gold'], shade=False)                                        # comb
    for x in range(9, 23, 2):
        c.dots([(x, 18)], R['gold'][0])
    c.dots([(6, 16), (25, 16), (6, 27), (25, 27)], R['gold'][2])
    c.rect(14, 22, 17, 24, R['gold'])
    c.vline(27, 1, 6, R['gold'][2]); c.ellipse(24, 5, 27, 8, R['gold'])                 # note
    return c

def treasure_trinkets():
    c = C()
    c.line([(16, 6), (21, 2), (26, 4), (27, 10)], R['gold'], w=1)                        # chain
    c.ellipse(14, 4, 18, 8, R['gold']); c.erase([(16, 6)])
    c.ellipse(7, 8, 25, 26, R['gold'])
    c.ellipse(10, 11, 22, 23, R['cream'], shade=False)
    c.dots([(16, 12), (16, 21), (11, 17), (21, 17)], R['iron'][0])
    c.line([(16, 17), (16, 13)], R['black']); c.line([(16, 17), (19, 19)], R['black'])
    c.dots([(9, 11)], R['gold'][3])
    return c

def treasure_charts():
    c = C()
    c.rect(7, 9, 25, 24, R['paper'])
    c.ellipse(3, 8, 9, 25, R['paper']); c.ellipse(23, 8, 29, 25, R['paper'])
    c.dots([(10, 20), (12, 19), (14, 17), (16, 16), (18, 15)], R['paper'][0])            # dashed route
    c.dots([(19, 12), (21, 14), (21, 12), (19, 14), (20, 13)], R['red'][1])              # X
    c.dots([(11, 12), (12, 12), (12, 13)], R['blue'][1])
    return c

def treasure_ledger_pages():
    c = C()
    c.poly([(3, 12), (16, 14), (29, 12), (29, 27), (16, 29), (3, 27)], R['leather'])
    c.poly([(4, 10), (15, 12), (15, 26), (4, 24)], R['paper'])
    c.poly([(17, 12), (28, 10), (28, 24), (17, 26)], R['paper'])
    for y in (14, 17, 20):
        c.line([(6, y), (13, y + 1)], R['paper'][0]); c.line([(19, y + 1), (26, y)], R['paper'][0])
    c.line([(22, 3), (27, 13)], R['bone'], w=1)                                         # quill
    c.dots([(21, 3), (22, 4), (23, 4)], R['bone'][2])
    return c

# ---------- ship parts ----------
def ship_hull():
    c = C()
    c.poly([(3, 11), (9, 14), (26, 14), (29, 10), (26, 24), (8, 24)], R['wood'])
    for y in (17, 20):
        c.line([(5, y - 1), (27, y - 1)], R['wood'][0])
    c.hline(4, 28, 13, R['gold'][1])
    c.dots([(12, 18), (17, 18), (22, 18)], R['black'][0])
    c.poly([(5, 25), (27, 25), (25, 27), (7, 27)], R['water'])
    return c

def ship_sails():
    c = C()
    c.rect(14, 1, 16, 30, R['wood'])                                                     # mast
    c.poly([(17, 0), (25, 2), (17, 4)], R['red'])                                        # pennant
    import math
    for (y0, y1, x0, x1) in ((5, 15, 4, 27), (18, 27, 7, 24)):
        c.line([(x0 - 1, y0), (x1 + 1, y0)], R['wood'], w=2)                             # yard
        arc = [(round(x0 + (x1 - x0) * t / 8), round(y1 - 2 + 3 * math.sin(math.pi * t / 8))) for t in range(9)]
        c.poly([(x0, y0 + 1), (x1, y0 + 1)] + arc[::-1], R['cream'])                     # sail bellying out
        cx = (x0 + x1) // 2
        c.ellipse(cx - 5, y0 + 3, cx + 5, y1 - 1, R['cream'][2:3] * 4, shade=False)      # lit belly
        c.vline(x0 + 3, y0 + 2, y1 - 1, R['cream'][0]); c.vline(x1 - 3, y0 + 2, y1 - 1, R['cream'][0])
    return c

def ship_cannons():
    c = C()
    c.line([(7, 20), (25, 10)], R['iron'], w=6)
    c.ellipse(23, 7, 29, 14, R['iron']); c.ellipse(25, 9, 27, 12, R['black'], shade=False)
    c.rect(6, 18, 20, 23, R['wood'])
    c.ellipse(5, 21, 11, 27, R['black']); c.ellipse(15, 21, 21, 27, R['black'])
    c.dots([(8, 24), (18, 24)], R['gold'][1])
    c.ellipse(3, 16, 8, 21, R['iron'])                                                   # cascabel
    return c

def ship_wheel():
    c = C()
    import math
    for k in range(8):
        a = k * math.pi / 4
        x, y = 16 + 13.5 * math.cos(a), 16 + 13.5 * math.sin(a)
        c.line([(16, 16), (round(x), round(y))], R['wood'], w=2)
        c.ellipse(round(x) - 1, round(y) - 1, round(x) + 1, round(y) + 1, R['wood'])
    ring = c.ellipse(6, 6, 26, 26, R['wood'])
    k = c.k
    c.erase_out([(x, y) for (x, y) in ring if (x - 16 * k) ** 2 + (y - 16 * k) ** 2 < (7.6 * k) ** 2])
    for k in range(8):
        a = k * math.pi / 4
        c.line([(16, 16), (round(16 + 8 * math.cos(a)), round(16 + 8 * math.sin(a)))], R['wood'], w=2)
    c.ellipse(13, 13, 19, 19, R['gold'])
    return c

def ship_anchor():
    c = C()
    c.ellipse(12, 2, 20, 9, R['iron']); c.erase([(x, y) for x in range(14, 19) for y in range(4, 8)])
    c.rect(14, 8, 17, 25, R['iron'])
    c.rect(9, 10, 22, 12, R['iron'])
    c.line([(6, 18), (8, 23), (12, 26), (16, 27), (20, 26), (24, 23), (26, 18)], R['iron'], w=3)
    c.poly([(3, 19), (7, 14), (9, 20)], R['iron']); c.poly([(29, 19), (25, 14), (23, 20)], R['iron'])
    return c

def ship_figurehead():
    c = C()
    c.ellipse(4, 4, 28, 28, R['spice'])                                                  # mane
    for (x, y) in ((6, 9), (4, 16), (6, 23), (26, 9), (28, 16), (26, 23), (11, 4), (21, 4), (16, 3)):
        c.ellipse(x - 2, y - 2, x + 2, y + 2, R['spice'])
    c.ellipse(9, 9, 23, 26, R['gold'])
    c.dots([(12, 15), (13, 15), (19, 15), (20, 15)], DK)
    c.poly([(14, 19), (18, 19), (16, 22)], R['gold'][0])
    c.hline(13, 19, 24, R['gold'][0])
    c.dots([(11, 12), (12, 11)], R['gold'][3])
    return c

def ship_crowsnest():
    c = C()
    c.rect(15, 2, 17, 30, R['wood'])
    c.poly([(18, 2), (26, 4), (18, 7)], R['red'])
    c.line([(15, 22), (4, 30)], R['rope'], w=1); c.line([(17, 22), (28, 30)], R['rope'], w=1)  # stays
    c.poly([(6, 10), (26, 10), (24, 21), (8, 21)], R['wood'])                            # barrel basket
    for x in (11, 16, 21):
        c.vline(x, 11, 20, R['wood'][0])
    c.hline(6, 26, 10, R['dwood'][3]); c.hline(7, 25, 13, R['iron'][1]); c.hline(8, 24, 19, R['iron'][1])
    c.dots([(11, 8), (12, 8), (11, 9), (12, 9)], R['hair_dk'][2])                        # lookout's head
    c.line([(13, 9), (19, 6)], R['gold'], w=1)                                           # spyglass
    return c

def ship_cargohold():
    c = C()
    c.rect(5, 8, 26, 27, R['wood'])
    c.rect(8, 11, 23, 24, R['wood'][1:2] * 4, shade=False)
    c.line([(8, 11), (23, 24)], R['dwood'], w=2); c.line([(8, 24), (23, 11)], R['dwood'], w=2)
    for p in ((6, 9), (25, 9), (6, 26), (25, 26)):
        c.dots([p], R['iron'][2])
    c.hline(5, 26, 17, R['rope'][2])
    return c

def ship_rigging():
    c = C()
    c.line([(12, 22), (6, 31)], R['rope'], w=2); c.line([(20, 22), (26, 31)], R['rope'], w=2)
    c.ellipse(15, 1, 17, 6, R['iron']); c.erase([(16, 3)])                               # hook eye
    c.rect(15, 6, 16, 9, R['iron'])
    c.ellipse(9, 8, 23, 25, R['wood'])
    c.ellipse(12, 12, 20, 21, R['iron'])
    c.ellipse(15, 15, 17, 18, R['black'], shade=False)
    return c

def ship_ensign():
    c = C()
    c.line([(6, 2), (6, 30)], R['wood'], w=2); c.ellipse(5, 1, 8, 4, R['gold'])
    c.poly([(8, 5), (17, 7), (27, 5), (26, 12), (27, 19), (17, 21), (8, 19)], R['black'])
    c.ellipse(14, 8, 21, 14, R['bone']); c.rect(15, 14, 20, 15, R['bone'], shade=False)
    c.dots([(16, 11), (19, 11)], R['black'][0])
    c.line([(12, 15), (23, 19)], R['bone']); c.line([(12, 19), (23, 15)], R['bone'])
    return c

# ---------- supplies ----------
def supplies_rations():
    c = C()
    c.ellipse(4, 11, 22, 24, R['spice']); c.dots([(9, 14), (13, 13), (17, 14)], R['spice'][3])
    c.poly([(16, 19), (28, 14), (28, 25), (16, 26)], R['gold'])
    c.dots([(21, 20), (25, 18), (24, 23), (19, 23)], R['gold'][0])
    c.rect(3, 25, 13, 28, R['paper'])                                                    # hardtack
    return c

def supplies_medical():
    c = C()
    c.ellipse(4, 15, 15, 26, R['white']); c.ellipse(7, 18, 11, 22, R['cream'], shade=False)
    c.line([(14, 26), (22, 28)], R['white'], w=2)
    c.rect(16, 9, 24, 24, R['glass']); c.rect(17, 14, 23, 23, R['red'])
    c.rect(18, 5, 22, 9, R['glass']); c.rect(18, 3, 22, 5, R['leather'])
    c.dots([(17, 10), (17, 11)], R['glass'][3])
    return c

def supplies_armaments():
    c = C()
    for (x, y) in ((4, 20), (12, 20), (20, 20), (8, 13), (16, 13), (12, 6)):
        c.ellipse(x, y, x + 8, y + 8, R['black'])
        c.dots([(x + 2, y + 2)], R['black'][3])
    return c

def supplies_repair():
    c = C()
    c.poly([(3, 14), (27, 9), (28, 13), (4, 18)], R['wood'])
    c.poly([(4, 19), (28, 15), (29, 19), (5, 23)], R['wood'])
    c.dots([(9, 15), (20, 13), (10, 20), (22, 17)], R['iron'][2])
    for (x, y) in ((8, 26), (14, 27), (20, 25)):
        c.vline(x, y - 2, y, R['iron'][1]); c.hline(x - 1, x + 1, y - 3, R['iron'][2])
    return c

def supplies_gunpowder():
    c = C()
    c.ellipse(7, 8, 25, 28, R['wood'])
    c.rect(9, 9, 23, 27, R['wood'])
    for y in (11, 25):
        c.hline(9, 23, y, R['iron'][1])
    c.ellipse(9, 6, 23, 11, R['dwood'])
    c.ellipse(12, 15, 20, 21, R['black']); c.dots([(15, 17), (16, 17)], R['bone'][2])
    c.line([(16, 7), (19, 3)], R['rope'])
    c.dots([(20, 1), (21, 2), (19, 2), (20, 3)], R['gold'][3]); c.dots([(21, 0), (22, 3)], R['spice'][2])
    return c

def supplies_rigging_stock():
    c = C()
    c.ellipse(3, 8, 29, 28, R['rope'])
    c.ellipse(7, 11, 25, 25, R['rope'])
    c.ellipse(11, 14, 21, 22, R['rope'])
    c.ellipse(14, 16, 18, 20, R['rope'][0:1] * 4, shade=False)
    c.line([(26, 24), (29, 30)], R['rope'], w=2)
    return c

def supplies_tools():
    c = C()
    c.poly([(9, 4), (13, 4), (13, 16), (9, 16)], R['iron'])                              # saw blade
    c.dots([(14, 6), (14, 9), (14, 12), (14, 15)], R['iron'][1])
    c.line([(20, 17), (22, 6)], R['wood'], w=2); c.rect(17, 4, 26, 7, R['iron'])         # hammer
    c.rect(4, 16, 28, 28, R['red'])
    c.hline(4, 28, 19, R['red'][0]); c.rect(13, 21, 19, 23, R['gold'])
    return c

def supplies_canvas():
    c = C()
    c.rect(4, 18, 28, 27, R['cream'])
    c.rect(7, 10, 25, 18, R['cream'])
    c.hline(4, 28, 22, R['cream'][0]); c.hline(7, 25, 14, R['cream'][0])
    c.vline(16, 10, 27, R['rope'][1])
    c.dots([(15, 9), (17, 9), (14, 8), (18, 8)], R['rope'][2])
    return c

def supplies_spirits():
    c = C()
    c.rect(7, 13, 17, 28, R['glass']); c.ellipse(7, 10, 17, 16, R['glass'])
    c.rect(10, 4, 14, 11, R['glass']); c.rect(10, 2, 14, 4, R['leather'])
    c.rect(8, 18, 16, 23, R['paper']); c.dots([(11, 20), (12, 21), (13, 20)], R['red'][1])
    c.dots([(9, 14), (9, 15), (9, 16)], R['glass'][3])
    c.line([(17, 22), (27, 18)], R['dwood'], w=2)                                       # pipe
    c.rect(23, 18, 28, 25, R['leather']); c.dots([(24, 18), (26, 18)], R['spice'][2])
    return c

ICONS = {
    'icon_crew_captain': crew_captain, 'icon_crew_first_mate': crew_first_mate,
    'icon_crew_navigator': crew_navigator, 'icon_crew_sniper': crew_sniper,
    'icon_crew_chef': crew_chef, 'icon_crew_doctor': crew_doctor,
    'icon_crew_archaeologist': crew_archaeologist, 'icon_crew_shipwright': crew_shipwright,
    'icon_crew_musician': crew_musician, 'icon_crew_helmsman': crew_helmsman,
    'icon_treasure_coinage': treasure_coinage, 'icon_treasure_gemstones': treasure_gemstones,
    'icon_treasure_silks': treasure_silks, 'icon_treasure_spice': treasure_spice,
    'icon_treasure_weapons': treasure_weapons, 'icon_treasure_idols': treasure_idols,
    'icon_treasure_musicboxes': treasure_musicboxes, 'icon_treasure_trinkets': treasure_trinkets,
    'icon_treasure_charts': treasure_charts, 'icon_treasure_ledger_pages': treasure_ledger_pages,
    'icon_ship_hull': ship_hull, 'icon_ship_sails': ship_sails, 'icon_ship_cannons': ship_cannons,
    'icon_ship_wheel': ship_wheel, 'icon_ship_anchor': ship_anchor, 'icon_ship_figurehead': ship_figurehead,
    'icon_ship_crowsnest': ship_crowsnest, 'icon_ship_cargohold': ship_cargohold,
    'icon_ship_rigging': ship_rigging, 'icon_ship_ensign': ship_ensign,
    'icon_supplies_rations': supplies_rations, 'icon_supplies_medical': supplies_medical,
    'icon_supplies_armaments': supplies_armaments, 'icon_supplies_repair': supplies_repair,
    'icon_supplies_gunpowder': supplies_gunpowder, 'icon_supplies_rigging_stock': supplies_rigging_stock,
    'icon_supplies_tools': supplies_tools, 'icon_supplies_canvas': supplies_canvas,
    'icon_supplies_spirits': supplies_spirits,
}

if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    only = sys.argv[2:]
    for name, fn in ICONS.items():
        if only and name not in only:
            continue
        fn().image(scale=1).save(os.path.join(out, name + '.png'))
    print(len(ICONS), 'icons ->', out)
