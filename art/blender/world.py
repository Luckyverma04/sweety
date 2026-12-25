"""The world behind the whole app: one valley, rendered by day and by night.

    v/bin/python world.py day|night wide|phone [--draft]

Day and night share geometry and camera (only light, colour and sky differ), so
the app can cross-fade them.  No sun or moon disc: the app draws its own.
"""
from kit import *

WHEN = 'night' if 'night' in sys.argv else 'day'
SHAPE = 'phone' if 'phone' in sys.argv else 'wide'
W, H = (2400, 1350) if SHAPE == 'wide' else (900, 1600)
LENS = 35 if SHAPE == 'wide' else 50
HORIZON = .37 if SHAPE == 'wide' else .31          # from the bottom of the frame
CAMZ = 3.2
SPAN = 18 / LENS                                    # half frame width per unit of depth


def C(day, night):
    return night if WHEN == 'night' else day


reset(41)
if WHEN == 'day':
    sky([(-.1, '#f7ecd0'), (.0, '#fbf0d4'), (.07, '#f6efd9'), (.18, '#dbe8dc'), (.36, '#c3dcd8'), (.9, '#a9cbd6')],
        ambient='#d7e3e0', ambient_power=.75,
        glows=[((.55, 1, .2), '#ffe3a6', 9, .75), ((.55, 1, .2), '#fff2cc', 40, .5)])
    haze('#eee8d2', 14, 105, .86)
else:
    sky([(-.1, '#2a3766'), (.0, '#2c3a6c'), (.08, '#1d2854'), (.2, '#121a3f'), (.45, '#0c1232'), (.9, '#090e29')],
        ambient='#4a5ca6', ambient_power=.95, stars=.85,
        glows=[((.55, 1, .3), '#2d3c78', 8, .7)],
        aurora=(('#2fae96', '#5b6fc8'), .08 if SHAPE == 'wide' else .12, .36 if SHAPE == 'wide' else .52, .62, 2.0))
    haze('#1e2854', 14, 105, .84)

# ---- hills: layers that rise towards the sides and leave the middle open
def ridge(y, mid, side, rough, colour, seed, depth):
    def f(x, yy):
        u = abs(x) / (y * SPAN)
        crest = mid + (side - mid) * smooth(.05, 1.0, u) + rough * fbm(x / (y * .13), seed * 3.1, seed, 4)
        t = (yy - y) / depth
        return -.8 + (crest + .8) * max(0, 1 - t * t) + .03 * rough * fbm(x, yy, seed)

    def c(x, yy, z):
        return mix(rgb(colour), rgb(C('#cdd8b0', '#31456e')), .9 * fbm(x * 4 / y, yy * 4 / y, seed + 5))

    half = y * SPAN * 1.5
    heightfield((-half, half), (y - depth, y + depth), 260, 70, f, c, vcol_mat(.9, 0))
    return f


def K(frac, y):
    """Height of a point `frac` frame-widths above the horizon, at depth y."""
    return CAMZ + frac * y * 2 * SPAN


wide = SHAPE == 'wide'
lift = 1.0 if wide else 1.7
ridge(95, K(.035 * lift, 95), K(.17 * lift, 95), 4.0, C('#7f9fae', '#48589a'), 3, 8)
ridge(66, K(.004 * lift, 66), K(.12 * lift, 66), 2.6, C('#7ca597', '#2a3b6e'), 7, 7)
f3 = ridge(44, K(-.022, 44), K(.072 * lift, 44), 1.4, C('#7da886', '#30447a'), 11, 7)
f4 = ridge(27, K(-.075, 27), K(.022 * lift, 27), .8, C('#86ab76', '#24486a'), 13, 6)
f5 = ridge(16, -.75, K(-.035 * lift, 16), .5, C('#739b69', '#1f3f5c'), 17, 5)

obj(mesh_from([(-90, 3, 0), (90, 3, 0), (90, 100, 0), (-90, 100, 0)], [(0, 1, 2, 3)],
              water(C('#a9c6c0', '#141f4a'), rough=C(.12, .03), ripple=C(.08, .05), scale=(.5, 2.2)), smooth=False))

# small woods on the side slopes
woods = [mat(c, .85) for c in C(['#3f7360', '#55856a', '#6a976c'], ['#1c3862', '#24466e', '#2e5676'])]
trunk = mat(C('#7a5a45', '#1b2140'))
for f, y, depth, n, h in [(f3, 44, 7, 260, 1.5), (f4, 27, 6, 210, 1.15), (f5, 16, 5, 100, .9)]:
    for _ in range(n):
        u = rnd(.3, 1.35) * (-1 if rnd(0, 1) < .5 else 1)
        x, yy = u * y * SPAN + fbm(u * 7, y) * 2, y - rnd(0, depth * .7)
        z = f(x, yy)
        if z > .15 and fbm(x * .22, yy * .22, 8) > -.12:
            pine((x, yy, z - .08), h * rnd(.6, 1.2) * smooth(.2, .8, abs(u)) + .25, pick(woods), trunk)


# ---- botanicals framing the corners (placed in screen space, so both shapes work)
def at(u, v, d):
    """World point for screen position u (0 left..1 right), v (0 top..1 bottom)."""
    wd = d * 2 * SPAN
    return Vector(((u - .5) * wd, d, CAMZ + ((.5 - v) * H / W + (.5 - HORIZON) * H / W) * wd))


leaf_cols = C(['#5f8f68', '#86ab7c', '#4c7d60', '#a9bd88', '#d9b978'],
              ['#2f5f7e', '#41809a', '#27527a', '#4b8a8e', '#5a6f9e'])
leaves = [mat(c, .55, sub=.1, haze=False, spec=.4, emit=C(0, .09)) for c in leaf_cols]
stems = mat(C('#6f7f55', '#1d3048'), .7, haze=False)


def branch(a, b, c, d, size, m, n, width, tip, alternate=False):
    """A curved stem through three screen points with leaves; size = leaf length in frame widths."""
    wd = d * 2 * SPAN
    p0, p1, p2 = at(*a, d), at(*b, d + rnd(-.2, .2)), at(*c, d + rnd(-.3, .3))
    path = lambda t: p0.lerp(p1, t).lerp(p1.lerp(p2, t), t)
    tube([path(i / 8) for i in range(9)], .0028 * wd, stems, radii=[1.7 - 1.4 * i / 8 for i in range(9)])
    for i in range(1, n + 1):
        t = i / (n + .6)
        q = path(t)
        tan = (path(t + .02) - path(t - .02)).normalized()
        heading = math.degrees(math.atan2(tan.z, tan.x))
        sides = [(-1) ** i] if alternate else [-1, 1]
        for s in sides:
            o = leaf(q, size * wd * (1 - .45 * t) * rnd(.85, 1.15), m, width=width, tip=tip, curl=.16, fold=.14)
            # leaf lies in the picture plane (xz), turned a little for volume
            ang = math.radians(heading + s * rnd(38, 62))
            x_axis = Vector((math.cos(ang), rnd(-.25, .25), math.sin(ang))).normalized()
            z_axis = Vector((rnd(-.35, .35), -1, rnd(-.35, .35)))
            z_axis = (z_axis - x_axis * z_axis.dot(x_axis)).normalized()
            o.rotation_euler = Matrix((x_axis, z_axis.cross(x_axis), z_axis)).transposed().to_euler()
    end = leaf(p2, size * wd * .5, m, width=width, tip=tip)
    tan = (path(1) - path(.97)).normalized()
    end.rotation_euler = (math.radians(90), -math.atan2(tan.z, tan.x), 0)


k = 1.0 if wide else 2.0            # leaves are relatively bigger on the narrow screen
D = 9.0
L = leaves
# bottom left: eucalyptus rounds, a fern and a broad leaf
branch((-.02, 1.06), (.02, .86), (.13 * k, .78 if wide else .86), D, .05 * k, L[1], 8, .9, .1)
branch((-.04, .93), (.08 * k, .91), (.21 * k, .97), D - .6, .046 * k, L[0], 9, .42, .7)
branch((.0, 1.08), (-.01, .7), (.055 * k, .6 if wide else .76), D + .8, .052 * k, L[2], 8, .45, .7)
branch((.07 * k, 1.09), (.1 * k, .98), (.17 * k, .91 if wide else .93), D - 1.2, .06 * k, L[3], 4, .55, .6, True)
# bottom right
branch((1.02, 1.07), (.99, .84), (1 - .12 * k, .75 if wide else .85), D, .052 * k, L[0], 8, .46, .7)
branch((1.04, .94), (1 - .08 * k, .9), (1 - .22 * k, .98), D - .7, .045 * k, L[1], 8, .9, .1)
branch((1.0, 1.08), (1.01, .72), (1 - .05 * k, .62 if wide else .77), D + .8, .055 * k, L[2], 7, .5, .6)
branch((1 - .06 * k, 1.09), (1 - .1 * k, .99), (1 - .15 * k, .92 if wide else .94), D - 1.2, .05 * k, L[4], 4, .55, .6, True)
# hanging from the top corners
branch((-.03, .05), (.07 * k, .03), (.15 * k, .17 if wide else .11), D, .036 * k, L[2], 9, .8, .2, True)
branch((1.03, -.02), (1 - .08 * k, .04), (1 - .14 * k, .2 if wide else .12), D, .038 * k, L[0], 9, .5, .6)

# a few blossoms tucked into the foliage
petal = mat(C('#f6d9a8', '#8f9be0'), .6, emit=C(0, .5), haze=False)
heart = mat(C('#dd9648', '#ffd98a'), .6, emit=C(0, 2), haze=False)
for u, v in [(.045, .87), (.1 * k, .945), (.02, .77 if wide else .84), (1 - .05, .89), (1 - .11 * k, .955), (1 - .02, .78 if wide else .85)]:
    p = at(u, v, D - 1.5)
    s = .0085 * k * (D - 1.5) * 2 * SPAN
    flower(tuple(p), s * 1.6, petal, heart, tilt=78, n=5)

# drifting mist, and at night a few fireflies
for v, u, d, wdt, hgt, al in [(.66, .25, 24, 1.0, .09, .5), (.63, .8, 36, 1.0, .08, .55), (.6, .5, 55, 1.3, .08, .6)]:
    if not wide:
        v += .035
    p = at(u, v, d)
    veil(p, d * 2 * SPAN * wdt, d * 2 * SPAN * hgt * H / W * (1 if wide else .5), C('#f6efd9', '#4a5a9a'), al * C(1, .8), seed=d, streak=1.2)
if WHEN == 'day':
    cl = mat('#fbf5e6', .95, emit=.22, haze=False)
    for u, v, s in ([(.17, .24, .030), (.83, .34, .024), (.64, .12, .018)] if wide else
                    [(.2, .2, .06), (.82, .34, .048), (.7, .08, .036)]):
        p = at(u, v, 85)
        cloud(tuple(p), s * 85 * 2 * SPAN, cl)
else:
    for _ in range(26):
        side = pick([-1, 1])
        u = .5 + side * rnd(.24, .48)
        ball(tuple(at(u, rnd(.68, .95), rnd(9, 13))), rnd(.01, .018), mat('#ffe59a', emit=9, haze=False), sub=2)

if WHEN == 'day':
    sun((.6, -.25, .55), 2.6, '#ffdfa0', 15)
    sun((-.5, -.8, .5), .6, '#e4f0ff', 30)
else:
    sun((.65, .1, .5), 2.3, '#a4d4ee', 8)
    sun((-.4, -.8, .4), .28, '#7a7ee0', 30)

# the sensor follows the width, so the vertical shift is in frame widths
camera((0, 0, CAMZ), (0, 10, CAMZ), lens=LENS, shift=(0, (.5 - HORIZON) * H / W), dof=((0, 34, 1), .32))

name = f'world-{WHEN}' + ('-phone' if SHAPE == 'phone' else '')
shoot(name, W, H, 90 if wide else 40, samples=C(32, 40), scale=.7 if wide else .85, bloom=C(.15, .5), bloom_from=C(.93, .6),
      wash=C(('#f6f2e2', .02, .2), ('#0b1030', .02, .22)), saturation=C(.96, 1.0))
