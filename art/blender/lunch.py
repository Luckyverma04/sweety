"""Slot picture: midday picnic on a little garden island."""
from kit import *
from props import *

reset(23)
sky([(-1, '#d8f0ee'), (-.3, '#c4ebf2'), (-.14, '#8ccdee'), (-.02, '#55ace6'), (.6, '#3488d2')],
    ambient='#d4ecff', ambient_power=.62)

RX, RY = 3.75, 2.35
grass_m = [mat('#8cba6a'), mat('#a9cd78'), mat('#6fa566')]
wood = mat('#8a5a3a')
white = mat('#fff8ee', .45)


def rim(a):
    return 1 + .05 * math.sin(a * 5) + .04 * math.sin(a * 11 + 1)


# ---- the island: turf, soil and rock in soft layers
def island_layer(z_top, z_bot, k_top, k_bot, m, wob):
    seg = 160
    verts, faces = [], []
    levels = 8
    for j in range(levels):
        v = j / (levels - 1)
        k = k_top + (k_bot - k_top) * v ** 1.6
        for i in range(seg):
            a = math.tau * i / seg
            n = 1 + wob * noise.noise(Vector((math.cos(a) * 5, math.sin(a) * 5, j * .7)))
            verts.append((RX * k * rim(a) * n * math.cos(a), RY * k * rim(a) * n * math.sin(a),
                          z_top + (z_bot - z_top) * v))
    for j in range(levels - 1):
        for i in range(seg):
            q, r = j * seg + i, j * seg + (i + 1) % seg
            faces.append((q, q + seg, r + seg, r))
    faces.append(tuple(range(seg)))
    obj(mesh_from(verts, faces, m))


island_layer(0, -.14, .985, 1.015, grass_m[0], .012)
island_layer(-.12, -.52, .97, .9, mat('#a9713f', .9, bump=1, bump_scale=9), .06)
island_layer(-.5, -2.2, .9, .3, mat('#8d7a74', .9, bump=1, bump_scale=5), .18)
for i in range(130):
    a = i / 130 * math.tau
    ball((RX * rim(a) * math.cos(a), RY * rim(a) * math.sin(a), -.08), rnd(.09, .15), grass_m[0],
         scale=(1, 1, rnd(.7, 1.1)), lumpy=.1, seed=i % 4)


def on_island(x, y, m=.9):
    return (x / RX) ** 2 + (y / RY) ** 2 < m


for _ in range(1900):
    x, y = rnd(-RX, RX), rnd(-RY, RY)
    if on_island(x, y, .96):
        tuft((x, y, -.01), rnd(.07, .16), pick(grass_m))

# ---- picnic cloth: a gently rumpled gingham
CX, CY, ang = .05, -.55, math.radians(-7)
nx, ny, W, H = 210, 140, 3.9, 2.45
verts, cols, faces = [], [], []
a_c, b_c, c_c = rgb('#fdf4e6'), rgb('#f2a68c'), rgb('#dd6a58')
for j in range(ny):
    for i in range(nx):
        u, v = i / (nx - 1) * W - W / 2, j / (ny - 1) * H - H / 2
        x = CX + u * math.cos(ang) - v * math.sin(ang)
        y = CY + u * math.sin(ang) + v * math.cos(ang)
        verts.append((x, y, .085 + .025 * fbm(u * 1.8, v * 1.8, 2)))
        sx, sy = int((u + 10) / .26) % 2, int((v + 10) / .26) % 2
        cols.append(c_c if sx and sy else b_c if sx or sy else a_c)
for j in range(ny - 1):
    for i in range(nx - 1):
        q = j * nx + i
        faces.append((q, q + 1, q + nx + 1, q + nx))
obj(mesh_from(verts, faces, vcol_mat(.95, .5), colors=cols))

# ---- salad bowl
BX, BY = -.34, -.55
lathe([(0, 0), (.45, 0), (.5, .03), (.82, .24), (1.0, .56), (1.02, .6), (.975, .615), (.93, .59), (.76, .3),
       (.45, .13), (0, .11)], mat('#fdf8f0', .22, coat=.5), (BX, BY, .11))
ring((BX, BY, .11 + .46), .945, .022, mat('#1c8575', .25, coat=.4))
ring((BX, BY, .11 + .605), .992, .022, mat('#1c8575', .25, coat=.4))
lettuce = [mat('#8fcf4a', .5, sub=.2), mat('#b6de63', .5, sub=.2), mat('#55a945', .5, sub=.2)]
# mound of greens under the toppings
ball((BX, BY, .52), .82, lettuce[2], scale=(1, 1, .38), lumpy=.12, sub=5)
for i in range(46):
    a, d = rnd(0, math.tau), math.sqrt(rnd(.05, 1)) * .7
    l = leaf((BX + d * math.cos(a), BY + d * math.sin(a), .72 + .12 * (1 - d)), rnd(.3, .42), pick(lettuce),
             yaw=math.degrees(a) + rnd(-40, 40), pitch=rnd(-5, 25), width=.85, curl=.18, fold=.25, tip=.2)


def top(dx, dy, lift=0):
    return (BX + dx, BY + dy, .88 - .2 * (dx * dx + dy * dy) + lift)


tom = mat('#e8452f', .22, coat=.5)
for dx, dy in [(-.45, .05), (.12, .36), (.5, -.12), (-.12, -.45), (.3, -.45), (-.3, .4)]:
    ball(top(dx, dy, .03), .15, tom, sub=4)
    for k in range(5):
        a = k * math.tau / 5 + dx * 3
        leaf(top(dx, dy, .175), .075, mat('#3f8a3a'), yaw=math.degrees(a), pitch=10, width=.45)
for dx, dy, tilt in [(-.05, .05, 24), (.2, .08, 34), (.1, -.18, 16), (-.55, -.22, 30), (.55, .2, 28)]:
    p = top(dx, dy, .04)
    o = cyl(p, .17, .06, mat('#3d8c46', .4), rot=(tilt, rnd(-14, 14), 0), bevel=.012)
    cyl((p[0], p[1] - .004, p[2] + .006), .148, .062, mat('#d5eda6', .35), rot=tuple(math.degrees(v) for v in o.rotation_euler), bevel=.01)
    cyl((p[0], p[1] - .006, p[2] + .01), .065, .064, mat('#eaf6c4', .3), rot=tuple(math.degrees(v) for v in o.rotation_euler), bevel=.01)
for dx, dy, yaw in [(-.25, -.14, 20), (.36, .14, -55)]:
    p = top(dx, dy, .07)
    ball(p, .17, mat('#fffaf0', .25, sub=.2), scale=(1.3, 1, .55), rot=(14, 0, yaw), sub=5)
    ball((p[0], p[1] - .02, p[2] + .078), .085, mat('#ffb21c', .3), scale=(1, 1, .42), rot=(14, 0, yaw), sub=4)
corn = mat('#ffd23f', .35, coat=.3)
for _ in range(70):
    a, d = rnd(0, math.tau), rnd(.2, .75)
    ball(top(d * math.cos(a), d * math.sin(a), rnd(-.02, .02)), .038, corn, scale=(1, .8, .9), sub=2)
for dx, dy in [(-.2, .22), (.42, -.3), (-.42, -.34)]:
    ring(top(dx, dy, .07), .13, .016, mat('#a24a86', .35), rot=(rnd(5, 25), rnd(-20, 20), 0))


# ---- glass of orange juice with straw and slice
def thin_glass():
    m = bpy.data.materials.new('glass')
    m.use_nodes = True
    t = m.node_tree
    for n in list(t.nodes):
        t.nodes.remove(n)
    lw = t.nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = .35
    gl = t.nodes.new('ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = .04
    tr = t.nodes.new('ShaderNodeBsdfTransparent')
    mx = t.nodes.new('ShaderNodeMixShader')
    out = t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(lw.outputs['Facing'], mx.inputs['Fac'])
    t.links.new(tr.outputs[0], mx.inputs[1])
    t.links.new(gl.outputs[0], mx.inputs[2])
    t.links.new(mx.outputs[0], out.inputs['Surface'])
    return m


def orange_slice(p, r, rot):
    a = cyl(p, r, .06, mat('#ff8f1f', .4), rot=rot, bevel=.015)
    cyl(p, r * .86, .064, mat('#ffe4a8', .4), rot=rot, bevel=.008)
    cyl(p, r * .74, .068, mat('#ffae2b', .25, coat=.5), rot=rot, bevel=.008)
    spokes = mat('#ffe4a8', .4)
    mx = a.rotation_euler.to_matrix()
    for i in range(8):
        t = i * math.tau / 8
        for s in (.036, -.036):
            tube([Vector(p) + mx @ Vector((0, 0, s)), Vector(p) + mx @ Vector((r * .76 * math.cos(t), r * .76 * math.sin(t), s))],
                 .007, spokes, res=2, bevel_res=2)


JX, JY = 1.14, -.5
lathe([(0, .03), (.25, .03), (.265, .08), (.325, .78), (0, .78)], mat('#ff9a14', .25, emit=.12, coat=.6), (JX, JY, .11))
lathe([(0, 0), (.28, 0), (.29, .04), (.36, 1.0), (.35, 1.02), (.34, 1.0)], thin_glass(), (JX, JY, .11))
ring((JX, JY, 1.125), .352, .012, mat('#ffffff', .1))
tube([(JX - .04, JY, .5), (JX + .14, JY, 1.3), (JX + .2, JY, 1.5), (JX + .46, JY - .05, 1.6)], .034, mat('#1c8575', .3))
orange_slice((JX - .33, JY - .08, 1.1), .21, (90, 25, 12))
orange_slice((1.95, -1.05, .15), .22, (8, 6, 0))
ball((2.2, -.45, .34), .24, mat('#ff9518', .45, bump=.35, bump_scale=40), sub=5)
leaf((2.2, -.45, .57), .26, grass_m[2], yaw=20, pitch=25)

# ---- basket with a loaf and apples
kx, ky = 1.9, .65
wicker = [mat('#c58a4c', .7), mat('#a86f3a', .7)]
for i in range(8):
    ring((kx, ky, .1 + i * .075), .5 + i * .018, .045, wicker[i % 2])
ring((kx, ky, .7), .66, .06, wicker[0])
tube([(kx - .64, ky, .68), (kx - .4, ky, 1.25), (kx, ky, 1.42), (kx + .4, ky, 1.25), (kx + .64, ky, .68)], .045, wicker[1])
ball((kx - .1, ky, .76), .34, mat('#d99a4e', .75, bump=.4), scale=(1.35, .85, .75), rot=(0, -20, 30), sub=5)
for dx, dy, col in [(.32, -.18, '#e4483a'), (.22, .22, '#9fcb46'), (-.36, -.22, '#e4483a')]:
    ball((kx + dx, ky + dy, .76), .19, mat(col, .28, coat=.4), scale=(1, 1, .92), sub=4)
    tube([(kx + dx, ky + dy, .92), (kx + dx + .03, ky + dy, 1.02)], .012, wood)

# ---- tree, fence, bushes, flowers
crown = [mat('#6aa95c', sub=.15), mat('#8abd66', sub=.15), mat('#4f9156', sub=.15)]
tree((-2.25, .65, -.02), 2.3, crown, wood, spread=.38)
for i in range(16):
    a = rnd(-math.pi, 0)
    ball((-2.25 + rnd(-.75, .75), .1 + rnd(-.15, .1), rnd(1.25, 2.05)), .065, mat('#ff8a3d', .35, coat=.3), sub=3)
for i in range(17):
    a = math.radians(32 + i * 7.2)
    x, y = RX * .88 * math.cos(a), RY * .86 * math.sin(a)
    yaw = math.degrees(math.atan2(math.cos(a) * RY, -math.sin(a) * RX))
    slab([(-.075, 0), (.075, 0), (.075, .52), (0, .64), (-.075, .52)], .05, white, (x, y, 0), bevel=.015,
         rot=(90, 0, yaw))
pts_hi = [(RX * .88 * math.cos(math.radians(32 + i * 7.2)), RY * .86 * math.sin(math.radians(32 + i * 7.2)) + .06, .36)
          for i in range(17)]
tube(pts_hi, .035, white)
for x, y, r in [(-3.05, .1, .42), (-1.15, 1.6, .36), (.1, 1.8, .3), (1.0, 1.7, .4), (2.9, .2, .4)]:
    bush((x, y, -.05), r, crown)
petals = [mat('#ffffff'), mat('#ffd13f'), mat('#ff8f8f'), mat('#c6a2ee')]
centre = mat('#f09a20')
for _ in range(170):
    x, y = rnd(-RX, RX), rnd(-RY, RY)
    cloth = abs(x - CX) < W / 2 + .1 and abs(y - CY) < H / 2 + .1
    if on_island(x, y, .94) and not cloth:
        flower((x, y, 0), rnd(.055, .085), pick(petals), centre, grass_m[2], stem=rnd(.07, .17))

for x, y, z, s, yaw in [(-1.0, -.2, 1.9, .15, 20), (2.75, -.3, 1.45, .13, -40)]:
    for side in (-1, 1):
        leaf((x, y, z), s, mat('#ffcf4a', .4), yaw=yaw + side * 90, pitch=35, width=1.0, tip=-.4)
    ball((x, y, z), s * .14, wood, scale=(.8, 2.4, .8), rot=(0, 0, yaw))

cl = mat('#ffffff', .9, emit=.22)
cloud((-4.4, 9, -1.3), 1.15, cl)
cloud((4.0, 10, -1.2), 1.3, cl)
cloud((.9, 14, -2.1), 1.1, cl)
cloud((5.2, 7, -3.4), 1.0, cl)
cloud((-5.0, 6, -3.2), .9, cl)

sun((-.45, -.55, .72), 3.0, '#fff1d6', 10)
sun((.8, .5, .4), 1.1, '#fff0c8', 10)

LOOK = Vector((.0, -.1, .78))
dist, pitch = 14.0, math.radians(21)
camera(LOOK + Vector((0, -math.cos(pitch), math.sin(pitch))) * dist, LOOK, lens=66, dof=((BX, BY - .3, .8), .9))
shoot('lunch', 720, 320, 25, samples=96, bloom=.2, bloom_from=.9, vignette=.08, contrast=1.04, saturation=.98)
