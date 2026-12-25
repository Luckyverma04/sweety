"""Register: a young plant in a pot, garden tools and a rising sun."""
from stage import *

start(63)
islet(3.0, 2.2, tufts=240, avoid=lambda x, y: math.hypot(x, y + .25) < 1.1)

# the sunrise, half hidden behind two little hills
ball((.35, 1.62, 1.45), .82, mat('#ffd06a', .5, emit=.75), sub=5)
for i in range(9):
    a = math.radians(5 + i * 21.25)
    x, z = math.cos(a), math.sin(a)
    tube([(.35 + x * 1.02, 1.62, 1.45 + z * 1.02), (.35 + x * 1.3, 1.62, 1.45 + z * 1.3)], .055,
         mat('#ffca5c', .5, emit=.55))
for x, y, rx, ry, rz, c in [(-.85, 1.25, 1.55, .6, 1.1, '#86b577'), (1.5, 1.15, 1.25, .55, .95, '#9fc483')]:
    ball((x, y, -.03), 1.0, mat(c, .85), scale=(rx, ry, rz), sub=5)

# the young plant
pot((0, -.3, 0), .74, 1.02, mat('#e58b62', .65, bump=.15, bump_scale=30))
green = [mat('#57a455', .45, sub=.15), mat('#85c25c', .45, sub=.15)]
tube([(0, -.3, .9), (.05, -.3, 1.45), (-.02, -.3, 2.0)], .055, green[0], radii=[1.3, 1, .7])
for p, size, yaw, pitch, m in [((.02, -.3, 1.42), .95, 188, 30, green[0]), ((.04, -.3, 1.62), .92, -8, 34, green[1]),
                               ((-.02, -.3, 1.95), .55, 140, 55, green[1]), ((-.02, -.3, 1.97), .5, 35, 62, green[0])]:
    leaf(p, size, m, yaw=yaw, pitch=pitch, roll=18 if yaw < 90 else -18, width=.68, curl=.2, fold=.22, tip=.5)

# watering can
teal = mat('#2f8f80', .35, coat=.4)
cx, cy = 1.75, -.35
lathe([(0, 0), (.5, 0), (.56, .05), (.53, .78), (.48, .84), (.44, .8), (0, .76)], teal, (cx, cy, 0))
tube([(cx + .35, cy, .25), (cx + .82, cy - .05, .6), (cx + 1.1, cy - .08, 1.0)], .085, teal, radii=[1.4, .9, .75])
cyl((cx + 1.16, cy - .09, 1.07), .09, .17, teal, r2=.19, rot=(0, 42, 0))
tube([(cx - .5, cy, .7), (cx - .2, cy, 1.25), (cx + .28, cy, 1.2), (cx + .4, cy, .82)], .065, teal)
ring((cx, cy, .4), .555, .022, mat('#8fd2c2', .4))

# trowel lying in the grass, spare pots and seeds
g = empty((-1.55, -1.0, .1), (0, 0, 28))
steel = mat('#cfd6dc', .28, metal=.9)
adopt(g, slab([(-.02, -.2), (.45, -.17), (.72, 0), (.45, .17), (-.02, .2)], .05, steel, bevel=.02),
      tube([(0, 0, .03), (-.18, 0, .1)], .035, steel, res=3),
      tube([(-.17, 0, .1), (-.66, 0, .1)], .085, mat('#c98c54', .5), res=3))
clay = mat('#d97e58', .7)
pot((-1.85, .0, 0), .37, .5, clay)
pot((-2.2, -.45, 0), .26, .36, clay, soil=False)
sprig((-1.85, .0, .44), .55, n=6)
seed_m = mat('#8a5a3a', .6)
for x, y in [(.95, -1.35), (1.1, -1.5), (.8, -1.56), (1.0, -1.66)]:
    ball((x, y, .04), .055, seed_m, scale=(1.3, .9, .7), rot=(0, 0, rnd(0, 180)), sub=2)
daisies([(-.8, -1.55), (2.3, .65), (-2.3, .8), (.3, -1.75)])
sparkle((-1.25, .4, 2.25), .15)
sparkle((1.55, .2, 1.9), .11)

finish('register', look=(.08, 0, .72), width=7.5, pitch=20)
