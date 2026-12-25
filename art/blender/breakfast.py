"""Slot picture: a breakfast table by a sunny window."""
from kit import *
from props import *

reset(5)
sky([(-1, '#cfe3b4'), (-.2, '#e8edc4'), (-.13, '#ffefc8'), (-.07, '#d9edf0'), (.1, '#a9d5ea'), (.7, '#8cc2e6')],
    ambient='#ffe3c4', ambient_power=.5, glows=[((.14, 1, -.06), '#fff1b8', 90, .9)])

CAM = (0, -6.0, 2.55)

# table: warm planks
planks = ['#b98a66', '#c49773', '#ae805f', '#caa07c']
for i in range(9):
    y = -2.6 + i * .5
    box((rnd(-.2, .2), y, -.11), (9, .485, .2), mat(planks[i % 4], .48, bump=.12, bump_scale=30), bevel=.03)

# wall with a window opening, sill, frame
wall = mat('#f7ead2', .85)
wood_w = mat('#fff6e8', .5)
Y = 2.15
box((-3.6, Y, 1.5), (3.2, .25, 5), wall, bevel=.02)
box((3.6, Y, 1.5), (3.2, .25, 5), wall, bevel=.02)
box((0, Y, -.35), (4.2, .25, 1.3), wall, bevel=.02)
box((0, Y - .12, .34), (4.3, .42, .11), wood_w, bevel=.04)
for x in (-2.02, 0, 2.02):
    box((x, Y, 1.8), (.13 if x else .07, .14, 2.9), wood_w, bevel=.025)
box((0, Y, 1.28), (4.1, .12, .055), wood_w, bevel=.02)

# curtains
curtain((-2.05, Y - .28, 2.55), .95, 2.45, mat('#f4a67c', .85, sub=.1), pinch=.42, side=-1)
curtain((2.05, Y - .28, 2.55), .95, 2.45, mat('#f4a67c', .85, sub=.1), pinch=.42, side=1)

# garden outside, softened by the lens
hill = [mat('#8fbf78'), mat('#6faa72'), mat('#a9c985')]


def outside(y, base, amp, m, phase):
    heightfield((-14, 14), (y, y + 5), 160, 24,
                lambda x, yy: base + amp * math.sin(x * .55 + phase) + .25 * fbm(x * .4, yy * .4)
                - 1.4 * smooth(y + 2, y + 5, yy) - .9 * (1 - smooth(y, y + 1.2, yy)),
                lambda x, yy, z: (1, 1, 1, 1), m)


outside(17, -1.3, .45, mat('#9fc9a8', .9), 1.0)
outside(11, -1.75, .35, hill[0], 3.4)
greens = [mat('#5e9e5c'), mat('#7db45f'), mat('#47895a')]
for x, y, h in [(-2.6, 10, 1.9), (-1.7, 11, 1.4), (2.7, 10.5, 2.2), (1.9, 12, 1.3), (.3, 13, .9)]:
    tree((x, y, -2.1), h, greens, mat('#7a5238'))
for i in range(16):
    bush((-4 + i * .55 + rnd(-.2, .2), 5 + rnd(-.4, .8), -.75 + rnd(-.2, .1)), rnd(.3, .5), greens)
bloom_m = [mat('#ffb0a0'), mat('#fff0d8'), mat('#ffd06a')]
for i in range(70):
    ball((rnd(-3, 3), rnd(4.4, 5), rnd(-.45, .05)), rnd(.03, .055), pick(bloom_m), sub=2)

# a small herb pot on the sill
pot((1.55, Y - .2, .39), .17, .25, mat('#e58f66', .7))
for i in range(9):
    frond((1.55, Y - .2, .6), rnd(.28, .42), greens[i % 3], yaw=i * 40, lean=rnd(50, 80), n=5, droop=.3, leaf_size=.34)

# ---- the meal
FOCUS = (0, -.3, .3)

# plate, toast and egg
plate((-.56, -.35, 0), .77, mat('#fbf4ea', .28, coat=.3), rim=mat('#2f8a7c', .3, coat=.3))
toast((-.69, -.22, .09), .82, yaw=14)
fried_egg((-.63, -.3, .215), .34)
for x, y, yaw in [(-.11, -.62, 20), (.03, -.3, -40), (-.23, -.82, 70)]:
    strawberry((x, y, .15), .14, yaw)

# coffee
coffee_cup((.68, -.28, 0), .44, mat('#13786c', .22, coat=.5), mat('#fbf4ea', .28, coat=.3))
for dx, h, ph in [(-.14, 1.0, 0), (.05, 1.25, 2.2), (.17, .85, 4.1)]:
    steam((.68 + dx, -.28, .66), h, ph)

# napkin and spoon
box((1.42, -.78, .02), (.5, .9, .04), mat('#e9a27e', .95, bump=.3, bump_scale=60), rot=(0, 0, -14), bevel=.015)
spoon((1.42, -.82, .07), .8, mat('#e8e2d8', .2, metal=1), yaw=76)

# vase of flowers
lathe([(0, 0), (.17, 0), (.25, .1), (.27, .25), (.2, .42), (.11, .55), (.14, .66), (.12, .66), (.1, .55), (0, .5)],
      mat('#f7efe4', .25, coat=.4), (1.62, .42, 0))
stem_m = mat('#4f8a55')
petals = [mat('#f58670', .5), mat('#ffb24d', .5), mat('#fff4e4', .5), mat('#f58670', .5)]
for i, (dx, dy, h) in enumerate([(-.28, -.1, .72), (.02, -.12, .94), (.3, 0, .7), (.14, .1, .52), (-.12, .05, .5)]):
    tube([(1.62, .42, .45), (1.62 + dx * .4, .42 + dy * .4, .45 + h * .45), (1.62 + dx, .42 + dy, .5 + h * .72)],
         .012, stem_m, res=8)
    flower((1.62 + dx, .42 + dy, .5 + h * .72), .15, petals[i % 4], mat('#e9a12e'), tilt=62, n=6)
for i in range(7):
    leaf((1.62, .42, .66), rnd(.3, .45), stem_m, yaw=i * 53, pitch=rnd(15, 55), width=.45)

# jar of honey behind the plate, and an orange
jar((-1.55, .55, 0), .3, mat('#e9a22c', .12, coat=.6), mat('#c98a56', .5))
ball((-1.95, -.2, .24), .24, mat('#f79a2e', .45, bump=.35, bump_scale=40), sub=5)
leaf((-1.93, -.22, .47), .24, stem_m, yaw=30, pitch=20)

sun((1.1, 1.3, 1.25), 3.2, '#ffdcae', 3)
area((-3.5, -3.5, 3.5), 60, '#fff0e0', 3)
area((0, 1.7, 2.4), 25, '#ffd9a0', 2, look=(0, 0, 0))

camera(CAM, (0, 0, .66), lens=49, dof=(FOCUS, .75))
shoot('breakfast', 720, 320, 25, samples=96, bloom=.3, bloom_from=.86, vignette=.16, contrast=1.05, saturation=1.0, exposure=.08)
