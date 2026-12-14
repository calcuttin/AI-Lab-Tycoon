import * as THREE from "three";
import { angle, isCore, isRoom, isWall, localPoint, obstacles, type Piece } from "../data/floorPlan";
import type { OfficeSizeId } from "../data/officeLayouts";
import { garageSofa } from "./garage";
import type { OfficeObjects } from "./officeObjects";

export function buildCustomFloor(o:OfficeObjects,room:THREE.Group,size:OfficeSizeId,items:Piece[],stations:Map<string,THREE.Group>,
  privateDesks=new Map<string,ReturnType<OfficeObjects["desk"]>>()) {
  room.userData.solids=obstacles(size,items);
  const ink="#233f44",wood="#a26d4b", white="#f6f2de";
  const pane=new THREE.MeshStandardMaterial({color:"#9de0e4",transparent:true,opacity:.21,depthWrite:false,roughness:.19});
  const gates:{center:THREE.Vector3;door:THREE.Group;open:number}[]=[];
  function screen(parent:THREE.Group,x:number,z:number,length:number,turn=0,solid=false) {
    const g=o.group(parent,x,z,turn);
    const panel=o.box(g,0,1.19,0,length,2.3,.09,solid?"#dfd8bf":ink);
    g.userData.part=parent.userData.fixture?"frame":"detail";
    panel.userData.part=parent.userData.fixture?"panel":"body";
    if(!solid) {panel.material=pane;panel.castShadow=false;}
    for(const side of [-1,1]) o.box(g,side*(length/2-.035),1.19,0,.07,2.35,.13,ink);
    for(const h of [.11,2.35]) o.box(g,0,h,0,length,.1,.14,solid?wood:ink);
    if(!solid) for(const h of [1,1.1]) o.box(g,0,h,0,length,.034,.105,"#e2e8db");
    else o.box(g,0,.34,0,length,.42,.125,"#758f88");
  }
  for(const p of items) {
    if(isCore(p)) continue;
    const g=o.group(room,p.x,p.z,angle(p));
    g.name=p.name;
    g.userData.pieceId=p.id;
    if(isWall(p)) screen(g,0,0,p.w,0,p.kind==="wall");
    if(p.kind==="plant") {
      o.box(g,0,.25,0,.62,.44,.62,"#bf825b");
      const pot=o.group(g,0,0);
      pot.position.y=.28;
      o.plant(pot,0,0,1.16);
    }
    if(p.kind==="sofa") {
      if(p.id==="garage-sofa") {
        garageSofa(o,o.group(g,0,-.38),true);
      } else {
        o.box(g,0,.06,0,p.w,.026,p.d,"#526f68");
        o.sofa(g,0,-.11,"#b56c45");
      }
      g.userData.fixture="sofa";
      stations.set(p.id,g);
    }
    if(p.kind==="board") {
      for(const x of [-.68,.68]) {
        o.box(g,x,.97,-.42,.045,1.85,.05,ink);
        o.box(g,x,.08,-.42,.09,.075,.39,ink);
      }
      o.box(g,0,1.37,-.42,1.7,1.19,.065,ink);
      o.box(g,0,1.37,-.38,1.61,1.11,.04,white);
      for(let i=0;i<3;i++) {
        const x=(i-1)*.49;
        o.box(g,x,1.77,-.35,.32,.045,.012,ink);
        for(let j=0;j<3-i;j++) o.box(g,x,1.55-j*.21,-.344,.28,.175,.012,["#fdc96c","#73aba5","#e69581"][i]);
      }
      g.userData.fixture="board";
      stations.set(p.id,g);
    }
    if(isRoom(p)) {
      g.userData.fixture=p.kind;
      g.userData.part="keep";
      const h=p.w/2;
      o.box(g,0,.065,0,p.w,.04,p.d, p.kind==="kitchen"?"#dfd5b9":"#4c6e72").userData.part="base";
      if(p.kind!=="kitchen") o.box(g,0,.088,0,2.62,.012,2.68,p.kind==="lounge"?"#d6a65f":"#688784").userData.part="base";
      else for(let j=-3;j<=3;j++) for(const axis of [0,1])
        o.box(g,axis?0:j*.5,.086,axis?j*.5:0,axis?3.47:.012,.004,axis?.012:3.47,"#ab9c82");
      screen(g,0,-h,p.w,0,true);
      for(const side of [-1,1]) {
        screen(g,side*h,0,p.d,Math.PI/2);
        screen(g,side*(h+.65)/2,h,h-.65);
      }
      const door=o.group(g,0,h+.085);
      door.userData.part="frame";
      door.userData.moving=true;
      const glass=o.box(door,0,1.19,0,1.31,2.26,.05,ink);
      glass.userData.part="panel";
      glass.material=pane;
      glass.castShadow=false;
      for(const side of [-1,1]) o.box(door,side*.62,1.19,0,.04,2.26,.07,ink);
      o.box(door,-.49,1.1,.06,.045,.42,.06,wood);
      o.box(g,0,2.35,h,1.36,.1,.14,ink).userData.part="frame";
      const entry=localPoint(p,0,h);
      gates.push({center:room.localToWorld(new THREE.Vector3(entry.x,0,entry.z)),door,open:0});
      const interior=o.group(g,0,0);
      interior.position.y=.09;
      interior.userData.part="keep";
      if(p.kind==="private") {
        const desk=o.desk(interior,0,-.78,1,true);
        if(p.ownerId) privateDesks.set(p.ownerId,desk);
        o.plant(interior,-1.31,-1.27,1.13);
        for(const y of [1.44,1.91]) {
          o.box(g,0,y,-1.48,2.54,.055,.34,wood).userData.part="body";
          for(let i=0;i<6;i++) {
            const height=.22+(i%3)*.061;
            o.box(g, (y>1.5?-.93:.36)+i*.112,y+.03+height/2,-1.48,.092,height,.22,["#ae623c",ink,white][i%3]);
          }
        }
        o.sign(g,"FOCUS","",1.12,.37,.54,2.14,-1.55,true);
      } else if(p.kind==="kitchen") {
        o.coffee(interior,0,-1.22,true);
        o.box(interior,-1.22,.44,-1.22,.72,.88,.73,"#859888").userData.part="body";
        o.box(interior,-1.22,.93,-1.22,.72,.07,.8,white).userData.part="detail";
        o.box(g,-1.22,1.06,-1.22,.53,.03,.41,"#758d95",.27,.66);
        o.cylinder(g,-1.22,1.22,-1.49,.031,.031,.34,ink);
        o.box(g,-1.22,1.39,-1.39,.062,.062,.24,ink);
        for(let i=0;i<4;i++) {
          const x=-1.31+i*.61;
          o.box(interior,x,1.92,-1.49,.584,.58,.39,"#b97a4e").userData.part="body";
          o.box(g,x,1.83,-1.28,.19,.03,.04,ink);
        }
        o.box(g,-.37,1.71,-1.42,2.42,.031,.25,white).material=o.glow("#ffe6a7");
        for(let i=0;i<3;i++) o.cylinder(g,.55+i*.1,1.15,-1.24,.047,.04,.17,["#ff997c",white,"#d7ae54"][i]);
      } else if(p.kind==="lounge") {
        const couch=o.sofa(interior,0,-.93,"#587477");
        couch.userData.part="body";
        couch.children.find(c=>c.position.y===.85)?.position.set(-.79,.86,-.15);
        o.plant(interior,-1.37,-1.2,1.22);
        o.cylinder(interior,1.31,.26,-.51,.09,.22,.49,ink);
        o.cylinder(interior,1.31,.52,-.51,.33,.33,.065,wood);
        o.mug(g,1.31,.65,-.51);
        for(let i=0;i<3;i++){
          const x=(i-1)*.72;
          o.box(g,x,1.74,-1.66,.63,.81,.08,white);
          o.box(g,x,1.74,-1.61,.53,.71,.023,["#cb6542","#508581","#e5b45c"][i]);
          o.cylinder(g,x,1.8,-1.59,.17,.17,.021,white).rotation.x=Math.PI/2;
        }
      } else {
        o.box(g,0,1.49,-h+.085,2.36,1.19,.08,ink);
        o.sign(g,"DESIGN REVIEW","PRODUCT   /   TEAM SESSION",2.25,1.11,0,1.49,-h+.14,true);
        o.meeting(interior,0,0);
      }
      stations.set(p.id,g);
    }
  }
  return (people:THREE.Group[],dt:number)=>{
    for(const gate of gates) {
      const near=people.some(({position:v})=>Math.abs(v.y-gate.center.y)<.6 && Math.hypot(v.x-gate.center.x,v.z-gate.center.z)<.91);
      gate.open=THREE.MathUtils.clamp(gate.open+(near?1:-1)*dt*3.8,0,1);
      gate.door.position.x=1.15*THREE.MathUtils.smoothstep(gate.open,0,1);
    }
  };
}
