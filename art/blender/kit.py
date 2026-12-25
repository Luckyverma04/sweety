"""Shared building blocks for Sweety's pre-rendered artwork.

Every picture is one short script that imports this kit, places objects and calls
shoot().  Run from this folder:

    v/bin/python morning.py            final render -> ../masters/*.png, ../out/*.webp
    v/bin/python morning.py --draft    half size, few samples -> drafts/*.png

Needs: bpy 5.x, numpy, pillow.  All geometry is made here in code: no downloaded
assets, so the pictures are our own work.
"""
import io
import math
import os
import random
import sys
import time

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
MASTERS = os.path.join(HERE, '..', 'masters')
OUT = os.path.join(HERE, '..', 'out')
DRAFTS = os.path.join(HERE, 'drafts')
DRAFT = '--draft' in sys.argv

_cache = {}
_haze = None


def reset(seed=1):
    global _haze
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _cache.clear()
    _haze = None
    random.seed(seed)


def rnd(a, b):
    return random.uniform(a, b)


def pick(seq):
    return random.choice(seq)


# ------------------------------------------------------------------ materials

def rgb(h, a=1.0):
    """'#rrggbb' (sRGB) -> linear RGBA."""
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in c) + (a,)


def mat(color, rough=.62, emit=0.0, sub=0.0, metal=0.0, glass=0.0, spec=.35, bump=0.0,
        bump_scale=18, coat=0.0, haze=True, key=None):
    """Soft 'clay' material.  Cached, so the same arguments give one material."""
    k = (color, rough, emit, sub, metal, glass, spec, bump, bump_scale, coat, haze, key)
    if k in _cache:
        return _cache[k]
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = rgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Specular IOR Level'].default_value = spec
    b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = rgb(color)
        b.inputs['Emission Strength'].default_value = emit
    if sub:
        b.inputs['Subsurface Weight'].default_value = sub
        b.inputs['Subsurface Scale'].default_value = .12
    if glass:
        b.inputs['Transmission Weight'].default_value = glass
        b.inputs['IOR'].default_value = 1.35
    if bump:
        add_bump(m, bump, bump_scale)
    m['haze'] = haze
    _cache[k] = m
    return m


def add_bump(m, strength, scale):
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    geo = t.nodes.new('ShaderNodeNewGeometry')
    n = t.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = scale
    bp = t.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = strength
    bp.inputs['Distance'].default_value = .05
    t.links.new(geo.outputs['Position'], n.inputs['Vector'])
    t.links.new(n.outputs['Fac'], bp.inputs['Height'])
    t.links.new(bp.outputs['Normal'], b.inputs['Normal'])


def vcol_mat(rough=.8, bump=.25, haze=True, emit=0.0):
    """Material coloured by the mesh's 'c' colour attribute (terrain, striped cloth)."""
    k = ('vcol', rough, bump, haze, emit)
    if k in _cache:
        return _cache[k]
    m = mat('#ffffff', rough=rough, spec=.2, haze=haze, key=k)
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    a = t.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'c'
    t.links.new(a.outputs['Color'], b.inputs['Base Color'])
    if emit:
        t.links.new(a.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = emit
    if bump:
        add_bump(m, bump, 9)
    _cache[k] = m
    return m


def water(color, rough=.07, ripple=.25, scale=(1.2, 5.0)):
    """Dark glossy water whose ripples are stretched sideways."""
    m = mat(color, rough=rough, spec=.9, haze=False, key=('water', ripple, scale))
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['IOR'].default_value = 1.6
    geo = t.nodes.new('ShaderNodeNewGeometry')
    mp = t.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (scale[0], scale[1], 1)
    n = t.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = 1.0
    bp = t.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = ripple
    bp.inputs['Distance'].default_value = .12
    t.links.new(geo.outputs['Position'], mp.inputs['Vector'])
    t.links.new(mp.outputs[0], n.inputs['Vector'])
    t.links.new(n.outputs['Fac'], bp.inputs['Height'])
    t.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def haze(color, near, far, amount=.85, strength=1.0):
    """Aerial perspective: fade materials towards `color` with distance."""
    global _haze
    _haze = (color, near, far, amount, strength)


def _apply_haze():
    if not _haze:
        return
    color, near, far, amount, strength = _haze
    for m in bpy.data.materials:
        if not m.get('haze'):
            continue
        t = m.node_tree
        out = t.nodes['Material Output']
        src = out.inputs['Surface'].links[0].from_socket
        cam = t.nodes.new('ShaderNodeCameraData')
        mr = t.nodes.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = near
        mr.inputs['From Max'].default_value = far
        mr.inputs['To Max'].default_value = amount
        lp = t.nodes.new('ShaderNodeLightPath')
        mul = t.nodes.new('ShaderNodeMath')
        mul.operation = 'MULTIPLY'
        em = t.nodes.new('ShaderNodeEmission')
        em.inputs['Color'].default_value = rgb(color)
        em.inputs['Strength'].default_value = strength
        mix = t.nodes.new('ShaderNodeMixShader')
        t.links.new(cam.outputs['View Distance'], mr.inputs['Value'])
        t.links.new(mr.outputs[0], mul.inputs[0])
        t.links.new(lp.outputs['Is Camera Ray'], mul.inputs[1])
        t.links.new(mul.outputs[0], mix.inputs['Fac'])
        t.links.new(src, mix.inputs[1])
        t.links.new(em.outputs[0], mix.inputs[2])
        t.links.new(mix.outputs[0], out.inputs['Surface'])


# ------------------------------------------------------------------- geometry

def obj(mesh, loc=(0, 0, 0), scale=1.0, rot=(0, 0, 0), name='o'):
    """Instance a mesh.  rot in degrees; scale a number or (x, y, z)."""
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def _finish(bm, m, smooth=True, name='g'):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if m:
        me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = smooth
    return me


def mesh_from(verts, faces, m=None, smooth=True, colors=None):
    me = bpy.data.meshes.new('g')
    me.from_pydata(verts, [], faces)
    me.update()
    if m:
        me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = smooth
    if colors is not None:
        at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
        at.data.foreach_set('color', np.array(colors, 'f').ravel())
    return me


def ico_mesh(m, sub=3, lumpy=0.0, seed=0.0, freq=1.6):
    """Unit icosphere, optionally pushed around by noise (stones, foliage)."""
    k = ('ico', m.name, sub, lumpy, seed, freq)
    if k not in _cache:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
        if lumpy:
            for v in bm.verts:
                v.co *= 1 + lumpy * noise.noise(v.co * freq + Vector((seed, seed * 2, 7)))
        _cache[k] = _finish(bm, m)
    return _cache[k]


def ball(p, r, m, scale=(1, 1, 1), rot=(0, 0, 0), sub=3, lumpy=0.0, seed=0.0, freq=1.6):
    return obj(ico_mesh(m, sub, lumpy, seed, freq), p, tuple(r * s for s in scale), rot)


def box(p, size, m, rot=(0, 0, 0), bevel=.06, seg=4):
    """Rounded box of full dimensions `size`, centred on p."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    b = min(bevel, min(size) * .49)
    if b > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=seg, affect='EDGES', profile=.5)
    me = _finish(bm, m)
    o = obj(me, p, 1, rot)
    o.modifiers.new('n', 'WEIGHTED_NORMAL').keep_sharp = False
    return o


def lathe(profile, m, p=(0, 0, 0), seg=72, rot=(0, 0, 0), scale=1.0):
    """Surface of revolution from [(radius, z), ...]: cups, bowls, plates, pots."""
    verts, faces = [], []
    n = len(profile)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        verts += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for i in range(seg):
        j = (i + 1) % seg
        for k in range(n - 1):
            faces.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    return obj(mesh_from(verts, faces, m), p, scale, rot)


def cyl(p, r, h, m, r2=None, bevel=.03, seg=48, rot=(0, 0, 0)):
    """Capped cylinder / cone with rounded rims, centred on p."""
    r2 = r if r2 is None else r2
    b = min(bevel, r * .9, max(r2 * .9, .001), h * .45)
    prof = [(0, -h / 2), (r - b, -h / 2), (r - b * .3, -h / 2 + b * .3), (r + (r2 - r) * b / h, -h / 2 + b),
            (r2 + (r - r2) * b / h, h / 2 - b), (r2 - b * .3, h / 2 - b * .3), (max(r2 - b, 0), h / 2), (0, h / 2)]
    return lathe(prof, m, p, seg, rot)


def tube(points, r, m, radii=None, res=12, bevel_res=5):
    """Smooth tube through points (stems, handles, cables, paths of steam)."""
    c = bpy.data.curves.new('c', 'CURVE')
    c.dimensions = '3D'
    c.bevel_depth = r
    c.bevel_resolution = bevel_res
    c.resolution_u = res
    c.use_fill_caps = True
    s = c.splines.new('BEZIER')
    s.bezier_points.add(len(points) - 1)
    for i, (pt, co) in enumerate(zip(s.bezier_points, points)):
        pt.co = co
        pt.handle_left_type = pt.handle_right_type = 'AUTO'
        if radii:
            pt.radius = radii[i]
    c.materials.append(m)
    o = bpy.data.objects.new('t', c)
    bpy.context.scene.collection.objects.link(o)
    return o


def heightfield(xr, yr, nx, ny, f, color, m=None):
    """Ground from height f(x, y); color(x, y, z) -> linear RGBA per vertex."""
    xs = np.linspace(xr[0], xr[1], nx)
    ys = np.linspace(yr[0], yr[1], ny)
    verts, cols, faces = [], [], []
    for y in ys:
        for x in xs:
            z = f(x, y)
            verts.append((x, y, z))
            cols.append(color(x, y, z))
    for j in range(ny - 1):
        for i in range(nx - 1):
            a = j * nx + i
            faces.append((a, a + 1, a + nx + 1, a + nx))
    return obj(mesh_from(verts, faces, m or vcol_mat(), colors=cols))


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(4))


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def fbm(x, y, z=0.0, octaves=4):
    return noise.fractal(Vector((x, y, z)), 1.0, 2.0, octaves)


# -------------------------------------------------------------------- nature

def leaf_mesh(m, width=.42, curl=.25, fold=.18, tip=1.0):
    """A leaf 1 unit long along +x, cupped and drooping."""
    k = ('leaf', m.name, width, curl, fold, tip)
    if k not in _cache:
        nu, nv = 16, 9
        verts, faces = [], []
        for i in range(nu):
            u = i / (nu - 1)
            w = width * math.sin(math.pi * min(u * .96 + .02, 1)) ** .8 * (1 - .35 * u * tip)
            for j in range(nv):
                v = j / (nv - 1) * 2 - 1
                verts.append((u, v * w / 2, -curl * u * u + fold * abs(v) * w - .012 * (abs(v) < .1)))
        for i in range(nu - 1):
            for j in range(nv - 1):
                a = i * nv + j
                faces.append((a, a + nv, a + nv + 1, a + 1))
        _cache[k] = mesh_from(verts, faces, m)
    return _cache[k]


def leaf(p, size, m, yaw=0, pitch=0, roll=0, **kw):
    return obj(leaf_mesh(m, **kw), p, size, (roll, -pitch, yaw))


def frond(p, length, m, yaw=0, lean=40, n=9, droop=.55, leaf_size=.26, stem=None):
    """A curved branch with paired leaves (fern / eucalyptus-like botanicals)."""
    p = Vector(p)
    d = Vector((math.cos(math.radians(yaw)), math.sin(math.radians(yaw)), 0))
    up = Vector((0, 0, 1))
    el = math.radians(lean)
    pts = []
    for i in range(6):
        u = i / 5
        pts.append(p + d * (math.cos(el) * u * length) + up * (math.sin(el) * u * length - droop * u * u * length))
    tube(pts, .012 * length, stem or m, radii=[1.4, 1.2, 1, .8, .6, .3], res=6, bevel_res=3)
    for i in range(1, n):
        u = i / n
        a, b = int(u * 5), min(int(u * 5) + 1, 5)
        q = pts[a].lerp(pts[b], u * 5 - a)
        s = leaf_size * length * (1 - .55 * u) * rnd(.85, 1.15)
        for side in (-1, 1):
            leaf(q, s, m, yaw=yaw + side * rnd(40, 70), pitch=rnd(0, 30), roll=side * rnd(5, 25), width=.55, tip=.6)
    leaf(pts[-1], leaf_size * length * .5, m, yaw=yaw, pitch=-10, width=.5)


def pine_mesh(m, seed, tiers=5):
    """Layered conifer 1 unit tall, with a soft scalloped skirt on each tier."""
    k = ('pine', m.name, seed, tiers)
    if k not in _cache:
        verts, faces = [], []
        seg = 40
        for t in range(tiers):
            u = t / tiers
            z0 = .12 + u * .72
            r = .30 * (1 - u * .72)
            h = .34 * (1 - u * .25)
            prof = [(0, .05), (.55, -.015), (.92, -.02), (1.0, .03), (.8, .16), (.52, .42), (.28, .68), (.09, .93), (0, 1.0)]
            base = len(verts)
            n = len(prof)
            for i in range(seg):
                a = 2 * math.pi * i / seg + t * .7
                sc = 1 + .09 * math.sin(a * 9) + .06 * noise.noise(Vector((i * .7, t * 3.1, seed)))
                for pr, pz in prof:
                    edge = pr if pr > .7 else 0
                    verts.append((pr * r * sc * math.cos(a), pr * r * sc * math.sin(a),
                                  z0 + pz * h - .025 * edge * max(0, math.sin(a * 9))))
            for i in range(seg):
                j = (i + 1) % seg
                for q in range(n - 1):
                    faces.append((base + i * n + q, base + j * n + q, base + j * n + q + 1, base + i * n + q + 1))
        _cache[k] = mesh_from(verts, faces, m)
    return _cache[k]


def pine(p, h, leaf_m, wood_m, seed=None):
    seed = random.randrange(4) if seed is None else seed
    obj(pine_mesh(leaf_m, seed), p, h, (0, 0, rnd(0, 360)))
    cyl((p[0], p[1], p[2] + .09 * h), .045 * h, .2 * h, wood_m, bevel=.01 * h, seg=16)


def bush(p, r, mats, n=9, flat=.8):
    for i in range(n):
        a = rnd(0, math.tau)
        d = math.sqrt(rnd(0, 1)) * r
        s = r * rnd(.35, .62)
        ball((p[0] + d * math.cos(a), p[1] + d * math.sin(a) * .7, p[2] + s * .55 + rnd(0, r * .25) * (1 - d / r)),
             s, pick(mats), scale=(1, 1, flat), lumpy=.16, seed=random.randrange(3), freq=3.2, sub=4)


def tree(p, h, mats, wood_m, spread=.36):
    """Round-crowned tree of total height h."""
    x, y, z = p
    tube([(x, y, z), (x + .02 * h, y, z + .28 * h), (x - .01 * h, y, z + .55 * h)], .045 * h, wood_m, radii=[1.3, .9, .7])
    for dx in (-.16, .15):
        tube([(x, y, z + .32 * h), (x + dx * h, y, z + .58 * h)], .02 * h, wood_m, radii=[1, .5])
    lobes = [(0, 0, .72, 1), (-.62, .1, .62, .68), (.64, 0, .64, .7), (.05, -.35, .6, .62), (-.3, 0, .9, .62),
             (.33, .1, .88, .6), (0, .4, .66, .7)]
    for i, (dx, dy, dz, s) in enumerate(lobes):
        ball((x + dx * spread * h, y + dy * spread * h, z + dz * h), spread * h * s * .78, mats[i % len(mats)],
             lumpy=.11, seed=i % 3, freq=3.4, sub=5)


def tuft(p, h, m, n=7, spread=.5):
    """A clump of grass blades."""
    k = ('tuft', m.name, n, spread, random.randrange(5))
    if k not in _cache:
        verts, faces = [], []
        for _ in range(n):
            a = rnd(0, math.tau)
            lean = rnd(.1, spread)
            tall = rnd(.6, 1.0)
            bx, by = rnd(-.15, .15), rnd(-.15, .15)
            dx, dy = math.cos(a), math.sin(a)
            base = len(verts)
            for i in range(5):
                u = i / 4
                w = .06 * (1 - u) + .004
                c = (bx + dx * lean * u * u, by + dy * lean * u * u, tall * (u - .15 * u * u))
                verts += [(c[0] - dy * w, c[1] + dx * w, c[2]), (c[0] + dy * w, c[1] - dx * w, c[2])]
            for i in range(4):
                q = base + i * 2
                faces.append((q, q + 1, q + 3, q + 2))
        _cache[k] = mesh_from(verts, faces, m)
    obj(_cache[k], p, h, (0, 0, rnd(0, 360)))


def flower(p, size, petal_m, centre_m, stem_m=None, tilt=18, stem=0.0, n=6):
    """Little five/six petal flower; `stem` > 0 lifts the head on a stalk."""
    x, y, z = p
    if stem:
        tube([(x, y, z), (x + rnd(-.1, .1) * stem, y, z + stem * .55), (x + rnd(-.15, .15) * stem, y, z + stem)],
             size * .09, stem_m, res=5, bevel_res=2)
        z += stem
    head = bpy.data.objects.new('head', None)
    bpy.context.scene.collection.objects.link(head)
    head.location = (x, y, z)
    head.rotation_euler = (math.radians(tilt + rnd(-10, 10)), math.radians(rnd(-15, 15)), rnd(0, 6))
    for i in range(n):
        o = leaf((0, 0, 0), size, petal_m, yaw=i * 360 / n, pitch=14, width=.66, curl=.05, tip=0)
        o.parent = head
    c = ball((0, 0, size * .12), size * .27, centre_m, scale=(1, 1, .7), sub=2)
    c.parent = head


def stone(p, r, m, squash=.6):
    ball(p, r, m, scale=(1, rnd(.75, 1.2), squash), rot=(0, 0, rnd(0, 360)), lumpy=.28, seed=random.randrange(6), sub=4)


def cloud(p, s, m, seed=None):
    """One soft clay cloud: overlapping puffs welded by a voxel remesh."""
    puffs = [(0, 0, .12, .5), (.55, 0, -.02, .36), (-.52, 0, -.03, .38), (.22, .05, .3, .34), (-.2, .05, .24, .3),
             (-.95, 0, -.16, .22), (.98, 0, -.15, .23), (.0, -.1, -.08, .42), (.5, .05, .12, .26)]
    bm = bmesh.new()
    for dx, dy, dz, r in puffs:
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r * rnd(.85, 1.15), matrix=Matrix.Translation(
            (dx * rnd(.9, 1.1), dy, dz)))
    for v in bm.verts:
        v.co.z = max(v.co.z, -.26 + .02 * math.sin(v.co.x * 7))
    o = obj(_finish(bm, m), p, s)
    r = o.modifiers.new('r', 'REMESH')
    r.mode = 'VOXEL'
    r.voxel_size = .045
    r.use_smooth_shade = True
    sm = o.modifiers.new('s', 'SMOOTH')
    sm.iterations = 6
    sm.factor = .6
    return o


def veil(p, w, h, color, alpha=.6, strength=1.0, seed=0.0, streak=2.5, face=(90, 0, 0)):
    """Soft mist / light sheet: an emissive card fading to nothing at its edges."""
    m = bpy.data.materials.new('veil')
    m.use_nodes = True
    t = m.node_tree
    for n in list(t.nodes):
        t.nodes.remove(n)

    def math_(op, a, b=None):
        n = t.nodes.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                t.links.new(v, n.inputs[i])
        return n.outputs[0]

    tc = t.nodes.new('ShaderNodeTexCoord')
    mp = t.nodes.new('ShaderNodeMapping')
    mp.inputs['Location'].default_value = (seed, seed * 1.7, 0)
    mp.inputs['Scale'].default_value = (1.6, streak * 1.6, 1)
    nz = t.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 1
    nz.inputs['Detail'].default_value = 3
    sq = t.nodes.new('ShaderNodeVectorMath')
    sq.operation = 'LENGTH'
    t.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    t.links.new(mp.outputs[0], nz.inputs['Vector'])
    t.links.new(tc.outputs['Object'], sq.inputs[0])
    fall = math_('MAXIMUM', math_('SUBTRACT', 1.0, sq.outputs['Value']), 0.0)
    fall = math_('POWER', fall, 1.6)
    n2 = math_('MAXIMUM', math_('SUBTRACT', math_('MULTIPLY', nz.outputs['Fac'], 2.2), .55), 0.0)
    a = math_('MINIMUM', math_('MULTIPLY', math_('MULTIPLY', fall, n2), alpha * 1.8), alpha)
    lp = t.nodes.new('ShaderNodeLightPath')
    a = math_('MULTIPLY', a, lp.outputs['Is Camera Ray'])
    em = t.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = rgb(color)
    em.inputs['Strength'].default_value = strength
    tr = t.nodes.new('ShaderNodeBsdfTransparent')
    mx = t.nodes.new('ShaderNodeMixShader')
    out = t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(a, mx.inputs['Fac'])
    t.links.new(tr.outputs[0], mx.inputs[1])
    t.links.new(em.outputs[0], mx.inputs[2])
    t.links.new(mx.outputs[0], out.inputs['Surface'])
    me = mesh_from([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [(0, 1, 2, 3)], m, smooth=False)
    o = obj(me, p, (w / 2, h / 2, 1), face)
    o.visible_shadow = False
    return o


# ------------------------------------------------------------------ sky, light

def sky(stops, ambient, ambient_power=.8, glows=(), stars=0.0, aurora=None, strength=1.0):
    """World.  stops: [(elevation -1..1, '#colour')] painted for camera and
    reflections; diffuse light uses the flat `ambient` colour.
    glows: [(direction, '#colour', sharpness, strength)] e.g. around the sun."""
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    t = w.node_tree
    bg = t.nodes['Background']
    N = t.nodes.new
    L = t.links.new

    def math_(op, a, b=None):
        n = N('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L(v, n.inputs[i])
        return n.outputs[0]

    def blend(mode, fac, a, b):
        n = N('ShaderNodeMix')
        n.data_type = 'RGBA'
        n.blend_type = mode
        n.clamp_factor = True
        for sock, v in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
            if isinstance(v, (int, float, tuple)):
                sock.default_value = v
            else:
                L(v, sock)
        return n.outputs[2]

    vec = N('ShaderNodeTexCoord').outputs['Generated']
    sep = N('ShaderNodeSeparateXYZ')
    L(vec, sep.inputs[0])
    ramp = N('ShaderNodeValToRGB')
    L(math_('ADD', math_('MULTIPLY', sep.outputs['Z'], .5), .5), ramp.inputs[0])
    els = ramp.color_ramp.elements
    while len(els) < len(stops):
        els.new(1)
    for e, (z, c) in zip(els, stops):
        e.position = z * .5 + .5
        e.color = rgb(c)
    col = ramp.outputs[0]
    for direction, c, sharp, power in glows:
        d = N('ShaderNodeVectorMath')
        d.operation = 'DOT_PRODUCT'
        L(vec, d.inputs[0])
        d.inputs[1].default_value = Vector(direction).normalized()
        g = math_('POWER', math_('MAXIMUM', d.outputs['Value'], 0.0), sharp)
        col = blend('MIX', math_('MULTIPLY', g, power), col, rgb(c))
    if aurora:
        # tall soft curtains: noise along the azimuth, faded by elevation
        colours, z0, z1, power, seed = aurora
        az = math_('ARCTAN2', sep.outputs['X'], sep.outputs['Y'])
        for i, c in enumerate(colours):
            cx = N('ShaderNodeCombineXYZ')
            L(math_('MULTIPLY', az, 3.2), cx.inputs['X'])
            L(math_('MULTIPLY', sep.outputs['Z'], 1.6), cx.inputs['Y'])
            cx.inputs['Z'].default_value = seed + i * 4.3
            nz = N('ShaderNodeTexNoise')
            nz.inputs['Scale'].default_value = 1
            nz.inputs['Detail'].default_value = 2
            L(cx.outputs[0], nz.inputs['Vector'])
            fine = N('ShaderNodeCombineXYZ')
            L(math_('MULTIPLY', az, 17), fine.inputs['X'])
            fine.inputs['Y'].default_value = i * 9.1
            nf = N('ShaderNodeTexNoise')
            nf.inputs['Scale'].default_value = 1
            nf.inputs['Detail'].default_value = 1
            L(fine.outputs[0], nf.inputs['Vector'])
            band = math_('MAXIMUM', math_('MULTIPLY', math_('SUBTRACT', nz.outputs['Fac'], .43), 5.0), 0.0)
            wave = math_('ADD', sep.outputs['Z'], math_('MULTIPLY', math_('SINE', math_('ADD', math_('MULTIPLY', az, 4), i * 2)), .045))
            lo = math_('MINIMUM', math_('MAXIMUM', math_('DIVIDE', math_('SUBTRACT', wave, z0 + i * .03), .05), 0.0), 1.0)
            hi = math_('MINIMUM', math_('MAXIMUM', math_('DIVIDE', math_('SUBTRACT', z1 + i * .04, wave), (z1 - z0) * .8), 0.0), 1.0)
            a = math_('MULTIPLY', math_('MULTIPLY', band, lo), math_('MULTIPLY', hi, hi))
            a = math_('MULTIPLY', a, math_('ADD', .45, math_('MULTIPLY', nf.outputs['Fac'], 1.1)))
            col = blend('MIX', math_('MULTIPLY', a, power), col, rgb(c))
    if stars:
        for scale, thr, br in ((95.0, .075, 1.0), (230.0, .12, .5)):
            vo = N('ShaderNodeTexVoronoi')
            vo.inputs['Scale'].default_value = scale
            L(vec, vo.inputs['Vector'])
            sx = N('ShaderNodeSeparateColor')
            L(vo.outputs['Color'], sx.inputs[0])
            dot = math_('MAXIMUM', math_('SUBTRACT', 1.0, math_('DIVIDE', vo.outputs['Distance'], thr * 1.6)), 0.0)
            keep = math_('MAXIMUM', math_('MULTIPLY', math_('SUBTRACT', sx.outputs['Red'], .62), 2.6), 0.0)
            up = math_('MINIMUM', math_('MAXIMUM', math_('MULTIPLY', math_('SUBTRACT', sep.outputs['Z'], .02), 9.0), 0.0), 1.0)
            a = math_('MULTIPLY', math_('MULTIPLY', dot, keep), math_('MULTIPLY', up, stars * br * 2.2))
            col = blend('ADD', 1.0, col, blend('MULTIPLY', 1.0, (.85, .9, 1.0, 1.0), a_to_rgb(t, a)))
    lp = N('ShaderNodeLightPath')
    col = blend('MIX', lp.outputs['Is Diffuse Ray'], col, rgb(ambient))
    L(col, bg.inputs['Color'])
    s = math_('ADD', strength, math_('MULTIPLY', lp.outputs['Is Diffuse Ray'], ambient_power - strength))
    L(s, bg.inputs['Strength'])


def a_to_rgb(t, value):
    n = t.nodes.new('ShaderNodeCombineColor')
    for i in range(3):
        t.links.new(value, n.inputs[i])
    return n.outputs[0]


def sun(direction, power, color, angle=8):
    """Directional light coming FROM `direction` (a vector towards the source)."""
    l = bpy.data.lights.new('s', 'SUN')
    l.energy = power
    l.color = rgb(color)[:3]
    l.angle = math.radians(angle)
    o = bpy.data.objects.new('s', l)
    bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = Vector(direction).to_track_quat('Z', 'Y').to_euler()
    return o


def area(p, power, color, size=1.0, look=(0, 0, 0)):
    l = bpy.data.lights.new('a', 'AREA')
    l.energy = power
    l.color = rgb(color)[:3]
    l.size = size
    o = bpy.data.objects.new('a', l)
    bpy.context.scene.collection.objects.link(o)
    o.location = p
    o.rotation_euler = (Vector(look) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False
    return o


def point(p, power, color, radius=.1):
    l = bpy.data.lights.new('p', 'POINT')
    l.energy = power
    l.color = rgb(color)[:3]
    l.shadow_soft_size = radius
    o = bpy.data.objects.new('p', l)
    bpy.context.scene.collection.objects.link(o)
    o.location = p
    return o


def camera(pos, look, lens=45, shift=(0, 0), dof=None):
    c = bpy.data.cameras.new('cam')
    c.lens = lens
    c.sensor_width = 36
    c.sensor_fit = 'HORIZONTAL'
    c.shift_x, c.shift_y = shift
    o = bpy.data.objects.new('cam', c)
    bpy.context.scene.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = o
    if dof:
        c.dof.use_dof = True
        c.dof.focus_distance = (Vector(dof[0]) - Vector(pos)).length
        c.dof.aperture_fstop = dof[1]
    return o


# ------------------------------------------------------------- render + encode

def shoot(name, w, h, limit_kb, samples=96, exposure=0.0, transparent=False, bloom=.35, bloom_from=.8,
          vignette=0.0, contrast=1.0, saturation=1.0, fade=None, wash=None, scale=1.0, shadow=0.0):
    """Render the current scene, grade it, write the PNG master and the WebP."""
    _apply_haze()
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.render.threads_mode = 'FIXED'
    s.render.threads = 2
    s.cycles.samples = 20 if DRAFT else samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = .03 if DRAFT else .012
    s.cycles.use_denoising = True
    s.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    s.cycles.max_bounces = 6
    s.cycles.transparent_max_bounces = 24
    s.cycles.sample_clamp_indirect = 6
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    k = .5 if DRAFT else scale
    s.render.resolution_x = int(w * k)
    s.render.resolution_y = int(h * k)
    s.render.film_transparent = transparent
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    os.makedirs(DRAFTS, exist_ok=True)
    raw = os.path.join(DRAFTS, name + '.raw.png')
    s.render.filepath = raw
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    secs = time.time() - t0
    img = grade(raw, bloom, bloom_from, vignette, contrast, saturation, fade, wash, shadow)
    if scale != 1 and not DRAFT:
        # soft wide pictures are rendered smaller and enlarged: same look, a third of the time
        from PIL import Image
        img = img.resize((w, h), Image.LANCZOS)
    if DRAFT:
        img.save(os.path.join(DRAFTS, name + '.png'))
        print(f'{name}: draft in {secs:.0f}s', flush=True)
        return
    os.makedirs(MASTERS, exist_ok=True)
    img.save(os.path.join(MASTERS, name + '.png'))
    size, q = encode(img, os.path.join(OUT, name + '.webp'), limit_kb)
    print(f'{name}: {w}x{h} rendered in {secs:.0f}s, {size / 1000:.1f} kB at q{q}', flush=True)


def grade(path, bloom, bloom_from, vignette, contrast, saturation, fade, wash=None, shadow=0.0):
    from PIL import Image, ImageFilter
    im = Image.open(path)
    alpha = im.getchannel('A') if im.mode == 'RGBA' else None
    a = np.asarray(im.convert('RGB'), 'f') / 255
    h, w = a.shape[:2]
    if bloom:
        # soft glow around whatever is very bright (sun, lamps, moonlit water)
        lum = a @ np.array([.3, .55, .15], 'f')
        hi = a * np.clip((lum - bloom_from) / (1 - bloom_from), 0, 1)[..., None]
        src = Image.fromarray((hi * 255).astype('uint8'))
        glow = 0
        for r, weight in ((.008, .5), (.025, .35), (.07, .35)):
            glow = glow + np.asarray(src.filter(ImageFilter.GaussianBlur(r * w)), 'f') / 255 * weight
        a = 1 - (1 - a) * (1 - np.clip(glow * bloom * 2, 0, 1))
    if contrast != 1.0:
        c = np.clip(a, 0, 1)
        curve = c * c * (3 - 2 * c)
        a = c + (curve - c) * (contrast - 1) * 2
    if saturation != 1.0:
        lum = (a @ np.array([.3, .55, .15], 'f'))[..., None]
        a = lum + (a - lum) * saturation
    if vignette:
        y, x = np.mgrid[0:h, 0:w].astype('f')
        r = np.sqrt(((x / w - .5) * 2) ** 2 + ((y / h - .5) * 2) ** 2) / 1.414
        a = a * (1 - vignette * np.clip((r - .35) / .65, 0, 1) ** 1.6)[..., None]
    if wash:
        # (colour, edges, middle): veil the picture, more in the middle, so text stays readable
        colour, edge, middle = wash
        y, x = np.mgrid[0:h, 0:w].astype('f')
        r = np.sqrt(((x / w - .5) / .42) ** 2 + ((y / h - .5) / .46) ** 2)
        k = (edge + (middle - edge) * np.clip(1.25 - r, 0, 1))[..., None]
        c = np.array([int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)], 'f')
        a = a * (1 - k) + c * k
    # a little dither keeps smooth skies from banding
    a = a + (np.random.default_rng(3).random((h, w, 1)).astype('f') - .5) / 255
    out = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8'))
    if alpha is not None:
        al = np.asarray(alpha, 'f') / 255
        if fade:
            # fade = (start, end) as fractions of height: dissolve the bottom edge
            yy = np.linspace(0, 1, h)[:, None]
            al = al * (1 - np.clip((yy - fade[0]) / (fade[1] - fade[0]), 0, 1))
        al[al < .012] = 0
        out.putalpha(Image.fromarray((al * 255 + .5).astype('uint8')))
        if shadow:
            # soft shadow floating below a cut-out: grounds it on a light page, vanishes on a dark one
            sh = Image.fromarray((al * 255).astype('uint8')).resize((w, max(1, int(h * .22))), Image.LANCZOS)
            base = np.where(al > .5)
            low, cx = base[0].max(), base[1].mean()
            x0, x1 = base[1].min(), base[1].max()
            ell = Image.new('L', (w, h), 0)
            from PIL import ImageDraw
            rx, ry = (x1 - x0) * .36, h * .032
            cy = min(low + h * .012, h - ry * 1.9)
            ImageDraw.Draw(ell).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=int(255 * shadow))
            ell = ell.filter(ImageFilter.GaussianBlur(h * .022))
            under = Image.new('RGBA', (w, h), (28, 38, 60, 0))
            under.putalpha(ell)
            out = Image.alpha_composite(under, out)
    return out


def encode(img, path, limit_kb):
    """Highest WebP quality that fits under limit_kb (1 kB = 1000 bytes)."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    lo, hi, best = 20, 92, None
    while lo <= hi:
        q = (lo + hi) // 2
        b = io.BytesIO()
        img.save(b, 'WEBP', quality=q, method=6, alpha_quality=85, use_sharp_yuv=True)
        if b.tell() <= limit_kb * 1000:
            best, lo = (b.getvalue(), q), q + 1
        else:
            hi = q - 1
    if best is None:
        raise RuntimeError(f'{path}: cannot reach {limit_kb} kB')
    with open(path, 'wb') as f:
        f.write(best[0])
    return len(best[0]), best[1]
