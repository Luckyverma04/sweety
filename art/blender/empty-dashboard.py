"""Empty dashboard: four islets waiting for sunrise, breakfast, lunch and night."""
from stage import *

start(69)
wood = mat('#8a5a3c')


def spot(cx, cy, z, top='#9fc47a', seed_tufts=45):
    """One islet, built at the origin and then moved up to height z."""
    before = set(bpy.context.scene.collection.objects)
    islet(1.08, .9, 0, 0, top=top, depth=.55, tufts=seed_tufts, avoid=lambda x, y: math.hypot(x, y) < .6)
    return before, (cx, cy, z)


def place(mark):
    before, p = mark
    g = empty(p)
    for o in set(bpy.context.scene.collection.objects) - before - {g}:
        if o.parent is None:
            o.parent = g


# sunrise (back left)
m = spot(-1.62, .9, 1.12)
ball((.05, .28, .42), .48, mat('#ffcf5c', .5, emit=.7), sub=5)
for i in range(5):
    a = math.radians(30 + i * 30)
    tube([(.05 + math.cos(a) * .62, .28, .42 + math.sin(a) * .62), (.05 + math.cos(a) * .8, .28, .42 + math.sin(a) * .8)],
         .038, mat('#ffc24d', .5, emit=.5))
for x, rx, rz, c in [(-.34, .62, .5, '#82b272'), (.36, .55, .38, '#a5c985')]:
    ball((x, .02, -.02), 1.0, mat(c, .85), scale=(rx, .28, rz), sub=4)
pine((-.62, -.3, 0), .85, mat('#2f7a5c'), wood)
daisies([(.55, -.45)], .8)
place(m)

# breakfast (back right)
m = spot(1.62, .9, 1.12)
coffee_cup((-.08, -.02, .02), .36, mat('#1c7f70', .25, coat=.5), mat('#fbf4ea', .3, coat=.3))
for dx, h, ph in [(-.12, .72, 0), (.08, .9, 2.4)]:
    steam((-.08 + dx, -.02, .55), h, ph, '#eef2f8', .9, .6)
toast((.6, -.38, .09), .48, yaw=-22)
daisies([(-.72, -.3)], .8)
place(m)

# lunch (front left)
m = spot(-1.3, -1.05, -.62)
lathe([(0, 0), (.27, 0), (.5, .16), (.6, .38), (.56, .4), (.45, .2), (0, .08)], mat('#fbf4ea', .28, coat=.4), (0, 0, .02))
ball((0, 0, .34), .48, mat('#6fb04c', .5), scale=(1, 1, .34), lumpy=.14, sub=4)
for i in range(14):
    a = i * 2.4
    d = .1 + .32 * (i % 3) / 2
    leaf((d * math.cos(a), d * math.sin(a), .42), .25, mat(['#a4d357', '#7dbb4a'][i % 2], .5, sub=.2),
         yaw=math.degrees(a), pitch=18, width=.85, curl=.18, tip=.2)
for x, y in [(-.22, -.14), (.2, -.2), (.08, .2)]:
    ball((x, y, .52), .13, mat('#e8503a', .25, coat=.5), sub=4)
for x, y in [(.28, .08), (-.26, .16)]:
    cyl((x, y, .5), .13, .05, mat('#d5eda6', .35), rot=(18, 14, 0))
daisies([(.75, -.2)], .8)
place(m)

# night (front right)
m = spot(1.3, -1.05, -.62, top='#7d8fc0')
# crescent: the rim of one circle, hollowed by a second circle through the same two tips
R, OFF, tip = .56, .34, math.radians(68)
top = (R * math.cos(tip), R * math.sin(tip))
r2 = math.hypot(top[0] - OFF, top[1])
inner = math.atan2(top[1], top[0] - OFF)
pts = [(R * math.cos(a), R * math.sin(a)) for a in [tip + (math.tau - 2 * tip) * i / 40 for i in range(41)]]
pts += [(OFF + r2 * math.cos(a), r2 * math.sin(a)) for a in
        [(math.tau - inner) - (math.tau - 2 * inner) * i / 30 for i in range(1, 30)]]
slab(pts, .22, mat('#ffe3a0', .4, emit=.45), (.02, .0, .9), rot=(90, -22, -6), bevel=.08)
sparkle((.45, -.05, 1.15), .16)
sparkle((.72, -.1, 1.45), .09)
pine((-.55, .18, 0), .95, mat('#2d4f78'), wood)
pine((.62, .2, 0), .66, mat('#3b6488'), wood)
daisies([(-.35, -.52)], .8)
place(m)

# stepping stones between the four
peb = mat('#d9c7ae', .85, bump=.4)
for x, y, z, r in [(0, .95, 1.0, .17), (-1.55, -.02, .12, .14), (1.55, -.02, .12, .14), (0, -1.1, -.7, .17)]:
    stone((x, y, z), r, peb, .55)
sparkle((0, .1, .4), .2)

finish('empty-dashboard', look=(0, -.05, .34), width=7.15, pitch=26)
