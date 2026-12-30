"""Procedural Blender finishes for the classic and collectible boards."""

import bpy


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
    if kind == "ice":
        # A faceted frost pattern instead of marble veins.
        frost = nodes.new("ShaderNodeTexVoronoi")
        frost.feature = "DISTANCE_TO_EDGE"
        frost.inputs["Scale"].default_value = 2.3
        link(coords.outputs["Object"], frost.inputs["Vector"])
        stops[0].position = 0
        stops[1].position = 0.38
        stops[1].color = (*(c * 0.8 for c in rgb), 1)
        stops.new(0.024).color = (*rgb, 1)
        link(frost.outputs["Distance"], ramp.inputs["Fac"])
        stops[0].color = (*(c * 1.22 for c in rgb), 1)
        link(ramp.outputs["Color"], shader.inputs["Base Color"])
        return mat
    if not wood:
        stops.new(0.51).color = (*rgb, 1)
        stops.new(0.54).color = (*(c * 1.15 + 0.065 for c in rgb), 1)
        stops.new(0.55).color = (*rgb, 1)
    link(noise.outputs["Fac"], ramp.inputs["Fac"])
    link(ramp.outputs["Color"], shader.inputs["Base Color"])
    return mat
