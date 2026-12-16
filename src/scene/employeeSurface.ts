import * as THREE from "three";
import template from "./employeeMesh.json";

// One skinned draw per employee. The four bytes encode roughness (or
// portrait tile for skin and lips), metal / beard and occlusion / hair fade, skin wrap
// and the finish (weave, cornea, hair, lip or freckle/eyewear mask).
const finishes:Record<string,number[]> = {
  nail:[107,0,146,0], face:[163,0,255,0], skin:[162,0,210,0], ear:[167,0,234,0],lip:[133,0,165,12],
  mouth:[168,0,0,44],lowerLip:[113,0,165,13], crease:[101,0,195,0], cornea:[60,0,0,32],
  iris:[63,0,0,0], eye:[51,0,0,0],glint:[30,0,0,0], ivory:[122,0,0,0],
  nostril:[183,0,210,9], frame:[71,144,0,0], button:[78,186,0,0],
  hair:[191,0,0,64],lock:[177,0,0,64],brow:[184,0,0,72],
  shirt:[211,0,0,190],hem:[226,0,0,218],top:[218,0,0,190],rib:[215,0,0,230],seam:[210,0,0,218],
  denim:[209,0,0,255],shoe:[134,0,0,0],sole:[186,0,0,0],
};
const other=[204,0,0,0];
export function surfaceBytes(name:string){return finishes[name]??other;}

// Each sheet is shared by 25 rigs. The original vertex tones remain
// usable offline, while loading, and for people with no portrait key.
export function employeeSurface(page:number,invalidate:()=>void){
  // MSAA resolves fine flyaways into the background without sorting the
  // employee's triangles. On a single-sample target they remain opaque.
  const material=new THREE.MeshStandardMaterial({vertexColors:true,alphaToCoverage:true});
  const skin={value:null as THREE.Texture|null};
  const available={value:0};
  const ready=new Promise<void>(resolve=>{
    if(page<0 || typeof Image==="undefined"){resolve();return;}
    let disposed=false;
    const map=new THREE.TextureLoader().load("/team/skin-"+page+".jpg",texture=>{
      if(!disposed){
        skin.value=texture;
        available.value=1;
        invalidate();
      }
      resolve();
    },undefined,()=>resolve());
    map.colorSpace=THREE.SRGBColorSpace;
    map.flipY=false;
    material.addEventListener("dispose",()=>{
      disposed=true;
      skin.value=null;
      available.value=0;
      map.dispose();
      resolve();
    });
  });
  const bones=Object.keys(template.bones);
  const lids=bones.indexOf("lids"),gaze=bones.indexOf("gaze"),jaw=bones.indexOf("jaw"),head=bones.indexOf("head");
  const lip=bones.indexOf("lip"), left=bones.indexOf("cheek.L"), right=bones.indexOf("cheek.R");
  material.onBeforeCompile=shader=>{
    shader.uniforms.faceSheet=skin;
    shader.uniforms.hasFaceSheet=available;
    shader.vertexShader=`
      attribute vec4 tailoring;
      attribute vec2 detail;
      attribute vec3 hairTangent;
      varying vec3 vFiber;
      varying vec3 vCornea;
      varying vec3 vDisplay;
      varying vec4 vFinish;
      varying vec3 vPattern;
      varying vec2 vDetail;
    `+shader.vertexShader.replace("#include <skinning_vertex>",`
      #include <skinning_vertex>
      vFiber=mat3(modelViewMatrix)*mat3(skinMatrix)*hairTangent;
      vCornea=vec3(0.);
      vDisplay=vec3(0.);
      if(position.y>.51){
        // The final skeleton entry is an unweighted workstation target.
        mat4 displayPose=bindMatrixInverse*getBoneMatrix(${bones.length}.)*bindMatrix;
        if(displayPose[3].z>.5){
          vec3 toScreen=displayPose[3].xyz-transformed;
          vDisplay=normalize(mat3(modelViewMatrix)*toScreen)/max(.52,length(toScreen));
        }
      }
      vFinish=tailoring;
      vPattern=position;
      vDetail=detail/16.;
      // The Blender keys use signed 1/32 mm offsets in the same bytes
      // as strand direction. Apply in the skinned local frame. Reading
      // relative bone transforms lets employees share one material per sheet.
      float finish=tailoring.a*255.;
      if(tailoring.b>.99){
        // Low three bits select beard density, high five are local
        // occlusion on the base face. Unpack before interpolation.
        float skinByte=floor(tailoring.g*255.+.5);
        vFiber.z=floor(skinByte/8.)/31.;
        vFinish.g=mod(skinByte,8.)/255.;
      }
      if(abs(finish-68.)<.5){
        // Recover exposure before interpolation shortens the circular UV.
        // Carry it in the tangent length, leaving the direction intact.
        float exposure=clamp((length(vDetail)-64.)/180.,0.,1.);
        vFiber*=mix(.18,1.,exposure)/max(length(vFiber),1.e-6);
        vDetail=normalize(vDetail);
      }
      if(tailoring.b>.99 && position.z>.036 && vDetail.y<12. && vDetail.y>-96.){
        mat4 skull=getBoneMatrix(${head}.);
        mat4 cheek=getBoneMatrix(position.x>0. ? ${left}. : ${right}.);
        vec3 up=skull[1].xyz;
        float lift=clamp(dot(cheek[3].xyz-skull[3].xyz,up)/(.00348*dot(up,up)),0.,1.);
        transformed+=mat3(skinMatrix)*hairTangent*(127./32000.*lift);
        vFiber.x=lift;
      }else if(abs(finish-12.5)<1. || abs(finish-44.)<.5){
        mat4 skull=getBoneMatrix(${head}.);
        mat4 upper=getBoneMatrix(${lip}.);
        float smile=clamp(10.*(length(upper[2].xyz)/length(skull[2].xyz)-1.),0.,1.);
        transformed+=mat3(skinMatrix)*hairTangent*(127./32000.*smile);
        if(abs(finish-44.)<.5){
          mat4 mandible=getBoneMatrix(${jaw}.);
          float opening=length(skull[1].xyz-mandible[1].xyz)/length(skull[1].xyz);
          vFiber.xy=vec2(smile,smoothstep(.02,.107,opening));
        }
      }
      // Close along a shallow arc. Both margins, the wet line and the
      // lashes share this displacement so they cannot separate on a blink.
      if(skinIndex.x==${lids}. || skinIndex.y==${lids}.){
        bool first=skinIndex.x==${lids}.;
        mat4 lid=first ? boneMatX : boneMatY;
        float influence=first ? skinWeight.x : skinWeight.y;
        float closure=1.-clamp(length(lid[1].xyz)/length(lid[0].xyz),0.,1.);
        float q=abs(tailoring.a*255.-32.)<.5 ? floor(hairTangent.x*65.+.5)/65. : (abs(vDetail.x)-35.)/16.25;
        vec3 up=normalize(mat3(bindMatrixInverse)*lid[1].xyz);
        transformed+=up*(.0017*closure*influence*min(1.,q*q));
      }
      // Offset the iris under the lids, never past the boundary of the eye.
      // The lids compress on a blink while the pupil keeps its round shape.
      if(abs(tailoring.a*255.-32.)<.5){
        mat4 gaze=getBoneMatrix(${gaze}.);
        float scaleX=length(boneMatX[0].xyz);
        vec3 shift=(gaze[3].xyz-boneMatX[3].xyz)*1000./scaleX;
        vFiber=hairTangent; // corner, rim and side markers on cornea patches
        vDetail.x+=.39*vFiber.z-dot(shift,normalize(boneMatX[0].xyz));
        vDetail.y=vDetail.y*length(boneMatX[1].xyz)/scaleX-dot(shift,normalize(boneMatX[1].xyz));
        // A continuous optical surface over both irises. The cornea stays
        // convex through a blink and catches each room's real light probe.
        mat3 basis=mat3(modelViewMatrix)*mat3(skinMatrix);
        mat3 eye=mat3(normalize(basis[0]),normalize(basis[1]),normalize(basis[2]));
        if(dot(vDisplay,vDisplay)>.01){
          vec3 toward=normalize(vDisplay);
          vec2 fixation=vec2(dot(toward,eye[0]),dot(toward,eye[1]));
          vDetail-=clamp(fixation*8.3,vec2(-2.45,-1.64),vec2(2.45,1.64));
        }
        vCornea=eye*vec3(vDetail.xy*vec2(.117,.128),1.);
        vec3 ray=normalize(-(modelViewMatrix*vec4(transformed,1.)).xyz);
        vDetail-=1.05*vec2(dot(ray,eye[0]),dot(ray,eye[1]));
      }
    `);
    shader.fragmentShader=`
      uniform sampler2D faceSheet;
      uniform float hasFaceSheet;
      varying vec3 vFiber;
      varying vec3 vCornea;
      varying vec3 vDisplay;
      vec3 fiberAxis=vec3(0.);
      float fiberSheen=0.;
      float fiberDepth=1.;
      float fiberCover=1.;
      varying vec4 vFinish;
      varying vec3 vPattern;
      varying vec2 vDetail;
      float fiberHash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      // Staggered follicles in rest-space millimetres. A shallow rim
      // around each pore breaks up highlights as the skin turns.
      float follicle(vec2 p){
        vec2 cell=floor(p);
        vec2 shift=vec2(fiberHash(cell),fiberHash(cell+vec2(31.,7.)))-.5;
        vec2 r=fract(p)-.5+.48*shift;
        float d=dot(r,r);
        return (.43*exp(-21.*d)-1.41*exp(-62.*d))*(.81+shift.x);
      }
    `+shader.fragmentShader.replace("#include <roughnessmap_fragment>",`
      float finish=vFinish.a*255.;
      float roughnessFactor=vFinish.r;
      float pixel=max(fwidth(vPattern.x),max(fwidth(vPattern.z),fwidth(vPattern.y)))*1000.;
      float fine=1.-smoothstep(.6,2.4,pixel);
      vec3 mm=vPattern*1000.;
      float grain=fiberHash(floor(mm.xy+mm.z*vec2(.43,.62)));
      float pores=0.;
      float smileRelief=0.;
      float rootMask=0.;
      float eyeOcclusion=1.;
      if(finish>150.){
        // Anchor threads and checks in the original cut of the garment.
        vec2 cloth=vec2(mm.x+.43*mm.z,mm.y);
        vec2 weave=cloth*.35;
        if(abs(finish-230.)<1.)weave=vec2(atan(mm.x,mm.z)*98.,mm.y*.37);
        if(finish>250.)weave.x+=weave.y*.72;
        vec2 threads=sin(weave*6.283185)*(1.-smoothstep(vec2(.12),vec2(.52),fwidth(weave)));
        float amount=abs(finish-230.)<1.?.18:.075;
        diffuseColor.rgb*=1.+amount*(threads.x+.66*threads.y)+fine*(grain-.5)*.25;
        if(abs(finish-176.)<1.){
          float cable=sin(cloth.x*.98+1.3*sin(cloth.y*.68));
          diffuseColor.rgb*=1.+.124*cable*(1.-smoothstep(1.,3.8,pixel));
          // The raglan stitching lives on the sweater, following the
          // skinned shoulder even when an arm reaches across the chest.
          float drop=-162.-vDetail.y;
          float join=abs(vDetail.x)-(88.+.52*drop-.00073*drop*drop);
          float visible=smoothstep(16.,48.,mm.z)*(1.-smoothstep(210.,241.,drop));
          float ridge=exp(-.38*join*join)-.78*exp(-.33*(join-2.6)*(join-2.6));
          diffuseColor.rgb*=1.+.24*ridge*visible*(1.-smoothstep(1.,5.,pixel));
        }
        if(abs(finish-202.)<1.){
          vec2 line=abs(fract(cloth/55.)-.5);
          vec2 plaid=smoothstep(.145,.18,line);
          float check=.67+.26*(plaid.x+plaid.y)+.43*(1.-smoothstep(.01,.039,min(line.x,line.y)));
          diffuseColor.rgb*=mix(check,1.,smoothstep(5.,19.,pixel));
        }
      }else if(abs(finish-12.5)<1.){
        roughnessFactor=finish<12.5 ? .54 : .41;
        float tile=floor(vFinish.r*255.+.5)-1.;
        if(tile>=0. && hasFaceSheet>.5 && pixel<2.4){
          // A second island in the same tile holds both strips of lip
          // tissue. Coordinates follow their separate moving boundaries.
          vec2 cell=vec2(mod(tile,5.),floor(tile/5.));
          vec2 uv=(cell+(vec2(vDetail.x,-vDetail.y)+vec2(96.,14.))/192.)*.2;
          vec3 pigment=texture2D(faceSheet,uv).rgb;
          float edge=(1.-smoothstep(3.1,7.1,abs(vDetail.y)))*(1.-smoothstep(18.,29.,abs(vDetail.x)));
          diffuseColor.rgb=mix(diffuseColor.rgb,pigment,fine*.53*edge);
        }
        diffuseColor.rgb*=.8+.2*smoothstep(.4,3.3,abs(vDetail.y));
        // Fine vertical folds break up the moist specular lobe on lips.
        float groove=sin(vDetail.x*3.2+.17*sin(vDetail.y*1.4)+2.*sin(vDetail.x*.84));
        diffuseColor.rgb*=1.+fine*(groove*.049+(grain-.5)*.14);
        roughnessFactor+=fine*(groove*.051+.105*(grain-.5));
      }else if(abs(finish-16.5)<1.){
        // The lid is a separate flexible strip. Its root blends into
        // the socket while a sliver of moisture follows the lower rim.
        float h=abs(vDetail.y)/7.;
        float tile=floor(vFinish.r*255.+.5)-1.;
        float arc=abs(vDetail.x)-35.;
        float lidMask=1.-smoothstep(9.,16.8,abs(arc)/(1.+.31*h));
        float upper=1.-step(16.5,finish);
        if(tile>=0. && hasFaceSheet>.5 && pixel<3.){
          vec2 cell=vec2(mod(tile,5.),floor(tile/5.));
          float x=sign(vDetail.x)*(35.+arc/(1.+.31*h));
          vec2 sampleUv=(cell+(vec2(x,-vDetail.y)+vec2(96.,80.))/192.)*.2;
          vec3 pigment=texture2D(faceSheet,sampleUv).rgb;
          float tint=mix(.4,.68,upper)*(1.-smoothstep(.15+.2*upper,.57+.12*upper,h));
          diffuseColor.rgb=mix(diffuseColor.rgb,pigment,tint*lidMask*(1.-smoothstep(1.4,3.,pixel)));
        }
        // Trace the tarsal fold on the sculpt. The lower lid has a soft,
        // warm ridge of tissue just outside the reflective waterline.
        float q=arc/(16.25+4.7*h);
        float crease=mix(.56-.038*q,.46+.052*q,upper);
        float fold=exp(-pow(abs((h-crease)/mix(.136,.088,upper)),2.));
        float wet=(1.-upper)*exp(-h*9.)*lidMask;
        float roll=exp(-pow(abs((h-mix(.225,.164,upper))/.15),2.))*lidMask;
        diffuseColor.rgb*=1.-lidMask*(fold*(.181+.23*upper)+.206*upper*exp(-h*10.)+.059*exp(-h*2.6));
        diffuseColor.rgb+=roll*diffuseColor.rgb*vec3(.198,.145,.115)+wet*vec3(.061,.022,.019);
        roughnessFactor=.534-.302*wet-.068*roll;
      }else if(abs(finish-32.)<1.){
        vec2 p=vDetail;
        float r=length(p);
        float radius=vFinish.r*(255./32.);
        float seed=vFinish.g*255.*2.39996;
        float angle=atan(p.y,p.x+.0001)+seed+vFiber.z*.83;
        // Radial bundles diverge around an irregular collarette. Filter
        // the finer threads before they become subpixel at office scale.
        float ray=sin(19.*angle+.82*sin(6.*angle)+r*.59);
        float fibers=cos(47.*angle+ray*1.3-r*.66);
        float filaments=cos(103.*angle+2.1*ray+1.3*fibers);
        float ring=exp(-pow(abs((r-.562*radius+.23*ray+.14*fibers)/.59),2.));
        float thread=ray*.154+fibers*.164+filaments*.23*(1.-smoothstep(.14,.58,pixel));
        vec3 iris=diffuseColor.rgb*(1.09+thread*fine-.083*p.y);
        iris+=ring*vec3(.039,.018,.006)*(1.+.37*ray);
        iris=mix(iris,iris*.27,smoothstep(radius-1.04,radius-.18,r));
        float x=vFiber.x, y=vFiber.y;
        float edge=clamp(.5*pixel,.29,1.38);
        float pupil=2.64+.23*cos(seed);
        iris=mix(vec3(.004,.002,.003),iris,smoothstep(pupil-edge,pupil+edge,r));
        // The warm inner corner and shadow of the lashes stay attached
        // to the opening when the iris moves independently beneath it.
        vec3 white=mix(vec3(.185,.158,.143),vec3(.193,.091,.076),smoothstep(.39,.95,-x));
        white*=1.-.32*x*x;
        eyeOcclusion=(1.-.61*smoothstep(-.28,.98,y))*(1.-.14*smoothstep(.58,1.,-y))
          *(1.-.27*smoothstep(.56,.98,abs(x)));
        diffuseColor.rgb=mix(iris,white,smoothstep(radius-1.16*edge,radius+1.16*edge,r));
        // The tear film picks up color from the adjoining tissue. Keep
        // its soft edge fixed to the lid as the pupil tracks the screen.
        float border=.17*smoothstep(.76,.99,y)+.32*smoothstep(.72,.99,-y);
        float tissue=max(border,.58*smoothstep(.66,.99,abs(x)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.26,.664,.519)*vFinish.b,tissue);
        roughnessFactor=.175+.203*smoothstep(radius-.42,radius+2.4,r)+.09*(1.-fine);
      }else if(abs(finish-44.)<1.){
        // Upper incisors stay high during speech. A smile exposes more
        // of their curved lower edges without opening the jaw.
        float smile=vFiber.x, speech=vFiber.y;
        float x=abs(vDetail.x), y=vDetail.y;
        float reveal=max(smoothstep(.14,.53,smile),speech);
        float span=1.-smoothstep(9.+4.*smile,21.+4.*smile,x);
        float tooth=x/8.2+.0013*x*x;
        float gap=abs(fract(tooth+.5)-.5);
        float seam=1.-smoothstep(.0,.125,gap);
        float rim=-.22-.92*smile+.37*speech+.095*seam+.00061*x*x;
        float enamel=smoothstep(rim-.08,rim+.09,y)*reveal*span;
        float shade=(1.-.57*smoothstep(.39,1.,y))*(1.-.22*seam*fine)*(1.-.00078*x*x);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.461,.378)*shade,enamel);
        diffuseColor.rgb+=vec3(.059,.011,.012)*smoothstep(.1,.82,-y)*speech;
        roughnessFactor=.47;
      }else if(abs(finish-68.)<1.){
        // Unit-circle UVs around the cross-section and a longitudinal
        // coordinate along the guide. Vary the pattern once per lock.
        float radius=vFinish.r*31.875;
        float seed=vFinish.g*6.283185;
        float t=vFinish.b*2.024;
        vec2 arc=vDetail/max(length(vDetail),.0001);
        float theta=atan(arc.x,arc.y);
        // Integral frequencies close the seam without a vertical stripe.
        float group=floor(2.+radius*1.73);
        float turn=theta+.057*sin(t*8.+seed)+.014*sin(t*14.+arc.x*3.+seed);
        float bundles=turn*group+seed+.58*sin(turn*4.+seed+t*3.);
        float wave=sin(bundles);
        float exposure=smoothstep(.22,.95,length(vFiber));
        float filament=turn*(group*3.+2.)+.92*wave+.38*sin(turn*7.+seed*2.);
        float coverage=1.-smoothstep(.56,3.9,fwidth(filament));
        float body=1.-smoothstep(.65,4.2,fwidth(bundles));
        float fineFibers=coverage*(.36*sin(filament)+.15*cos(filament*2.));
        float tip=.46+.54*pow(max(0.,sin(3.14159*t)),.52);
        float dye=.96+.28*sin(seed*5.)+.16*cos(seed*11.+4.*t);
        float grains=body*wave*.23+.77*fineFibers;
        // Keep individual fibers rooted. Let a fraction of the light
        // through the last few millimetres and between separated locks.
        float density=smoothstep(.16,2.4,radius);
        float taper=smoothstep(.01,.19,min(t,1.-t));
        float gaps=body*smoothstep(.47,.91,-wave)*(.48+.52*coverage);
        fiberCover=mix(1.,clamp(.48+.28*density+.27*taper-.42*gaps,.26,1.),fine);
        // Carry the gaps between neighboring strands through the specular
        // response too, so thick lit curls don't read as plastic tubing.
        fiberDepth=mix(.51,1.03,exposure)*clamp(.99+.31*grains,.57,1.24);
        diffuseColor.rgb*=max(.32,dye+grains)*1.09;
        diffuseColor.rgb+=vec3(.006,.005,.0045)*(.82+.37*wave*body);
        // Subtle variation in cuticle alignment spreads the highlight
        // without introducing a separate reflection on every triangle.
        fiberAxis=vFiber/max(length(vFiber),1.e-6);
        fiberSheen=(.51+.49*fine)*(.62+.38*tip)*max(.21,dye+.79*grains)*(.36+.51*exposure);
        roughnessFactor=clamp(.81-.09*grains-.044*cos(seed),.66,.94);
      }else if(finish>60.){
        // Scalp, brows and clipped facial hair between the longer strands.
        float angle=atan(mm.x,mm.z+.0001);
        float wind=sin(.042*mm.y+angle*2.)+sin(.071*mm.y-angle*5.)*.36;
        float flow=angle*107.+(5.+4.*sin(angle*3.))*wind;
        float crown=smoothstep(730.,817.,vDetail.y+712.)*smoothstep(32.,84.,mm.z);
        flow=mix(flow,mm.y+.004*mm.x*mm.x+mm.z*.61,crown);
        if(finish>70.)flow=mm.x+.64*mm.y;
        float strand=fiberHash(vec2(floor(flow*1.36),0.));
        float defined=1.-smoothstep(1.2,4.,fwidth(flow));
        diffuseColor.rgb*=.87+defined*(fine*(strand-.5)*.52+.15*sin(flow*.94+.42*sin(flow*2.1)));
        if(finish<70.){
          // Thin the dense underlayer between the separated locks. Use
          // object-space coverage so its gaps stay put as the head turns.
          float breakup=.27*(strand-.5)*defined+.15*sin(flow*.32+.8*wind);
          fiberCover=1.-fine*smoothstep(.05,.98,vFinish.g+breakup)*.89;
          diffuseColor.rgb*=.92+.17*sin(flow*.36+.6*wind);
          float shade=clamp((.075-diffuseColor.r)*16.,0.,1.);
          diffuseColor.rgb+=shade*vec3(.008,.007,.006);
        }
        roughnessFactor+=fine*defined*(strand-.5)*.13;
      }else if(vFinish.b>.5){
        diffuseColor.rgb*=1.+fine*(grain-.5)*.053;
        roughnessFactor+=fine*(grain-.5)*.098;
        if(vFinish.b>.99)roughnessFactor=.61;
        if(vFinish.b>.99 && mm.z>12.){
          float cheek=abs(vDetail.x);
          float y=vDetail.y;
          // Anchor the smile folds to the neutral UVs. A narrow valley
          // and the roll beside it compress only when the cheek rises.
          if(fine>0. && y<5. && y>-77. && cheek>14. && mm.z>45.){
            float lift=clamp(vFiber.x,0.,1.)*fine;
            float crease=cheek-22.+.53*(y+40.);
            float d=length(vec2(crease*.49,(y+51.)*.078));
            float line=exp(-d*d);
            float corner=cheek-51.;
            float fold=y+6.+.31*corner+.008*corner*corner;
            float fan=exp(-.012*corner*corner)*smoothstep(-3.,4.,corner);
            float lidFold=exp(-.59*fold*fold)+.48*exp(-.8*(fold-4.)*(fold-4.));
            smileRelief=lift*(.00031*line+.00016*fan*lidFold);
            diffuseColor.rgb*=1.-lift*(.22*line+.139*fan*lidFold);
          }
          float beard=vFinish.g*255.;
          float jaw=1.-smoothstep(-87.,-58.,y-53.*pow(cheek/77.,1.6));
          float stache=exp(-pow(abs(y+51.+.16*cheek)/7.1,2.))*(1.-smoothstep(22.,37.,cheek));
          float roots=max(stache,jaw)*min(1.,beard*.35)*smoothstep(12.,56.,mm.z);
          // Follow the cheek around the sideburn and soften the edge
          // at the ear, where front-projected details would stretch.
          float across=cheek-.58*mm.z;
          float rafts=fiberHash(floor(vec2(across*.96-y*.44,y*.38)));
          diffuseColor.rgb*=1.+fine*(grain+rafts-1.)*roots*.52;
          diffuseColor.rgb*=1.-.29*roots;
          roughnessFactor+=roots*.16;
          float freckles=smoothstep(-47.,-31.,y)*(1.-smoothstep(-26.,-15.,y));
          if(mod(floor(finish+.5),2.)>.5 && grain>.938)diffuseColor.rgb*=1.-.29*freckles*fine;
          // Inverse UVs live on the neutral Blender sculpt. The deformation
          // moves this surface with the jaw, independently of the camera.
          float tile=floor(vFinish.r*255.+.5)-1.;
          float weight=hasFaceSheet*smoothstep(48.,86.,mm.z)*(1.-smoothstep(2.,7.,pixel));
          if(tile>=0. && weight>0.){
            vec2 cell=vec2(mod(tile,5.),floor(tile/5.));
            vec2 uv=(cell+clamp((vec2(vDetail.x,-y)+vec2(96.,80.))/192.,.043,.957))*.2;
            vec3 albedo=texture2D(faceSheet,uv).rgb;
            // Never duplicate the source eyewear, hairline, mouth opening
            // or brows on the moving skin. Keep the real nasolabial folds.
            float orbit=length(vec2((cheek-35.)/18.,y/7.));
            weight*=smoothstep(1.7,2.46,orbit);
            float spectacle=1.-smoothstep(34.,44.,abs(y));
            if(finish>1.5)weight*=1.-spectacle;
            float temples=smoothstep(49.,76.,cheek)*smoothstep(-36.,10.,y);
            weight*=1.-max(temples,smoothstep(28.,48.,y));
            float nose=exp(-pow(cheek/19.,2.)-pow(abs(y+38.)/13.,2.));
            weight*=1.-.76*nose;
            weight*=1.-smoothstep(6.,17.,y)*(1.-smoothstep(25.,35.,y))*smoothstep(8.,17.,cheek);
            float lipEdge=length(vec2(cheek/30.,(y+63.)/8.4));
            weight*=smoothstep(.99,1.44,lipEdge);
            // Keep tonal detail near the nostrils and lips while avoiding
            // double shadows cast by the studio and by the sun in the room.
            // A second, finer field fades first at working distance.
            // Wrap round the jaw in object space to keep the distribution
            // stable through head turns and across portrait seams.
            vec2 surface=vec2(vDetail.x-sign(vDetail.x)*.48*(mm.z-110.)*
              smoothstep(30.,79.,cheek),y+.21*mm.z);
            float relief=follicle(surface*1.17)+.67*follicle(surface*2.09)*(1.-smoothstep(.21,.69,pixel));
            pores=(.31*(grain-.5)+relief)*fine*smoothstep(14.,50.,mm.z);
            rootMask=roots;
            albedo*=1.-vFiber.z*vec3(.67,.83,.91);
            diffuseColor.rgb=mix(diffuseColor.rgb,albedo,weight*(.62-.28*roots));
            diffuseColor.rgb*=1.+pores*(.137+.21*roots);
            // Warmth on the cheek bones and the lower nose survives
            // removal of the directional lighting in the photo.
            float flush=exp(-pow(abs(cheek-51.)/23.,2.)-pow(abs(y+23.)/16.,2.));
            diffuseColor.rgb*=1.+vec3(.129,-.062,-.078)*fine*(flush+.62*nose);
            float arc=y+38.+.42*(cheek-14.);
            float alarFold=exp(-pow(abs(cheek-20.)/2.75,2.)-pow(abs(arc)/5.3,2.));
            float wing=exp(-pow(abs(cheek-10.)/8.,2.)-pow(abs(y+41.)/3.65,2.));
            diffuseColor.rgb*=1.-(.195*alarFold+.26*wing)*fine;
            float browMask=0.;
            if(y>8. && y<37. && cheek>11. && cheek<65.){
              // The sculpt under each brow moves with its bone. A thin
              // layer of real pigment softens the roots of the 3D hairs.
              float u=clamp((cheek-15.)/46.,0.,1.);
              float h=y-19.-4.2*sin(2.98451*u)+4.*pow(u,4.);
              float width=2.15+4.41*pow(max(0.,sin(3.14159*pow(u,.8))),.67);
              float density=(1.-smoothstep(.29,1.18,abs(h)/width))*smoothstep(12.,20.,cheek)
                *(1.-smoothstep(54.,63.,cheek));
              vec2 brow=vec2(96.+sign(vDetail.x)*(41.+46.*u),14.-5.*clamp(h/width,-1.,1.));
              vec3 root=texture2D(faceSheet,(cell+brow/192.)*.2).rgb;
              // Thin hairs cast a soft shadow beyond the denser inner
              // tuft. Continue the pigment into the tail under side light.
              float depth=mix(.84,.61,smoothstep(.24,.79,u));
              browMask=density*(1.-smoothstep(2.,5.,pixel));
              vec3 base=min(root*depth,diffuseColor.rgb*mix(.4,.19,u));
              diffuseColor.rgb=mix(diffuseColor.rgb,base,browMask);
            }
            float oil=exp(-cheek*.041)+.48*exp(-pow(abs(y-32.)*.038,2.));
            roughnessFactor=clamp(.49-.14*pores+.21*roots-.113*oil+.19*browMask,.32,.85);
          }
        }
      }
    `).replace("#include <metalnessmap_fragment>","float metalnessFactor=finish<1. ? vFinish.g*step(.1,vFinish.g) : 0.;")
      .replace("#include <lights_physical_pars_fragment>",`
        #include <lights_physical_pars_fragment>
        // Use the actual lights, visibility and shadows in each room. A
        // broader red response softens the terminator on skin. The sheen
        // on a hair fiber is strongest perpendicular to its tangent.
        void illuminateEmployee(const in IncidentLight light, const in vec3 point,
            const in vec3 n, const in vec3 viewDir, const in vec3 clearcoat,
            const in PhysicalMaterial mat, inout ReflectedLight lightSum) {
          vec3 prevSpec=lightSum.directSpecular;
          RE_Direct_Physical(light,point,n,viewDir,clearcoat,mat,lightSum);
          float facing=dot(n,light.direction);
          if(vFinish.b>.5 && vFinish.a<.074){
            vec3 scatter=vec3(.34,.19,.105)*vFinish.b;
            vec3 wrap=clamp((facing+scatter)/(1.+scatter),0.,1.);
            lightSum.directDiffuse+=.76*light.color*(wrap-max(facing,0.))*mat.diffuseContribution*RECIPROCAL_PI;
          }
          if(fiberSheen>0.){
            lightSum.directSpecular=mix(prevSpec,lightSum.directSpecular,.16);
            vec3 halfway=normalize(light.direction+viewDir);
            float a=dot(fiberAxis,halfway);
            // Offset primary reflection and broader, pigmented return
            // along the shaft. Backlight scatters through the loose ends.
            float spec=exp(-44.*(a-.051)*(a-.051));
            float internal=exp(-14.*(a+.128)*(a+.128));
            vec3 tint=sqrt(max(vec3(0.),mat.diffuseColor));
            float scatter=pow(max(0.,-dot(light.direction,viewDir)),3.);
            vec3 shine=.018*spec+.043*internal*tint;
            lightSum.directSpecular+=light.color*fiberSheen*(shine*max(0.,.28+.72*facing)
              +.097*scatter*tint*(1.-.52*facing));
          }
        }
        #undef RE_Direct
        #define RE_Direct illuminateEmployee
      `)
      .replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        if(abs(finish-32.)<.5){
          normal=normalize(mix(normal,normalize(vCornea),1.-smoothstep(6.4,14.,length(vDetail))));
        }
        // Submillimetre skin relief is local to the posed face. Filter
        // it out before it can shimmer in a wide office shot.
        if(vFinish.b>.99 && fine>.001){
          vec3 ax=dFdx(-vViewPosition), ay=dFdy(-vViewPosition);
          vec3 a=cross(ay,normal), b=cross(normal,ax);
          float det=dot(ax,a);
          float height=pores*(.000068+.000058*rootMask)-smileRelief;
          normal=normalize(max(abs(det),1.e-12)*normal-sign(det)*(dFdx(height)*a+dFdy(height)*b));
        }
      `)
      .replace("#include <opaque_fragment>",`
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
        // Broad, warm scattered light in skin, softer on the shadow
        // terminator. Preserve sharp eye, tooth and fabric highlights.
        if(vFinish.b>.5 && finish<18.){
          vec3 fill=diffuseColor.rgb*vec3(.99,.82,.78);
          outgoingLight=mix(outgoingLight,fill,.062*vFinish.b);
          outgoingLight+=diffuseColor.rgb*vFinish.b*vec3(.13,.092,.075)*(.32+rim);
          #ifdef USE_ENVMAP
            // The office probe has a high bank of windows on +X and a
            // darker floor below. Preserve those differences across the
            // nose and cheek even in parts of the office shaded by a roof.
            vec3 worldN=transformDirectionByInverseViewMatrix(normal,viewMatrix);
            float sky=dot(worldN,normalize(vec3(.61,1.,.24)));
            outgoingLight*=1.+fine*(.34*sky-.014);
            float skinGlow=max(0.,-.44*sky);
            outgoingLight+=fine*diffuseColor.rgb*vec3(.094,.05,.036)*skinGlow;
            // A broad secondary reflection picks up nearby panes in the
            // skin's oily layer. Fade into matte cheek and beard areas.
            if(fine>0. && (vFinish.b>.99 || finish>11.)){
              vec3 softKey=getIBLRadiance(normal,normal,.76);
              float sheen=1.-smoothstep(.39,.67,roughnessFactor);
              outgoingLight+=fine*(softKey*diffuseColor.rgb*.18+
                getIBLRadiance(normalize(vViewPosition),normal,.375)*sheen*.033);
            }
          #endif
        }
        if(fiberSheen>0.){
          vec3 V=normalize(vViewPosition);
          vec3 facing=V-fiberAxis*dot(fiberAxis,V);
          vec3 bent=normalize(normal+.64*facing);
          vec3 reflection=vec3(.056,.055,.052);
          #ifdef USE_ENVMAP
            reflection+=getIBLRadiance(V,bent,.42);
          #endif
          // The office probe contains the actual window and ceiling-strip
          // reflections, including the dimmed variants after dark.
          // Replace most of the standard isotropic specular lobe on
          // hair. At grazing angles it otherwise outlines every lock.
          outgoingLight-=.84*reflectedLight.indirectSpecular;
          float glancing=pow(max(0.,1.-abs(dot(fiberAxis,V))),2.);
          vec3 tint=.68+sqrt(max(vec3(0.),diffuseColor.rgb));
          outgoingLight+=reflection*tint*(.025+.084*glancing)*fiberSheen;
          outgoingLight+=vec3(.008,.0077,.0074)*(.52+glancing);
          outgoingLight*=fiberDepth;
        }
        // Fine brow hairs disperse a broad highlight across the tuft.
        // Limit the mirror lobe on individual strands in direct sunlight.
        if(abs(finish-72.)<.5)
          outgoingLight-=.91*(reflectedLight.directSpecular+reflectedLight.indirectSpecular);
        if(dot(vDisplay,vDisplay)>.01){
          // Diffuse monitor spill on the near side of a face. The wide
          // panel catches the tear film at the same angle as the gaze.
          vec3 toward=normalize(vDisplay);
          float fade=min(1.5,dot(vDisplay,vDisplay));
          vec3 glow=vec3(.112,.147,.188)*fade;
          outgoingLight+=glow*diffuseColor.rgb*max(0.,dot(normal,toward));
          if(abs(finish-32.)<.5){
            vec3 reflected=reflect(-normalize(vViewPosition),normalize(vCornea));
            vec3 offset=abs(reflected-toward);
            float panel=max(offset.x*.67,max(offset.y*1.3,offset.z));
            float rect=1.-smoothstep(.113,.223,panel);
            vec3 glint=reflected-toward-vec3(-.16,.14,0.);
            float glare=exp(-75.*dot(glint,glint));
            outgoingLight+=glow*(rect*.28+glare*2.04);
          }
        }
        if(abs(finish-32.)<.5){
          // Project the bright panes of the office probe onto the tear
          // film. These reflections slide over the cornea with the head
          // and camera, and disappear beneath the moving lashes.
          vec3 R=transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normalize(vCornea)),viewMatrix);
          float pane=max(dot(R,normalize(vec3(.87,.43,.54))),dot(R,normalize(vec3(-.87,.43,-.54))));
          float opposite=max(dot(R,normalize(vec3(-.82,.53,.68))),dot(R,normalize(vec3(.82,.53,-.68))));
          float blur=min(2.2,pixel);
          float spread=1.+blur*blur;
          // A narrow vertical mullion divides the reflected window. Let
          // the panes merge into one catchlight at a distance.
          float divide=abs(dot(R,normalize(vec3(.54,0.,-.87)))+.03);
          float frame=mix(1.,.57+.43*smoothstep(.013,.043,divide),1.-smoothstep(.16,.79,pixel));
          float flash=frame*exp(-max(0.,1.-pane)*87./spread)+.38*exp(-max(0.,1.-opposite)*132./spread);
          float center=1.-smoothstep(6.5,9.,length(vDetail));
          // Spread a little of the window reflection across the curved
          // tear film. The meniscus follows the lower lid during a blink.
          float paneGlow=exp(-max(0.,1.-max(pane,opposite))*16.);
          float meniscus=exp(-pow(abs((vFiber.y+.925)/.099),2.))*(1.-vFiber.x*vFiber.x);
          float wetGlint=.047+.146*exp(-pow(abs((vFiber.x+.54*R.x)/.32),2.));
          outgoingLight+=center*(flash/spread)*vec3(1.34,1.41,1.49);
          outgoingLight+=fine*(.058*center*paneGlow+wetGlint*meniscus)*vec3(.83,.92,1.);
          // Preserve a little indirect light in the sclera on the side
          // facing away from the windows. Keep the pupil and rim dark.
          outgoingLight+=diffuseColor.rgb*vec3(.094,.088,.083);
          outgoingLight*=eyeOcclusion;
        }
        #include <opaque_fragment>
        // The office renders into linear half-float RGBA. Values above
        // opaque mark skin for the camera's short-range diffusion pass.
        // A canvas render (e.g. check-in) keeps its conventional alpha.
        #ifndef TONE_MAPPING
          if(vFinish.b>.5 && finish<18.)
            gl_FragColor.a=1.+fine*vFinish.b*(1.-.68*rootMask);
        #endif
        #ifdef ALPHA_TO_COVERAGE
          if(fiberCover<1.)gl_FragColor.a=fiberCover;
        #endif
      `);
  };
  return {material,ready};
}
