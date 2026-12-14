"""The land rush. Original miniature city and title animation, 24 frames/s.
blender -b --factory-startup --python-exit-code 1 -P scripts/film/opening.py -- --preview
"""
import argparse, bpy, random, sys
from math import sin, cos, radians, pi, tau
from mathutils import Vector, Euler
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(Path(__file__).resolve().parent))
from streets import AVENUES, ROADS, HALF_AVENUE, SIGN, PIERS, sidewalk_sites, segments, off_road
ART = ROOT/'art'/'opening'
FRAMES = ART/'frames'
FRAMES.mkdir(parents=True,exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument('--preview',action='store_true')
parser.add_argument('--portrait',action='store_true')
parser.add_argument('--move',choices=['house','small','half','medium','large','building','campus'])
parser.add_argument('--founding',action='store_true')
parser.add_argument('--start',type=int,default=1)
parser.add_argument('--end',type=int,default=336)
parser.add_argument('--samples',type=int,default=8)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
if args.move:
    args.founding=True
    args.end=min(args.end,144)
if args.portrait:
    FRAMES=ART/'portrait'
    FRAMES.mkdir(exist_ok=True)
if args.founding:
    FRAMES=ART/args.move if args.move else ART/('founding-portrait' if args.portrait else 'founding')
    FRAMES.mkdir(exist_ok=True)
    args.end=min(args.end,192)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=5 if args.preview else args.samples
scene.cycles.use_denoising=True
scene.cycles.denoising_use_gpu=True
scene.cycles.denoising_prefilter='FAST'
scene.cycles.max_bounces=3
scene.cycles.diffuse_bounces=1
scene.cycles.glossy_bounces=2
scene.cycles.sample_clamp_indirect=3
prefs=bpy.context.preferences.addons['cycles'].preferences
if sys.platform=='darwin':
    prefs.compute_device_type='METAL'
    prefs.get_devices()
    for d in prefs.devices: d.use=d.type=='METAL'
    if any(d.use for d in prefs.devices): scene.cycles.device='GPU'
scene.render.use_persistent_data=True
scene.render.fps=24
scene.frame_start,scene.frame_end=1,336
scene.render.resolution_x,scene.render.resolution_y=(720,1280) if args.portrait else (1920,1080)
scene.render.resolution_percentage=50 if args.preview else 100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
scene.render.image_settings.compression=12
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=.15
scene.world=bpy.data.worlds.new('Summer haze')
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.66,.82,1,1)
bg.inputs[1].default_value=.78
bpy.ops.object.light_add(type='SUN', location=(-40,-50,70))
sun=bpy.context.object
sun.rotation_euler=Vector((.75,.48,-.95)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=5.1
sun.data.color=(1,.855,.66)
sun.data.angle=.105

rng=random.Random(84)
pick=rng.choice
rand=rng.uniform
WHITE='fff7da'; STEEL='86999a'; DARK='16333e'; BLUE='197ff1'; RED='ff472f'
YELLOW='ffb225'; GREEN='009c82'; LIME='beff53'; INK='102c2a'; CORAL='f3455d'
GRASS='91ba57'; TILE='e5debf'; GLASS='285375'
colors={}
def paint(hexcode):
    if hexcode not in colors:
        mat=bpy.data.materials.new(hexcode)
        mat.use_nodes=True
        p=mat.node_tree.nodes.get('Principled BSDF')
        rgb=tuple((int(hexcode[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
        p.inputs['Base Color'].default_value=rgb
        mat.diffuse_color=rgb
        if hexcode in windows or hexcode==GLASS:
            p.inputs['Metallic'].default_value=.42
            p.inputs['Roughness'].default_value=.21
        if hexcode=='ffbf14':
            p.inputs['Metallic'].default_value=.58
            p.inputs['Roughness'].default_value=.26
        colors[hexcode]=mat
    return colors[hexcode]
windows=['195878','226486','16485e','396d83','286c81','244457']
def obj(name,data=None,parent=None,loc=(0,0,0)):
    ob=bpy.data.objects.new(name,data)
    scene.collection.objects.link(ob)
    ob.parent=parent
    ob.location=loc
    return ob

# Pack stationary detail into one mesh per animated parent.
class Model:
    def __init__(self,name,parent=None,loc=(0,0,0)):
        self.root=obj(name,None,parent,loc)
        self.verts=[]; self.faces=[]; self.palette={}; self.ids=[]
    def shape(self,points,faces,color):
        n=len(self.verts)
        self.verts.extend(points)
        self.faces.extend(tuple(i+n for i in f) for f in faces)
        self.ids.extend([self.palette.setdefault(color,len(self.palette))]*len(faces))
    def box(self,x,y,z,w,d,h,c,angle=0):
        co,si=cos(angle),sin(angle)
        self.shape([(x+u*co-v*si,y+u*si+v*co,z+r) for r in (-h/2,h/2)
                    for u,v in [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]],
                   [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],c)
    def cyl(self,x,y,z,r,h,c,n=16,top=None,tilt=0):
        pts=[]
        for radius,dz in [(r,-h/2),(r if top is None else top,h/2)]:
            for i in range(n):
                a=i*tau/n
                pts.append((x+radius*cos(a),y+radius*sin(a)*cos(tilt)-dz*sin(tilt),z+radius*sin(a)*sin(tilt)+dz*cos(tilt)))
        self.shape(pts,[tuple(reversed(range(n))),tuple(range(n,n*2))]+
                   [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],c)
    def blob(self,x,y,z,w,d,h,c):
        pts=[(x,y,z-h),(x,y,z+h)]
        for j in range(3):
            for k in range(8):
                a=tau*k/8+.39*j
                s=[.72,1,.72][j]
                pts.append((x+w*cos(a)*s,y+d*sin(a)*s,z+h*.71*(j-1)))
        faces=[]
        for k in range(8):
            i,j=2+k,2+(k+1)%8
            faces.extend([(0,j,i),(1,i+16,j+16),(i,j,j+8,i+8),(i+8,j+8,j+16,i+16)])
        self.shape(pts,faces,c)
    def build(self,bevel=0):
        mesh=bpy.data.meshes.new(self.root.name)
        mesh.from_pydata(self.verts,[],self.faces)
        for c in self.palette: mesh.materials.append(paint(c))
        mesh.polygons.foreach_set('material_index',self.ids)
        mesh.update()
        m=obj('Model',mesh,self.root)
        if bevel:
            b=m.modifiers.new('Roundover','BEVEL')
            b.width=bevel; b.segments=2; b.use_clamp_overlap=False
        self.verts=[]; self.faces=[]; self.ids=[]
        return self.root

def keys(ob,attr,points,linear=False):
    for t,value in points:
        setattr(ob,attr,value)
        ob.keyframe_insert(data_path=attr,frame=1+round(t*24))
    for curve in ob.animation_data.action.fcurves:
        if curve.data_path!=attr: continue
        for k in curve.keyframe_points:
            k.interpolation='LINEAR' if linear else 'BEZIER'
            k.handle_left_type=k.handle_right_type='AUTO_CLAMPED'

def grow(ob,t,duration=1.35):
    keys(ob,'scale',[(t,(1,1,.005)),(t+duration*.8,(1,1,1.035)),(t+duration,(1,1,1))])

fontdir=Path('/System/Library/Fonts/Supplemental')
def face(name):
    path=fontdir/name
    return bpy.data.fonts.load(str(path)) if path.exists() else bpy.data.fonts[0]
bold=face('Arial Black.ttf')
roundface=face('Arial Rounded Bold.ttf')
def label(parent,s,x,y,z,width,c,depth=.05,font=bold,tilt=0):
    curve=bpy.data.curves.new(s,'FONT')
    curve.body=s; curve.font=font; curve.align_x='CENTER'; curve.align_y='CENTER'
    curve.extrude=depth; curve.bevel_depth=.009; curve.bevel_resolution=2; curve.resolution_u=8
    ob=obj(s,curve,parent,(x,y,z))
    ob.rotation_euler.x=pi/2-tilt
    curve.materials.append(paint(c))
    bpy.context.view_layer.update()
    ob.scale=(width/max(.01,ob.dimensions.x),)*3
    return ob

city=Model('Valley • street grid')
B=city.box
C=city.cyl
B(0,0,-.55,460,340,1,'82aa61')
def tree(x,y,h=3.5):
    assert off_road(x,y,h*.045,h*.045), (x,y)
    C(x,y,h*.31,h*.045,h*.62,'815741',7)
    c=pick(['629f37','25835a','589125','83af2e','25855d','9aba39','497c3b'])
    if rng.random()<.32:
        city.blob(x,y,h*.64,h*.17,h*.17,h*.54,c)
    else:
        for dx,dy in [(0,0),(.16,.09),(-.13,.13),(.04,-.13)]:
            city.blob(x+h*dx,y+h*dy,h*(.77 if dx==0 else .62),h*.235,h*.22,h*.29,c)
def palm(x,y,h):
    assert off_road(x,y,.16,.16), (x,y)
    C(x,y,h*.5,.16,h,'956041',9,.105)
    for i in range(11):
        a=tau*i/11; r=rand(1.35,2.25)
        def pt(d,w,z):return (x+d*cos(a)-w*sin(a),y+d*sin(a)+w*cos(a),h+z)
        city.shape([pt(0,0,0),pt(r*.54,.27,.38),pt(r*.56,0,.51),pt(r*.54,-.27,.38),pt(r,0,rand(-.84,.15))],
                   [(0,2,1),(0,3,2),(1,2,4),(2,3,4)],pick(['5a9d31','377732','90ba3b']))
for y,w in ROADS.items():
    B(0,y,0,380,w,.12,'48585c')
    for lo,hi in segments():
        for side in [-1,1]:
            B((lo+hi)/2,y+side*(w/2-.24),.068,hi-lo,.08,.015,WHITE)
            B((lo+hi)/2,y+side*.11,.069,hi-lo,.07,.018,YELLOW)
            if w>7:
                for i in range(int((hi-lo)/4)):
                    B(lo+2+i*4,y+side*w*.25,.07,1.48,.075,.014,WHITE)
for x in AVENUES:
    B(x,17,.024,HALF_AVENUE*2,204,.1,'536166')
    for y,w in ROADS.items():
        for s in [-1,1]:
            for j in range(-4,5):
                if w==7:
                    B(x+j*.66,y+s*4.65,.09,.34,1.54,.02,WHITE)
                    B(x+s*4.6,y+j*.66,.09,1.5,.31,.02,WHITE)
            for j in range(7,24,3):
                if y>=-15: B(x+s*.14,y+j,.085,.073,1.6,.013,YELLOW)
        if y not in (-31,-53,-75):
            C(x+4.25,y-4.25,.95,.07,1.8,STEEL,6)
            C(x+4.25,y-4.25,2,.39,.12,RED,8,None,pi/2)
# Three spans per block, with the middle of a span over each crossing.
for x in PIERS:
    assert off_road(x,-21,.4,1.3)
    B(x,-21,1.76,.8,1,3.5,'d1c7ac')
    B(x,-21,3.16,.8,2.6,.53,TILE)
B(0,-21,3.54,321,2.8,.43,'c6bfab')
for s in [-1,1]:
    B(0,-21+s*.66,3.82,321,.12,.14,DARK)
express=Model('Valley Rapid')
for j in range(6):
    x=j*8.4
    express.box(x,0,0,8,2.18,2.08,WHITE)
    express.box(x,0,.28,8.06,2.24,.72,DARK)
    express.box(x,0,-.26,8.06,2.25,.24,RED)
    for v in range(5):express.box(x-3+v*1.5,0,.28,.15,2.27,.76,WHITE)
    express.box(x,0,1.12,3.8,1.4,.17,STEEL)
    express.box(x,0,-1.04,8.5,1.4,.35,DARK)
train=express.build(.065)
keys(train,'location',[(0,(33,-21,4.98)),(14,(-250,-21,4.98))],True)
# Small electric hatchbacks, cabs and shuttles. Share the chassis between lanes.
fleet=[]
for n,c in enumerate([WHITE,'ffa302','f43420','47cbb6',BLUE,DARK,'ff9024','f9f4e8']):
    m=Model('EV')
    bus=n==7
    length=5 if bus else 2.66
    m.box(0,0,.55,length,1.32,.58,c)
    m.box(-.07,0,1,length-.22 if bus else 1.72,1.2,1.05 if bus else .48,DARK)
    m.box(-.08,0,1.55 if bus else 1.24,length-.18 if bus else 1.47,1.18,.13,c)
    m.box(0,0,1,.12,1.25,.55,c)
    for s in [-1,1]:
        for end in [-1,1]:
            m.cyl(end*length*.32,s*.64,.39,.29,.18,'14202c',12,None,pi/2)
            m.cyl(end*length*.32,s*.74,.39,.14,.04,STEEL,12,None,pi/2)
            m.box(end*length*.5,s*.4,.6,.08,.32,.15,WHITE if end==1 else RED)
    car=m.build(.025)
    car.hide_render=True
    fleet.append(car.children[0])
def vehicle(y,x,v,n):
    car=fleet[n].copy()
    car.parent=None
    scene.collection.objects.link(car)
    car.rotation_euler.z=pi if v<0 else 0
    keys(car,'location',[(0,(x,y,.01)),(14,(x+14*v,y,.01))],True)
for y in [-53,-31,-15,15,45,75]:
    for i in ([-2,-1,1,2] if y==-31 else [-1,1]):
        speed=(1 if i<0 else -1)*(8+2*abs(i)+rand(-.6,.6))
        for x in range(-129,138,14):
            vehicle(y+(1 if i>0 else -1)*(abs(i)-.5)*(3.2 if y==-31 else 2.85),
                    x+rand(-3,3)-speed*6,speed,rng.randrange(8))

for source in fleet:source.hide_render=True

# The freeway sign is a real foreground object which the camera passes over.
sign=Model('Exit 01',loc=SIGN)
for s in [-1,1]:
    assert off_road(SIGN[0]+7.2*s,SIGN[1],.16,.16)
    sign.cyl(7.2*s,0,-2.45,.16,6.9,STEEL,10)
    sign.box(0,.15,s*.87,15,.28,.26,STEEL)
sign.box(0,0,0,12.6,.23,3.95,WHITE)
sign.box(0,-.1,0,12.37,.19,3.73,'006756')
sign.box(3.84,0,2.4,4.3,.26,.94,YELLOW)
sign.build(.072)
label(sign.root,'Silicon Valley',0,-.24,.57,10.6,WHITE,.016,roundface)
label(sign.root,'NEXT 5 EXITS',0,-.24,-.91,6,WHITE,.012)
label(sign.root,'EXIT 01',3.84,-.17,2.36,2.95,INK,.012)

def block(x,y,size=21.9):
    B(x,y,.065,22.6,size,.21,TILE)
    B(x,y,.18,20.9,size-1.4,.11,pick(['a7c45e','9ec363','98b948']))
    for k in range(5):
        for s in [-1,1]:
            tree(x-9+k*4.5,y+s*(size/2-1.29),rand(1.9,3.55))
    for s in [-1,1]:
        for q in [-5,1,6]:
            tree(x+9.7*s,y+q,rand(2.4,4))

def tower(x,y,w,d,n,accent,brand='',t=None,round_tower=False):
    h=2*n
    moving=t is not None
    m=Model(brand or 'Infill',loc=(x,y,.22)) if moving else city
    X,Y=(0,0) if moving else (x,y)
    def slab(z,w,d,h,c):
        if round_tower:m.cyl(X,Y,z,w/2,h,c,32)
        else:m.box(X,Y,z,w,d,h,c)
    cladding=['14455b','0d666a','317086','357d8b','2a4254','538680'][int(abs(x+y))%6]
    slab(h/2,w,d,h,cladding)
    for j in range(n):
        z=j*2+.17
        slab(z,w+.51,d+.5,.34,accent if j==n-1 or (j%4==0 and j>0) else WHITE)
        slab(z+.23,w+.16,d+.16,.15,DARK)
    if not round_tower:
        for side in [-1,1]:
            for i in range(int(w/1.45)+1):
                m.box(X-w*.5+w*i/int(w/1.45),Y+side*(d/2+.04),h/2,.094,.13,h,'baccca')
            for i in range(int(d/1.42)+1):
                m.box(X+side*(w/2+.03),Y-d*.5+d*i/int(d/1.42),h/2,.14,.085,h,STEEL)
        for j in range(n):
            for i in range(int(w/1.45)):
                if rng.random()<.5:
                    m.box(X-w*.5+w*(i+.5)/int(w/1.45),Y-d/2-.025,j*2+1.14,w/int(w/1.45)-.12,.045,1.36,pick(windows))
    else:
        for i in range(32):
            a=tau*i/32
            m.cyl(X+w*.5*cos(a),Y+w*.5*sin(a),h/2,.069,h,STEEL,6)
    if not brand and not round_tower and n>=4:
        # Bold external fins on the taller towers.
        for side in [-1,1]:
            m.box(X+side*(w*.5-.2),Y-d*.5-.14,h*.5,.49,.37,h,accent)
    slab(h+.09,w+.55,d+.55,.4,WHITE)
    slab(h+.33,w-.7,d-.7,.12,'a2afa7')
    slab(h+.43,w-1.12,d-1.12,.1,'708387')
    # Roof gardens, microgrids and helipads break up the office stock.
    variant = (int(x*2+y*3)%5) if not brand else -1
    if variant==0 or (round_tower and not brand):
        radius=min(w,d)*.38
        m.cyl(X,Y,h+.58,radius,.18,WHITE,24)
        m.cyl(X,Y,h+.68,radius*.92,.05,GREEN,24)
        for s in [-1,1]:m.box(X+s*.29*radius,Y,h+.73,.16*radius,radius,.06,WHITE)
        m.box(X,Y,h+.74,.6*radius,.18*radius,.055,WHITE)
    elif variant==1 or brand=='Ethos AI':
        m.box(X,Y,h+.53,w-.95,d-.95,.18,GRASS)
        for j in range(6):
            m.blob(X+(j%3-1)*w*.24,Y+d*(.19 if j<3 else -.16),h+1.06,.77,.69,.96,['468343','98b837','279877'][j%3])
        m.box(X,Y,h+.68,w-.9,.5,.16,WHITE)
    elif variant==2 or brand=='Cortex':
        for j in range(5):
            for v in range(3):
                m.box(X+w*(j-2)*.145,Y+d*(v-1)*.206,h+.56,w*.135,d*.19,.13,'1e4876')
    else:
      for j in [-1,1]:
        m.box(X+w*j*.21,Y+d*.14,h+.95,w*.28,d*.29,1,'dadbd3')
        for k in [-1,1]:
            m.cyl(X+w*j*.21+k*w*.062,Y+d*.14,h+1.49,min(.48,w*.054),.09,DARK,12)
        m.box(X+w*j*.18,Y-d*.17,h+.59,w*.31,d*.22,.12,GLASS)
    if brand:
        m.box(0,-d*.5-.18,h-.5,w+.1,.55,3.15,accent)
        label(m.root,brand,0,-d*.5-.56,h-.4,w*.86,WHITE,.038,roundface)
        m.box(0,-d/2-1,2.05,w*.5,2.35,.26,accent)
        m.box(0,-d/2-.06,1,2.36,.28,2,INK)
    if moving:
        m.build()
        grow(m.root,t)
    return m.root

# Low suburbs give way to a dense second business district.
for x in range(-120,151,30):
    for y in [-60,0,30,60,90]:
        if y==-60:continue
        block(x,y)
        if y==0 and x in [-60,-30,0,30,60]:continue
        if y==30 and x in [-30,0,30,60,90]:
            for i in [-1,1]:
                tower(x+i*4.9,y+rand(-3,2),8.6,rand(8,12),rng.randint(4,10),pick([YELLOW,WHITE,RED,BLUE]),
                      t=3+x/11+i*.51,round_tower=x==0 and i==1)
        elif y>=60 or x<-60:
            for u in [-6,5]:
                for v in [-5,5]:
                    tower(x+u,y+v,rand(5,9),rand(5,8),rng.randint(1,6),WHITE)
        else:
            tower(x,y,rand(10,17),rand(9,15),rng.randint(2,7),pick([RED,BLUE,YELLOW]))
    for y in [-45.5,-64]:
        B(x,-44.25 if y==-45.5 else y,.11,22.6,10.4 if y==-45.5 else 14.8,.22,'a3bd64')
        for u in [-7,0,7]:
            if args.founding and x==0 and y==-45.5:continue
            c=pick(['d66337','f59044','38778e','47526a','efe4cc'])
            B(x+u,y,1.5,5.36,5.3,2.6,WHITE)
            for s in [-1,1]:
                B(x+u+s*1.4,y-2.68,1.6,1.15,.12,1.25,GLASS)
            city.shape([(x+u+dx,y+dy,z) for dy in [-3,3] for dx,z in [(-3,2.8),(3,2.8),(0,4.65)]],
                [(0,1,2),(3,5,4),(0,2,5,3),(1,4,5,2),(0,3,4,1)],c)
            tree(x+u+2,y-3.5,rand(2.2,4.5))

for kind,x,y in sidewalk_sites():
    if kind=='palm': palm(x,y,rand(3.1,5.05))
    else: tree(x,y,rand(1.8,3.2))

# The first campus wraps around a pool and café.
B(-60,1,.27,16,16,.2,'e8d5b4')
B(-60,0,.4,10,5,.13,'0bbacf')
for x in [-67,-53]:
    tower(x,4,5,10,3,WHITE)
    for k in range(4):
        C(x,-3.2-k*1.5,1.2,.075,1.6,WHITE,8)
        C(x,-3.2-k*1.5,2,.89,.41,RED if k%2 else WHITE,12,.16)
tower(-60,6,10,6,4,GREEN,'Ethos AI',.45)
for x in [-64,-56]:
    palm(x,-4,5)
tower(-30,1,16,16,6,BLUE,'Cortex',1.85,True)
# Orbiting segments of the Cortex logo.
orbit=Model('Cortex orbital',loc=(-30,1,16.9))
for i in range(10):
    a=tau*i/12
    orbit.box(3*cos(a),0,3*sin(a),1.35,1.1,1.45,BLUE if i<9 else YELLOW)
orbit.build(.21)
keys(orbit.root,'scale',[(2.9,(.001,)*3),(3.38,(1.035,)*3),(3.5,(1,)*3)])
keys(orbit.root,'rotation_euler',[(2.8,(0,0,0)),(7.6,(0,-tau,-.4))],True)
tower(-4,2,11.4,13,9,CORAL,'nexus',4.1)
tower(6,-2,7.45,10,6,'714db7','Collective',4.6)
# The valuation: an enormous stack of gold coins drops into place one by one.
for k in range(6):
    coin=Model('Seed round')
    coin.cyl(0,0,0,2.6,.7,'ffbf14',32)
    coin.cyl(0,0,.35,2.31,.1,YELLOW,32)
    coin.cyl(0,0,.43,2.05,.1,'ffbf14',32)
    coin.build(.05)
    label(coin.root,'$',0,0,.52,1.62,'fff36c',.03,bold,pi/2)
    t=5.4+k*.145
    z=20.10+k*.78
    keys(coin.root,'location',[(t-.45,(-4,2,58)),(t,(-4,2,z)),(t+.085,(-4,2,z+.22)),(t+.19,(-4,2,z))])
    keys(coin.root,'rotation_euler',[(t-.45,(pi,0,1)),(t,(0,0,.12))])

# Overnight success, followed by an even faster real-estate listing.
tower(30,1,16,13,7,'e3581f','OmniCorp',6.05)
board=Model('Revolving listing',loc=(30,0,19.4))
board.box(0,0,0,18,.8,6.55,INK)
board.box(0,-.45,0,17.7,.2,6.25,RED)
board.box(0,.45,0,17.7,.2,6.25,'ffcf39')
board.build(.08)
label(board.root,'IPO!',0,-.59,0,11.2,WHITE,.03)
back=label(board.root,'FOR LEASE',0,.59,0,15,INK,.03)
back.rotation_euler.x=-pi/2
keys(board.root,'scale',[(7.07,(.001,)*3),(7.46,(1.03,)*3),(7.55,(1,)*3)])
keys(board.root,'rotation_euler',[(8.32,(0,0,0)),(8.92,(pi+.15,0,0)),(9.16,(pi,0,0))])
# Tall lattice construction crane, with a swiveling counterweight.
def crane(x,y,h,t):
    assert off_road(x,y,.67,.67)
    mast=Model('Lattice crane',loc=(x,y,0))
    for s in [-1,1]:
        for v in [-1,1]:mast.box(.57*s,.57*v,h*.5,.19,.19,h,YELLOW)
    for i in range(int(h/1.3)):
        mast.box(0,0,i*1.3,1.32,1.32,.16,YELLOW)
    mast.box(0,0,h,2,2,1,DARK)
    mast.build()
    grow(mast.root,t)
    arm=Model('Jib',mast.root,(0,0,h+1))
    for s in [-1,1]:
        arm.box(-4,s*.48,0,19,.18,.22,YELLOW)
    arm.box(-4,0,1,19,.22,.26,YELLOW)
    for j in range(-13,6):
        arm.box(j,0,.48,.18,.18,1.05,YELLOW)
    arm.box(4,0,-.58,2.7,1.64,1.42,STEEL)
    arm.box(-1,-.89,0,1.7,1.6,1.8,WHITE)
    arm.box(-1,-.93,.25,1.77,1.65,.89,GLASS)
    arm.cyl(-10,0,-3.4,.052,6.8,DARK,6)
    arm.box(-10,0,-6.85,.42,.42,.78,YELLOW)
    arm.build()
    keys(arm.root,'rotation_euler',[(t,(0,0,-.8)),(t+8,(0,0,2.9))],True)
crane(-20,10,19,1.3)
crane(50,10,22,6.5)

# The company logo becomes architecture. The two rows latch into place on
# consecutive beats. Scale the sign's frame separately from its lettering.
tower(60,1,19,15,4,INK,'',8.82)
base=Model('The marquee',loc=(60,-2,15.4))
base.box(0,.12,0,25,.94,12.38,INK)
base.box(0,.72,0,24.6,1,11.96,GREEN)
for i in [-1,1]:
    base.box(i*9.7,.38,-6.46,.76,.65,2.9,INK)
base.build(.24)
# Raised traces and brass contact pads echo the in-game chip.
trace=Model('Circuit inlay',base.root)
for side in [-1,1]:
    for k in range(3):
        trace.box(side*(11.1+.26*k),-.38,1.82+k*.78,2.56-.52*k,.07,.12,'419779')
        trace.cyl(side*(9.82+.52*k),-.42,1.82+k*.78,.19,.08,YELLOW,12,None,pi/2)
    for k in range(6):
        trace.cyl(side*(9.7+.42*k),-.40,5.47,.082,.1,STEEL,8,None,pi/2)
trace.build()
for s,z,w,c,t in [('AI LAB',2.64,16.9,WHITE,10.75),('TYCOON.',-2.44,22.85,LIME,11.28)]:
    lift=obj('Title reveal',None,base.root,(0,0,z))
    label(lift,s,0,-.58,0,w,c,.108)
    keys(lift,'scale',[(t-.37,(.001,.001,.001)),(t,(1.035,1.035,1.035)),(t+.2,(1,1,1))])
base.root.rotation_euler=(radians(-17),0,radians(8))
keys(base.root,'scale',[(9.7,(.01,.01,.01)),(10.56,(1,1,1))])
# Pavement life, crossing stripes, bike lockers and the last unclaimed block.
for x in range(-75,101,30):
    for k in range(12):
        u=x+rand(4.4,25.8); v=rand(-10.79,-10.32)
        assert off_road(u,v,.19,.13)
        C(u,v,.54,.113,.44,pick([YELLOW,RED,WHITE,GREEN,CORAL,BLUE]),8)
        C(u,v,.85,.128,.19,pick(['704025','cd8050','fece97']),8)
        for s in [-1,1]:C(u+s*.06,v,.28,.052,.27,DARK,6)
    B(x+9,-10.2,.7,2.8,1.1,.98,STEEL)
    for k in range(5):
        B(x+7.9+k*.54,-10.77,.72,.45,.06,.82,pick([WHITE,RED,BLUE]))
    for j in range(3):
        tree(x+6+j*6,10,3.6)
# A copper water tank on the back lot.
for x,y in [(9.25,21),(39.25,21)]:
    assert off_road(x,y,2,2)
    for i in [-1,1]:
        for j in [-1,1]:B(x+i*1.02,y+j*1.02,4.5,.21,.21,9,DARK)
    C(x,y,10.4,1.96,3.86,'d37845',24)
    C(x,y,12.99,2.34,1.4,'e64b25',24,.06)
    for z in [8.65,9.43,11.42,12.27]:C(x,y,z,2,.105,WHITE,24)
# The tall gate sees over the last blocks, all the way to the bay.
B(0,190,.04,500,160,.16,'209fae')
for i in range(160):
    x=rand(-158,185)
    city.blob(x,rand(106,109),.81,rand(1.5,4),1.85,rand(1,3.5),pick(['83bb4a','519653','558744']))
for i in range(320):
    B(rand(-155,188),rand(112,198),.14,rand(1,9),.25,.025,pick(['7ccacf','1d9aa7','5fbbc4']))
for x in range(-120,162,19):
    y=rand(119,145)
    B(x,y,.48,3.5,1.33,.82,WHITE)
    C(x,y,2.55,.07,4.35,DARK,6)
    city.shape([(x-1.65,y,1.3),(x-.08,y,1.3),(x-.08,y,4.6),(x+.08,y,1.3),(x+1.33,y,1.3),(x+.08,y,3.7)],
               [(0,1,2),(3,4,5)],pick([RED,WHITE,WHITE,YELLOW]))
# Overlapping ridgelines in progressively cooler atmospheric colors.
for y,h,palette in [(252,54,['6c889e','8d9fb3']),(205,37,['6b9394','67928e']),(175,19,['78a669','94ad61'])]:
    for x in range(-250,261,22):
        city.blob(x,rand(y-12,y+10),-9,rand(32,61),rand(22,40),rand(h*.75,h*1.4),pick(palette))
city.build()
# Single dolly with an arc over the rapid line, then a gentle push into the sign.
camera=obj('Title dolly',bpy.data.cameras.new('Miniature lens'))
scene.camera=camera
camera.data.lens=63
camera.data.clip_end=900
camera.data.dof.use_dof=True
camera.data.dof.aperture_fstop=.15
camera.data.dof.aperture_blades=8
target=obj('Focus')
camera.data.dof.focus_object=target
aim=camera.constraints.new(type='TRACK_TO')
aim.track_axis='TRACK_NEGATIVE_Z'; aim.up_axis='UP_Y'; aim.target=target
track=[
 (0,-61,-27,4,105,6,64),
 (.68,-61,-38.6,5.7,38,11,37),
 (1.18,-60,-37,5.75,29,14,24),
 (2.6,-42,-5,5.3,56,24,33),
 (4,-28,1,8,63,19,33),
 (6,-4,2,11,68,0,32),
 (8,25,2,12,64,-15,30),
 (9,34,1,12,61,-11,28),
 (10.5,52,0,12,58,-2,26),
 (11.6,60,-1.5,15,49,4,24),
 (14,60,-2,15.4,41,13,21)]
if args.portrait:
    # A dedicated upright dolly. Keep signage within the central 80 percent
    # and use a higher viewing angle to clear the far edge of the model.
    camera.data.sensor_fit='HORIZONTAL'
    camera.data.lens=78
    track=[
      (0,-61,-28,4,68,6,66),
      (.68,-61,-38.6,5.7,28,10,41),
      (1.18,-60,-37,5.75,21,13,31),
      (2.35,-54,-2,5.8,34,20,39),
      (4,-30,1,9.5,38,16,39),
      (6,-3,2,12,39,0,37),
      (8,27,1,14,37,-12,36),
      (9,33,0,14,37,-10,35),
      (10.5,54,0,13,41,-1,34),
      (11.6,60,-1.5,15,37,4,32),
      (14,60,-2,15.4,33,11,30)]
positions=[];targets=[]
for t,x,y,z,width,az,el in track:
    az,el=radians(az),radians(el)
    focus=Vector((x,y,z))
    ray=Vector((sin(az)*cos(el),-cos(az)*cos(el),sin(el)))
    positions.append((t,focus+ray*width*camera.data.lens/36))
    targets.append((t,focus))
if args.founding:
    # The second film visits the same city after the building boom.
    scene.frame_set(336)
    for ob in list(scene.objects):
        if ob.animation_data and ob not in [train] and not ob.name.startswith('Model'):
            transform=ob.matrix_basis.copy()
            ob.animation_data_clear()
            ob.matrix_basis=transform
    train.animation_data_clear()
    keys(train,'location',[(0,(42,-21,4.98)),(8,(-166,-21,4.98))],True)
    scene.frame_end=192
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    if args.move:
        from moves import stage_move
        scene.frame_end=144
        stage_move(args.move,Model,label,keys,grow,paint,obj,camera,target)
    else:
        from arrival import stage
        stage(Model, label, keys, paint, obj, camera, target, args.portrait)
else:
    keys(target,'location',targets)
    keys(camera,'location',positions)
scene.frame_set(1)
if args.preview:
    for i in [1,64,123] if args.move else ([1,42,78,106,125,147,166,192] if args.founding else [1,15,26,38,50,64,92,145,196,220,252,298,336]):
        scene.frame_set(i)
        scene.render.filepath=str(FRAMES/f'test-{i:03}.png')
        bpy.ops.render.render(write_still=True)
else:
    bpy.context.preferences.filepaths.save_version=0
    name=FRAMES.name if args.founding else ('portrait' if args.portrait else 'land-rush')
    bpy.ops.wm.save_as_mainfile(filepath=str(ART/(name+'.blend')),compress=True)
    scene.frame_start=args.start
    scene.frame_end=args.end
    scene.render.filepath=str(FRAMES/'city-')
    bpy.ops.render.render(animation=True)
