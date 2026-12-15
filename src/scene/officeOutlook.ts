import * as THREE from "three";
import type {OfficeObjects} from "./officeObjects";

import { textured } from "./surfaceMaps";

export function glassPane(o:OfficeObjects,parent:THREE.Group,geometry:THREE.BufferGeometry,
  x:number,y:number,z=0,name="Window glass"){
  const glass=o.sharedMaterial("architectural-glass",()=>{
    const material=new THREE.MeshStandardMaterial({
      color:"#91bfd0",roughness:.115,metalness:.34,transparent:true,
      opacity:.145,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:1.65
    });
    // A thin sheet has one optical surface. Preserve a clear head-on view,
    // with stronger reflected light at shallow angles on either side.
    material.forceSinglePass=true;
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
        float grazing = 1.0 - clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0);
        diffuseColor.a = mix(diffuseColor.a,0.74,pow(grazing,3.0));
        #include <opaque_fragment>`);
    };
    return material;
  });
  const pane=o.mesh(parent,geometry,glass,x,y,z);
  pane.name=name;
  pane.userData.part="keep";
  pane.castShadow=pane.receiveShadow=false;
  return pane;
}

export type Opening={x:number,width:number,sill:number,head:number,arch?:boolean,mullion?:boolean};

// The reveal, frame and pane use one contour. A hole in the masonry remains
// open from either side, including when all four walls are visible.
function contour(x:number,y:number,width:number,height:number,arch=false){
  const shape=new THREE.Shape();
  const r=width/2;
  shape.moveTo(x-r,y);
  shape.lineTo(x+r,y);
  if(arch)shape.absarc(x,y+height-r,r,0,Math.PI,false);
  else{
    shape.lineTo(x+r,y+height);
    shape.lineTo(x-r,y+height);
  }
  shape.closePath();
  return shape;
}

export function windowWall(o:OfficeObjects,parent:THREE.Group,
  wall:{x?:number,width:number,height:number,depth:number,color:string,frame:string,brick?:boolean},
  openings:Opening[]){
  const {x=0,width,height,depth,color,frame,brick}=wall;
  const body=o.geometry("wall/"+JSON.stringify([x,width,height,depth,openings]),()=>{
    const outline=contour(x,0,width,height);
    for(const bay of openings)outline.holes.push(contour(bay.x,bay.sill,bay.width,bay.head-bay.sill,bay.arch));
    const geo=new THREE.ExtrudeGeometry(outline,{depth,bevelEnabled:false,curveSegments:18});
    const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)-x)/width+.5,uv.getY(i)/height);
    return geo;
  });
  const material=textured(o,brick?"brick":"plaster",color,width/(brick?3.2:2.8),height/(brick?1.6:2.8));
  o.mesh(parent,body,material,0,0,-depth/2).userData.shellPart="walls";
  for(const {x:cx,width:w,sill,head,arch,mullion} of openings){
    const h=head-sill;
    const shape=o.geometry("glass/"+[w,h,!!arch],()=>arch?
      new THREE.ShapeGeometry(contour(0,-h/2,w,h,true),18):new THREE.PlaneGeometry(w,h));
    glassPane(o,parent,shape,cx,sill+h/2);
    const jamb=arch?h-w/2:h;
    for(const sign of [-1,1])
      o.box(parent,cx+sign*w/2,sill+jamb/2,0,.092,jamb,depth+.088,frame);
    if(arch){
      const curve=o.geometry("arch/"+w,()=>new THREE.TorusGeometry(w/2,.054,8,36,Math.PI));
      o.mesh(parent,curve,o.material(frame),cx,sill+jamb,0).scale.z=(depth+.088)/.108;
    }else o.box(parent,cx,head,0,w+.092,.092,depth+.088,frame);
    o.box(parent,cx,sill,0,w+.154,.098,depth+.19,frame);
    if(mullion)o.box(parent,cx,sill+h/2,0,.063,h,.122,frame);
  }
}

// A single draw per crown. Folded leaf clusters share geometry between
// trees but vary in orientation, spread and branch colour.
const crowns=new WeakMap<OfficeObjects,Map<boolean,THREE.BufferGeometry>>();
function crown(o:OfficeObjects,blossom:boolean){
  if(!crowns.has(o))crowns.set(o,new Map());
  const cache=crowns.get(o)!;
  if(cache.has(blossom))return cache.get(blossom)!;
  let seed=4923;
  const rand=()=> (seed=Math.imul(seed,16807)>>>0)/4294967296;
  const points:number[]=[],colors:number[]=[],indices:number[]=[];
  const palette=(blossom?["#a74635","#cf6e40","#dca656","#7d7137"]:["#345535","#607631","#8d983d","#426b42"]).map(c=>new THREE.Color(c));
  for(let branch=0;branch<23;branch++){
    const ang=branch*2.3999,r=.43+rand()*.38;
    const height=1.68+rand()*.91;
    const cx=Math.sin(ang)*r,cz=Math.cos(ang)*r;
    for(let leaf=0;leaf<68;leaf++){
      const a=rand()*Math.PI*2,b=rand()*Math.PI,l=rand()**.46*.52;
      const x=cx+Math.cos(a)*Math.sin(b)*l,y=height+Math.cos(b)*l,z=cz+Math.sin(a)*Math.sin(b)*l;
      const size=.062+.095*rand(),dx=size*Math.cos(a),dz=size*Math.sin(a);
      const n=points.length/3;
      points.push(x-dx,y-.06,z-dz,x-dz*.63,y+.043,z+dx*.63,x+dx,y+.083,z+dz,x+dz*.63,y+.033,z-dx*.63);
      indices.push(n,n+1,n+2,n,n+2,n+3);
      const c=palette[Math.floor(rand()*4)].clone().multiplyScalar((y-.71)*(.39+rand()*.45));
      for(let j=0;j<4;j++)colors.push(c.r,c.g,c.b);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  g.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  cache.set(blossom,g);
  return g;
}

export function plantTree(o:OfficeObjects,parent:THREE.Group,x:number,z:number,size:number,blossom=false){
  const tree=o.group(parent,x,z,x*2.4+z);
  tree.scale.setScalar(size);
  o.cylinder(tree,0,.525,0,.071,.142,2.17,"#594236");

  for(let i=0;i<7;i++){
    const branch=o.group(tree,0,0,i*2.4);
    o.cylinder(branch,0,1.488+i*.079,.267,.02,.061,1.12,"#5a4334").rotation.x=.53;
  }
  const leaves=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.84});
  const canopy=o.mesh(tree,crown(o,blossom),leaves,0,0,0);
  canopy.userData.unbatched=true;
  canopy.name="Canopy";
}


export function hedge(o:OfficeObjects,parent:THREE.Group,x:number,z:number,scale:number){
  const leaves=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.94});
  const shrub=o.mesh(parent,crown(o,false),leaves,x,-1.08*scale,z);
  shrub.userData.unbatched=true;
  shrub.scale.set(scale,scale*.93,scale);
  shrub.rotation.y=x*3+z;
}

// A small pool of spill on the pavement avoids adding one fragment light
// per lamp along the full campus promenade.
const pools=new WeakMap<OfficeObjects,THREE.MeshBasicMaterial>();
export function pavementLight(o:OfficeObjects,parent:THREE.Group,x:number,y:number,z:number,span:number){
  if(!pools.has(o)){
    const map=o.texture(128,128,c=>{
      const gradient=c.createRadialGradient(64,64,1,64,64,64);
      gradient.addColorStop(0,"#ffbf68a6");
      gradient.addColorStop(.46,"#ffb35b45");
      gradient.addColorStop(1,"#ffae4900");
      c.fillStyle=gradient;
      c.fillRect(0,0,128,128);
    });
    pools.set(o,new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.39}));
  }
  const light=o.mesh(parent,new THREE.PlaneGeometry(span,span),pools.get(o)!,x,y,z);
  light.rotation.x=-Math.PI/2;
  light.castShadow=light.receiveShadow=false;
  light.raycast=()=>{};
}
