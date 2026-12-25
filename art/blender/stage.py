"""The shared 'stage' of the page scenes: a floating clay islet, one camera, one light.

Every page picture is 960x720 with a transparent background, so it sits on the
light page and on the dark one.  Pages crop to about 3:2, so the objects keep
to the middle of the frame.
"""
from kit import *
from props import *

W, H = 960, 720
SKY = dict(stops=[(-1, '#e8dcc6'), (0, '#fdf1dc'), (.4, '#d6e8f2'), (1, '#b4d4ee')], ambient='#dbe4f2', ambient_power=.55)


def start(seed):
    reset(seed)
    sky(SKY['stops'], SKY['ambient'], SKY['ambient_power'])


def turf():
    return [mat('#8fbc6e', .75), mat('#a7cb7c', .75), mat('#76a86a', .75)]


def islet(rx=3.0, ry=2.2, cx=0.0, cy=0.0, grass=True, depth=1.0, top='#9fc47a', tufts=260, avoid=None):
    """A soft-edged disc of meadow over a layer of warm stone.  Its top is z = 0."""
    seg = 120
    wob = lambda a: 1 + .045 * math.sin(a * 3 + 1) + .03 * math.sin(a * 7)

    def layer(rows, m):
        verts, faces = [], []
        for k, z in rows:
            for i in range(seg):
                a = math.tau * i / seg
                n = 1 + (.035 * noise.noise(Vector((math.cos(a) * 4, math.sin(a) * 4, z * 3))) if z < -.2 else 0)
                verts.append((cx + rx * k * wob(a) * n * math.cos(a), cy + ry * k * wob(a) * n * math.sin(a), z))
        for j in range(len(rows) - 1):
            for i in range(seg):
                q, r = j * seg + i, j * seg + (i + 1) % seg
                faces.append((q, q + seg, r + seg, r))
        obj(mesh_from(verts, faces, m))

    layer([(0, 0), (.9, 0), (.97, -.02), (1.0, -.07), (1.005, -.15), (.985, -.23), (.93, -.27)], mat(top, .8, bump=.4, bump_scale=14))
    d = depth
    layer([(.93, -.22), (.955, -.34), (.9, -.5 * d), (.8, -.66 * d), (.62, -.84 * d), (.36, -.98 * d), (.01, -1.06 * d)],
          mat('#d9b592', .9, bump=.7, bump_scale=6))
    pebble = mat('#c49a7c', .9, bump=.5)
    for i in range(16):
        a = rnd(math.pi, math.tau)
        k = rnd(.55, .9)
        stone((cx + rx * k * math.cos(a), cy + ry * k * math.sin(a), -.35 - (1 - k) * 1.5 * d), rnd(.08, .2), pebble, .8)
    if grass:
        t = turf()
        for _ in range(tufts):
            a, r = rnd(0, math.tau), math.sqrt(rnd(0, 1)) * .97
            x, y = cx + rx * r * math.cos(a), cy + ry * r * math.sin(a)
            if not (avoid and avoid(x, y)):
                tuft((x, y, -.01), rnd(.08, .17), pick(t))


def daisies(points, scale=1.0):
    petals = [mat('#fff8ee'), mat('#ffcf5c'), mat('#f6a48e'), mat('#c5b2ea')]
    for x, y in points:
        colour = pick(petals)
        for _ in range(3):
            flower((x + rnd(-.18, .18), y + rnd(-.18, .18), 0), rnd(.07, .1) * scale, colour, mat('#eb9a28'),
                   mat('#5f9a5c'), stem=rnd(.08, .18) * scale)


def sprig(p, h, n=8, m=None):
    """A leafy plant."""
    m = m or [mat('#4f9264', .55, sub=.1), mat('#79ad6c', .55, sub=.1), mat('#3d7d5c', .55, sub=.1)]
    for i in range(n):
        frond(p, h * rnd(.7, 1.15), m[i % len(m)], yaw=i * 360 / n + rnd(-20, 20), lean=rnd(50, 82), n=6,
              droop=.32, leaf_size=.3)


def finish(name, look=(0, 0, .5), width=7.6, pitch=22, turn=0.0, samples=56, bloom=.25):
    """Frame a region `width` units wide around `look` and render with alpha."""
    lens = 80
    dist = width * lens / 36
    a, t = math.radians(pitch), math.radians(turn)
    pos = Vector(look) + Vector((math.sin(t) * math.cos(a), -math.cos(t) * math.cos(a), math.sin(a))) * dist
    sun((-.6, -.55, .65), 2.6, '#ffe0b4', 12)
    sun((.8, -.1, .35), .7, '#c4d8ff', 25)
    sun((.3, .8, .6), 1.3, '#fff0d0', 10)
    camera(pos, look, lens=lens)
    shoot(name, W, H, 45, samples=samples, transparent=True, bloom=bloom, bloom_from=.9, shadow=.34, saturation=1.02)
