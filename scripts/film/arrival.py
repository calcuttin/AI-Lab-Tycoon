"""Founder arrival in the miniature. Loaded by opening.py --founding."""
import bpy
from math import pi, sin, cos, atan2, radians

def stage(Model, label, keys, paint, obj, camera, target, portrait, house=False):
    room=Model('404 • First office',loc=(0,-45,.22))
    b,c=room.box,room.cyl
    cream='fff1cf'; dark='284149'; ink='133632'; cedar='bc7945'
    red='e03828'; mint='b6ed86'; steel='809599'; amber='ffb62d'
    # The driveway, a bungalow with clay roof caps, and the open bay.
    b(0,-1.05,.035,7.5,9.8,.07,'c6bfb3')
    for y in [-5.55,-4.25,-3.16]:
        b(0,y,.075,7.46,.023,.01,'8e8a7f')
    for side in [-1,1]:
        b(3.44*side,0,1.76,.22,6.35,3.44,'f2bf84')
        b(side*3.19,-3,1.76,.44,.36,3.46,'f2bf84')
        b(side*2.98,-3.21,1.65,.13,.18,3.11,cream)
        b(side*3.31,-3.27,2.31,.24,.13,.48,dark)
        b(side*3.31,-3.36,2.31,.17,.1,.31,'ffea86')
        b(side*3.17,-.86,3.03,.07,4.2,.08,steel)
    b(0,3.13,1.74,7,.2,3.36,'f4c892')
    b(0,-3.02,3.32,7.13,.36,.58,cream)
    b(0,-3.24,3.1,6.15,.16,.16,cream)
    b(0,0,3.55,7.2,6.46,.18,'c9885b')
    room.shape([(x,y,z) for y in [-3.19,3.2] for x,z in [(-3.6,3.5),(3.6,3.5),(0,5.15)]],
               [(0,1,2),(3,5,4),(1,4,5,2),(2,5,3,0),(0,3,4,1)],cream)
    for i in range(-21,22):
        x=i*.18
        c(x,0,5.26-abs(x)*.45,.121,7.14,'a73724' if i%3 else 'c5502b',10,None,pi/2)
    for s in [-1,1]:
        # Roof edge trimmed to hide the underside of the tile courses.
        for i in range(35):
            b(s*i*.11,-3.58,5.23-i*.049,.13,.14,.22,cream)
    b(0,-3.28,3.91,2.88,.14,.81,ink)
    label(room.root,'AI LAB',0,-3.37,3.95,1.93,cream,.015)
    label(room.root,'404',3.26,-3.22,1.76,.4,dark,.02)
    # A mismatched house wing, window shutters, fence, bins and garden.
    b(6.27,.41,1.69,5.39,6.22,3.38,'f2bf84')
    b(6.31,.42,3.52,5.98,6.7,.32,'c24c32')
    b(6.35,-2.75,1.85,3,.2,1.82,cream)
    b(6.35,-2.86,1.85,2.76,.04,1.57,'305e79')
    for x in [5.67,6.34,7.02]:b(x,-2.91,1.85,.08,.1,1.57,cream)
    b(6.35,-2.92,1.96,2.85,.11,.08,cream)
    b(7.8,1,4.12,.82,.87,1.71,'ba6235')
    for i in range(39):
        b(-5.36,-5.52+i*.268,.78,.15,.24,1.58,cedar)
    for x in [-4,-4.76]:
        b(x,-2.74,.55,.63,.63,1.12,'22785b' if x==-4 else dark)
        b(x,-2.74,1.13,.72,.72,.11,ink)
        for s in [-1,1]:c(x+s*.27,-2.45,.12,.09,.1,dark,10,None,pi/2)
    for x,y,h in [(-8,-1,6.5),(10.48,1,4.1) if house else (9,-3,5.92),(-6,2,7.5),(5,4.2,7)]:
        c(x,y,h*.3,.28,h*.6,cedar)
        for j in range(8):
            room.blob(x+1.2*sin(j),y+1.25*cos(j),h*.74+sin(7*j),1.44,1.55,1.85,
                      ['39944a','14784b','78aa33'][j%3])
    for i in range(8):
        room.blob(4.2+i*.55,-3.75,.51,.6,.5,.45,'407e2d' if i%2 else '80b945')
    # A red location marker drops onto the lot, bounces and clears the lens.
    pin=Model('Our address',room.root)
    pin.cyl(0,0,0,1.54,.53,red,44,None,pi/2)
    pin.cyl(0,-.275,0,.71,.1,cream,36,None,pi/2)
    pin.shape([(x,y,z) for y in [-.248,.248] for x,z in [(-1.27,-.8),(0,-2.94),(1.27,-.8)]],
              [(0,1,2),(3,5,4),(0,3,4,1),(1,4,5,2),(2,5,3,0)],red)
    pin.build(.035)
    if house:pin.root.children[0].hide_render=True
    keys(pin.root,'scale',[(2.52,(.001,)*3),(2.95,(1.28,)*3),(3.23,(1,)*3),(3.91,(1,)*3),(4.39,(.001,)*3)])
    keys(pin.root,'location',[(2.52,(0,-.7,12)),(3.05,(0,-.7,8.55)),(3.35,(0,-.7,9.12)),(3.9,(0,-.7,8.77)),(4.4,(0,-.7,5.9))])
    pin.root.rotation_euler.x=-.66
    # Five hinged panels follow a vertical track, a quarter circle and the ceiling.
    def rail(distance):
        angle=min(pi/2,max(0,(distance-2.35)/.64))
        return (-3+.64*(1-cos(angle))+max(0,distance-2.35-pi*.32),
                .1+min(distance,2.35)+.64*sin(angle))
    for i in range(5):
        p=Model('Door leaf',room.root)
        p.box(0,0,0,5.94,.09,.59,'b5c7ba')
        for j in range(-2,3):
            p.box(j*1.16,-.058,0,1.07,.05,.45,dark if i==4 else steel)
            p.box(j*1.16,-.087,0,.98,.025,.36,'608494' if i==4 else 'e5e4ce')
            if i==4:p.box(j*1.16,-.11,0,.046,.04,.35,cream)
        if i==0:p.box(0,-.13,0,.51,.09,.077,dark)
        p.build(.009)
        poses=[]; pitches=[]
        for k in range(39):
            f=k/38
            d=i*.6+3.1*f*f*(3-2*f)
            y,z=rail(d); y2,z2=rail(d+.6)
            t=(.1 if house else 4.92)+k/24
            poses.append((t,(0,(y+y2)/2,(z+z2)/2)))
            pitches.append((t,(-atan2(y2-y,z2-z),0,0)))
        keys(p.root,'location',poses,True)
        keys(p.root,'rotation_euler',pitches,True)

    # Move-in day. Salvaged benches, task chairs, CRTs and a handwritten sprint.
    b(0,2.96,2.08,3.36,.12,1.33,dark)
    b(0,2.88,2.08,3.23,.09,1.21,'f7f1d8')
    label(room.root,'DAY ONE',0,2.82,2.27,2.31,ink,.009)
    label(room.root,'SHIP SOMETHING.',0,2.82,1.86,2.22,'bb401a',.008)
    for x in [-1.35,1.35]:
        b(x,2.17,.88,2.34,1,.115,'d39859')
        for s in [-1,1]:
            for f in [-1,1]:b(x+s*.97,2.17+f*.36,.48,.08,.08,.83,dark)
        b(x,2.28,1.14,.085,.085,.46,dark)
        b(x,2.28,.956,.48,.32,.046,dark)
        b(x,2.32,1.38,1.03,.11,.61,'152633')
        b(x,2.25,1.38,.96,.04,.53,'184755')
        for j in range(9):
            w=.15+.47*((j*7)%11)/11
            b(x-.41+w*.5,2.221,1.59-.049*j,w,.012,.019,[mint,'72effe','f5c953'][j%3])
        b(x,1.83,.966,.66,.25,.042,dark)
        for j in range(8):
            b(x-.28+.079*j,1.83,.992,.054,.2,.02,steel)
        c(x+.69,1.97,1.071,.097,.234,red)
        c(x+.69,1.97,1.193,.076,.012,'563119')
        b(x,.98,.61,.73,.66,.16,'1a4050')
        b(x,.67,.99,.72,.135,.71,'306272')
        c(x,.98,.338,.073,.56,steel)
        for j in range(5):
            b(x,.98,.18,.73,.08,.075,dark,j*pi/5)
        for s in [-1,1]:
            b(x+s*.38,.97,.78,.06,.07,.37,dark)
            b(x+s*.38,.97,.975,.09,.46,.07,dark)
    for j in range(3):
        b(-2.86,1.72,.404+j*.624,.82,.75,.62,'b17e41')
        b(-2.86,1.34,.404+j*.624,.17,.014,.62,'eeb36b')
    b(2.92,1.7,1,.68,.68,1.82,dark)
    for i in range(8):
        b(2.92,1.344,.38+i*.19,.57,.04,.13,steel)
        b(3.11,1.316,.38+i*.19,.06,.02,.05,mint)
    b(-3.29,.19,1.75,.09,2.13,1.29,'ab6131')
    for i in range(6):
        b(-3.18,-.58+i*.3,1.74,.07,.053,.68,steel)
        b(-3.18,-.58+i*.3,1.51,.1,.11,.28,red if i%2 else dark)
    b(0,.4,3.36,2.42,.45,.13,dark)
    b(0,.4,3.26,2.29,.34,.07,cream)
    room.build()
    lamp=bpy.data.lights.new('First day','AREA')
    lamp.shape='RECTANGLE';lamp.size=3.8;lamp.size_y=1.7;lamp.color=(1,.86,.66)
    obj('Bench light',lamp,room.root,(0,.13,3.14))
    keys(lamp,'energy',[(5.6,0),(5.71,175),(5.81,80),(5.92,245)])
    if house:
        keys(lamp,'energy',[(0,185),(6,185)])
        return room.root
    camera.data.sensor_fit='VERTICAL' if portrait else 'HORIZONTAL'
    camera.data.sensor_height=36
    # Follow the elevated line out of town. Slow down at the address and
    # clear the door before pushing through the threshold.
    route=[
      (0,(43,-43,32),(20,2,12),41,.32),
      (1.5,(13,-56,42),(2,-14,5),38,.32),
      (2.75,(-11,-64,32),(0,-35,2),37,.35),
      (3.77,(-9,-62,15),(0,-45,4.72),34,.6),
      (4.98,(-3.2,-57,4.77),(0,-46,2.82),34,1.3),
      (5.85,(-1.46,-54.2,2.94),(0,-46,2.03),32,1.6),
      (6.65,(-.36,-50.82,2.05),(0,-44,1.88),29,2.6),
      (7.52,(.16,-47.2,1.86),(0,-42.77,1.92),27,3.5),
      (8,(.23,-46.41,1.89),(0,-42.77,1.95),27,4)]
    keys(camera,'location',[(t,p) for t,p,_,_,_ in route])
    keys(target,'location',[(t,p) for t,_,p,_,_ in route])
    keys(camera.data,'lens',[(t,l*(.62 if portrait else 1)) for t,_,_,l,_ in route])
    for t,_,_,_,f in route:
        camera.data.dof.aperture_fstop=f
        camera.data.dof.keyframe_insert(data_path='aperture_fstop',frame=1+round(t*24))
