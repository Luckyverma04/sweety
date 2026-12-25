"""Verify: an opened envelope, its letter and a wax seal."""
from stage import *

start(64)
islet(3.0, 2.1, tufts=260, avoid=lambda x, y: abs(x) < 1.7 and -1.0 < y < .5)

g = empty((-.05, -.15, .1), (-10, 0, -7))
W_, H_ = 3.0, 1.85
body = mat('#f2d9ae', .7)
inside = mat('#d9b886', .8)
front = mat('#f7e3bd', .65)
paper = mat('#fffcf4', .85)


def face(pts, th, y, m, bevel=.02):
    """A flat piece standing upright (in x/z) at depth y."""
    return slab(pts, th, m, (0, y, 0), rot=(90, 0, 0), bevel=bevel)


adopt(g, face([(-W_ / 2, 0), (W_ / 2, 0), (W_ / 2, H_), (-W_ / 2, H_)], .08, .16, inside))
# open flap standing behind
adopt(g, face([(-W_ / 2 + .02, H_ - .03), (W_ / 2 - .02, H_ - .03), (.12, H_ + 1.08), (0, H_ + 1.12), (-.12, H_ + 1.08)],
              .06, .2, body))
# the letter
letter = empty((.02, .03, .65), (0, 2.5, 0))
letter.parent = g
adopt(letter, box((0, 0, .82), (2.55, .05, 1.85), paper, bevel=.02))
ink = mat('#8fbfb2', .7)
for j, L in enumerate([1.9, 1.75, 1.9, 1.25]):
    adopt(letter, tube([(-.95, -.035, 1.3 - j * .21), (-.95 + L, -.035, 1.3 - j * .21)], .026, ink, res=2))
adopt(letter, tube([(-.95, -.035, 1.55), (-.25, -.035, 1.55)], .045, mat('#2a8a79', .6), res=2))
# pocket: two side folds and the bottom fold
adopt(g, face([(-W_ / 2, 0), (-W_ / 2, H_), (.05, H_ * .47)], .055, -.03, body),
      face([(W_ / 2, 0), (-.05, H_ * .47), (W_ / 2, H_)], .055, -.031, body),
      face([(-W_ / 2, -.01), (W_ / 2, -.01), (.13, H_ * .6), (0, H_ * .635), (-.13, H_ * .6)], .06, -.085, front))
# wax seal with a leaf
wax = mat('#c4573f', .35, coat=.4)
seal = empty((0, -.17, H_ * .55), (90, 0, 0))
seal.parent = g
adopt(seal, slab(blob(.36, wob=.07, seed=5), .08, wax, (0, 0, 0), bevel=.035),
      ring((0, 0, .085), .24, .028, wax))
mark = mat('#f6c9a8', .5)
adopt(seal, leaf((-.14, -.13, .1), .39, mark, yaw=45, pitch=0, width=.62, curl=0, fold=.1))

sprig((-2.15, .35, 0), 1.3, n=8)
sprig((2.2, .1, 0), .95, n=7)
for x, y, r in [(1.9, -.9, .17), (-1.9, -.85, .22), (2.15, -.7, .1)]:
    stone((x, y, .05), r, mat('#cbbba8', .8, bump=.4))
daisies([(-1.2, -1.35), (1.25, -1.3), (.1, 1.45), (-2.4, -.2), (2.4, -.45)])
sparkle((-1.85, .2, 2.35), .2)
sparkle((1.9, .2, 1.9), .13)
sparkle((1.55, .3, 2.75), .09)

finish('verify', look=(0, 0, 1.02), width=7.3, pitch=19)
