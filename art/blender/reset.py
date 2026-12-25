"""Reset password: an opened padlock with its new key, and a plant."""
from stage import *

start(66)
islet(3.0, 2.15, tufts=280, avoid=lambda x, y: -1.5 < x < 1.6 and -1.1 < y < .4)

gold = mat('#f2b84b', .3, metal=.55, coat=.3)
steel = mat('#d3dae2', .22, metal=.9)
g = empty((-.55, -.2, .02), (0, 0, 12))
# body, a face plate and the keyhole
adopt(g, box((0, 0, .72), (1.75, .7, 1.42), gold, bevel=.3, seg=6),
      box((0, -.34, .72), (1.3, .08, 1.0), mat('#ffd178', .35, metal=.4), bevel=.2))
dark = mat('#5a4030', .5)
adopt(g, cyl((0, -.39, .82), .15, .04, dark, rot=(90, 0, 0)),
      slab([(-.055, 0), (.055, 0), (.1, -.34), (-.1, -.34)], .04, dark, (0, -.37, .8), rot=(90, 0, 0), bevel=.012))
# shackle swung open: one leg stays in the body, the other is free above it
arc = [(-.55, 0, 1.2), (-.55, 0, 1.95)]
arc += [(-.55 * math.cos(a), 0, 2.1 + .55 * math.sin(a)) for a in [math.pi * i / 8 for i in range(1, 8)]]
arc += [(.55, 0, 2.05), (.55, 0, 1.85)]
adopt(g, tube(arc, .15, steel, res=8), ball((.55, 0, 1.85), .15, steel, sub=4))
for x in (-.55, .55):
    adopt(g, cyl((x, 0, 1.45), .21, .09, steel))

key((1.1, -.55, 1.05), 1.75, mat('#2f9a86', .28, metal=.5, coat=.4), rot=(90, -38, -8))
for p, s in [((1.95, -.3, 1.95), .2), ((.45, -.2, 2.55), .13), ((2.2, -.2, 1.05), .1), ((-1.9, 0, 2.1), .1)]:
    sparkle(p, s)

pot((-2.05, .45, 0), .4, .58, mat('#e58b62', .65))
sprig((-2.05, .45, .52), 1.05, n=9)
sprig((2.0, .65, 0), .95, n=8)
for x, y, r in [(1.55, -1.05, .2), (1.85, -.85, .12), (-1.45, -1.05, .15)]:
    stone((x, y, .05), r, mat('#cbbba8', .8, bump=.4))
daisies([(.5, -1.45), (-.6, -1.55), (2.35, -.25), (.3, 1.5), (-2.4, -.45)])

finish('reset', look=(0, 0, 1.0), width=7.3, pitch=19)
