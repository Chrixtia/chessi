"""Render 25 journey landmarks into a five-column transparent atlas."""
import math
import os
import sys
from mathutils import Vector, Euler
sys.path.insert(0, os.path.dirname(__file__))
from worlds import b, ball, stem, material, scene

scene.camera.data.ortho_scale = 16
wood, bark, brass, cream = "b86a37", "633d36", "ffad32", "fff1b9"
red, teal, slate, moss = "ec4939", "219797", "525576", "57ad52"
stone, ice, sand = "a4a4be", "d5fcff", "efac65"

def box(x,y,z,w,h,d,c,angle=0):
    b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=(0,0,angle))
    o=b.context.object
    o.scale=(w,h,d)
    o.data.materials.append(material(c))
    bevel=o.modifiers.new("Rounded edges","BEVEL")
    bevel.width=.055
    bevel.segments=2

def post(x,y,z,r,h,c,top=1,n=12):
    stem(Vector((x,y,z)),r,h,c,top,n)

def gem(x,y,z,r,c):
    ball((x,y,z),r,c,2,False)

def roof(y,c):
    for side in [-1,1]:
        box(.48*side,y,0,1.36,.18,1.52,c,-side*.71)

def window(x,y,z):
    box(x,y,z,.39,.46,.1,bark)
    box(x,y,z+.065,.29,.36,.05,"ffdc62")
    box(x,y,z+.1,.048,.36,.04,wood)

def flower(x,y,z,c):
    post(x,0,z,.04,y,moss)
    for i in range(5):
        a=math.tau*i/5
        gem(x+.16*math.cos(a),y+.16*math.sin(a),z,.13,c)
    gem(x,y,z+.13,.12,brass)

def flag(x,y,c):
    post(x,y,0,.04,.84,bark)
    box(x+.35,y+.57,0,.69,.37,.075,c)
    box(x+.34,y+.57,.05,.19,.19,.06,cream,.785)
    gem(x,y+.84,0,.08,brass)

for i in range(25):
    start=len(scene.objects)
    if i in (0,1,2): # Cabin, chalet, tea house
        box(0,.56,0,1.55,1.12,1.18,[wood,red,cream][i])
        post(.48,1,-.28,.17,.92,bark,1,4)
        box(0,.46,.61,.48,.92,.11,bark)
        gem(.13,.45,.69,.045,brass)
        for side in [-1,1]:
            window(side*.5,.63,.61)
            box(side*.72,.56,.6,.1,1.12,.1,bark)
        roof(1.35,[teal,ice,red][i])
        if i==2:
            roof(1.77,slate)
            gem(0,2.22,0,.12,brass)
        box(0,.04,.77,.68,.15,.34,stone)
    elif i==3: # Windmill
        post(0,0,0,.58,1.7,cream,.74)
        post(0,1.7,0,.62,.64,red,.04)
        window(0,.34,.54)
        for j in range(4):
            a=j*math.pi/2+.63
            box(.57*math.cos(a),1.31+.57*math.sin(a),.57,1.1,.12,.1,bark,a)
            box(.82*math.cos(a),1.31+.82*math.sin(a),.64,.6,.24,.08,sand,a)
        gem(0,1.31,.7,.18,brass)
    elif i==4: # Lighthouse
        for j in range(4):
            post(0,j*.43,0,.49-j*.05,.43,cream if j%2 else red,.9)
        post(0,1.72,0,.48,.15,slate)
        post(0,1.87,0,.3,.37,brass)
        post(0,2.24,0,.45,.39,slate,.03)
        for x in [-.23,.23]: post(x,1.8,.18,.04,.46,bark)
    elif i in (5,6): # Temple gate and sandstone arch
        for side in [-1,1]:
            x=side*.7
            post(x,0,0,.15 if i==5 else .28,1.78,red if i==5 else sand,1,8)
            for y in [0,1.4]: post(x,y,0,.29,.19,slate if i==5 else wood)
        box(0,1.45,0,2.38,.16,.32,red if i==5 else sand)
        box(0,1.87,0,2.51,.22,.56,slate if i==5 else wood)
        box(0,1.63,.29,.44,.56,.14,brass,.785)
        gem(0,1.64,.39,.15,teal)
    elif i in (7,8): # Castle and watchtower
        post(0,0,0,.62,1.36,stone if i==7 else cream,.83,8)
        post(0,1.28,0,.67,.22,slate if i==7 else brass)
        for j in range(8):
            a=math.tau*j/8
            post(.51*math.cos(a),1.5,.51*math.sin(a),.17,.32,stone if i==7 else sand,1,4)
        window(0,.86,.54)
        flag(0,1.65,red if i==7 else teal)
    elif i==9: # Campfire
        for j in range(8):
            a=math.tau*j/8
            gem(.73*math.cos(a),0,.64*math.sin(a),.27,stone)
        for x,h in [(-.33,.92),(0,1.57),(.34,1.17)]:
            post(x,.12,0,.37,h,red,.01,6)
            post(x,.06,.27,.28,h*.69,brass,.01,6)
    elif i==10: # Tent
        for side in [-1,1]:
            box(.5*side,.76,0,1.91,.12,1.3,brass,-side*.99)
            box(.5*side,.76,.69,1.91,.1,.12,bark,-side*.99)
        post(0,0,0,.98,1.58,wood,.02,4)
        post(0,0,.54,.44,1,bark,.01,4)
        flag(0,1.48,red)
    elif i==11: # Timber well
        post(0,0,0,.77,.63,stone)
        post(0,.63,0,.57,.02,teal)
        for x in [-.63,.63]: post(x,.52,0,.09,.98,bark)
        roof(1.58,red)
        post(0,.82,0,.23,.27,wood,1.25)
        post(0,1.09,0,.025,.46,bark)
    elif i in (12,13): # Trail marker and lantern
        post(0,0,0,.1,1.65,bark)
        if i==12:
            for y,s in [(.87,-1),(1.38,1)]:
                box(0,y,.12,1.42,.38,.16,wood)
                box(.69*s,y,.12,.29,.29,.15,wood,.785)
                for d in [-1,1]: box(.4*s,y+.06*d,.24,.22,.07,.06,cream,-s*d*.65)
                gem(-.47*s,y,.24,.052,brass)
        else:
            post(0,1.4,0,.46,.7,"ffda56",.72,6)
            for h in [1.31,2.1]: post(0,h,0,.5,.15,slate)
            post(0,2.24,0,.47,.33,red,.02)
            for x in [-.28,.28]: post(x,1.37,.25,.045,.77,bark)
    elif i==14: # Treasure
        box(0,.51,0,1.63,.97,1.04,wood)
        box(0,.78,0,1.7,.14,1.1,bark)
        for x in [-.62,.62]: box(x,.52,0,.17,1.07,1.15,brass)
        box(0,.7,.58,.35,.39,.08,brass)
        gem(0,.72,.65,.085,bark)
        for j in range(4): post(.76,.09*j,.8,.23,.09,brass)
    elif i in (15,16,17):
        for j,x in enumerate([-.51,.5,0]):
            flower(x,[.68,.88,1.26][j],.26*j,[cream,"ff75ba","9d73ff"][i-15])
    elif i==18:
        for x in [-.75,.75]: post(x,0,0,.14,1.04,wood,1,6)
        for y in [.34,.78]: box(0,y,.15,2.15,.18,.12,sand)
        flower(-.41,.5,.36,cream)
    elif i==19:
        for x,h in [(-.54,.47),(.04,.98),(.56,.62)]:
            post(x,0,0,.14,h,cream)
            ball((x,h,0),(.44,.33,.44),red)
            for dx in [-.17,.17]: gem(x+dx,h+.17,.31,.085,cream)
    elif i==20:
        for r,y in [(.61,.47),(.43,1.19)]: gem(0,y,0,r,ice)
        post(0,.8,0,.52,.15,red)
        for x in [-.16,.16]: gem(x,1.28,.4,.055,bark)
        stem(Vector((0,1.15,.4)),.09,.35,brass,.01,8,(0,0,1))
        post(0,1.55,0,.53,.11,slate)
        post(0,1.66,0,.34,.37,slate)
    elif i==21:
        for x,y in [(-.58,.32),(.49,.49),(0,.86)]:
            gem(x,y,0,y*.85,slate)
            post(x,y*1.7,0,.14,.38,brass,.04,5)
    elif i==22:
        for j in range(7):
            a=math.pi*j/6
            box(.5*math.cos(a),.18+.5*math.sin(a),.04*j,1.18,.26,.25,"ff9597" if j%2 else cream,a)
        gem(0,.23,.52,.29,ice)
    elif i==23:
        for x in [-.49,.49]:
            post(x,0,0,.32,.88,sand,1.2,8)
            post(x,.88,0,.39,.13,bark)
            post(x,1.01,0,.36,.36,teal,.01,8)
        box(0,.41,.23,1.34,.36,.43,cream)
    elif i==24:
        for x,z,h in [(-.49,0,.72),(.51,0,.43),(0,.1,1.14)]:
            post(x,0,z,.24,h,"654dc1",1,5)
            post(x,h,z,.24,.44,"67edff",.01,5)
    rotation=Euler((.28,-.29,0)).to_quaternion()
    origin=Vector(((i%5-2)*3.2, (2-i//5)*3.2-1.14,0))
    for obj in list(scene.objects)[start:]:
        obj.location=origin+rotation@obj.location
        obj.rotation_euler=(rotation@obj.rotation_euler.to_quaternion()).to_euler()

scene.render.filepath=os.path.abspath("art/world-landmarks.png")
b.ops.render.render(write_still=True)
