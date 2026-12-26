"""Reports: clay bars and a round dial, deliberately without any numbers."""
from stage import *

start(67)
islet(3.0, 2.15, tufts=240, avoid=lambda x, y: -2.3 < x < 2.3 and -.8 < y < .9)

cream = mat('#fbf1e0', .75)
# bar chart on its own plinth
box((-1.05, .05, .09), (2.45, 1.0, .18), cream, bevel=.07)
for i, (h, c) in enumerate([(.95, '#8fd2c0'), (1.5, '#3aa08c'), (1.22, '#f6cd74'), (1.95, '#1f7f70'), (1.6, '#f3a583')]):
    cyl((-1.95 + i * .45, .05, .18 + h / 2), .17, h, mat(c, .4, coat=.3), bevel=.14)


def sector(a0, a1, r0, r1, th, m, loc, parent):
    n = max(6, int((a1 - a0) / 4))
    ang = [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]
    pts = [(r1 * math.cos(a), r1 * math.sin(a)) for a in ang] + [(r0 * math.cos(a), r0 * math.sin(a)) for a in ang[::-1]]
    o = slab(pts, th, m, loc, rot=(90, 0, 0), bevel=.05)
    o.parent = parent
    return o


# the dial: a ring of four soft segments on a little stand
dial = empty((1.3, -.05, 1.48), (0, 0, -16))
for a0, a1, c, pop in [(-38, 104, '#1f7f70', 0), (110, 200, '#8fd2c0', 0), (206, 270, '#f6cd74', 0), (276, 316, '#c3b1e8', 0)]:
    sector(a0, a1, .5, 1.02, .34, mat(c, .4, coat=.3), (0, -pop, 0), dial)
adopt(dial, cyl((0, -.14, 0), .4, .2, cream, rot=(90, 0, 0), bevel=.08),
      ball((0, -.3, 0), .12, mat('#f3a583', .35, coat=.3), scale=(1, .6, 1), sub=4),
      box((0, .12, -.9), (.24, .22, 1.0), cream, bevel=.07), box((0, .05, -1.4), (1.05, .7, .18), cream, bevel=.07))

pot((2.45, .55, 0), .34, .46, mat('#e58b62', .65))
sprig((2.45, .55, .4), .82, n=8)
sprig((-2.4, .45, 0), .9, n=7)
for x, y, c in [(-.5, -1.2, '#3aa08c'), (-.15, -1.32, '#f6cd74'), (.2, -1.15, '#c3b1e8')]:
    ball((x, y, .1), .13, mat(c, .4, coat=.3), scale=(1, 1, .7), sub=4)
pencil((1.15, -1.25, .08), 1.35, yaw=17, color='#f3a583')
daisies([(-2.05, -.85), (2.35, -.55), (-.9, 1.4), (.9, 1.5)])

finish('reports', look=(0, 0, .82), width=7.2, pitch=21)
