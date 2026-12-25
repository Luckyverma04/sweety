"""Login: a stone path leading to a welcoming house in the valley."""
from stage import *
from scenery import house

start(62)
PATH = [(-.45, -2.15), (-.05, -1.7), (.3, -1.25), (.28, -.78), (-.02, -.4), (.02, .02), (.22, .4)]


def on_path(x, y):
    return any(math.hypot(x - a, y - b) < .42 for a, b in PATH)


islet(3.25, 2.4, tufts=360, avoid=lambda x, y: on_path(x, y) or (abs(x - .25) < 1.2 and .4 < y < 1.9))

# rolling hills behind the house
for x, y, rx, ry, rz, c in [(-1.6, 1.45, 1.25, .75, .75, '#8cb878'), (1.75, 1.4, 1.15, .7, .6, '#7cae74'),
                            (.1, 1.85, 1.3, .45, .9, '#a9c98a')]:
    ball((x, y, -.02), 1.0, mat(c, .85), scale=(rx, ry, rz), sub=5)

house((.25, 1.05, 0), 1.08, yaw=-8)

flag = mat('#e6d8c2', .85, bump=.4)
for i, (x, y) in enumerate(PATH):
    slab(blob(.25 + .015 * (i % 2), wob=.12, seed=i * 1.7, squash=.72), .06, flag, (x, y, -.005), rnd(-20, 20), bevel=.025)

wood = mat('#8a5a3c')
pines = [mat('#2f7a5c'), mat('#43906a'), mat('#5aa274')]
for x, y, h in [(-2.45, .65, 1.9), (-1.85, 1.25, 1.55), (2.55, .55, 1.7), (-1.5, .35, .95)]:
    pine((x, y, 0), h, pick(pines), wood)
tree((2.0, .95, 0), 1.75, [mat('#77b25c', sub=.15), mat('#93c068', sub=.15), mat('#5c9c58', sub=.15)], wood)

# lamp post by the path, low fence, garden
metal = mat('#3f4a5e', .45, metal=.4)
cyl((-.75, -.5, .55), .045, 1.1, metal)
ball((-.75, -.5, 1.2), .13, mat('#ffc766', emit=3.2), sub=4)
cyl((-.75, -.5, 1.36), .19, .09, metal, r2=.03)
point((-.75, -.75, 1.2), 8, '#ffb255', .15)
white = mat('#fbf1e2', .7)
for side, xs in [(-1, [-2.55, -2.22, -1.89, -1.56]), (1, [1.3, 1.63, 1.96, 2.29, 2.62])]:
    for x in xs:
        slab([(-.06, 0), (.06, 0), (.06, .36), (0, .45), (-.06, .36)], .06, white, (x, -.35, 0), rot=(90, 0, 0), bevel=.015)
    tube([(xs[0], -.34, .25), (xs[-1], -.34, .25)], .028, white)
shrub = [mat('#5c9c5c'), mat('#7bb364'), mat('#478a5c')]
for x, y, r in [(-.95, .55, .32), (1.45, .5, .3), (-2.4, -.9, .26), (2.35, -.95, .3)]:
    bush((x, y, -.04), r, shrub)
daisies([(-1.5, -1.0), (-.95, -1.45), (1.1, -1.2), (1.7, -.85), (1.55, .05), (-1.3, -.1), (.85, -.25)])
stone((1.2, -1.75, .05), .17, mat('#cbbba8', .8, bump=.4))

finish('login', look=(0, 0, .62), width=7.6, pitch=22)
