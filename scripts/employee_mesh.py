"""Blender 4.5: blender -b --factory-startup -P scripts/employee_mesh.py
Build the editable character kit and pack evaluated geometry for the office.
Coordinates in the pattern tables are millimetres about the hip, +Z forward.
"""
import bpy
import bmesh
import base64
import json
import struct
import zlib
from math import sin, cos, pi, exp, sqrt
from mathutils import Vector
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
sides = [-1, 1]
bones = {
    'hips': (None,0,0,0), 'spine': ('hips',0,95,0), 'neck': ('spine',0,536,0),
    'head': ('neck',0,637,19), 'jaw': ('head',0,662,49),
    'lids': ('head',0,712,124), 'gaze': ('lids',0,712,110), 'lip': ('head',0,650,119),
}
for s in sides:
    suffix = '.L' if s == 1 else '.R'
    bones['brow'+suffix] = ('head',s*36,735,115)
    bones['corner'+suffix] = ('head',s*27,651,114)
    bones['upper'+suffix] = ('spine',s*196,485,0)
    bones['forearm'+suffix] = ('upper'+suffix,s*196,181,0)
    bones['hand'+suffix] = ('forearm'+suffix,s*196,-84,0)
    bones['fingers'+suffix] = ('hand'+suffix,s*196,-159,4)
    bones['thigh'+suffix] = ('hips',s*92,0,0)
    bones['calf'+suffix] = ('thigh'+suffix,s*92,-437,0)
    bones['foot'+suffix] = ('calf'+suffix,s*92,-859,0)

def blender(p):
    x,y,z = p
    return Vector((x/1000, -z/1000, y/1000))

arm = bpy.data.armatures.new("Staff")
rig = bpy.data.objects.new('Office rig',arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
for key,(parent,*p) in bones.items():
    b = arm.edit_bones.new(key)
    b.head = blender(p)
    child = next((v[1:] for v in bones.values() if v[0]==key), None)
    b.tail = blender(child) if child else b.head + blender((0,-55,85 if 'foot' in key else 0))
    if parent:
        b.parent = arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
rig.show_in_front = False
arm.display_type = 'STICK'

colors = dict(skin='c58260',face='c58260',ear='9b5143',nostril='60352a',lip='8a443e',eye='36291e', iris='553024',glint='fffaf2',lash='38232a',
              ivory='eee9df',shirt='792f43',hem='592238',button='ceaf77',top='e9e1d4',denim='353e53',
              stitch='586475',shoe='5d392c',sole='e3d7bf',hair='30221c',lock='4e3027',frame='523d31')
mats = {}
for name,col in colors.items():
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = [pow(int(col[i:i+2],16)/255,2.2) for i in (0,2,4)] + [1]
    mats[name] = mat

def clamp(n): return max(0,min(1,n))
def mix(a,b,w): return (a,b,clamp(w))
def trunk(x,y,z): return mix('hips','spine',(y-40)/190)
def mouth(x,y,z):
    return mix('lip','corner.L' if x>0 else 'corner.R', (abs(x)/28)**1.4)
def head(x,y,z):
    if 634<y<679 and z>83 and 7<abs(x)<52:
        return mix('head','corner.L' if x>0 else 'corner.R',
                   .44*exp(-((abs(x)-27)/18)**2-((y-651)/14)**2))
    return mix('head','jaw',clamp((662-y)/30)*clamp((z-50)/48))
def neck(x,y,z): return mix('spine','neck',(y-524)/65) if y<590 else mix('neck','head',(y-590)/64)
objects=[]
def make(part, material, vertices, faces, bind, smooth=0):
    mesh = bpy.data.meshes.new(part+' '+material)
    mesh.from_pydata([blender(p) for p in vertices],[],faces)
    mesh.materials.append(mats[material])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(mesh.name,mesh)
    collection = bpy.data.collections.get(part)
    if not collection:
        collection = bpy.data.collections.new(part)
        scene.collection.children.link(collection)
    collection.objects.link(obj)
    groups={}
    for i,p in enumerate(vertices):
        a,b,w = bind(*p) if callable(bind) else (bind,bind,0)
        for name,weight in [(a,1-w),(b,w)]:
            if weight<=0: continue
            if name not in groups: groups[name]=obj.vertex_groups.new(name=name)
            groups[name].add([i],weight,'REPLACE')
    if smooth:
        sub=obj.modifiers.new('Tailoring','SUBSURF')
        sub.levels=sub.render_levels=smooth
    for poly in mesh.polygons: poly.use_smooth=True
    objects.append((part,material,obj))

def rings(part,material,rows,bind,n=12,sculpt=None,smooth=0):
    # Rows: height, half width, half depth, center depth, center X
    v=[]; f=[]
    for j,row in enumerate(rows):
        y,w,d,z,x=(list(row)+[0,0])[:5]
        for i in range(n):
            a=i*2*pi/n
            if part=='base' and material=='face': a -= .47*sin(a)
            p=(x+w*sin(a),y,z+d*cos(a))
            v.append(sculpt(*p,a) if sculpt else p)
            k=j*n+i; l=j*n+(i+1)%n
            if j: f.append((k-n,l-n,l,k))
    f.extend([tuple(range(n)),tuple(range(len(v)-n,len(v)))])
    make(part,material,v,f,bind,smooth)

def oval(part,mat,x,y,z,w,h,d,bind,n=10):
    rings(part,mat,[(y+h*sin(a),w*cos(a),d*cos(a),z,x) for a in (-1.39,-.74,0,.74,1.39)],bind,n)

def cord(part,mat,pts,bind,n=6):
    # Swept cross sections with parallel transported normals.
    v=[]; f=[]; axis=Vector((0,0,1))
    for i,(*p,r) in enumerate(pts):
        tangent=(Vector(pts[min(i+1,len(pts)-1)][:3])-Vector(pts[max(i-1,0)][:3])).normalized()
        if abs(tangent.dot(axis))>.99: axis=Vector((0,1,0))
        normal=tangent.cross(axis).normalized()
        axis=normal.cross(tangent).normalized()
        for j in range(n):
            a=j*2*pi/n
            v.append(Vector(p)+r*(normal*sin(a)+axis*cos(a)))
            k=i*n+j; l=i*n+(j+1)%n
            if i: f.append((k-n,k,l,l-n))
    f.extend([tuple(range(n)),tuple(range(len(v)-n,len(v)))])
    make(part,mat,v,f,bind)

def panel(part,mat,pts,bind):
    n=len(pts)
    back=[(x,y,z-4) for x,y,z in pts]
    make(part,mat,pts+back,[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],bind)

# A fitted shirt with folds at the waistband and an inset neckline.
def drape(x,y,z,a):
    # Diagonal tension folds under the arms, softer compression at the waist.
    waist=exp(-((y-84)/90)**2)
    underarm=exp(-((y-349)/94)**2)*abs(sin(a))**2
    depth=3.8*cos(10*a+y*.012)+waist*7*sin(y*.087+4*sin(a)) + underarm*6*cos(a*6+y*.07)
    return (x+sin(a)*depth,y+3*sin(a*5+y*.012)+5*waist*sin(3*a),z+cos(a)*depth)
def creases(x,y,z,a):
    fold=exp(-((y-176)/81)**2)+exp(-((y+29)/37)**2)
    raised=fold*(4.2*sin(y*.134+2.8*cos(a))+2.4*cos(4*a+y*.063))
    return (x+raised*sin(a),y+fold*5*cos(a*3+y*.01),z+raised*cos(a))
rings('base','shirt',[(-40,196,144),(-35,201,146),(-19,198,145),(7,193,140),
 (23,193,141),(37,190,138),(69,172,119),(93,173,122),(115,178,124),(133,172,121),(180,159,116),
 (231,154,114),(296,170,123),(336,181,129),(359,185,130),(382,191,134),(439,207,124),(476,229,104),
 (504,225,98),(530,183,87),(545,115,81),(562,79,73),(554,67,67)],trunk,24,drape,1)
rings('base','skin',[(510,77,78),(559,56,61),(592,47,55,4),(632,47,55,9),(678,74,77,9)],neck,16)
rings('knit','hem',[(539,112,96),(548,106,92),(561,87,84),(564,75,78),(562,68,70)],trunk,20)
# Separate underlayer, lapels, folded collar, stitched placket and buttons.
for s in sides:
    # Tailored back yoke and topstitch across the shoulder blade.
    cord('open','hem',[(0,441,-125,2),(s*61,442,-121,2),(s*115,447,-104,2),
        (s*148,455,-86,2),(s*167,468,-71,1.5)],trunk,5)
    panel('open','top',[(0,544,105),(s*61,544,93),(s*42,492,126),(s*24,440,140),
          (s*12,405,144),(0,368,144),(0,424,146)],trunk)
    panel('open','hem',[(s*69,562,67),(s*115,516,103),(s*102,449,132),
          (s*59,486,137),(s*45,534,117)],trunk)
    panel('open','hem',[(s*58,527,124),(s*71,492,133),(s*14,360,148),(s*3,338,141),(s*29,435,150)],trunk)
    cord('open','hem',[(s*5,349,142,3),(s*6,239,116,4),(s*6,121,124,4),(s*6,36,141,4),(s*5,-33,148,3)],trunk)
    cord('hood','hem',[(s*19,498,114,9),(s*97,548,80,31),(s*118,558,-6,41),
        (s*105,526,-106,54),(s*53,464,-136,62),(0,412,-129,42)],trunk,10)
    cord('hood','ivory',[(s*40,520,128,3),(s*33,440,139,3),(s*48,368,142,3)],trunk)
# Chest pocket shaped over the left half of the shirt.
panel('pocket','shirt',[(43,391,135),(139,395,96),(132,297,86),(90,275,111),(45,299,125)],trunk)
cord('pocket','hem',[(43,389,136,2.4),(89,390,126,2.4),(139,393,96,2.4)],trunk)
oval('pocket','button',90,373,125,4,4,2,trunk,7)
for y,z in [(278,131),(189,122),(97,130),(6,145)]:
    oval('open','button',6,y,z,5,5,3,trunk,6)
rings('base','denim',[(-91,140,86,-13),(-54,173,110,-6),(0,177,115),(80,162,98)],'hips',16,smooth=1)
for s in sides:
    side = '.L' if s==1 else '.R'
    def leg(x,y,z):
        if y>-135: return mix('hips','thigh'+side,(30-y)/165)
        return mix('thigh'+side,'calf'+side,(-y-396)/84)
    rings('base','denim',[(24,75,95,0,s*90),(-45,88,108,-2,s*91),
        (-117,89,111,7,s*96),(-197,85,101,11,s*98),(-322,72,81,10,s*95),
        (-388,68,74,7,s*92),(-415,73,75,8,s*92),(-433,67,73,5,s*92),
        (-452,69,67,1,s*92),(-475,64,61,-3,s*92),(-528,64,74,-11,s*92),
        (-578,65,75,-12,s*92),(-663,60,66,-9,s*92),(-782,51,57,-2,s*92),
        (-804,58,61,1,s*92),(-824,52,57,2,s*92),(-836,60,61,4,s*92),
        (-854,58,61,0,s*92),(-857,56,59,0,s*92)],leg,10,smooth=1)
    cord('base','stitch',[(s*x,y,1,1.4) for x,y in [(181,-82),(181,-196),(166,-342),(161,-434),(154,-532),(151,-668),(143,-783)]],leg,4)
    x=s*92
    foot='foot'+side
    rings('base','shoe',[(-925,57,133,55,x),(-903,59,136,55,x),(-881,56,126,46,x),
        (-867,55,91,18,x),(-830,52,60,-7,x),(-819,50,56,-7,x)],foot,14,smooth=1)
    rings('base','sole',[(-943,55,133,55,x),(-937,60,138,55,x),(-916,60,138,55,x),
        (-912,58,135,55,x)],foot,16)
    for i in range(3):
        cord('base','ivory',[(x-29,-861-10*i,86+18*i,2),(x,-855-10*i,90+18*i,3),(x+29,-861-10*i,86+18*i,2)],foot,5)
    def sleeve(x,y,z):
        if y>390: return mix('upper'+side,'spine',clamp((y-439)/90)*clamp((244-abs(x))/76))
        return mix('upper'+side,'forearm'+side,(228-y)/88)
    def wrist(x,y,z): return mix('forearm'+side,'hand'+side,(-58-y)/50)
    def palm(x,y,z): return mix('hand'+side,'fingers'+side,(-142-y)/34)
    x=s*196
    rings('base','shirt',[(528,25,53,0,x-s*31),(510,54,85,0,x-s*19),(479,73,97,0,x-s*5),
        (438,76,92,0,x),(357,66,76,0,x),(298,60,64,0,x),(243,62,61,0,x),
        (217,55,60,0,x),(189,60,65,-3,x),(171,55,59,-6,x),(152,60,61,1,x),
        (113,55,54,5,x),(102,49,51,5,x)],sleeve,14,creases,1)
    rings('rolled','hem',[(156,61,66,4,x),(141,62,67,4,x),(112,60,65,4,x),(92,55,62,4,x)],sleeve)
    rings('long','shirt',[(136,55,57,2,x),(85,56,58,1,x),(16,45,48,0,x),(-29,49,50,0,x),(-51,39,43,0,x)],sleeve,14,creases,1)
    rings('long','hem',[(-43,41,44,0,x),(-48,43,46,0,x),(-74,39,40,0,x),(-78,37,38,0,x)],sleeve,16)
    oval('long','button',x+s*39,-62,4,3,5,5,'forearm'+side,6)
    if s==1:
        rings('watch','frame',[(-34,32,37,0,x),(-55,31,36,0,x)],'forearm'+side,16)
        oval('watch','button',x+31,-44,0,5,19,19,'forearm'+side,12)
        oval('watch','eye',x+35,-44,0,3,16,16,'forearm'+side,12)
        cord('watch','ivory',[(x+38,-32,0,1),(x+38,-44,0,1),(x+38,-47,9,1)],'forearm'+side)
    # Ribbing and a turned edge on the rolled cotton sleeve.
    rings('rolled','shirt',[(136,62,68,4,x),(127,64,69,4,x),(118,62,68,4,x)],sleeve,14)
    rings('rolled','shirt',[(107,59,65,4,x),(101,60,64,4,x),(94,58,63,4,x)],sleeve,14)
    rings('base','skin',[(122,32,33,3,x),(94,43,46,4,x),(29,36,39,2,x),(-50,26,32,0,x),
        (-87,26,31,0,x),(-124,24,42,2,x),(-150,18,43,4,x),(-166,15,38,4,x)],wrist,10,smooth=1)
    for i,length in enumerate([56,70,79,71]):
        z=-25+i*19
        cord('base','skin',[(x,-147,z,11),(x,-170,z+2,10),(x-s*6,-170-length*.55,z+2,9),
             (x-s*15,-163-length,z+2,7),(x-s*18,-168-length,z+1,4)],palm,7)
    cord('base','skin',[(x-s*4,-105,22,16),(x-s*14,-132,43,14),(x-s*24,-160,53,11),(x-s*30,-175,49,7)],'hand'+side,8)

# Jaw, cheekbones, temples and occiput. Sculpt relief around paired eye
# sockets, brow, nose bridge, philtrum and lips in the front hemisphere.
def face(x,y,z,a):
    def bump(cx,cy,w,h): return exp(-((abs(x)-cx)/w)**2-((y-cy)/h)**2)
    relief=(3*bump(36,731,31,13)-7*bump(35,711,26,15)+4*bump(47,686,33,22)
        -1.8*bump(35,722,22,4)+1.6*bump(36,700,16,5)
        -1.2*bump(28+(670-y)*.32,657,4,14)-1.7*bump(31,652,4,5)
        +1.8*bump(46,675,24,17)-1.7*bump(62,657,17,22)
        +9*bump(0,700,12,29)+17*bump(0,678,12,12)+8*bump(13,676,8,7)
        -1.4*bump(0,667,12,6)+3*bump(6,653,24,9)+2*bump(0,644,20,6)
        -1*bump(0,637,20,6)+3*bump(0,622,32,13))
    return (x,y,z+relief*clamp(cos(a)*3))
rows=[(606,6,10,81),(608,21,25,72),(612,33,43,58),(619,45,55,48),(628,55,70,37),(643,68,89,22),
    (661,77,98,15),(681,84,106,9),(697,89,110,6),(712,90,112,4),
    (732,91,114,4),(754,92,115,4),(775,90,112,4),(794,85,104,3),(812,73,87,2),
    (828,54,68,0),(839,29,39,0),(843,9,13,0)]
surface=[]
for a,b in zip(rows,rows[1:]):
    cnt=7 if 626<=a[0]<732 else 3
    for i in range(cnt): surface.append(tuple(x+(y-x)*i/cnt for x,y in zip(a,b)))
rings('base','face',surface+[rows[-1]],head,72,face)
for s in sides:
    oval('base','skin',s*89,689,1,17,34,21,'head')
    oval('base','ear',s*99,690,10,9,20,12,'head')
    cord('base','skin',[(s*x,y,z,r) for x,y,z,r in [(94,664,12,3),(101,676,6,4),
        (102,695,-6,4),(99,710,0,5),(94,718,11,4),(89,711,18,3)]],'head')
    cord('jewelry','button',[(s*(96+8*sin(i*pi/8)),643+16*cos(i*pi/8),12+10*sin(i*pi/8),1.65)
        for i in range(17)],'head',6)
    # A shallow lower lid sits under the moving eye instead of a dark outline.
    cord('features','skin',[(s*17,711,110,.5),(s*26,707,111,1.35),(s*34,705,109,1.65),
        (s*45,707,103,1.3),(s*52,712,98,.6)],'lids',7)
    # Almond-shaped eye and eyelid roll, with all eye parts on the same
    # blink pivot. The outer canthus follows the curve of the temple.
    # Wrap the whites around the skull, with a shallow lower lid.
    cord('features','ivory',[(s*16,712,110,.5),(s*23,712,108,4.8),
        (s*34,712,104,7.5),(s*45,713,99,5.1),(s*53,714,95,.4)],'lids',12)
    oval('features','iris',s*34,712,110,8.3,7.1,2.8,'gaze',14)
    oval('features','eye',s*34,712,112,4.6,4.5,2,'gaze',12)
    oval('features','glint',s*34-2.7,714,114,1.36,1.29,1,'gaze',8)
    cord('features','lash',[(s*16,712,112,1),(s*23,717,114,1.8),(s*34,719,113,2),
        (s*45,718,106,1.7),(s*53,714,100,1.5),(s*56,714,97,.4)],'lids')
    cord('features','hair',[(s*16,735,122,1.6),(s*26,736,121,3.1),(s*40,737,114,3.3),
        (s*51,735,106,3),(s*60,730,94,.8)],'brow.L' if s>0 else 'brow.R',8)
    oval('features','nostril',s*10,672,129,3,1.35,1.9,'head',8)
    cord('glasses','frame',[(s*(37+28*cos(i*pi/10)),709+21*sin(i*pi/10),133-6*cos(i*pi/10),1.7)
        for i in range(21)],'head',6)
    cord('glasses','frame',[(s*65,715,127,2),(s*81,715,97,2),(s*96,714,8,2),(s*97,698,-6,2)],'head')
# Model the upper lip and lower lip separately around a hinged opening.
for shape,w in [('smile',26),('grin',29)]:
    cord(shape,'lip',[(-w,650,110,.8),(-15,651,116,2.2),(-7,652,118,2.8),
        (0,651,119,2.4),(7,652,118,2.8),(15,651,116,2.2),(w,650,110,.8)],mouth,9)
    cord(shape,'lip',[(-w,650,110,.8),(-15,647,116,2.1),(-8,646,118,3.2),
        (0,645,118,3.6),(8,646,118,3.2),(15,647,116,2.1),(w,650,110,.8)],mouth,9)
    cord(shape,'lash',[(-w,650,111,.6),(-16,649,118,1.3),(-8,649,120,1.7),
        (0,649,121,1.9),(8,649,120,1.7),(16,649,118,1.3),(w,650,111,.6)],mouth,8)
cord('grin','ivory',[(-22,650,115,.4),(-14,649,119,2),(0,648,121,3),(14,649,119,2),(22,650,115,.4)],mouth,9)
cord('glasses','frame',[(-10,713,138,2),(0,717,141,2),(10,713,138,2)],'head')
# Frame shapes, fringe, loose curls, side part, flowing hair and locs.
def squared(x): return (1 if x>0 else -1)*abs(x)**.58
for s in sides:
    cord('square','frame',[(s*(36+29*squared(cos(i*pi/12))),710+18*squared(sin(i*pi/12)),132-6*cos(i*pi/12),2.7)
        for i in range(25)],'head',6)
    cord('square','frame',[(s*65,718,126,3),(s*81,717,96,3),(s*95,714,10,3),(s*97,697,-6,2)],'head')
    for i in range(3):
        cord('tendrils','lock' if i==1 else 'hair',
             [(s*(82+i*4+6*sin(j*1.31+i)),783-j*20,63+8*sin(j*.8)-i*9,5.5-.44*j) for j in range(12)],'head')
cord('square','frame',[(-10,715,138,2.5),(0,718,141,3),(10,715,138,2.5)],'head')
for i in range(17):
    x=(i-8)*9.7
    z=124-x*x*.005
    cord('fringe','lock' if i%4==0 else 'hair',[(x*.5,826,57,8),(x*.78,804,z-12,14),
         (x*.92,776,z,12),(x,755,z+5,8),(x+6*sin(i),737+5*sin(i*4),z+5,1.4)],'head',7)
for i in range(12):
    j=i*3.2
    cord('part','lock' if i%4==2 else 'hair',[(51,801+j,70-j,9),(22,809+j,99-j,17),
         (-14,796+j,115-j,19),(-51,770+j,108-j,17),(-80,747+j,77-j,12),(-96,702+j,44-j,2)],'head',8)
    cord('part','hair',[(53,806+j,75-j,8),(74,785+j,86-j,13),(91,756+j,57-j,14),(96,714+j,38-j,2)],'head',7)
for i in range(20):
    a=.83+4.62*i/19
    for part in ['waves','locs']:
        length=29+4*cos(i*5) if part=='waves' else 34+5*sin(i*4)
        pts=[]
        for j in range(13):
            x=sin(a)*(72+min(j,4)*9+8*sin(j*1.24+i*.5)+max(j-7,0)*5)
            y=825-j*length
            z=cos(a)*(92+min(j,4)*10)+sin(i+j*1.1)*13+max(j-7,0)*7
            r=(22 if part=='waves' else 13)*min(1,(j+1)/3,(12.5-j)/3)
            pts.append((x,y,z,r))
        cord(part,'lock' if i%5==0 else 'hair',pts,'head',7)
        # Fine tapered strands cast a broken highlight along each larger wave.
        if part=='waves':
            cord(part,'lock' if i%3 else 'hair',[(x+sin(a)*r*.91+3*cos(k+i),y+3*sin(i),
                z+cos(a)*r*.91+3*sin(.7*k),max(.56,2.15-k*.12)) for k,(x,y,z,r) in enumerate(pts)],'head',5)
# Cheek-to-chin contour, with a split moustache.
for s in sides:
    cord('beard','hair',[(s*82,699,40,3),(s*77,672,49,6),(s*67,648,60,10),
         (s*54,632,72,10),(s*40,622,83,10),(s*22,614,96,10),(0,612,98,10)],head,9)
    cord('beard','hair',[(s*1,662,117,2),(s*11,662,117,3.4),(s*20,660,114,2.8),
         (s*28,656,110,1.7),(s*31,654,108,.6)],head,8)
def scalp(variant,lift):
    def hairline(x,y,z,a):
        q=(y-670)/180
        edge=clamp(cos(a)+.22)**2
        return (x,y+min(100,edge*78)*(1-q)**1.35+lift*q,z)
    rings(variant,'hair',[(660,69,87,-21),(678,85,99,-15),(705,95,110,-9),
        (741,100,118,-4),(787,98,122,0),(819,83,105,0),(841,57,77,0),(850,17,22,0)],
        'head',24,hairline,1)
scalp('crop',0)
scalp('volume',12)
# Tapered locks and highlights follow the hair profile.
for s in sides:
    for i in range(7):
        z=i*4
        pts=[(-s*18,806+i*3,86-z,6),(s*13,797+i*5,104-z,16),
             (s*43,783+i*5,111-z,18),(s*71,760+i*5,92-z,16),
             (s*83,740+i*5,67-z,11),(s*88,698+i*6,46-z,2)]
        cord('swept','lock' if i==2 else 'hair',pts,'head',9)
for i in range(36):
    a=i*2.39996
    r=sqrt((i+.5)/36)
    oval('fade','lock' if i%6==0 else 'hair',90*r*cos(a),844-64*r*r,111*r*sin(a),18,12,13,'head',6)
# Sweep fine overlapping sections away from an off-centre part, continuing
# down the occiput. Their tapered ends blend into the larger locks below.
for i in range(44):
    a=.74+i*4.82/43
    pts=[]
    for k,(y,w,d) in enumerate([(863,9,12),(863,29,41),(854,57,77),(837,76,96),
            (811,93,115),(785,101,126),(748,102,123),(702,94,114),(675,81,103)]):
        angle=a+.061*sin(k*.8+i*.42)
        # Shorter at the temples so nothing crosses the eye or the cheek.
        if k>5 and cos(a)>.45: break
        lift=2.8*cos(i*2.1+k*.66)
        pts.append(((w+lift)*sin(angle)+12*exp(-k*.7),y+lift,(d+lift)*cos(angle)-k,
                    [1,3.7,5.3,6.1,6.4,4.8,3.7,2,1][k]))
    cord('volume','lock' if i%5==2 else 'hair',pts,'head',5)
# Small overlapping spirals break up the outlines of textured hair.
def curl(part,x,y,z,r,i):
    pts=[]
    for step in range(9):
        a=step*.84+i
        pts.append((x+r*cos(a)*.43, y+r*(1-step*.29), z+r*sin(a)*.53,
                    r*(.91-.28*(step/8)**3)))
    cord(part,'lock' if i%5==1 else 'hair',pts,'head',6)
for i in range(22):
    a=1.08+i*.193
    for j in range(4):
        curl('coils',(109+12*sin(i*5+j))*sin(a),788-46*j+13*sin(i*5+j),
             127*cos(a)+7*j,17+4*cos(i*j),i*4+j)
for i in range(62):
    a=i*2.39996
    r=sqrt((i+.5)/62)
    x=99*cos(a)*r; z=121*sin(a)*r
    y=854-73*r*r+12*sin(i*13)
    curl('curls',x,y,z,17+4*sin(i*8),i)
for i in range(28):
    a=.85+4.58*i/27
    x=sin(a); z=cos(a)
    pts=[(x*(w+8*sin(j*1.3+i*.7)),y+sin(i*9)*7,z*(w+16)+4*cos(j-i)+shift, r)
         for j,(w,y,shift,r) in enumerate([(65,816,0,9),(88,786,0,19),(95,742,1,20),(98,698,1,21),
             (101,655,4,23),(111,612,2,21),(121,569,12,16),(129,525,23,11),(136,493,37,1)])]
    cord('longHair','lock' if i%7==1 else 'hair',pts,'head',8)
    cord('longHair','lock',[(px+x*r*.95,py+sin(k+i)*4,pz+z*r*.95,2.2-.21*k)
        for k,(px,py,pz,r) in enumerate(pts)],'head',5)
    cord('bob','lock' if i%7==1 else 'hair',pts[:5]+[(x*94,592+sin(i)*9,z*96,6)],'head',8)
for i in range(16):
    a=i*pi/8
    cord('bun','lock' if i%6==1 else 'hair',[(56*cos(a),814,-60+47*sin(a),13),
         (68*cos(a),857,-51+59*sin(a),17),(44*cos(a+.7),898,-51+42*sin(a+.7),16),(0,911,-51,8)],'head',8)
rings('cap','shirt',[(749,107,125),(774,109,127),(824,90,104),(853,41,51),(857,6,9)],'head',20)
rings('cap','ivory',[(746,110,127),(776,111,129)],'head',20)

# Export one compact stream per interchangeable part. Normals are rebuilt
# after fitting individual skulls and frames in the game.
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
parts={}
for part,material,obj in objects:
    geo=obj.evaluated_get(deps).data
    geo.calc_loop_triangles()
    verts,indices=parts.setdefault(part,(bytearray(),bytearray()))
    offset=len(verts)//10
    for vert in geo.vertices:
        x,z,y=vert.co
        links=sorted([(g.weight,list(bones).index(obj.vertex_groups[g.group].name)) for g in vert.groups],reverse=True)
        w,a=links[0]
        v,b=links[1] if len(links)>1 else (0,a)
        verts.extend(struct.pack('<hhhBBBB',round(x*4000),round(y*4000),round(-z*4000),
            a,b,round(255*v/(w+v)),list(colors).index(material)))
    for tri in geo.loop_triangles:
        indices.extend(struct.pack('<HHH',*(i+offset for i in tri.vertices)))
    deform=obj.modifiers.new("Office rig","ARMATURE")
    deform.object=rig
    obj.parent=rig
rig.location.z=.943
rig.hide_render=True
for col in bpy.data.collections:
    if col.name not in ('base','open','rolled','volume','swept','bun','glasses','features','smile'):
        col.hide_viewport=col.hide_render=True
# Open directly on the clothed figure in a material-colored studio view.
rig.hide_set(True)
bpy.context.view_layer.objects.active = None
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type != 'VIEW_3D': continue
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.shading.color_type='MATERIAL'
        space.shading.show_cavity=True
        space.region_3d.view_location=(0,0,.94)
        space.region_3d.view_distance=3.1
        space.region_3d.view_rotation=Vector((-.28,1,-.09)).to_track_quat('-Z','Y')
scene.render.engine='BLENDER_EEVEE_NEXT'
scene.render.film_transparent=True
scene.render.resolution_x=900
scene.render.resolution_y=1200
scene.render.resolution_percentage=100
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art'/'employees.blend'),compress=True)
def packed(data):
    # Raw DEFLATE, read by the small inflater bundled with Three.js.
    compressor=zlib.compressobj(9,wbits=-15)
    return base64.b64encode(compressor.compress(data)+compressor.flush()).decode()
def encode(vertices,indices):
    # Group the same byte of each vertex together. Adjacent triangle indices
    # usually differ by just a few vertices, so encode their signed deltas.
    columns=b''.join(vertices[i::10] for i in range(10))
    prev=0
    deltas=bytearray()
    for (idx,) in struct.iter_unpack('<H',indices):
        deltas.extend(struct.pack('<H',(idx-prev)&65535))
        prev=idx
    return [packed(columns),packed(deltas)]
encoded={k:encode(*streams) for k,streams in parts.items()}
(ROOT/'src/scene/employeeMesh.json').write_text(json.dumps({'bones':bones,'materials':list(colors),'parts':encoded},indent=1)+'\n')
print({part:len(v)//10 for part,(v,_) in parts.items()})
