"""Settings: clay sliders, dials and a switch."""
from stage import *

start(68)
islet(3.0, 2.15, tufts=240, avoid=lambda x, y: -2.0 < x < 2.3 and -1.0 < y < .7)

cream = mat('#fbf1e0', .75)
face_m = mat('#fffaf0', .7)
teal = mat('#2a9280', .4, coat=.3)
# slider board, leaning back a little
g = empty((-.85, .1, -.04), (-12, 0, 8))
adopt(g, box((0, 0, 1.15), (2.55, .3, 2.2), mat('#1f7769', .45, coat=.2), bevel=.16),
      box((0, -.14, 1.15), (2.27, .09, 1.92), face_m, bevel=.08))
for z, pos, c in [(1.72, .68, '#3aa08c'), (1.15, .34, '#f6b85e'), (.58, .55, '#b7a3e4')]:
    x = -.85 + 1.7 * pos
    adopt(g, tube([(-.85, -.2, z), (.85, -.2, z)], .07, mat('#e6ddcb', .7), res=2),
          tube([(-.85, -.22, z), (x, -.22, z)], .075, mat(c, .4, coat=.3), res=2),
          cyl((x, -.31, z), .2, .16, mat(c, .35, coat=.4), rot=(90, 0, 0), bevel=.06),
          cyl((x, -.4, z), .085, .06, face_m, rot=(90, 0, 0), bevel=.025))


# a second panel with two rotary knobs that face the viewer
p2 = empty((1.3, -.05, -.04), (-12, 0, -12))
adopt(p2, box((0, 0, .9), (1.5, .3, 1.75), mat('#f2a77f', .5, coat=.2), bevel=.16),
      box((0, -.14, .9), (1.26, .09, 1.5), face_m, bevel=.08))


def knob(z, r, turn, c):
    adopt(p2, cyl((0, -.27, z), r, .2, mat(c, .35, coat=.4), rot=(90, 0, 0), bevel=.08),
          cyl((0, -.39, z), r * .66, .06, cream, rot=(90, 0, 0), bevel=.025))
    a = math.radians(turn)
    adopt(p2, tube([(math.cos(a) * r * .12, -.43, z + math.sin(a) * r * .12),
                    (math.cos(a) * r * .56, -.43, z + math.sin(a) * r * .56)], .036, teal, res=2))
    for i in range(7):
        a = math.radians(-30 + i * 40)
        adopt(p2, ball((math.cos(a) * r * 1.35, -.2, z + math.sin(a) * r * 1.35), .032, mat('#8f8a7e', .6), sub=2))


knob(1.28, .27, 125, '#3aa08c')
knob(.48, .27, 40, '#b7a3e4')


# a pill switch, on
box((.45, -1.2, .14), (.92, .48, .28), mat('#3aa08c', .4, coat=.3), rot=(0, 0, 14), bevel=.23)
ball((.65, -1.15, .3), .21, face_m, scale=(1, 1, .8), sub=4)


def gear(loc, r, c, teeth=9):
    pts = []
    for i in range(teeth * 8):
        a = math.tau * i / (teeth * 8)
        k = 1.0 if i % 8 in (1, 2, 3, 4) else .8
        pts.append((r * k * math.cos(a), r * k * math.sin(a)))
    slab(pts, .2, mat(c, .35, metal=.4, coat=.3), loc, rot=(90, 0, -18), bevel=.05)
    ring((loc[0], loc[1] - .12, loc[2]), r * .36, .07, cream, rot=(90, 0, -18))


gear((1.75, .75, 2.05), .5, '#f2b84b')
gear((2.38, .7, 1.4), .32, '#c3b1e8', 7)
sprig((-2.45, -.1, 0), .9, n=8)
daisies([(-1.8, -1.2), (-.7, -1.55), (2.5, -.35), (.5, 1.4)])
sparkle((.5, .1, 2.5), .14)

finish('settings', look=(0, 0, .85), width=7.2, pitch=24)
