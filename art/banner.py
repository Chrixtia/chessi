"""Render the Chessi logo and wordmark for the README in Blender 4.3."""

import os
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy as b
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import OverlapMode, instantiateVariableFont
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import cam, finish, logo, scene

logo(width=310)
cam.data.shift_x = 75.5 / cam.data.ortho_scale
scene.render.film_transparent = False
scene.render.dither_intensity = 0
scene.render.resolution_x = 1800
scene.render.resolution_y = 500
scene.render.resolution_percentage = int(os.getenv("SCALE", "100"))
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 96
scene.render.filepath = str(Path("assets/chessi-banner.webp").resolve())
scene.cycles.samples = int(os.getenv("SAMPLES", "96"))
scene.cycles.max_bounces = 1

# Keep the app icon's studio lighting and show the app background to the camera.
world = scene.world.node_tree
background = world.nodes.new("ShaderNodeBackground")
background.inputs["Color"].default_value = (0.00518, 0.0185, 0.016, 1)  # #102522
mix = world.nodes.new("ShaderNodeMixShader")
rays = world.nodes.new("ShaderNodeLightPath")
world.links.new(rays.outputs["Is Camera Ray"], mix.inputs[0])
world.links.new(world.nodes["Background"].outputs[0], mix.inputs[1])
world.links.new(background.outputs[0], mix.inputs[2])
world.links.new(mix.outputs[0], world.nodes["World Output"].inputs["Surface"])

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

frame = cam.rotation_euler.to_matrix()
for height, depth, color in [(-1.8, -2, "47795c"), (0, 0, "f7faee")]:
    position = Vector((0, 0, 27)) + frame @ Vector((110, height, depth))
    b.ops.object.text_add(location=position, rotation=cam.rotation_euler)
    obj = b.context.object
    text = obj.data
    text.body = "Chessi"
    text.font = face
    text.align_x = text.align_y = "CENTER"
    text.size = 56
    text.space_character = 1.01
    text.bevel_depth = 0.44
    text.bevel_resolution = 4
    text.extrude = 1.25
    finish(obj, color)
    if depth == 0:
        # Keep the ivory face evenly lit along the full width of the title.
        shader = obj.active_material.node_tree.nodes["Principled BSDF"]
        shader.inputs["Base Color"].default_value = (0.08, 0.08, 0.08, 1)
        shader.inputs["Emission Color"].default_value = (0.85, 0.87, 0.78, 1)
        shader.inputs["Emission Strength"].default_value = 1

if os.getenv("SAVE"):
    b.ops.wm.save_as_mainfile(filepath=str(Path("art/banner.blend").resolve()))
b.ops.render.render(write_still=True)
