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
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform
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
    bones['cheek'+suffix] = ('head',s*43,682,97)
    bones['temple'+suffix] = ('head',s*83,752,43)
    bones['brow'+suffix] = ('head',s*36,735,115)
    bones['corner'+suffix] = ('head',s*27,651,114)
    bones['upper'+suffix] = ('spine',s*196,485,0)
    bones['forearm'+suffix] = ('upper'+suffix,s*196,181,0)
    bones['hand'+suffix] = ('forearm'+suffix,s*196,-84,0)
    bones['fingers'+suffix] = ('hand'+suffix,s*196,-159,4)
    bones['thumb'+suffix]=('hand'+suffix,s*191,-111,28)
    for i,length in enumerate([56,70,79,71]):
        bones['digit'+str(i)+suffix]=('fingers'+suffix,s*196,-163,-23+i*19)
        bones['tip'+str(i)+suffix]=('digit'+str(i)+suffix,s*195,-163-length*.49,-23+i*19)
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

colors = dict(nail='ecbca9',cornea='584535',crease='974938',mouth='481d1e',lowerLip='ab584a',brow='40251d',rib='772d40',seam='864653',skin='c58260',face='c58260',ear='9b5143',nostril='60352a',lip='8a443e',eye='36291e', iris='553024',glint='fffaf2',lash='38232a',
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
    side='.L' if x>0 else '.R'
    if y>721 and y<755 and z>45:
        # Bind the brow pigment and the underlying skin to the same
        # expression as the hairs. Fade out above the orbital ridge.
        w=clamp((y-721)/8)*clamp((755-y)/14)*clamp((abs(x)-4)/10)*clamp((72-abs(x))/13)
        return mix('head','brow'+side,w)
    if 665<y<712 and z>39:
        return mix('head','cheek'+side,exp(-((abs(x)-44)/25)**2-((y-686)/17)**2)
                   *clamp((y-665)/13)*clamp((712-y)/14)*clamp((z-39)/26))
    if 632<y<=665 and z>75:
        return mix('head','corner'+side,.77*exp(-((abs(x)-29)/16)**2-((y-650)/14)**2)
                   *clamp((y-632)/10)*clamp((665-y)/9)*clamp((z-75)/19))
    return mix('head','jaw',clamp((650-y)/27)*clamp((z-29)/56))
def neck(x,y,z): return mix('spine','neck',(y-524)/65) if y<590 else mix('neck','head',(y-590)/64)
def loose(x,y,z):
    return mix('head','temple.L' if x>0 else 'temple.R',clamp((766-y)/126))

def hanging(x,y,z):
    # The roots follow the skull. Only the loose lengths near the ears
    # lag a nod or glance, leaving the back and the parting stable.
    t=clamp((750-y)/165)
    return mix('head','temple.L' if x>0 else 'temple.R',
               .46*t*t*(3-2*t)*clamp((abs(x)-45)/40)*clamp((z+62)/85))

objects=[]
def make(part, material, vertices, faces, bind, smooth=0, *, open_patch=False):
    mesh = bpy.data.meshes.new(part+' '+material)
    mesh.from_pydata([blender(p) for p in vertices],[],faces)
    mesh.materials.append(mats[material])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    # Blender cannot infer the outside of an open sheet. Its volume
    # heuristic reverses both upper lids. Retain the explicit winding
    # of every facial patch so it survives front-face culling in WebGL.
    if not open_patch:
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

def rings(part,material,rows,bind,n=12,sculpt=None,smooth=0,*,horseshoe=False):
    # Rows: height, half width, half depth, center depth, center X
    v=[]; f=[]
    for j,row in enumerate(rows):
        y,w,d,z,x=(list(row)+[0,0])[:5]
        for i in range(n):
            a=i*2*pi/n
            if part=='base' and material=='face': a -= .54*sin(a)
            p=(x+w*sin(a),y,z+d*cos(a))
            v.append(sculpt(*p,a) if sculpt else p)
            k=j*n+i; l=j*n+(i+1)%n
            if j: f.append((k-n,l-n,l,k))
    if horseshoe:
        # Connect inside to outside along the actual curve of the ends.
        # One large cap across a concave ring can cut through the collar.
        for first in (0,len(v)-n):
            for i in range(n//2):
                strip=(i,i+1,n-i-1,(-i)%n)
                f.append(tuple(dict.fromkeys(first+k for k in strip)))
    else:
        f.extend([tuple(range(n)),tuple(range(len(v)-n,len(v)))])
    make(part,material,v,f,bind,smooth)

def oval(part,mat,x,y,z,w,h,d,bind,n=10):
    rings(part,mat,[(y+h*sin(a),w*cos(a),d*cos(a),z,x) for a in (-1.39,-.74,0,.74,1.39)],bind,n)

def cord(part,mat,pts,bind,n=6):
    # Interpolate the silhouette along longer locks. Taper the ends and
    # vary diameter to avoid abrupt angular kinks in profile.
    if mat in ('hair','lock') and part not in ('fade','volume','coils','curls','beard','wisps'):
        path=[]
        for i in range(len(pts)-1):
            a,b,c,d=pts[max(i-1,0)],pts[i],pts[i+1],pts[min(i+2,len(pts)-1)]
            path.extend([b,tuple((9*(u+v)-p-q)/16 for p,u,v,q in zip(a,b,c,d))])
        pts=path+[pts[-1]]
    # Round the path of each lock before constructing its cross section.
    # Reuse the existing samples through shallow bends. Only subdivide
    # sharp turns that would otherwise leave a visible corner in profile.
    if mat in ('hair','lock') and part not in ('beard','fade','locs'):
        path=[pts[0]]
        for a,b,c in zip(pts,pts[1:],pts[2:]):
            def rounded(f):
                return tuple((.18-f)*p+.64*q+(.18+f)*r for p,q,r in zip(a,b,c))
            d1=Vector(b[:3])-Vector(a[:3])
            d2=Vector(c[:3])-Vector(b[:3])
            if d1.length>5 and d2.length>5 and d1.dot(d2)<.69*d1.length*d2.length:
                path.extend((rounded(-.147),rounded(.147)))
            else:
                path.append(rounded(0))
        pts=path+[pts[-1]]
    # Use the solid groom underneath for coverage. Keep the individual
    # hairs narrow, including along the silhouette. A triangular filament
    # holds the same guide direction with fewer packed vertices.
    hair=mat in ('hair','lock') and part not in ('beard','locs')
    if hair:
        n=3
        limit=1.32 if part in ('fade','swept','part','bun') else 1.64
        # A triangular cross section with radius just over the 0.25 mm
        # packing step keeps its three vertices distinct after rounding.
        pts=[(x,y,z,max(.251,r/(1+(r/limit)**2)**.5)) for x,y,z,r in pts]
    # Swept cross sections with parallel transported normals.
    v=[]; f=[]; axis=Vector((0,0,1))
    for i,(*p,r) in enumerate(pts):
        tangent=(Vector(pts[min(i+1,len(pts)-1)][:3])-Vector(pts[max(i-1,0)][:3])).normalized()
        if abs(tangent.dot(axis))>.99: axis=Vector((0,1,0))
        normal=tangent.cross(axis).normalized()
        axis=normal.cross(tangent).normalized()
        for j in range(n):
            a=j*2*pi/n
            radius=normal*sin(a)+axis*cos(a)
            v.append(Vector(p)+r*radius)
            k=i*n+j; l=i*n+(j+1)%n
            if i: f.append((k-n,k,l,l-n))
    f.extend([tuple(range(n)),tuple(range(len(v)-n,len(v)))])
    make(part,mat,v,f,bind)
    if mat in ('hair','lock') and part!='beard':
        objects[-1][2]['strand_sides']=n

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
def throat(x,y,z,a):
    # Paired muscles sweep from behind the ear to the sternum. Ease
    # their lower ends into the clavicles and the curve of the collar.
    band=.31+1.2*clamp((y-531)/120)
    relief=6.3*exp(-((min(a,2*pi-a)-band)/.202)**2-((y-586)/63)**2)
    notch=4.3*exp(-(x/16)**2-((y-547)/18)**2)
    return (x+sin(a)*relief,y,z+cos(a)*relief+
            (5.3*exp(-(x/12)**2-((y-582)/12)**2)-notch)*clamp(cos(a)))
rings('base','skin',[(510,78,78),(538,69,67),(553,65,62),(568,62,60,2),
    (584,59,58,3),(598,58,57,4),(614,58,57,6),(632,60,59,8),(651,65,65,9),
    (678,73,77,9)],neck,44,throat,1)
# Ribbed crew collar rolls towards the neck. Layered front and back arcs
# follow a lower neckline in front and sit inside the shoulder yoke.
def crew(x,y,z,a):
    return x,y-23*max(0,cos(a))**2,z+8*max(0,cos(a))
rings('knit','rib',[(535,115,92),(540,111,94),(552,99,90),(568,84,82),(570,75,78),
    (564,70,67),(550,67,65)],trunk,32,crew,1)
rings('knit','rib',[(-40,201,149),(-36,202,151),(-17,200,149),(0,198,148),(4,197,146)],trunk,32)
def undershirt(x,y,z,a):
    # The undershirt turns down inside the folded collar. Cover the
    # corners of the flat front piece even when seen at an oblique angle.
    return x,y-19*max(0,cos(a))**2-10*sin(a)**2,z+9*max(0,cos(a))
rings('open','top',[(512,95,96),(527,93,100),(543,83,96),(551,74,87),
    (547,66,74),(536,62,63)],trunk,32,undershirt,1)
def collar_drop(x,y,z,a):
    return x,y-68*max(0,cos(a))**2,z
rings('open','shirt',[(526,92,89,-10),(554,96,85,-6),(574,92,83,-4),
    (578,85,76,-3),(572,77,70,-4),(548,78,67,-5)],trunk,32,collar_drop,1)

# Separate underlayer, lapels, folded collar, stitched placket and buttons.
for s in sides:
    # Tailored back yoke and topstitch across the shoulder blade.
    cord('open','hem',[(0,441,-125,2),(s*61,442,-121,2),(s*115,447,-104,2),
        (s*148,455,-86,2),(s*167,468,-71,1.5)],trunk,5)
    panel('open','top',[(0,523,105),(s*32,524,99),(s*58,525,86),(s*34,441,145),
          (s*12,401,145),(0,369,149),(0,424,147)],trunk)
    cord('open','top',[(0,527,109,4),(s*24,528,103,4),(s*36,529,96,3),
        (s*47,529,86,2),(s*52,527,78,.8)],trunk)
    collar=[(s*65,573,41),(s*100,549,67),(s*117,517,102),
          (s*106,460,139),(s*67,497,142),(s*45,531,128),(s*50,562,90)]
    panel('open','shirt',collar,trunk)
    cord('open','seam',[(s*97,543,72,1.3),(s*112,517,105,1.5),(s*104,467,138,1.6),
          (s*70,499,144,1.6),(s*50,531,132,1.2)],trunk)
    cord('open','seam',[(s*48,526,133,1.6),(s*47,482,142,1.7),
          (s*24,422,151,1.6),(s*9,355,150,1.6)],trunk)
    panel('open','hem',[(s*58,527,124),(s*71,492,133),(s*14,360,148),(s*3,338,141),(s*29,435,150)],trunk)
    cord('open','hem',[(s*5,349,142,3),(s*6,239,116,4),(s*6,121,124,4),(s*6,36,141,4),(s*5,-33,148,3)],trunk)
    cord('hood','hem',[(s*19,498,114,9),(s*97,548,80,31),(s*118,558,-6,41),
        (s*105,526,-106,54),(s*53,464,-136,62),(0,412,-129,42)],trunk,10)
    tip=351+17*s
    oval('hood','button',s*41,510,124,7,7,3,trunk,10)
    cord('hood','ivory',[(s*41,510,128,3),(s*33,440,146,3),(s*46,tip,147,3)],trunk)
    cord('hood','button',[(s*46,tip+11,147,3.7),(s*47,tip-7,147,3.6)],trunk,8)
    panel('hood','shirt',[(0,203,133),(s*77,202,117),(s*141,96,89),(s*132,29,124),(0,29,156)],trunk)
    cord('hood','hem',[(s*77,202,119,4),(s*91,162,112,5),(s*139,96,93,4)],trunk)
    cord('hood','seam',[(0,199,136,1.6),(s*77,198,120,1.7)],trunk)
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
    def wrist(x,y,z): return mix('forearm'+side,'hand'+side,(-53-y)/62)
    def palm(x,y,z): return mix('hand'+side,'fingers'+side,(-142-y)/34)
    x=s*196
    rings('base','shirt',[(528,25,53,0,x-s*31),(510,54,85,0,x-s*19),(479,73,97,0,x-s*5),
        (438,76,92,0,x),(357,66,76,0,x),(298,60,64,0,x),(243,62,61,0,x),
        (217,55,60,0,x),(189,60,65,-3,x),(171,55,59,-6,x),(152,60,61,1,x),
        (113,55,54,5,x),(102,49,51,5,x)],sleeve,14,creases,1)
    rings('rolled','hem',[(156,61,66,4,x),(141,62,67,4,x),(112,60,65,4,x),(92,55,62,4,x)],sleeve)
    rings('long','shirt',[(136,55,57,2,x),(85,56,58,1,x),(16,45,48,0,x),(-29,49,50,0,x),(-51,39,43,0,x)],sleeve,14,creases,1)
    rings('long','rib',[(-43,41,44,0,x),(-48,43,46,0,x),(-74,39,40,0,x),(-78,37,38,0,x)],sleeve,16)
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
        (-87,28,33,0,x),(-115,26,42,2,x),(-138,23,46,6,x),(-153,18,44,4,x),(-167,14,37,4,x)],wrist,10,smooth=1)
    for i,length in enumerate([56,70,79,71]):
        # The knuckle and middle joint articulate separately. The pads and
        # nails stay attached to the distal section throughout a keystroke.
        z=-23+i*19
        base,tip='digit'+str(i)+side,'tip'+str(i)+side
        joint=-163-length*.49
        def digit(x,y,z):
            if y>-161: return palm(x,y,z)
            if y>-181:return mix('fingers'+side,base,(-161-y)/13)
            return mix(base,tip,(joint+8-y)/15)
        end=-163-length
        cord('base','skin',[(x,-149,z,11),(x,-163,z,9.8),(x,-176,z,9.3),
             (x-s,joint,z,9),(x-s*2,joint-7,z,8.4),(x-s*3,end+12,z,7.8),
             (x-s*4,end+6,z,7.7),(x-s*5,end+2,z,6.2),(x-s*5,end,z,3.4)],digit,8)
        oval('base','nail',x+s*3.9,end+9,z,1.1,6,5.3,tip,7)
    def thumb(x,y,z): return mix('hand'+side,'thumb'+side,(-103-y)/23)
    oval('base','skin',x-s*10,-129,28,18,28,17,'hand'+side,10)
    cord('base','skin',[(x-s*3,-103,17,15),(x-s*8,-116,28,18),(x-s*11,-126,35,17),(x-s*17,-137,43,14),
        (x-s*22,-154,49,11),(x-s*25,-166,51,10),(x-s*26,-173,51,6)],thumb,9)
    oval('base','nail',x-s*24,-161,60,6,8,1.8,'thumb'+side,8)

# Jaw, cheekbones, temples and occiput. Sculpt relief around paired eye
# sockets, brow, nose bridge, philtrum and lips in the front hemisphere.
def face(x,y,z,a):
    def bump(cx,cy,w,h): return exp(-((abs(x)-cx)/w)**2-((y-cy)/h)**2)
    # Sum overlapping volumes at the midline. Mirroring a single off-axis
    # Gaussian there would leave a sharp groove down the nose and chin.
    def pair(cx,cy,w,h):
        return sum(exp(-((x-i*cx)/w)**2-((y-cy)/h)**2) for i in sides)
    relief=(
        # The lateral orbital rim turns back towards the temple. The tear
        # trough runs diagonally into the cheek below the inner canthus.
        3.9*pair(31,731,29,14)-6.9*pair(35,712,25,14)-2*bump(69,726,14,24)
        -1.1*bump(35,722,19,4)+1.0*bump(37,702,17,6.2)
        -.74*bump(27,697-.39*(abs(x)-27),16,5.6)
        +5.7*bump(52,692,23,17)+3.4*bump(41,678,23,21)
        -1.1*bump(63,663,15,19)+1.8*bump(52,643,22,21)
        -1.1*bump(22+.53*(672-y),662,5.3,13)-1.35*bump(31,650,5.5,6)
        # Dorsum, paired domes, alar wings and columella. The underside
        # turns back sharply enough to shelter the nostril openings.
        +9.5*bump(0,696,13.4,25)+1.4*bump(0,708,8.7,21)
        +8.3*pair(4,679,12.1,10.9)+6.1*bump(14.9,676,7.1,7.4)
        +4.1*bump(0,670,5.9,6.6)-2.1*bump(10,670.5,5.5,3.9)
        -1.64*bump(21.5,675,3.6,7)-1.11*bump(0,665,14,4.4)
        # Philtral columns, rounded muzzle, labiomental fold and chin pad.
        +1.25*pair(5.4,660,3.8,6.7)+3.4*bump(0,653,26,10)
        +2.2*bump(0,644,19,6)-1.25*bump(0,636,19,5)+5.1*bump(0,624,32,15))
    return (x,y,z+relief*clamp(cos(a)*3))
rows=[(605,5,8,76),(607,20,21,70),(611,34,35,62),(619,49,52,51),(628,62,66,41),(643,74,83,28),
    (661,82,96,17),(681,87,105,10),(697,89,110,6),(712,90,112,4),
    (732,91,114,4),(754,92,115,4),(775,90,112,4),(794,85,104,3),(812,73,87,2),
    (828,54,68,0),(839,29,39,0),(843,9,13,0)]
def section(y):
    # Continuous slopes between sparse sections prevent horizontal bands
    # across the cheeks and chin under a moving light.
    i=next(k for k,r in enumerate(rows) if r[0]>=y)
    i=max(i,1)
    a,b=rows[i-1:i+1]
    lo,hi=rows[max(0,i-2)],rows[min(len(rows)-1,i+1)]
    span=b[0]-a[0]
    u=(y-a[0])/span
    def value(j):
        m0=(b[j]-lo[j])/(b[0]-lo[0])
        m1=(hi[j]-a[j])/(hi[0]-a[0])
        return a[j]+(b[j]-a[j])*u*u*(3-2*u)+span*u*(1-u)*((1-u)*m0-u*m1)
    return (y,value(1),value(2),value(3))
surface=[]
for a,b in zip(rows,rows[1:]):
    cnt=14 if a[0]==661 else 10 if 626<=a[0]<732 else 4
    for i in range(cnt): surface.append(section(a[0]+(b[0]-a[0])*i/cnt))
rings('base','face',surface+[rows[-1]],head,94,face)

def skin_depth(x,y):
    # Interpolate the same skull cross-section used by the cheek and nose.
    _,w,d,z=section(y)
    return face(x,y,z+d*sqrt(max(0,1-(x/w)**2)),0)[2]

def patch(part,material,n,m,point,bind):
    # Parameterised open surface with consistent forward winding.
    verts=[point(i/n,j/m) for j in range(m+1) for i in range(n+1)]
    faces=[]
    for j in range(m):
        for i in range(n):
            a=i+j*(n+1)
            face=(a,a+1,a+n+2,a+n+1)
            faces.append(face if verts[1][0]>verts[0][0] else face[::-1])
    make(part,material,verts,faces,bind,open_patch=True)
    if part=='features' and material in ('cornea','skin'):
        # Preserve the exact vertical edge distance on both the opening
        # and articulated lids. X is read from the fitted arch in the game.
        region='cornea' if material=='cornea' else ('upper' if upper else 'lower')
        obj=objects[-1][2]
        obj['orbital_patch']=region
        obj['grid_size']=[n+1,m+1]

for s in sides:
    # Cup the pinna slightly towards the face. Trace the outer helix
    # around an inset bowl and let the lower edge taper into the lobe.
    ear=[]; faces=[]
    n=20
    for j,(radius,out) in enumerate([(.09,81),(.71,82),(1,88),(1.01,96),(.92,102),
            (.81,103),(.71,97),(.49,95),(.35,91),(.08,90)]):
        for i in range(n):
            a=2*pi*i/n
            y=688+radius*(33*cos(a)-2*sin(a))
            z=4+radius*(18*sin(a)*(1+.21*cos(a))-6*cos(a))
            x=out-.27*z+.068*(y-688)+3*exp(-((y-663)/8)**2)
            ear.append((s*x,y,z))
            k=j*n+i; l=j*n+(i+1)%n
            if j: faces.append((k-n,k,l,l-n))
    faces.extend([tuple(range(n)),tuple(range(len(ear)-n,len(ear)))])
    make('base','skin',ear,faces,'head',1)
    oval('base','ear',s*92,686,6,3,9,6,'head',10)
    cord('base','skin',[(s*x,y,z,r) for x,y,z,r in [(95,671,8,2),(99,679,1,3),
        (102,691,-5,2.5),(102,702,-6,2.2),(99,708,-2,1.1)]],'head',7)
    cord('base','skin',[(s*x,y,z,r) for x,y,z,r in [(102,692,-5,2.3),
        (100,699,2,2.1),(96,702,11,1.2)]],'head',6)
    oval('base','skin',s*96,683,15,4,6,4,'head',8)
    cord('jewelry','button',[(s*(96+8*sin(i*pi/8)),643+16*cos(i*pi/8),12+10*sin(i*pi/8),1.65)
        for i in range(17)],'head',6)
    # Cluster samples at the canthi so the upper and lower margins turn
    # into one another smoothly. Keep the visual axis almost forward even
    # as the lateral orbit recedes towards the side of the face.
    def orbit_span(u):
        return sin((u-.5)*.84*pi)/sin(.42*pi)
    def orbit(u,v):
        q=orbit_span(u)
        x=s*(35+16.25*q)
        # Upper arch near the nose, lower arch toward the temple. The
        # lower margin rolls back up to meet the tear duct at a shallow
        # angle. Keep the iris center and both canthi in the fitted frame.
        opening=(1-q*q)**.67
        top=5.64*opening*(1-.17*q-.035*q*q)
        bottom=4.89*opening*(1+.12*q-.21*q*q)
        y=711.625+1.16*q-.29*exp(-((q+.79)/.14)**2)+top*v-bottom*(1-v)
        # The exposed sclera tucks into the socket at either end. A second,
        # smaller convexity over the iris catches the window reflection.
        dome=skin_depth(x,712)-.34+5.96*(1-q*q)**.68-.024*(y-712)**2
        cornea=(.97+5.56*q)*exp(-((q/.61)**2+((y-712)/8.8)**2))
        return x,y,dome+cornea-.83*max(0,q)**6
    patch('features','cornea',28,10,orbit,'lids')
    def canthus(u,v):
        # Round the exposed end of the tear duct into the wet margin.
        x,y,z=orbit(u*(.132+.055*sin(pi*v)-.032*v),v)
        return x,y,z+.21+.46*sin(pi*u)*sin(pi*v)
    patch('features','crease',6,5,canthus,'lids')
    for upper in [0,1]:
        # Store the actual row weights while shaping the lid. The rows
        # fan out over the orbital rim, so x alone cannot recover them.
        attachments={}
        def lid(u,v):
            q=orbit_span(u)
            h=v if upper else 1-v
            x,y,z=orbit(u,upper)
            relief=z-skin_depth(x,y)
            x+=s*q*h*(4.7+1.3*q)
            y+=(1 if upper else -1)*h*(4.7+(6.6 if upper else 4.4)*(1-q*q))
            # A rounded tarsal plate dips into the upper lid crease. Fade
            # both the depth and slope into the skull at the periphery.
            if upper:
                roll=1.12*(h/.16)*exp(1-h/.16)
                fold=.91*exp(-((h-.46-.052*q)/.107)**2)
            else:
                # Show the thickness of the wet margin, then round into
                # the softer pad beneath the lashes and the orbital fold.
                roll=.81*(h/.1)*exp(1-h/.1)+.32*sin(pi*h)*exp(-((h-.35)/.19)**2)
                fold=.27*exp(-((h-.56+.038*q)/.14)**2)
            root=h*h*(3-2*h)
            edge=sin(pi*h)**.24
            z=skin_depth(x,y)+relief*(1-root)**1.4-.11*root+(roll-fold*clamp(relief/3.5)*edge)*(1-q*q)
            # When blinking, keep the lash edge on the globe and let the
            # upper fold unfold while its root stays beneath the brow.
            attachments[x,y,z]=mix('lids','head',root**(1.17 if upper else .9))
            return x,y,z
        def lid_bind(x,y,z):
            return attachments[x,y,z]
        patch('features','skin',28,12,lid,lid_bind)
    def lash_root(u):
        x,y,z=orbit(u,1)
        return x,y+.24,z+.29,.084+(.32+.38*u)*sin(pi*u)**1.27
    cord('features','lash',[lash_root(i/28) for i in range(29)],'lids',6)
    cord('features','crease',[(*orbit(i/28,0),.085+.092*sin(pi*i/28)) for i in range(29)],'lids',5)
    # Small, uneven fans of hair swept outwards. The tips curve up from
    # the roots, casting a narrow broken shadow over the eye.
    for i in range(32):
        u=.176+.0237*i+.007*sin(1.83*i+s)
        x,y,z,r=lash_root(u)
        length=(2.32+1.63*sin(pi*u)+.6*sin(2.4*i))*(.42+.64*u)
        sweep=.24+1.93*u+.47*sin(i*1.64)
        cord('features','lash',[(x,y,z,.17),(x+s*.36*sweep,y+.08,z+length*.56,.14),
            (x+s*sweep,y+length*(.35+.13*cos(2.4*i)),z+length,.064)],'lids',4)
    # Graduated brow hair follows the ridge, including the softer inner edge.
    def arch(u):
        x=s*(15+46*u)
        y=731+4.2*sin(pi*u*.95)-4*u**4
        return x,y,skin_depth(x,y)
    brow='brow.L' if s>0 else 'brow.R'
    # Stagger two layers lying along the brow instead of standing
    # vertically. The broader pigmentation comes from the portrait.
    for i in range(57):
        u=(i+.33*sin(i*1.56+.4*s)+.19)/57
        x,y,z=arch(u)
        h=sin(pi*u)**.54
        dy=(.69+2.28*h)*sin(i*2.39996+.42*s)
        tx,ty,tz=arch(min(1,u+.031+.097*u+.023*sin(2.6*i)))
        lift=(1-u)*(2.56+.57*sin(i*1.79))+.55*sin(i*2.4)
        cord('features','brow',[(x,y+dy-lift*.66,z+.08,.092),
            ((x+tx)*.5,(y+ty)*.5+dy,(z+tz)*.5+.69,.094+.034*h),
            (tx,ty+dy*.73+lift*.6,tz+.36,.054)],brow,4)
    def nostril(u,v):
        x=s*(4.45+11.5*u)
        rim=sin(pi*u)**.58
        y=670.49-1.09*u+rim*(-1.85+4.72*v+.74*cos(3*u))
        return x,y,skin_depth(x,y)+.68
    patch('features','nostril',12,5,nostril,head)
    # Slightly flattened upper rims, raised outside corners, hinges
    # and separate curved arms. Thin wire reads best at a glancing angle.
    def rim(a):
        u,v=cos(a),sin(a)
        return (s*(38.3+(30.5+1.37*v)*u),707.8+21.9*v+1.51*u-2.4*max(0,v)**4,
                132-6.4*u-1.1*u*u,.86+.22*v)
    cord('glasses','frame',[rim(i*pi/24) for i in range(49)],'head',6)
    cord('glasses','frame',[(s*68,715,125,1.7),(s*72,715,124,1.86),(s*78,715,107,1.24),
        (s*94,716,31,1.23),(s*96,713,9,1.67),(s*97,698,-6,1.87)],'head')
    oval('glasses','button',s*71,715,125,1.15,1.21,1.1,'head',6)
# Give the lips and the inner mouth identical boundaries and bone weights.
# A single strip between the two wet edges stretches open with the jaw.
# Using a fixed height to switch bones would split the curved lip line.
for shape,w in [('smile',29.5),('grin',31)]:
    def seam(x):
        return (649-.54*exp(-(x/4.5)**2)+.41*exp(-((abs(x)-7)/4.6)**2)
            -.36*exp(-((abs(x)-16)/6.8)**2)+.35*(x/w)**4)
    def lip_bind(x,y,z):
        corner='corner.L' if x>0 else 'corner.R'
        u=clamp(abs(x)/w)**1.33
        return mix('lip' if y>=seam(x) else 'jaw',corner,u*u*(3-2*u))
    def lips(u,v):
        x=w*(2*u-1)
        span=(1-(x/w)**2)**.82
        y=seam(x)+(v-.5)*span*(.74+.22*exp(-(x/12)**2))
        return x,y,skin_depth(x,seam(x))+.62+2.05*span
    def vermilion(u,v):
        x,y,z=lips(u,upper)
        span=(1-(x/w)**2)**.78
        h=v if upper else 1-v
        bow=exp(-((abs(x)-7)/5.4)**2)
        center=exp(-(x/6.4)**2)
        dy=5.65+1.05*bow-.56*center if upper else -7.28-.52*center
        y+=dy*h*span
        roll=.96+.26*center if upper else 1.39-.19*center
        depth=z*(1-h*h)+(skin_depth(x,y)-1.13)*h*h
        return x,y,depth+roll*sin(pi*h)*span
    for upper in [0,1]:
        patch(shape,'lip' if upper else 'lowerLip',36,7,vermilion,lip_bind)
    patch(shape,'mouth',36,1,lips,lip_bind)
cord('glasses','frame',[(i*3,717-.5*i*i,140-.34*i*i,1.08) for i in range(-3,4)],'head')
# Frame shapes, fringe, loose curls, side part, flowing hair and locs.
def squared(x): return (1 if x>0 else -1)*abs(x)**.77

# Interpolate a guide *before* separating its fibers. This keeps the
# bends smooth while the individual hairs can lift off, cross and regroup.
def guide(points):
    path=[]
    for i in range(len(points)-1):
        a,b,c,d=points[max(i-1,0)],points[i],points[i+1],points[min(i+2,len(points)-1)]
        path.extend([b,tuple((9*(u+v)-p-q)/16 for p,u,v,q in zip(a,b,c,d))])
    return path+[points[-1]]

def fibers(part,path,phase,count,width,bind='head'):
    # Paths lie on the outside of the head and run from a buried root to
    # a tucked or loose end. Scatter along the whole curve, never per vertex.
    for j in range(count):
        seed=phase+2.39996*j
        radius=width*(.33 if j==0 else .155 if j==1 else .079 if j==2 else .033)
        pts=[]
        for k,(x,y,z) in enumerate(path):
            t=k/(len(path)-1)
            crest=sin(pi*t)
            spread=width*crest**.7*(.49 if j<2 else .86)
            angle=seed+(2.4+1.6*sin(seed))*t
            x+=spread*(.68*sin(angle)+.38*sin(2*angle))
            y+=spread*(.93*cos(angle)+.33*sin(2.1*angle))
            z+=spread*(.57*sin(angle+1.8)+(.67 if j>1 else 0))
            pts.append((x,y,z,.19+radius*crest**.69*(1+.15*sin(angle))))
        # The longer hairstyles already have midpoint interpolation in cord.
        if part not in ('curls','coils','volume','fade','wisps'):
            pts=pts[::2]
        cord(part,'lock' if j>0 and sin(seed)>.36 else 'hair',pts,bind,3)

for s in sides:
    cord('square','frame',[(s*(36+29*squared(cos(i*pi/12))),709.5+19.7*squared(sin(i*pi/12))+1.63*cos(i*pi/12),
        132-6*cos(i*pi/12),1.72+.48*sin(i*pi/12))
        for i in range(25)],'head',6)
    cord('square','frame',[(s*64,718,126,2.61),(s*70,718,123,2.87),(s*81,717,96,2.05),(s*95,714,10,2),(s*97,697,-6,2)],'head')
    # Fine temple hairs turn behind each ear before separating. Start
    # each hair at its own root and let it fall a different distance.
    for i in range(31):
        phase=i*2.39996+s
        group=i%6
        height=635+26*sin(group*2.4+s)+17*cos(phase*.74)+8*s
        pts=[]
        for k in range(9):
            t=k/8
            arc=sin(pi*t)
            drift=sin(5*t+phase)
            x=50+group*4+42*sin(2.54*t)+9*drift+4*sin(group+8*t)
            z=82-31*t+8*cos(phase+5*t)+7*sin(group+3*t)
            y=791+(height-791)*t+6*arc*drift
            r=(.52+.27*sin(i*1.6))*(1-t**1.64)+.13
            pts.append((s*x,y,z,r))
        cord('tendrils','lock' if i%4==1 else 'hair',pts,loose,3)
cord('square','frame',[(i*3,718-.34*i*i,140-.34*i*i,1.92) for i in range(-3,4)],'head')
# Loose bangs share a sweep across the forehead, parting into small
# groups at staggered heights over the brow.
for i in range(16):
    x=(i-7.5)*9.4
    z=125-x*x*.005
    bend=6*sin(i*1.12)
    path=guide([(x*.29,850,29),(x*.47,841,68),(x*.72,809,z-9),(x*.9,784,z+4),
                (x+bend,753+4*sin(i),z+6),(x+bend*1.88,740+8*sin(i*2.4),z+1)])
    fibers('fringe',path,1.37*i,4,6.1)
# Build the deeper sweep of the side part into the silhouette, with
# fine sections following the same arc, tapering separately at the ear.
def parting(x,y,z,a):
    front=clamp((z-4)/95)
    roll=sin(pi*(y-743)/112)
    return (x-8*front*roll,y+front*(7*sin(3*a)-5*sin(6*a))*roll,
            z+roll*(2*cos(9*a)+5*front))
rings('part','hair',[(743,78,63,1),(767,94,99,4),(797,96,112,1),
      (824,80,94,1),(846,54,61,0),(854,12,19,0)],'head',22,parting,1)
for i in range(10):
    rise=37*i/9
    f=5*sin(i*2.31)
    path=guide([(35,784+rise,87-rise),(29,803+rise,100-rise),
                (5,807+rise+f,113-rise),(-23,798+rise,120-rise+f),
                (-51,779+rise+f,110-rise),(-79+f,761+rise,89-rise+f),
                (-95-f,748+rise,62-rise),(-87+f,715+rise,35-rise)])
    fibers('part',path,i*1.57,6,10)
    path=guide([(36,788+rise,86-rise),(55,804+rise+f,92-rise),
                (73,786+rise,86-rise+f),(88,752+rise,61-rise),(91,696+rise,36-rise)])
    fibers('part',path,i*1.85,4,9)
# Groups escaping the side part fall across the brow, with a shorter
# section tucked into the temple as the longest hairs fan out.
for i in range(19):
    f=4.7*sin(i*2.39996)
    t=i/18
    cord('part','lock' if i%4==0 else 'hair',[(26,801,93,.24),(6,809+f,118,1.8),
        (-20-18*t,795+f,124+f-7*t,2.2),(-32-22*t,766+f+13*t,124-11*t,1.46),
        (-49-19*t,744+f+14*t,116+f-14*t,.86),(-62-15*t,739+f+14*t,104-15*t,.16)],'head',3)

# Sample the same flowing surface for both the denser, shadowed interior
# and the fine outer hairs. The loose hairs continue over the narrowing
# edge of the interior, so the ends separate and admit light.
def draped_hair(part,waves):
    short=part=='bob'
    length=208 if short else 312
    span=2.36 if short else 2.34
    def surface_point(t,a,layer):
        front=clamp(2*cos(a))
        spread=clamp(t*3.42)
        spread=spread*spread*(3-2*spread)
        end=clamp((t-.75)/.25)
        turn=(8.1 if short else 11.6)*t+2.8*a+.51*sin(7*a+5*t)
        swell=(9 if waves else 6 if short else 3)*sin(turn)+1.22*cos(2*turn+6*a)
        ridge=5.8*sin(14*a+6*t)+2.5*sin(21*a-6*t)
        shape=55+(48 if short else 52)*spread+7*t*t
        body=(8+(10 if short else 14)*spread)*(1-.96*end*end)
        r=shape+swell+ridge+body*layer+6*front
        sideways=5.1*cos(turn)+4.7*sin(8*a+6*t)
        stagger=(12 if short else 20)*sin(9*a)+9*sin(15*a+.6)+6*cos(6*a+4*t)
        y=818-length*t+stagger*t*t
        return (r*sin(a)+sideways*cos(a),y,
                (r+14)*cos(a)-sideways*sin(a)+(5 if short else 25)*t**3)
    def interior(x,t,z,a):
        # Shorten the dense inner section at the exposed ends, letting
        # the individual filaments turn independently around the jaw.
        edge=clamp((abs(cos(a))-.78)*4.55)*clamp((t-.61)/.39)**2
        x,y,z=surface_point(t,pi+span*cos(a),sin(a))
        return x,y+edge*(13+6*sin(a*14)),z-17*edge
    rings(part,'hair',[(t,1,1) for t in (0,.16,.29,.44,.58,.73,.84,.94,1)],
          hanging,54,interior,1,horseshoe=True)
    count=33 if short else 37

    for i in range(count):
        phase=2.39996*i
        angle=pi+span*(2*(i+.46+.17*sin(phase))/count-1)
        front=clamp(1.5*(cos(angle)+.37))
        # Spend more samples along the visible S-curves near the face.
        # The back of the head needs fewer to describe the same length.
        samples=(11 if short else 16) if cos(angle)>-.36 else (7 if short else 9)
        for j in range(5 if front>.42 else 3):
            path=[]
            for k in range(samples):
                t=k/(samples-1)
                drift=sin(phase+.67*j+t*6.1)
                u=t*(1.056+.029*sin(i*1.86+1.3*j)+.023*cos(2.6*i+j))
                a=angle+.031*(j-1.31)+.022*drift+.047*sin(t*8+phase)*t
                layer=sqrt(max(0,1-((a-pi)/span)**2))
                x,y,z=surface_point(u,a,layer)
                # Wind small bunches across adjacent ridges, separating
                # them at the temple and again at the very ends.
                wave=sin(phase+10*t+j*.72)
                loft=-6*(1-t)**9+3.1+1.8*wave+1.2*j+2*t**3
                cross=drift*(1+1.1*j)+t*t*(2+1.22*j)*wave+4.6*t*sin(phase+7*t)
                radius=(3.2,2.5,1.85,1.3,.78)[j]
                weight=clamp((1-t)*5.4)*(.94+.2*drift)
                path.append((x+loft*sin(a)+cross*cos(a),y+4*wave,
                             z+loft*cos(a)-cross*sin(a)+front*3*j,.16+radius*weight))
            cord(part,'lock' if j and (i+j)%3 else 'hair',path,hanging,3)

    # Finer, shorter sections fan out below the cheek across the inside
    # of the lock and turn towards the collar in the last few centimetres.
    for s in sides:
        for i in range(13 if short else 20):
            phase=i*2.39996+s
            angle=pi+s*(span-.029*i)
            path=[]
            for k in range(6):
                t=k/5
                u=.48+(.59+.029*sin(phase))*t
                a=angle+.046*sin(phase+4*t)
                x,y,z=surface_point(u,a,-.21-.64*sin(phase))
                width=1.8*sin(pi*t)**.51
                path.append((x+5*s*sin(phase+7*t),y+5*cos(phase+3*t),
                             z+9+8*sin(phase+5*t),.21+width))
            cord(part,'hair' if i%4 else 'lock',path,hanging,3)

draped_hair('waves',True)
draped_hair('longHair',False)
for i in range(20):
    a=.83+4.62*i/19
    length=34+5*sin(i*4)
    pts=[]
    for j in range(13):
        t=j/12
        bend=10*sin(t*10.8+i*.47)+4*sin(t*14+i*.86)
        x=sin(a)*(69+41*min(1,t*3.8)+bend+24*t**3)
        y=825-j*length
        z=cos(a)*(91+42*min(1,t*3.8))+13*sin(i+t*10.1)+32*t**3
        pts.append((x,y,z,12*min(1,(j+1)/3,(12.11-j)/4)))
    cord('locs','lock' if i%5==0 else 'hair',pts,'head',7)
# Broken stubble along the lower cheek and jaw. Keep lips clear.
for s in sides:
    for i in range(72):
        x=s*(2+70*((i*.618)%1))
        y=613+36*(x/72)**2+20*sin(2.37*i)**2
        if abs(x)>55 and y<634+(abs(x)-55)*1.8: continue
        z=skin_depth(x,y)
        cord('beard','lock' if i%6==1 else 'hair',[(x,y,z-.45,.183),
             (x+s*sin(i),y-1.8,z+.25,.13),(x-s,y-2.6-sin(i),z+.18,.072)],head,4)
    for i in range(58):
        x=s*(1.26+.52*i)
        y=660.2-.11*i+7.2*sin(2.39*i)**2
        z=skin_depth(x,y)
        cord('beard','hair',[(x,y,z-.35,.18),(x+s*1.8,y-2.4,z+.55,.176),
            (x+s*(3.7+sin(i)),y-4-1.6*sin(i),z+1.14,.091)],head,4)
# Fine, tapered guard hairs where the beard breaks the silhouette.
# Scatter along the jaw's actual cross sections, including the underside
# of the chin. Two ribbons per root meet at the tip and follow the jaw.
def facial_hair():
    verts=[]
    tris=[]
    for i in range(860):
        side=1 if i%2 else -1
        phase=i*2.399963
        a=side*(.04+1.48*((i*.754877666)%1))
        rise=abs(a)/1.52
        y=609+12*rise+((i*.381966)%1)*(23+51*rise**2)+3*cos(phase)
        _,w,d,z0=section(y)
        p=Vector(face(w*sin(a),y,z0+d*cos(a),a))
        n=Vector((sin(a),-.78*clamp((640-y)/28),cos(a))).normalized()
        drift=Vector((side*(.24+.37*cos(phase)),-1,.27*sin(phase)))
        tip=p+(drift+.49*n)*(1.6+3.6*sin(phase*1.72)**2)
        root=p-.56*n
        width=.21+.11*sin(i*.72)**2
        for across in (Vector((cos(a),0,-sin(a))),n):
            idx=len(verts)
            verts.extend((root-across*width,root+across*width,tip))
            front=across.cross(tip-root).z>0
            tris.append((idx,idx+1,idx+2) if front else (idx,idx+2,idx+1))
    make('beard','lock',verts,tris,head,open_patch=True)
facial_hair()

def scalp(variant,lift):
    # Grow from slightly inside the actual head profile at the nape, the
    # pointed sideburns and a broken, gently receding forehead hairline.
    def hairline(x,u,z,a):
        c=cos(a)
        line=627+69*clamp(c+1)**2+82*clamp((c-.12)/.64)
        if variant=='crop':
            line+=8*clamp((c-.41)*2)-7*exp(-((c-.44)/.17)**2)
        line-=13*exp(-((c-.23)/.103)**2)+5*exp(-(sin(a)/.18)**2)
        line+=2.7*sin(11*a)+1.9*sin(6*a)
        if variant=='volume':
            line+=clamp((c-.69)*4)*(-.1+2.8*cos(12*a+.4)+1.8*sin(17*a))
            line+=3.1*sin(15*a)*clamp((c-.13)*3)
        y=line+(842-line)*u
        _,w,d,mid=section(y)
        margin=(-3+clamp(u*(6+8*clamp(-c*2)))*(7+lift*.59))*(1-.72*u**9)
        # Soft ridges beneath the upper layer catch the light in profile.
        ridge=clamp((y-740)/48)*(1-u**6)*(1.32*sin(17*a+4*u)+.91*cos(9*a-7*u))
        return ((w+margin+ridge)*sin(a),y+(6+lift)*u*u+ridge,mid+(d+margin+ridge)*c)
    rings(variant,'hair',[(t,1,1) for t in (0,.044,.12,.28,.54,.74,.88,.97,1)],
          'head',36,hairline,1)
    # Follow the occiput down to the nape, with irregular fine ends
    # between the ears. Sink the ends into the neck at different heights.
    for i in range(39):
        a=1.76+2.76*i/38
        pts=[]
        for k in range(6):
            t=k/5
            angle=a+.08*sin(i*1.53+3*t)
            x,y,z=hairline(0,.012+.38*t,0,angle)
            h=sin(pi*t)
            r=2.5+3.1*h
            pts.append((x+sin(angle)*r,y-(1-t)*6.2*sin(i*4.1),z+cos(angle)*r,.19+.81*h))
        cord(variant,'hair' if i%5 else 'lock',pts,'head',4)
    # The leading edge is an irregular gradient of short, swept hairs.
    # Follow the skull section so the roots grow into the scalp at both
    # temples, even when the runtime fit changes the forehead width.
    for i in range(78):
        a=(i-38.5)*.036+.016*sin(i*4.1)
        drift=.24*sin(a*2.4)+.11*sin(i*2.3)
        pts=[]
        for k in range(6):
            t=k/5
            angle=a+(1-(1-t)**2)*drift
            x,y,z=hairline(0,.028+.37*t,0,angle)
            f=sin(pi*t)
            reach=(.23 if variant=='crop' else 1.35)+(3.5+1.9*sin(i*8.3))*f
            pts.append((x+reach*sin(angle),y-(1-t)*(.48+1.3*cos(i*4)),
                        z+reach*cos(angle),.095+(.31+.13*sin(i))*f))
        cord(variant,'lock' if i%4==0 else 'hair',pts,'head',4)
    if variant=='volume':
        # The soft leading edge grows from the forehead below the solid
        # scalp. Sweep fine root hairs sideways into the longer sections.
        for i in range(66):
            phase=i*2.39996
            start=(i-32.5)*.025+.013*sin(phase)
            sign=1 if start>.032 else -1
            pts=[]
            for k in range(7):
                t=k/6
                angle=start+sign*(.29+.14*sin(phase))*t+.028*sin(phase+4*t)
                x,y,z=hairline(0,.012+.31*t,0,angle)
                arc=sin(t*pi)
                lift=3.4+arc*(3.1+2.4*sin(phase+t*2))
                drop=(.6+2.2*cos(phase))*(1-t)**2
                pts.append((x+lift*sin(angle),y-drop,z+lift*cos(angle),.098+.28*arc))
            cord('wisps','lock' if i%5==1 else 'hair',pts,'head',3)
        # Lay fine arcing strands directly over the section used by the
        # scalp, all the way to the crown.
        for i in range(45):
            a=.56+i*5.17/44
            path=[]
            for k in range(10):
                t=k/9
                angle=a+.145*sin(t*5+i*.37)+.17*t*sin(a)
                x,y,z=hairline(0,.16+t*.84,0,angle)
                lift=(3+2.8*cos(i*2.4+t*4))*sin(pi*t)
                path.append((x+lift*sin(angle),y+lift*t,z+lift*cos(angle)))
            fibers('volume',path,i*.71,1,3+1.2*sin(i*.7))
            if i%2:
                cord('wisps','lock',[(x+4*sin(a)*sin(k*.58),y+4*sin(.66*k+i),
                    z+4*cos(a)*sin(k*.73),.18+.34*sin(k*pi/9))
                    for k,(x,y,z) in enumerate(path)],'head',3)
        # A few soft temple sections bridge the short roots and longer
        # side locks, covering the abrupt edge in a three-quarter view.
        for side in sides:
            for i in range(13):
                a=.67+.062*i
                phase=i*2.39996+side
                pts=[]
                for j in range(9):
                    t=j/8
                    angle=side*(a+.39*t+.063*sin(4*t+phase))
                    x,y,z=hairline(0,.55*(1-t)+.026,0,angle)
                    offset=3+5*sin(pi*t)
                    pts.append((x+offset*sin(angle),y+3*sin(phase)*t,
                                z+offset*cos(angle),.16+.68*sin(pi*t)))
                cord('volume','hair',pts,'head',3)
        # Bridge the crown from front to back. The guides overlap at the
        # top, breaking up the otherwise smooth dome seen from the side.
        for i in range(34):
            x=(i-16.5)*4.8
            phase=i*2.39996
            pts=[]
            for k in range(10):
                u=k/9
                angle=1.04-2.13*u
                f=sin(u*pi)
                px=x*(.76+.24*f)+6*sin(4*u+phase)*f+18*sin(pi*u+.6)
                radius=sqrt(1-(px/105)**2)
                lift=radius*(f*(2.6+2.8*sin(phase+6*u))-15*(2*u-1)**4)
                pts.append((px,753+(108*radius+lift)*cos(angle),
                            (126*radius+lift)*sin(angle),.25+f*(.94+.62*sin(phase))))
            cord('volume','lock' if i%4==1 else 'hair',pts,'head',4)
scalp('crop',0)
scalp('volume',12)
# Baby hairs and short irregular tips soften the exposed temple roots.
for s in sides:
    for i in range(11):
        a=.66+i*.066
        y=775-71*clamp((a-.76)/.61)+4*sin(i*2.3+s)
        for part,lift in [('crop',0),('volume',4)]:
            if part=='crop' and i<7: continue
            cord(part,'hair',[(s*(88+lift)*sin(a+.17),y+35,(111+lift)*cos(a+.17),2.7),
                (s*(95+lift)*sin(a+.04),y+14,(119+lift)*cos(a+.04),1.7),
                (s*91*sin(a),y-5+4*sin(i),117*cos(a)+4,.24)],'head',4)
# An off-centre part moves back over the skull. Conform the first few
# centimetres to the forehead so there is no abrupt shelf at the roots.
for s in sides:
    for i in range(9):
        phase=i*2.39996+s
        t=i/8
        arch=5*sin(phase)
        pts=[]
        for k in range(7):
            u=k/6
            arc=sin(pi*u)
            x=5-8*t+s*(93*sin(1.51*u)+3*arc*cos(phase+4*u))
            y=782+58*t+arc*(13+arch)-68*u**1.54+5*arc*sin(phase+5*u)
            z=116-41*t*t+arc*(11+9*t)-(78-10*t)*u**1.67
            pts.append((x,y,z))
        fibers('swept',guide(pts),phase,4,6+2*sin(phase),loose)
    # Fine, overlapping root hairs across the parting. Derive depth
    # from the profile of the hair, with a shallow channel between sides.
    for i in range(19):
        t=(i/18)**1.35
        phase=i*2.4+s
        path=[]
        for k in range(6):
            u=k/5
            y=782+57*t+2.6*sin(phase)+sin(pi*u)*(9+4*cos(phase))-24*u*u
            sample=min(841,y-17*clamp((y-776)/78)**1.44)
            _,w,d,z=section(sample)
            x=5-7*t+3.7*sin(phase)+s*(62*u+3*sin(phase+4*u)-8*(1-u))
            depth=z+(d+10)*sqrt(max(.09,1-(x/(w+11))**2))
            lift=sin(pi*u)*(.61+4*sin(phase+2*u))+3.6*sin(pi*u)**.31
            path.append((x,y,depth+lift-.7*(1-u)**4,.19+.62*sin(pi*u)))
        cord('swept','hair' if i%3 else 'lock',path,'head',3)
# Short, irregular twists on a close fade. Shape the dense tips with a
# continuous noise field on the skull. Sample the same field for the
# fine hairs to keep the silhouette full underneath each curl.
def twist(pitch,a):
    x=cos(pitch)*sin(a)
    y=sin(pitch)
    z=cos(pitch)*cos(a)
    fade=clamp((pitch-.29)/.25)
    bunch=sin(23*x+11*z)*cos(20*y-12*x)+.64*sin(32*z-31*y+14*x)
    lift=-9+fade*(19+7.8*bunch+3.1*sin(45*x-38*y+26*z))
    return ((94+lift)*x,753+(95+lift)*y,(117+lift)*z)
rings('fade','hair',[(.26+.066*i,1,1) for i in range(20)],
      'head',75,lambda x,y,z,a:twist(y,a))
for i in range(145):
    a=i*2.39996
    pitch=.39+1.17*(1-sqrt((i+.5)/145))+.029*cos(2.07*i)
    center=Vector(twist(pitch,a))
    normal=Vector((cos(pitch)*sin(a),sin(pitch),cos(pitch)*cos(a)))
    across=Vector((cos(a),0,-sin(a)))
    along=normal.cross(across)
    for j in range(2 if i%3 else 1):
        pts=[]
        for k in range(7):
            t=k/6
            phase=4.76*t+i+1.16*j
            arc=sin(pi*t)
            height=(7.2+2.8*sin(i*1.79)+2*cos(i*.73))*arc-3+2*t
            p=center+normal*height+across*(4.1*cos(phase)+t*3)+along*(3.9*sin(phase)+5*t)
            radius=(2.73 if j==0 else 1.58)*(.34+.66*arc**.68)
            pts.append((*p,radius))
        cord('fade','lock' if j and i%4 else 'hair',pts,'head',3)

# Follow a guide with interleaved, separately tapered hairs. Their
# separation peaks at the crest and collapses where the lock rejoins
# the dense underlayer. No opaque panel spans the space between them.
def curl(part,guide_points,seed,width,filaments):
    centers=[Vector(p) for p in guide_points]
    for _ in range(2):
        centers=[centers[0]]+[(a+3*b+c)/5 for a,b,c in
            zip(centers,centers[1:],centers[2:])]+[centers[-1]]
    count=filaments+1
    strands=[[] for _ in range(count)]
    previous=None
    for k,p in enumerate(centers):
        t=k/(len(centers)-1)
        arc=sin(pi*t)
        axis=(centers[min(k+1,len(centers)-1)]-centers[max(k-1,0)]).normalized()
        outward=Vector((p.x,max(0,p.y-744),p.z))
        lateral=axis.cross(outward)
        if lateral.length<.01: lateral=axis.orthogonal()
        lateral.normalize()
        if previous is not None:
            side=(previous-axis*previous.dot(axis)).normalized()
            if side.dot(lateral)<0: lateral=-lateral
            lateral=side.lerp(lateral,.3).normalized()
        previous=lateral
        normal=lateral.cross(axis)
        span=width*arc**.71*(.91+.21*sin(8*t+seed))
        for j,thread in enumerate(strands):
            phase=seed+j*2.39996+t*(4.6+1.36*sin(seed))
            spread=.24+.74*j/max(count-1,1)
            across=span*spread*(.74*sin(phase)+.43*cos(phase*1.32))
            lift=span*spread*(.24+.54*cos(phase)+.39*sin(phase*1.46))
            q=p+lateral*across+normal*lift
            radius=.16+arc**.68*(2.05/(1+.55*j))*(.88+.18*sin(phase))
            thread.append((*q,radius))
    bind=hanging if part=='coils' else 'head'
    for j,thread in enumerate(strands):
        cord(part,'lock' if j and (seed+j)%3<1.38 else 'hair',thread,bind,3)

# The long forelock comes down from an off-centre part. Its neighbours
# take shorter, differently pitched paths across the hairline.
forelocks=[
    [(27,779,104),(23,802,117),(5,812,130),(-15,800,132),(-20,780,130),(-33,771,124),(-45,777,111),(-45,787,95)],
    [(33,781,98),(16,808,119),(-7,808,131),(-28,790,125),(-32,772,124),(-50,765,115),(-57,779,105),(-46,783,91)],
    [(16,799,92),(-7,820,116),(-38,815,120),(-55,798,116),(-51,779,111),(-61,764,106),(-78,768,86),(-75,781,63)],
    [(-3,805,88),(-24,826,108),(-50,815,110),(-72,795,101),(-82,771,91),(-76,753,80),(-64,755,68)],
    [(6,814,63),(31,823,99),(54,812,108),(64,790,101),(77,777,91),(84,784,72),(69,792,56)],
    [(32,777,94),(42,801,117),(58,797,114),(66,778,103),(80,764,91),(92,767,76),(81,773,56)],
    [(-46,785,72),(-72,796,83),(-88,776,79),(-85,756,78),(-95,741,61),(-98,750,40),(-83,764,36)],
    [(48,789,68),(66,803,91),(81,791,90),(82,775,86),(93,751,64),(84,741,49),(69,761,40)]]
# The base of the lifted wave fills the space above the forehead.
# Bury its underside in the scalp and leave the loose ends free to curl.
def crown(x,y,z,a):
    crest=sin((y-750)*pi/109)
    return (x+crest*(5.2*cos(7*a)+2*sin(.147*y+13*a)),
            y+crest*(5*sin(5*a)+3.1*sin(12*a-.061*y)),
            z+crest*(4*sin(9*a)+4*cos(6*a)))
rings('curls','hair',[(750,79,79,-4),(774,92,105,0),(801,95,109,1),
    (819,84,97,1),(837,65,71,2),(847,43,46,0),(855,8,9,0)],'head',24,crown,1)
for i,lock in enumerate(forelocks):
    path=[(x,y+(2 if i<3 else 0),z-9+2*cos(k+i)-9*clamp((y-786)/26))
          for k,(x,y,z) in enumerate(lock)]
    curl('curls',guide(guide(path)),i*2.39996,7.8+1.5*sin(i),10 if i<3 else 6)
    if i<3:
        # A fuller inner roll cuts through the open loop at the brow.
        inner=[(x-1+2*sin(k+i),y+4.6,z-2.7+2*cos(k*.63+i)) for k,(x,y,z) in enumerate(path)]
        curl('curls',guide(inner),i*2.39996+.88,4.4,6)

# Loose sections bridge the crown and the forelock. Let the crest
# settle into the surrounding locks at different points along the part.
for i in range(15):
    phase=i*2.39996
    path=[]
    for k in range(16):
        t=k/15
        a=1.12-t*1.86+.12*sin(phase+4*t)
        x=-60+8*i+19*sin(3*t+phase*.21)+6*cos(phase+8*t)
        crest=sqrt(1-(x/104)**2)
        lift=sin(pi*t)**.67*(20+5*sin(phase+t*8))-13
        path.append((x,747+crest*(113+lift)*cos(a),crest*(127+lift)*sin(a)))
    curl('curls',path,phase,5.7+1.7*sin(phase),2)

# Fine hairs bridge the hard boundary of the scalp and the front wave.
# Fan from the lifted part, leaving one side of the forehead exposed.
for i in range(16):
    phase=i*2.39996
    start=(i-7.5)*.078
    side=1 if start>.21 else -1
    pts=[]
    for k in range(8):
        t=k/7
        arch=sin(pi*t)
        a=start+side*.45*t+.051*sin(phase+4*t)
        x=95*sin(a)
        y=782+3*sin(phase)+23*t+7*arch-16*abs(a)**1.4
        z=(112+15*arch+3*sin(phase))*cos(a)-7*t
        pts.append((x,y,z))
    curl('curls',pts,phase,2.56+.73*sin(phase),1)

# Stagger the crest of each curl both along and across the crown. Bury
# both tips so a side view reveals broken waves rather than open rings.
for row,count in enumerate((16,14,11,8,4)):
    for i in range(count):
        phase=i*2.39996+row*1.63
        a=2*pi*(i+.26*sin(phase)+.45*row)/count
        if row==0 and cos(a)>.55: continue
        rise=.044+.31*row+.108*sin(phase)+.42*max(0,cos(a))**2*(1-row*.23)
        pts=[]
        for k in range(14):
            t=k/13
            roll=t*(4.2+1.14*sin(phase))+phase
            turn=a+(.82*(t-.5)+.17*sin(roll))/max(.47,cos(rise))
            pitch=rise+.132*cos(roll)+.12*(t-.5)
            lift=-17+sin(pi*t)**.73*(27+3*cos(phase+.73)+2.3*sin(roll))
            pts.append(((108+lift)*sin(turn)*cos(pitch),746+(110+lift)*sin(pitch),
                         (124+lift)*cos(turn)*cos(pitch)))
        curl('curls',pts,phase,5.4+1.4*sin(phase),2)

# A full underlayer follows the collar below the ear, with more weight
# on one side and an opening where the hair tucks back on the other.
def coil_layer(x,y,z,a):
    angle=pi+2.22*cos(a)+.16*max(0,cos(a))
    fall=clamp((780-y)/240)
    fullness=sin(pi*clamp((815-y)/340))
    fold=9*sin(14*angle+y*.067)+8*cos(9*angle-y*.056)
    r=x+fold+3*fullness-11*clamp(-cos(angle)*1.8)
    tuck=clamp(sin(angle))*clamp(cos(angle)*3)*fullness
    # Recess the lower front corners behind the final spiral of hair.
    hem=clamp(cos(angle)*2.8)*clamp((622-y)/101)**1.6
    return (r*sin(angle)-8*fall,y+9*sin(9*angle)+6*cos(13*a)+fall**3*(23+12*sin(7*a))+hem*(29+8*cos(11*a)),
            (r+10)*cos(angle)-tuck*67+18*fall-29*hem)
rings('coils','hair',[(516,5,0,0,122),(541,12,0,0,125),(571,17,0,0,130),
    (614,27,0,0,134),(659,26,0,0,125),(706,23,0,0,116),
    (741,20,0,0,112),(774,16,0,0,107),(805,11,0,0,94),
    (833,6,0,0,68)],hanging,56,coil_layer,1,horseshoe=True)

# Longer sections fall in open waves. Let the outermost strands drift
# apart lower down, where the weight and length of each section differ.
for i in range(23):
    a=1.04+4.55*i/22
    phase=i*2.39996
    front=clamp(cos(a)*2)
    tuck=max(0,sin(a))*front
    start=817+7*cos(phase)
    end=505+13*sin(phase)+17*cos(1.13*i)-11*front
    path=[]
    for k in range(36):
        t=k/35
        turn=phase+t*(18.8+3.8*sin(i*1.4))+.44*sin(8*t+i)
        base=clamp(3.9*t)
        base=base*base*(3-2*base)
        across=(13+4*sin(phase+5*t))*cos(turn)+6*sin(phase+6*t)
        r=73+59*base+31*t+13*sin(turn)+6*sin(phase+6*t)
        x=r*sin(a)+across*cos(a)-3*t
        z=(r+8)*cos(a)-across*sin(a)-56*tuck*sin(t*pi)+16*t*t*front
        y=start+(end-start)*t+2.7*cos(turn+.91)
        path.append((x,y,z))
    curl('coils',path,phase,8.1+2.1*cos(phase),2 if i%3 else 1)
    # Small, broken arcs bridge adjacent sections, particularly near
    # the neck where the curls settle back into the denser interior.
    loose_arc=[]
    for k,(x,y,z) in enumerate(path[8:31]):
        t=k/22
        arc=sin(t*pi)
        drift=13*arc*sin(t*7+phase)
        loft=arc*(8+4*cos(t*8.6+phase))
        loose_arc.append((x+loft*sin(a)+drift*cos(a),y+8*arc*cos(phase),
                          z+loft*cos(a)-drift*sin(a),.18+.56*arc))
    cord('coils','lock' if i%3==0 else 'hair',loose_arc,hanging,3)

# Overlap the inner edges of the dense layer near the neck. These locks
# drift forward, break the lower silhouette and end at staggered heights.
for s in sides:
    for i in range(6):
        phase=i*2.4+s
        pts=[]
        for k in range(28):
            t=k/27
            turn=(15+3*sin(phase))*t+phase+.56*sin(6*t+phase)
            inner=clamp((3-i)*.5)*t*t
            roll=sin(t*pi)**.6+.53*inner
            x=91+5.1*i+3*sin(phase)+15*roll*cos(turn)+19*t-17*inner
            y=759-(215+22*sin(phase)+6*i)*t+4*sin(turn+.52)
            z=48+28*t+26*sin(pi*t)+15*roll*sin(turn)-i*4+13*inner
            if s<0: z+=24
            else: z-=39*(1-t*t)
            pts.append((s*x,y,z))
        curl('coils',pts,phase,7.3+1.8*sin(phase),3)

# Shorter curls overlap at the temples. Several fall toward the left
# cheekbone, while those on the other side turn back above the ear.
for s in sides:
    for i in range(5):
        phase=i*2.4+s
        path=[]
        for k in range(26):
            t=k/25
            turn=(12.5+2*sin(phase))*t+phase+.54*sin(t*7+i)
            x=47+8*i+42*sin(1.68*t)+13*cos(turn)+(13 if s>0 else -4)*sin(pi*t)
            y=816-(164+24*sin(phase)+17*i)*t+4.3*cos(turn*.64)
            z=91+18*sin(turn)+17*sin(pi*t)-6*i-(73 if s>0 else 8)*t
            path.append((s*x,y,z))
        curl('coils',path,phase,5.5+sin(phase),2)
        # Loose spirals cross between the heavier curls at the temple.
        # Anchor the tips back inside the mass to keep the ear visible.
        spiral=[]
        for k,(x,y,z) in enumerate(path):
            t=k/25
            turn=phase+15*t
            h=sin(pi*t)
            spiral.append((x+s*h*(7+13*cos(turn)),y+6*h*cos(turn),
                           z+h*(9+15*sin(turn)),.14+.28*h))
        cord('coils','lock' if i%2 else 'hair',spiral,hanging,3)

draped_hair('bob',False)
# A loose, uneven chignon. A few irregular upright loops sit underneath
# crossing wraps and finer hairs. Keep the strands close to the core so
# the same knot can move down to the nape for a low tied-back cut.
def knot(x,y,z,a):
    return (x+4*sin(y*.065),y+3*sin(3*a),z+4*cos(2*a))
rings('bun','hair',[(822,32,28,-65),(841,51,45,-64),(869,57,53,-62),
    (890,46,40,-63),(898,23,19,-65)],'head',16,knot,1)
for i in range(17):
    a=i*2.39996
    path=[]
    for k in range(8):
        u=k/7
        phi=a+(1.64+.79*sin(a))*u+.27*sin(a+5*u)
        r=19*(1-u)+47*sin(pi*u)+8*sin(2*a+u*4)
        path.append((r*sin(phi)+6*sin(4*u+a),827+73*sin(2.1*u)+9*sin(3*a+u*4),
                     -64+.86*r*cos(phi)))
    fibers('bun',guide(path),a,4,4.2+1.6*cos(a))
    # Uneven flyaways complete the edge of the knot without a thick rim.
    for j in range(2):
        pts=[]
        for k,(x,y,z) in enumerate(path):
            t=k/7
            height=sin(pi*t)
            angle=a+5*t+2*j
            pts.append((x+height*8*sin(angle),y+height*(4+5*cos(angle)),
                        z+height*9*cos(a+t),.15+.24*height))
        cord('bun','lock' if j else 'hair',pts,'head',3)
rings('cap','shirt',[(749,107,125),(774,109,127),(824,90,104),(853,41,51),(857,6,9)],'head',20)
rings('cap','ivory',[(746,110,127),(776,111,129)],'head',20)

# Correct the volume left by the bone-driven smile. The cheek rolls up
# against the lower orbit, skin slides away from the nose, and the recess
# outside the lip corner deepens. Keep these keys editable in the kit.
def expression_key(obj,material,part):
    basis=obj.shape_key_add(name='Basis')
    key=obj.shape_key_add(name='Cheek lift' if material=='face' else 'Part lips')
    for i,p in enumerate(basis.data):
        x,depth,y=p.co*1000
        a=abs(x)
        if material=='face':
            if depth>-40 or y>712 or y<625: continue
            mask=clamp((-depth-40)/35)*clamp((712-y)/10)*clamp((y-625)/15)*clamp((a-15)/10)
            def region(cx,cy,w,h):
                return exp(-((a-cx)/w)**2-((y-cy)/h)**2)
            pad=region(45,690,21,13)
            fold=region(22+.53*(672-y),661,4.9,15)
            pull=region(33,660,17,17)
            dimple=region(36,651,6,8)
            dx=(1 if x>0 else -1)*(.98*pull+1.46*pad)
            dy=1.64*pull+1.1*pad+.64*region(56,701,13,6)
            dz=1.92*pad+.8*pull-.96*fold-1.08*dimple
            delta=blender((dx,dy,dz))*mask
        else:
            # Both edges of the mouth patch must coincide with the lip
            # margins even when the jaw moves independently during speech.
            width=31 if part=='grin' else 29.5
            opening=clamp(1-(a/width)**2)**.91
            upper=material=='lip' or (material=='mouth' and i>=len(key.data)//2)
            # The closed corners recede into the cheek. Keep the inner
            # aperture rounded and taper the ends into the corner pull.
            roll=clamp((a/width-.57)*2.35)
            delta=blender((x*.013, (1.94 if upper else -3.82)*opening+1.19*roll,
                           .58*opening-1.17*roll))
        key.data[i].co=p.co+delta
    key.value=0
for part,material,obj in objects:
    if material in ('face','lip','lowerLip','mouth'):
        expression_key(obj,material,part)

# Export one compact stream per interchangeable part. Normals are rebuilt
# after fitting individual skulls and frames in the game.
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
parts={}
strands={}
eye_patches=[]
lid_anchors=bytearray()
correctives={}
skin_points=[]
skin_triangles=[]
skin_samples=[]
for part,material,obj in objects:
    geo=obj.evaluated_get(deps).data
    geo.calc_loop_triangles()
    verts,indices=parts.setdefault(part,(bytearray(),bytearray()))
    offset=len(verts)//10
    if part=='base' and material in ('skin','face','ear') and max(v.co.z for v in geo.vertices)>.51:
        # Only permanent surfaces can block the light here. The fitted
        # hairstyle and interchangeable accessories vary by portrait.
        first=len(skin_points)
        skin_points.extend(v.co.copy() for v in geo.vertices)
        skin_samples.extend((offset+v.index,first+v.index,v.normal.copy()) for v in geo.vertices)
        skin_triangles.extend(tuple(first+i for i in t.vertices) for t in geo.loop_triangles)
    if material=='face':
        # Preserve the correspondence between each flexible lid and
        # the skin behind it. Interpolate on the fitted head at runtime.
        assert part=='base'
        skull_points=[v.co.copy() for v in geo.vertices]
        skull_tris=[tuple(t.vertices) for t in geo.loop_triangles]
        skull=BVHTree.FromPolygons(skull_points,skull_tris,all_triangles=True)
        skull_start=offset
    if obj.data.shape_keys:
        basis,key=obj.data.shape_keys.key_blocks
        assert len(key.data)==len(geo.vertices)
        stream=correctives.setdefault(part,bytearray())
        stream.extend(bytes(3*offset-len(stream)))
        for a,b in zip(basis.data,key.data):
            x,z,y=(b.co-a.co)*32000
            stream.extend(struct.pack('<bbb',round(x),round(y),round(-z)))
    if 'orbital_patch' in obj:
        cols,rows=obj['grid_size']
        assert len(geo.vertices)==cols*rows and part=='features'
        eye_patches.append([offset,cols,rows,{'cornea':0,'upper':1,'lower':-1}[obj['orbital_patch']]])
        if obj['orbital_patch']!='cornea':
            for vertex in geo.vertices:
                x,_,z=vertex.co
                hit,_,tri,_=skull.ray_cast((x,-.25,z),(0,1,0))
                assert hit is not None
                ids=skull_tris[tri]
                weights=barycentric_transform(hit,*(skull_points[j] for j in ids),
                                              Vector((1,0,0)),Vector((0,1,0)),Vector((0,0,1)))
                a=round(clamp(weights.x)*255)
                b=min(255-a,round(clamp(weights.y)*255))
                lid_anchors.extend(struct.pack('<HHHBB',*(skull_start+j for j in ids),a,b))
    if 'strand_sides' in obj:
        strands.setdefault(part,[]).append([offset,len(geo.vertices),obj['strand_sides']])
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

# Sample nearby strands and scalp from around each cross section. Bake
# only local occlusion so a change of room or time of day still relights
# the hair. Each option is evaluated separately, never against other styles.
def hair_visibility(part,guides):
    verts,indices=parts[part]
    points=[Vector((x,y,z)) for x,y,z,*_ in struct.iter_unpack('<hhhBBBB',verts)]
    surface=BVHTree.FromPolygons(points,list(struct.iter_unpack('<HHH',indices)),all_triangles=True)
    visibility=bytearray()
    for start,size,n in guides:
        samples=[]
        for i in range(start,start+size,n):
            ring=points[i:i+n]
            center=sum(ring,Vector())/n
            light=0.
            for point in ring:
                out=(point-center).normalized()
                lateral=out.orthogonal().normalized()
                cross=out.cross(lateral)
                for dx,dy in [(0,0),(.83,.35),(-.83,-.35),(-.35,.83),(.35,-.83)]:
                    direction=(out+dx*lateral+dy*cross).normalized()
                    # Packed positions are in quarter millimetres. A short
                    # bias clears rounding errors at the source triangle.
                    hit=surface.ray_cast(point+out*1.35,direction,72.)[3]
                    light+=1 if hit is None else .81*(hit/72.)**.67
            samples.append(light/(5*n))
        # Smooth the visibility along the lock to avoid point highlights.
        for k,value in enumerate(samples):
            mean=.5*value+.25*(samples[max(0,k-1)]+samples[min(len(samples)-1,k+1)])
            visibility.append(round(15*mean))
    return visibility

visibility={part:hair_visibility(part,guides) for part,guides in strands.items()}

def skin_occlusion():
    # Cosine-weighted hemisphere. Store a short-range obstruction field
    # independent of the room's sunlight and of the portrait's lighting.
    tree=BVHTree.FromPolygons(skin_points,skin_triangles,all_triangles=True)
    rays=[]
    for k in range(64):
        r=sqrt((k+.5)/64)
        phi=k*2.39996323
        rays.append((r*cos(phi),r*sin(phi),sqrt(1-r*r)))
    field=bytearray(len(parts['base'][0])//10)
    for v,i,n in skin_samples:
        x=n.orthogonal().normalized()
        y=n.cross(x)
        start=skin_points[i]+.00035*n
        shade=0
        for a,b,c in rays:
            distance=tree.ray_cast(start,a*x+b*y+c*n,.047)[3]
            if distance is not None:
                shade+=(1-distance/.047)**1.5
        field[v]=round(255*shade/len(rays))
    return field
occlusion=skin_occlusion()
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
    # Store successive coordinates as signed deltas, then group each byte
    # into its own column. Neighbouring locks differ by only a few mm.
    positions=bytearray(vertices)
    last=(0,0,0)
    for i in range(0,len(vertices),10):
        xyz=struct.unpack_from('<hhh',vertices,i)
        struct.pack_into('<HHH',positions,i,*((v-p)&65535 for v,p in zip(xyz,last)))
        last=xyz
    columns=b''.join(positions[i::10] for i in range(10))
    prev=0
    deltas=bytearray()
    for (idx,) in struct.iter_unpack('<H',indices):
        deltas.extend(struct.pack('<H',(idx-prev)&65535))
        prev=idx
    return [packed(columns),packed(deltas)]
encoded={k:encode(*streams) for k,streams in parts.items()}
shapes={part:packed(stream) for part,stream in correctives.items()}
kit={'bones':bones,'materials':list(colors),'parts':encoded,'strands':strands,
     'skinOcclusion':packed(occlusion),
     'visibility':{k:packed(v) for k,v in visibility.items()},
     'eyePatches':eye_patches,'lidAnchors':packed(lid_anchors),'correctives':shapes}
(ROOT/'src/scene/employeeMesh.json').write_text(json.dumps(kit,indent=1)+'\n')
print({part:len(v)//10 for part,(v,_) in parts.items()})
