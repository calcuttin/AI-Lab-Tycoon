import { carpet, textured } from "./surfaceMaps";
import * as THREE from "three";
import { angle, isCore, isRoom, isWall, localPoint, obstacles, type Piece } from "../data/floorPlan";
import type { OfficeSizeId } from "../data/officeLayouts";
import { pantry } from "./amenities";
import { furnishing } from "./furnishing";
import { meetingSuite } from "./suites";
import { dressDesk } from "./workspaces";
import { garageSofa } from "./garage";
import type { OfficeObjects } from "./officeObjects";

export function buildCustomFloor(o:OfficeObjects,room:THREE.Group,size:OfficeSizeId,items:Piece[],stations:Map<string,THREE.Group>,
  privateDesks=new Map<string,ReturnType<OfficeObjects["desk"]>>(), editing=false) {
  room.userData.solids=obstacles(size,items);
  const ink="#233f44",wood="#a26d4b", white="#f6f2de";
  const pane=new THREE.MeshStandardMaterial({color:"#9de0e4",transparent:true,opacity:.21,depthWrite:false,roughness:.19});
  // Neighbouring rooms share a partition. Key the whole edge in floor
  // coordinates so turning or separating a room restores its own end wall.
  const built=new Set<string>();
  const gates:{center:THREE.Vector3;door:THREE.Group;open:number;travel:number}[]=[];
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
    if(!p.suite && (editing || isCore(p))) continue;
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
    if(isRoom(p) || p.suite) {
      g.userData.fixture=p.kind;
      g.userData.part="keep";
      const h=p.w/2, end=p.d/2;
      const kit=furnishing(o,g);
      const service=p.upgradeId?.includes("kitchen") || p.upgradeId?.includes("server");
      const flooring=p.suite
        ? kit.box(0,.039,0,p.w,.006,p.d,service?"#cec4ae":"#6a7973","base")
        : kit.box(0,.065,0,p.w,.04,p.d,p.kind==="kitchen"?"#dfd5b9":"#4c6e72","base");
      flooring.material=service || p.kind==="kitchen"
        ? textured(o,"limestone","#d9d1bf",p.w/2.4,p.d/2.4)
        : carpet(o,"#667b78",p.w,p.d);
      flooring.userData.paintable=true;
      if(!p.suite && p.kind!=="kitchen"){
        const rug=kit.box(0,.088,0,2.62,.012,2.68,p.kind==="lounge"?"#d6a65f":"#688784","base");
        rug.material=carpet(o,p.kind==="lounge"?"#d6a65f":"#76948d",2.62,2.68);
        rug.userData.paintable=true;
      }
      else if(!p.suite) for(let j=-3;j<=3;j++) for(const axis of [0,1])
        o.box(g,axis?0:j*.5,.086,axis?j*.5:0,axis?3.47:.012,.004,axis?.012:3.47,"#ab9c82");
      const commercial=size!=="hacker_den" && size!=="house";
      const plaster=service?"#adbeb6":"#e9e0cc";
      screen(g,0,-end,p.w,0,true);
      for(const side of [-1,1]) {
        const at=localPoint(p,side*h,0);
        const edge=[at.x.toFixed(3),at.z.toFixed(3),p.d.toFixed(3),p.turn%2].join("/");
        if(editing || !built.has(edge)) {
          built.add(edge);
          // Solid shared partitions, with a borrowed-light transom at the top.
          const wall=o.group(g,side*h,0,Math.PI/2);
          wall.name="Room partition";
          wall.userData.part="panel";
          const height=commercial?1.42:1.78;
          o.box(wall,0,.04+height/2,0,p.d,height,.12,plaster);
          for(const y of [.115,height+.045,2.37])
            o.box(wall,0,y,0,p.d,.085,.148,y===.115?wood:ink).userData.part="frame";
          const transom=o.box(wall,0,(height+2.41)/2,0,p.d,2.3-height,.04,ink);
          transom.material=pane;
          transom.castShadow=false;
          for(const t of [-.5,0,.5])o.box(wall,t*(p.d-.055),(height+2.41)/2,0,.053,2.3-height,.082,ink);
        }
        screen(g,side*(h+.65)/2,end,h-.65);
      }
      // Continuous oak lintels and recessed light strips run along both
      // sides of the passage. The centre remains open for the overhead camera.
      const fascia=o.group(g,0,end);
      fascia.name="Hall frontage";
      fascia.userData.part="frame";
      const trim=furnishing(o,fascia);
      trim.box(0,2.43,.075,p.w,.15,.31,commercial?"#a8764e":"#b1815a","frame","wood");
      trim.box(0,2.343,.196,p.w-.09,.018,.044,white,"keep").material=o.glow("#fff1cd");
      trim.box(0,.063,.065,1.34,.023,.23,"#a79070","frame");
      trim.box(-h+.14,1.2,.069,.27,2.32,.14,wood,"frame","wood");
      trim.box(-.765,1.2,.073,.22,2.3,.16,ink,"frame");
      trim.box(-.765,1.1,.161,.128,.205,.028,"#2f4241","keep");
      trim.box(-.765,1.149,.18,.065,.022,.01,"#9dd49f","keep").material=o.glow("#98dea8");
      const door=o.group(g,0,end+.085);
      door.userData.part="frame";
      door.userData.moving=true;
      const glass=o.box(door,0,1.19,0,1.31,2.26,.05,ink);
      glass.userData.part="panel";
      glass.material=pane;
      glass.castShadow=false;
      for(const side of [-1,1]) o.box(door,side*.62,1.19,0,.04,2.26,.07,ink);
      o.box(door,-.49,1.1,.06,.045,.42,.06,wood);
      o.box(g,0,2.35,end,1.36,.1,.14,ink).userData.part="frame";
      const owner=items.find(item=>p.ownerId && item.occupantId===p.ownerId);
      const title=owner?.name??(p.kind==="meeting"?"Conference":p.name);
      o.sign(g,title.toUpperCase(),"",Math.min(1.45,h-.8),.244,-(h+.65)/2,1.65,end+.17,true);
      o.box(g,0,2.41,-end+.125,p.w-.22,.031,.115,white).material=o.glow("#fff0ce");
      const entry=localPoint(p,0,end);
      gates.push({center:room.localToWorld(new THREE.Vector3(entry.x,0,entry.z)),door,open:0,travel:Math.min(h-.65,1.15)});
      if(p.suite) {
        stations.set("shell/"+p.id,g);
        continue;
      }
      const interior=o.group(g,0,0);
      interior.position.y=.09;
      interior.userData.part="keep";
      if(p.kind==="private") {
        const desk=o.desk(interior,0,-.78,1,true);
        dressDesk(o,desk.group,"dev_workstations",1,3,false);
        kit.potted(.22,1.47,-1.468,.854);
        kit.book(-.373,1.943,-1.461,.339,"#693c2b");
        kit.book(-.356,1.998,-1.461,.323,"#57746b");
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
        pantry(o,o.group(interior,0,-1.22),g,true,2,false);
      } else if(p.kind==="lounge") {
        const couch=o.sofa(interior,0,-.93,"#587477");
        couch.userData.part="body";
        couch.children.find(c=>c.position.y===.85)?.position.set(-.79,.86,-.15);
        o.plant(interior,-1.37,-1.2,1.22);
        o.cylinder(interior,1.31,.26,-.51,.09,.22,.49,ink);
        o.cylinder(interior,1.31,.52,-.51,.33,.33,.065,wood);
        o.mug(g,1.39,.65,-.55);
        kit.book(1.194,.644,-.454,.237,"#71402b");
        kit.book(1.211,.699,-.446,.208,"#1c504c");
        furnishing(o,interior).lamp(1.365,-1.27);
        for(let i=0;i<3;i++){
          const x=(i-1)*.72;
          o.box(g,x,1.74,-1.66,.63,.81,.08,white);
          o.box(g,x,1.74,-1.61,.53,.71,.023,["#cb6542","#508581","#e5b45c"][i]);
          o.cylinder(g,x,1.8,-1.59,.17,.17,.021,white).rotation.x=Math.PI/2;
        }
      } else {
        meetingSuite(o,interior,g,true,2);
      }
      stations.set(p.id,g);
    }
  }
  return (people:THREE.Group[],dt:number)=>{
    for(const gate of gates) {
      const near=people.some(({position:v})=>Math.abs(v.y-gate.center.y)<.6 && Math.hypot(v.x-gate.center.x,v.z-gate.center.z)<.91);
      gate.open=THREE.MathUtils.clamp(gate.open+(near?1:-1)*dt*3.8,0,1);
      gate.door.position.x=gate.travel*THREE.MathUtils.smoothstep(gate.open,0,1);
    }
  };
}
