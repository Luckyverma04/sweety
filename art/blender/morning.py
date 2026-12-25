"""Slot picture: golden sunrise, snow peaks, a river in a fresh green valley."""
from kit import *

reset(11)
SUN = Vector((2.6, 36, 7.2)) - Vector((0, -10, 2.1))
sky([(-.2, '#ffd9a8'), (.02, '#ffdca6'), (.09, '#ffd2a8'), (.15, '#d9d3d2'), (.23, '#9cc6e0'), (.6, '#5f9fd0')],
    ambient='#a9c4de', ambient_power=.62,
    glows=[(SUN, '#ffd27a', 60, .95), (SUN, '#fff3cf', 500, .9)])
haze('#f6cfae', 14, 60, .62)

CAM = (0, -10, 3.3)


def river_x(y):
    return 1.3 * math.sin(y * .33 + .9) + .25 * math.sin(y * .9) - .3


def ground(x, y):
    d = abs(x - river_x(y))
    wide = .8 + max(0, 7 - y) * .14
    z = .30 + .16 * fbm(x * .22, y * .22) + .06 * fbm(x, y, 3)
    z += smooth(2.0, 9.0, abs(x)) * (.7 + .9 * fbm(x * .16 + 5, y * .2)) * smooth(-4, 6, y)
    z += smooth(9, 20, y) * max(0, fbm(x * .13, y * .13, 8)) * 1.5 * smooth(.5, 3, d)
    return z - (z + .25) * (1 - smooth(wide * .45, wide * 1.35, d))


def ground_col(x, y, z):
    c = mix(rgb('#4f9a63'), rgb('#9cc765'), .5 + 1.3 * fbm(x * .35, y * .35, 1))
    c = mix(c, rgb('#2f7c5b'), 1.2 * fbm(x * .2, y * .2, 6))
    c = mix(c, rgb('#d9c083'), 1 - smooth(.0, .07, z))
    return c


heightfield((-22, 22), (-9, 30), 340, 300, ground, ground_col)
obj(mesh_from([(-25, -10, 0), (25, -10, 0), (25, 32, 0), (-25, 32, 0)], [(0, 1, 2, 3)],
              water('#4f8fa3', rough=.04, ripple=.12, scale=(1.0, 4.0)), smooth=False))

# snow mountains
PEAKS = [(-5.0, 31, 9.4, 8.5), (-10.5, 34, 7.6, 8), (8.4, 33, 9.0, 8.5), (14.5, 31, 6.8, 7),
         (1.6, 41, 6.4, 9), (-17, 29, 6.0, 7), (20, 36, 8, 8)]


def mountain(x, y):
    wx = x + 1.1 * fbm(x * .22, y * .22, 2)
    wy = y + 1.1 * fbm(x * .22, y * .22, 9)
    z = -1.0
    for px, py, h, r in PEAKS:
        d = math.hypot(wx - px, wy - py) / r
        if d < 1:
            z = max(z, h * (.45 * (1 - d) + .55 * (1 - d) ** 2.3) * 1.04 - .3)
    ridge = 1 - abs(fbm(x * .45, y * .45, 4, 3)) * 2
    return z + (ridge - .6) * .55 * smooth(.5, 4, z) + .07 * fbm(x * 2, y * 2)


def mountain_col(x, y, z):
    rock = mix(rgb('#5f78a8'), rgb('#8a7fa8'), .5 + 1.5 * fbm(x * .5, y * .5, 1))
    rock = mix(rgb('#487a62'), rock, smooth(1.2, 3.4, z + .8 * fbm(x, y)))
    line = 4.6 + 1.5 * fbm(x * 1.1, y * .5, 12) + .5 * fbm(x * 3, y * 3)
    return mix(rock, rgb('#fbf6f2'), smooth(line - .12, line + .12, z))


heightfield((-27, 27), (22, 50), 420, 220, mountain, mountain_col, vcol_mat(.75, .12))

ball((2.75, 46, 8.6), 1.35, mat('#ffe9b0', emit=2.4, haze=False), sub=5)

wood = mat('#7a4f35')
needles = [mat('#1f6a52'), mat('#2c8062'), mat('#3f9168')]
broad = [mat('#5fa862', sub=.15), mat('#82b95c', sub=.15), mat('#49955f', sub=.15)]


def plant_pine(x, y, h):
    pine((x, y, ground(x, y) - .04), h, pick(needles), wood)


# framing pines, then smaller woods further back
for x, y, h in [(-5.6, 1.4, 2.9), (-4.5, .5, 2.1), (-6.6, -.2, 2.4), (-3.9, 2.6, 1.5), (5.3, 1.0, 3.1),
                (6.5, 2.4, 2.4), (4.3, 2.4, 1.6), (7.0, -.4, 2.0)]:
    plant_pine(x, y, h)
for _ in range(520):
    x, y = rnd(-17, 17), rnd(5, 25)
    if ground(x, y) > .25 and abs(x - river_x(y)) > 1.3 and fbm(x * .28, y * .28, 20) > .02:
        plant_pine(x, y, rnd(.45, .95))
for x, y, h in [(-2.9, 4.6, 1.15), (3.4, 6.2, 1.25), (-4.2, 6.5, 1.4)]:
    tree((x, y, ground(x, y) - .03), h, broad, wood)

# foreground meadow
grass = [mat('#5ea65f'), mat('#8cc063'), mat('#3f8a5c')]
for _ in range(2600):
    x, y = rnd(-8, 8), rnd(-5.6, 4)
    if ground(x, y) > .1:
        tuft((x, y, ground(x, y) - .02), rnd(.09, .2), pick(grass))
petals = [mat('#fff6e8'), mat('#ffc94d'), mat('#f79a8a')]
centre = mat('#e8962e')
for _ in range(300):
    cx, cy = rnd(-6, 6), rnd(-3.6, 2.5)
    colour = pick(petals)
    for i in range(random.randrange(2, 5)):
        x, y = cx + rnd(-.3, .3), cy + rnd(-.3, .3)
        if ground(x, y) > .14:
            flower((x, y, ground(x, y) - .02), rnd(.07, .11), colour, centre, grass[2], stem=rnd(.1, .22))
rock = mat('#b9ab9c', .8, bump=.5)
for y in (-3.8, -2.2, -.6, 1.4, 3.3):
    for side in (-1, 1):
        x = river_x(y) + side * (1.0 + max(0, 7 - y) * .12 + rnd(0, .25))
        stone((x, y + rnd(-.4, .4), ground(x, y) + .02), rnd(.09, .22), rock)
for x, y in [(-3.6, -1.6), (3.5, -2.0), (4.4, -.6), (-4.5, -2.6)]:
    bush((x, y, ground(x, y) - .05), .45, broad)

# morning mist lying in the valley, and two clouds catching the light
veil((-1, 8.5, .9), 17, 1.7, '#ffe6c8', .32, seed=2, streak=1.2)
veil((3, 15, 1.5), 28, 2.6, '#ffdcc0', .5, seed=5, streak=1.3)
veil((-6, 21, 2.3), 32, 3.2, '#f8d3c4', .55, seed=9, streak=1.3)
cloud_m = mat('#fff0e2', .9, emit=.08, haze=False)
cloud((-12.5, 34, 9.7), 1.7, cloud_m)
cloud((12.5, 40, 10.4), 1.5, cloud_m)

sun((1.0, -.18, .34), 3.4, '#ffbe6e', 6)
sun((-.5, -.8, .7), .7, '#ffe3c4', 40)

camera(CAM, (0, 10, 2.65), lens=38, dof=((0, 4, .5), 1.6))
shoot('morning', 720, 320, 25, samples=80, bloom=.4, bloom_from=.82, vignette=.14, saturation=1.08, contrast=1.04)
