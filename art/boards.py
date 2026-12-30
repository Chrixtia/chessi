"""Render the playable boards from the repository root with Blender 4.3."""

import math
import os
from pathlib import Path

import bpy
from mathutils import Vector

# Light tile, dark tile, rail, marquetry, surface.
finishes = {
    "forest": ("f1e8c6", "709148", "483323", "e3bb68", "wood"),
    "ocean": ("dcecf0", "507d9e", "193d51", "a7d9df", "wood"),
    "walnut": ("f1d1a0", "9c5933", "492212", "e8b966", "wood"),
    "lagoon": ("d6f8e6", "247d6c", "143f36", "dec282", "stone"),
    "sienna": ("ffe0b6", "a14a37", "59241b", "dfa272", "wood"),
    "aurora": ("c2f5e5", "256f80", "173752", "61efd0", "stone"),
    "glacier": ("ecffff", "4772ae", "264a79", "e3faff", "stone"),
    "blossom": ("ffe6d3", "ac5a77", "72344a", "f9be95", "wood"),
    "eclipse": ("d9d2f8", "514277", "271b45", "d8b7ff", "stone"),
    "midnight": ("ffd997", "242946", "151629", "eabe61", "wood"),
    "slate": ("e1e4ea", "505c69", "272b32", "ced4df", "stone"),
}
output = Path("public/boards").resolve()
(output / "previews").mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = int(os.getenv("SAMPLES", "5"))
scene.cycles.max_bounces = 2
scene.cycles.use_denoising = False
scene.render.resolution_x = scene.render.resolution_y = int(os.getenv("SIZE", "1296"))
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 92
scene.view_settings.view_transform = "Standard"
scene.world = bpy.data.worlds.new("Daylight")
scene.world.color = (0.6, 0.6, 0.6)
bpy.ops.object.camera_add(location=(0, 0, 12))
scene.camera = bpy.context.object
scene.camera.data.type = "ORTHO"
# 8 units of tiles and .32 units of frame per edge. CSS inset = .32 / 8.64.
scene.camera.data.ortho_scale = 8.64
for x, y, z, energy, size in [(-4, 5, 9, 640, 6), (5, -3, 7, 230, 5)]:
    bpy.ops.object.light_add(type="AREA", location=(x, y, z))
    lamp = bpy.context.object
    lamp.rotation_euler = Vector((-x, -y, -z)).to_track_quat("-Z", "Y").to_euler()
    lamp.data.energy = energy
    lamp.data.size = size


def color(hexcode):
    return tuple((v / 255) ** 2.2 for v in bytes.fromhex(hexcode))


def surface(name, base, kind):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = 0.36
    rgb = color(base)
    if kind == "metal":
        shader.inputs["Base Color"].default_value = (*rgb, 1)
        shader.inputs["Metallic"].default_value = 0.55
        return mat
    shader.inputs["Specular IOR Level"].default_value = 0.19
    coords = nodes.new("ShaderNodeTexCoord")
    vector = nodes.new("ShaderNodeVectorMath")
    vector.operation = "MULTIPLY"
    wood = kind == "wood"
    vector.inputs[1].default_value = (2, 38, 1) if wood else (2.1, 2.1, 1)
    link(coords.outputs["Object"], vector.inputs[0])
    noise = nodes.new("ShaderNodeTexNoise")
    noise.noise_dimensions = "4D"
    noise.inputs["Scale"].default_value = 1
    noise.inputs["Detail"].default_value = 5
    noise.inputs["Distortion"].default_value = 0.38 if wood else 0.95
    link(vector.outputs[0], noise.inputs["Vector"])
    link(nodes.new("ShaderNodeObjectInfo").outputs["Random"], noise.inputs["W"])
    ramp = nodes.new("ShaderNodeValToRGB")
    stops = ramp.color_ramp.elements
    stops[0].position = 0.22
    stops[0].color = (*(c * 0.59 for c in rgb), 1)
    stops[1].position = 0.75
    stops[1].color = (*(c * 1.18 for c in rgb), 1)
    if not wood:
        stops.new(0.51).color = (*rgb, 1)
        stops.new(0.54).color = (*(c * 1.15 + 0.065 for c in rgb), 1)
        stops.new(0.55).color = (*rgb, 1)
    link(noise.outputs["Fac"], ramp.inputs["Fac"])
    link(ramp.outputs["Color"], shader.inputs["Base Color"])
    return mat


def block(label, xy, dims, top, bevel, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(*xy, top - dims[2] / 2))
    obj = bpy.context.object
    obj.name = label
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler.z = angle
    edge = obj.modifiers.new("Polished edge", "BEVEL")
    edge.width, edge.segments = bevel, 4
    obj.modifiers.new("Flat faces", "WEIGHTED_NORMAL")
    obj.data.materials.append(None)
    parts.append((label, obj))


parts = []
block("Rail", (0, 0), (8.64, 8.64, 0.28), 0, 0.08)
for i in range(4):
    a = math.pi * i / 2
    for y, w in [(4.052, 0.025), (4.23, 0.012)]:
        block(
            "Inlay",
            (-y * math.sin(a), y * math.cos(a)),
            (2 * y + w, w, 0.012),
            0.003,
            0.003,
            a,
        )
    for j in range(8):
        x = j - 3.5
        block(
            "Inlay",
            (
                x * math.cos(a) - 4.14 * math.sin(a),
                x * math.sin(a) + 4.14 * math.cos(a),
            ),
            (0.048, 0.048, 0.013),
            0.004,
            0.003,
            math.pi / 4,
        )
    x, y = 4.14 * (math.cos(a) - math.sin(a)), 4.14 * (math.cos(a) + math.sin(a))
    block("Inlay", (x, y), (0.15, 0.15, 0.014), 0.005, 0.006, math.pi / 4)
    block("Dark", (x, y), (0.085, 0.085, 0.014), 0.008, 0.004, math.pi / 4)
for row in range(8):
    for col in range(8):
        block(
            "Light" if (row + col) % 2 == 0 else "Dark",
            (col - 3.5, 3.5 - row),
            (0.999, 0.999, 0.064),
            0.029,
            0.009,
        )

for name, (light, dark, rail, trim, kind) in finishes.items():
    if os.getenv("BOARD") and name != os.getenv("BOARD"):
        continue
    mats = {
        k: surface(name + " " + k, hexcode, material)
        for k, hexcode, material in [
            ("Light", light, kind),
            ("Dark", dark, kind),
            ("Rail", rail, "wood"),
            ("Inlay", trim, "metal"),
        ]
    }
    for label, obj in parts:
        obj.data.materials[0] = mats[label]
    scene.render.filepath = str(output / (name + ".webp"))
    if os.getenv("SAVE"):
        bpy.ops.wm.save_as_mainfile(
            filepath=str(Path("art", name + ".blend").resolve())
        )
    bpy.ops.render.render(write_still=True)

    # The shop shows every finish together. Avoid loading all full-size boards.
    preview = bpy.data.images.load(scene.render.filepath)
    preview.scale(216, 216)
    preview.save_render(str(output / "previews" / (name + ".webp")), scene=scene)
    bpy.data.images.remove(preview)
