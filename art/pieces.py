"""Render the flat playing pieces with Blender 4.3 from the repository root."""

import os
from functools import lru_cache
from math import cos, hypot, sin, tau
from pathlib import Path

import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 16
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 0
scene.render.film_transparent = True
scene.render.resolution_percentage = 100
scene.render.resolution_x = scene.render.resolution_y = 256
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 100
scene.view_settings.view_transform = "Standard"
bpy.ops.object.camera_add(location=(0, 50, 100))
scene.camera = bpy.context.object
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = 100

# Light and dark enamels, then the accent for each side.
palettes = {
    "alpine": ("f4fbff", "102346", "2495d6", "75dbff"),
    "jade": ("f1ffe6", "073a35", "16a574", "8ceabc"),
    "regal": ("fff0cb", "35122a", "bc324c", "ffbd49"),
}


@lru_cache
def enamel(hex_color):
    def linear(channel):
        c = channel / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    mat = bpy.data.materials.new(hex_color)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = nodes.new("ShaderNodeEmission")
    shader.inputs["Color"].default_value = (*map(linear, bytes.fromhex(hex_color)), 1)
    mat.node_tree.links.new(shader.outputs[0], nodes["Material Output"].inputs[0])
    return mat


def circle(x, y, r, steps=48):
    return [
        (x + r * cos(tau * i / steps), y + r * sin(tau * i / steps))
        for i in range(steps)
    ]


def symmetric(left):
    return left + [(-x, y) for x, y in reversed(left)]


def layer(polygons, color):
    """Stack planar meshes in drawing order, facing the orthographic camera."""
    vertices, faces = [], []
    for polygon in polygons:
        start = len(vertices)
        vertices.extend((x, y, 0) for x, y in polygon)
        faces.append(tuple(range(start, len(vertices))))
    mesh = bpy.data.meshes.new("Ink")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(enamel(color))
    obj = bpy.data.objects.new("Layer", mesh)
    obj.location.z = len(scene.objects) * 0.1
    scene.collection.objects.link(obj)


def stroke(points, color, width=4):
    # Round joins keep sharp tips legible when a square is only 36 pixels wide.
    r = width / 2
    parts = [circle(x, y, r, 12) for x, y in points]
    for (x, y), (u, v) in zip(points, points[1:]):
        scale = r / hypot(x - u, y - v)
        a, b = (y - v) * scale, (u - x) * scale
        parts.append([(x + a, y + b), (u + a, v + b), (u - a, v - b), (x - a, y - b)])
    layer(parts, color)


def draw(kind, style, body, ink, accent):
    def shape(points, fill=body):
        layer([points], fill)
        stroke(points + points[:1], "000000")

    pawn = kind == "P"
    base = 24 if pawn else 32
    if kind == "N":
        shape(
            [
                (4, 79),
                (15, 78),
                (25, 71),
                (31, 60),
                (35, 46),
                (30, 48),
                (35, 28),
                (19, 22),
                (7, 52),
            ],
            accent,
        )
        shape(
            [
                (-24, 22),
                (-19, 32),
                (-3, 46),
                (-1, 53),
                (-10, 49),
                (-18, 47),
                (-26, 40),
                (-34, 44),
                (-36, 53),
                (-21, 70),
                (-16, 74),
                (-17, 86),
                (-6, 80),
                (5, 87),
                (6, 77),
                (16, 69),
                (22, 58),
                (25, 43),
                (26, 22),
            ]
        )
        layer([circle(-15, 64, 3.6), circle(-29, 51, 2)], ink)
        stroke([(-25, 62), (-16, 49)], accent, 5)
        stroke([(8, 58), (10, 49), (6, 40), (-4, 32)], ink, 3)
    elif kind == "R":
        shape(
            symmetric(
                [
                    (-25, 22),
                    (-19, 33),
                    (-18, 54),
                    (-26, 61),
                    (-26, 80),
                    (-14, 80),
                    (-14, 69),
                    (-6, 69),
                    (-6, 80),
                ]
            )
        )
        stroke([(-24, 60), (24, 60)], ink)
        stroke([(-16, 52), (16, 52)], accent, 6)
    else:
        shoulder = 43 if pawn else 51
        waist = 9 if pawn else 13
        shape(
            symmetric(
                [
                    (-base + 4, 22),
                    (-waist - 4, 32),
                    (-waist, 43),
                    (-waist, shoulder + 6),
                ]
            )
        )
        if pawn:
            shape(circle(0, 62, 16))
        elif kind == "B":
            shape(circle(0, 84, 6), accent)
            shape(
                [
                    (-12, 50),
                    (-19, 59),
                    (-19, 66),
                    (-14, 74),
                    (0, 82),
                    (14, 74),
                    (19, 66),
                    (19, 59),
                    (12, 50),
                ]
            )
            stroke([(12, 75), (-1, 62)], ink, 5)
        elif kind == "Q":
            shape(
                [
                    (-18, 51),
                    (-34, 77),
                    (-17, 66),
                    (-18, 85),
                    (-7, 69),
                    (0, 89),
                    (7, 69),
                    (18, 85),
                    (17, 66),
                    (34, 77),
                    (18, 51),
                ]
            )
            for x, y in [(-34, 77), (-18, 85), (0, 89), (18, 85), (34, 77)]:
                shape(circle(x, y, 4), accent)
        elif kind == "K":
            shape(
                symmetric(
                    [(-5, 66), (-5, 76), (-14, 76), (-14, 84), (-5, 84), (-5, 92)]
                )
            )
            shape(
                [
                    (-17, 51),
                    (-25, 63),
                    (-24, 70),
                    (-18, 74),
                    (-10, 73),
                    (0, 67),
                    (10, 73),
                    (18, 74),
                    (24, 70),
                    (25, 63),
                    (17, 51),
                ]
            )
            stroke([(0, 66), (0, 56)], ink)
        collar = waist + 6
        shape(symmetric([(-collar, shoulder - 4), (-collar, shoulder + 3)]), accent)

    shape(symmetric([(-base, 10), (-base, 16), (-base + 7, 24)]))
    if style == "alpine":
        layer([[(-11, 13), (-4, 21), (0, 17), (4, 21), (11, 13)]], accent)
    elif style == "jade":
        layer(
            [[(-11, 19), (-4, 18), (0, 22), (4, 18), (11, 19), (6, 13), (-6, 13)]],
            accent,
        )
    else:
        layer([[(-8, 17), (0, 22), (8, 17), (0, 12)]], accent)


for style, (light, dark, cool, bright) in palettes.items():
    folder = Path(os.getenv("DEST", "public")).resolve() / "pieces" / style
    folder.mkdir(parents=True, exist_ok=True)
    for side, body, ink, accent in [
        ("w", light, dark, cool),
        ("b", dark, light, bright),
    ]:
        for kind in "KQRBNP":
            draw(kind, style, body, ink, accent)
            scene.render.filepath = str(folder / f"{side}{kind}.webp")
            bpy.ops.render.render(write_still=True)
            for obj in list(scene.objects):
                if obj.type == "MESH":
                    bpy.data.meshes.remove(obj.data, do_unlink=True)
