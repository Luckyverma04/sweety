"""Not found: a blank signpost where the path forks."""
from stage import *

start(71)
STEPS = [(0, -1.95), (0, -1.45), (0, -.95), (-.38, -.55), (-.85, -.2), (-1.3, .18), (-1.55, .7),
         (.4, -.55), (.9, -.2), (1.35, .15), (1.6, .68)]
islet(3.2, 2.35, tufts=420, avoid=lambda x, y: any(math.hypot(x - a, y - b) < .34 for a, b in STEPS))

flag = mat('#e6d8c2', .85, bump=.4)
for i, (x, y) in enumerate(STEPS):
    slab(blob(.27 - .004 * i, wob=.13, seed=i * 2.1, squash=.75), .06, flag, (x, y, -.005), rnd(-30, 30), bevel=.025)

wood = mat('#9a6a45', .75, bump=.6, bump_scale=18)
tube([(.0, .12, -.05), (.03, .12, 1.3), (-.01, .12, 2.45)], .11, wood, radii=[1.25, 1.0, .9])
ball((-.01, .12, 2.47), .13, wood, scale=(1, 1, .8), sub=4)


def board(z, direction, yaw, color, length=1.35):
    s = direction
    pts = [(-.2 * s, -.23), (length * s * .78, -.23), (length * s, 0), (length * s * .78, .23), (-.2 * s, .23)]
    if s < 0:
        pts = pts[::-1]
    g = empty((0, .0, z), (0, -5 * s, yaw))
    adopt(g, slab(pts, .11, mat(color, .7, bump=.35, bump_scale=25), (0, .0, 0), rot=(90, 0, 0), bevel=.035),
          leaf((.45 * s - .16, -.125, -.06), .34, mat('#fbf1e0', .6), yaw=0, pitch=28, roll=90, width=.6, curl=0, fold=.05),
          ball((.02 * s, -.13, 0), .045, mat('#5c4636', .4, metal=.5), sub=3))


board(2.08, -1, 8, '#e8a566')
board(1.48, 1, -10, '#57a893')

stem_wood = mat('#8a5a3c')
pines = [mat('#2f7a5c'), mat('#43906a'), mat('#5aa274')]
for x, y, h in [(-2.3, .55, 1.6), (-2.65, -.1, 1.0), (2.4, .7, 1.85), (.15, 1.75, 1.0), (-.45, 1.65, .7)]:
    pine((x, y, 0), h, pick(pines), stem_wood)
shrub = [mat('#5c9c5c'), mat('#7bb364'), mat('#478a5c')]
for x, y, r in [(-.55, .55, .3), (.6, .75, .36), (2.45, -.45, .28), (-2.1, -.95, .25)]:
    bush((x, y, -.04), r, shrub)
stone((1.3, -1.25, .08), .27, mat('#cbbba8', .8, bump=.4))
stone((1.68, -1.12, .04), .14, mat('#bfae9c', .8, bump=.4))
daisies([(-1.3, -1.25), (-.75, -1.6), (.8, -1.6), (2.0, -.95), (-1.75, -.3), (1.95, .2), (-.15, .85)])
for x, y, z, s, yaw in [(1.2, -.2, 2.35, .17, 20)]:
    for side in (-1, 1):
        leaf((x, y, z), s, mat('#ffcf4a', .4), yaw=yaw + side * 90, pitch=35, width=1.0, tip=-.4)
    ball((x, y, z), s * .14, stem_wood, scale=(.8, 2.4, .8), rot=(0, 0, yaw), sub=2)

finish('not-found', look=(0, 0, .9), width=7.5, pitch=22)
