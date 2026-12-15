import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { textured } from "./surfaceMaps";
import type { OfficeObjects } from "./officeObjects";

export type XYZ = [number,number,number];
export const ink="#282a2b", ivory="#ede2cc", brass="#b28a53", chrome="#949999", walnut="#835535";
type Surface = "wood"|"woven"|"stone"|"mesh"|"steel"|"tile"|"cane";
const maps = new WeakMap<OfficeObjects,Map<string,THREE.Texture>>();
function painted(o:OfficeObjects,key:string,w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void){
  if(!maps.has(o)) maps.set(o,new Map());
  const cache=maps.get(o)!;
  if(!cache.has(key)) cache.set(key,o.texture(w,h,draw));
  return cache.get(key)!;
}

function surface(o:OfficeObjects,kind:Surface,color:string){
  if(kind==="wood")return textured(o,"oak",color);
  if(kind==="steel")return textured(o,"steel",color);
  if(kind==="woven")return textured(o,"linen",color);
  if(kind==="stone")return textured(o,"limestone",color);
  const map=painted(o,kind,384,192,c=>{
    c.fillStyle="#f6f3ed";c.fillRect(0,0,384,192);
    if(kind==="tile"){
      for(let y=0;y<192;y+=32){
        c.fillStyle="#988d7d";c.fillRect(0,y,384,1.7);
        for(let x=0;x<384;x+=96)c.fillRect(x+y%64*1.5,y,1.7,32);
      }
    }else{
      const step=kind==="mesh"?6:12;
      for(let y=0;y<192;y+=step){
        c.fillStyle="#0003";c.fillRect(0,y,384,step*.25);
        for(let x=0;x<384;x+=step){
          c.fillStyle=kind==="mesh"?"#232323":"#0002";
          c.fillRect(x+y%(step*2)/2,y,step*.66,step*.72);
        }
      }
    }
  });
  return new THREE.MeshStandardMaterial({map,color,bumpMap:map,bumpScale:kind==="tile"?.004:.0015,
    roughness:kind==="tile"?.32:.84});
}

// All details use metres in the station's own coordinates. Keep appliances,
// labels and fabric trim separate from the parts that players can repaint.
export function furnishing(o:OfficeObjects,g:THREE.Group){
  function box(x:number,y:number,z:number,w:number,h:number,d:number,c:string,part="keep",surfaceType?:Surface){
    if((surfaceType==="wood"||surfaceType==="stone"||surfaceType==="steel") && w>.58 && h>.035 && d>.28)
      return soft([x,y,z],[w,h,d],c,.012,part,surfaceType);
    const b=o.box(g,x,y,z,w,h,d,c);
    b.userData.part=part;
    if(surfaceType){
      b.material=surface(o,surfaceType,c);
      b.userData.paintable=part!=="keep";
    }
    return b;
  }
  function soft(at:XYZ,size:XYZ,c:string,r=.045,part="keep",kind?:Surface){
    const shape=o.geometry("rounded/"+size.join("/")+"/"+r,()=>new RoundedBoxGeometry(...size,r>.033?2:1,r));
    const m=o.mesh(g,shape,kind?
      surface(o,kind,c):o.material(c,.65),...at);
    m.userData.unbatched=!!kind;
    m.userData.part=part;
    m.userData.paintable=part!=="keep";
    return m;
  }
  function wire(path:XYZ[],r:number,color:string){
    const curve=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p)));
    const m=o.mesh(g,o.geometry("wire/"+r+"/"+path.join("/"),()=>new THREE.TubeGeometry(curve,path.length*3,r,6)),o.material(color,.53),0,0,0);
    m.userData.part="keep";
    return m;
  }
  function ring(x:number,y:number,z:number,r:number,tube:number,color:string){
    const m=o.mesh(g,new THREE.TorusGeometry(r,tube,6,24),o.material(color,.44),x,y,z);
    m.userData.part="keep";
    return m;
  }
  function glass(x:number,y:number,z:number,w:number,h:number,d:number,opacity=.18){
    const b=box(x,y,z,w,h,d,"#bbd7d7");
    b.material=new THREE.MeshStandardMaterial({transparent:true,opacity,depthWrite:false,color:"#a8cfcc",roughness:.15});
    b.castShadow=false;
    return b;
  }
  function label(x:number,y:number,z:number,w:number,h:number,text:string,bg=ivory,fg=ink){
    const map=painted(o,[text,bg,fg].join("/"),384,128,c=>{
      c.fillStyle=bg;c.fillRect(0,0,384,128);
      c.font='700 67px "DM Sans Variable", sans-serif';c.fillStyle=fg;c.textAlign="center";
      c.fillText(text,192,84,345);
    });
    const p=o.mesh(g,new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map}),x,y,z);
    p.castShadow=false;
    return p;
  }
  function potted(x:number,y:number,z:number,s=1){
    const p=o.group(g,x,z);
    p.position.y=y;p.scale.setScalar(s);p.userData.part="keep";
    o.cylinder(p,0,.086,0,.112,.084,.172,ivory);
    o.cylinder(p,0,.17,0,.107,.107,.009,"#563a24");
    o.leaves(p,true);
    return p;
  }
  function book(x:number,y:number,z:number,w:number,c:string){
    box(x,y+.026,z,w,.042,w*.68,ivory);
    for(const dy of [.004,.05])box(x,y+dy,z,w+.008,.007,w*.7,c);
    box(x-w/2,y+.026,z,.012,.052,w*.7,c);
  }
  function lamp(x:number,z:number){
    for(let i=0;i<3;i++){
      const leg=o.group(g,x,z,i*Math.PI*2/3);
      o.cylinder(leg,0,.75,.12,.016,.024,1.51,walnut).rotation.x=-.157;
    }
    o.cylinder(g,x,1.59,z,.174,.224,.302,ivory).material=o.glow("#ffdf9e");
    ring(x,1.44,z,.224,.009,brass).rotation.x=Math.PI/2;
  }
  return {box,soft,wire,ring,glass,label,potted,book,lamp};
}
