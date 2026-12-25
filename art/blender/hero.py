"""The Dashboard hero landscape, day or night, with a TRANSPARENT sky.

    v/bin/python hero.py day|night [--draft]

The app moves its own sun and moon behind the mountains, so nothing above the
land is painted.  Day and night share geometry and camera for a cross-fade.
The greeting stands on the left (kept low); mountains fill the right two thirds.
"""
from kit import *

WHEN = 'night' if 'night' in sys.argv else 'day'
W, H, LENS, HORIZON, CAMZ = 1720, 500, 40, .44, 4.6
SPAN = 18 / LENS


def C(day, night):
    return night if WHEN == 'night' else day


def at(u, v, d):
    """World point at screen u (0 left..1 right), v (0 top..1 bottom), depth d."""
    wd = d * 2 * SPAN
    return Vector(((u - .5) * wd, d, CAMZ + (.5 - v + .5 - HORIZON) * H / W * wd))


reset(51)
if WHEN == 'day':
    sky([(-.1, '#fbe9c4'), (.02, '#fbf0d4'), (.2, '#c3dcd8'), (.9, '#9cc4dc')], ambient='#b9d0e2', ambient_power=.68)
    haze('#e6e4d4', 48, 140, .72)
else:
    sky([(-.1, '#33427c'), (.02, '#2c3a6c'), (.2, '#161f4a'), (.9, '#0a0f2b')], ambient='#4a5ca6',
        ambient_power=.9)
    haze('#26336e', 48, 140, .7)

# ---- mountains: (screen u of summit, v of summit, depth, half width in frame widths)
PEAKS = [(.625, .08, 112, .21), (.475, .31, 106, .15), (.80, .27, 102, .16), (.945, .12, 114, .21),
         (.715, .37, 96, .13), (.37, .45, 118, .14), (1.06, .30, 100, .16)]
peaks = []
for u, v, d, r in PEAKS:
    p = at(u, v, d)
    peaks.append((p.x, p.y, p.z, r * d * 2 * SPAN))


def mountain(x, y):
    wx = x + 2.4 * fbm(x * .09, y * .09, 2)
    wy = y + 2.4 * fbm(x * .09, y * .09, 9)
    z = -1.0
    for px, py, h, r in peaks:
        d = math.hypot(wx - px, (wy - py) * 1.3) / r
        if d < 1:
            z = max(z, (h + 1.3) * (.45 * (1 - d) + .55 * (1 - d) ** 2.2) - 1.0)
    ridge = 1 - abs(fbm(x * .19, y * .19, 4, 3)) * 2
    return z + (ridge - .6) * 1.1 * smooth(1, 7, z)


def mountain_col(x, y, z):
    rock = mix(rgb(C('#5f7ca6', '#3a4a8a')), rgb(C('#8a82a6', '#4b4f8e')), .5 + 1.5 * fbm(x * .3, y * .3, 1))
    rock = mix(rgb(C('#4f8268', '#24466a')), rock, smooth(3.0, 7.0, z + fbm(x * .3, y * .3)))
    line = 8.8 + 2.6 * fbm(x * .4, y * .2, 12) + .9 * fbm(x * 1.2, y * 1.2)
    return mix(rock, rgb(C('#fbf6f0', '#c3cdf2')), smooth(line - .15, line + .15, z))


peaks_o = heightfield((-66, 78), (80, 132), 520, 170, mountain, mountain_col, vcol_mat(.75, .1))
# drop the flat skirt: between the peaks and the hills the app's own sky must show
bm = bmesh.new()
bm.from_mesh(peaks_o.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -.8], context='VERTS')
bm.to_mesh(peaks_o.data)
bm.free()


# ---- hills in front; their crest heights are given as screen heights across u
def profile(points, u):
    return float(np.interp(u, [p[0] for p in points], [p[1] for p in points]))


def hill(d, depth, crest, colour, seed, rough):
    def f(x, y):
        u = x / (d * 2 * SPAN) + .5
        top = CAMZ + (1 - profile(crest, u) - HORIZON) * H / W * d * 2 * SPAN
        top += rough * fbm(x * 3.5 / (d * .5), seed * 2.7, seed)
        t = (y - d) / depth
        return -.7 + (top + .7) * max(0, 1 - t * t)

    def col(x, y, z):
        return mix(rgb(colour), rgb(C('#bfd08c', '#33567a')), 1.1 * fbm(x * .25, y * .25, seed + 4))

    half = d * SPAN * 1.3
    heightfield((-half, half), (d - depth, d + depth), 300, 60, f, col, vcol_mat(.9, .1))
    return f


h1 = hill(84, 8, [(-.1, .52), (.1, .55), (.25, .58), (.4, .62), (.55, .6), (.75, .62), (.9, .53), (1.1, .48)],
          C('#6b9c84', '#2c4474'), 5, 1.2)
h2 = hill(72, 6, [(-.1, .54), (.08, .53), (.22, .6), (.4, .69), (.55, .71), (.7, .66), (.85, .58), (1.1, .52)],
          C('#72a870', '#27456a'), 8, .7)
obj(mesh_from([(-50, 30, 0), (50, 30, 0), (50, 75, 0), (-50, 75, 0)], [(0, 1, 2, 3)],
              water(C('#6fa9b4', '#1b2c62'), rough=.05, ripple=.1, scale=(.7, 3.0)), smooth=False))


# ---- the near shore: meadow that leaves a lake open in the middle
def shore(x, y):
    u = x / (y * 2 * SPAN) + .5
    edge = profile([(-.2, 56), (.12, 54), (.28, 47), (.45, 43), (.6, 42), (.72, 47), (.85, 55), (1.2, 57)], u)
    edge += 2.6 * fbm(x * .2, 3.3) + .8 * fbm(x * .7, y * .7)
    z = .45 + .3 * fbm(x * .2, y * .2, 6) + .35 * smooth(.25, .5, abs(u - .55))
    return z - (z + .4) * smooth(edge - 2.6, edge + .6, y)


def shore_col(x, y, z):
    c = mix(rgb(C('#5c9f5c', '#1f4560')), rgb(C('#a4c868', '#2e5a70')), .5 + 1.3 * fbm(x * .3, y * .3, 2))
    return mix(c, rgb(C('#e2cc94', '#5f679a')), 1 - smooth(.02, .16, z))


heightfield((-42, 42), (30, 64), 420, 220, shore, shore_col)

wood = mat(C('#7a5038', '#2a2448'))
needles = [mat(c) for c in C(['#1f6a52', '#2c8062', '#3f9168'], ['#163a58', '#1e4a66', '#265872'])]
broad = [mat(c, sub=.15) for c in C(['#5fa862', '#82b95c', '#49955f'], ['#23506a', '#2f6272', '#1c4262'])]


def screen_x(u, y):
    return (u - .5) * y * 2 * SPAN


def pine_at(u, y, h, f):
    x = screen_x(u, y)
    z = f(x, y)
    if z > .05:
        pine((x, y, z - .08), h, pick(needles), wood)


# near trees: clumps at both ends, a few round ones between
for u, y, h in [(.985, 43, 4.6), (.945, 46, 3.4), (1.01, 49, 3.8), (.9, 49, 2.4), (.865, 47, 1.7),
                (.015, 46, 2.5), (.05, 49, 1.8), (-.01, 42, 2.2), (.315, 43, 1.25), (.34, 44, .85),
                (.765, 42, 1.45), (.79, 43.5, 1.0)]:
    pine_at(u, y, h, shore)
for u, y, h in [(.12, 47, 1.85), (.84, 43, 2.2), (.262, 43, 1.4)]:
    x = screen_x(u, y)
    tree((x, y, shore(x, y) - .06), h, broad, wood)
# far woods on the two hills
for f, d, n, h in [(h2, 72, 360, 1.55), (h1, 84, 460, 1.6)]:
    for _ in range(n):
        u, y = rnd(-.05, 1.05), d - rnd(-1, 5)
        if fbm(u * 14, y * .2, 20) > -.02:
            pine_at(u, y, h * rnd(.6, 1.15) * (.7 if .05 < u < .34 else 1), f)

grass = [mat(c) for c in C(['#5ea65f', '#8cc063', '#3f8a5c'], ['#1f4a60', '#2c5e70', '#183a56'])]
for _ in range(1900):
    x, y = rnd(-26, 26), rnd(34, 54)
    if shore(x, y) > .1:
        tuft((x, y, shore(x, y) - .03), rnd(.3, .55), pick(grass))
petals = [mat(c, emit=C(0, .04)) for c in C(['#fff6e8', '#ffc94d', '#f79a8a'], ['#7f8fd0', '#6c7cc0', '#5fa6b0'])]
centre = mat(C('#e8962e', '#ffd98a'), emit=C(0, .4))
for _ in range(85):
    u, y = rnd(-.02, 1.02), rnd(39.5, 47)
    colour = pick(petals)
    for i in range(random.randrange(3, 7)):
        x = screen_x(u, y) + rnd(-1, 1)
        yy = y + rnd(-1, 1)
        if shore(x, yy) > .2:
            flower((x, yy, shore(x, yy) - .02), rnd(.16, .24), colour, centre, grass[2], stem=rnd(.3, .6))
rock = mat(C('#c2b3a2', '#4a5484'), .8, bump=.4)
for _ in range(70):
    x = rnd(-28, 28)
    ys = [y for y in np.arange(36, 62, .4) if shore(x, y) < .06]
    if ys:
        stone((x, ys[0] + rnd(-.5, .1), .03), rnd(.15, .55), rock)

# mist lying between the layers (kept below the sky line)
veil((screen_x(.6, 92), 92, 3.4), 80, 5.0, C('#f4ecd8', '#5566a8'), C(.75, .6), seed=4, streak=1.2)
veil((screen_x(.45, 66), 66, 1.1), 36, 2.2, C('#f4ecd8', '#5566a8'), C(.7, .55), seed=7, streak=1.2)
if WHEN == 'night':
    for _ in range(22):
        u = pick([rnd(0, .34), rnd(.72, 1.0)])
        y = rnd(40, 52)
        ball(tuple(at(u, rnd(.7, .93), y)), rnd(.06, .1), mat('#ffe59a', emit=9, haze=False), sub=2)

if WHEN == 'day':
    sun((.9, -.25, .45), 3.2, '#ffc878', 8)
    sun((-.6, -.7, .6), .65, '#e6f0ff', 30)
else:
    sun((.75, -.05, .5), 2.6, '#a6d6ee', 6)
    sun((-.5, -.8, .4), .35, '#8288e8', 30)

camera((0, 0, CAMZ), (0, 10, CAMZ), lens=LENS, shift=(0, (.5 - HORIZON) * H / W))
shoot(f'hero-{WHEN}', W, H, 60 if WHEN == 'day' else 45, samples=C(48, 56), transparent=True, bloom=C(0, .3), bloom_from=.6,
      saturation=1.04)
