"""Clay household objects, food and keepsakes used by more than one picture."""
from kit import *


def slab(outline, h, m, loc=(0, 0, 0), yaw=0, bevel=.04, rot=None):
    """Extrude a 2D outline [(x, y), ...] to height h with soft edges."""
    n = len(outline)
    verts = [(x, y, 0) for x, y in outline] + [(x, y, h) for x, y in outline]
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = obj(mesh_from(verts, faces, m), loc, 1, rot or (0, 0, yaw))
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = bevel
        b.segments = 4
        b.limit_method = 'ANGLE'
        b.angle_limit = math.radians(50)
    o.modifiers.new('n', 'WEIGHTED_NORMAL')
    return o


def blob(r, n=64, wob=.1, seed=0.0, squash=1.0):
    out = []
    for i in range(n):
        a = math.tau * i / n
        k = r * (1 + wob * noise.noise(Vector((math.cos(a) * 1.7 + seed, math.sin(a) * 1.7, seed))) * 2)
        out.append((k * math.cos(a), k * math.sin(a) * squash))
    return out


def plate(p, r, m, rim=None):
    lathe([(0, 0), (r * .62, 0), (r * .72, .012), (r, .085), (r, .105), (r * .95, .11), (r * .72, .06),
           (r * .62, .05), (0, .05)], m, p)
    if rim:
        ring((p[0], p[1], p[2] + .1), r * .955, .014, rim)


def ring(p, r, thick, m, rot=(0, 0, 0)):
    pts = [(r * math.cos(a), r * math.sin(a), 0) for a in [math.tau * i / 16 for i in range(16)]]
    o = tube(pts, thick, m)
    o.data.splines[0].use_cyclic_u = True
    o.location = p
    o.rotation_euler = [math.radians(v) for v in rot]
    return o


def toast(p, s, yaw=0):
    def bread(k):
        pts = [(-.4, -.42), (0, -.44), (.4, -.42), (.43, -.1), (.42, .16)]
        pts += [(.49 - .0, .27), (.44, .40), (.27, .47), (0, .49), (-.27, .47), (-.44, .40), (-.49, .27),
                (-.42, .16), (-.43, -.1)]
        return [(x * s * k, y * s * k) for x, y in pts]
    slab(bread(1.0), .12 * s, mat('#b9702c', .7), (p[0], p[1], p[2] - .05), yaw, bevel=.04 * s)
    slab(bread(.89), .13 * s, mat('#f4c878', .85, bump=.6, bump_scale=40), (p[0], p[1], p[2] - .035), yaw,
         bevel=.025 * s)


def fried_egg(p, r):
    slab(blob(r, wob=.16, seed=2.3, squash=.86), .05, mat('#fffaf0', .3, sub=.2), p, 20, bevel=.022)
    ball((p[0] + .03, p[1] - .01, p[2] + .05), r * .36, mat('#ffab14', .12, coat=.5), scale=(1, 1, .68), sub=5)


def strawberry(p, r, yaw=0, lying=True):
    red = mat('#e4473c', .38, coat=.3)
    prof = [(0, -1.25), (.3, -1.12), (.66, -.66), (.92, -.05), (.97, .45), (.76, .8), (.35, .9), (0, .82)]
    o = lathe([(a * r, z * r) for a, z in prof], red, p, rot=(70 if lying else 0, 0, yaw), seg=40)
    seed_m = mat('#ffd98a', .5)
    for i in range(34):
        u = (i + .5) / 34
        z = -1.05 + u * 1.65
        a = i * 2.4
        k = next((prof[j][0] + (prof[j + 1][0] - prof[j][0]) * (z - prof[j][1]) / (prof[j + 1][1] - prof[j][1])
                  for j in range(len(prof) - 1) if prof[j][1] <= z <= prof[j + 1][1]), .5)
        s = ball((k * r * math.cos(a), k * r * math.sin(a), z * r), r * .055, seed_m, scale=(1, 1, 1.5), sub=1)
        s.parent = o
    green = mat('#4d8f4a', .6)
    for i in range(6):
        l = leaf((0, 0, .86 * r), r * .95, green, yaw=i * 60, pitch=8, width=.5, curl=.2)
        l.parent = o
    return o


def coffee_cup(p, r, m, saucer_m):
    x, y, z = p
    plate((x, y, z), r * 1.55, saucer_m)
    h = r * 1.3
    z += .05
    lathe([(0, 0), (r * .66, 0), (r * .78, .04 * h), (r * .97, .45 * h), (r, h - .02), (r * .965, h + .012),
           (r * .905, h - .012), (r * .89, h * .5), (0, h * .4)], m, (x, y, z))
    lathe([(0, h * .86), (r * .6, h * .86), (r * .9, h * .862)], mat('#3a1c0e', .08, coat=.5), (x, y, z))
    ring((x, y, z + h * .864), r * .83, .022, mat('#b97b3e', .35))
    tube([(x + r * .9, y, z + h * .8), (x + r * 1.38, y - r * .1, z + h * .76), (x + r * 1.42, y - r * .1, z + h * .42),
          (x + r * .82, y, z + h * .24)], r * .12, m)


def steam(p, h, phase, color='#ffffff', strength=.95, peak=.34):
    """A rising ribbon of steam: thick in the middle, gone at both ends."""
    m = bpy.data.materials.new('steam')
    m.use_nodes = True
    t = m.node_tree
    for n in list(t.nodes):
        t.nodes.remove(n)
    tc = t.nodes.new('ShaderNodeTexCoord')
    sep = t.nodes.new('ShaderNodeSeparateXYZ')
    t.links.new(tc.outputs['Object'], sep.inputs[0])
    mr = t.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = 0
    mr.inputs['From Max'].default_value = h
    t.links.new(sep.outputs['Z'], mr.inputs['Value'])
    ramp = t.nodes.new('ShaderNodeValToRGB')
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0, (0, 0, 0, 1)
    els[1].position, els[1].color = 1, (0, 0, 0, 1)
    e = els.new(.3)
    e.color = (peak, peak, peak, 1)
    t.links.new(mr.outputs[0], ramp.inputs[0])
    lw = t.nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = .5
    inv = t.nodes.new('ShaderNodeMath')
    inv.operation = 'SUBTRACT'
    inv.inputs[0].default_value = 1
    t.links.new(lw.outputs['Facing'], inv.inputs[1])
    a = t.nodes.new('ShaderNodeMath')
    a.operation = 'MULTIPLY'
    t.links.new(ramp.outputs[0], a.inputs[0])
    t.links.new(inv.outputs[0], a.inputs[1])
    em = t.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = rgb(color)
    em.inputs['Strength'].default_value = strength
    tr = t.nodes.new('ShaderNodeBsdfTransparent')
    mx = t.nodes.new('ShaderNodeMixShader')
    out = t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(a.outputs[0], mx.inputs['Fac'])
    t.links.new(tr.outputs[0], mx.inputs[1])
    t.links.new(em.outputs[0], mx.inputs[2])
    t.links.new(mx.outputs[0], out.inputs['Surface'])
    pts, radii = [], []
    for i in range(9):
        u = i / 8
        pts.append((.11 * math.sin(u * 7 + phase) * (.3 + u), .06 * math.cos(u * 6 + phase), u * h))
        radii.append(.35 + math.sin(math.pi * u * .9) * 1.0)
    o = tube(pts, .045, m, radii=radii)
    o.location = p
    o.visible_shadow = False
    return o


def spoon(p, length, m, yaw=0):
    a = math.radians(yaw)
    d = Vector((math.cos(a), math.sin(a), 0))
    p = Vector(p)
    tube([p - d * length * .5, p - d * length * .1, p + d * length * .2], .025, m, radii=[1.5, .9, .8])
    ball(tuple(p + d * length * .34), length * .15, m, scale=(1, .68, .25), rot=(0, 0, yaw), sub=4)


def jar(p, r, m, lid_m):
    x, y, z = p
    lathe([(0, 0), (r * .85, 0), (r, .08), (r, r * 1.45), (r * .72, r * 1.78), (r * .72, r * 1.9), (0, r * 1.9)],
          m, p)
    cyl((x, y, z + r * 2.02), r * .82, r * .32, lid_m, bevel=.035)


def pot(p, r, h, m, soil=True):
    lathe([(0, 0), (r * .68, 0), (r * .76, .02), (r * .95, h * .76), (r * 1.1, h * .77), (r * 1.1, h),
           (r * .96, h + .012), (r * .88, h - .03), (0, h - .05)], m, p)
    if soil:
        cyl((p[0], p[1], p[2] + h - .045), r * .9, .03, mat('#5b3a2a', .95, bump=1, bump_scale=30), bevel=.01)


def curtain(top, width, length, m, pinch=.45, side=1, folds=5):
    """A tied-back curtain hanging from `top` (its centre), drawn towards `side`."""
    nu, nv = 80, 50
    verts, faces = [], []
    for j in range(nv):
        v = j / (nv - 1)
        waist = math.exp(-((v - .68) / .2) ** 2)
        w = width * (1 - (1 - pinch) * waist)
        for i in range(nu):
            u = i / (nu - 1)
            x = top[0] + side * (width / 2 - w * (1 - u))
            y = top[1] + .09 * math.sin(u * folds * math.tau) * (1 - .4 * waist) + .02 * math.sin(v * 9 + u * 4)
            verts.append((x, y, top[2] - v * length))
    for j in range(nv - 1):
        for i in range(nu - 1):
            a = j * nu + i
            faces.append((a, a + 1, a + nu + 1, a + nu))
    obj(mesh_from(verts, faces, m))
    tx = top[0] + side * (width / 2 - width * pinch / 2)
    box((tx, top[1] - .02, top[2] - .68 * length), (width * pinch + .08, .27, .1), mat('#fff2df', .7), bevel=.04)


def empty(loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    """A handle to move several parts together (set part.parent = handle)."""
    e = bpy.data.objects.new('grp', None)
    bpy.context.scene.collection.objects.link(e)
    e.location = loc
    e.rotation_euler = [math.radians(a) for a in rot]
    e.scale = (scale,) * 3
    return e


def adopt(parent, *parts):
    for o in parts:
        o.parent = parent
    return parent


def round_rect(w, h, r, n=8):
    pts = []
    for cx, cy, a0 in [(w / 2 - r, -h / 2 + r, -90), (w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90),
                       (-w / 2 + r, -h / 2 + r, 180)]:
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def open_book(loc, w=3.0, d=2.0, yaw=0, tilt=0, lines=True, cover='#1c7a6c'):
    """A diary lying open: cover, two gently arched page blocks, a ribbon."""
    g = empty(loc, (tilt, 0, yaw))
    paper = mat('#fffaf0', .85)
    edge = mat('#efe3cc', .85)
    adopt(g, slab(round_rect(w + .16, d + .16, .1), .09, mat(cover, .45, coat=.3), (0, 0, 0), bevel=.035))

    def top(x):
        u = abs(x) / (w / 2)
        return .1 + .06 + .17 * math.sin(math.pi * min(u * 1.25, 1) * .62) * (1 - .25 * u)

    for side in (-1, 1):
        nx = 40
        xs = [side * (w / 2 - .02) * i / (nx - 1) for i in range(nx)]
        verts = []
        for x in xs:
            verts += [(x, -d / 2, .09), (x, -d / 2, top(x)), (x, d / 2, top(x)), (x, d / 2, .09)]
        faces = []
        for i in range(nx - 1):
            a, b = i * 4, (i + 1) * 4
            for p, q in [(1, 2), (0, 1), (2, 3)]:
                f = (a + p, b + p, b + q, a + q)
                faces.append(f if side > 0 else f[::-1])
        e = (nx - 1) * 4
        faces.append((e, e + 1, e + 2, e + 3) if side < 0 else (e + 3, e + 2, e + 1, e))
        adopt(g, obj(mesh_from(verts, faces, paper, smooth=False)))
        for k in (.13, .17):
            adopt(g, tube([(side * .03, -d / 2 - .002, k), (side * (w / 2 - .02), -d / 2 - .002, k)], .006, edge, res=2))
        if lines:
            ink = mat('#8fbfb2', .7)
            for j in range(6):
                y = d * .26 - j * d * .115
                x0, x1 = side * .18, side * (w / 2 - .2 - (.3 if j % 3 == 2 else 0) * (side > 0))
                adopt(g, tube([(x0 + (x1 - x0) * t, y, top(x0 + (x1 - x0) * t) + .004) for t in
                               [i / 7 for i in range(8)]], .013, ink, res=4, bevel_res=2))
            head = mat('#2a8a79', .6)
            x0, x1 = side * .18, side * (w * .28)
            adopt(g, tube([(x0, d * .39, top(x0) + .006), ((x0 + x1) / 2, d * .39, top((x0 + x1) / 2) + .006),
                           (x1, d * .39, top(x1) + .006)], .032, head, res=5))
    ribbon = mat('#f08a6c', .6)
    adopt(g, tube([(.02, d * .45, top(0) + .02), (.05, 0, top(0) + .025), (.1, -d * .45, top(.1) + .03),
                   (.16, -d * .56, .1), (.2, -d * .66, .02)], .024, ribbon))
    return g


def pencil(loc, length, yaw=0, roll=0, color='#f4b942'):
    g = empty(loc, (0, 0, yaw))
    r = length * .038
    body = cyl((0, 0, 0), r, length * .72, mat(color, .4, coat=.3), seg=6, rot=(0, 90, 0), bevel=.008)
    wood = cyl((length * .43, 0, 0), r * .96, length * .14, mat('#eac69c', .7), r2=r * .24, rot=(0, 90, 0), bevel=0)
    lead = cyl((length * .515, 0, 0), r * .24, length * .032, mat('#3d4a5c', .4), r2=0.002, rot=(0, 90, 0), bevel=0)
    band = cyl((-length * .38, 0, 0), r * 1.04, length * .06, mat('#d9dde2', .25, metal=1), rot=(0, 90, 0), bevel=.008)
    rub = cyl((-length * .445, 0, 0), r, length * .09, mat('#f29a8a', .7), rot=(0, 90, 0), bevel=r * .6)
    adopt(g, body, wood, lead, band, rub)
    return g


def key(loc, length, m, rot=(0, 0, 0)):
    """An old-fashioned key lying along x in its own frame (bow at -x)."""
    g = empty(loc, rot)
    r = length * .055
    bow = ring((-length * .34, 0, 0), length * .17, r * 1.1, m)
    inner = ring((-length * .34, 0, 0), length * .065, r * .5, m)
    shaft = tube([(-length * .17, 0, 0), (length * .46, 0, 0)], r, m, res=2)
    collar = cyl((-length * .13, 0, 0), r * 1.8, r * 1.2, m, rot=(0, 90, 0))
    teeth = [box((length * x, -length * h / 2 - r * .4, 0), (length * .065, length * h, r * 1.5), m, bevel=r * .4)
             for x, h in [(.28, .1), (.385, .15)]]
    spokes = [tube([(-length * .34, -length * .17, 0), (-length * .34, length * .17, 0)], r * .45, m, res=2),
              tube([(-length * .51, 0, 0), (-length * .17, 0, 0)], r * .45, m, res=2)]
    adopt(g, bow, inner, shaft, collar, *teeth, *spokes)
    return g


def sparkle(p, s, m=None, yaw=0):
    """Four-pointed clay twinkle facing the camera (-y)."""
    m = m or mat('#ffd36b', .35, emit=.6)
    pts = []
    for i in range(32):
        a = math.tau * i / 32
        r = s * (.14 + .86 * abs(math.cos(2 * a)) ** 5)
        pts.append((r * math.cos(a), r * math.sin(a)))
    return slab(pts, s * .16, m, p, rot=(90, yaw, 0), bevel=s * .05)
