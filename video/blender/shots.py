"""Brigenza cinematic ad — 3D shots rendered with Blender (bpy, Cycles CPU).

Usage: python3 shots.py <A|B|C|D|E> [first last] [--test]
Frames land in out/<shot>/####.png (720×1280, upscaled in Remotion).
A  1948 street at night, a generic drive-in with a swinging CLOSED sign (no real brand).
B  inside: closed diner, chairs on the tables, dust in the moonlight.
C  same diner, lights snap on, everything in order (the system).
D  today: a storm of paper (attendance sheets, receipts, payroll notes) around the manager's desk.
E  the papers get pulled into a phone running Brigenza; the camera pushes into the screen.
"""
import bpy, math, random, sys, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, '..', 'cinema', 'public', 'shots')
args = [a for a in sys.argv[1:] if not a.startswith('--')]
SHOT = args[0]
TEST = '--test' in sys.argv
FAST = '--fast' in sys.argv
FR = {'A': 135, 'B': 135, 'C': 120, 'D': 150, 'E': 150}[SHOT]
first, last = (int(args[1]), int(args[2])) if len(args) >= 3 else (1, FR)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.frame_start, sc.frame_end = 1, FR
sc.render.fps = 30
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 8 if TEST else 6 if FAST else {'A': 20, 'B': 12, 'C': 12, 'D': 16, 'E': 16}[SHOT]
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.05
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4
sc.cycles.diffuse_bounces = 2
sc.cycles.glossy_bounces = 2
sc.cycles.transmission_bounces = 4
sc.cycles.transparent_max_bounces = 8
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.render.use_persistent_data = True
sc.render.resolution_x, sc.render.resolution_y = 720, 1280
sc.render.resolution_percentage = 100
sc.render.use_motion_blur = True
sc.render.motion_blur_shutter = 0.4
sc.render.image_settings.file_format = 'PNG'
try:
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception:
    pass
random.seed(11)


# ───────────── helpers ─────────────
def mat(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, emit=None, estr=0.0, alpha=1.0, img=None, emit_img=False, trans=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if trans:
        b.inputs['Transmission Weight'].default_value = trans
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = estr
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
    if img:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(img)
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if emit_img:
            nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
            b.inputs['Emission Strength'].default_value = estr
    return m


def emission_mat(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*color, 1)
    e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], o.inputs[0])
    return m, e


def beam_mat(name, color, strength):
    """Soft light shaft: emission mixed with transparency, fading with a gradient."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    mix = nt.nodes.new('ShaderNodeMixShader')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*color, 1)
    e.inputs['Strength'].default_value = strength
    lw = nt.nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.6
    nt.links.new(lw.outputs['Facing'], mix.inputs[0])
    nt.links.new(e.outputs[0], mix.inputs[1])
    nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else None
    return m


def box(name, size, loc, m, bevel=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        bv = o.modifiers.new('bv', 'BEVEL')
        bv.width = bevel
        bv.segments = 3
    o.data.materials.append(m)
    return o


def cyl(name, r, h, loc, m, verts=32, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, vertices=verts, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return o


def text(body, loc, size, m, rot=(math.pi / 2, 0, 0), extrude=0.02, align='CENTER'):
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.align_x = align
    cu.align_y = 'CENTER'
    o = bpy.data.objects.new('txt_' + body, cu)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    o.data.materials.append(m)
    return o


def light(kind, loc, energy, color=(1, 1, 1), size=1.0, rot=(0, 0, 0), name='L'):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy
    ld.color = color
    if kind == 'AREA':
        ld.size = size
    elif kind in ('POINT', 'SPOT'):
        ld.shadow_soft_size = size
    o = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return o


def world(top, bottom, strength=1.0):
    w = bpy.data.worlds.new('W')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*bottom, 1)
    ramp.color_ramp.elements[1].color = (*top, 1)
    ramp.color_ramp.elements[0].position = 0.45
    ramp.color_ramp.elements[1].position = 0.75
    mp = nt.nodes.new('ShaderNodeMapRange')
    mp.inputs['From Min'].default_value = -1
    mp.inputs['From Max'].default_value = 1
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], mp.inputs['Value'])
    nt.links.new(mp.outputs['Result'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = strength


def camera(lens=32, dof=None, fstop=2.8):
    cd = bpy.data.cameras.new('Cam')
    cd.lens = lens
    cd.sensor_fit = 'VERTICAL'
    cd.sensor_height = 36
    cam = bpy.data.objects.new('Cam', cd)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam
    tgt = bpy.data.objects.new('Target', None)
    bpy.context.collection.objects.link(tgt)
    tc = cam.constraints.new('TRACK_TO')
    tc.target = tgt
    tc.track_axis = 'TRACK_NEGATIVE_Z'
    tc.up_axis = 'UP_Y'
    if dof:
        cd.dof.use_dof = True
        cd.dof.focus_object = dof if dof != 'target' else tgt
        cd.dof.aperture_fstop = fstop
    return cam, tgt


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def key_path(obj, pts, every=1):
    """pts: function(frame) -> Vector; keys every `every` frames (linear in between)."""
    for f in range(1, FR + 1, every):
        obj.location = pts(f)
        obj.keyframe_insert('location', frame=f)
    obj.location = pts(FR)
    obj.keyframe_insert('location', frame=FR)
    if obj.animation_data and obj.animation_data.action:
        for fc in getattr(obj.animation_data.action, 'fcurves', []):
            for k in fc.keyframe_points:
                k.interpolation = 'LINEAR'


def lin_keys(obj):
    ad = obj.animation_data
    if not ad or not ad.action:
        return
    try:
        curves = ad.action.fcurves
    except AttributeError:
        curves = [fc for layer in ad.action.layers for strip in layer.strips for bag in strip.channelbags for fc in bag.fcurves]
    for fc in curves:
        for k in fc.keyframe_points:
            k.interpolation = 'LINEAR'


def keyed(obj, prop, fn, every=1):
    for f in range(1, FR + 1, every):
        setattr(obj, prop, fn(f))
        obj.keyframe_insert(prop, frame=f)
    lin_keys(obj)


def node_keyed(node_input, fn, every=1):
    for f in range(1, FR + 1, every):
        node_input.default_value = fn(f)
        node_input.keyframe_insert('default_value', frame=f)


# ───────────── the diner (B and C) ─────────────
def diner(lights_on):
    world((0.02, 0.03, 0.06), (0.0, 0.0, 0.0), 0.3)
    # checker floor
    fm = bpy.data.materials.new('floor')
    fm.use_nodes = True
    nt = fm.node_tree
    b = nt.nodes['Principled BSDF']
    ch = nt.nodes.new('ShaderNodeTexChecker')
    ch.inputs['Scale'].default_value = 24
    ch.inputs['Color1'].default_value = (0.75, 0.72, 0.66, 1)
    ch.inputs['Color2'].default_value = (0.04, 0.04, 0.045, 1)
    nt.links.new(ch.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.22
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0))
    bpy.context.object.data.materials.append(fm)
    wall = mat('wall', (0.62, 0.52, 0.38), 0.7)
    trim = mat('trim', (0.55, 0.08, 0.06), 0.35)
    chrome = mat('chrome', (0.9, 0.9, 0.92), 0.12, 1.0)
    box('backwall', (12, 0.2, 4), (0, 3.5, 2), wall)
    box('sidewall', (0.2, 8, 4), (-5, 0, 2), wall)
    box('trimline', (12, 0.05, 0.25), (0, 3.38, 1.1), trim)
    box('ceiling', (12, 8, 0.1), (0, 0, 4.0), mat('ceil', (0.3, 0.27, 0.24), 0.8))
    # counter + stools along the back
    box('counter', (6.5, 0.8, 1.05), (0.6, 2.4, 0.525), mat('counterbase', (0.75, 0.68, 0.55), 0.4), 0.03)
    box('countertop', (6.7, 0.95, 0.06), (0.6, 2.35, 1.08), mat('formica', (0.85, 0.2, 0.15), 0.25), 0.02)
    box('countertrim', (6.7, 0.02, 0.08), (0.6, 1.87, 1.03), chrome)
    seat = mat('seat', (0.6, 0.05, 0.05), 0.35)
    for i in range(7):
        x = -2.3 + i * 0.95
        cyl('stoolpole', 0.04, 0.7, (x, 1.55, 0.35), chrome, 16)
        cyl('stoolbase', 0.2, 0.04, (x, 1.55, 0.02), chrome, 24)
        cyl('stoolseat', 0.22, 0.1, (x, 1.55, 0.74), seat, 32)
    # back shelf + kitchen pass with order tickets
    box('shelf', (6, 0.3, 0.05), (0.6, 3.25, 2.0), chrome)
    paper = mat('ticket', (0.95, 0.93, 0.85), 0.8)
    rail = box('rail', (5.5, 0.04, 0.04), (0.6, 3.25, 2.25), chrome)
    n_t = 9
    for i in range(n_t):
        x = -1.8 + i * 0.6
        if lights_on:
            box('tk', (0.32, 0.01, 0.42), (x, 3.22, 2.03), paper)
        else:
            if i % 3 == 0:
                box('tk', (0.32, 0.01, 0.42), (x + random.uniform(-.1, .1), 3.22, 2.03), paper, rot=(0, random.uniform(-.3, .3), 0))
    # 1948 calendar on the side wall
    box('cal', (0.02, 0.7, 0.9), (-4.88, 0.6, 2.3), mat('calpaper', (0.92, 0.9, 0.82), 0.8))
    text('1948', (-4.86, 0.6, 2.05), 0.26, mat('calink', (0.6, 0.05, 0.05), 0.6), rot=(math.pi / 2, 0, math.pi / 2), extrude=0.005)
    text('DEC', (-4.86, 0.6, 2.45), 0.2, mat('calink2', (0.1, 0.1, 0.1), 0.6), rot=(math.pi / 2, 0, math.pi / 2), extrude=0.005)
    # tables (front) with chairs: upside down on the table when closed
    tabletop = mat('tabletop', (0.9, 0.88, 0.82), 0.3)
    chairm = mat('chair', (0.5, 0.06, 0.05), 0.4)
    for tx, ty in [(-2.6, -0.6), (0.2, -0.6), (3.0, -0.6), (-1.2, -2.4), (1.6, -2.4)]:
        cyl('tbl', 0.6, 0.05, (tx, ty, 0.76), tabletop, 40)
        cyl('tblleg', 0.05, 0.74, (tx, ty, 0.37), chrome, 16)
        cyl('tblfoot', 0.3, 0.03, (tx, ty, 0.015), chrome, 24)
        for k, ang in enumerate((0, math.pi)):
            cx, cy = tx + math.cos(ang) * (0.25 if not lights_on else 0.85), ty + math.sin(ang) * 0.2
            if lights_on:
                z0, flip = 0.0, 0
            else:
                z0, flip = 0.79, math.pi
            grp = []
            grp.append(box('cs', (0.42, 0.42, 0.06), (cx, ty, z0 + (0.47 if not flip else 0.38)), chairm, 0.02))
            back_x = cx + (0.2 if ang == 0 else -0.2)
            grp.append(box('cb', (0.05, 0.42, 0.45), (back_x, ty, z0 + (0.72 if not flip else 0.13)), chairm, 0.02))
            for dx in (-0.18, 0.18):
                for dy in (-0.18, 0.18):
                    grp.append(cyl('cl', 0.02, 0.45, (cx + dx, ty + dy, z0 + (0.23 if not flip else 0.62)), chrome, 10))
    # window on the left wall with moonlight / street light
    glass = mat('glass', (0.6, 0.7, 0.8), 0.05, trans=1.0)
    win_m, win_e = emission_mat('winlight', (0.55, 0.65, 0.95) if not lights_on else (0.2, 0.25, 0.4), 1.5)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(-5.2, -1.2, 2.0), rotation=(0, math.pi / 2, 0))
    o = bpy.context.object
    o.scale = (2.2, 3.2, 1)
    o.data.materials.append(win_m)
    for z in (1.0, 2.0, 3.0):
        box('mull', (0.05, 3.2, 0.06), (-4.95, -1.2, z), chrome)
    moon = light('AREA', (-6.2, -1.2, 2.2), 900 if not lights_on else 150, (0.6, 0.7, 1.0), 2.5, rot=(0, -math.pi / 2 + 0.35, 0), name='moon')
    if not lights_on:
        # one small warm bulb behind the counter, dim
        light('POINT', (2.5, 2.9, 2.6), 60, (1.0, 0.7, 0.4), 0.1, name='bulb')
        # dust motes
        dm, _ = emission_mat('dust', (0.8, 0.85, 1.0), 6)
        for i in range(160):
            bpy.ops.mesh.primitive_ico_sphere_add(radius=random.uniform(0.004, 0.011), subdivisions=1, location=(random.uniform(-4.5, 1.5), random.uniform(-3, 1.5), random.uniform(0.3, 3.2)))
            d = bpy.context.object
            d.data.materials.append(dm)
            d.visible_shadow = False
            p0 = d.location.copy()
            ph = random.uniform(0, 6.28)
            sp = random.uniform(0.002, 0.006)
            keyed(d, 'location', lambda f, p0=p0, ph=ph, sp=sp: Vector((p0.x + math.sin(f * 0.03 + ph) * 0.05 + f * sp * 0.3, p0.y + math.cos(f * 0.025 + ph) * 0.05, p0.z + math.sin(f * 0.02 + ph) * 0.08 - f * sp * 0.2)), every=15)
    else:
        # ceiling lamps that snap on with a flicker
        lamp_m, lamp_e = emission_mat('lamp', (1.0, 0.85, 0.6), 0.0)
        lamps = []
        for x in (-2.8, -0.4, 2.0, 4.0):
            for y in (2.0, -1.4):
                cyl('lampshade', 0.32, 0.18, (x, y, 3.6), chrome, 32)
                bpy.ops.mesh.primitive_uv_sphere_add(radius=0.16, location=(x, y, 3.47))
                s = bpy.context.object
                s.data.materials.append(lamp_m)
                lamps.append(light('POINT', (x, y, 3.3), 0, (1.0, 0.82, 0.6), 0.3, name='lamp'))
        on = [0] * 10 + [1, 1, 0, 0, 1, 0.3, 1] + [1] * (FR)

        def lvl(f):
            return on[min(f - 1, len(on) - 1)]
        node_keyed(lamp_e.inputs['Strength'], lambda f: 18 * lvl(f))
        for L in lamps:
            for f in range(1, 30):
                L.data.energy = 220 * lvl(f)
                L.data.keyframe_insert('energy', frame=f)
        fill = light('AREA', (0, -3.5, 3.6), 0, (1.0, 0.85, 0.7), 6, rot=(math.radians(35), 0, 0), name='fill')
        for f in range(1, 30):
            fill.data.energy = 500 * lvl(f)
            fill.data.keyframe_insert('energy', frame=f)
        # neat stack of plates and a menu board: order
        plate = mat('plate', (0.96, 0.96, 0.95), 0.15)
        for i in range(6):
            for j in range(5):
                cyl('pl', 0.12, 0.015, (-1.6 + i * 0.5, 2.3, 1.12 + j * 0.018), plate, 24)
        box('menuboard', (3.4, 0.05, 0.9), (0.6, 3.38, 3.0), mat('board', (0.08, 0.1, 0.09), 0.6))
        ink = mat('chalk', (0.95, 0.95, 0.9), 0.8)
        text('HAMBURGERS', (0.6, 3.34, 3.2), 0.22, ink, extrude=0.002)
        text('FRIES   SHAKES   COFFEE', (0.6, 3.34, 2.85), 0.13, ink, extrude=0.002)
    return chrome


# ───────────── shots ─────────────
if SHOT == 'A':
    world((0.015, 0.03, 0.07), (0.0, 0.0, 0.005), 0.6)
    asphalt = mat('asphalt', (0.03, 0.03, 0.035), 0.18)
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    bpy.context.object.data.materials.append(asphalt)
    box('curb', (30, 3.0, 0.15), (0, 4.0, 0.075), mat('sidewalk', (0.25, 0.24, 0.22), 0.6))
    stucco = mat('stucco', (0.82, 0.74, 0.6), 0.75)
    redm = mat('red', (0.6, 0.06, 0.05), 0.4)
    chrome = mat('chrome', (0.9, 0.9, 0.92), 0.15, 1.0)
    # building
    box('bld', (9, 5, 3.2), (0, 8.0, 1.6), stucco, 0.02)
    box('stripe', (9.05, 5.05, 0.25), (0, 8.0, 2.7), redm)
    box('canopy', (10, 2.4, 0.18), (0, 6.0, 3.3), mat('canopy', (0.9, 0.88, 0.82), 0.4), 0.05)
    for x in (-4.6, 4.6):
        cyl('post', 0.07, 3.3, (x, 5.0, 1.65), chrome, 16)
    # dark windows with a faint interior light
    intm, inte = emission_mat('interior', (1.0, 0.62, 0.32), 1.2)
    for x in (-3.0, 3.0):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(x, 5.49, 1.5), rotation=(math.pi / 2, 0, 0))
        w = bpy.context.object
        w.scale = (3.2, 1.6, 1)
        w.data.materials.append(intm)
        box('frame', (3.3, 0.06, 0.07), (x, 5.46, 2.32), chrome)
        box('frame', (3.3, 0.06, 0.07), (x, 5.46, 0.68), chrome)
    # door + hanging CLOSED sign (swinging, damped)
    box('door', (1.3, 0.08, 2.3), (0, 5.48, 1.15), mat('doorglass', (0.05, 0.05, 0.06), 0.1, 0.0), 0.01)
    box('doorframe', (1.45, 0.06, 2.4), (0, 5.5, 1.2), chrome)
    pivot = bpy.data.objects.new('pivot', None)
    bpy.context.collection.objects.link(pivot)
    pivot.location = (0, 5.36, 1.95)
    board = box('closedboard', (0.9, 0.03, 0.34), (0, 5.34, 1.7), mat('board', (0.92, 0.9, 0.82), 0.6), 0.01)
    word = text('CLOSED', (0, 5.32, 1.7), 0.2, mat('closedink', (0.75, 0.05, 0.04), 0.5), extrude=0.004)
    s1 = cyl('string', 0.004, 0.35, (-0.3, 5.35, 1.98), chrome, 6, rot=(0, -0.6, 0))
    s2 = cyl('string', 0.004, 0.35, (0.3, 5.35, 1.98), chrome, 6, rot=(0, 0.6, 0))
    for o in (board, word, s1, s2):
        o.parent = pivot
        o.matrix_parent_inverse = pivot.matrix_world.inverted()
    keyed(pivot, 'rotation_euler', lambda f: (math.sin(f * 0.16) * 0.32 * math.exp(-f * 0.012), 0, math.sin(f * 0.11 + 1) * 0.05), every=2)
    # roof sign on a pole, neon flickering off
    cyl('signpole', 0.1, 4.2, (3.8, 6.2, 5.2), chrome, 16)
    box('signbox', (3.2, 0.35, 1.1), (3.8, 6.2, 6.9), mat('signbox', (0.85, 0.8, 0.7), 0.5), 0.04)
    neon_m, neon_e = emission_mat('neon', (1.0, 0.25, 0.15), 40)
    text('DRIVE-IN', (3.8, 5.99, 6.9), 0.55, neon_m, extrude=0.03)
    flick = [40, 40, 2, 40, 40, 40, 0, 0, 30, 3, 0, 0]

    def neon(f):
        if f < 70:
            return 40
        i = (f - 70) // 3
        return flick[i] if i < len(flick) else 0.0
    node_keyed(neon_e.inputs['Strength'], neon)
    neonL = light('POINT', (3.8, 5.4, 6.9), 400, (1.0, 0.3, 0.2), 0.5, name='neonL')
    for f in range(1, FR + 1):
        neonL.data.energy = 12 * neon(f)
        neonL.data.keyframe_insert('energy', frame=f)
    # street lamp
    cyl('lamppost', 0.07, 5.2, (-6.0, 3.2, 2.6), mat('iron', (0.05, 0.05, 0.05), 0.4, 0.8), 16)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.25, location=(-6.0, 3.2, 5.3))
    bpy.context.object.data.materials.append(emission_mat('bulbm', (1.0, 0.75, 0.45), 25)[0])
    light('SPOT', (-6.0, 3.2, 5.1), 2500, (1.0, 0.72, 0.42), 0.3, rot=(0.25, -0.35, 0), name='street')
    light('AREA', (-8, -10, 12), 120, (0.5, 0.6, 1.0), 10, rot=(0.7, -0.4, 0), name='moon')
    light('AREA', (2, -2, 4.5), 260, (1.0, 0.7, 0.45), 6, rot=(math.radians(55), 0, 0), name='facade')
    cam, tgt = camera(22, dof='target', fstop=4)
    key_path(cam, lambda f: Vector((-1.6 + 1.6 * ease(f / FR), -3.2 + 6.8 * ease(f / FR) ** 1.15, 0.9 + 0.8 * (1 - ease(f / FR)))), every=3)
    key_path(tgt, lambda f: Vector((1.2 * (1 - ease(f / FR)), 5.4, 1.75 + 2.4 * (1 - ease(f / FR)))), every=3)
    lin_keys(cam)
    lin_keys(tgt)

elif SHOT in ('B', 'C'):
    diner(lights_on=(SHOT == 'C'))
    cam, tgt = camera(26 if SHOT == 'B' else 24, dof='target', fstop=3.5)
    if SHOT == 'B':
        key_path(cam, lambda f: Vector((-3.6 + 3.4 * ease(f / FR), -4.4, 1.6 + 0.1 * math.sin(f / 40))), every=3)
        key_path(tgt, lambda f: Vector((-1.6 + 3.0 * ease(f / FR), 0.6, 1.0)), every=3)
    else:
        key_path(cam, lambda f: Vector((0.2, -2.6 - 1.6 * ease(f / FR), 1.2 + 1.9 * ease(f / FR))), every=3)
        key_path(tgt, lambda f: Vector((0.4, 2.2, 1.3 + 0.4 * ease(f / FR))), every=3)
    lin_keys(cam)
    lin_keys(tgt)

elif SHOT in ('D', 'E'):
    teal = (0.03, 0.27, 0.25)
    orange = (0.95, 0.55, 0.1)
    world((0.01, 0.03, 0.035), (0.0, 0.0, 0.0), 0.5)
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
    bpy.context.object.data.materials.append(mat('floor', (0.02, 0.025, 0.028), 0.15))
    desk = mat('desk', (0.18, 0.11, 0.07), 0.35)
    if SHOT == 'D':
        box('desk', (3.2, 1.6, 0.08), (0, 0, 0.78), desk, 0.02)
    for dx in ((-1.5, 1.5) if SHOT == 'D' else ()):
        for dy in (-0.7, 0.7):
            box('leg', (0.06, 0.06, 0.78), (dx, dy, 0.39), mat('legm', (0.05, 0.05, 0.05), 0.3, 0.8))
    # papers
    pmats = [mat(f'paper{k}', img=os.path.join(HERE, 'tex', f'paper{k}.png'), rough=0.7) for k in range(6)]
    N = 110 if SHOT == 'D' else 90
    papers = []
    for i in range(N):
        bpy.ops.mesh.primitive_plane_add(size=1)
        p = bpy.context.object
        p.scale = (0.21, 0.297, 1)
        p.data.materials.append(pmats[i % 6])
        sd = p.modifiers.new('sd', 'SIMPLE_DEFORM')
        sd.deform_method = 'BEND'
        sd.angle = random.uniform(-0.8, 0.8)
        papers.append(p)
    if SHOT == 'E':
        # the phone: Brigenza on screen
        body = box('phone', (0.78, 0.08, 1.6), (0, 0, 0), mat('phonebody', (0.02, 0.02, 0.025), 0.2, 0.7), 0.07)
        bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -0.042, 0), rotation=(math.pi / 2, 0, 0))
        scr = bpy.context.object
        scr.scale = (0.72, 1.48, 1)
        scr.data.materials.append(mat('screen', (0, 0, 0), 0.25, img=os.path.join(SHOTS, 'bz_p_home.png'), emit_img=True, estr=1.6))
        bpy.ops.object.transform_apply(scale=True)
        rim = box('rim', (0.8, 0.07, 1.62), (0, 0.004, 0), mat('rimm', (0.6, 0.62, 0.64), 0.2, 1.0), 0.07)
        phone = bpy.data.objects.new('phoneRig', None)
        bpy.context.collection.objects.link(phone)
        for o in (body, scr, rim):
            o.parent = phone
        phone.location = (0, 0, 1.6)

        def ph_loc(f):
            k = ease((f - 1) / 70)
            return Vector((0, 0, -0.4 + 2.0 * k + 0.03 * math.sin(f / 9)))

        def ph_rot(f):
            k = ease((f - 1) / 80)
            return (0, 0, (1 - k) * 2.6 + 0.05 * math.sin(f / 13))
        keyed(phone, 'location', ph_loc, every=2)
        keyed(phone, 'rotation_euler', ph_rot, every=2)
        glow_m, _ = emission_mat('glow', (0.1, 0.75, 0.65), 3)
        bpy.ops.mesh.primitive_torus_add(major_radius=1.25, minor_radius=0.008, location=(0, 0.3, 1.6), rotation=(math.pi / 2, 0, 0))
        ring = bpy.context.object
        ring.data.materials.append(glow_m)
        keyed(ring, 'scale', lambda f: (0.2 + 1.4 * ease((f - 40) / 60),) * 3, every=3)
    center = Vector((0, 0, 1.6))
    for i, p in enumerate(papers):
        r0 = random.uniform(0.9, 3.2)
        a0 = random.uniform(0, 6.28)
        z0 = random.uniform(0.9, 3.4)
        w = random.uniform(0.025, 0.06) * (1 if i % 5 else -1)
        tum = (random.uniform(-0.12, 0.12), random.uniform(-0.12, 0.12), random.uniform(-0.08, 0.08))
        r0x = random.uniform(0, 6)
        arrive = random.uniform(55, 125)

        def pos(f, r0=r0, a0=a0, z0=z0, w=w, arrive=arrive):
            a = a0 + w * f * (1.0 if SHOT == 'D' else 1.6)
            if SHOT == 'D':
                r = r0 * (1 + 0.15 * math.sin(f / 20 + a0))
                return Vector((math.cos(a) * r, math.sin(a) * r, z0 + 0.25 * math.sin(f / 15 + a0) + 0.002 * f))
            k = ease(f / arrive)
            r = r0 * (1 - k)
            return center + (Vector((math.cos(a) * r, math.sin(a) * r * 0.8, (z0 - 1.6) * (1 - k))))

        keyed(p, 'location', pos, every=3)
        keyed(p, 'rotation_euler', lambda f, t=tum, r0x=r0x: (r0x + t[0] * f, t[1] * f, t[2] * f), every=3)
        if SHOT == 'E':
            keyed(p, 'scale', lambda f, arrive=arrive: (0.21 * max(0.001, 1 - ease((f - arrive + 18) / 18)), 0.297 * max(0.001, 1 - ease((f - arrive + 18) / 18)), 1), every=3)
    # lights: D = tense red/orange, E = brand teal + orange rim
    if SHOT == 'D':
        light('SPOT', (0, -1.5, 5.5), 1600, (1.0, 0.82, 0.68), 0.4, rot=(0.3, 0, 0), name='key')
        light('AREA', (3.5, 2, 2.5), 160, (1.0, 0.15, 0.1), 2, rot=(0, math.radians(60), math.radians(30)), name='rimred')
        light('AREA', (-3.5, 1, 2.0), 150, (0.3, 0.5, 1.0), 2, rot=(0, math.radians(-60), 0), name='cool')
        cam, tgt = camera(28, dof='target', fstop=2.8)
        key_path(cam, lambda f: Vector((math.sin(f / FR * 1.2) * 4.2, -math.cos(f / FR * 1.2) * 4.2, 1.7 + 0.4 * ease(f / FR))), every=3)
        key_path(tgt, lambda f: Vector((0, 0, 1.5)), every=30)
    else:
        light('AREA', (0, -2.5, 3.5), 350, (0.6, 1.0, 0.92), 3, rot=(math.radians(40), 0, 0), name='key')
        light('AREA', (2.6, 1.6, 2.0), 600, orange, 1.5, rot=(0, math.radians(70), math.radians(30)), name='rimO')
        light('AREA', (-2.6, 1.6, 2.0), 500, (0.1, 0.9, 0.75), 1.5, rot=(0, math.radians(-70), math.radians(-30)), name='rimT')
        cam, tgt = camera(30, dof='target', fstop=2.4)

        def cpos(f):
            k = ease((f - 70) / 80)
            orbit = (1 - ease(f / 90)) * 0.9
            d = 4.6 - 3.55 * k
            return Vector((math.sin(orbit) * d, -math.cos(orbit) * d, 1.85 - 0.25 * k))
        key_path(cam, cpos, every=2)
        key_path(tgt, lambda f: Vector((0, 0, 1.2 + 0.4 * ease(f / 70))), every=2)
    lin_keys(cam)
    lin_keys(tgt)

out = os.path.join(HERE, 'out', SHOT + ('_test' if TEST else ''))
os.makedirs(out, exist_ok=True)
import time
for f in range(first, last + 1, 2 if FAST else 1):
    if os.path.exists(os.path.join(out, f'{f:04d}.png')):
        continue
    sc.frame_set(f)
    sc.render.filepath = os.path.join(out, f'{f:04d}.png')
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'FRAME {SHOT} {f} {time.time() - t:.1f}s', flush=True)
