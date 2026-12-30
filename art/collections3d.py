"""Build a separate sculpted board, top texture and shop view for each set.
Run once per SET from the repository root with Blender 4.3.
"""

import math
import os
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from materials import surface

style = os.environ["SET"]
ice, jade = style == "alpine", style == "jade"
rail, trim, jewel, kind, pale, deep = {
    "alpine": ("254882", "b1e6ff", "40d5ff", "ice", "eeffff", "5571b1"),
    "jade": ("0e4940", "d5b35a", "49e49d", "stone", "dcffe9", "328376"),
    "regal": ("49172a", "f7c65a", "d01842", "wood", "ffdfa3", "303254"),
}[style]
out = Path("public/sets").resolve()
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = int(os.getenv("SAMPLES", "6"))
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 2
scene.render.film_transparent = True
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 93
scene.view_settings.view_transform = "Standard"
scene.world = bpy.data.worlds.new("Daylight")
scene.world.color = (0.52, 0.54, 0.6)
bpy.ops.object.camera_add(location=(0, 0, 16))
camera = scene.camera = bpy.context.object
camera.data.type = "ORTHO"
camera.data.ortho_scale = 9
for x, y, z, power in [(-4, 5, 10, 790), (5, -5, 6, 270)]:
    bpy.ops.object.light_add(type="AREA", location=(x, y, z))
    lamp = bpy.context.object
    lamp.rotation_euler = Vector((-x, -y, -z)).to_track_quat("-Z", "Y").to_euler()
    lamp.data.energy = power
    lamp.data.size = 5

base = surface("Base", rail, kind)
metal = surface("Metal", trim, "metal")
gem = surface("Inserts", jewel, "metal")
# One neutral texture can be multiplied by all eleven free color schemes.
tiles = [surface("Porcelain", "f1f1f1", kind), surface("Shadow", "dcdcdc", kind)]
objects = []


def finish(obj, mat, bevel=0):
    obj.data.materials.append(mat)
    if bevel:
        edge = obj.modifiers.new("Bevel", "BEVEL")
        edge.width = bevel
        edge.segments = 2
        obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    objects.append(obj)


def block(pos, dims, mat, bevel=0.01, turn=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler.z = turn
    finish(obj, mat, bevel)


def cut(x, y, z, r, mat, facets=8, stretch=1, turn=0):
    bpy.ops.mesh.primitive_cone_add(
        vertices=facets, radius1=r, radius2=r * 0.64, depth=0.064, location=(x, y, z)
    )
    obj = bpy.context.object
    obj.scale.x = stretch
    obj.rotation_euler.z = turn
    finish(obj, mat)


# The full frame spans nine units. The eight central units must stay square.
block((0, 0, -0.22), (8.86, 8.86, 0.38), base, 0.12)
block((0, 0, -0.35), (8.95, 8.95, 0.052), metal, 0.02)
block((0, 0, -0.09), (9, 9, 0.18), base, 0.064)
for row in range(8):
    for col in range(8):
        block(
            (col - 3.5, 3.5 - row, 0.034),
            (0.994, 0.994, 0.082),
            tiles[(row + col) % 2],
            0.018 if ice else 0.012,
        )

for side in range(4):
    a = side * math.pi / 2

    def point(x, y, z):
        return (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z)

    for y, w in [(4.04, 0.034), (4.42, 0.032)]:
        block(point(0, y, 0.041), (y * 2 + w, w, 0.095), metal, 0.009, a)
    for x in (-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5):
        if ice:
            # Separate glacial plates and two sloping crystal facets.
            block(point(x, 4.23, 0.047), (0.956, 0.31, 0.12), base, 0.047, a)
            for sign in (-1, 1):
                cut(
                    *point(x + 0.21 * sign, 4.23, 0.13),
                    0.145,
                    metal,
                    3,
                    1.48,
                    a + sign * math.pi / 2
                )
            cut(*point(x, 4.23, 0.14), 0.138, gem, 4, 1.16, a)
        elif jade:
            # Scalloped lotus relief with a gold spine.
            block(point(x, 4.23, 0.039), (1, 0.038, 0.06), metal, 0.01, a)
            for sign in (-1, 1):
                cut(
                    *point(x + sign * 0.21, 4.23, 0.084),
                    0.087,
                    gem,
                    10,
                    2.25,
                    a + sign * 0.33
                )
            cut(*point(x, 4.23, 0.09), 0.135, metal, 10)
            cut(*point(x, 4.23, 0.129), 0.09, base, 10)
        else:
            # Gilt pointed arches and inset garnets.
            for sign in (-1, 1):
                block(
                    point(x + 0.21 * sign, 4.23, 0.04),
                    (0.47, 0.052, 0.082),
                    metal,
                    0.014,
                    a + 0.45 * sign,
                )
            cut(*point(x, 4.23, 0.063), 0.14, metal, 4, 1.33, a)
            cut(*point(x, 4.23, 0.101), 0.091, gem, 4, 1.33, a)
    corner = point(4.23, 4.23, 0.09)
    if ice:
        cut(*corner, 0.314, metal, 4)
        cut(*point(4.23, 4.23, 0.14), 0.225, gem, 4)
    elif jade:
        cut(*corner, 0.265, metal, 16)
        for i in range(6):
            t = i * math.pi / 3
            cut(
                corner[0] + 0.116 * math.cos(t),
                corner[1] + 0.116 * math.sin(t),
                0.143,
                0.073,
                base,
                8,
                1.7,
                t,
            )
        cut(*point(4.23, 4.23, 0.17), 0.094, gem, 8)
    else:
        block(corner, (0.504, 0.504, 0.116), metal, 0.047)
        cut(*point(4.23, 4.23, 0.17), 0.231, base, 8)
        cut(*point(4.23, 4.23, 0.22), 0.17, gem, 8)
    cut(*point(3.94, 3.94, -0.484), 0.39, base, 8 if ice else 20)
    block(point(3.94, 3.94, -0.421), (0.56, 0.56, 0.21), metal, 0.056)


def render(name, size):
    scene.render.filepath = str(out / (name + ".webp"))
    scene.render.resolution_x = scene.render.resolution_y = size
    bpy.ops.render.render(write_still=True)


render(style, 1152)
# The shop thumbnails show the default palette from an oblique angle.
for i, (name, hue) in enumerate([("Light", pale), ("Dark", deep)]):
    tint = surface(name, hue, kind)
    for obj in objects:
        if obj.active_material == tiles[i]:
            obj.active_material = tint
camera.location = (-5, -11, 10.65)
camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
camera.data.ortho_scale = 13.1
render(style + "-view", 512)
if os.getenv("SAVE"):
    bpy.ops.wm.save_as_mainfile(filepath=str(Path("art", style + ".blend").resolve()))

# Collapse the meshes for a single draw call. The web renderer projects the
# top texture onto this geometry and shades its vertical faces separately.
bpy.ops.object.select_all(action="DESELECT")
for obj in objects:
    obj.select_set(True)
    obj.data.materials.clear()
bpy.context.view_layer.objects.active = objects[0]
bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.export_scene.gltf(
    filepath=str(out / (style + ".glb")),
    use_selection=True,
    export_materials="NONE",
    export_texcoords=False,
    export_tangents=False,
)
