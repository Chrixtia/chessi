"""Chessi's app icons and firework mask. Run from repo root in Blender 4.3."""

import os
from functools import lru_cache
from math import cos, pi, radians, sin
from pathlib import Path

import bpy as b
from mathutils import Vector

b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = int(os.getenv("SAMPLES", "24"))
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 3
scene.render.film_transparent = True
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "Standard"
root = Path(os.getenv("DEST", "public")).resolve()
scene.world = b.data.worlds.new("Studio")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (
    0.66,
    0.73,
    0.85,
    1,
)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.49

b.ops.object.camera_add()
cam = scene.camera = b.context.object
cam.data.type = "ORTHO"


def camera(size, height, tilt=9, turn=0):
    centre = Vector((0, 0, height))
    a, t = radians(tilt), radians(turn)
    cam.location = centre + 400 * Vector((sin(t) * cos(a), -cos(t) * cos(a), sin(a)))
    cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.ortho_scale = size


def light(location, energy, size, color):
    b.ops.object.light_add(type="AREA", location=location)
    lamp = b.context.object
    lamp.rotation_euler = (
        (Vector((0, 0, 28)) - lamp.location).to_track_quat("-Z", "Y").to_euler()
    )
    lamp.data.energy = energy
    lamp.data.shape = "DISK"
    lamp.data.size = size
    lamp.data.color = color


light((-65, -95, 132), 166000, 76, (1, 0.95, 0.85))
light((80, -42, 67), 69000, 60, (0.73, 0.86, 1))
light((43, 54, 100), 210000, 50, (1, 0.94, 0.8))


@lru_cache(None)
def material(color):
    mat = b.data.materials.new(color)
    mat.use_nodes = True
    node = mat.node_tree.nodes["Principled BSDF"]
    node.inputs["Base Color"].default_value = [
        pow(v / 255, 2.2) for v in bytes.fromhex(color)
    ] + [1]
    node.inputs["Roughness"].default_value = 0.29
    node.inputs["Metallic"].default_value = (
        0.48 if color in ("f6a51b", "ffca38", "ffd977") else 0.1
    )
    node.inputs["Specular IOR Level"].default_value = 0.28
    return mat


def finish(obj, color, rounding=0):
    obj.data.materials.append(material(color))
    if rounding:
        bevel = obj.modifiers.new("Soft edges", "BEVEL")
        bevel.width = rounding
        bevel.segments = 4
        bevel.harden_normals = True
        obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    return obj


def mesh(name, points, faces, color, rounding=0):
    geo = b.data.meshes.new(name)
    geo.from_pydata(points, [], faces)
    geo.update()
    obj = b.data.objects.new(name, geo)
    scene.collection.objects.link(obj)
    return finish(obj, color, rounding)


def ball(x, y, z, r, color):
    b.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, location=(x, y, z))
    obj = b.context.object
    obj.scale = r if isinstance(r, tuple) else (r, r, r)
    for face in obj.data.polygons:
        face.use_smooth = True
    return finish(obj, color)


def lathe(color, profile, bevel=0.4, sides=64):
    # Rings in ascending order, radius then elevation.
    points = [
        (r * cos(2 * pi * i / sides), r * sin(2 * pi * i / sides), z)
        for r, z in profile
        for i in range(sides)
    ]
    faces = [tuple(reversed(range(sides)))]
    for j in range(len(profile) - 1):
        for i in range(sides):
            a = j * sides + i
            c = j * sides + (i + 1) % sides
            faces.append((a, c, c + sides, a + sides))
    faces.append(tuple(range(len(points) - sides, len(points))))
    return mesh("Turned wood", points, faces, color, bevel)


def band(r, z, h, color):
    lathe(color, [(r, z), (r, z + h)], min(h * 0.43, 1.4))


def relief(name, outline, depth, color, edge, center=0):
    # The front face looks down the negative Y axis.
    n = len(outline)
    if (
        sum(
            x * outline[(i + 1) % n][1] - z * outline[(i + 1) % n][0]
            for i, (x, z) in enumerate(outline)
        )
        < 0
    ):
        outline = outline[::-1]
    vertices = [(x, center + y, z) for y in [-depth / 2, depth / 2] for x, z in outline]
    faces = [tuple(range(n)), tuple(reversed(range(n, n * 2)))]
    faces.extend((i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n))
    return mesh(name, vertices, faces, color, edge)


def knight(body, trim, mane):
    band(22, 0, 4, mane)
    lathe(body, [(22, 3), (21, 6), (18, 9), (18, 11)], 1)
    band(19, 9, 3, trim)
    relief(
        "Swept mane",
        [
            (-1, 50),
            (6, 51),
            (13, 48),
            (18, 43),
            (22, 35),
            (24, 27),
            (25, 12),
            (11, 12),
            (12, 26),
            (10, 35),
            (6, 42),
        ],
        9,
        mane,
        1.7,
    )
    relief(
        "Horse",
        [
            (-17, 11),
            (-16, 16),
            (-13, 21),
            (-1, 30),
            (0, 34),
            (-7, 31),
            (-12, 30),
            (-17, 25),
            (-21, 24),
            (-26, 29),
            (-25, 34),
            (-18, 42),
            (-13, 46),
            (-10, 48),
            (-10, 56),
            (-3, 52),
            (4, 56),
            (5, 49),
            (11, 45),
            (16, 37),
            (19, 25),
            (19, 11),
        ],
        14,
        body,
        1.85,
    )
    for side in [-1, 1]:
        y = side * 7
        ball(-11, y, 41, 2.1, mane)
        ball(-11.4, y + side * 1.8, 41.6, 0.65, trim)
        ball(-21, y, 31, (1.4, 0.7, 0.9), mane)
        relief(
            "Bridle", [(-19, 38), (-16.8, 40), (-10, 31), (-12, 30)], 0.8, trim, 0.3, y
        )
        ball(-0.6, y, 35.4, (6.3, 1.35, 6.7), body)
        relief(
            "Neck",
            [(-10, 13), (-6, 19), (4, 26), (8, 33), (11, 25), (11, 13)],
            1.5,
            body,
            0.6,
            y,
        )


def clear():
    for obj in list(scene.objects):
        if obj.type == "MESH":
            b.data.objects.remove(obj, do_unlink=True)


def render(path, size):
    target = root / path
    target.parent.mkdir(exist_ok=True, parents=True)
    scene.render.filepath = str(target)
    scene.render.resolution_x = scene.render.resolution_y = size
    settings = scene.render.image_settings
    settings.file_format = "PNG" if path.endswith("png") else "WEBP"
    settings.color_mode = "RGBA"
    settings.quality = 96
    b.ops.render.render(write_still=True)


def burst():
    # A transparent radial ornament, tinted in CSS to match each world.
    clear()
    camera(121, 0, 0)
    for i in range(16):
        angle = i * pi / 8
        x, z = sin(angle), cos(angle)
        reach = 38 if i % 2 else 47
        outline = [(0, 8), (-1.65, reach * 0.7), (0, reach), (1.65, reach * 0.7)]
        relief(
            "Spark",
            [(u * z + v * x, v * z - u * x) for u, v in outline],
            1,
            "ffffff",
            0.12,
        )
        ball(x * (reach + 6), 0, z * (reach + 6), 1.75, "ffffff")
        if i % 4 == 1:
            for direction in (0, pi / 2):
                petal = ball(x * 53, 0, z * 53, (1.3, 1, 5.3), "ffffff")
                petal.rotation_euler.y = angle + direction
    render("launch/burst.webp", 360)


def logo(width=67):
    knight("99dc47", "dbff98", "35712b")
    camera(width, 27, 9, -10)


def branding():
    clear()
    logo()
    for size in (192, 512):
        render("chessi-" + str(size) + ".png", size)


if __name__ == "__main__":
    branding()
    burst()
