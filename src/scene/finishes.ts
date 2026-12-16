import * as THREE from "three";
import {surfaceMaps,type FinishKind} from "./surfaceMaps";
import type { Finish, Surfaces } from "../data/officeStyles";
import type { Piece } from "../data/floorPlan";
import type { OfficeObjects } from "./officeObjects";

type Paint = NonNullable<Piece["paint"]>;
type Part = keyof Paint | keyof Surfaces;
type Swatch = {mesh:THREE.Mesh; original:THREE.MeshStandardMaterial; part:Part; custom?:THREE.MeshStandardMaterial};

const surfaceKinds: Record<Exclude<Finish["material"],"Matte">,FinishKind>={
  Oak:"oak",Walnut:"oak",Steel:"steel",Linen:"linen",Terrazzo:"terrazzo",
};

// Meshes in the office share cached materials. Keep the originals intact so
// resetting a surface (including a textured floor) is lossless.
export function finishes(o:OfficeObjects) {
  const copies=new Set<THREE.MeshStandardMaterial>();
  function bind(swatches:Swatch[]) {
    return (paint:Paint & Surfaces={})=>{
      for(const s of swatches){
        const f=paint[s.part];
        if(!f){s.mesh.material=s.original;continue;}
        if(!s.custom){s.custom=s.original.clone();copies.add(s.custom);}
        const m=s.custom, wide=s.part==="floor"||s.part==="walls";
        const style=f.material==="Matte" ? {map:null,bumpMap:null,roughnessMap:null,metalness:0,roughness:.82}
          : surfaceMaps(o,wide && (f.material==="Oak"||f.material==="Walnut")?"boards":surfaceKinds[f.material],
              wide?3:1,wide?4:1);
        if(Boolean(m.map)!==Boolean(style.map)||Boolean(m.bumpMap)!==Boolean(style.bumpMap))m.needsUpdate=true;
        // A loaded worktop may have a scan normal in addition to the
        // authored grain. Switching finish replaces both surface layers.
        if(m.normalMap||m.aoMap){m.normalMap=null;m.aoMap=null;m.needsUpdate=true;}
        Object.assign(m,style);
        m.color.set(f.color);
        s.mesh.material=m;
      }
    };
  }
  function piece(group:THREE.Group,p:Piece) {
    const swatches:Swatch[]=[];
    group.traverse(mesh=>{
      if(!(mesh instanceof THREE.Mesh)||!(mesh.material instanceof THREE.MeshStandardMaterial) ||
         (mesh.material.map && !mesh.userData.paintable) || mesh.material.emissive.getHex() ||
         mesh.material.transparent && mesh.material.opacity<.2) return;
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
        mesh.material.transparent || mesh.material.emissive.getHex() || mesh.userData.part==="keep")return;
      const {width:w,height:h,depth:d}=mesh.geometry.parameters??{};
      const color="#"+mesh.material.color.getHexString();
      const part=mesh.userData.shellPart ?? (mesh===floor || (h<.02 && w>4 && d>6) ? "floor" :
        color===trim || color===originalTrim || h<.32 && Math.max(w,d)>4 && mesh.position.y>1 ? "trim" :
        (h>2.65 && Math.max(w,d)>.42 && (!mesh.material.map || mesh.userData.paintable) && mesh.material.metalness===0 || w>6 && h===4 || h>1 && d>3 && w<.25) ? "walls" : undefined);
      if(part)swatches.push({mesh,original:mesh.material,part});
    });
    return bind(swatches);
  }
  return {piece,shell,dispose(){
    copies.forEach(m=>m.dispose());
  }};
}
