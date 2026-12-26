"""Readings: an open diary, a pencil and a small desk calendar."""
from stage import *

start(61)
islet(3.1, 2.15, tufts=200, avoid=lambda x, y: abs(x + .35) < 1.8 and -1.5 < y < .8)

open_book((-.4, -.45, .06), 3.2, 2.1, yaw=-8, tilt=13)
pencil((1.05, -1.3, .17), 1.9, yaw=28)

# desk calendar: a leaning card on a wedge, with a grid of day tiles
g = empty((1.6, .55, 0), (0, 0, -20))
card = empty((0, 0, .82), (-12, 0, 0))
card.parent = g
adopt(card, box((0, 0, 0), (1.5, .14, 1.45), mat('#fffaf0', .8), bevel=.06),
      box((0, -.015, .55), (1.52, .15, .34), mat('#f08a6c', .5), bevel=.05))
for x in (-.42, .42):
    adopt(card, ring((x, -.02, .74), .11, .028, mat('#c9ced6', .25, metal=1), rot=(0, 90, 0)))
for r in range(4):
    for c in range(5):
        colour = '#2a8a79' if (r, c) == (2, 1) else '#9fd8c6' if r < 2 or (r == 2 and c < 1) else '#e9e2d2'
        adopt(card, box((-.52 + c * .26, -.085, .2 - r * .23), (.18, .05, .16), mat(colour, .55), bevel=.025))
adopt(g, box((0, .22, .06), (1.66, .72, .14), mat('#1c7a6c', .5, coat=.2), bevel=.06))

pot((-2.2, .55, 0), .42, .62, mat('#e8936a', .7))
sprig((-2.2, .55, .56), 1.15, n=9)
daisies([(-2.25, -.85), (2.45, -.3), (.2, 1.6)])
stone((2.15, -.95, .05), .2, mat('#cbbba8', .8, bump=.4))
sparkle((.55, .9, 2.0), .17)
sparkle((-1.2, .8, 1.85), .11)

finish('readings', look=(-.1, 0, .45), width=7.2, pitch=27)
