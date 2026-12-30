"""Blender 4.3 green player sprite. Units match the 500 x 800 artboard."""
import bpy as b, math, os
from math import sin,cos,pi,radians,sqrt
from mathutils import Vector
from functools import lru_cache
b.ops.wm.read_factory_settings(use_empty=True)
scene=b.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=int(os.getenv('SAMPLES','5'))
scene.cycles.use_denoising=False
scene.cycles.max_bounces=3
scene.render.resolution_x=1000
scene.render.resolution_y=800
scene.render.resolution_percentage=int(os.getenv('SCALE','100'))
scene.render.film_transparent=True
scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='Standard'
scene.world=b.data.worlds.new('Warm skylight')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.96,.97,1,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.64
e=.84
v=sqrt(1-e*e)
b.ops.object.camera_add(location=(0,-2000*v,2000*e),rotation=(math.acos(e),0,0))
scene.camera=b.context.object
cam=scene.camera.data
cam.type='ORTHO'
cam.ortho_scale=1000
cam.clip_end=5000
b.ops.object.light_add(type='SUN',rotation=(.55,.39,-.2))
sun=b.context.object.data
sun.energy=1.77
sun.angle=.24
@lru_cache(None)
def mat(hex):
 m=b.data.materials.new(hex)
 m.use_nodes=True
 node=m.node_tree.nodes['Principled BSDF']
 rgba=[(i/255)**2.2 for i in bytes.fromhex(hex)]+[1]
 node.inputs['Base Color'].default_value=rgba
 node.inputs['Roughness'].default_value=.36 if hex in gold else .78
 node.inputs['Specular IOR Level'].default_value=.28 if hex in gold else .12
 m.diffuse_color=rgba
 return m
def loc(x,y,z=0):return Vector((x-250,(400-y)/e,z))
def put(o,c,name):
 o.data.materials.append(mat(c))
 o.name=name
 return o
def ball(p,s,c,name='Sphere'):
 b.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=20,location=p)
 o=put(b.context.object,c,name)
 o.scale=s if isinstance(s,tuple) else (s,s,s)
 for f in o.data.polygons:f.use_smooth=True
 return o
def bevel(o,d):
 if d:
  mod=o.modifiers.new('Rounded edges','BEVEL')
  mod.width=d;mod.segments=4
  o.modifiers.new('Flat faces','WEIGHTED_NORMAL')
 return o
def cyl(p,r,h,c,d=0,normal=(0,0,1),name='Cylinder'):
 b.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=h,location=p)
 o=put(b.context.object,c,name)
 o.rotation_euler=Vector(normal).to_track_quat('Z','Y').to_euler()
 return bevel(o,d)
gold=[]
# lathed wooden player
for z,r,h,c in [(5,20,8,'376826'),(10,19,7,'689c38'),(14,17,8,'85bd49')]:
 cyl(loc(672,564,z),r,h,c,3)
b.ops.mesh.primitive_cone_add(vertices=48,radius1=16,radius2=7,depth=21,location=loc(672,564,25))
put(b.context.object,'79af42','Pawn neck')
cyl(loc(672,564,38),14,7,'609335',3)
ball(loc(672,564,60),(15,15,21),'7db746','Player pawn')
scene.render.filepath=os.path.abspath('art/sheet.png')
if os.getenv('SAVE'):b.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/chessi.blend'))
b.ops.render.render(write_still=True)
