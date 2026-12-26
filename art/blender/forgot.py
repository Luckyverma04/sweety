"""Forgot password: an old key and a lantern resting on a tree stump."""
from stage import *
from scenery import lantern

start(65)
islet(3.0, 2.2, tufts=300, avoid=lambda x, y: math.hypot(x, y) < 1.3)

bark = mat('#8a5c42', .85, bump=1, bump_scale=14)
R, TOP = 1.12, .86
seg, rows = 140, [(1.5, -.02), (1.22, .1), (1.07, .3), (1.0, .6), (1.0, TOP - .08), (.975, TOP - .01), (.93, TOP)]
verts, faces = [], []
for k, z in rows:
    for i in range(seg):
        a = math.tau * i / seg
        groove = .045 * math.sin(a * 23 + 2 * math.sin(a * 5)) * (1 if z < TOP - .05 else .2)
        root = max(0, math.sin(a * 5 + .6)) * max(0, k - 1.02) * .7
        r = R * (k + groove + root) * (1 + .02 * math.sin(a * 3))
        verts.append((r * math.cos(a), r * .86 * math.sin(a), z))
for j in range(len(rows) - 1):
    for i in range(seg):
        a, b = j * seg + i, j * seg + (i + 1) % seg
        faces.append((a, b, b + seg, a + seg))
obj(mesh_from(verts, faces, bark))
wood = mat('#eccb98', .75)
slab([(R * .93 * math.cos(math.tau * i / seg) * (1 + .02 * math.sin(math.tau * i / seg * 3)),
       R * .93 * .86 * math.sin(math.tau * i / seg) * (1 + .02 * math.sin(math.tau * i / seg * 3))) for i in range(seg)],
     .02, wood, (0, 0, TOP - .012), bevel=0)
grain = mat('#c7995f', .8)
for k in (.18, .38, .56, .74):
    o = ring((.04, -.02, TOP + .006), R * k, .012, grain)
    o.scale = (1, .86, .4)

brass = mat('#e3a93e', .28, metal=.85)
# the key stands against the front of the stump, big enough to read at a glance
key((.72, -1.34, .82), 2.05, brass, rot=(80, -62, 8))
lantern((-.12, -.12, TOP), 1.5, power=18)

green = mat('#4f9264', .55, sub=.1)
for yaw in (195, 225, 165):
    frond((1.05, .2, .2), rnd(1.2, 1.6), green, yaw=yaw - 180, lean=55, n=8, droop=.45, leaf_size=.24)
sprig((-1.85, .25, 0), 1.0, n=8)
pine((2.15, .75, 0), 1.9, mat('#2f7a5c'), mat('#8a5a3c'))
pine((1.7, 1.25, 0), 1.3, mat('#43906a'), mat('#8a5a3c'))
pine((-2.15, .95, 0), 1.45, mat('#43906a'), mat('#8a5a3c'))
cap, stalk = mat('#e8825c', .4, coat=.3), mat('#f8ead6', .7)
for x, y, s in [(1.55, -.85, 1.0), (1.85, -.6, .65), (-1.6, -.95, .75)]:
    lathe([(0, 0), (.09 * s, 0), (.07 * s, .25 * s), (0, .28 * s)], stalk, (x, y, 0))
    lathe([(0, .22 * s), (.25 * s, .22 * s), (.24 * s, .3 * s), (.16 * s, .42 * s), (0, .47 * s)], cap, (x, y, 0))
    for a in (0, 2.2, 4.3):
        ball((x + .13 * s * math.cos(a), y + .13 * s * math.sin(a), .39 * s), .033 * s, stalk, scale=(1, 1, .5), sub=2)
daisies([(-.9, -1.55), (.6, -1.6), (-2.3, -.4), (2.3, -.15)])
ball((-1.5, -.2, 1.7), .035, mat('#ffe28a', emit=6), sub=2)
ball((1.3, -.3, 2.05), .03, mat('#ffe28a', emit=6), sub=2)
sparkle((1.15, -.2, 1.55), .1)

finish('forgot', look=(0, 0, .95), width=7.0, pitch=23, bloom=.3)
