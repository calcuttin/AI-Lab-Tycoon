import tones from "../data/skinTones.txt?raw";
import fits from "../data/portraitFit.json";
import optics from "../data/employeeEyes.json";
import complexions from "../data/employeeSkin.json";
import { founderLook, type ModelPortrait } from "../data/founderLooks";
import {surfaceBytes} from "./employeeSurface";
import * as THREE from "three";
import { inflateSync } from "three/addons/libs/fflate.module.js";
import template from "./employeeMesh.json";
import { identitySeed, staffAppearance } from "../data/employeeIdentity";
import type { OfficeObjects } from "./officeObjects";

import { portraitFeatures, type Features } from "../data/portraitFeatures";

const vertexTones=tones.split("\n");

// Sample the low-frequency complexion field in the rest pose. It follows
// the jaw and cheeks through skinning with no material or texture swap.
function complexion(field:Uint8Array,x:number,y:number){
  const u=THREE.MathUtils.clamp((x+86)/4,0,42.99);
  const v=THREE.MathUtils.clamp((774-y)/2.5,0,66.99);
  const i=Math.floor(u)+44*Math.floor(v);
  const row=(k:number)=>THREE.MathUtils.lerp(field[k],field[k+1],u%1);
  return (THREE.MathUtils.lerp(row(i),row(i+44),v%1)-128)/151;
}
type Part = keyof typeof template.parts;
const unpacked = new Map<Part, {
  vertices: DataView; triangles: Uint16Array; corrective?: Int8Array; visibility?: Uint8Array;
}>();
function decodePart(encoded:string){
  return inflateSync(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)));
}
const anchors=new DataView(decodePart(template.lidAnchors).buffer);
const skinOcclusion=decodePart(template.skinOcclusion);
function partData(name: Part) {
  let result = unpacked.get(name);
  if (!result) {
    const [columns, deltas] = template.parts[name].map(decodePart);
    // Undo the exporter's byte shuffle and index deltas once per shared part.
    const bytes = new Uint8Array(columns.length);
    let cursor = 0;
    for (let column = 0; column < 10; column++)
      for (let j = column; j < bytes.length; j += 10) bytes[j] = columns[cursor++];
    const vertices=new DataView(bytes.buffer);
    for(let i=10;i<bytes.length;i+=10){
      for(let c=i;c<i+6;c+=2)vertices.setInt16(c,vertices.getInt16(c,true)+vertices.getInt16(c-10,true),true);
    }
    const triangles = new Uint16Array(deltas.length / 2);
    let index = 0;
    for (let j = 0; j < triangles.length; j++) {
      index = (index + deltas[2*j] + deltas[2*j+1]*256) & 65535;
      triangles[j] = index;
    }
    const key=template.correctives[name as keyof typeof template.correctives];
    const corrective=key ? new Int8Array(decodePart(key).buffer) : undefined;
    const light = template.visibility[name as keyof typeof template.visibility];
    result = { vertices, triangles, corrective, visibility: light ? decodePart(light) : undefined };
    unpacked.set(name, result);
  }
  return result;
}

function hairstyle(f: Features, legacyCut: number): Part[] {
  switch (f.style) {
    case "waves": return ["volume","waves", Math.abs(f.sweep) < .4 ? "swept" : "part"];
    case "part": return ["volume","part"];
    case "slick": return ["crop","part"];
    case "bob": return ["volume","bob","part"];
    case "fringe": return ["volume","bob","fringe"];
    case "up": return f.beard ? ["volume","bun"] : ["volume","swept","bun","tendrils"];
    case "loose": return ["volume","bun","tendrils","curls"];
    case "long": return ["volume", Math.abs(f.sweep) < .4 ? "swept" : "part","longHair"];
    case "curls": return ["volume","curls"];
    case "curlyBob": return ["volume","curls","bob","tendrils"];
    case "tousled": return ["volume","curls"];
    case "coils": return ["volume","curls","coils"];
    case "locs": return ["crop","locs"];
    case "bald": return [];
    case "crop": return ["crop","fade"];
    case "short": return ["crop"];
    default:
      if (legacyCut === 3) return ["crop","cap"];
      if (legacyCut === 0) return ["volume","longHair","swept"];
      return ["volume",legacyCut === 1 ? "swept" : "curls"];
  }
}

const { lerp, smoothstep } = THREE.MathUtils;
const bell = (d: number, radius: number) => Math.exp(-(d*d)/(radius*radius));

function browCenter(x:number){
  const t=THREE.MathUtils.clamp((x-15)/46,0,1);
  return 731+4.2*Math.sin(Math.PI*t*.95)-4*t**4;
}

// A heavy brow sitting low on the face needs a gradual transition
// into the eye socket. Scaling the surrounding forehead by the entire
// hair thickness can fold the skin back on itself beneath the brow.
function browOffset(f: Features, a: number, y: number, side: number) {
  const height=THREE.MathUtils.clamp(f.browHeight+f.arch*bell(a-45,13)+side*f.tilt*.42,-5.2,8);
  const thickness=THREE.MathUtils.clamp(y-browCenter(a),-3.6,3.6)*(f.brow-1);
  return height+thickness;
}

// Fit the entire head in the same coordinate system, including the attachment
// points for brows, hair and eyewear. Narrow local changes follow the curved
// surfaces of the eye sockets and muzzle to avoid gaps in profile.
function fitHead(f: Features, p: THREE.Vector3, part?: Part, material?: string) {
  const {x,y,z} = p;
  const side = Math.sign(x);
  const a = Math.abs(x);
  const front = smoothstep(z,40,88);
  const cheek = bell(y-691,57);
  const lower = smoothstep(711-y,0,101);
  const chin = smoothstep(651-y,0,47);
  let width = lerp(f.temple,f.cheek,cheek);
  width = lerp(width, lerp(f.jaw,f.chin,chin*.76),lower);
  // Four measured chords of the jaw, interpolated in the rest pose.
  // Fade into the neck below the chin and preserve the cheekbone width.
  if(y<704 && f.contour.length){
    const [a,b,c,d]=f.contour;
    let chord=lerp(1,a,smoothstep(704-y,0,30));
    chord=lerp(chord,b,smoothstep(674-y,0,24));
    chord=lerp(chord,c,smoothstep(650-y,0,19));
    chord=lerp(chord,d,smoothstep(631-y,0,14));
    width=lerp(width,f.cheek*chord,.71*smoothstep(704-y,0,37));
    width*=1-.054*smoothstep(660-y,0,47);
    width*=1-(f.beard ? .032 : .064)*smoothstep(692-y,0,48);
  }
  // Blend long hair into the shoulder area without squeezing the ends.
  const hair = material === "lock" || material === "hair";
  const brow = material === "brow";
  const eyes = part === "features" && !brow && material !== "nostril";
  const lips = part === "smile" || part === "grin";
  if (hair && !brow && part !== "beard") {
    width = lerp(f.temple,width,smoothstep(y,610,706));
    if (part==="part" || part==="swept" || part==="tendrils") p.x += f.tilt * 3 * bell(y-799,45);
    if (part==="coils" || part==="curls" || part==="waves") {
      p.x *= 1 + (part==="waves"?.018:.034)*Math.sin(y*.041 + z*.017 + f.smile);
      p.y += 6*Math.sin(x*.04 + f.tilt);
    }
    if(part==="curls" && f.style==="tousled"){
      p.x+=3.5*bell(y-806,43)*Math.sin(f.tilt+x*.04);
      const forelock=bell(x+32,31)*smoothstep(z,74,118);
      p.y+=4.5*Math.sin(x*.05+f.tilt)-10*forelock*bell(y-779,31);
      p.z+=3.4*forelock;
    }else if(part==="curls" && f.style==="coils"){
      p.x*=1.09;
      const parting=smoothstep(z,55,113)*bell(y-782,44);
      p.x-=9*parting;
      p.y+=9*bell(y-847,66)+6*parting;
      p.z*=1.07;
    }
    if(part==="swept" && f.style==="up"){
      const fringe=bell(y-767,39)*smoothstep(z,58,113);
      p.y-=fringe*(8.8*bell(a-59,20)+1.8*Math.sin(x*.084));
      p.z+=4.4*fringe;
    }
    if(part==="part" && f.style==="part"){
      const arch=smoothstep(z,36,103)*bell(y-798,40);
      p.y+=8*arch;
      p.x*=1+.073*arch;
    }
    if(part==="crop" && f.style==="crop"){
      const sides=bell(y-738,39)*smoothstep(a,48,86);
      p.x*=1+.008*sides;
    }
    if(part==="coils"){
      p.x+=2.3*Math.sin(y*.032+z*.028)*bell(y-666,110);
      if(y<710)p.y+=(y-710)*(f.fall-1);
    }
    if (part==="bun") {
      p.x += f.tilt*5;
      if(f.beard){
        // The tied-back style in the staff photos sits at the nape.
        p.y=679+(y-864)*.79;
        p.z-=64;
        p.x*=.78;
      }
    }
    if (part==="waves" || part==="longHair" || part==="bob" || part==="locs") {
      const drape = smoothstep(781-y, 0, 128);
      const tuck = Math.max(0, -side*f.sweep) * drape * smoothstep(z,-50,67);
      p.z -= tuck * 83;
      p.x *= 1 + (f.volume - 1)*drape;
      // The groom already has its own wave pattern. A small offset
      // breaks the symmetry without bending the entire length in unison.
      const sway=part==="waves" ? 2.2 : part==="bob" ? 4.2 : 7;
      p.x += side * (9*tuck + drape*sway*Math.sin(y*.032+f.tilt+z*.014+side*.75));
      p.y += Math.min(0, y-702)*(f.fall-1) + 36*tuck;
    }
    if (part==="part" && f.sweep>0) p.x = -p.x;
    if (part==="volume" || part==="wisps"){
      if(f.style==="tousled" || f.style==="curls" || f.style==="coils"){
        p.x*=1.03;
        p.z+=4*bell(y-773,27)*smoothstep(z,69,110);
      }
      p.y+=7*bell(x,33)*smoothstep(z,70,119);
      if(f.style==="coils")p.y+=9*bell(x-18,37)*smoothstep(z,85,107)*bell(y-778,38);
    }
    if(f.style==="tousled" || f.style==="up"){
      // Keep the crown close to the skull. Loosen the sides and offset
      // the top knot from the parting instead of stacking them vertically.
      p.y-=9*smoothstep(y,775,865);
      if(f.style==="up"){
        p.x+=7*smoothstep(y,745,855);
        p.x*=1+.047*bell(y-758,40);
        if(part==="bun"){
          p.y=865+(p.y-865)*.79;
          p.x+=.065*(y-840);
        }
      }
    }
    if(f.style==="up" || f.style==="tousled" || f.style==="waves" || f.style==="bob" || f.style==="part"){
      p.y+=bell(y-778,40)*smoothstep(z,66,111)*(5.4+2.1*Math.cos(x*.071+f.tilt));
    }
    if(part==="volume" || part==="crop" || part==="wisps"){
      // At the nape the scalp has to follow the fitted skull, including
      // the longer distance from eye level to chin on some portraits.
      // Tuck the roots behind the ear to leave the outer rim and
      // cartilage exposed when looking at a coworker in profile.
      const ear=bell(z-1,24)*bell(y-700,part==='crop' ? 18 : 31);
      p.x*=1-.22*ear;
      const nape=1-smoothstep(z,-10,32);
      p.y+=nape*(y-712)*(f.lower-1)*smoothstep(712-y,0,42);
      width=lerp(width,Math.max(width,f.cheek),nape*smoothstep(710-y,0,42));
    }
    p.x *= width;
    return;
  }
  if (part==="glasses" || part==="square"){
    // Rest the bridge on the upper nose, then curve the temples back to
    // the ears. Keep the lenses just clear of the lashes.
    p.z-=smoothstep(z,70,124)*(8.5+3*bell(a-51,26)-.32*f.depth);
    p.y+=1.9*smoothstep(z,20,114);
  }
  if (eyes || brow) {
    const widthAdjustment=brow ? 0 : side*f.eyeFit.width;
    const offset = f.spacing*(brow ? .38 : 1) + (a-35)*(f.eyes+widthAdjustment-1);
    p.x += side*offset;
    p.z -= offset*a*.014;
    if (brow) {
      p.y+=browOffset(f,a,y,side);
      p.z-=1.48*bell(a-19,16)*bell(y-731,12)*front;
    } else {
      const opening=f.aperture+side*f.eyeFit.opening;
      const tilt=f.lift+side*f.eyeFit.lift;
      // Measure each opening independently. Ease back to the skull at
      // the outer seam of the lid so it stays flush with a narrow eye.
      const bound=1-smoothstep(Math.abs(y-712),7,16);
      // The center of the opening is above the line between the two
      // corners. Fit the curve and how it widens toward the temple on
      // each side without shifting the pupil, lash roots or lid seams.
      const index=side>0 ? 1 : 0;
      const q=THREE.MathUtils.clamp((a-35)/16.25,-1,1);
      const arch=f.eyeFit.arch[index]*q*q;
      const flare=f.eyeFit.flare[index]*q*(1-q*q)*(y-712+.375-1.16*q);
      p.y+=((y-712)*(opening-1)+tilt*(a-35)/30-.5*arch+.68*flare)*bound;
      // The socket is steeper beside the bridge than across the iris.
      // Follow that slope when moving the eye relative to the nose. Keep
      // the canthus, lashes and cornea in a single frame across the blink.
      p.z+=bound*((.49-.29*offset)*bell(a-19,6.4)-.058*offset*bell(a-51,6.8));
    }
  }
  if (material==="face" && y>714 && y<763 && z>45){
    const amount=smoothstep(y,714,730)*(1-smoothstep(y,739,763))
      *smoothstep(a,3,15)*(1-smoothstep(a,59,72));
    p.y+=amount*browOffset(f,a,y,side);
  }
  if (lips) {
    p.x *= f.lips;
    p.y += (y-649)*(f.fullness-1)*.94 + f.tilt*x/28;
    p.z += .71+(x*x-p.x*p.x)*.0076+.19*smoothstep(a,15,29);
  }
  if (material === "face" || part==="beard" || (part==="features" && material==="nostril")) {
    const nose = bell(y-681,21)*bell(x,23)*front;
    p.x += x*(f.nose-1)*nose*1.17;
    p.y -= f.length*nose*.81;
    p.z += f.depth*nose*.66;
    // Fit the nostrils to the same upper cheek as the nose. Moving just
    // the cheek can bury a whole nostril on a narrower face.
    p.z-=1.48*bell(a-19,16)*bell(y-731,12)*front;
    p.x *= 1 + .012*bell(y-645,26) - .014*bell(y-733,23);
    p.z += 1.8*bell(a-29,20)*bell(y-671,19)*front;
  }
  if (lips || part==="beard" || material==="face" || material==="nostril" || !part){
    const falloff=bell(y-649,15)*smoothstep(z,64,93);
    p.y+=f.mouthDrop*falloff;
    // A more gradual transition from the mouth to the jaw in profile.
    p.z+=1.8*bell(y-628,21)*bell(a-28,20)*smoothstep(z,43,93);
  }
  p.x *= width;
  p.y += (y-712)*(f.lower-1)*smoothstep(712-y,0,42);
  // Extend the chin below the mouth without stretching the lips or
  // displacing a mug touching them. Include the beard in the same fit.
  p.y-=f.chinDrop*smoothstep(645-y,0,39)*smoothstep(z,14,64);
}

function anatomy(id: string, portrait?: ModelPortrait) {
  const photo = typeof portrait === "string" ? founderLook(portrait) : undefined;
  const base = typeof portrait === "number" ? portrait : photo?.face;
  if (photo) id += "/" + portrait;
  const look = staffAppearance(id, base);
  if (photo) Object.assign(look, { glasses: photo.glasses, shirt: photo.shirt });
  const seed = identitySeed(id);
  const tile = base ?? -1;
  const f = portraitFeatures(id, base);
  // Combine hand-authored hair, complexion and expression with measurements
  // from this exact portrait. Ratios are normalized to interocular distance.
  const fitIndex=typeof portrait==="string" ? 49+Number(portrait.slice(6)) : tile;
  const fit=fits[fitIndex];
  if(fit?.length){
    const [width,jaw,chin,eyes,opening,brow,nose,length,mouth,drop,lower,
      high,mid,low,tip,smile,lipHeight,slant,asymmetry]=fit;
    const ratio=(v:number,median:number)=>THREE.MathUtils.clamp(v/median,.81,1.19);
    f.temple*=.94*ratio(width,2310)**.44;
    f.cheek*=.94*ratio(width,2310)**.64;
    f.jaw*=.978*ratio(jaw,1989)**.62;
    f.chin*=.99*ratio(chin,1144)**.58;
    f.lower=lerp(f.lower,1.18*ratio(lower,1898),.77);
    f.contour=[ratio(high,978),ratio(mid,905),ratio(low,747),ratio(tip,497)];
    f.smile=THREE.MathUtils.clamp(f.smile*.89+smile*.012+2.5,1,8);
    f.tilt=lerp(f.tilt,asymmetry*.046,.66);
    // An open smile includes the gap between the lips in the measurement.
    f.fullness=lerp(f.fullness,ratio(Math.min(lipHeight,365),317),.51)*1.16;
    f.lift=lerp(f.lift,slant*.048,.54);
    // The eye centers sit forward of the widest chord, inside the
    // fitted cheek width. Retain that spacing through the temple fit.
    f.spacing+=1.65-(width-2310)/167;
    f.eyeFit=optics[fitIndex];
    f.eyes=lerp(f.eyes,ratio(eyes,433),.6)*1.032;
    // The photo measures the space between the two rims on either
    // side of the iris. Preserve some overlap of the iris at rest.
    f.aperture=lerp(f.aperture,ratio(opening,108),.62)*.933;
    // Smile lines in the portrait already narrow the measured gap.
    // Leave room for the animated cheek lift on smaller apertures.
    f.aperture+=.041*(1-smoothstep(f.aperture,.71,.89));
    f.browHeight+=(brow-289)*.026;
    f.arch*=.72;
    f.nose=lerp(f.nose,ratio(nose,554),.64)*1.097;
    f.length+=(length-718)*.027;
    f.lips=lerp(f.lips,ratio(mouth,968)*1.15,.72);
    f.mouthDrop=THREE.MathUtils.clamp((lower/1898-drop/1043)*60,-5,6);
  }
  if (photo) Object.assign(f, { hair: photo.hair, style: photo.style, beard: photo.beard, bangs: false });
  // A fully expanded campus can outgrow the 50 available portraits.
  // Small, stable offsets keep the likeness if two hires share a tile.
  const variation = identitySeed(id + "/sculpt");
  const offset = (shift: number) => ((variation >>> shift) & 31) / 15.5 - 1;
  f.cheek += offset(0) * .027;
  f.jaw += offset(5) * .017;
  f.lower += offset(10) * .014;
  f.browHeight += offset(15) * 1.2;
  f.tilt += offset(20) * .85;
  f.spacing += offset(25) * 1.1;
  if(fit?.length){
    // The jaw fit can squeeze a broad smile on a tapered face. Compare
    // against the actual fitted eye spacing after all portrait offsets.
    const eye=new THREE.Vector3(35,712,100);
    const wide=f.smile>=5;
    const corner=new THREE.Vector3(wide ? 31 : 29.5,649,105);
    fitHead(f,eye,"features","cornea");
    fitHead(f,corner,wide?"grin":"smile","mouth");
    // Re-measure after the individual eye spacing, head contour and
    // jaw offsets. Portraits can be slightly tilted or foreshortened.
    const spacing=2*eye.x;
    f.chinDrop=THREE.MathUtils.clamp((spacing*fit[10]/1000-107*f.lower)*.4,-3,7);
    f.mouthDrop+=THREE.MathUtils.clamp((63*f.lower-f.mouthDrop-spacing*fit[9]/1000)*.65,-3,5);
    f.length+=THREE.MathUtils.clamp((spacing*fit[7]/1000-42*f.lower-.81*f.length)*.55,-3,3);
    const target=eye.x*fit[8]/1000;
    f.lips*=THREE.MathUtils.clamp(target/corner.x,.97,1.115);
  }
  const narrow = [0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,34,35,37,39,41,43,46,48,49].includes(tile);
  const neckline = photo?.neckline ?? (!f.style ? (seed%2 ? "knit" : "open") : tile===7 ? "hood" :
    [2,6,11,14,19,24,26,28,31,38,40,43,48].includes(tile) ? "knit" : "open");
  const parts: Part[] = ["base",neckline,neckline==="open" && seed%3!==1 ? "rolled" : "long",
    "features", f.smile>=5 ? "grin" : "smile", ...hairstyle(f,look.cut)];
  if (parts.includes("volume")) parts.push("wisps");
  if (neckline==="open" && seed%4!==2)parts.push("pocket");
  if (parts.includes("rolled") && seed%2===0)parts.push("watch");
  if (photo?.accessory === "cap") parts.push("cap");
  if (f.bangs) parts.push("fringe");
  if (look.glasses) parts.push(f.square ? "square" : "glasses");
  if (f.beard >= 2) parts.push("beard");
  if ([0,4,6,10,12,16,18,22,32,35,37,43,48].includes(tile)) parts.push("jewelry");
  // Neck, hands, ear cartilage and the sculpt under the animated features
  // share the neutral tone sampled from this person, including staff photos.
  const [skin,lipTone]=complexions[fitIndex] ?? [f.skin ?? look.skin];
  const hair = f.hair ?? look.hair;
  const colors: Record<string,string> = {
    skin, face:skin, nail:skin, ear:skin, nostril:"#643831", lip:skin, lowerLip:skin, ivory:"#d1beae",
    mouth:"#4e2524", crease:skin, brow:hair, rib:look.shirt,seam:look.shirt,
    cornea:[4,9,12,21,34,44].includes(tile) ? "#587068" : "#6e452a",
    eye:"#251b1c", iris:[4,9,12,21,34,44].includes(tile) ? "#48655e" : "#623929",
    glint:"#fffaf2", lash:"#482631", shirt:look.shirt, hem:look.shirt, button:"#c19762",
    top:portrait==="staff-14" || [7,13,21,33,47].includes(tile) ? "#31353a" : "#f0e5d3",
    denim:["#354560","#3e4343","#293449","#505465"][seed%4], stitch:"#59616b",
    shoe:["#744633","#494443","#b8a488"][(seed>>4 & 7)%3],sole:"#e8dcc9",
    hair, lock:hair, frame:[2,16,34,47].includes(tile) ? "#916c44" : "#211f21",
  };
  // Bright blond and grey locks need darker roots under warm sunlight.
  const hairDepth=1.35-.58*smoothstep(new THREE.Color(hair).r,.065,.51);
  const palette = template.materials.map(name => new THREE.Color(colors[name]).multiplyScalar(
    name === "lock" ? hairDepth*1.36 : name==="hair" ? hairDepth : name === "hem" || name === "ear" ? .69 : 1));
  for(const [i,name] of template.materials.entries()){
    const c=palette[i];
    if(name==="lip"||name==="lowerLip"){
      c.lerp(new THREE.Color(lipTone??(narrow?"#a23b42":"#8c413a")),lipTone ? (narrow?.74:.56) : .52);
      c.multiplyScalar(name==="lowerLip"?1.02:.84);
    }
    if(name==="cornea" && optics[fitIndex]){
      // Tiny irises on the older sheets have only a few source pixels.
      // Anchor uncertain samples in the existing hand-matched eye color.
      c.lerp(new THREE.Color(optics[fitIndex].iris),fitIndex<50 ? .46 : .84);
    }
    if(name==="brow"){
      // Even light hair has a deeper, less reflective root.
      c.multiplyScalar(.72).lerp(new THREE.Color("#574336"),.37);
      c.lerp(new THREE.Color(skin),.041);
    }
    if(name==="nail")c.lerp(new THREE.Color("#ffdbcd"),.39);
    if(name==="crease")c.lerp(new THREE.Color("#a75a4a"),.31).multiplyScalar(.7);
    if(name==="rib")c.multiplyScalar(.82);
    if(name==="seam")c.multiplyScalar(1.32);
    if(name==="frame")c.multiplyScalar(1.17);
  }
  const width = (narrow ? .845 : .96) + ((seed>>>5)%9-4)*.012;
  const waist=offset(4)*.095, shoulders=offset(12)*.059;
  const height = (narrow ? .96 : 1.02) + ((seed>>>9)%9-4)*.008;
  const point = new THREE.Vector3();
  function scale(x: number,y: number,z: number,part?: Part,material?: string) {
    const head = smoothstep(y,560,606);
    point.set(x,y,z);
    if (part==="open" && material==="top"){
      // Keep the back of the undershirt inside the folded shirt collar.
      const behind=1-smoothstep(z,12,74);
      point.z*=1-.28*behind;
      point.x*=1-.24*behind;
      point.y-=6*behind;
    }
    if (neckline==="open" && material==="shirt" && part==="base" && y>365 && z>0){
      const inset=bell(x,62)*smoothstep(z,0,64)*smoothstep(y,365,530);
      point.z-=inset*19;
      point.y-=inset*29;
    }
    if(part==="base" && material==="skin" && y>500 && y<=678 && Math.abs(x)<75){
      // Keep the neck anchored to the shoulders when fitting a short chin.
      point.x*=narrow ? .96 : 1.08;
    }else if (y>=605 || part==="beard" || (part && ["waves","longHair","bob","locs","coils","tendrils"].includes(part))) {
      fitHead(f,point,part,material);
    }
    if(part!=="coils")point.x *= lerp(lerp((width+1)/2,width,smoothstep(y,50,300)),1,head);
    // Independent shoulder span and waist fullness. Apply the same fit to
    // the sleeve pivots and pattern pieces to keep the joint sockets seated.
    const chest=shoulders*bell(y-465,112);
    const middle=waist*bell(y-168,159)*bell(x,162);
    point.x*=1+chest+middle;
    point.z*=1+middle*.74;
    // Let the head sit into the neck, and preserve the same adjustment
    // for the jaw, lids and their attachment bones.
    point.y = (point.y - 5*smoothstep(y,546,612))*height;
    point.z *= lerp((width+1)/2,1,head);
    return point.multiplyScalar(.001);
  }
  const pigment=vertexTones[fitIndex] && inflateSync(Uint8Array.from(atob(vertexTones[fitIndex]),c=>c.charCodeAt(0)));
  return { parts, scale, palette, height, f, fitIndex, glasses:look.glasses, neckline, pigment, hair: new THREE.Color(hair) };
}

function tintFace(body: ReturnType<typeof anatomy>, x: number, y: number, z: number, colors: Float32Array, offset: number) {
  const { f, hair } = body;
  const a = Math.abs(x);
  const cheek = bell(a-52,25)*bell(y-682,17);
  const socket = bell(a-36,25)*bell(y-717,14);
  const inner=bell(a-19,10)*bell(y-713,8);
  // Continue the rounded lower lid onto the cheek. The narrow plane
  // facing the light sits just above the orbital trough.
  const underEye=y-699-.011*(a-36)**2;
  const trough=bell(a-34,20)*bell(underEye,3.68);
  const pad=bell(a-37,17)*bell(underEye-4.6,2.94);
  const crease = bell(a-45,20)*bell(y-696,3)+bell(a-29+(y-656)*.37,4)*bell(y-656,13);
  const underNose=bell(x,18)*bell(y-669,5.1);
  const nostrilFold=bell(a-20,3.9)*bell(y-674,6);
  const lipLine=bell(a,27)*bell(y-638,3);
  const lipShadow=bell(x,32)*bell(y-649,10);
  const browShade=bell(a-35,22)*bell(y-browCenter(a),4.9);
  const bridge=bell(a-14,11)*bell(y-722,10);
  const hairShadow=f.style==="bald" ? 0 : smoothstep(y+Math.max(0,a-48)*.31,738,785);
  const noseSide=bell(a-12,6.8)*bell(y-690,19);
  const mouthCorner=bell(a-30,5.5)*bell(y-649,5);
  const lidCrease=bell(a-35,19)*bell(y-721+((a-35)/9)**2,1.75);
  const temple=bell(a-69,15)*bell(y-729,27);
  const pigment=body.pigment && z>50 && (!body.glasses || Math.abs(y-712)>41)
    ? lerp(complexion(body.pigment,x,y),complexion(body.pigment,-x,y),.33)*smoothstep(z,50,80) : 0;
  const shade = (.85+.15*smoothstep(y,604,662))*(1-.43*socket-.165*inner+.105*pad-(.16+.019*f.age)*trough-.15*bridge-.072*f.age*crease-.35*underNose-.12*temple)
    * (1-.162*lidCrease-.093*lipLine-.22*nostrilFold)
    * (1-.26*lipShadow-.68*browShade-.24*hairShadow-.2*noseSide-.19*mouthCorner)
    * (1+THREE.MathUtils.clamp(pigment*.28,-.15,.12));
  colors[offset] *= shade*(1+cheek*.07);
  colors[offset+1] *= shade*(1-cheek*.10);
  colors[offset+2] *= shade*(1-cheek*.1);
  if (f.freckles && y>669 && y<702 && Math.sin(x*73+y*89)>.87)
    for (let c=0;c<3;c++) colors[offset+c] *= .88;
  if (!f.beard) return;
  const edge = 635+Math.min(67, Math.pow(a/77,1.77)*58)+f.beard*2+1.6*Math.sin(3*x+4*y);
  const sideburn=bell(a-80,13)*smoothstep(y,674,696)*(1-smoothstep(y,705,730));
  const beard = Math.max(1-smoothstep(y,edge-11,edge+7),sideburn)*smoothstep(z,16,48);
  const mustache=(1-smoothstep(a,21,36))*bell(y-660+6*bell(a-29,13),6.6);
  const stubble = Math.min(.98,clampDensity(f.beard)*Math.max(beard,mustache*1.36));
  colors[offset]=lerp(colors[offset],hair.r,stubble);
  colors[offset+1]=lerp(colors[offset+1],hair.g,stubble);
  colors[offset+2]=lerp(colors[offset+2],hair.b,stubble);
}

function clampDensity(beard: number) {
  return [.0,.31,.63,.82,.96][beard];
}

// A small density field for the fitted hairstyle. Sample slightly above
// and in front of each skin vertex so the forelock, side part and temple
// curls cast different soft shadows even in the absence of direct sun.
// Reuse the same scratch space, only when assembling a new employee.
const roots=new Float32Array(24*24*16);
function shadeHairline(pos:Float32Array,finish:Uint8Array,colors:Float32Array,height:number){
  roots.fill(0);
  for(let v=0;v<pos.length;v+=3){
    if(finish[v/3*4+3]!==68 || pos[v+2]<.018 || pos[v+1]<.614*height)continue;
    const x=Math.round(pos[v]*90+12);
    const y=Math.round((pos[v+1]/height-.59)*90);
    const z=Math.round(pos[v+2]*81);
    if(x>0 && x<23 && y>0 && y<23 && z>0 && z<15){
      const cell=x+24*y+576*z;
      roots[cell]+=.32;
      roots[cell-1]+=.12; roots[cell+1]+=.12;
      roots[cell-24]+=.12; roots[cell+24]+=.12;
      roots[cell-576]+=.1; roots[cell+576]+=.1;
    }
  }
  for(let v=0;v<pos.length;v+=3){
    if(finish[v/3*4+2]!==255 || pos[v+2]<.015 || pos[v+1]<.605*height)continue;
    const x=pos[v]*90+12, y=(pos[v+1]/height-.59)*90+.68, z=pos[v+2]*81+.77;
    if(x<0 || x>=23 || y>=23 || z>=15)continue;
    const cell=Math.floor(x)+24*Math.floor(y)+576*Math.floor(z);
    const row=(i:number)=>lerp(roots[i],roots[i+1],x%1);
    const slice=(i:number)=>lerp(row(i),row(i+24),y%1);
    const density=lerp(slice(cell),slice(cell+576),z%1);
    const shade=1-.42*density/(density+4.7);
    for(let channel=0;channel<3;channel++)colors[v+channel]*=shade;
  }
}

// Each 10-byte Blender vertex contains three signed coordinates in quarter
// millimetres, two bone indices, one blend weight and a material index.
// Assemble all selected parts into one skinned draw call per person.
function geometryFor(body: ReturnType<typeof anatomy>) {
  const streams = body.parts.map(partData);
  const count = streams.reduce((n,p) => n+p.vertices.byteLength/10,0);
  const IndexArray=count>65535?Uint32Array:Uint16Array;
  const indices = new IndexArray(streams.reduce((n,p)=>n+p.triangles.length,0));
  const pos = new Float32Array(count*3), colors = new Float32Array(count*3);
  const tailoring=new Uint8Array(count*4);
  const detail=new Int16Array(count*2);
  const hairTangent=new Int8Array(count*3);
  const skin = new Uint8Array(count*4), weights = new Uint8Array(count*4);
  const { palette, scale } = body;
  const face=palette[template.materials.indexOf("face")];
  const tile=body.fitIndex<0 ? 0 : body.fitIndex%25+1;
  const jawIndex=Object.keys(template.bones).indexOf("jaw");
  const eyeCenter=scale(35,712,100,"features","cornea").clone();
  // Use one diameter for both irises even on visibly asymmetrical lids.
  // The finish bytes carry radius in 1/32 mm and a stable pigment seed.
  const irisRadius=THREE.MathUtils.clamp(6.43+1.74*(body.f.eyes*body.f.cheek-.95),6.04,6.84);
  const hood=THREE.MathUtils.clamp((1-body.f.aperture)*2-.052*body.f.browHeight,-.38,.68);
  let i=0, j=0, featureStart=0;
  for (const [partIndex,{vertices, triangles, corrective, visibility}] of streams.entries()) {
    const part = body.parts[partIndex];
    const start=i;
    // Store Blender expression deltas on the face in the three bytes
    // occupied by fiber direction on hair and rim coordinates on eyes.
    if(corrective)hairTangent.set(corrective,3*start);
    // Mirroring a side part also reverses its triangle winding.
    if (part === "part" && body.f.sweep > 0) {
      for (let k = 0; k < triangles.length; k += 3) {
        indices[j++] = i + triangles[k];
        indices[j++] = i + triangles[k+2];
        indices[j++] = i + triangles[k+1];
      }
    } else {
      for (const index of triangles) indices[j++] = i + index;
    }
    for (let k=0; k<vertices.byteLength; k+=10, i++) {
      const x=vertices.getInt16(k,true)/4, y=vertices.getInt16(k+2,true)/4, z=vertices.getInt16(k+4,true)/4;
      const swatch=vertices.getUint8(k+9);
      const material=template.materials[swatch];
      tailoring.set(surfaceBytes(material),i*4);
      // Local coordinates survive both morph fitting and skinning. Use the
      // same attribute for the iris, face pigment and clothing pattern.
      detail[2*i]=Math.round(x*16);
      detail[2*i+1]=Math.round((y-712)*16);
      if(material==="shirt"){
        if(body.neckline==="knit")tailoring[4*i+3]=176;
        else if(body.neckline==="open" && [4,11,15,16,27,33,35,46].includes(body.fitIndex))
          tailoring[4*i+3]=202;
      }
      if(material==="face"){
        // Reuse the face's constant roughness byte for the page-local tile.
        // Zero preserves the untextured legacy model.
        tailoring[4*i]=tile;
        tailoring[4*i+1]=body.f.beard;
        tailoring[4*i+3]=(body.f.freckles?1:0)+(body.glasses?2:0);
      }
      scale(x,y,z,part,material).toArray(pos,i*3);
      if(material==="cornea"){
        // Fit the eyelids to the photograph, but shade the iris in
        // millimetres around the fitted eye center, so it stays round.
        detail[2*i]=Math.round((pos[3*i]-Math.sign(x)*eyeCenter.x)*16000/body.height);
        detail[2*i+1]=Math.round((pos[3*i+1]-eyeCenter.y)*16000/body.height);
        tailoring[4*i]=Math.round(irisRadius*32);
        tailoring[4*i+1]=body.fitIndex+1;
        // Light reflected from the lid into the edge of the wet cornea.
        tailoring[4*i+2]=Math.round(face.r*127);
      }
      skin[4*i]=vertices.getUint8(k+6);
      skin[4*i+1]=vertices.getUint8(k+7);
      weights[4*i+1]=vertices.getUint8(k+8);
      weights[4*i]=255-weights[4*i+1];
      palette[swatch].toArray(colors,i*3);
      if(material==="lash"){
        // The lash roots thin out over the tear duct and outer corner.
        const fade=.084+.38*smoothstep(Math.abs(Math.abs(x)-35),9,17);
        colors[3*i]=lerp(colors[3*i],face.r,fade);
        colors[3*i+1]=lerp(colors[3*i+1],face.g,fade);
        colors[3*i+2]=lerp(colors[3*i+2],face.b,fade);
      }
      if(material==="mouth"){
        // The mouth strip's two rows follow independent, curved boundaries.
        // Interpolate the tooth line between them as the jaw opens.
        detail[2*i+1]=skin[4*i]===jawIndex || skin[4*i+1]===jawIndex ? -16 : 16;
      }
      if (material==="lip" || material==="lowerLip"){
        // Let the outer edge of the vermilion blend back into skin.
        const h=Math.abs(y-649)/(1+7*Math.max(0,1-(x/30)**2)**.78);
        const fade=smoothstep(h,.49,.94)*.62;
        const corner=smoothstep(Math.abs(x),20,31);
        // Follow the beard into the moustache at the upper margin.
        const boundary=material==="lip" ? 1 : .93;
        const beard=clampDensity(body.f.beard)*(.91+.24*corner)*boundary;
        const skin=(c:number,hair:number)=>lerp(c*.91,hair,beard)*(.99-.34*corner);
        const blend=fade+(1-fade)*.66*corner;
        tailoring[4*i]=tile;
        detail[2*i+1]=Math.round((material==="lip" ? 1 : -1)*128*Math.min(1,h));
        colors[i*3]=lerp(colors[i*3],skin(face.r,body.hair.r),blend);
        colors[i*3+1]=lerp(colors[i*3+1],skin(face.g,body.hair.g),blend);
        colors[i*3+2]=lerp(colors[i*3+2],skin(face.b,body.hair.b),blend);
        for(let c=0;c<3;c++)colors[i*3+c]*=1-.35*beard*(.45+.55*corner);
      }
      if (part==="base" && material==="skin" && y>650 && Math.abs(x)>75 && Math.abs(z)<30){
        const bowl=bell(y-687,17)*bell(z-5,10);
        const shade=.94-.36*bowl-.17*bell(y-665,8);
        colors[i*3]*=shade;
        colors[i*3+1]*=shade*.88;
        colors[i*3+2]*=shade*.86;
      }else if (material==="skin" && y>500 && y<665){
        const muscle=bell(Math.abs(x)-22-.45*(y-540),9)*bell(y-582,36);
        const hollow=bell(x,19)*bell(y-549,21);
        const occlusion=1-.59*bell(y-611,41)-.26*bell(y-538,15)
          +smoothstep(z,3,45)*(.12*muscle-.17*hollow);
        for(let c=0;c<3;c++)colors[i*3+c]*=occlusion;
      }
      if (material==="hair"||material==="lock"){
        // Reserve the metalness byte of hanging hair for the coverage
        // gradient of its solid interior. Guides overwrite it below.
        const hem=part==="bob" ? 604 : part==="coils" ? 545 :
          part==="waves" || part==="longHair" ? 506 : 0;
        if(hem)tailoring[4*i+1]=Math.round(255*(1-smoothstep(y,hem-8,hem+42)));
        const root=bell(y-778,29)*smoothstep(z,42,116);
        // Darker growth along the crown and beneath a light side part.
        // Vary the transition with the sweep, leaving the loose ends sunlit.
        const highlight=smoothstep(body.hair.r,.095,.47);
        const growth=highlight*bell(x-32,59)*smoothstep(y,750,818);
        const strand=(part==="beard"?1.43:1.13)+.078*Math.sin(x*.62+z*.74)+.098*Math.cos(x*.13+y*.041)
          +.18*bell(y-807,52)*bell(z-62,47)-(.21+.32*highlight)*root-.46*growth;
        for(let c=0;c<3;c++)colors[i*3+c]*=strand;
        if(part==="beard"){
          // Keep isolated wisps from turning into black flecks over the
          // finer stubble texture at the sides of the jaw.
          const fade=.17*(1-smoothstep(y,639,662));
          colors[3*i]+=fade*face.r;
          colors[3*i+1]+=fade*face.g;
          colors[3*i+2]+=fade*face.b;
        }
        if((part==="volume" || part==="crop") && y>730 && z>38){
          // As the roots break the surface of the upper forehead, some
          // skin is visible between the shortest hairs.
          const depth=Math.hypot(1.25*x,z-4)-115+.009*(y-754)**2;
          const fade=.32*(1-smoothstep(depth,-1,4))*smoothstep(y,731,762)*(1-smoothstep(y,788,807));
          colors[3*i]=lerp(colors[3*i],face.r,fade);
          colors[3*i+1]=lerp(colors[3*i+1],face.g,fade);
          colors[3*i+2]=lerp(colors[3*i+2],face.b,fade);
        }
        if(part==="crop" && body.f.style==="crop"){
          const taper=(1-smoothstep(y,702,786))*smoothstep(Math.abs(x),50,82);
          const fade=taper*(.83+.16*Math.sin(x*31+y*17+z*19));
          colors[3*i]=lerp(colors[3*i],face.r*.69,fade);
          colors[3*i+1]=lerp(colors[3*i+1],face.g*.68,fade);
          colors[3*i+2]=lerp(colors[3*i+2],face.b*.67,fade);
        }
      }else if(material==="shirt" || material==="denim"){
        const folds=.975+.04*Math.sin(31*x+61*y+7*z)-.25*bell(y-466,70)*bell(Math.abs(x)-98,44)-.095*bell(y-93,27)-.13*bell(y-204,23)*bell(Math.abs(x)-190,56);
        for(let c=0;c<3;c++)colors[i*3+c]*=folds;
      }
      if (material==="nostril"){
        // Let the opening recede into the surrounding wing. Match each
        // person's pigment at the rim, including in a three-quarter view.
        const u=(Math.abs(x)-4.45)/11.5;
        const rim=Math.sin(Math.PI*THREE.MathUtils.clamp(u,0,1))**.58;
        const center=670.49-1.09*u+rim*(.51+.74*Math.cos(3*u));
        const distance=Math.hypot((u-.5)*2.1,(y-center)/2.3);
        const edge=smoothstep(distance,.16,1.04);
        colors[3*i]=face.r*(.155+.61*edge);
        colors[3*i+1]=face.g*(.112+.59*edge);
        colors[3*i+2]=face.b*(.098+.565*edge);
      }
      if (material==="face" && z>16) tintFace(body,x,y,z,colors,i*3);
      if (part==="base" && skinOcclusion[i]) {
        // Light can still reach a deep fold by scattering through
        // neighboring skin, especially at longer wavelengths.
        const shadow=skinOcclusion[i]/255;
        if(material==="face")tailoring[4*i+1]+=8*Math.round(31*shadow);
        colors[3*i]*=1-.67*shadow;
        colors[3*i+1]*=1-.83*shadow;
        colors[3*i+2]*=1-.91*shadow;
      }
      if (material==="face" && body.f.style==="crop" && y>705){
        // A tapered cut still shows short stubble where the close-fitting
        // scalp meets the side of the head, especially behind the temple.
        const taper=smoothstep(Math.abs(x),61,81)*smoothstep(y-.45*Math.max(z-21,0),706,774);
        colors[3*i]*=1-.84*taper;
        colors[3*i+1]*=1-.79*taper;
        colors[3*i+2]*=1-.72*taper;
      }
    }
    if(part==="features"){
      featureStart=start;
      // The grid follows the eyelash line from the inner to outer corner.
      // Reuse the unused strand attribute on corneas for distance from the
      // rims, independent of the moving gaze. Both eyelids have a UV strip.
      for(const [offset,cols,rows,region] of template.eyePatches){
        for(let k=0;k<cols*rows;k++){
          const v=start+offset+k;
          const row=Math.floor(k/cols)/(rows-1);
          const index=10*(offset+k);
          const x=vertices.getInt16(index,true)/4;
          if(region===0){
            hairTangent[3*v]=Math.round((Math.abs(x)-35)*127/16.25);
            hairTangent[3*v+1]=Math.round((row*2-1)*127);
            hairTangent[3*v+2]=Math.sign(x)*127;
          }else{
            const upper=region===1;
            const h=upper ? row : 1-row;
            const y=vertices.getInt16(index+2,true)/4;
            const z=vertices.getInt16(index+4,true)/4;
            tailoring[4*v]=tile;
            tailoring[4*v+2]=252;
            tailoring[4*v+3]=upper ? 16 : 17;
            detail[2*v+1]=Math.round(region*h*7*16);
            // The rim fits this eye but the root belongs to the socket.
            // Match the skull deformation and complexion at the junction.
            const root=smoothstep(h,.47,.93);
            const joint=scale(x,y,z-.57,"base","face");
            pos[v*3]=lerp(pos[v*3],joint.x,root);
            pos[v*3+1]=lerp(pos[v*3+1],joint.y,root);
            pos[v*3+2]=lerp(pos[v*3+2],joint.z,root);
            tintFace(body,x,y,z,colors,3*v);
            // Vary the hood of the upper lid with the portrait's brow
            // height and opening, holding both attachment loops fixed.
            if(upper)pos[v*3+2]+=.001*hood*bell(Math.abs(x)-35,15)*Math.sin(Math.PI*h)*bell(h-.54,.23);
            const warmth=(1-root)*(upper ? .069 : .062);
            colors[3*v]*=1+warmth;
            colors[3*v+1]*=1-warmth;
            colors[3*v+2]*=1-warmth;
          }
        }
      }
    }
    // Carry a seam-free circular coordinate along each swept lock, so
    // highlights and fine fibers turn with curls and follow long waves.
    if(visibility){
      let ring=0;
      for(const [offset,size,sides] of template.strands[part as keyof typeof template.strands]){
        const first=start+offset;
        // Measure the thickest ring on this fitted lock in millimetres.
        // Use one frequency per lock so fibers flow without twisting.
        let diameterSq=0;
        for(let k=0;k<size;k+=sides){
          const a=3*(first+k), b=a+3*(sides>>1);
          const dx=pos[a]-pos[b],dy=pos[a+1]-pos[b+1],dz=pos[a+2]-pos[b+2];
          diameterSq=Math.max(diameterSq,dx*dx+dy*dy+dz*dz);
        }
        const radius=Math.max(1,Math.min(255,Math.round(Math.sqrt(diameterSq)*4000)));
        const seed=(Math.imul(first+9,2654435761)>>>24);
        for(let k=0;k<size;k++){
          const v=first+k;
          const a=2*Math.PI*(k%sides)/sides;
          // Angle locates each fiber. Radius encodes how much of the
          // hemisphere around the lock is open to the room's light.
          const light=1024+192*visibility[ring+Math.floor(k/sides)];
          detail[2*v]=Math.round(Math.sin(a)*light);
          detail[2*v+1]=Math.round(Math.cos(a)*light);
          tailoring[4*v]=radius;
          tailoring[4*v+1]=seed;
          tailoring[4*v+2]=Math.round(126*Math.floor(k/sides)/(size/sides-1));
          tailoring[4*v+3]=68;
          // Central differences along the fitted strand give a smooth
          // direction through bends. Interpolate this across triangles
          // instead of deriving a separate reflection per polygon.
          const prev=3*(k<sides?v:v-sides), next=3*(k+sides>=size?v:v+sides);
          const x=pos[next]-pos[prev], y=pos[next+1]-pos[prev+1], z=pos[next+2]-pos[prev+2];
          const factor=127/(Math.sqrt(x*x+y*y+z*z)||1);
          hairTangent[v*3]=Math.round(x*factor);
          hairTangent[v*3+1]=Math.round(y*factor);
          hairTangent[v*3+2]=Math.round(z*factor);
        }
        ring+=size/sides;
      }
    }
  }
  if(body.f.style!=="bald")shadeHairline(pos,tailoring,colors,body.height);
  const g = new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(indices,1));
  g.setAttribute("hairTangent",new THREE.BufferAttribute(hairTangent,3,true));
  g.setAttribute("detail",new THREE.BufferAttribute(detail,2));
  g.setAttribute("position",new THREE.BufferAttribute(pos,3));
  g.setAttribute("tailoring",new THREE.BufferAttribute(tailoring,4,true));
  g.setAttribute("skinIndex",new THREE.BufferAttribute(skin,4));
  g.setAttribute("skinWeight",new THREE.BufferAttribute(weights,4,true));
  g.computeVertexNormals();
  // Several locks share a highlight, especially over a curl. Blend their
  // normals into the larger shape of the hair while retaining strand detail.
  const normal=g.attributes.normal, strandNormal=new THREE.Vector3(), radial=new THREE.Vector3();
  // Blender projected each lid onto a triangle of the base (first) part.
  // Use this employee's actual skin normals and pigments along the seam.
  // Keep the raised roll at the lash line and the corneal contact intact.
  let link=0;
  for(const [offset,cols,rows,region] of template.eyePatches){
    if(!region)continue;
    for(let k=0;k<cols*rows;k++,link+=8){
      const v=featureStart+offset+k;
      const h=Math.abs(detail[2*v+1])/112;
      const side=smoothstep(Math.abs(Math.abs(detail[2*v]/16)-35),10,16.5);
      const blend=Math.max(side,smoothstep(h,.23,region<0?.69:.76));
      const a=3*anchors.getUint16(link,true), b=3*anchors.getUint16(link+2,true), c=3*anchors.getUint16(link+4,true);
      const u=anchors.getUint8(link+6)/255, w=anchors.getUint8(link+7)/255;
      for(let axis=0;axis<3;axis++){
        const i=3*v+axis;
        const n=normal.array;
        const pad=n[a+axis]*u+n[b+axis]*w+n[c+axis]*(1-u-w);
        const tint=colors[a+axis]*u+colors[b+axis]*w+colors[c+axis]*(1-u-w);
        n[i]=lerp(n[i],pad,blend);
        colors[i]=lerp(colors[i],tint,blend);
      }
      radial.fromBufferAttribute(normal,v).normalize();
      normal.setXYZ(v,radial.x,radial.y,radial.z);
    }
  }
  // A large campus has up to 169 rigs. Upload normalized colors and
  // weights once, keeping the high precision positions for facial motion.
  const packedColor=new Uint8Array(colors.length);
  for(let k=0;k<colors.length;k++)packedColor[k]=Math.min(255,Math.round(colors[k]*255));
  g.setAttribute("color",new THREE.BufferAttribute(packedColor,3,true));
  for(let v=0;v<count;v++){
    const finish=tailoring[4*v+3];
    if(finish===12 || finish===13){
      // Fade the glossy roll back into the surrounding muzzle.
      const weight=Math.max(smoothstep(Math.abs(detail[2*v+1]),48,104),
        smoothstep(Math.abs(detail[2*v]),282,451));
      radial.set(pos[3*v]*10,finish===12 ? -.2 : .035,1).normalize();
      strandNormal.fromBufferAttribute(normal,v).lerp(radial,.84*weight).normalize();
      normal.setXYZ(v,strandNormal.x,strandNormal.y,strandNormal.z);
      continue;
    }
    if(finish!==68)continue;
    const x=pos[v*3],y=pos[v*3+1]/body.height,z=pos[v*3+2];
    radial.set(x,Math.max(0,y-.728),z*.82).normalize();
    strandNormal.fromBufferAttribute(normal,v).lerp(radial,.42+.36*smoothstep(y,.574,.752)).normalize();
    normal.setXYZ(v,strandNormal.x,strandNormal.y,strandNormal.z);
  }
  return g;
}

export function employeeRig(o: OfficeObjects, parent: THREE.Group, id: string, portrait?: ModelPortrait) {
  const body = anatomy(id,portrait);
  const material = o.staffMaterial(body.fitIndex);
  const mesh = new THREE.SkinnedMesh(geometryFor(body),material);
  mesh.userData.unbatched=true;
  mesh.castShadow=mesh.receiveShadow=true;
  const joints: Record<string,THREE.Bone> = {};
  const rest: Record<string,THREE.Vector3> = {};
  for (const [name,values] of Object.entries(template.bones)) {
    const [base,x,y,z] = values as [string|null,number,number,number];
    const bone = new THREE.Bone();
    bone.name=name;
    rest[name]=body.scale(x,y,z).clone();
    bone.position.copy(rest[name]);
    if (base) bone.position.sub(rest[base]);
    (base ? joints[base] : mesh).add(bone);
    joints[name]=bone;
  }
  // A non-deforming target shares the skeleton texture. Each worker can
  // track their own display without per-person shader programs or lights.
  const screen=new THREE.Bone();
  screen.name="displayTarget";
  mesh.add(screen);
  joints.displayTarget=screen;
  mesh.bind(new THREE.Skeleton(Object.values(joints)));
  // Allow for hands raised, seated poses and a complete running stride.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,1,0),1.45);
  if (typeof portrait === "string") {
    const { accessory } = founderLook(portrait);
    const fabric = (bone: THREE.Bone, x:number,y:number,z:number,w:number,h:number,d:number,color:string) => {
      const part = o.sphere(bone,x,y,z,1,color);
      part.scale.set(w,h,d);
      part.userData.unbatched = true;
      return part;
    };
    if (accessory === "phones") {
      for (const side of [-1,1]) fabric(joints.neck,side*.095,.018,.056,.036,.066,.059,"#17191e");
      fabric(joints.neck,0,.033,-.069,.13,.028,.044,"#24242a");
    } else if (accessory && accessory !== "cap") {
      const cloth = accessory === "beanie" ? "#39342f" : accessory === "turban" ? "#162e52" : "#34353c";
      fabric(joints.head,0,.146,-.018,.116,.103,.131,cloth);
      for (const side of [-1,1]) {
        fabric(joints.head,side*.041,.136,-.008,.083,.042,.131,cloth).rotation.z = side*(accessory === "turban" ? .39 : .05);
        if (accessory === "scarf") {
          fabric(joints.head,side*.089,.067,-.035,.04,.115,.107,cloth);
          fabric(joints.neck,side*.024,.027,.012,.109,.062,.106,cloth).rotation.z=side*.35;
        }
      }
    }
  }
  parent.add(mesh);
  return {mesh,joints,height:body.height,features:body.f};
}
