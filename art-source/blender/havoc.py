"""HAVOC • model in metres with +X forward and Z up. Run from repo root in Blender 5."""

import bpy as b, random
from math import pi, sin, cos
from mathutils import Vector, Euler
from pathlib import Path

root = Path(__file__).resolve().parents[2]
random.seed(48)
b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
scene.render.use_persistent_data = True
scene.render.image_settings.file_format = "PNG"
scene.render.resolution_percentage = 100
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"


def linear(h):
    return tuple((int(h[i : i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)) + (1,)


def paint(name, h, m=0.1, r=0.35, e=0):
    a = b.data.materials.new(name)
    a.use_nodes = True
    c = linear(h)
    a.diffuse_color = c
    p = a.node_tree.nodes.get("Principled BSDF").inputs
    p["Base Color"].default_value = c
    p["Roughness"].default_value = r
    p["Metallic"].default_value = m
    if e:
        p["Emission Color"].default_value = c
        p["Emission Strength"].default_value = e
    return a


orange = paint("Tangerine", "ff7507", 0.36, 0.26)
olive = paint("Acid", "87891b", 0.3, 0.33)
pink = paint("Pulse", "ff0068", 0.34, 0.24)
rose = paint("Lip", "ff368b", 0.45, 0.23)
gun = paint("Titanium", "514c4b", 0.75, 0.33)
chrome = paint("Aluminium", "bab4ac", 0.87, 0.26)
steel = paint("Steel", "817c78", 0.76, 0.34)
black = paint("Carbon", "232126", 0.45)
rubber = paint("Rubber", "18171b", 0.02, 0.59)
tread = paint("Tread", "242226", 0.06, 0.56)
void = paint("Void", "090811", 0, 0.85)
glass = paint("Smoked", "395475", 0.31, 0.11)
glass.node_tree.nodes.get("Principled BSDF").inputs["Alpha"].default_value = 0.38
glass.surface_render_method = "BLENDED"
cyan = paint("Plasma", "00cbff", 0.18, 0.18, 4)
red = paint("Tail", "ff0821", 0.22, 0.2, 1.6)
white = paint("Ice", "c6fdff", 0.15, 0.21, 5)
ivory = paint("Ivory", "fff4d7")
rotor = paint("Rotor", "91847a", .72, .34)
parts = {}
group = "Chassis"


def finish(o, m, bevel=0, smooth=False):
    o.data.materials.append(m)
    if smooth:
        for f in o.data.polygons:
            f.use_smooth = True
    if bevel:
        mod = o.modifiers.new("Edge", "BEVEL")
        mod.width = bevel
        mod.segments = 3 if bevel > 0.018 else 2
        mod.harden_normals = True
        o.modifiers.new("Normals", "WEIGHTED_NORMAL")
    parts.setdefault(group, []).append(o)
    return o


def mesh(v, f, m, bevel=0, smooth=False):
    d = b.data.meshes.new(m.name)
    d.from_pydata(v, [], f)
    d.update()
    o = b.data.objects.new(m.name, d)
    scene.collection.objects.link(o)
    return finish(o, m, bevel, smooth)


def box(c, d, m, be=0, rot=(0, 0, 0)):
    v = [
        Vector(c)
        + Euler(rot).to_matrix() @ Vector((x * d[0] / 2, y * d[1] / 2, z * d[2] / 2))
        for z in (-1, 1)
        for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))
    ]
    return mesh(
        v,
        [(3, 2, 1, 0), (4, 5, 6, 7)]
        + [(i, (i + 1) % 4, 4 + (i + 1) % 4, i + 4) for i in range(4)],
        m,
        be,
    )


X = (1, 0, 0)
Y = (0, 1, 0)
Z = (0, 0, 1)


def cylinder(c, r, h, m, axis=X, be=0, n=24):
    R = Vector(axis).to_track_quat("Z", "Y").to_matrix()
    v = [
        Vector(c)
        + R @ Vector((r * cos(i * 2 * pi / n), r * sin(i * 2 * pi / n), z * h / 2))
        for z in (-1, 1)
        for i in range(n)
    ]
    o = mesh(
        v,
        [tuple(reversed(range(n))), tuple(range(n, n * 2))]
        + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)],
        m,
        be,
    )
    for p in list(o.data.polygons)[2:]:
        p.use_smooth = True
    return o


def rod(a, c, r, m, n=12):
    v = Vector(c) - Vector(a)
    return cylinder((Vector(a) + Vector(c)) / 2, r, v.length, m, v, 0, n)


def hoop(c, r, t, m, axis=X, n=36):
    R = Vector(axis).to_track_quat("Z", "Y").to_matrix()
    v = []
    f = []
    for i in range(n):
        for j in range(8):
            a = i * 2 * pi / n
            h = j * pi / 4
            v.append(
                Vector(c)
                + R
                @ Vector(
                    ((r + t * cos(h)) * cos(a), (r + t * cos(h)) * sin(a), t * sin(h))
                )
            )
            u = i * 8 + j
            w = i * 8 + (j + 1) % 8
            f.append((u, (u + 8) % (8 * n), (w + 8) % (8 * n), w))
    mesh(v, f, m, 0, True)


def plate(points, axis, d, m, be=0):
    u = Vector(axis) * d / 2
    v = [Vector(p) + s * u for s in (-1, 1) for p in points]
    n = len(points)
    if (v[1] - v[0]).cross(v[2] - v[0]).dot(u) < 0:
        v = v[:n][::-1] + v[n:][::-1]
    mesh(
        v,
        [tuple(reversed(range(n))), tuple(range(n, n * 2))]
        + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)],
        m,
        be,
    )


def loft(sections, m, be=0):
    k = len(sections[0])
    end = (len(sections) - 1) * k
    faces = [tuple(reversed(range(k))), tuple(range(end, end + k))]
    for i in range(0, end, k):
        for j in range(k):
            a = i + j
            z = i + (j + 1) % k
            faces.append((a, z, z + k, a + k))
    o = mesh(sum(sections, []), faces, m, be)
    for p in list(o.data.polygons)[2:]:
        p.use_smooth = True
    return o


sides = (-1, 1)
axles = (-1.43, 1.43)
box((0, 0, 0.54), (4.23, 1.5, 0.54), black, 0.105)
box((2.179, 0, 1.011), (0.179, 1.778, 0.221), olive, 0.052)
box((-2.18, 0, 1.024), (0.175, 1.72, 0.251), olive, 0.044)
box((0, 0, 0.85), (4.5, 1.77, 0.64), olive, 0.105)
box((0, 0, 1.17), (4.45, 1.81, 0.21), orange, 0.09)
# Coke-bottle shoulders and hand profiled hood
profiles = [
    (-2.25, 0.86, 1.13),
    (-2.14, 0.95, 1.24),
    (-1.8, 1.01, 1.33),
    (-1.45, 1.02, 1.37),
    (-0.94, 0.95, 1.31),
    (-0.68, 0.93, 1.29),
    (0.32, 0.93, 1.285),
    (0.89, 0.98, 1.32),
    (1.43, 1, 1.35),
    (1.88, 0.97, 1.28),
    (2.16, 0.92, 1.19),
    (2.25, 0.87, 1.10),
]
loft(
    [
        [
            (x, y * w, h - d)
            for y, d in [
                (-0.88, 0.21),
                (0.88, 0.21),
                (1, 0.15),
                (0.98, 0.085),
                (0.87, 0.02),
                (0.58, 0),
                (0, -0.01),
                (-0.58, 0),
                (-0.87, 0.02),
                (-0.98, 0.085),
                (-1, 0.15),
            ]
        ]
        for x, w, h in profiles
    ],
    orange,
    0.018,
)
# Tinted greenhouse with individual pillars
loft(
    [
        [
            (x, y * w, z)
            for y, z in [
                (-1, 1.205),
                (1, 1.205),
                (0.89, h - 0.06),
                (0.78, h),
                (-0.78, h),
                (-0.89, h - 0.06),
            ]
        ]
        for x, w, h in [
            (-1.43, 0.81, 1.31),
            (-0.79, 0.866, 1.78),
            (-0.56, 0.87, 1.84),
            (0.22, 0.864, 1.84),
            (0.4, 0.86, 1.79),
            (0.99, 0.86, 1.31),
        ]
    ],
    glass,
    0.028,
)
box((-0.18, 0, 1.82), (1.17, 1.44, 0.095), orange, 0.045)
box((0.353, 0, 1.784), (0.095, 1.405, 0.043), pink, 0.014, (0, 0.65, 0))
for s in sides:
    rod((0.32, s * 0.717, 1.801), (0.97, s * 0.854, 1.282), 0.055, orange)
    rod((-0.7, s * 0.716, 1.805), (-1.45, s * 0.828, 1.306), 0.077, orange)
    rod((-0.56, s * 0.74, 1.8), (-0.62, s * 0.868, 1.282), 0.04, black)
    rod((-0.71, s * 0.7, 1.814), (0.34, s * 0.7, 1.814), 0.034, pink)
    rod((-1.4, s * 0.862, 1.31), (0.97, s * 0.862, 1.286), 0.034, black)
    rod((0.62, s * 0.845, 1.316), (0.57, s * 1.015, 1.43), 0.037, gun)
    box((0.57, s * 1.05, 1.445), (0.17, 0.256, 0.135), gun, 0.05)
    box((0.487, s * 1.05, 1.445), (0.015, 0.2, 0.08), glass, 0.007)
    # door and sill
    box((-0.01, s * 0.893, 0.8), (1.66, 0.1, 0.741), olive, 0.045)
    box((-0.01, s * 0.9, 1.185), (1.65, 0.1, 0.23), orange, 0.038)
    box((-0.54, s * 0.963, 1.16), (0.248, 0.041, 0.057), steel, 0.014)
    box((-0.01, s * 0.955, 0.978), (1.43, 0.034, 0.032), gun, 0.012)
    box((-0.01, s * 0.865, 0.347), (1.87, 0.24, 0.17), gun, 0.036)
    for x in (-0.59, -0.45):
        cylinder((x, s * 0.942, 0.36), 0.099, 0.23, chrome, Y, 0.013)
        cylinder((x, s * 1.064, 0.36), 0.078, 0.022, void, Y)
    for j in range(3):
        box(
            (0.754 + 0.07 * j, s * 0.965, 1.15),
            (0.048, 0.038, 0.18),
            black,
            0.014,
            (0, 0.19, 0),
        )
    # graphic paint splatters cut as thin vinyl
    for x, z, r in [
        (-0.19, 0.72, 0.12),
        (0.073, 0.665, 0.097),
        (0.236, 0.615, 0.062),
    ] + [
        (
            random.uniform(-0.56, 0.53),
            random.uniform(0.51, 0.88),
            random.uniform(0.007, 0.023),
        )
        for _ in range(35)
    ]:
        offset = 0.946 + 0.000025 * (len(parts[group]) % 100)
        k = 40 if r > 0.05 else 8
        v = [(x, s * offset, z)]
        for i in range(k):
            a = i * 2 * pi / k
            t = r * random.uniform(0.7, 1.15) * (1.88 if i % 5 == 0 else 1)
            v.append((x + 1.32 * t * cos(a), s * offset, z + t * sin(a)))
        mesh(v, [(0, i + 1, 1 + (i + 1) % k)[::-s] for i in range(k)], pink)
    for x in axles:
        # bolt-on wheel arch
        def arc(a, r, y):
            return (x + cos(a) * r, s * y, 0.552 + sin(a) * r)

        sections = []
        for j in range(29):
            a = -0.15 + j * (pi + 0.30) / 28
            sections.append(
                [
                    arc(a, r, y)
                    for r, y in [
                        (0.607, 0.82),
                        (0.696, 0.82),
                        (0.692, 1.09),
                        (0.658, 1.197),
                        (0.611, 1.198),
                    ]
                ][::s]
            )
        loft(sections, gun, 0.006)
        for j in range(7):
            cylinder(arc(j * pi / 6, 0.639, 1.2), 0.014, 0.011, chrome, Y, 0, 8)
        group = ("Front" if x > 0 else "Rear") + ("Left" if s > 0 else "Right")

        def wheel(r, y, d, m, be=0):
            cylinder((x, s * y, 0.56), r, d, m, Y, be, 48)

        wheel(0.544, 1.002, 0.496, rubber, 0.067)
        for j in range(42):
            a = 2 * pi * j / 42
            for k in sides:
                box(
                    (x + 0.541 * cos(a), s * 1.002 + k * 0.101, 0.56 + 0.541 * sin(a)),
                    (0.043, 0.237, 0.067),
                    tread,
                    0,
                    (0.54 * k, -a, 0),
                )
        wheel(0.44, 1.246, 0.024, pink, 0.01)
        wheel(0.379, 1.264, 0.022, black)
        wheel(0.31, 1.278, 0.012, rotor)
        for j in range(18):
            a = j*pi/9
            cylinder((x+.264*cos(a),s*1.286,.56+.264*sin(a)),.014,.006,void,Y,0,6)
            if j%3 == 0:
                cylinder((x+.112*cos(a),s*1.338,.56+.112*sin(a)),.019,.013,chrome,Y,0,6)
        for r, y, t, m in [
            (0.458, 1.236, 0.012, tread),
            (0.417, 1.263, 0.018, rose),
            (0.375, 1.278, 0.01, pink),
            (0.146, 1.298, 0.013, rose),
        ]:
            hoop((x, s * y, 0.56), r, t, m, Y, 48)
        for j in range(10):
            a = pi * j / 5
            box(
                (x + 0.253 * cos(a), s * 1.297, 0.56 + 0.253 * sin(a)),
                (0.27, 0.052, 0.048),
                pink,
                0.009,
                (0, -a, 0),
            )
            cylinder(
                (x + 0.121 * cos(a), s * 1.33, 0.56 + 0.121 * sin(a)),
                0.012,
                0.02,
                gun,
                Y,
                0,
                8,
            )
        wheel(0.14, 1.298, 0.063, pink, 0.012)
        wheel(0.091, 1.335, 0.021, rose, 0.008)
        group = "Chassis"
# Hood, grille and skid plates
box((1.49, 0, 1.33), (0.78, 1.04, 0.136), orange, 0.065)
box((1.61, 0, 1.388), (0.49, 0.976, 0.096), gun, 0.032)
box((1.63, 0, 1.592), (0.144, 0.34, 0.068), chrome, 0.023)
box((1.703, 0, 1.59), (0.02, 0.281, 0.042), white, 0.01)
box((2.238, 0, 0.619), (0.126, 1.37, 0.49), void, 0.036)
box((2.271, 0, 0.361), (0.28, 1.948, 0.164), steel, 0.032)
for i in range(4):
    y = (i - 1.5) * 0.238
    for x, r, h, m in [
        (1.49, 0.087, 0.37, gun),
        (1.677, 0.108, 0.195, steel),
        (1.78, 0.113, 0.083, chrome),
        (1.824, 0.092, 0.012, void),
        (1.833, 0.045, 0.012, black),
    ]:
        cylinder((x, y, 1.492), r, h, m, X, 0.005)
    hoop((1.838, y, 1.492), 0.102, 0.009, chrome)
    cylinder((2.326, y, 0.644), 0.049, 0.274, gun, Z, 0.006)
    for j in range(5):
        hoop((2.326, y, 0.55 + 0.04 * j), 0.053, 0.011, steel, Z, 20)
    hoop((2.326, y, 0.784), 0.062, 0.017, pink, Z, 24)
for y in (-0.456, 0, 0.456):
    box((2.396, y, 0.426), (0.127, 0.074, 0.306), chrome, 0.018, (0, -0.22, 0))
box((2.285, 0, 0.916), (0.067, 0.532, 0.166), black, 0.015)
b.ops.object.text_add(location=(2.324, 0, 0.916), rotation=(pi / 2, 0, pi / 2))
txt = b.context.object
txt.data.body = "HAVOC"
txt.data.align_x = "CENTER"
txt.data.align_y = "CENTER"
txt.data.size = 0.12
txt.data.shear = 0.19
txt.data.extrude = 0.002
b.ops.object.convert(target="MESH")
finish(txt, ivory)
for s in sides:
    for i in range(3):
        box((2.29, s * 0.846, 0.334 + i * 0.088), (0.255, 0.457, 0.076), chrome, 0.018)
        for y in (0.714, 0.844, 0.974):
            box((2.417, s * y, 0.334 + i * 0.088), (0.012, 0.089, 0.037), black, 0.006)
    for size, x, m in [
        (1.14, 2.244, black),
        (0.98, 2.27, glass),
        (0.78, 2.29, cyan),
        (0.42, 2.302, white),
    ]:
        plate(
            [
                (x, s * (0.624 + size * y), 1.036 + size * z)
                for y, z in [
                    (-0.235, -0.044),
                    (0.173, -0.1),
                    (0.248, 0.05),
                    (0.18, 0.132),
                    (-0.222, 0.034),
                ]
            ],
            X,
            0.032,
            m,
            0.012,
        )
    cylinder((2.32, s * 0.782, 1.057), 0.075, 0.01, white)
    hoop((2.324, s * 0.782, 1.057), 0.085, 0.014, cyan)
    box((2.26, s * 0.273, 1.04), (0.072, 0.18, 0.04), cyan, 0.013)
    # tail
    box((-2.245, s * 0.571, 1.005), (0.12, 0.556, 0.258), black, 0.046)
    for y in (0.447, 0.692):
        box((-2.305, s * y, 1.006), (0.093, 0.213, 0.188), red, 0.039)
        for j in range(3):
            box((-2.353, s * y, 0.972 + j * 0.035), (0.012, 0.164, 0.011), ivory, 0.004)
    box((-2.226, s * 0.611, 0.5), (0.24, 0.736, 0.49), steel, 0.06)
    box((-2.347, s * 0.611, 0.48), (0.084, 0.604, 0.335), black, 0.032)
    for y in (0.473, 0.743):
        cylinder((-2.406, s * y, 0.472), 0.13, 0.207, chrome, X, 0.01)
        cylinder((-2.51, s * y, 0.472), 0.11, 0.012, void)
        hoop((-2.52, s * y, 0.472), 0.117, 0.012, steel)
        for z in (0.31, 0.695):
            cylinder((-2.352, s * y, z), 0.024, 0.024, gun, X, 0, 8)
    box((-1.897, s * 0.51, 1.475), (0.145, 0.065, 0.52), gun, 0.012, (0, -0.28, 0))
    plate(
        [
            (x, s * 0.97, z)
            for x, z in [(-2.24, 1.596), (-1.78, 1.646), (-1.78, 1.832), (-2.19, 1.956)]
        ],
        Y,
        0.038,
        gun,
        0.012,
    )
box((-1.99, 0, 1.738), (0.418, 1.968, 0.086), black, 0.025, (0, 0.158, 0))
box((-2.192, 0, 1.784), (0.037, 1.934, 0.043), gun, 0.012)
for i in range(3):
    box(
        (-1.548 - 0.122 * i, 0, 1.44 - i * 0.044),
        (0.149, 0.94, 0.041),
        gun,
        0.012,
        (0, -0.28, 0),
    )
box((-2.3, 0, 0.628), (0.24, 0.564, 0.494), gun, 0.052)
box((-2.43, 0, 0.624), (0.058, 0.414, 0.348), void, 0.019)
cylinder((-2.466, 0, 0.658), 0.119, 0.012, ivory)
box((-2.47, 0, 0.558), (0.014, 0.129, 0.098), ivory, 0.006)
for s in sides:
    box(
        (-2.478, s * 0.052, 0.644), (0.012, 0.077, 0.042), void, 0.006, (s * 0.29, 0, 0)
    )
    box((-2.48, s * 0.021, 0.528), (0.008, 0.009, 0.042), void)
# Turret plumbing and swivelling mount
for s in sides:
    cylinder((-0.924, s * 0.427, 1.645), 0.225, 0.188, orange, Y, 0.022)
    cylinder((-0.924, s * 0.535, 1.645), 0.123, 0.076, gun, Y, 0.013)
    cylinder((-0.924, s * 0.586, 1.645), 0.078, 0.038, chrome, Y, 0.011)
    for x, z, angle in [(-1.03, 1.915, -0.33), (-0.826, 1.939, 0)]:
        axis = (sin(angle), 0, cos(angle))
        cylinder((x, s * 0.48, z), 0.065, 0.337, steel, axis, 0.008)
        c = Vector((x, s * 0.48, z)) + Vector(axis) * 0.155
        cylinder(c, 0.084, 0.048, chrome, axis, 0.006)
        cylinder(c + Vector(axis) * 0.026, 0.056, 0.011, void, axis)
    for j in range(3):
        rod(
            (-1.4, s * (0.19 + j * 0.068), 1.425),
            (-0.78, s * (0.19 + j * 0.068), 1.7),
            0.033,
            gun,
        )
cylinder((-0.27, 0, 1.895), 0.43, 0.106, gun, Z, 0.023, 40)
group = "Turret"
cylinder((-0.27, 0, 1.963), 0.38, 0.056, black, Z, 0.014, 40)
box((-0.506, 0, 2.078), (0.41, 0.66, 0.238), gun, 0.053)
for y, z, l in [(-0.156, 2.083, 0.0), (0.156, 2.083, 0.0), (0, 2.312, 0.074)]:
    for x, r, d, m in [
        (-0.48, 0.081, 0.56, steel),
        (-0.303, 0.12, 0.135, gun),
        (0.036, 0.126, 0.598, orange),
        (0.334, 0.122, 0.038, steel),
        (0.415, 0.096, 0.16, gun),
        (0.5, 0.11, 0.073, chrome),
        (0.54, 0.087, 0.014, void),
    ]:
        cylinder((x + l, y, z), r, d, m, X, 0.008, 24)
    for x in (-0.212, 0.286):
        hoop((x + l, y, z), 0.124, 0.005, steel, X, 24)
    hoop((0.54 + l, y, z), 0.098, 0.011, chrome)
for x in (-0.43, -0.181):
    cylinder((x, 0, 2.413), 0.04, 0.17, steel, Z, 0.006)
cylinder((-0.32, 0, 2.49), 0.046, 0.56, gun, X, 0.009)
cylinder((-0.1, 0, 2.49), 0.074, 0.119, chrome, X, 0.008)
cylinder((-0.038, 0, 2.49), 0.05, 0.014, cyan)

# collars, vent slots and fasteners
for y, z in [(-0.156, 2.083), (0.156, 2.083), (0, 2.312)]:
    for x in (-0.775, -0.632):
        cylinder((x, y, z), 0.091, 0.045, gun, X, 0.005)
        cylinder((x - 0.025, y, z), 0.059, 0.015, black)
group = "Chassis"
for s in sides:
    for j in range(7):
        cylinder((-0.88 + 0.29 * j, s * 0.993, 0.35), 0.019, 0.022, steel, Y, 0, 6)
    for x in axles:
        for j in range(7):
            a = pi * j / 6
            cylinder(
                (x + cos(a) * 0.635, s * 1.207, 0.552 + sin(a) * 0.635),
                0.012,
                0.011,
                gun,
                Y,
                0,
                6,
            )
    for j in range(4):
        box((-2.275, s * 0.51, 0.803 + j * 0.018), (0.062, 0.417, 0.009), black)
    for j in range(5):
        box(
            (1.18 + 0.114 * j, s * 0.635, 1.344),
            (0.064, 0.142, 0.014),
            gun,
            0.005,
            (0, 0.025, 0),
        )
# HAVOC Mk II. Cockpit behind the tinted glass, fixed roll cage and console.
box((-0.12, 0, 1.296), (1.93, 1.63, 0.055), void, 0.02)
box((0.64, 0, 1.36), (0.28, 1.47, 0.13), black, 0.042)
box((0.47, 0, 1.39), (0.08, 0.33, 0.105), gun, 0.018)
box((0.425, 0, 1.39), (0.01, 0.26, 0.045), cyan)
rod((-0.69, -0.665, 1.734), (-0.69, 0.665, 1.734), 0.037, orange)
for s in sides:
    y = s * 0.378
    box((-0.29, y, 1.44), (0.163, 0.47, 0.379), black, 0.065, (0, -0.18, 0))
    box((-0.34, y, 1.666), (0.158, 0.273, 0.196), gun, 0.053, (0, -0.18, 0))
    for k in sides:
        box(
            (-0.218, y + k * 0.185, 1.481),
            (0.137, 0.10, 0.31),
            gun,
            0.038,
            (0, -0.17, 0),
        )
        box(
            (-0.183, y + k * 0.088, 1.455),
            (0.036, 0.046, 0.357),
            pink,
            0.009,
            (0, -0.235, 0),
        )
    rod((-0.64, s * 0.64, 1.75), (-0.52, s * 0.739, 1.3), 0.034, orange)
    rod((-0.65, s * 0.65, 1.74), (-0.72, -s * 0.65, 1.3), 0.024, steel)
    rod((0.36, s * 0.703, 1.762), (0.956, s * 0.771, 1.3), 0.022, black)
    rod((0.387, s * 0.61, 1.803), (0.935, s * 0.72, 1.36), 0.016, steel)
hoop((0.28, 0.378, 1.455), 0.138, 0.018, black, (1, 0, 0.46))
rod((0.28, 0.25, 1.455), (0.28, 0.51, 1.455), 0.016, steel)
rod((0.28, 0.378, 1.455), (0.61, 0.378, 1.36), 0.033, gun)
# Rear cooling louvers, illuminated wing, diffuser and titanium tow eyes.
box((-2.223, 0, 1.78), (0.029, 1.76, 0.05), black, 0.008)
box((-2.242, 0, 1.785), (0.014, 1.51, 0.018), red)
box((-2.274, 0, 1.013), (0.049, 0.55, 0.185), void, 0.017)
for j in range(-2, 3):
    box((-2.322, j * 0.091, 0.298), (0.419, 0.026, 0.2), black, 0.008, (0, -0.24, 0))
    box((-2.516, j * 0.091, 0.248), (0.026, 0.029, 0.135), steel, 0.005, (0, -0.24, 0))
for s in sides:
    for j in range(4):
        box(
            (-2.305, 0.125 * s, 0.952 + j * 0.037),
            (0.039, 0.211, 0.012),
            steel,
            0,
            (0, 0.29, 0),
        )
    hoop((-2.426, s * 0.904, 0.284), 0.062, 0.018, pink, Y, 20)
    rod((-2.43, s * 0.904, 0.34), (-2.282, s * 0.904, 0.405), 0.022, chrome)
    for j in range(6):
        box(
            (-1.18 - j * 0.117, s * 0.636, 1.525 - j * 0.046),
            (0.142, 0.127, 0.041),
            black,
            0.007,
            (0, -0.38, 0),
        )
    for y in (0.473, 0.743):
        hoop((-2.525, s * y, 0.472), 0.079, 0.006, gun, X, 24)
    for j in range(3):
        box(
            (-2.048 + 0.071 * j, s * 0.993, 1.765),
            (0.036, 0.009, 0.138),
            pink,
            0,
            (0, 0.38, 0),
        )
    # Split hood stripes, external bonnet catches and vented side armour.
    for x0, x1 in zip(profiles[7:-1], profiles[8:]):
        for y, w, m in [(0.473, 0.071, black), (0.536, 0.016, ivory)]:
            a, _, z0 = x0
            b1, _, z1 = x1
            rod((a, y * s, z0 + 0.012), (b1, y * s, z1 + 0.012), w * 0.44, m, 8)
    for x in (1.12, 1.84):
        z = 1.35 if x < 1.3 else 1.296
        cylinder((x, 0.741 * s, z), 0.048, 0.021, gun, Z, 0.004, 12)
        cylinder((x, 0.741 * s, z + 0.017), 0.021, 0.021, chrome, Z, 0, 6)
    box((0.04, s * 0.98, 0.377), (1.39, 0.089, 0.089), black, 0.021)
    rod((-0.32, s * 1.024, 0.374), (0.68, s * 1.024, 0.374), 0.037, chrome)
    for x in (-0.25, 0.55):
        cylinder((x, s * 1.024, 0.374), 0.052, 0.052, gun, X, 0, 12)
    for x in axles:
        group = ("Front" if x > 0 else "Rear") + ("Left" if s > 0 else "Right")
        for j in range(20):
            a = (j + 0.5) * pi / 10
            cylinder(
                (x + 0.245 * cos(a), s * 1.286, 0.56 + 0.245 * sin(a)),
                0.018,
                0.009,
                void,
                Y,
                0,
                6,
            )
            cylinder(
                (x + 0.393 * cos(a), s * 1.283, 0.56 + 0.393 * sin(a)),
                0.012,
                0.02,
                chrome,
                Y,
                0,
                6,
            )
            box(
                (x + 0.49 * cos(a), s * 1.25, 0.56 + 0.49 * sin(a)),
                (0.045, 0.012, 0.078),
                tread,
                0,
                (0, -a, 0),
            )
        hoop((x, s * 1.25, 0.56), 0.51, 0.006, tread, Y, 48)
        cylinder((x, s * 1.357, 0.56), 0.063, 0.039, gun, Y, 0.006, 6)
        cylinder((x, s * 1.38, 0.56), 0.037, 0.009, chrome, Y, 0, 6)
        group = "Chassis"

# Endurance kit. Twin-plane wing, running lights, bracing and heat shielding.
box((-2.11, 0, 1.885), (.217, 1.942, .046), gun, .012, (0,.29,0))
box((-2.212,0,1.916),(.026,1.936,.018),pink,.006)
for i in range(-9,10):
    box((-2.218,i*.092,1.784),(.016,.076,.023),red if abs(i)<7 else ivory,.004)
for s in sides:
    for y in (.29,.76):
        rod((-2.05,s*y,1.782),(-2.128,s*y,1.882),.016,steel)
    rod((-1.85,s*.51,1.386),(-2.057,s*.08,1.705),.021,chrome)
    for j in range(3):
        cylinder((-2.16+j*.125,s*.997,1.678),.016,.021,chrome,Y,0,8)
        box((-2.38,s*(.52+j*.102),.838),(.018,.058,.075),ivory,.004,(.42,0,0))
    for y in (.39,.62,.85):
        box((-2.235,s*y,.245),(.575,.032,.13),gun,.009,(0,.11,0))
        box((-2.509,s*y,.278),(.032,.035,.115),pink,.005,(0,.11,0))
    for y in (.473,.743):
        hoop((-2.521,s*y,.472),.098,.006,red,X,24)
    box((0,s*1.044,.31),(1.575,.126,.092),gun,.019)
    box((0,s*1.107,.31),(1.456,.013,.021),pink,.004)
    for j in range(5):
        box((-.62+j*.115,s*1.075,.453),(.047,.052,.185),steel,.006,(0,-.38,0))

# Mk III: offset rangefinder, ammo feeds and thermal shielding move with the gun.
group = "Turret"
for s in sides:
    box((-.36,s*.375,2.077),(.48,.123,.264),black,.025)
    for i in range(5):
        x = -.532 + .083*i
        cylinder((x,s*.433,2.08),.031,.179,chrome,Z,.004,10)
        cylinder((x,s*.433,2.17),.028,.07,orange,Z,.004,10)
    for i in range(3):
        box((-.728,s*(.115+i*.059),2.092),(.026,.032,.111),cyan,.004,(.24*s,0,0))
    for x in (.156,.267):
        hoop((x,s*.156,2.083),.127,.012,gun,X,20)
box((-.49,0,2.452),(.265,.246,.102),black,.022)
box((-.351,0,2.457),(.018,.184,.048),cyan,.006)
group = "Chassis"
for s in sides:
    # Braced wheel guards bridge the tyre contact patches.
    for x in axles:
        for j in range(-2,3):
            a = j*.355
            px, pz = x+.682*sin(a), .56+.682*cos(a)
            box((px,s*1.077,pz),(.241,.366,.061),gun,.009,(0,a,0))
            box((px,s*1.261,pz),(.223,.025,.052),orange if j else ivory,.005,(0,a,0))
            cylinder((px,s*1.282,pz),.014,.014,chrome,Y,0,6)
    # Radiator banks, fuel lines and corner lamps.
    box((1.58,s*.646,1.387),(.632,.258,.058),black,.018)
    for i in range(6):
        box((1.324+i*.101,s*.646,1.431),(.051,.205,.018),steel,.004,(0,-.28,0))
    for z in (.401,.471):
        rod((-.62,s*1.108,z),(.65,s*1.108,z),.022,gun)
        for x in (-.59,.57):
            cylinder((x,s*1.108,z),.031,.092,chrome,X,0,10)
    box((-1.51,s*.744,1.377),(.461,.247,.102),black,.022)
    for j in range(4):
        box((-1.66+.1*j,s*.744,1.441),(.045,.21,.03),orange,.003,(0,-.32,0))
    box((-2.399,s*.955,.512),(.062,.089,.372),black,.012)
    for j in range(4):
        box((-2.439,s*.955,.382+j*.084),(.018,.052,.061),red,.005)
    # Two telescoping dampers between deck and aerofoil.
    rod((-1.73,s*.86,1.377),(-2.09,s*.86,1.731),.021,chrome)
    rod((-1.73,s*.86,1.377),(-1.926,s*.86,1.57),.038,gun)
    for j in range(6):
        hoop((-1.755-j*.027,s*.86,1.401+j*.027),.044,.009,pink,(-.707,0,.707),12)
    box((-2.234,s*.976,1.796),(.025,.055,.244),pink,.007,(0,.14,0))
    for j in range(4):
        box((-2.215,s*(.43+.12*j),1.904),(.025,.062,.035),ivory,.004,(.36,0,0))
# Vented rear undertray with titanium edges.
for i in range(-3,4):
    y=i*.103
    box((-2.365,y,.211),(.442,.024,.138),black,.007,(0,.158,0))
    box((-2.585,y,.246),(.013,.028,.128),steel,.003,(0,.158,0))

# Mk IV: split rally wing, centre brake strip and armoured intercooler.
group = "Chassis"
for s in sides:
    box((-2.066,s*1.03,1.826),(.57,.062,.345),black,.022,(0,.22,0))
    box((-2.082,s*1.065,1.919),(.49,.019,.09),orange,.008,(0,.22,0))
    for j in range(3):
        box((-2.22+j*.087,s*1.071,1.798),(.043,.015,.105),ivory,0,(0,-.37,0))
    box((-2.242,s*.595,1.954),(.14,.909,.045),black,.009,(0,.22,0))
    box((-2.314,s*.595,1.968),(.017,.902,.027),orange,.004)
    rod((-2.16,s*.95,1.23),(-2.244,s*.735,1.9),.024,gun)
    box((-2.34,s*.541,1.245),(.121,.719,.117),black,.018)
    for j in range(7):
        box((-2.406,s*(.252+j*.096),1.248),(.017,.073,.051),red,.004)
    box((2.46,s*.664,.319),(.32,.785,.073),black,.014,(0,-.08,0))
    box((2.616,s*.664,.329),(.026,.754,.024),orange,.004)
    rod((2.568,s*.91,.341),(2.429,s*.902,.739),.014,chrome)
    for j in range(3):
        box((.38+j*.102,s*1.067,.755),(.063,.048,.394),black,.006,(0,-.38,0))
        box((.38+j*.102,s*1.094,.756),(.023,.016,.352),ivory,0,(0,-.38,0))
    # Safety mesh over the rear quarter window, plus twin shark fins.
    for j in range(4):
        rod((-.96+j*.115,s*.753,1.322),(-.727+j*.086,s*.682,1.662),.014,gun,8)
    plate([(-1.86,s*.39,1.37),(-1.47,s*.39,1.44),(-1.84,s*.39,1.738)],Y,.035,gun,.005)

# V6 endurance conversion. All parts share the original pivots and materials.
for s in sides:
    # Carbon wing fences, illuminated inner edge and cross-braced supports.
    plate([(-2.42,s*1.095,1.76),(-2.43,s*1.095,2.04),
           (-2.03,s*1.095,2.035),(-1.79,s*1.095,1.71)],Y,.042,black,.008)
    box((-2.412,s*1.095,1.911),(.027,.047,.19),red,.004)
    for j in range(3):
        box((-2.28+j*.106,s*1.12,1.884),(.055,.009,.15),ivory if j else orange,0,(0,-.42,0))
    box((-2.319,s*.616,1.994),(.034,.856,.032),orange,.006)
    rod((-2.31,s*1.067,1.79),(-2.077,s*.753,1.405),.018,chrome,8)
    # Shielded exhaust outlets with heat bands and stepped diffuser tips.
    for y in (.473,.743):
        cylinder((-2.533,s*y,.472),.094,.045,void,X,0,16)
        hoop((-2.561,s*y,.472),.097,.013,steel,X,16)
        hoop((-2.561,s*y,.472),.078,.007,red,X,16)
    for j in range(3):
        y=s*(.481+j*.158)
        box((-2.366,y,.234),(.516,.034,.155),black,.006,(0,.17,0))
        box((-2.624,y,.279),(.028,.036,.136),orange,.004,(0,.17,0))
    # Vented front canards and sill reinforcement.
    for k in range(2):
        z=.47+k*.119
        plate([(2.52,s*.86,z),(2.24,s*1.193,z+.065),(2.032,s*1.18,z+.116),
               (2.115,s*.89,z+.093)],Z,.032,black,.004)
        rod((2.24,s*1.193,z+.065),(2.032,s*1.18,z+.116),.014,orange,8)
    box((0,s*1.074,.299),(1.83,.073,.096),black,.012)
    box((0,s*1.114,.306),(1.68,.017,.026),orange,.003)
    for j in range(5):
        box((-.73+.127*j,s*1.121,.39),(.059,.026,.125),steel,.003,(0,-.5,0))
    # Tail vent latches and spine around the centre brake light.
    rod((-2.39,s*.182,1.203),(-2.363,s*.346,1.344),.023,gun,8)
    box((-2.411,s*.083,1.245),(.029,.127,.051),red,.005)
    box((-2.357,s*.105,1.244),(.096,.21,.098),black,.006)

# Bake bevels and merge by articulation, preserving PBR slots and pivots.
dg = b.context.evaluated_depsgraph_get()
b.context.view_layer.update()
for name, objs in parts.items():
    for o in objs:
        if o.modifiers:
            data = b.data.meshes.new_from_object(o.evaluated_get(dg))
            o.modifiers.clear()
            o.data = data
    b.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    b.context.view_layer.objects.active = objs[0]
    b.ops.object.join()
    o = b.context.object
    o.name = name
    o.data.name = name
    center = (
        (0, 0, 0)
        if name == "Chassis"
        else (
            (-0.27, 0, 1.9)
            if name == "Turret"
            else (
                1.43 if name.startswith("Front") else -1.43,
                1.002 if name.endswith("Left") else -1.002,
                0.56,
            )
        )
    )
    scene.cursor.location = center
    b.ops.object.origin_set(type="ORIGIN_CURSOR")
    b.ops.object.transform_apply(location=False, rotation=True, scale=True)
    print(
        name, len(o.material_slots), sum(len(f.vertices) - 2 for f in o.data.polygons)
    )
# Local ambient occlusion baked into linear vertex colours for the mobile renderer.
# Ignore glazing and other moving parts so wheel and turret shadows don't rotate on panels.
from mathutils.bvhtree import BVHTree


def bake_contacts(obj):
    data = obj.data
    tree = BVHTree.FromPolygons(
        [v.co for v in data.vertices],
        [
            tuple(face.vertices)
            for face in data.polygons
            if data.materials[face.material_index].name != "Smoked"
        ],
    )
    attr = data.color_attributes.new(name="Contact", type="BYTE_COLOR", domain="POINT")
    data.color_attributes.active_color = attr
    rays = []
    for i in range(40):
        z = (i + 0.5) / 20 - 1
        r = (1 - z * z) ** 0.5
        rays.append(Vector((cos(2.39996 * i) * r, sin(2.39996 * i) * r, z)))
    colors = []
    for v in data.vertices:
        n = v.normal
        start = v.co + 0.006 * n
        shadow = 0
        for direction in rays:
            weight = n.dot(direction)
            if weight <= 0:
                continue
            dist = tree.ray_cast(start, direction, 0.42)[3]
            if dist is not None:
                shadow += weight * (1 - dist / 0.42)
        ao = max(0.22, 1 - 0.085 * shadow)
        colors.extend((ao, ao, ao, 1))
    attr.data.foreach_set("color", colors)


for key in parts:
    bake_contacts(b.data.objects[key])

scene.cursor.location = (0, 0, 0)
b.ops.object.select_all(action="SELECT")
b.ops.export_scene.gltf(
    filepath=str(root / "preview/public/Havoc.glb"),
    export_format="GLB",
    export_vertex_color="ACTIVE",
    use_selection=True,
)
b.ops.export_scene.fbx(
    filepath=str(root / "game/NitroClash/Assets/Art/Havoc/Havoc.fbx"),
    use_selection=True,
    apply_unit_scale=True,
    apply_scale_options="FBX_SCALE_UNITS",
    bake_anim=False,
)
scene.world = b.data.worlds.new("Studio")
scene.world.color = (0.26, 0.27, 0.34)
group = "Studio"
box((0, 0, -0.059), (4000, 4000, 0.11), paint("Floor", "3e3d45", 0.32, 0.42))


def point(o, target=(0, 0, 1.04)):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


def lamp(pos, w, power, color):
    b.ops.object.light_add(type="AREA", location=pos)
    o = b.context.object
    o.data.shape = "RECTANGLE"
    o.data.size = w
    o.data.size_y = 1.9
    o.data.energy = power
    o.data.color = color
    point(o)


lamp((3, -4, 6), 6, 830, (1, 0.84, 0.7))
lamp((-3, 3, 5), 4, 1360, (1, 0.49, 0.22))
lamp((-5, -3, 3), 4, 510, (0.61, 0.76, 1))
lamp((4, 3, 3), 4, 650, (0.6, 0.77, 1))
lamp((0, 0, 7), 5, 530, (1, 1, 1))
b.ops.object.camera_add()
scene.camera = cam = b.context.object
out = root / "design/vehicles/havoc/renders"


def shot(name, loc):
    cam.location = loc
    point(cam, (0, 0, 1.17))
    cam.data.lens = 54
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 800
    scene.render.filepath = str(out / (name + ".png"))
    if name == "studio":
        b.context.preferences.filepaths.save_version = 0
        b.ops.wm.save_as_mainfile(
            filepath=str(root / "art-source/blender/Havoc.blend"), compress=True
        )
    b.ops.render.render(write_still=True)


shot("studio", (6.7, -7.6, 3.43))
shot("chase", (-8.92, -4.45, 3.52))

# Decimated, separate runtime levels. Preserve source and rotating origins.
scene.render.use_persistent_data = False
for lod, ratio in [(1, 0.45), (2, 0.10)]:
    b.ops.object.select_all(action="DESELECT")
    for key in (
        "Chassis",
        "Turret",
        "FrontRight",
        "FrontLeft",
        "RearLeft",
        "RearRight",
    ):
        o = b.data.objects[key]
        o.select_set(True)
        m = o.modifiers.new("LOD", "DECIMATE")
        m.ratio = ratio
        m.use_collapse_triangulate = True
    b.ops.export_scene.gltf(
        filepath=str(root / f"preview/public/Havoc{lod}.glb"),
        export_format="GLB",
        export_vertex_color="ACTIVE",
        use_selection=True,
        export_apply=True,
    )
    b.ops.export_scene.fbx(
        filepath=str(root / f"game/NitroClash/Assets/Art/Havoc/Havoc{lod}.fbx"),
        use_selection=True,
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_UNITS",
        bake_anim=False,
    )
    for o in b.context.selected_objects:
        o.modifiers.clear()
