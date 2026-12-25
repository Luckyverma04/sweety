"""Empty report: an open, blank notebook beside a plant."""
from stage import *

start(70)
islet(3.0, 2.15, tufts=240, avoid=lambda x, y: abs(x + .3) < 1.85 and -1.55 < y < .8)

open_book((-.35, -.4, .06), 3.3, 2.2, yaw=7, tilt=13, lines=False, cover='#e8855f')
pencil((.75, -1.55, .12), 1.7, yaw=13, color='#3aa08c')
pot((1.95, .6, 0), .55, .8, mat('#f2e6d4', .5, coat=.2))
ring((1.95, .6, .42), .53, .03, mat('#3aa08c', .4))
sprig((1.95, .6, .72), 1.5, n=11)
sprig((-2.4, .5, 0), .8, n=7)
for x, y, r in [(2.35, -.75, .17), (-2.25, -.75, .12)]:
    stone((x, y, .05), r, mat('#cbbba8', .8, bump=.4))
daisies([(-2.1, -.3), (2.05, -.55), (-.9, 1.35), (.35, 1.55)])
sparkle((-.7, .35, 1.55), .16)
sparkle((-1.55, .5, 1.1), .1)

finish('empty-report', look=(0, 0, .6), width=7.2, pitch=27)
