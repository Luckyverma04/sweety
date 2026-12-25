"""Slot picture: a cosy house on a moonlit lake."""
from kit import *
from props import *
from scenery import *

reset(31)
CAM = (0, -10, 3.0)
MOON = Vector((5.8, 46, 7.7))
sky([(-.2, '#6470bd'), (.0, '#6a74c4'), (.07, '#454f9f'), (.16, '#2a3178'), (.4, '#171c50'), (.9, '#0d1133')],
    ambient='#3c479a', ambient_power=.72,
    glows=[(MOON - Vector(CAM), '#8f9ce6', 45, .85), (MOON - Vector(CAM), '#dfe6ff', 700, .8)], stars=1.0)
haze('#4a55a8', 15, 62, .7)

moon((MOON.x, MOON.y, MOON.z), 1.5)


# ---- far mountains
def range_(y, peaks, col, snow, seed):
    def f(x, yy):
        z = -.6
        for px, h, r in peaks:
            d = math.hypot(x - px, (yy - y) * 1.3) / r
            if d < 1:
                z = max(z, h * (.45 * (1 - d) + .55 * (1 - d) ** 2) - .2)
        return z + .3 * fbm(x * .5, yy * .5, seed) * smooth(.3, 2.5, z)

    def c(x, yy, z):
        line = snow + .7 * fbm(x * 1.2, yy, seed + 3)
        return mix(rgb(col), rgb('#c9d2f6'), smooth(line - .12, line + .12, z))

    heightfield((-28, 28), (y - 9, y + 8), 300, 90, f, c, vcol_mat(.8, .1))


range_(34, [(-13, 7.6, 10), (-3.2, 5.6, 11), (-6.5, 4.6, 6), (4.6, 3.6, 7), (14, 7.0, 12), (10.5, 4.8, 6), (23, 6, 9), (-23, 6, 9)], '#4a4f94', 4.3, 2)
range_(24, [(-12, 3.6, 8), (-6.5, 2.4, 6), (8, 2.6, 7), (13, 3.8, 8), (1, 1.5, 7)], '#333a7a', 9, 5)


# ---- shores
def shore(x, y):
    z = -.5
    # the house's little headland, the two wooded banks, the far bank
    d = math.hypot((x + .35) / 2.7, (y - 3.65) / 1.7) + .16 * fbm(x * .7, y * .7, 4)
    z = max(z, .5 * (1 - smooth(.6, 1.15, d)) * 1.5 - .15)
    side = smooth(4.2, 6.5, abs(x + .5 * fbm(y * .4, 1)) - .12 * min(y, 6))
    z = max(z, -.3 + side * (.75 + .5 * fbm(x * .3, y * .3, 9) + .12 * max(0, abs(x) - 6)))
    far = smooth(12.5, 15.5, y + 1.6 * fbm(x * .25, y * .2, 7))
    z = max(z, -.3 + far * (.65 + .55 * fbm(x * .2, y * .2, 11)))
    return z


def shore_col(x, y, z):
    c = mix(rgb('#2e5670'), rgb('#3f7280'), .5 + 1.5 * fbm(x * .6, y * .6, 1))
    return mix(c, rgb('#7b7fae'), 1 - smooth(.02, .15, z))


heightfield((-22, 22), (-7, 24), 420, 320, shore, shore_col)
obj(mesh_from([(-30, -12, 0), (30, -12, 0), (30, 26, 0), (-30, 26, 0)], [(0, 1, 2, 3)],
              water('#1b2560', rough=.05, ripple=.11, scale=(.9, 3.6)), smooth=False))

house((-.35, 3.5, shore(-.35, 3.5) - .05), 1.0, yaw=-14)

needles = [mat('#1d4a5e'), mat('#25586a'), mat('#163c55')]
wood = mat('#4a3550')


def plant(x, y, h):
    pine((x, y, shore(x, y) - .06), h, pick(needles), wood)


for x, y, h in [(1.55, 4.2, 2.1), (2.25, 3.6, 1.45), (-2.35, 4.4, 1.65), (.9, 4.9, 1.35), (-2.0, 3.3, .85)]:
    plant(x, y, h)
for x, y, h in [(-6.0, .4, 3.4), (-5.0, 1.6, 2.4), (-7.2, 2.4, 3.0), (-6.4, 4.6, 2.2), (6.2, 1.0, 3.6), (5.4, 2.8, 2.3),
                (7.6, 2.6, 2.8), (6.6, 5.4, 2.0), (-5.4, -1.2, 1.8), (5.6, -1.0, 2.0)]:
    plant(x, y, h)
for _ in range(900):
    x, y = rnd(-20, 20), rnd(5, 21)
    if shore(x, y) > .08 and fbm(x * .3, y * .3, 30) > -.15:
        plant(x, y, rnd(.45, 1.1))

# garden round the house
shrub = [mat('#2f6670'), mat('#3c7a78'), mat('#27566a')]
for x, y, r in [(-1.75, 3.0, .32), (-1.35, 2.5, .22), (.95, 2.6, .28), (1.35, 3.0, .36), (-2.3, 3.7, .3)]:
    bush((x, y, shore(x, y) - .05), r, shrub)
rock = mat('#777aa8', .7, bump=.5)
for i in range(46):
    a = i / 46 * math.tau
    x, y = -.35 + 2.55 * math.cos(a) * rnd(.93, 1.05), 3.65 + 1.55 * math.sin(a) * rnd(.93, 1.05)
    stone((x, y, max(shore(x, y), 0) + .0), rnd(.07, .17), rock)
for _ in range(500):
    x, y = rnd(-3, 2.4), rnd(2.0, 5)
    if shore(x, y) > .1:
        tuft((x, y, shore(x, y) - .02), rnd(.08, .16), pick(shrub))

# jetty, lantern, rowing boat
plank = mat('#8a5f72', .7, bump=.3)
for i in range(9):
    box((-.12 + rnd(-.02, .02), 1.6 - i * .29, .17), (.86, .25, .06), plank, rot=(0, 0, rnd(-2, 2)), bevel=.02)
for x in (-.55, .31):
    for y in (1.55, .4, -.7):
        cyl((x, y, .1), .055, .42, wood)
lantern((.31, -.7, .31), .42)
boat((1.05, -.05, .02), 1.15, yaw=64)

# reeds in the foreground corners
reed = mat('#2b4a68')
for cx, cy in [(-3.4, -2.4), (3.7, -2.0), (-4.2, -1.2)]:
    for _ in range(30):
        tuft((cx + rnd(-.6, .6), cy + rnd(-.3, .3), -.05), rnd(.25, .6), reed, n=5, spread=.3)

veil((-9, 13, .45), 18, .9, '#8f9ae0', .45, seed=3, streak=1.2)
veil((9, 14, .55), 18, 1.0, '#8f9ae0', .45, seed=8, streak=1.2)
veil((0, 20, 1.2), 30, 2.2, '#7f8ad6', .4, seed=1, streak=1.2)
chimney = (.16, 3.62, 2.62)
steam(chimney, 1.3, 1.0, '#c3c6ee', .8, .55).scale = (1.9, 1.9, 1)

for p in [(-3.0, 1.6, .7), (-2.6, 2.3, 1.15), (2.6, 1.9, .9), (3.2, 2.7, .55), (-3.4, 3.0, .45), (2.1, .7, .45)]:
    ball(p, .022, mat('#ffe28a', emit=14, haze=False), sub=2)

sun((.55, .25, .6), 1.5, '#b9c6ff', 3)
sun((-.4, -.8, .5), .55, '#7f86e0', 30)

camera(CAM, (0, 8, 1.45), lens=39)
shoot('dinner', 720, 320, 25, samples=110, bloom=.55, bloom_from=.68, vignette=.18, saturation=1.05)
