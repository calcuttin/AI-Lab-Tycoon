import * as THREE from "three";
import type { Finish, Surfaces } from "../data/officeStyles";
import type { Piece } from "../data/floorPlan";
import type { OfficeObjects } from "./officeObjects";

type Paint = NonNullable<Piece["paint"]>;
type Part = keyof Paint | keyof Surfaces;
type Swatch = {mesh:THREE.Mesh; original:THREE.MeshStandardMaterial; part:Part; custom?:THREE.MeshStandardMaterial};

// Neutral grain maps are tinted in linear space by the material's base color.
function sample(o:OfficeObjects, material:Finish["material"], wide:boolean) {
  if(material==="Matte") return null;
  const map=o.texture(256,256,ctx=>{
    ctx.fillStyle="#f5f3ed";
    ctx.fillRect(0,0,256,256);
    let seed=47862;
    const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
    if(material==="Oak"||material==="Walnut") {
      for(let row=0;row<8;row++){
        const top=row*32, seam=rand()*256;
        ctx.fillStyle="#3a221424";
        ctx.fillRect(0,top,256,1);
        ctx.fillRect(seam,top,1,32);
        for(let i=0;i<48;i++) {
          const y=top+rand()*32;
          ctx.strokeStyle=i%3 ? "#34241116":"#ffffff69";
          ctx.lineWidth=rand()*1.36;
          ctx.beginPath();ctx.moveTo(0,y);
          ctx.bezierCurveTo(80,y+rand()*8-4,183,y+rand()*8-4,256,y);
          ctx.stroke();
        }
      }
    } else if(material==="Terrazzo"){
      for(let i=0;i<1250;i++){
        ctx.fillStyle=["#473b3188","#d0a571","#ffffff","#474e544d"][i%4];
        ctx.beginPath();
        ctx.ellipse(rand()*256,rand()*256,rand()*3+.45,rand()*2+.3,rand()*Math.PI,0,Math.PI*2);
        ctx.fill();
      }
    } else {
      for(let i=0;i<256;i++){
        ctx.fillStyle=i%2?"#171a2026":"#ffffff77";
        if(material==="Linen") ctx.fillRect(i,0,1,256);
        ctx.fillRect(0,i,256*rand()+85,1);
      }
    }
  });
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  if(wide) map.repeat.set(5,3.6);
  map.anisotropy=4;
  return map;
}

// Meshes in the office share cached materials. Keep the originals intact so
// resetting a surface (including a textured floor) is lossless.
export function finishes(o:OfficeObjects) {
  const maps=new Map<string,THREE.Texture|null>();
  const copies=new Set<THREE.MeshStandardMaterial>();
  function bind(swatches:Swatch[]) {
    return (paint:Paint & Surfaces={})=>{
      for(const s of swatches){
        const f=paint[s.part];
        if(!f){s.mesh.material=s.original;continue;}
        if(!s.custom){s.custom=s.original.clone();copies.add(s.custom);}
        const m=s.custom, wide=s.part==="floor"||s.part==="walls";
        const key=f.material+wide;
        if(!maps.has(key)) maps.set(key,sample(o,f.material,wide));
        const map=maps.get(key)??null;
        if(!!map!==!!m.map)m.needsUpdate=true;
        m.map=map;
        m.color.set(f.color);
        m.roughness=f.material==="Steel"?.28:f.material==="Linen"?.96:f.material==="Matte"?.82:.54;
        m.metalness=f.material==="Steel"?.72:0;
        s.mesh.material=m;
      }
    };
  }
  function piece(group:THREE.Group,p:Piece) {
    const swatches:Swatch[]=[];
    group.traverse(mesh=>{
      if(!(mesh instanceof THREE.Mesh)||!(mesh.material instanceof THREE.MeshStandardMaterial) ||
         mesh.material.map||mesh.material.emissive.getHex()||mesh.material.transparent && mesh.material.opacity<.2) return;
      let parent:THREE.Object3D|null=mesh;
      while(parent!==group && !parent?.userData.part)parent=parent!.parent;
      let part=parent.userData.part;
      if(part==="keep")return;
      if(!part) {
        const {width:w,height:h,depth:d}=mesh.geometry.parameters??{};
        if(p.kind==="desk" && (mesh.position.y<.75 || h>.5) && mesh.parent===group) part="base";
        else if(p.kind==="desk" && (w<1.4 || !w)) return;
        else if(p.kind==="equipment" && mesh.parent===group)part="base";
        else if(p.kind==="equipment" && (!(w>.54 || h>.54 || d>.54) || mesh.material.metalness>.25))part="detail";
        else if(p.kind==="sofa" && mesh.parent===group)part="base";
        else if(p.kind==="sofa" && (w<.9 && d<.8 || !w))part="detail";
        else if(p.kind==="board" && w===1.61)part="detail";
        else if(p.kind==="board" && w<.5 && h<.5)return;
        else if(p.kind==="plant" && mesh.parent!==group)return;
        else part="body";
      }
      swatches.push({mesh,original:mesh.material,part});
    });
    return bind(swatches);
  }
  function shell(room:THREE.Group,floor:THREE.Mesh,trim:string,originalTrim:string) {
    const swatches:Swatch[]=[];
    room.traverse(mesh=>{
      if(!(mesh instanceof THREE.Mesh)||!(mesh.material instanceof THREE.MeshStandardMaterial) ||
        mesh.material.transparent || mesh.material.emissive.getHex())return;
      const {width:w,height:h,depth:d}=mesh.geometry.parameters??{};
      const color="#"+mesh.material.color.getHexString();
      const part=mesh===floor || (h<.02 && w>4 && d>6) ? "floor" :
        color===trim || color===originalTrim || h<.32 && Math.max(w,d)>4 && mesh.position.y>1 ? "trim" :
        (h>2.65 && Math.max(w,d)>.42 && !mesh.material.map && mesh.material.metalness===0 || w>6 && h===4 || h>1 && d>3 && w<.25) ? "walls" : undefined;
      if(part)swatches.push({mesh,original:mesh.material,part});
    });
    return bind(swatches);
  }
  return {piece,shell,dispose(){
    copies.forEach(m=>m.dispose());
    maps.forEach(m=>m?.dispose());
  }};
}
