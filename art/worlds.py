"""Render the 15 puzzle biomes, with an orthographic view of a checkered sphere."""
import os, math, random, bpy as b, bmesh
from mathutils import Vector
from math import sin, cos, pi, sqrt
from functools import lru_cache

# Terrain light/dark, foliage light/dark, accent, distant peaks, cloud, landmark
biomes = [
 "abda64 88c44c 56ad52 19806a ffd64e 62adbd fffff2 pine",
 "e5b275 d89254 98c553 398777 ff6c65 c37156 fff0ce cactus",
 "cee5fa a2ccec ebfbff 558cbb 96eaff 879fdb fdf9ff fir",
 "d4e58a c0d26c ffb9c7 e96997 fff5e4 ae83ac ffe6dd bloom",
 "a997e7 9280ce 7de9ef 4d59bd f5b2ff 7363a7 e2dfff crystal",
 "fee59b fcd378 8ad15c 22936d ff7960 50bed3 fffdee palm",
 "d9ad59 c69749 ffad26 ca4c28 ffee9e ab7182 ffeccd oak",
 "7ec4a4 63ac94 ec6c56 bf3155 ffda68 55879d dffffb shroom",
 "aac1cb 93a2b6 779abf 455681 f6c369 6d7f9c e0eeff tower",
 "de8a5c b86144 ffbc48 a23027 fcdb36 7e4050 ffc891 spire",
 "c5e285 99cf72 e5ceff 9563d1 fef4ac 8d92c5 f8f3ff willow",
 "75d7d9 52b7c3 fba1a8 db579f fff49b 4b81b9 d6ffff coral",
 "d7bea2 bf9677 f4dfab a7704d 95dbca ab887c fcebd6 ruin",
 "7796d1 6279bc a6bcff 51549a ffee92 444676 d5cdff moon",
 "f6df99 edbf65 fff4bb e9aa37 f37a4a d78b53 fff4dd crown",
]
b.ops.wm.read_factory_settings(use_empty=True)
scene=b.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=int(os.getenv('SAMPLES','8'))
scene.cycles.use_denoising=False
scene.cycles.max_bounces=2
scene.render.resolution_x=scene.render.resolution_y=int(os.getenv('SIZE','840'))
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='Standard'
scene.world=b.data.worlds.new('Skylight')
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes['Background']
bg.inputs[0].default_value=(.88,.96,1,1)
bg.inputs[1].default_value=.72
b.ops.object.camera_add(location=(0,0,30))
scene.camera=b.context.object
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=10
b.ops.object.light_add(type='SUN')
sun=b.context.object
sun.rotation_euler=Vector((-.65,1,.66)).to_track_quat('Z','Y').to_euler()
sun.data.energy=2.5
sun.data.angle=.19

@lru_cache(None)
def material(c):
 m=b.data.materials.new(c)
 m.use_nodes=True
 node=m.node_tree.nodes['Principled BSDF']
 rgb=[(i/255)**2.2 for i in bytes.fromhex(c)]+[1]
 node.inputs['Base Color'].default_value=rgb
 node.inputs['Roughness'].default_value=.82
 node.inputs['Specular IOR Level'].default_value=.12
 m.diffuse_color=rgb
 return m

@lru_cache(None)
def shape(c,k,n,smooth):
 m=b.data.meshes.new('Form')
 bm=bmesh.new()
 if k<0:bmesh.ops.create_icosphere(bm,subdivisions=n,radius=1)
 else:bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=1,radius2=k,depth=1)
 bm.to_mesh(m);bm.free()
 m.materials.append(material(c))
 for f in m.polygons:f.use_smooth=smooth
 return m

def form(mesh,p,s,axis=(0,0,1),name='Detail'):
 o=b.data.objects.new(name,mesh)
 scene.collection.objects.link(o);o.location=p
 o.scale=s
 o.rotation_euler=Vector((0,0,1)).rotation_difference(Vector(axis)).to_euler()
 return o

def ball(p,s,c,n=2,smooth=True):
 form(shape(c,-1,n,smooth),p,s if isinstance(s,tuple) else (s,s,s))
def stem(p,r,h,c,top=1,n=12,axis=(0,1,0)):
 form(shape(c,top,n,False),p+Vector(axis)*h*.5,(r,r,h),axis)
def cone(p,w,h,c):
 stem(p,w,h,c,.035,10)
def ground(x,y):
 return Vector((x,y,sqrt(max(.1,R**2-x*x-(y-Y)**2))))
def sphere():
 # Latitudes and longitudes meet at the pole behind the crest.
 verts=[];faces=[];tiles=[]
 for j in range(84):
  q=(j-12)*pi/144
  for i in range(145):
   a=(i-72)*pi/144
   verts.append((R*sin(a)*cos(q),Y+R*sin(q),R*cos(a)*cos(q)))
   if i and j:
    idx=len(verts)-1
    faces.append((idx-146,idx-145,idx,idx-1))
    tiles.append(((i-1)//12+(j-1)//12)%2)
 mesh=b.data.meshes.new('Spherical chessboard')
 mesh.from_pydata(verts,[],faces);mesh.update()
 for c in (light,dark):mesh.materials.append(material(c))
 for f,t in zip(mesh.polygons,tiles):f.material_index=t;f.use_smooth=True
 form(mesh,(0,0,0),(1,1,1),name='Globe')
def tuft(p,k,normal):
 for j in range(3):
  stem(p,.055*k,random.uniform(.16,.3)*k,random.choice([lo,hi]),.01,5,(normal+Vector(((j-1)*.65,.5,0))).normalized())
def prop(p,k):
 trunk='855034'
 def up(t):return p+Vector((0,t*k,0))
 if kind in ('pine','fir','moon'):
  stem(p,.105*k,.7*k,trunk,.75)
  for i in range(3):
   cone(up(.28+i*.34),(.56-i*.085)*k,(.92-i*.06)*k,lo if i==0 else hi if i==2 else mid)
   if kind=='fir':cone(up(.42+i*.34),(.5-i*.08)*k,(.84-i*.06)*k,hi)
  if kind=='moon':ball(up(1.78),.13*k,accent)
 elif kind in ('bloom','willow','oak'):
  stem(p,.13*k,1.35*k,trunk,.5)
  for i in range(10):
   a=2*pi*i/10
   ball(up(1.25+random.uniform(-.15,.15))+Vector((.37*k*cos(a),0,.32*k*sin(a))),(.39*k,(.68 if kind=='willow' else .43)*k,.38*k),lo if i%3==0 else mid,n=2,smooth=False)
  ball(up(1.65),.53*k,hi,2,False)
 elif kind=='palm':
  stem(p,.11*k,1.68*k,trunk,.6)
  for i in range(8):
   a=2*pi*i/8
   d=Vector((cos(a),.32,sin(a)))
   stem(up(1.64),.07*k,.58*k,hi,3.5,5,d.normalized())
   stem(up(1.64)+d.normalized()*.58*k,.245*k,.54*k,lo if i%2 else hi,.02,5,Vector((cos(a),-.56,sin(a))).normalized())
  for j in [-1,1]:ball(up(1.49)+Vector((j*.12*k,0,.18*k)),.14*k,'ae692d')
 elif kind in ('cactus','coral'):
  for j in [-1,0,1]:
   h=(1.65-abs(j)*.6+j*.16)*k
   o=Vector((.36*j*k,0,0))
   stem(p+o+Vector((0,abs(j)*.5*k,0)),(.13 if j else .18)*k,h-abs(j)*.5*k,mid if j else lo)
   ball(p+o+Vector((0,h,0)),.145*k,mid if j else lo)
   if j:stem(up(.54),.13*k,.36*k,mid,1,10,(j,0,0))
  ball(up(1.84),.13*k,accent)
 elif kind in ('crystal','spire'):
  for j in [-1,0,1]:
   d=Vector((j*.34,1,.08)).normalized()
   h=(1.45-abs(j)*.66+j*.1)*k
   stem(p,.31*k,h,lo if j==0 else mid,.72,6,d)
   stem(p+d*h,.225*k,.46*k,hi,.01,6,d)
 elif kind=='shroom':
  stem(p,.23*k,1.1*k,'ffedcc',.56)
  ball(up(1.1),(.72*k,.45*k,.72*k),hi,3)
  for i in range(8):
   a=i*2*pi/8
   ball(up(1.37)+Vector((cos(a)*.5*k,0,sin(a)*.5*k)),.11*k,'fff4dc')
  ball(up(1.54),(.19*k,.045*k,.19*k),'fff4dc')
 else:
  stem(p,.4*k,1.4*k,mid,.8,10)
  for h in [.1,1.25,1.4]:stem(up(h),.46*k,.14*k,hi)
  if kind=='ruin':return
  cone(up(1.53),.54*k,.75*k,accent)
  ball(up(2.3),.09*k,hi)
  ball(up(.8)+Vector((0,0,.33*k)),(.09*k,.19*k,.05*k),'4f4654')


R=6.9;Y=-4.48
center=Vector((0,Y,0))
up_axis=Vector((0,1,0))

def mix(a,b,amount):
 return bytes(round(x+(y-x)*amount) for x,y in zip(bytes.fromhex(a),bytes.fromhex(b))).hex()

def patch(p,normal,width,height,c):
 # An ellipsoid with its equator just below the surface blends into the tiles.
 return form(shape(c,-1,2,False),p-normal*height*.25,
             (width,width*.83,height),normal,'Ground cover')

def planted(x,y,k):
 surface=ground(x,y)
 normal=(surface-center).normalized()
 tangent=normal.cross(Vector((0,0,1))).normalized()
 along=normal.cross(tangent)
 # Keep the silhouettes legible near the camera while leaning out over the rim.
 axis=normal.lerp(up_axis,.42).normalized()
 tilt=up_axis.rotation_difference(axis)
 root=surface-normal*(.15*k)
 assert (root-center).length<R
 start=len(scene.objects)
 prop(root,k)
 # Rotate the whole model about the buried root, including branches and fruit.
 for obj in list(scene.objects)[start:]:
  obj.location=root+tilt@(obj.location-root)
  obj.rotation_euler=(tilt@obj.rotation_euler.to_quaternion()).to_euler()

 patch(surface,normal,.56*k,.22*k,soil)
 for _ in range(4):
  angle=random.uniform(0,2*pi)
  side=tangent*cos(angle)+along*sin(angle)
  foot=center+R*(surface-center+side*.4*k).normalized()
  patch(foot,normal,random.uniform(.2,.35)*k,.14*k,random.choice((soil,moss)))
  if random.random()<.65:
   tuft(foot-normal*.06*k,k*random.uniform(.65,1.1),normal)
  else:
   patch(foot+side*.09*k,normal,.16*k,.19*k,stone)

def scatter(x,y):
 surface=ground(x,y)
 normal=(surface-center).normalized()
 if random.random()<.36:
  radius=random.uniform(.12,.33)
  patch(surface,normal,radius,radius*1.02,random.choice((peaks,stone)))
 else:
  tuft(surface-normal*.05,random.uniform(.65,1.4),normal)
  if random.random()<.5:
   for _ in range(3):
    # Each flower head has a stem embedded in the same turf as the grass.
    axis=(normal+Vector((random.uniform(-.6,.6),.55,0))).normalized()
    height=random.uniform(.15,.26)
    stem(surface-normal*.035,.017,height,lo,1,5,axis)
    ball(surface-normal*.035+axis*height,random.uniform(.045,.075),random.choice((accent,cloud)))

for idx,line in enumerate(biomes if __name__ == "__main__" else (),1):
 if idx<int(os.getenv('FIRST','1')) or idx>int(os.getenv('LAST','15')):continue
 for o in list(scene.objects):
  if o.type=='MESH':b.data.objects.remove(o,do_unlink=True)
 random.seed(432+idx)
 light,dark,hi,lo,accent,peaks,cloud,kind=line.split()
 mid=bytes((a+b)//2 for a,b in zip(bytes.fromhex(hi),bytes.fromhex(lo))).hex()
 soil=mix(dark,lo,.36)
 moss=mix(light,hi,.41)
 stone=mix(peaks,'b0af9a',.65)
 if not os.getenv("ATLAS"):sphere()
 for j in range(10):
  x=-5+j*1.15;h=random.uniform(1.7,3.5)
  p=Vector((x,.1,-5+random.random()))
  cone(p,random.uniform(1.4,2.6),h,peaks)
  if kind=='fir':cone(p+Vector((0,h*.7,0)),.64,h*.32,hi)
 for x,y in [(-4.55,3.46),(-2.03,2.66),(2.52,3.53),(4.55,2.8)]:
  for j in [-2,-1,0,1,2]:
   size=.58-abs(j)*.14
   ball((x+j*.39,y-abs(j)*.065,-2),(.59,size,.4),cloud)
 if os.getenv("ATLAS"):
  # Top half is sky. Three 1/3-width cells below share a baseline at 84%.
  # Separate the props from the globe so they can travel around its axis.
  for i,x in enumerate((-10/3,0,10/3)):
   base=Vector((x,-3.4,4))
   if i<2:prop(base,1 if i==0 else .74)
   for j in range(6):
    foot=base+Vector((random.uniform(-.68,.68),0,random.uniform(.05,.48)))
    ball(foot,(.31,.13,.24),random.choice((soil,moss,stone)),2,False)
    tuft(foot,1.3,up_axis)
    if j%2:ball(foot+Vector((0,.28,.08)),.085,accent)
 else:
  for side in [-1,1]:
   # Small silhouettes along the crest, larger staggered clusters down the flanks.
   for j in range(6):
    x=side*(1.26+j*.63)+random.uniform(-.19,.19)
    planted(x,Y+sqrt(R**2-x*x)-random.uniform(.10,.44),random.uniform(.32,.66))
   for x,y,k in [(3.88,.2,1.19),(3.03,.86,.61),(2.82,-.48,.57),
                 (4.46,-1.34,.95),(3.72,-3.28,1.15),(2.96,-4.8,.74)]:
    planted(side*(x+random.uniform(-.12,.2)),y+random.uniform(-.36,.29),k*random.uniform(.82,1.19))
   for _ in range(38):
    x=side*random.uniform(2.55,5.06);y=random.uniform(-5,1.2)
    if x*x+(y-Y)**2<R*R-1:scatter(x,y)
 scene.render.filepath=os.path.abspath('art/world-%02d.png'%idx)
 if idx==1 and os.getenv('SAVE'):b.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/ladder.blend'))
 b.ops.render.render(write_still=True)
