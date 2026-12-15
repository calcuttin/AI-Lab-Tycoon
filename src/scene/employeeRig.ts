import { founderLook, type ModelPortrait } from "../data/founderLooks";
import {surfaceBytes} from "./employeeSurface";
import * as THREE from "three";
import { inflateSync } from "three/addons/libs/fflate.module.js";
import template from "./employeeMesh.json";
import { identitySeed, staffAppearance } from "../data/employeeIdentity";
import type { OfficeObjects } from "./officeObjects";

import { portraitFeatures, type Features } from "../data/portraitFeatures";

type Part = keyof typeof template.parts;
const unpacked = new Map<Part, { vertices: DataView; triangles: Uint16Array }>();
function partData(name: Part) {
  let result = unpacked.get(name);
  if (!result) {
    const [columns, deltas] = template.parts[name].map(str =>
      inflateSync(Uint8Array.from(atob(str), c => c.charCodeAt(0))));
    // Undo the exporter's byte shuffle and index deltas once per shared part.
    const bytes = new Uint8Array(columns.length);
    let cursor = 0;
    for (let column = 0; column < 10; column++)
      for (let j = column; j < bytes.length; j += 10) bytes[j] = columns[cursor++];
    const triangles = new Uint16Array(deltas.length / 2);
    let index = 0;
    for (let j = 0; j < triangles.length; j++) {
      index = (index + deltas[2*j] + deltas[2*j+1]*256) & 65535;
      triangles[j] = index;
    }
    result = { vertices: new DataView(bytes.buffer), triangles };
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
    case "up": return ["volume","swept","bun","tendrils"];
    case "loose": return ["volume","bun","tendrils","curls"];
    case "long": return ["volume", Math.abs(f.sweep) < .4 ? "swept" : "part","longHair"];
    case "curls": return ["volume","curls"];
    case "curlyBob": return ["volume","curls","bob","tendrils"];
    case "tousled": return ["volume","part","curls"];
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

// Fit the entire head in the same coordinate system, including the attachment
// points for brows, hair and eyewear. Narrow local changes follow the curved
// surfaces of the eye sockets and muzzle to avoid gaps in profile.
function fitHead(f: Features, p: THREE.Vector3, part?: Part, material?: string) {
  const {x,y,z} = p;
  const side = Math.sign(x);
  const a = Math.abs(x);
  const front = smoothstep(z,40,88);
  const cheek = bell(y-691,41);
  const lower = smoothstep(706-y,0,75);
  const chin = smoothstep(650-y,0,50);
  let width = lerp(f.temple,f.cheek,cheek);
  width = lerp(width, lerp(f.jaw,f.chin,chin),lower);
  // Blend long hair into the shoulder area without squeezing the ends.
  const hair = material === "lock" || material === "hair";
  const brow = part === "features" && material === "hair";
  const eyes = part === "features" && !brow && material !== "nostril";
  const lips = part === "smile" || part === "grin";
  if (hair && !brow && part !== "beard") {
    width = lerp(f.temple,width,smoothstep(y,610,706));
    if (part==="part" || part==="swept" || part==="tendrils") p.x += f.tilt * 3 * bell(y-799,45);
    if (part==="coils" || part==="curls" || part==="waves") {
      p.x *= 1 + .068*Math.sin(y*.045 + z*.012 + f.smile);
      p.y += 6*Math.sin(x*.04 + f.tilt);
    }
    if (part==="bun") p.x += f.tilt*6;
    if (part==="waves" || part==="longHair" || part==="bob" || part==="locs") {
      const drape = smoothstep(781-y, 0, 128);
      const tuck = Math.max(0, -side*f.sweep) * drape * smoothstep(z,-50,67);
      p.z -= tuck * 83;
      p.x *= 1 + (f.volume - 1)*drape;
      p.x += side * (9*tuck + drape * 7*Math.sin(y*.032+f.tilt));
      p.y += Math.min(0, y-702)*(f.fall-1) + 36*tuck;
    }
    if (part==="part" && f.sweep>0) p.x = -p.x;
    p.x *= width;
    return;
  }
  if (eyes || brow) {
    const offset = f.spacing + (a-35)*(f.eyes-1);
    p.x += side*offset;
    p.z -= offset*a*.014;
    if (brow) {
      const center = a < 26 ? 735+(a-16)*.1 : a<40 ? 736+(a-26)/14 : a<51 ? 737-(a-40)*2/11 : 735-(a-51)*5/9;
      p.y += (y-center)*(f.brow-1)+f.browHeight+f.arch*bell(a-45,13)+side*f.tilt*.42;
    } else {
      p.y += (y-712)*(f.aperture-1) + f.lift*(a-35)/19;
    }
  }
  if (lips) {
    p.x *= f.lips;
    p.y += (y-649)*(f.fullness-1)*.76 + f.tilt*x/28;
    p.z += (x*x-p.x*p.x)*.009;
  }
  if (material === "face" || (part==="features" && material==="nostril")) {
    const nose = bell(y-680,19)*bell(x,21)*front;
    p.x += x*(f.nose-1)*nose*1.35;
    p.y -= f.length*nose;
    p.z += f.depth*nose;
    if (material === "face") {
      // Soften the jaw angle and hollow the temples very slightly.
      p.x *= 1 - .045*bell(y-651,29) - .025*bell(y-733,18);
      p.z += 1.8*bell(a-29,20)*bell(y-671,19)*front;
    }
  }
  if (part === "beard") {
    const density = (f.beard-3);
    p.y += density * Math.min(0,y-653)*.125;
    p.z += density*1.4;
  }
  p.x *= width;
  p.y += (y-712)*(f.lower-1)*smoothstep(712-y,0,42);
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
  if (photo) Object.assign(f, { hair: photo.hair, style: photo.style, beard: photo.beard, bangs: false });
  // A fully expanded campus can outgrow the 50 available portraits.
  // Small, stable offsets keep the likeness if two hires share a tile.
  const variation = identitySeed(id + "/sculpt");
  const offset = (shift: number) => ((variation >>> shift) & 31) / 15.5 - 1;
  f.cheek += offset(0) * .027;
  f.jaw += offset(5) * .043;
  f.lower += offset(10) * .029;
  f.browHeight += offset(15) * 1.2;
  f.tilt += offset(20) * .85;
  f.spacing += offset(25) * 1.1;
  const narrow = [0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,34,35,37,39,41,43,46,48,49].includes(tile);
  const neckline = photo?.neckline ?? (!f.style ? (seed%2 ? "knit" : "open") : tile===7 ? "hood" :
    [2,6,11,14,19,24,26,28,31,38,40,43,48].includes(tile) ? "knit" : "open");
  const parts: Part[] = ["base",neckline,neckline==="open" && seed%3!==1 ? "rolled" : "long",
    "features", f.smile>=5 ? "grin" : "smile", ...hairstyle(f,look.cut)];
  if (neckline==="open" && seed%4!==2)parts.push("pocket");
  if (parts.includes("rolled") && seed%2===0)parts.push("watch");
  if (photo?.accessory === "cap") parts.push("cap");
  if (f.bangs) parts.push("fringe");
  if (look.glasses) parts.push(f.square ? "square" : "glasses");
  if (f.beard >= 2) parts.push("beard");
  if ([0,4,6,10,12,16,18,22,32,35,37,43,48].includes(tile)) parts.push("jewelry");
  const skin = f.skin ?? look.skin, hair = f.hair ?? look.hair;
  const colors: Record<string,string> = {
    skin, face:skin, ear:skin, nostril:"#60352a", lip:narrow ? "#a64646" : "#874135", ivory:"#d1beae",
    eye:"#251b1c", iris:[4,9,12,21,34,44].includes(tile) ? "#48655e" : "#623929",
    glint:"#fffaf2", lash:"#482631", shirt:look.shirt, hem:look.shirt, button:"#c19762",
    top:[7,13,21,33,47].includes(tile) ? "#31353a" : "#f0e5d3",
    denim:["#354560","#3e4343","#293449","#505465"][seed%4], stitch:"#59616b",
    shoe:["#744633","#494443","#b8a488"][(seed>>4 & 7)%3],sole:"#e8dcc9",
    hair, lock:hair, frame:[2,16,34,47].includes(tile) ? "#916c44" : "#211f21",
  };
  const palette = template.materials.map(name => new THREE.Color(colors[name]).multiplyScalar(
    name === "lock" ? 1.53 : name === "hem" || name === "ear" ? .69 : 1));
  const width = (narrow ? .845 : .96) + ((seed>>>5)%9-4)*.012;
  const waist=offset(4)*.095, shoulders=offset(12)*.059;
  const height = (narrow ? .96 : 1.02) + ((seed>>>9)%9-4)*.008;
  const point = new THREE.Vector3();
  function scale(x: number,y: number,z: number,part?: Part,material?: string) {
    const head = smoothstep(y,560,606);
    point.set(x,y,z);
    if (y>=605 || (part && ["waves","longHair","bob","locs","coils","tendrils"].includes(part))) {
      fitHead(f,point,part,material);
    }
    point.x *= lerp(lerp((width+1)/2,width,smoothstep(y,50,300)),1,head);
    // Independent shoulder span and waist fullness. Apply the same fit to
    // the sleeve pivots and pattern pieces to keep the joint sockets seated.
    const chest=shoulders*bell(y-465,112);
    const middle=waist*bell(y-168,159)*bell(x,162);
    point.x*=1+chest+middle;
    point.z*=1+middle*.74;
    point.y *= height;
    point.z *= lerp((width+1)/2,1,head);
    return point.multiplyScalar(.001);
  }
  return { parts, scale, palette, height, f, hair: new THREE.Color(hair) };
}

function tintFace(body: ReturnType<typeof anatomy>, x: number, y: number, z: number, colors: Float32Array, offset: number) {
  const { f, hair } = body;
  const a = Math.abs(x);
  const cheek = bell(a-52,25)*bell(y-682,17);
  const socket = bell(a-36,26)*bell(y-717,15);
  const crease = bell(a-45,20)*bell(y-696,3)+bell(a-34,4)*bell(y-656,13);
  const underNose=bell(x,15)*bell(y-668,3);
  const temple=bell(a-69,15)*bell(y-729,27);
  const shade = (.85+.15*smoothstep(y,604,662))*(1-.159*socket-.053*f.age*crease-.13*underNose-.075*temple);
  colors[offset] *= shade*(1+cheek*.07);
  colors[offset+1] *= shade*(1-cheek*.10);
  colors[offset+2] *= shade*(1-cheek*.1);
  if (f.freckles && y>669 && y<702 && Math.sin(x*73+y*89)>.87)
    for (let c=0;c<3;c++) colors[offset+c] *= .88;
  if (!f.beard) return;
  const edge = 627+Math.min(58, a*.72)+f.beard*2;
  const beard = (1-smoothstep(y,edge-10,edge+3))*smoothstep(z,16,48);
  const stubble = clampDensity(f.beard)*Math.max(beard, bell(x,23)*bell(y-662,6));
  colors[offset]=lerp(colors[offset],hair.r,stubble);
  colors[offset+1]=lerp(colors[offset+1],hair.g,stubble);
  colors[offset+2]=lerp(colors[offset+2],hair.b,stubble);
}

function clampDensity(beard: number) {
  return [.0,.21,.45,.69,.94][beard];
}

// Each 10-byte Blender vertex contains three signed coordinates in quarter
// millimetres, two bone indices, one blend weight and a material index.
// Assemble all selected parts into one skinned draw call per person.
function geometryFor(body: ReturnType<typeof anatomy>) {
  const streams = body.parts.map(partData);
  const count = streams.reduce((n,p) => n+p.vertices.byteLength/10,0);
  const indices = new Uint16Array(streams.reduce((n,p)=>n+p.triangles.length,0));
  const pos = new Float32Array(count*3), colors = new Float32Array(count*3);
  const tailoring=new Uint8Array(count*4);
  const skin = new Uint8Array(count*4), weights = new Float32Array(count*4);
  const { palette, scale } = body;
  let i=0, j=0;
  for (const [partIndex,{vertices, triangles}] of streams.entries()) {
    const part = body.parts[partIndex];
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
      scale(x,y,z,part,material).toArray(pos,i*3);
      skin[4*i]=vertices.getUint8(k+6);
      skin[4*i+1]=vertices.getUint8(k+7);
      weights[4*i+1]=vertices.getUint8(k+8)/255;
      weights[4*i]=1-weights[4*i+1];
      palette[swatch].toArray(colors,i*3);
      if (material==="hair"||material==="lock"){
        const strand=.99+.16*Math.sin(x*.62+z*.74)+.11*Math.cos(x*.13+y*.041);
        for(let c=0;c<3;c++)colors[i*3+c]*=strand;
      }else if(material==="shirt" || material==="denim"){
        const folds=.975+.05*Math.sin(31*x+61*y+7*z)-.095*bell(y-93,27)-.13*bell(y-204,23)*bell(Math.abs(x)-190,56);
        for(let c=0;c<3;c++)colors[i*3+c]*=folds;
      }
      if (material==="face" && z>16) tintFace(body,x,y,z,colors,i*3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(indices,1));
  g.setAttribute("position",new THREE.BufferAttribute(pos,3));
  g.setAttribute("tailoring",new THREE.BufferAttribute(tailoring,4,true));
  g.setAttribute("color",new THREE.BufferAttribute(colors,3));
  g.setAttribute("skinIndex",new THREE.BufferAttribute(skin,4));
  g.setAttribute("skinWeight",new THREE.BufferAttribute(weights,4));
  g.computeVertexNormals();
  return g;
}

export function employeeRig(o: OfficeObjects, parent: THREE.Group, id: string, portrait?: ModelPortrait) {
  const body = anatomy(id,portrait);
  const material = o.staffMaterial();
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
