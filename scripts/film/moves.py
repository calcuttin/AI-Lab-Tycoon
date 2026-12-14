"""Office move-ins. Each camera has a different route and physical reveal.
Coordinates are relative to the commuter line's southern block in opening.py.
"""
from math import sin,cos,pi,radians
from random import Random
from mathutils import Vector
from arrival import stage

def stage_move(tier,Model,label,keys,grow,paint,obj,camera,target):
    rand=Random(404)
    base=Model('Move in • '+tier,loc=(0,-45,.22))
    b,c=base.box,base.cyl
    gold='ffbf14'; cream='fff4cd'; ink='143038'; jade='008474'
    coral='ed5a3a'; blue='146597'; plum='384070'
    def planter(x,y,z,s=1):
        c(x,y,z+.25*s,.29*s,.5*s,'d28154',12,.41*s)
        c(x,y,z+.91*s,.07*s,1.25*s,'8e572d')
        base.blob(x,y,z+1.53*s,.58*s,.58*s,.94*s,rand.choice(['248658','5b9f30','a8cf49']))
    def sign(text,x,y,z,w,color,at=3.13):
        m=Model('Unveiling • '+text,base.root,(x,y,z))
        h=min(2.8,w*.245)
        m.box(0,0,0,w+.17,.3,h+.15,cream)
        m.box(0,-.13,0,w,.2,h,color)
        m.box(0,-.1,-h*.5,w,.34,.075,gold)
        label(m.root,text,0,-.27,.035,w*.87,cream,.055)
        m.build(.024)
        grow(m.root,at,.66)
        return m.root
    def glass(x,y,z,w,d,n,accent,owned=0,half=False,delay=None,brick=False):
        # Per-storey facade with a band of warm office lights that sweeps
        # across the newly leased windows. Add roof equipment and terraces.
        root=Model('Facade',base.root,(x,y,z))
        block=root.box
        block(0,0,n,w,d,n*2,'ab4e34' if brick else '124253')
        for j in range(n):
            block(0,0,2*j+.1,w+.18,d+.18,.2,cream)
            for k in [-1,1]:
                for p in range(int(d)):
                    block(k*(w/2+.022),p-(int(d)-1)/2,2*j+1,.05,.84,1.52,rand.choice(['1a5673','23768c','235877']))
            for i in range(int(w)):
                u=i-(int(w)-1)*.5
                block(u,-d/2-.036,2*j+1,.86,.09,1.52,rand.choice(['276a7b','195373','34828e']))
                block(u,-d/2-.095,2*j+1.5,.89,.05,.05,cream)
                if j>=n-owned and (not half or i<w/2):
                    m=Model('Lights on',root.root,(u,-d/2-.124,2*j+.26))
                    m.box(0,0,.58,.83,.046,1.15,rand.choice(['ffba3b','ffdf76','ff9238']))
                    m.box(0,-.03,.43,.83,.05,.076,accent)
                    m.build()
                    grow(m.root,1.18+(j-n+owned)*1.45/max(1,owned)+i*.068,.31)
            block(0,-d/2-.12,j*2+.25,w+.35,.26,.17,accent if j>=n-owned else ink)
        for side in [-1,1]:
            block(side*(w/2-.05),-d/2-.092,n,.28,.29,n*2,accent)
        block(0,0,n*2,w+.47,d+.44,.23,cream)
        block(0,0,n*2+.14,w-.4,d-.5,.09,'778f94')
        for i in range(int(w/3)):
            block(-w*.35+i*2.35,1.1,n*2+.42,1.96,1.46,.54,cream)
            root.cyl(-w*.35+i*2.35,1.1,n*2+.72,.53,.09,ink,20)
            root.cyl(-w*.35+i*2.35,1.1,n*2+.78,.21,.12,'76928c')
        root.build()
        if delay is not None:grow(root.root,delay,1.48)
    def plaza():
        b(0,-.15,.035,21.6,10.66,.08,'ddd5bb')
        for x in range(-10,11):
            b(x,-.15,.08,.023,10.66,.01,'b3a786')
        for j in range(-5,6):
            b(0,j,.08,21.6,.023,.01,'b3a786')
        for s in [-1,1]:
            for y in [-4.4,-1,2.4]:planter(9.5*s,y,.1,1.4)
            b(s*6.7,-4.34,.32,3.78,.79,.46,'f9ebca')
            for i in range(6):base.blob(s*(5.25+i*.58),-4.34,.64,.44,.39,.46,'72a632')
    if tier=='house':
        stage(Model,label,keys,paint,obj,camera,target,False,True)
        # Revisit the original driveway, then pull wide as the second storey
        # is built, with the former garage left open as an annex.
        extension=Model('Home office',base.root,(6.18,.18,3.69))
        e=extension.box
        e(0,0,1.47,5.52,6.2,2.94,'f8bc81')
        for x in [-1.22,1.22]:
            e(x,-3.18,1.5,2.09,.14,2.16,cream)
            e(x,-3.28,1.5,1.85,.1,1.97,'256276')
            for i in [-1,1]:e(x+.42*i,-3.34,1.5,.06,.05,1.96,cream)
            e(x,-3.35,1.9,1.91,.06,.08,cream)
            e(x,-3.52,.39,2.09,.55,.39,'b74c28')
            for i in range(6):extension.blob(x-.86+i*.34,-3.52,.7,.22,.23,.24,['7cb244','388451','ed7452'][i%3])
        e(0,0,3.02,6.24,6.86,.32,coral)
        for i in range(7):e(-2.55+i*.85,.1,3.27,.78,4,.16,'234c6b')
        e(1.67,2.1,3.53,.75,.94,1.99,'c85934')
        extension.build()
        grow(extension.root,1.18,1.64)
        sign('HOUSE 404',6.18,-3.46,3.54,5.02,jade)
        for i in range(3):b(5.32+i*.95,-2.99,1.84,.86,.06,1.45,'ffcc5d')
        track=[(0,0,-3,2.59,9,-14,10),(1.5,2,0,2.5,18,-22,18),(3.6,3.3,0,3.6,22,23,20),(6,4,-2,3.58,17,8,8)]
        burst=(5,-3.8,4.4,4)
    elif tier=='small':
        plaza()
        glass(0,.5,.11,13,6,2,coral,1,delay=.36,brick=True)
        for i in range(26):
            b(i*.5-6.25,-3.26,2.16,.5,1.59,.14,coral if i%2 else cream)
            b(i*.5-6.25,-4,2,.5,.11,.36,coral if i%2 else cream)
        for i in [-1,1]:
            for j in range(2):
                x=i*(2.9+j*1.76)
                c(x,-4.66,.64,.42,.1,'cd8b47')
                c(x,-4.66,.37,.075,.59,ink)
                for u in [-.62,.62]:c(x+u,-4.66,.35,.19,.53,jade)
            planter(i*7.7,-2.55,.1,1.72)
        b(0,-2.86,1,2.14,.48,1.97,ink)
        for i in [-1,1]:b(i*.46,-3.15,1,.83,.18,1.8,'5c9ba7')
        sign('SUNSET WORKS',0,-2.68,5.18,9.6,'ac3524')
        track=[(0,-10,24,8,27,-16,27),(1.3,-4,-3,3,25,32,25),(3.54,0,0,3.1,21,16,15),(6,0,-2.8,4.23,14,-8,9)]
        burst=(0,-3.23,5.8,6)
    elif tier in ['half','medium']:
        plaza()
        half=tier=='half'
        glass(0,.62,.1,16,7,5,jade,1,half)
        b(0,-2.97,5,.28,.43,10,cream)
        # Glasshouse roof, planted terraces and a shared lobby
        for x in range(-7,8,2):
            planter(x,-1.32,10.23,.83)
            b(x,1.04,11.16,1.87,3.35,.13,'4fabb3')
            for s in [-1,1]:b(x+s*.9,1.04,10.64,.07,3.35,1.08,cream)
        for i in [-1,1]:
            planter(i*2.65,-4,.14,1.36)
            b(i*.87,-3.09,1.08,1.63,.42,2,ink)
        b(0,-3.59,2.21,4.65,1.38,.19,cream)
        x=-4 if half else 0
        sign('WEST WING' if half else 'GARDEN LOFT',x,-3.2,10.6,7.41 if half else 12,jade)
        track=([(0,0,-3,1.6,10,24,6),(1.6,-3,-2,6,18,-26,12),(3.41,-1,0,8.35,22,-30,20),(6,-4,-3,9.76,12,-11,9)] if half else
               [(0,-4,-3,9.3,10,-11,9),(2.2,-1,-2,9.66,19,12,26),(3.65,1,0,7.8,26,35,23),(6,0,-2,9.17,20,5,13)])
        burst=(x,-3.82,10.75,5 if half else 7.6)
    elif tier in ['large','building']:
        plaza()
        whole=tier=='building'
        height=12 if whole else 9
        glass(0,.53,.1,13,7,height,plum if not whole else jade,height if whole else 3)
        top=height*2+.1
        for s in [-1,1]:
            b(s*6.53,-2.95,top*.5,.38,.43,top,gold)
            b(s*5.13,-3.31,top-3.05,.22,.39,6.43,gold)
            b(s*5.13,-3.31,top+.76,.22,.39,1.83,ink)
            planter(4*s,-1.59,top+.16,1.21)
            c(5*s,2,top+1.69,.09,3.13,cream)
            c(5*s,2,top+3.31,.21,.28,coral)
        if whole:
            crown=Model('Crown',base.root,(0,0,top))
            for i in range(3):crown.box(0,.6,1+i*1.35,8-2*i,4-i,1.34,[ink,plum,gold][i])
            crown.cyl(0,.6,5.33,.13,3.45,cream)
            crown.cyl(0,.6,7.13,.25,.48,coral)
            crown.build()
            grow(crown.root,2.03,1.3)
        sign('AI LAB HQ' if whole else 'SKYLINE',0,-3.45,top+.73,11.03,ink if whole else plum)
        track=([(0,0,-3,2.5,14,-34,15),(2.38,0,0,14,57,24,16),(3.83,0,0,21,38,30,21),(6,0,-3,24.88,19,6,10)] if whole else
              [(0,4,-3,3,13,38,6),(2.05,0,0,15,24,20,21),(3.78,0,0,16,25,-27,19),(6,0,-3,17.42,17,-8,10)])
        burst=(0,-3.75,top+1,6.53)
    else:
        plaza()
        for s in [-1,1]:
            glass(s*6.6,.58,.1,6,6,4,jade,4,delay=.63 if s<0 else 1.35)
            for i in range(4):
                b(s*6.61,1.63*i-1.8,8.9,5,1.43,.16,'145488')
            for i in range(3):planter(s*3.1,2.1-1.92*i,.1,1.14)
        bridge=Model('Skybridge',base.root,(0,0,5.61))
        bridge.box(0,0,0,7.33,2.75,1.72,'1d7884')
        for i in range(-5,6):bridge.box(i*.67,-1.39,0,.072,.11,1.67,cream)
        for s in [-1,1]:bridge.box(0,0,.9*s,7.6,2.97,.15,cream)
        bridge.build()
        keys(bridge.root,'scale',[(2.25,(.001,)*3),(3,(1,)*3)])
        for i in range(3):
            c(0,-2,.25+i*.44,2.25/(1+i),.31,cream,48)
            c(0,-2,.43+i*.44,2.15/(1+i),.09,'29bdce',48)
        for i in range(9):
            c(.48*sin(i*2),-2+.48*cos(i*2),1.5,.06,.83+.52*sin(i),'82e5fc')
        sign('AI LAB CAMPUS',0,-2.99,7.81,10.18,jade)
        track=[(0,12,24,7,46,29,33),(1.42,3,-1,3.55,38,34,38),(3.61,0,0,4.66,30,-26,20),(6,0,-1.5,5.96,24,-4,11)]
        burst=(0,-3.3,8,7.8)
    base.build()
    # Two physically arcing sprays of tumbling foil as the nameplate locks.
    x,y,z,r=burst
    for i in range(76):
        m=Model('Foil',base.root)
        m.box(0,0,0,.15,.034,.32,rand.choice([coral,gold,cream,jade,'36cbe3']))
        m.build()
        start=3.37+rand.random()*.32
        speed=rand.uniform(5,10)
        drift=rand.uniform(-3,3)
        side=1 if i%2 else -1
        duration=(speed+(speed**2+2*10*z)**.5)/10
        keys(m.root,'location',[(start+t,(x+side*(r*.8+t*drift),y-t*.48,z+speed*t-5*t*t)) for t in [duration*j/12 for j in range(13)]],True)
        keys(m.root,'rotation_euler',[(start,(i,0,i)),(start+duration,(i+13,11,i+19))],True)
        keys(m.root,'scale',[(start,(.001,)*3),(start+.06,(1,)*3),(start+duration*.8,(1,)*3),(start+duration,(.001,)*3)])
    camera.data.sensor_fit='HORIZONTAL'
    camera.data.lens=47
    camera.data.dof.aperture_fstop=.32
    pos=[];focus=[]
    for t,x,y,z,width,a,e in track:
        a,e=radians(a),radians(e)
        point=Vector((x,y-45,z+.22))
        ray=Vector((sin(a)*cos(e),-cos(a)*cos(e),sin(e)))
        pos.append((t,point+ray*width*47/36))
        focus.append((t,point))
    keys(camera,'location',pos)
    keys(target,'location',focus)
