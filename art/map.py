"""Blender 4.3 orthographic map and sprite sheet. Units match the 500 x 800 artboard."""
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
def box(p,s,c,d=0,angle=0,name='Block'):
 b.ops.mesh.primitive_cube_add(size=1,location=p,rotation=(0,0,angle))
 o=put(b.context.object,c,name)
 for vert in o.data.vertices:
  for i in range(3):vert.co[i]*=s[i]
 return bevel(o,d)
def cyl(p,r,h,c,d=0,normal=(0,0,1),name='Cylinder'):
 b.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=h,location=p)
 o=put(b.context.object,c,name)
 o.rotation_euler=Vector(normal).to_track_quat('Z','Y').to_euler()
 return bevel(o,d)
def rod(a,z,r,c):
 return cyl((a+z)/2,r,(z-a).length,c,0,z-a)
def ring(p,r,w,c,n=(0,0,1)):
 b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=w,location=p,major_segments=72,minor_segments=10)
 o=put(b.context.object,c,'Brass trim')
 o.rotation_euler=Vector(n).to_track_quat('Z','Y').to_euler()
 return o
def mesh(name,verts,faces,c):
 m=b.data.meshes.new(name);m.from_pydata(verts,[],faces);m.update()
 o=b.data.objects.new(name,m);scene.collection.objects.link(o)
 return put(o,c,name)
gold=['a25809','d2820b','ffb921','ffdb49','ffea92']
brown=['562509','77320c','924313','b46422']
# Each diamond shares its edges, including the diagonal border to the ice world.
for i in range(-12,13):
 for j in range(-12,13):
  x=248+62*(i-j);y=365+52.08*(i+j)
  if -64<x<564 and -55<y<860:
   c=(['673b16','774618'] if j>=0 else ['6889ab','86a7c0'])[(i+j)%2]
   box(loc(x,y,-6),(87.75,87.75,12),c,0,pi/4,'Board tile')
# Clouds in stacked lobes
for x,y,k in [(12,123,1.2),(86,100,1),(164,186,.92),(405,124,1.04),(481,87,1.18),(220,22,.85)]:
 for dx,dy,r in [(0,0,37),(-34,6,29),(30,4,34),(5,19,31),(1,-17,30)]:
  for z,c in [(15,'9dcfce'),(34,'dcf2e9')]:
   ball(loc(x+dx*k,y+dy*k,z),(r*k,r*k,14),c,'Cloud')
# Turned wood pedestal with meridian and raised land masses
gx,gy=173,473
def globe():
 for z,r,h,c in [(10,66,20,brown[0]),(22,68,9,brown[2]),(29,70,6,gold[0]),(33,66,4,'8f4913'),(38,54,7,brown[0])]:
  cyl(loc(gx,gy,z),r,h,c,2)
 for i in range(7):
  a=i*2*pi/7
  p=loc(gx+61*cos(a),gy+51*sin(a),35)
  cyl(p,6,5,gold[1],1)
  cyl(p+Vector((0,0,7)),3,12,gold[2],1)
  ball(p+Vector((0,0,15)),4,gold[2])
 p=loc(gx,gy,78)
 ball(p,50,'73aa91','Ocean')
 # longitude/latitude relief, with the north pole tilted towards the camera
 def point(x,y):
  a=radians(x);q=radians(y)
  return p+Vector((cos(q)*sin(a),-cos(q)*cos(a),sin(q)))*50.5
 coastlines=[
 [(-18,36),(-8,37),(2,36),(12,35),(25,32),(33,30),(44,12),(52,10),(43,0),(38,-17),(23,-35),(16,-27),(10,-3),(-5,4),(-18,18)],
 [(-10,35),(-9,44),(2,48),(8,55),(5,59),(19,72),(30,68),(39,63),(55,69),(61,60),(72,74),(92,72),(112,76),(111,54),(138,51),(134,40),(106,22),(91,24),(78,7),(66,28),(58,21),(41,34),(27,41),(20,38),(11,45),(9,40)],
 [(-55,62),(-73,78),(-44,84),(-18,79),(-19,70),(-43,60)],
 [(-162,67),(-134,72),(-118,69),(-90,74),(-63,57),(-50,48),(-74,40),(-81,25),(-94,20),(-108,26),(-122,43)],
 [(-83,10),(-64,7),(-49,-2),(-36,-8),(-61,-37),(-74,-20)],
 [(-10,51),(-8,58),(-4,59),(1,51)]]
 for land in coastlines:
  center=Vector((sum(a for a,q in land)/len(land),sum(q for a,q in land)/len(land)))
  verts=[];faces=[]
  for a,q in zip(land,land[1:]+land[:1]):
   for i in range(8):
    for j in range(6):
     k=len(verts)
     for u,w in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]:
      xy=center.lerp(Vector(a).lerp(Vector(q),w/6),u/8)
      verts.append(point(*xy))
     faces.append((k,k+1,k+2,k+3))
  mesh('Continent',verts,faces,'fff5bf')
 ring(p,52,3.3,'7a4214',(.94,.3,.2))
 ring(p,51,1.5,'f9df87')
globe()
# Double tournament clock
def clock():
 p=loc(338,659)
 angle=-pi/4
 u=Vector((cos(angle),sin(angle),0));f=Vector((sin(angle),-cos(angle),0));z=Vector((0,0,1))
 for h,w,d,c in [(7,139,64,brown[0]),(14,143,68,gold[1]),(19,137,63,brown[2]),(23,132,58,gold[2]),(30,125,49,brown[1]),(36,123,51,gold[1])]:
  box(p+h*z,(w,d,10),c,4,angle,'Clock plinth')
 n=(f+.63*z).normalized();up=u.cross(n)*-1
 for sign in [-1,1]:
  a=p+u*(32*sign)+z*65
  cyl(a+up*35,5,10,gold[1],1,up);cyl(a+up*40,8,4,gold[3],1,up)
  for distance,r,d,c in [(0,34,27,brown[1]),(8,34,17,gold[2]),(16,31,6,gold[0]),(20,28,4,'fff7e6')]:
   cyl(a+distance*n,r,d,c,1.7,n,'Clock face')
  ring(a+22*n,29,1.7,gold[3],n)
  center=a+22.3*n
  for tick in range(60):
   t=tick*pi/30
   vec=u*sin(t)+up*cos(t)
   rod(center+vec*(20 if tick%5==0 else 24),center+vec*26,1.05 if tick%5==0 else .36,'592f1b')
  rod(center,center+up*19+u*(sign*4),1.2,brown[0])
  rod(center,center+up*6+u*(sign*14),1.5,brown[0])
  ball(center,2.4,brown[1])
clock()
for x,y in [(114,515),(145,543),(371,580),(388,596),(284,687)]:
 box(loc(x,y,8),(23,23,15),gold[2],3,pi/4,'Keycap')
 box(loc(x,y,16),(18,18,3),gold[1],1,pi/4)
 cyl(loc(x,y,19),4,4,gold[3],1)
# Sprite strip to the right of the map
def step(y,colors):
 for z,w,h,c,d in [(6,56,11,colors[0],5),(10,56,5,colors[2],2),(13,54,4,colors[1],2),(16,47,4,colors[3],2),(18,44,4,colors[2],2)]:
  box(loc(672,y,z),(w,w,h),c,d,pi/4,'Stage')
step(86,['9b5706','e99712','eba61a','ffe377'])
step(196,['622909','964b08','985310','f7ac1b'])
step(306,['366224','569b39','80b849','b1d661'])
step(416,['688cad','8aafcd','bad7eb','e8f9ff'])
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
