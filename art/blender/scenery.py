"""Clay landmarks: moon, house, lantern, boat."""
from kit import *
from props import slab, ring


def moon(p, r, strength=1.0):
    """A moon disc with faint grey seas."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1)
    verts = [tuple(v.co) for v in bm.verts]
    faces = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    cols = [mix(rgb('#fffbe9'), rgb('#cfd0e0'), smooth(.0, .5, fbm(x * 1.7, y * 1.7, z * 1.7 + 3)))
            for x, y, z in verts]
    m = vcol_mat(.9, 0, haze=False, emit=strength)
    obj(mesh_from(verts, faces, m, colors=cols), p, r)


def window(loc, w, h, frame_m, glow_m, parent):
    """Lit window on a wall facing -y, in the parent's coordinates."""
    x, y, z = loc
    parts = [box((x, y - .01, z), (w + .09, .05, h + .09), frame_m, bevel=.015),
             box((x, y - .035, z), (w, .04, h), glow_m, bevel=.008),
             box((x, y - .06, z), (.028, .02, h), frame_m, bevel=.005),
             box((x, y - .06, z), (w, .02, .028), frame_m, bevel=.005),
             box((x, y - .06, z - h / 2 - .06), (w + .14, .12, .05), frame_m, bevel=.015)]
    for o in parts:
        o.parent = parent


def house(p, s, yaw=0):
    root = bpy.data.objects.new('house', None)
    bpy.context.scene.collection.objects.link(root)
    root.location = p
    root.scale = (s, s, s)
    root.rotation_euler = (0, 0, math.radians(yaw))
    wall = mat('#c9a8a6', .75)
    roof_m = mat('#7a4668', .55, bump=.2)
    trim = mat('#e8d5cc', .6)
    glow = mat('#ffbe55', emit=4.2, haze=False)
    W, D, H = 1.75, 1.2, 1.0
    parts = [box((0, 0, H / 2), (W, D, H), wall, bevel=.04),
             box((0, 0, .06), (W + .1, D + .1, .14), mat('#6f6a92', .8), bevel=.03)]
    # gable triangles and roof slabs
    rise = .72
    for sx in (-1, 1):
        x = sx * (W / 2 - .03)
        parts.append(obj(mesh_from([(x, -D / 2, H - .02), (x, D / 2, H - .02), (x, 0, H + rise - .05)],
                                   [(0, 1, 2)], wall, smooth=False)))
    ang = math.degrees(math.atan2(rise, D / 2))
    length = math.hypot(rise, D / 2) + .2
    for sy in (-1, 1):
        cy, cz = sy * (D / 4 + .06), H + rise / 2 - .03
        parts.append(box((0, cy, cz), (W + .34, length, .1), roof_m, rot=(-sy * ang, 0, 0), bevel=.035))
        for k in range(1, 5):
            u = k / 5
            yy = sy * (D / 2 + .1) * (1 - u)
            zz = H - .1 + (rise + .1) * u
            parts.append(box((0, yy + sy * .03, zz + .055), (W + .35, .06, .045), roof_m, rot=(-sy * ang, 0, 0), bevel=.018))
    parts.append(tube([(-W / 2 - .18, 0, H + rise + .03), (W / 2 + .18, 0, H + rise + .03)], .05, roof_m))
    parts.append(box((.48, .14, H + rise - .02), (.22, .22, .6), mat('#8d6a86', .8), bevel=.03))
    parts.append(box((.48, .14, H + rise + .3), (.29, .29, .08), trim, bevel=.02))
    # door with a round top and a porch lamp
    door = [(-.17, 0), (.17, 0), (.17, .42)] + [(.17 * math.cos(a), .42 + .17 * math.sin(a))
                                                for a in [math.pi * i / 10 for i in range(1, 10)]] + [(-.17, .42)]
    parts.append(slab(door, .06, mat('#e8904e', .5, emit=.25), (-.05, -D / 2 + .02, .09), rot=(90, 0, 0), bevel=.012))
    parts.append(ball((.05, -D / 2 - .06, .38), .024, trim, sub=2))
    parts.append(ball((.22, -D / 2 - .07, .66), .05, glow, sub=3))
    parts.append(box((-.05, -D / 2 - .14, .06), (.56, .26, .08), trim, bevel=.02))
    for o in parts:
        o.parent = root
    for x in (-.55, .52):
        window((x, -D / 2, .55), .32, .34, trim, glow, root)
    window((0, -D / 2 - .005, H + .24), .2, .2, trim, glow, root)
    # side windows
    for sx in (-1, 1):
        for y in (0,):
            o = box((sx * (W / 2 + .01), y, .55), (.05, .34, .36), glow, bevel=.01)
            o.parent = root
            for dz, dy, hh, ww in [(.2, 0, .045, .44), (-.2, 0, .05, .46), (0, 0, .03, .34), (0, 0, .36, .03),
                                   (0, .19, .42, .045), (0, -.19, .42, .045)]:
                f = box((sx * (W / 2 + .035), y + dy, .55 + dz), (.04, ww, hh), trim, bevel=.008)
                f.parent = root
    mx = Matrix.Rotation(math.radians(yaw), 3, 'Z')
    for x, y, z, power in [(-.55, -.85, .5, 7), (.52, -.85, .5, 7), (1.1, 0, .55, 4), (-1.1, 0, .55, 4)]:
        point(Vector(p) + mx @ Vector((x, y, z)) * s, power * s, '#ffab4a', .15)
    return root


def lantern(p, h, power=6):
    x, y, z = p
    metal = mat('#3a2c48', .45, metal=.6)
    cyl((x, y, z + .04 * h), .24 * h, .08 * h, metal)
    lathe([(0, .08 * h), (.17 * h, .08 * h), (.21 * h, .35 * h), (.19 * h, .62 * h), (.14 * h, .7 * h), (0, .7 * h)],
          mat('#ffbc55', emit=3.6, haze=False), p)
    for i in range(4):
        a = i * math.pi / 2 + .6
        dx, dy = math.cos(a) * h, math.sin(a) * h
        tube([(x + dx * .19, y + dy * .19, z + .07 * h), (x + dx * .23, y + dy * .23, z + .4 * h),
              (x + dx * .16, y + dy * .16, z + .72 * h)], .018 * h, metal)
    lathe([(0, .7 * h), (.24 * h, .7 * h), (.2 * h, .76 * h), (.07 * h, .86 * h), (0, .88 * h)], metal, p)
    ring((x, y, z + .97 * h), .09 * h, .018 * h, metal, rot=(90, 0, 20))
    point((x, y - .25 * h, z + .42 * h), power, '#ffab4a', .1)


def boat(p, length, yaw=0, hull='#b96a6c', inside='#7a4a60'):
    """Little rowing boat built from cross-sections."""
    nu, nv = 40, 17
    outer, faces = [], []
    for i in range(nu):
        u = i / (nu - 1) * 2 - 1
        w = .26 * max(0, 1 - abs(u) ** 2.4) ** .7 + .012
        sheer = .2 + .09 * u * u
        for j in range(nv):
            a = math.pi + math.pi * j / (nv - 1)
            outer.append((u * .5, w * math.cos(a), sheer + sheer * math.sin(a) * (1 - .25 * u * u)))
    for i in range(nu - 1):
        for j in range(nv - 1):
            q = i * nv + j
            faces.append((q, q + nv, q + nv + 1, q + 1))
    o = obj(mesh_from(outer, faces, mat(hull, .5, coat=.2)), p, length, (0, 0, yaw))
    sm = o.modifiers.new('s', 'SOLIDIFY')
    sm.thickness = .025
    rail = mat('#e9d3c8', .55)
    for side in (0, nv - 1):
        t = tube([outer[i * nv + side] for i in range(0, nu, 3)] + [outer[(nu - 1) * nv + side]], .018, rail)
        t.parent = o
    for x in (-.17, .16):
        b = box((x, 0, .16), (.09, .48, .03), mat(inside, .6), bevel=.01)
        b.parent = o
