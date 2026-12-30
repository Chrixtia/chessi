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

# Shop collectibles use the same camera and lighting as the free pawn.
if os.getenv("COLLECTIBLES"):
 for obj in list(scene.objects):
  if obj.type == 'MESH':
   b.data.objects.remove(obj,do_unlink=True)
 scene.render.resolution_x=180
 scene.render.resolution_y=200
 scene.render.resolution_percentage=100
 scene.camera.location+=Vector((0,0,54))
 cam.ortho_scale=114
 gold=['ffc443','ffe592']
 def cone(p,r1,r2,h,c):
  b.ops.mesh.primitive_cone_add(vertices=48,radius1=r1,radius2=r2,depth=h,location=p)
  return bevel(put(b.context.object,c,'Neck'),1)
 for name,body,trim,base in [('monarch','933df0','ffc443','481379'),('orbit','eeffff','38e5ff','1b3265'),('fox','ff7421','ffe6b5','8c3624'),('panda','fffefa','3be38c','201c37'),('bear','bd6737','ffdb8a','573017')]:
  cyl((0,0,4),23,8,base,3)
  cyl((0,0,9),22,6,trim,2)
  cyl((0,0,13),20,6,body,2)
  cone((0,0,25),19,10,22,body)
  cyl((0,0,37),16,8,base,3)
  cyl((0,0,40),17,5,trim,2)
  ball((0,0,58),(19,19,20),body)
  if name=='monarch':
   cyl((0,0,75),18,9,trim,2)
   for i in range(8):
    x,y=16*cos(i*pi/4),16*sin(i*pi/4)
    cone((x,y,83),6,1,14,trim)
    ball((x,y,90),2.4,'ffe592')
   ball((0,0,79),(12,12,3),'aa2762')
   ball((0,-18,75),3.6,'f73055')
  if name=='orbit':
   ball((0,-11,66),(17,11,14),base)
   for side in [-1,1]:
    cyl((19*side,0,58),9,6,trim,2,(1,0,0))
    ball((side*6,-18,73),(2,2,4),trim)
   cyl((14,0,77),1,19,base)
   ball((14,0,87),4,'ff7856')
  if name=='fox':
   for side in [-1,1]:
    cone((14*side,0,77),8,1,27,body)
    cone((14*side,-4,78),5,.5,19,base)
    ball((side*7,-14,58),(10,6,9),trim)
    ball((side*8,-14,69),2.7,'281526')
   ball((0,-20,61),3.3,'281526')
  if name in ('panda','bear'):
   for side in [-1,1]:
    ball((side*15,0,72),8,base)
    ball((side*15,-3,76),4,body)
    if name=='panda':
     ball((side*8,-14,66),(6,5,7),base)
     ball((side*8,-18,69),1.7,'ffffff')
    else:
     ball((side*8,-14,68),2.6,'211523')
   ball((0,-17,58),(9,6,8),body if name=='panda' else trim)
   ball((0,-21,62),3.3,'281526')
  scene.render.filepath=os.path.abspath('art/'+name+'.png')
  b.ops.render.render(write_still=True)
  for obj in list(scene.objects):
   if obj.type=='MESH':
    b.data.objects.remove(obj,do_unlink=True)
