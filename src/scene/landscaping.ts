import { benchX, benchZ, roadZ } from "./campusTransit";
import * as THREE from "three";
import type { OfficeObjects } from "./officeObjects";
import { pavementLight, plantTree } from "./officeOutlook";
import { textured } from "./surfaceMaps";

const iron="#344143", stone="#ccc5b4";
const tau=Math.PI*2;

// Clumps of arching rushes and flowering spikes, sharing one mesh per bed.
// Bake the darkening near the roots into the blades so they read from above.
export function borderPlants(o:OfficeObjects,parent:THREE.Group,x:number,y:number,z:number,w:number,d:number){
  const geometry=o.geometry("border-"+w+"-"+d,()=>{
    const p:number[]=[],rgb:number[]=[];
    let seed=1307;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const root=new THREE.Color("#304127");
    const tones=["#91a668","#adba6e","#799168","#c3ac67","#669278"].map(c=>new THREE.Color(c));
    const bloom=new THREE.Color("#af91cf");
    for(let i=0;i<w*d*9;i++){
      const cx=(random()-.5)*(w-.41),cz=(random()-.5)*(d-.36);
      const size=.19+random()*.29;
      const color=tones[Math.floor(tones.length*random())];
      for(let j=0;j<17;j++){
        const theta=tau*random(),vx=Math.sin(theta),vz=Math.cos(theta);
        const spike=j===0&&i%3===0;
        const len=(spike?.09:.26+random()*.49)*size,h=spike?size+.22:size*(.64+random()*.56);
        const bx=cx+vx*len*.35,bz=cz+vz*len*.35;
        const dx=.025*vz,dz=-.025*vx;
        p.push(cx,0,cz,bx+dx,h*.77,bz+dz,bx-dx,h*.77,bz-dz,
          bx-dx,h*.77,bz-dz,bx+dx,h*.77,bz+dz,cx+len*vx,h,cz+len*vz);
        for(const c of [root,color,color,...(spike?[bloom,bloom,bloom]:[color,color,color])])rgb.push(c.r,c.g,c.b);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
    g.setAttribute("color",new THREE.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();
    return g;
  });
  const material=o.sharedMaterial("rushes",()=>new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide}));
  const leaves=o.mesh(parent,geometry,material,x,y,z);
  leaves.name="Ornamental grasses";
  leaves.userData.unbatched=true;
  if(x<0)leaves.rotation.y=Math.PI;
}

export function parkBench(o:OfficeObjects,parent:THREE.Group,x:number,z:number){
  const bench=o.group(parent,x,z);
  for(const side of [-1,1]){
    const leg=side*.84;
    for(const depth of [-.2,.2])o.box(bench,leg,.228,depth,.074,.456,.075,iron);
    for(const height of [.421,.674])o.box(bench,leg,height,0,.072,.052,.62,iron);
    o.box(bench,leg,.56,-.216,.066,.25,.054,iron);
    o.box(bench,leg,.672,.26,.061,.67,.054,iron).rotation.x=.13;
  }
  const wood=textured(o,"oak","#a97347",1.4,.11);
  for(let i=0;i<5;i++){
    o.box(bench,0,.469,(i-2)*.114,2.06,.055,.1,iron).material=wood;
    if(i<3)o.box(bench,0,.65+i*.134,.197+i*.018,2.06,.114,.051,iron).material=wood;
  }
}

function waterFeature(o:OfficeObjects,room:THREE.Group,z:number,teal:string){
  const pool=o.group(room,0,z);
  const stonework=textured(o,"limestone","#d6cbb8",5,1);
  const rim=o.geometry("basin-rim",()=>new THREE.TorusGeometry(1.685,.097,8,56));
  o.mesh(pool,o.geometry("basin",()=>new THREE.CylinderGeometry(1.76,1.83,.53,56)),stonework,0,.28,0);
  o.mesh(pool,rim,stonework,0,.562,0).rotation.x=Math.PI/2;
  const water=o.material("#347f87",.14,.32);
  o.mesh(pool,o.geometry("basin-water",()=>new THREE.CircleGeometry(1.621,56)),water,0,.558,0).rotation.x=-Math.PI/2;
  o.cylinder(pool,0,1.1,0,.27,.54,1.17,teal);
  for(let j=0;j<3;j++){
    const ring=o.mesh(pool,o.geometry("sculpture",()=>new THREE.TorusGeometry(.85,.073,9,48)),o.material("#b28a53"),0,2.37,0);
    ring.rotation.y=j*Math.PI/3;
    ring.rotation.z=.6;
  }
  const arc=o.geometry("water-arc",()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    Array.from({length:13},(_,j)=>{
      const t=j/12;
      return new THREE.Vector3(0,1.44+1.47*t-2.38*t*t,.301+t*1.08);
    })),20,.021,6,false));
  const spray=new THREE.MeshStandardMaterial({color:"#ceeff1",transparent:true,opacity:.78,depthWrite:false,roughness:.16});
  const ripple=o.geometry("ripple",()=>new THREE.RingGeometry(.173,.186,24));
  for(let i=0;i<10;i++){
    const jet=o.group(pool,0,0,i*tau/10);
    o.mesh(jet,arc,spray,0,0,0).castShadow=false;
    const ring=o.mesh(jet,ripple,spray,0,.567,1.37);
    ring.rotation.x=-Math.PI/2;
    ring.castShadow=false;
    const bead=o.sphere(jet,0,0,0,.024,stone);
    bead.material=spray;
    bead.castShadow=false;
    o.animate(ring,t=>{
      const phase=(t*1.63+i*.37)%1;
      ring.scale.setScalar(.13+phase*.96);
      bead.position.set(0,1.44+1.47*phase-2.38*phase*phase,.301+phase*1.08);
    });
  }
}

export function campusWalk(o:OfficeObjects,room:THREE.Group,w:number,boulevard:number,trim:string[],night:boolean){
  const spread=w+6,span=spread*2+w-1;
  function pave(x:number,z:number,width:number,depth:number,top:number){
    const slab=o.box(room,x,top/2-.22,z,width,.44+top,depth,stone);
    slab.material=textured(o,"pavers","#d1c6b3",width/3.2,depth/3.2);
  }
  pave(0,boulevard,span,3.4,.04);
  pave(-.33,boulevard+4.78,5.19,6.43,.032);
  for(const side of [-1,1]){
    o.box(room,0,.041,boulevard+side*1.59,span,.009,.19,"#716f67");
    o.box(room,0,.042,boulevard+side*1.465,span,.009,.033,"#b28a53");
  }
  const concrete=textured(o,"concrete","#aaa797",2.7,.43);
  const mulch=textured(o,"concrete","#554331",4,1);
  for(const [wing,x] of [-spread,0,spread].entries()){
    pave(x,boulevard-3,2.62,4.2,.035);
    const marker=o.group(room,x+1.98,boulevard-2.26);
    o.box(marker,0,.52,0,1.11,1.89,.19,trim[wing]);
    o.box(marker,0,1.48,0,1.12,.035,.2,"#b28a53");
    o.sign(marker,"BUILDING "+"ABC"[wing],"LOBBY   /   LIFTS    01  –  04",1.09,.59,0,1.12,.098,true);
    for(const side of [-1,1]){
      const bench=x+side*benchX;
      pave(bench,boulevard+2.34,2.94,1.55,.031);
      parkBench(o,room,bench,boulevard+benchZ);
      const center=x+side*7.9;
      for(const dz of [-2.54,5.85]){
        const depth=dz<0?1.31:2.51;
        const z=boulevard+dz;
        o.box(room,center,-.1,z,8.21,.66,depth,stone).material=concrete;
        o.box(room,center,.234,z,7.99,.044,depth-.19,iron).material=mulch;
        borderPlants(o,room,center,.251,z,7.99,depth-.19);
      }
      for(let i=0;i<3;i++){
        const px=x+side*(4.8+i*3.1);
        plantTree(o,room,px,boulevard+5.85,1.19+i*.13,i===1);
        const lamp=o.group(room,px,boulevard-2.48);
        o.cylinder(lamp,0,.431,0,.108,.149,.43,iron);
        o.cylinder(lamp,0,1.47,0,.05,.069,2,iron);
        o.cylinder(lamp,0,2.46,0,.17,.079,.142,iron);
        const glass=o.cylinder(lamp,0,2.67,0,.164,.134,.31,stone);
        if(night){
          glass.material=o.glow("#ffe2a0");
          pavementLight(o,room,px,.055,boulevard-.86,3.92);
        }
        o.cylinder(lamp,0,2.87,0,.086,.232,.119,iron);
      }
    }
  }
  waterFeature(o,room,boulevard+6.25,trim[1]);
  // Frame the far side of the shuttle lane without enclosing the foothills.
  const road=boulevard+roadZ;
  const curb=textured(o,"limestone","#d2c8b3",span/3.2,.12);
  o.box(room,0,-.255,road+1.28,span,.265,.23,stone).material=curb;
  o.box(room,0,-.29,road+2.21,span,.225,1.63,stone)
    .material=textured(o,"pavers","#b4a991",span/3.2,.51);
  for(let i=-6;i<=6;i++){
    const x=i*6.76, z=road+3.8;
    borderPlants(o,room,x,-.28,z,6.72,1.3);
    plantTree(o,room,x+Math.cos(i*2)*1.2,z+1.13+Math.sin(i)*.92,1.53+.38*Math.sin(i*2),i%4===1);
    const bollard=o.group(room,x-2.82,z-.85);
    o.cylinder(bollard,0,.065,0,.063,.084,.65,iron);
    const glow=o.cylinder(bollard,0,.45,0,.058,.058,.12,stone);
    o.cylinder(bollard,0,.526,0,.068,.068,.032,iron);
    if(night){
      glow.material=o.glow("#ffda9d");
      pavementLight(o,bollard,0,-.171,-.67,2.4);
    }
  }
}

// Inward-facing distant foothills. Each ridge is one draw and disappears
// from behind if the overview camera pulls back outside the property.
export function foothills(o:OfficeObjects,scene:THREE.Scene,base:number,night:boolean){
  for(const far of [true,false]){
    const radius=far?138:96;
    const top=new THREE.Color(night?(far?"#24334a":"#223441"):(far?"#98aeb6":"#8c9d88"));
    const bottom=new THREE.Color(night?"#1d2c38":far?"#a8babc":"#738972");
    const vertices:number[]=[],tints:number[]=[],indices:number[]=[];
    for(let i=0;i<=480;i++){
      const a=i*tau/480,phase=far?.61:0;
      const height=(far?17:8)+Math.sin(a*5+phase)*2.97+Math.cos(a*9+phase*8)*1.58+
        Math.sin(a*19+phase)*.91+Math.sin(a*41)*.48+Math.sin(a*101+phase)*.23;
      const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
      const light=.995+.047*Math.sin(a*15+phase)+.019*Math.sin(a*37);
      vertices.push(x,base-1,z,x,base+height,z);
      for(const color of [bottom,top])tints.push(color.r*light,color.g*light,color.b*light);
      const k=i*2;
      if(i<480)indices.push(k,k+1,k+2,k+2,k+1,k+3);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute("color",new THREE.Float32BufferAttribute(tints,3));
    g.setIndex(indices);
    const ridge=o.mesh(scene,g,new THREE.MeshBasicMaterial({vertexColors:true}),0,0,0);
    ridge.castShadow=ridge.receiveShadow=false;
    ridge.raycast=()=>{};
  }
}
