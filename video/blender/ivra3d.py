"""IVRA premium 3D commercial — Blender shots (bpy, Cycles CPU), rendered on a transparent background with shadow
catchers so the edit can put them on a clean white studio.

Usage: python3 ivra3d.py <L|L2|R|R2|P1|P2|P3> [first last] [--test]
Frames: video/cinema/public/ivra3d/<shot>/####.png (720×1280).
L   logo reveal: glossy beads fall, bounce, then converge into the logo's 9 dots; the orange dot drops last; the
    exact wordmark (cropped from the official logo file) fades in. Camera pushes in.
L2  final logo: same logo, camera glides from an angle to the front while a soft light sweeps across the dots.
R   miniature restaurant diorama: tables, guests, staff carrying trays, a manager with a tablet; slow orbit.
R2  same restaurant, calm and orderly, camera glides toward the manager.
P1  a floating clock spinning fast next to an attendance clipboard (attendance / lateness).
P2  a shift board: coloured shift tiles lift and swap places.
P3  a stopwatch and hour bars growing (working hours).
The logo geometry is measured from public/ivra-logo.png (1 px = 0.01 units): dot radius 62 px, centres on a 150 px grid.
"""
import bpy, math, random, sys, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'cinema', 'public', 'ivra3d')
args = [a for a in sys.argv[1:] if not a.startswith('--')]
SHOT = args[0]
TEST = '--test' in sys.argv
FR = {'L': 120, 'L2': 150, 'R': 210, 'R2': 240, 'P1': 80, 'P2': 80, 'P3': 80}[SHOT]
first, last = (int(args[1]), int(args[2])) if len(args) >= 3 else (1, FR)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.frame_start, sc.frame_end = 1, FR
sc.render.fps = 30
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 6 if TEST else 8
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.06
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4
sc.cycles.diffuse_bounces = 2
sc.cycles.glossy_bounces = 2
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.render.use_persistent_data = True
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y = 720, 1280
sc.render.resolution_percentage = 50 if TEST else 100
sc.render.use_motion_blur = False
sc.render.motion_blur_shutter = 0.35
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
random.seed(7)

def lin(c):  # sRGB 0-255 -> linear
    f = lambda v: (v / 255) / 12.92 if v / 255 <= 0.04045 else ((v / 255 + 0.055) / 1.055) ** 2.4
    return tuple(f(v) for v in c)

TEAL = lin((0, 82, 79)); ORANGE = lin((245, 166, 35)); WHITE = lin((246, 246, 248)); INK = lin((24, 28, 32))

# ───────────── helpers ─────────────
def mat(name, color, rough=0.4, metal=0.0, coat=0.0, emit=None, estr=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = estr
    return m

def bevel(o, w=0.05, seg=4):
    md = o.modifiers.new('bv', 'BEVEL'); md.width = w; md.segments = seg; md.limit_method = 'ANGLE'
    o.modifiers.new('ws', 'WEIGHTED_NORMAL')
    for p in o.data.polygons: p.use_smooth = True

def box(name, size, loc, m, bw=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bw: bevel(o, bw)
    o.data.materials.append(m); return o

def cyl(name, r, depth, loc, m, rot=(0, 0, 0), bw=0.0, verts=64):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name
    if bw: bevel(o, bw)
    else:
        for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(m); return o

def sphere(name, r, loc, m, seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc)
    o = bpy.context.object; o.name = name
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(m); return o

def catcher(name, size, loc, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=size, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.is_shadow_catcher = True; return o

def area(name, loc, target, power, size, color=(1, 1, 1)):
    bpy.ops.object.light_add(type='AREA', location=loc)
    L = bpy.context.object; L.name = name; L.data.energy = power; L.data.size = size; L.data.color = color
    d = Vector(target) - Vector(loc); L.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return L

def world(strength=0.9, color=(1, 1, 1)):
    w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (*color, 1); bg.inputs['Strength'].default_value = strength

def camera(loc, target, lens=60):
    bpy.ops.object.camera_add(location=loc)
    c = bpy.context.object; c.data.lens = lens; sc.camera = c
    t = bpy.data.objects.new('camT', None); sc.collection.objects.link(t); t.location = target
    k = c.constraints.new('TRACK_TO'); k.target = t; k.track_axis = 'TRACK_NEGATIVE_Z'; k.up_axis = 'UP_Y'
    return c, t

def key(o, f, **kw):
    for a, v in kw.items():
        setattr(o, a, v); o.keyframe_insert(a, frame=f)

ease = lambda x: 0 if x <= 0 else 1 if x >= 1 else x * x * (3 - 2 * x)
ease3 = lambda x: 0 if x <= 0 else 1 if x >= 1 else (4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2)
def back(x, s=1.8):
    x = max(0, min(1, x)); x -= 1; return x * x * ((s + 1) * x + s) + 1

# ───────────── logo ─────────────
PX = 0.01
LOGO_C = (764.5, 253)
def lp(x, y): return ((x - LOGO_C[0]) * PX, 0.0, (LOGO_C[1] - y) * PX)
DOTS = [(61.5, 143.5), (211.5, 143.5), (61.5, 293.5), (211.5, 293.5), (361.5, 293.5), (61.5, 443.5), (211.5, 443.5), (361.5, 443.5)]
ORANGE_DOT = (444, 61.5)
R_DOT = 62 * PX
FLOOR = -4.2

def logo_materials():
    return mat('teal', TEAL, rough=0.22, coat=0.7), mat('orange', ORANGE, rough=0.2, coat=0.7)

def wordmark():
    m = bpy.data.materials.new('word'); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(HERE, 'tex', 'ivra_text.png'))
    t.interpolation = 'Cubic'
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 1.0
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(t.outputs['Alpha'], mul.inputs[0]); nt.links.new(mul.outputs[0], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = 0.3; b.inputs['Coat Weight'].default_value = 0.5
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object; o.name = 'wordmark'; o.scale = (9.03, 2.19, 1); bpy.ops.object.transform_apply(scale=True)
    o.location = (3.13, -0.02, -0.405)
    sol = o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.04
    o.data.materials.append(m)
    return o, mul

def studio(cam_d):
    world(0.55)
    catcher('wall', 80, (0, 1.2, 0), (math.pi / 2, 0, 0))
    catcher('floor', 80, (0, 0, FLOOR))
    area('key', (-9, -14, 12), (0, 0, 0), 2600, 9)
    area('fill', (12, -10, 2), (0, 0, 0), 900, 12)
    area('top', (0, -2, 16), (0, 0, 0), 1200, 10)

def shot_logo():
    teal, orange = logo_materials()
    studio(56)
    discs = [cyl(f'dot{i}', R_DOT, 0.32, lp(*d), teal, rot=(math.pi / 2, 0, 0), bw=0.09) for i, d in enumerate(DOTS)]
    od = cyl('dotO', R_DOT, 0.32, lp(*ORANGE_DOT), orange, rot=(math.pi / 2, 0, 0), bw=0.09)
    word, alpha = wordmark()
    cam, tgt = camera((0, -56, 0.6), (0, 0, -0.15), 60)
    if SHOT == 'L':
        # camera push-in
        for f in range(1, FR + 1):
            k = ease3((f - 1) / (FR - 1)); cam.location = (0, -64 + 8 * k, 0.9 - 0.3 * k); cam.keyframe_insert('location', frame=f)
        # beads: fall with gravity, bounce on the floor, then fly into their dot and merge
        beads = []
        bead_m = [teal, teal, orange, mat('pearl', WHITE, rough=0.15, coat=0.8)]
        for i in range(72):
            di = i % len(DOTS); r = random.uniform(0.09, 0.17)
            b = sphere(f'bead{i}', r, (0, 0, 30), random.choice(bead_m), seg=20)
            tx, _, tz = lp(*DOTS[di])
            x0 = tx * 1.4 + random.uniform(-2.2, 2.2); y0 = random.uniform(-1.2, 1.2); z0 = random.uniform(13, 22)
            t0 = random.uniform(0, 14); gather = 40 + di * 3 + random.uniform(0, 6); dur = 20
            # simulate the fall (frames), restitution 0.42
            z, vz, x = z0, 0.0, x0; vx = random.uniform(-0.04, 0.04); g = 0.055; path = []
            for f in range(1, int(gather) + 1):
                if f >= t0:
                    vz -= g; z += vz; x += vx
                    if z < FLOOR + r: z = FLOOR + r; vz = -vz * 0.42; vx *= 0.8
                path.append((x, y0, z))
            for f in range(1, FR + 1):
                if f <= gather:
                    p = path[f - 1]; s = 1
                else:
                    k = ease3((f - gather) / dur); a = path[-1]; bpos = Vector((tx, 0, tz))
                    mid = (Vector(a) + bpos) / 2 + Vector((0, -1.5, 2.5))
                    q = (1 - k) ** 2 * Vector(a) + 2 * (1 - k) * k * mid + k * k * bpos
                    p = tuple(q); s = max(0.0, 1 - k ** 3)
                b.location = p; b.keyframe_insert('location', frame=f)
                b.scale = (s, s, s); b.keyframe_insert('scale', frame=f)
            beads.append((b, di, gather + dur))
        # each dot pops in when its beads arrive
        for i, d in enumerate(discs):
            arr = min(g for b, di, g in beads if di == i) - 4
            for f in range(1, FR + 1):
                k = (f - arr) / 12; s = 0 if k <= 0 else back(k, 2.2)
                d.scale = (s, s, s); d.keyframe_insert('scale', frame=f)
        # orange dot drops last from above and settles with a damped bounce
        tz = lp(*ORANGE_DOT)[2]
        for f in range(1, FR + 1):
            t = f - 70
            if t < 0: z = 30
            else:
                fall = 14; drop = 16
                if t < fall: z = tz + drop * (1 - (t / fall) ** 2)
                else:
                    u = t - fall; z = tz + abs(math.sin(u * 0.32)) * 1.4 * math.exp(-u * 0.22)
            x, y, _ = lp(*ORANGE_DOT); od.location = (x, y, z); od.keyframe_insert('location', frame=f)
            sq = 1.0
            if t >= 14 and t < 20: sq = 1 - 0.14 * math.sin((t - 14) / 6 * math.pi)
            od.scale = (1 / sq ** 0.5, sq, 1 / sq ** 0.5); od.keyframe_insert('scale', frame=f)
        # the wordmark rises into place
        for f in range(1, FR + 1):
            k = ease3((f - 82) / 22)
            alpha.inputs[1].default_value = k; alpha.inputs[1].keyframe_insert('default_value', frame=f)
            word.location = (3.13 + 0.0, -0.02, -0.405 - 0.5 * (1 - k)); word.keyframe_insert('location', frame=f)
    else:  # L2: everything in place; camera glides to the front, a light sweeps across
        for f in range(1, FR + 1):
            k = ease3((f - 1) / 110)
            ang = math.radians(-28 * (1 - k)); d = 60 - 4 * k
            cam.location = (math.sin(ang) * d, -math.cos(ang) * d, 7 * (1 - k) + 0.6); cam.keyframe_insert('location', frame=f)
        sweep = area('sweep', (-20, -12, 6), (0, 0, 0), 2200, 3)
        for f in range(1, FR + 1):
            k = ease((f - 30) / 70); sweep.location = (-20 + 40 * k, -12, 6); sweep.keyframe_insert('location', frame=f)

# ───────────── restaurant ─────────────
def person(name, body_m, loc, h=1.7, seated=False, tray=False, tablet=False):
    """Clean architectural-model figure: capsule body, head, legs, arms."""
    root = bpy.data.objects.new(name, None); sc.collection.objects.link(root); root.location = loc
    skin = mat(name + 'skin', lin((214, 178, 150)), rough=0.5)
    parts = []
    bh = 0.62 if not seated else 0.55; base = 0.78 if not seated else 0.42
    torso = cyl(name + 't', 0.2, bh, (0, 0, base + bh / 2), body_m, bw=0.12, verts=32); parts.append(torso)
    head = sphere(name + 'h', 0.13, (0, 0, base + bh + 0.2), skin, 24); parts.append(head)
    legs = []
    if not seated:
        for s in (-1, 1):
            lg = cyl(name + f'l{s}', 0.075, 0.78, (0.09 * s, 0, 0.39), mat(name + 'pants', INK, 0.6), bw=0.03, verts=16); legs.append(lg); parts.append(lg)
    else:
        for s in (-1, 1):
            lg = cyl(name + f'l{s}', 0.075, 0.45, (0.09 * s, -0.2, 0.42), mat(name + 'pants', INK, 0.6), rot=(math.pi / 2, 0, 0), bw=0.03, verts=16); parts.append(lg)
    arms = []
    for s in (-1, 1):
        ar = cyl(name + f'a{s}', 0.055, 0.5, (0.25 * s, 0, base + bh - 0.25), body_m, bw=0.025, verts=16); arms.append(ar); parts.append(ar)
    extra = None
    if tray:
        for ar in arms: ar.rotation_euler = (math.radians(-70), 0, 0); ar.location.y = -0.18; ar.location.z = base + bh - 0.12
        extra = cyl(name + 'tray', 0.3, 0.03, (0, -0.42, base + bh - 0.02), mat(name + 'trm', lin((200, 200, 205)), 0.2, 0.6), verts=32); parts.append(extra)
        for k in range(2):
            pl = cyl(name + f'pl{k}', 0.11, 0.03, (-0.1 + 0.2 * k, -0.42, base + bh + 0.02), mat(name + 'plm', WHITE, 0.15), verts=24); parts.append(pl)
            fd = sphere(name + f'fd{k}', 0.06, (-0.1 + 0.2 * k, -0.42, base + bh + 0.06), mat(name + 'fdm', lin((196, 110, 60)), 0.5), 12); parts.append(fd)
    if tablet:
        arms[0].rotation_euler = (math.radians(-60), 0, 0); arms[0].location.y = -0.15
        arms[1].rotation_euler = (math.radians(-60), 0, 0); arms[1].location.y = -0.15
        extra = box(name + 'tab', (0.34, 0.02, 0.24), (0, -0.36, base + bh - 0.08), mat(name + 'tabm', TEAL, 0.2, emit=lin((40, 200, 180)), estr=3.0), bw=0.01, rot=(math.radians(-35), 0, 0)); parts.append(extra)
    for p in parts:
        p.parent = root
    return root, legs, arms

def restaurant(calm=False):
    world(0.65)
    catcher('ground', 120, (0, 0, -0.01))
    floor_m = mat('floor', lin((226, 214, 196)), 0.55)
    wall_m = mat('wall', lin((244, 242, 238)), 0.7)
    wood = mat('wood', lin((176, 128, 86)), 0.45)
    top_m = mat('top', lin((250, 250, 250)), 0.25, coat=0.4)
    green = mat('leaf', lin((70, 130, 90)), 0.6)
    pot = mat('pot', lin((210, 200, 190)), 0.5)
    box('slab', (14, 14, 0.5), (0, 0, -0.25), floor_m, 0.15)
    box('wallL', (0.3, 14, 3.2), (7.15, 0, 1.6), wall_m, 0.06)
    box('wallB', (14, 0.3, 3.2), (0, 7.15, 1.6), wall_m, 0.06)
    # bar / pass along the back wall
    box('bar', (7.5, 1.0, 1.1), (1.8, 5.8, 0.55), mat('barm', TEAL, 0.35, coat=0.4), 0.06)
    box('bartop', (7.7, 1.15, 0.08), (1.8, 5.8, 1.14), top_m, 0.03)
    box('shelf', (6, 0.35, 0.06), (1.8, 6.85, 2.2), wood, 0.02)
    for k in range(8):
        cyl(f'jar{k}', 0.12, 0.3, (-0.8 + k * 0.75, 6.85, 2.38), mat(f'jarm{k}', [ORANGE, WHITE, TEAL][k % 3], 0.2), verts=20)
    # orange accent wall panel
    box('accent', (0.06, 4, 2.4), (6.98, -1, 1.6), mat('acc', ORANGE, 0.5), 0.02)
    # tables
    tables = [(-4, 2.6), (-1.2, 2.4), (-4.2, -0.6), (-1.4, -0.8), (-4.2, -3.8), (-1.2, -4.0), (2.2, -1.6), (4.6, -1.4), (2.6, -4.4), (5.0, -4.4)]
    guests_m = [mat(f'g{k}', c, 0.6) for k, c in enumerate([lin((205, 190, 170)), lin((120, 130, 150)), lin((60, 70, 90)), lin((170, 120, 110)), lin((150, 160, 140))])]
    seated = []
    for i, (x, y) in enumerate(tables):
        cyl(f'tleg{i}', 0.06, 0.72, (x, y, 0.36), wood, verts=16)
        cyl(f'ttop{i}', 0.55, 0.06, (x, y, 0.75), top_m, bw=0.02)
        for c, a in enumerate((0, math.pi)):
            cx, cy = x + math.sin(a) * 0.85, y - math.cos(a) * 0.85
            box(f'ch{i}{c}', (0.42, 0.42, 0.06), (cx, cy, 0.45), wood, 0.03)
            box(f'chb{i}{c}', (0.42, 0.05, 0.45), (cx + math.sin(a) * 0.2, cy - math.cos(a) * 0.2, 0.7), wood, 0.02, rot=(0, 0, a))
            if (i + c) % 3 != 2:
                g, _, _ = person(f'guest{i}{c}', random.choice(guests_m), (cx, cy, 0.0), seated=True)
                g.rotation_euler = (0, 0, a); seated.append(g)
        cyl(f'plate{i}', 0.13, 0.02, (x - 0.2, y, 0.79), top_m, verts=24)
        cyl(f'glass{i}', 0.05, 0.16, (x + 0.25, y + 0.1, 0.86), mat(f'gl{i}', lin((230, 240, 245)), 0.05), verts=16)
        # pendant lamp
        cyl(f'cord{i}', 0.01, 1.4, (x, y, 3.0), mat('cord', INK, 0.5), verts=8)
        lamp = cyl(f'lamp{i}', 0.22, 0.16, (x, y, 2.25), mat(f'lm{i}', ORANGE if i % 2 else TEAL, 0.3), verts=32)
        bpy.ops.object.light_add(type='POINT', location=(x, y, 2.05)); L = bpy.context.object; L.data.energy = 25 if not calm else 35; L.data.color = (1, 0.8, 0.6); L.data.shadow_soft_size = 0.3
    # plants
    for i, (x, y) in enumerate([(-6.3, 6.2), (6.2, 6.2), (-6.3, -6.2), (6.3, -6.3), (6.3, 2.0)]):
        cyl(f'pot{i}', 0.3, 0.5, (x, y, 0.25), pot, bw=0.04, verts=24)
        for k in range(5):
            sphere(f'leaf{i}{k}', random.uniform(0.25, 0.4), (x + random.uniform(-.2, .2), y + random.uniform(-.2, .2), 0.8 + k * 0.18), green, 16)
    # staff carrying trays on loops between the pass and the tables
    staff_m = mat('uniform', TEAL, 0.45)
    staff = []
    loops = [[(0.0, 4.6), (-1.2, 3.4), (-3.0, 1.6), (-2.4, -0.2), (-0.2, 1.4)],
             [(3.5, 4.6), (3.4, 0.0), (3.6, -2.8), (1.4, -3.0), (2.0, 1.6)],
             [(-2.6, 4.6), (-2.8, -2.2), (-3.0, -5.2), (0.2, -2.6), (-0.6, 3.6)]]
    for i, lp_ in enumerate(loops):
        root, legs, arms = person(f'staff{i}', staff_m, (*lp_[0], 0), tray=True)
        staff.append((root, legs, lp_))
    mgr_m = mat('suit', lin((34, 40, 48)), 0.5)
    mgr, mlegs, _ = person('manager', mgr_m, (4.2, 2.4, 0), tablet=True)
    # walking animation along the loops (constant speed, smooth turns, leg swing)
    for root, legs, pts in staff:
        pts = pts + [pts[0]]
        seg = [(Vector((*pts[k], 0)), Vector((*pts[k + 1], 0))) for k in range(len(pts) - 1)]
        total = sum((b - a).length for a, b in seg); speed = 0.045 if not calm else 0.035
        off = random.uniform(0, total)
        for f in range(1, FR + 1):
            d = (off + f * speed) % total
            for a, b in seg:
                L = (b - a).length
                if d <= L: pos = a + (b - a) * (d / L); dirv = (b - a).normalized(); break
                d -= L
            root.location = pos; root.keyframe_insert('location', frame=f)
            root.rotation_euler = (0, 0, math.atan2(dirv.x, -dirv.y)); root.keyframe_insert('rotation_euler', frame=f)
            sw = math.sin(f * 0.55) * 0.45
            for s, lg in zip((1, -1), legs):
                lg.rotation_euler = (sw * s, 0, 0); lg.keyframe_insert('rotation_euler', frame=f)
    # rotation keys must not flip at ±π
    for root, _, _ in staff:
        fc = root.animation_data.action.fcurves if hasattr(root.animation_data.action, 'fcurves') else []
        for c in fc:
            if c.data_path == 'rotation_euler' and c.array_index == 2:
                prev = None
                for kp in c.keyframe_points:
                    if prev is not None:
                        while kp.co[1] - prev > math.pi: kp.co[1] -= 2 * math.pi
                        while kp.co[1] - prev < -math.pi: kp.co[1] += 2 * math.pi
                    prev = kp.co[1]
    # manager slowly scans the floor
    for f in range(1, FR + 1):
        mgr.rotation_euler = (0, 0, math.radians(200 + 35 * math.sin(f / FR * math.pi * 1.4))); mgr.keyframe_insert('rotation_euler', frame=f)
    area('key', (-14, -16, 22), (0, 0, 0), 9000 if not calm else 10000, 14, (1, 0.97, 0.93))
    area('rim', (14, 10, 14), (0, 0, 0), 2500, 10, (0.9, 0.95, 1))
    return mgr

def shot_restaurant():
    calm = SHOT == 'R2'
    mgr = restaurant(calm)
    cam, tgt = camera((0, 0, 0), (0, 0, 0.6), 50)
    for f in range(1, FR + 1):
        k = ease3((f - 1) / (FR - 1))
        if not calm:
            ang = math.radians(-50 + 24 * k); d = 35 - 4 * k; el = 20 - 2 * k
            cam.location = (math.sin(ang) * d, -math.cos(ang) * d, el); tgt.location = (0, 0, 0.4)
        else:
            ang = math.radians(-40 + 8 * k); d = 44 - 28 * k; el = 26 - 16 * k
            cam.location = (4.2 * k + math.sin(ang) * d, 2.4 * k - math.cos(ang) * d, el)
            tgt.location = (4.2 * k, 2.4 * k, 0.4 + 0.8 * k)
        cam.keyframe_insert('location', frame=f); tgt.keyframe_insert('location', frame=f)

# ───────────── problem objects ─────────────
def studio_small():
    world(0.6)
    catcher('floor', 60, (0, 0, -2.2))
    catcher('wall', 60, (0, 3, 0), (math.pi / 2, 0, 0))
    area('key', (-7, -9, 8), (0, 0, 0), 1600, 6)
    area('fill', (8, -6, 1), (0, 0, 0), 500, 8)

def shot_p1():
    studio_small()
    face = mat('face', WHITE, 0.3, coat=0.6); rim = mat('rim', TEAL, 0.25, coat=0.7); hand = mat('hand', INK, 0.3); red = mat('red', lin((230, 70, 60)), 0.3, coat=0.5)
    clock = bpy.data.objects.new('clock', None); sc.collection.objects.link(clock); clock.location = (0.5, 0, 1.7)
    parts = [cyl('rim', 1.5, 0.3, (0, 0, 0), rim, rot=(math.pi / 2, 0, 0), bw=0.08), cyl('face', 1.36, 0.32, (0, -0.01, 0), face, rot=(math.pi / 2, 0, 0))]
    for k in range(12):
        a = k / 12 * 2 * math.pi
        parts.append(box(f'tick{k}', (0.06, 0.04, 0.22 if k % 3 == 0 else 0.12), (math.sin(a) * 1.15, -0.19, math.cos(a) * 1.15), hand, rot=(0, -a, 0)))
    for p in parts: p.parent = clock
    mh = box('min', (0.07, 0.04, 1.0), (0, 0, 0.45), hand, 0.02); hh = box('hour', (0.1, 0.04, 0.65), (0, 0, 0.3), hand, 0.02)
    for h, L in ((mh, 0.45), (hh, 0.3)):
        piv = bpy.data.objects.new(h.name + 'P', None); sc.collection.objects.link(piv); piv.parent = clock; piv.location = (0, -0.22, 0)
        h.parent = piv; h.location = (0, 0, L)
        for f in range(1, FR + 1):
            sp = 2 * math.pi * (2.2 if h is mh else 0.18)
            piv.rotation_euler = (0, sp * ease3((f - 1) / (FR - 1)), 0); piv.keyframe_insert('rotation_euler', frame=f)
    sphere('pin', 0.08, (0, -0.25, 0), red).parent = clock
    # clipboard with rows, the late row in red
    board = box('board', (2.0, 0.08, 2.7), (-0.4, 0.8, -1.5), mat('bd', lin((176, 128, 86)), 0.45), 0.04, rot=(0, math.radians(-8), math.radians(18)))
    paper = box('paper', (1.8, 0.02, 2.4), (0, -0.05, -0.05), mat('pp', WHITE, 0.6), 0.005); paper.parent = board
    for r in range(7):
        bar = box(f'row{r}', (1.3 - (r % 3) * 0.2, 0.01, 0.08), (-0.1, -0.07, 0.9 - r * 0.3), red if r == 3 else mat(f'rw{r}', lin((200, 205, 210)), 0.5)); bar.parent = board
    for f in range(1, FR + 1):
        clock.rotation_euler = (math.radians(6 * math.sin(f / 30)), 0, math.radians(-14 + 10 * ease3(f / FR))); clock.keyframe_insert('rotation_euler', frame=f)
        clock.location = (0.5, 0, 1.7 + 0.12 * math.sin(f / 18)); clock.keyframe_insert('location', frame=f)
    cam, tgt = camera((0, -17, 1.2), (0, 0, 0.1), 60)
    for f in range(1, FR + 1):
        cam.location = (0.8 - 1.2 * ease3(f / FR), -17 + 1.6 * ease3(f / FR), 1.2); cam.keyframe_insert('location', frame=f)

def shot_p2():
    studio_small()
    board = box('board', (4.6, 0.18, 3.6), (0, 0.4, 0.4), mat('bd', WHITE, 0.4, coat=0.4), 0.08)
    cols = [mat('c0', TEAL, 0.3, coat=0.6), mat('c1', ORANGE, 0.3, coat=0.6), mat('c2', lin((210, 214, 220)), 0.4)]
    grid = {}
    for r in range(4):
        for c in range(5):
            m = cols[(r * 2 + c * 3) % 3]
            t = box(f't{r}{c}', (0.72, 0.16, 0.6), (-1.7 + c * 0.85, 0.15, 1.45 - r * 0.75), m, 0.07)
            grid[(r, c)] = t
    swaps = [((0, 1), (2, 3), 8), ((1, 4), (3, 0), 30), ((2, 1), (0, 3), 52)]
    base = {k: t.location.copy() for k, t in grid.items()}
    pos = {k: base[k].copy() for k in grid}
    for f in range(1, FR + 1):
        for a, b, at in swaps:
            k = ease3((f - at) / 18)
            ta, tb = grid[a], grid[b]
            if 0 < k < 1 or f == at + 18:
                pa, pb = base[a], base[b]
                lift = Vector((0, -0.9 * math.sin(k * math.pi), 0))
                ta.location = pa.lerp(pb, k) + lift; tb.location = pb.lerp(pa, k) + lift
        for t in grid.values(): t.keyframe_insert('location', frame=f)
    cam, tgt = camera((0, -14, 2.6), (0, 0, 0.4), 60)
    for f in range(1, FR + 1):
        a = math.radians(-12 + 20 * ease3(f / FR)); cam.location = (math.sin(a) * 14, -math.cos(a) * 14, 2.6); cam.keyframe_insert('location', frame=f)

def shot_p3():
    studio_small()
    teal, orange = mat('teal', TEAL, 0.25, coat=0.7), mat('or', ORANGE, 0.25, coat=0.7)
    gray = mat('gray', lin((214, 218, 224)), 0.35, coat=0.4)
    hs = [1.6, 2.6, 2.0, 3.2]
    bars = []
    for i, h in enumerate(hs):
        b = box(f'bar{i}', (0.55, 0.55, 1.0), (-1.1 + i * 0.75, 0.2, -2.2), [gray, teal, gray, orange][i], 0.06)
        bars.append((b, h))
    for f in range(1, FR + 1):
        for i, (b, h) in enumerate(bars):
            k = back((f - 6 - i * 6) / 26, 1.2); hh = max(0.001, h * k)
            b.scale = (1, 1, hh); b.location = (b.location.x, 0.2, -2.2 + hh / 2); b.keyframe_insert('scale', frame=f); b.keyframe_insert('location', frame=f)
    # stopwatch
    sw = bpy.data.objects.new('sw', None); sc.collection.objects.link(sw); sw.location = (0.2, -0.4, 1.4)
    parts = [cyl('body', 1.0, 0.36, (0, 0, 0), teal, rot=(math.pi / 2, 0, 0), bw=0.08), cyl('face', 0.86, 0.38, (0, -0.01, 0), mat('face', WHITE, 0.3, coat=0.6), rot=(math.pi / 2, 0, 0)),
             cyl('crown', 0.12, 0.3, (0, 0, 1.15), orange, bw=0.03), box('bridge', (0.3, 0.2, 0.12), (0, 0, 1.0), teal, 0.03)]
    for p in parts: p.parent = sw
    piv = bpy.data.objects.new('swP', None); sc.collection.objects.link(piv); piv.parent = sw; piv.location = (0, -0.22, 0)
    hnd = box('swh', (0.05, 0.03, 0.7), (0, 0, 0.3), mat('red', lin((230, 70, 60)), 0.3), 0.01); hnd.parent = piv; hnd.location = (0, 0, 0.3)
    for f in range(1, FR + 1):
        piv.rotation_euler = (0, 2 * math.pi * 1.5 * ease3(f / FR), 0); piv.keyframe_insert('rotation_euler', frame=f)
        sw.rotation_euler = (0, 0, math.radians(-18 + 8 * math.sin(f / 25))); sw.keyframe_insert('rotation_euler', frame=f)
    cam, tgt = camera((0, -15, 1.6), (0, 0, 0.0), 60)
    for f in range(1, FR + 1):
        cam.location = (-0.6 + 1.0 * ease3(f / FR), -16 + 1.2 * ease3(f / FR), 1.0); cam.keyframe_insert('location', frame=f)

# ───────────── build + render ─────────────
{'L': shot_logo, 'L2': shot_logo, 'R': shot_restaurant, 'R2': shot_restaurant, 'P1': shot_p1, 'P2': shot_p2, 'P3': shot_p3}[SHOT]()
if "--info" in sys.argv:
    sc.frame_set(int(args[1]) if len(args) > 1 else FR)
    dg = bpy.context.evaluated_depsgraph_get()
    for o in sc.objects:
        if o.type == "MESH" and (o.name.startswith("dot") or o.name == "wordmark"):
            e = o.evaluated_get(dg); ws = [e.matrix_world @ Vector(c) for c in e.bound_box]
            print("BB", o.name, round(min(v.x for v in ws), 2), round(max(v.x for v in ws), 2), round(min(v.z for v in ws), 2), round(max(v.z for v in ws), 2))
    print("CAM", tuple(round(v, 2) for v in sc.camera.matrix_world.translation), sc.camera.data.lens, sc.camera.data.sensor_fit)
    sys.exit(0)
od = os.path.join(OUT, SHOT + ('_test' if TEST else ''))
os.makedirs(od, exist_ok=True)
for f in range(first, last + 1):
    sc.frame_set(f)
    sc.render.filepath = os.path.join(od, f'{f:04d}.png')
    bpy.ops.render.render(write_still=True)
    print('FRAME', SHOT, f, flush=True)
