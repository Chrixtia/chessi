"""Render the README diorama in Blender 4.3, reusing Chessi's app knight."""

import os
import sys
from math import cos, radians, sin
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy as b
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import OverlapMode, instantiateVariableFont
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import ball, cam, camera, finish, knight, lathe, material, relief, scene

camera(240, 27, tilt=17)
scene.render.film_transparent = False
scene.render.resolution_x = 1800
scene.render.resolution_y = 600
scene.render.resolution_percentage = int(os.getenv("SCALE", "100"))
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 94
scene.render.filepath = str(Path("assets/chessi-banner.webp").resolve())
scene.view_settings.exposure = -0.25
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.68
scene.cycles.samples = int(os.getenv("SAMPLES", "128"))
scene.cycles.max_bounces = 1
scene.cycles.sample_clamp_indirect = 3


def group(name, x, y, angle=0):
    anchor = b.data.objects.new(name, None)
    scene.collection.objects.link(anchor)
    for obj in list(scene.objects):
        if obj.type == "MESH" and not obj.parent:
            obj.parent = anchor
    anchor.location = (x, y, 0)
    anchor.rotation_euler.z = radians(angle)


def block(p, size, color, bevel):
    b.ops.mesh.primitive_cube_add(size=1, location=p)
    tile = b.context.object
    tile.dimensions = size
    b.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(tile, color, bevel)


knight("9be53d", "e3ff98", "236136")
group("Chessi", 59, 0, 17)
ivory, gold = "fff1c9", "f6a51b"
lathe(ivory, [(12, 0), (12, 3), (9, 5), (6, 7), (4, 16), (7, 17), (7, 19)], 0.9)
lathe(gold, [(11, 3), (10, 5)], 0.5)
ball(0, 0, 25, 7.6, ivory)
group("Pawn", 19, 18)
lathe(ivory, [(16, 0), (16, 4), (13, 8), (10, 10), (9, 29), (13, 31), (13, 36)], 0.85)
for r, z in [(14, 6), (11, 10), (11, 28)]:
    lathe(gold, [(r, z), (r, z + 1.8)], 0.5)
for i in range(6):
    a = radians(i * 60)
    block((10 * cos(a), 10 * sin(a), 38), (6, 7, 6), ivory, 0.8).rotation_euler.z = a
group("Rook", 103, 27, 12)
for i in range(-5, 4):
    for j in range(-3, 3):
        if -96 < -18 * i + 40 * j < 52:
            block(
                (44 * i, 44 * j, -2),
                (44, 44, 4),
                "fee8ae" if (i + j) % 2 else "58ac65",
                0.65,
            )
group("Pinecrest board", 59, 0, -24)

# Layer the landscape behind the pieces in the orthographic camera plane.
frame = cam.rotation_euler.to_matrix()


def at(x, h, depth):
    return Vector((0, 0, 27)) + frame @ Vector((x, h, -depth))


b.ops.mesh.primitive_plane_add(
    size=260, location=at(0, 0, 260), rotation=cam.rotation_euler
)
sky = b.data.materials.new("Morning sky")
sky.use_nodes = True
nodes, link = sky.node_tree.nodes, sky.node_tree.links.new
gradient = nodes.new("ShaderNodeValToRGB")
gradient.color_ramp.elements[0].position = 0.46
gradient.color_ramp.elements[0].color = (1, 0.88, 0.46, 1)
gradient.color_ramp.elements[1].position = 0.67
gradient.color_ramp.elements[1].color = (0.039, 0.46, 1, 1)
gradient.color_ramp.elements.new(0.55).color = (0.33, 0.91, 1, 1)
emission = nodes.new("ShaderNodeEmission")
emission.inputs[1].default_value = 1.3
axis = nodes.new("ShaderNodeSeparateXYZ")
link(nodes.new("ShaderNodeTexCoord").outputs["Generated"], axis.inputs[0])
link(axis.outputs["Y"], gradient.inputs[0])
link(gradient.outputs[0], emission.inputs[0])
link(emission.outputs[0], nodes["Material Output"].inputs["Surface"])
b.context.object.data.materials.append(sky)

cloud = material("fffdf0").node_tree.nodes["Principled BSDF"]
cloud.inputs["Emission Color"].default_value = (1, 0.98, 0.8, 1)
cloud.inputs["Emission Strength"].default_value = 0.65
for x, h, k in [
    (-110, 29, 0.95),
    (-43, 30, 0.5),
    (12, 25, 0.78),
    (87, 22, 1.1),
    (125, 32, 0.8),
]:
    for dx, dz, r in [(-14, 0, 6), (-5, 3, 9), (5, 0, 8), (14, -1, 4)]:
        ball(*at(x + dx * k, h + dz * k, 222), (r * k, r * k, r * k * 0.85), "fffdf0")


def cone(x, h, d, r, height, color):
    b.ops.mesh.primitive_cone_add(
        vertices=9, radius1=r, radius2=0.1, depth=height, location=at(x, h, d)
    )
    finish(b.context.object, color, 0.35)


for x, h, r, c in [
    (-114, -8, 31, "479aba"),
    (-82, -16, 30, "64b5c7"),
    (-28, -18, 39, "68bdd1"),
    (2, -9, 25, "438fb0"),
    (40, -10, 30, "50abc5"),
    (97, -8, 38, "4298b4"),
]:
    cone(x, h, 188, r, r * 1.63, c)
for x, h, r, c in [
    (-100, -28, 34, "57b189"),
    (-51, -29, 43, "8ec95a"),
    (27, -30, 36, "6dc88a"),
    (105, -28, 38, "6abe74"),
]:
    ball(*at(x, h, 141), (r * 1.65, 23, r * 0.72), c)
for x, h, k in [
    (-120, -6, 1.6),
    (-111, -7, 1),
    (-99, -8, 0.7),
    (-32, -13, 0.6),
    (-24, -13, 1),
    (-14, -9, 0.75),
    (-4, -6, 1.4),
    (5, -9, 0.9),
    (32, -7, 0.85),
    (86, -6, 0.75),
    (92, -6, 1.1),
    (118, -5, 1.4),
]:
    for j, color in enumerate(["126353", "138063", "30a964"]):
        cone(x, h + 4 * j * k, 108, (7 - j) * k, 15 * k, color)

# Pack the same heavy Nunito face used by the app into the editable scene.
with TemporaryDirectory() as folder:
    font = TTFont(
        "node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2"
    )
    instantiateVariableFont(
        font, {"wght": 900}, inplace=True, overlap=OverlapMode.REMOVE
    )
    font.flavor = None
    path = Path(folder) / "Nunito.ttf"
    font.save(path)
    face = b.data.fonts.load(str(path))
    face.pack()
for x, h, d, edge, color in [
    (-56, 1, 11, 0.87, "0b372e"),
    (-56, 2.8, 8, 0.84, "124136"),
    (-56, 3.6, 5, 0.25, "fffdeb"),
]:
    b.ops.object.text_add(location=at(x, h, d), rotation=cam.rotation_euler)
    obj = b.context.object
    text = obj.data
    text.body = "Chessi"
    text.font = face
    text.align_x = text.align_y = "CENTER"
    text.size = 38.5
    text.space_character = 1.04
    text.bevel_depth = edge
    text.bevel_resolution = 4
    text.extrude = 1.2
    finish(obj, color)

for x, h, k in [
    (-110, 18, 3.8),
    (-97, 25, 1.9),
    (-14, 22, 3.1),
    (32, 21, 3.6),
    (87, 12, 3),
]:
    star = relief(
        "Spark",
        [
            (0, k),
            (k * 0.23, k * 0.25),
            (0.83 * k, 0),
            (k * 0.23, -k * 0.25),
            (0, -k),
            (-k * 0.23, -k * 0.25),
            (-0.83 * k, 0),
            (-k * 0.23, k * 0.25),
        ],
        1.8,
        "ffca38",
        0.28,
    )
    star.location = at(x, h, 1)
    star.rotation_euler.x = radians(-17)

if os.getenv("SAVE"):
    b.ops.wm.save_as_mainfile(filepath=str(Path("art/banner.blend").resolve()))
b.ops.render.render(write_still=True)
