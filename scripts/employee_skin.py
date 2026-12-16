"""Blender 4.5 • bake diffuse skin for the deforming employee heads.
Run scripts/portrait_fit.swift with an output path, then pass that path
after -- to this Blender script. The game never needs the landmark file.
"""
import bpy
import json
import numpy as np
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT/'public'/'team'
landmarks = json.loads(Path(sys.argv[sys.argv.index('--') + 1]).read_text())
assert len(landmarks) == 150

# Landmark positions on the neutral Blender face, in mm. Y increases from
# the brow to the chin. Both sides are fitted independently for turned heads.
jaw = [(89,4),(89,20),(85,38),(79,54),(71,71),(58,86),(43,96),(23,103)]
eye = [(-51,-1),(-43,-5),(-30,-5),(-19,1),(-30,5),(-43,4)]
brow = [(-60,-19),(-40,-26),(-16,-23),(-16,-17),(-39,-19),(-60,-14)]
anchors = {
    'jaw': jaw + [(0,106)] + [(-x,y) for x,y in reversed(jaw)],
    'left': eye, 'right':[(-x,y) for x,y in eye],
    'lb': brow, 'rb':[(-x,y) for x,y in brow],
    'nose': [(0,1),(-16,25),(-18,40),(-10,41),(0,43),(10,41),(18,40),(16,25)],
    'lips': [(-25,60),(-17,57),(-8,56),(0,57),(8,56),(17,57),(25,60),
             (30,63),(23,67),(12,70),(0,71),(-12,70),(-23,67),(-30,63)],
}
# Solve one regularized thin-plate spline basis, reused for every source.
# Include an affine term so a rotated or off-center photo stays registered.
def kernel(a,b):
    r=np.sum((a[:,None]-b[None,:])**2,axis=-1)
    return r*np.log(np.maximum(1e-12,r))

N = 224
Y,X = np.mgrid[:N,:N].astype(float)
X=(X+.5)*192/N-96
Y=(Y+.5)*192/N-80
controls=np.array(sum(anchors.values(),[]),float)/70
p=np.column_stack((np.ones(len(controls)),controls))
system=np.block([[kernel(controls,controls)+np.eye(len(p))*.014,p],[p.T,np.zeros((3,3))]])
grid=np.column_stack((X.ravel(),Y.ravel()))/70
basis=np.einsum('ij,jk->ik',np.column_stack((kernel(grid,controls),np.ones(len(grid)),grid)),
                np.linalg.inv(system)[:,:len(p)])
assert np.isfinite(basis).all() and np.allclose(basis.sum(axis=1),1)

def pixels(path):
    img=bpy.data.images.load(str(path),check_existing=False)
    w,h=img.size
    if not w or not h:
        raise RuntimeError(f'Cannot read {path.name}')
    data=np.empty(w*h*4,dtype=np.float32)
    img.pixels.foreach_get(data)
    bpy.data.images.remove(img)
    # Convert the byte-backed JPEG/PNG source to linear light explicitly.
    rgb=data.reshape(h,w,4)[:,:,:3]
    return np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)

def sample(image,uv):
    if not np.isfinite(uv).all(): raise ValueError('Invalid UV registration')
    u,v=np.clip(uv,0,np.array(image.shape[1::-1])-1.001).transpose(2,0,1)
    x,y=u.astype(int),v.astype(int)
    f=(u-x)[...,None]
    g=(v-y)[...,None]
    return ((1-g)*((1-f)*image[y,x]+f*image[y,x+1])
            +g*((1-f)*image[y+1,x]+f*image[y+1,x+1]))

def project(image,record):
    origin,size=record.get('tile',([0,0],image.shape[1::-1]))
    def points(name):
        return np.array(record[name])*size+origin-.5
    control=np.vstack([points(k) for k in anchors])
    uv=np.einsum('ij,jk->ik',basis,control).reshape(N,N,2)
    if 'tile' not in record:
        # Full-resolution portraits can cover several source pixels per
        # texel. Integrate the local footprint so hairs and pores don't
        # alias into dots, including on the foreshortened side of a face.
        dy,dx=np.gradient(uv,axis=(0,1))
        return sum(sample(image,uv+i*dx+j*dy)
                   for i in (-.25,.25) for j in (-.25,.25))*.25
    return sample(image,uv)

# Extract separate, closed strips for the animated upper and lower lip.
# Sample between the inner and outer contours so teeth from a broad grin
# never become part of the moving lips. Pack them above the forehead.
def lip_patch(image,record,lip):
    origin,size=record.get('tile',([0,0],image.shape[1::-1]))
    outside,inside=(np.array(record[k])*size+origin-.5 for k in ['lips','inner'])
    rows=(Y[:,0] < -52)
    cols=(np.abs(X[0])<36)
    u=np.clip(X[0,cols]/30,-1,1)
    t=(Y[rows,0]+66)/8
    def path(points,at):
        return np.column_stack([np.interp(u,at,c) for c in points.T])
    inner,outer=[],[]
    for a,b in [([0,1,2],range(7)),([5,4,3],range(12,7,-1))]:
        inner.append(path(np.vstack([outside[13],inside[a],outside[7]]),[-1,-.45,0,.45,1]))
        outer.append(path(np.vstack([outside[13],outside[list(b)],outside[7]]),
                          np.linspace(-1,1,len(b)+2)))
    top=(t>=0).astype(int)
    f=np.clip(.14+.77*np.abs(t),.14,.94)[:,None,None]
    uv=np.asarray(inner)[top]*(1-f)+np.asarray(outer)[top]*f
    tex=sample(image,uv)
    tint=np.clip(tex/np.maximum(lip,.003),.46,1.54)
    # Reject enamel or a dark moustache picked up on a contour boundary.
    confidence=fade(.08,.36,(tex[:,:,0]-tex[:,:,1])/(tex[:,:,0]+.01))
    confidence*=fade(.18,.46,tex[:,:,0]/lip[0])
    return np.ix_(rows,cols),lip*(1+(tint-1)*confidence[...,None])

# Store the left and right eyebrow pigment on either side of the
# mouth strip. Vision orders each brow from the temple toward the nose.
def eyebrow_patch(image,record,name,side,base):
    origin,size=record.get('tile',([0,0],image.shape[1::-1]))
    brow=np.array(record[name])*size+origin-.5
    rows=(Y[:,0]<-52)
    cols=(side*X[0]>37)
    u=np.clip((side*X[0,cols]-41)/46,0,1)
    v=np.clip((Y[rows,0]+66)/10+.5,0,1)
    def curve(a,b,c):
        # A smooth arc interpolating the two ends and the peak.
        t=u[:,None]
        return (1-t)*a+t*c+4*t*(1-t)*(b-.5*(a+c))
    top=curve(*brow[[2,1,0]])
    bottom=curve(*brow[[3,4,5]])
    uv=top+v[:,None,None]*(bottom-top)
    rgb=sample(image,uv)
    # Reject highlights from frames and cap the occlusion in the root.
    rgb=np.clip(rgb,np.maximum(.002,base*.016),base*.52)
    return np.ix_(rows,cols),rgb

def eye_detail(image,record,tex,base):
    # Transfer just the moving folds, never the iris, eyelashes or a
    # reflection. Pack both lids inside each already-masked socket.
    origin,size=record.get('tile',([0,0],image.shape[1::-1]))
    eyes=[np.array(record[k])*size+origin-.5 for k in ('left','right')]
    axis=eyes[1].mean(0)-eyes[0].mean(0)
    up=np.array([-axis[1],axis[0]])/70
    iris=[]
    fit=[]
    arch=[]
    flare=[]
    for side,eye in zip([-1,1],eyes):
        cols=np.abs(X[0]-35*side)<20
        rows=np.abs(Y[:,0])<9
        q=np.clip((side*X[0,cols]-35)/16.25,-1,1)
        h=Y[rows,0]
        def path(ids,x):
            line=eye[ids]
            along=(line-line[0])@axis
            u=along/along[-1]*2-1
            return np.stack([np.interp(x,u,c) for c in line.T],axis=-1)
        top,bottom=[path(idx,q) for idx in ([3,2,1,0],[3,4,5,0])]
        upper=(h<0)[:,None,None]
        arc=np.where(upper,top,bottom)
        # Stay outside the black lash line and below the eyebrows.
        t=np.minimum(1,np.abs(h[:,None])/7)
        reach=(1.55+t*(4.1+3.45*(1-q*q)))*-np.sign(h[:,None])
        rgb=sample(image,arc+reach[...,None]*up)
        tex[np.ix_(rows,cols)]=np.clip(rgb,base*.22,base*1.19)
        # Measure pigment in a narrow annulus between pupil and limbus.
        # Share the color across the eyes to avoid one-sided reflections.
        x=np.r_[np.linspace(-.33,-.17,7),np.linspace(.17,.33,7)]
        a,b=[path(idx,x) for idx in ([3,2,1,0],[3,4,5,0])]
        f=np.linspace(.34,.71,6)[:,None,None]
        iris.append(sample(image,a*f+b*(1-f)).reshape(-1,3))
        # Compare lid span, height and corner elevation in eye-distance
        # units. Leave the shared head fit in charge of overall scale.
        delta=eye[0]-eye[3]
        span=side*np.dot(delta,axis)/np.dot(axis,axis)
        aperture=np.dot((eye[1]+eye[2]-eye[4]-eye[5])*.5,up)/np.dot(up,up)
        lift=np.dot(delta,up)/np.dot(up,up)
        fit.append([span,aperture,lift])
        # Heights above the chord joining the canthi, independent of
        # head roll or the tilt of this eye. Sample the same fractions
        # on both halves even when their landmark spacing differs.
        q=np.array([-.43,.43])
        top,bottom=[path(idx,q) for idx in ([3,2,1,0],[3,4,5,0])]
        chord=eye[3]+((q+1)/2)[:,None]*delta
        rise=((top+bottom)*.5-chord)@up/np.dot(up,up)
        gaps=(top-bottom)@up
        arch.append(round(float(np.clip(rise.mean()/(1-.43**2),.6,2.95)),3))
        slope=(gaps[1]-gaps[0])/max(.000001,gaps.sum())/.43
        flare.append(round(float(np.clip(slope,-.1,.33)),4))
    iris=np.vstack(iris)
    light=iris@np.array([.26,.62,.12])
    # The brightest quartile often contains a window or the edge of
    # the sclera. The darkest values are pupils and upper lid shadows.
    low,high=np.quantile(light,[.21,.72])
    pigment=np.median(iris[(light>=low)&(light<=high)],axis=0)
    mid=np.maximum(np.dot(pigment,[.26,.62,.12]),.004)
    pigment*=np.clip(.062*(mid/.04)**.46,.023,.165)/mid
    fit=np.array(fit)
    diff=(fit[1]-fit[0])*.5
    return dict(iris=swatch(pigment),
                width=round(float(np.clip(diff[0]/.43,-.06,.06)),4),
                opening=round(float(np.clip(diff[1]/6,-.15,.15)),4),
                lift=round(float(np.clip(diff[2],-2.4,2.4)),3),
                arch=arch,flare=flare)

def fade(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)

def swatch(rgb):
    c=np.clip(rgb,0,1)
    values=np.where(c<.0031308,12.92*c,1.055*c**(1/2.4)-.055)
    return '#'+''.join('%02x'%v for v in np.rint(values*255).astype(int))

def blur(frame,radius):
    size=2*radius+1
    for axis in [0,1]:
        pad=[(0,0)]*frame.ndim
        pad[axis]=(radius+1,radius)
        acc=np.pad(frame,pad,mode="edge").cumsum(axis=axis)
        frame=(np.take(acc,range(size,N+size),axis=axis)
               -np.take(acc,range(N),axis=axis))/size
    return frame

def complexion(rgb,light,base,mask):
    # In log space a shadow is an additive shift. Treat the illumination
    # separately from changes in hue so studio glare and JPEG color noise
    # don't turn into light spots or patches of red on the moving cheeks.
    relative=np.log((rgb+.004)/(light+.004))
    value=(relative*[.2126,.7152,.0722]).sum(axis=-1)
    chroma=relative-value[...,None]
    hue=.16*np.tanh(blur(chroma,1)/.26)

    # Normalized filtering prevents the empty sockets, nostrils, mouth
    # and hairline from creating halos on nearby skin. A narrow band
    # retains pores and freckles, a second picks up creases and folds.
    weighted=np.stack([mask*value,mask],axis=-1)
    small=blur(weighted,1)
    wide=blur(blur(small,3),3)
    local=small[:,:,0]/np.maximum(small[:,:,1],.001)
    broad=wide[:,:,0]/np.maximum(wide[:,:,1],.001)
    detail=.17*np.tanh((value-local)/.105)+.22*np.tanh((local-broad)/.21)
    # Retain a little broad variation but leave most modeling of the
    # cheeks and forehead to the room lights and the actual geometry.
    diffuse=hue+(detail+.17*np.tanh(broad/.58))[...,None]

    # A dark jaw may just be in shadow. Look for the dense texture of
    # stubble on the lower face before restoring real beard pigmentation.
    stubble=blur(np.abs(value-broad)*mask,4)
    density=np.quantile(stubble[(Y>48)&(Y<92)&(mask>.8)],.8)
    beard=fade(.103,.19,density)*fade(37,54,Y)*fade(.29,.95,-broad+stubble)
    diffuse+=(relative-diffuse)*(.88*beard)[...,None]
    return base*np.exp(diffuse*mask[...,None])

def albedo(rgb):
    # Measure both lit and shaded skin. Remove broad directional light
    # but retain the pores, local tones, age lines and beard distribution.
    a=np.abs(X)
    sample=((a>29)&(a<55)&(Y>21)&(Y<40)) | ((a<33)&(Y < -30)&(Y > -45))
    def tone(where):
        return np.maximum(np.quantile(rgb[where],.63,axis=0),.009)
    left,right=tone(sample & (X<0)),tone(sample & (X>=0))
    base=(left+right)*.5
    light=left+(right-left)*fade(-52,52,X)[...,None]
    # Favor the less flushed skin in the reference patches so a blush
    # in the photo does not extend over the entire head and neck.
    r,g,b=rgb[sample].T
    warmth=(g-b)/np.maximum(.01,r-b)
    green=base[2]+(base[0]-base[2])*np.quantile(warmth,.77)
    base[1]+=.54*(np.clip(green,base[1]*.9,base[1]*1.18)-base[1])
    # Sample the reddish lip tissue, avoiding teeth and deep mouth shadows.
    lipArea=(np.abs(X)<19)&(Y>56)&(Y<71)
    color=rgb[lipArea]
    saturation=(color[:,0]-color[:,1])/(color[:,0]+.02)
    lip=tone(lipArea)
    viable=color[(saturation>np.quantile(saturation,.52)) & (color[:,0]>base[0]*.21)]
    if len(viable): lip=np.median(viable,axis=0)
    lip=np.clip(lip,base*[.43,.22,.32],base*[1.1,.8,.95])
    # A neutral guard outside the head prevents hair and the background
    # bleeding onto the temples or the underside of the chin at lower mips.
    width=np.interp(Y,[0,30,54,71,86,96,103,106],[88,87,79,71,58,43,23,0])
    mask=fade(0,16,width-a)*fade(-66,-42,Y)*(1-fade(98,106,Y))
    # The animated corneas, brows and lips have their own geometry.
    # Erase the static features at their actual, registered locations.
    orbit=np.hypot((a-35)/17,(Y+.25)/5.9)
    mask*=fade(1.42,2.36,orbit)
    # Keep the moving alar folds but remove the photographed nostrils.
    mask*=fade(.78,1.58,np.hypot(X/16,(Y-40)/5))
    vermilion=np.hypot(X/31,(Y-63)/8.3)
    mask*=fade(.89,1.34,vermilion)
    arch=-19-3*np.sin((a-15)*.07)
    mask*=1-(1-fade(3.6,8,np.abs(Y-arch)))*fade(9,17,a)*(1-fade(57,66,a))
    # Neutralize dark fringe shadows and stray hairs high on the forehead.
    upper=np.maximum(fade(25,43,-Y),fade(58,76,a)*(1-fade(6,30,Y)))
    mask*=1-upper*(1-fade(.26,.7,rgb[:,:,0]/light[:,:,0]))
    mask*=1-fade(57,81,a)*(1-fade(1,28,Y))
    diffuse=complexion(rgb,light,base,mask)
    return np.clip(diffuse,0,1),base,lip

def save(page,number):
    height,width=page.shape[:2]
    image=bpy.data.images.new('Skin albedo',width=width,height=height,float_buffer=True)
    image.pixels.foreach_set(np.ascontiguousarray(page[::-1],dtype='f').ravel())
    scene=bpy.context.scene
    scene.view_settings.view_transform='Standard'
    settings=scene.render.image_settings
    settings.file_format='JPEG'
    settings.color_mode='RGB'
    settings.quality=95
    image.save_render(str(DEST/f'skin-{number}.jpg'),scene=scene)
    bpy.data.images.remove(image)

palette=[]
optics=[]
for page in range(6):
    atlas=np.ones((5*N,5*N,4),dtype=np.float32)
    if page<2:
        sheet=pixels(DEST/('portraits-'+('a' if page==0 else 'b')+'.jpg'))
    for cell in range(25):
        index=page*25+cell
        source=sheet if page<2 else pixels(ROOT/'art'/'staff'/f'staff-{index-49:02d}-v1.png')
        tex,skin,lip=albedo(project(source,landmarks[index]))
        area,patch=lip_patch(source,landmarks[index],lip)
        tex[area]=patch
        for side,name in [(-1,'lb'),(1,'rb')]:
            area,patch=eyebrow_patch(source,landmarks[index],name,side,skin)
            tex[area]=patch
        optics.append(eye_detail(source,landmarks[index],tex,skin))
        y,x=divmod(cell,5)
        atlas[y*N:(y+1)*N,x*N:(x+1)*N,:3]=tex
        palette.append([swatch(skin),swatch(lip)])
    save(atlas,page)
    print(f'Baked skin page {page+1}/6',flush=True)
(ROOT/'src'/'data'/'employeeEyes.json').write_text(json.dumps(optics,indent=1)+'\n')
(ROOT/'src'/'data'/'employeeSkin.json').write_text(json.dumps(palette,indent=1)+'\n')
