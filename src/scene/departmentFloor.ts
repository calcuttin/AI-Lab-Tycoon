import * as THREE from "three";
import { bounds, furnishingBay, overlaps, type Piece, type Rect } from "../data/floorPlan";
import { getLayoutById, type OfficeSizeId, type UpgradeSlot } from "../data/officeLayouts";
import type { Facility } from "../data/officeSites";
import { utilities } from "./amenities";
import { chrome, furnishing, ink, ivory } from "./furnishing";
import type { OfficeObjects } from "./officeObjects";

export const departmentTrim: Record<Facility["area"],string> = {
  compute:"#206684", product:"#2e7169", research:"#544879", design:"#a95338",
  clients:"#246453", culture:"#766038", corporate:"#3b444a", security:"#283852",
};

const graphite="#27343b", cold="#4bb3cd", copper="#b86b42";

// Each sidecar shares a single brushed faceplate with all of its neighbours.
// Leave individual hardware for the two racks the employee can actually service.
function cabinet(o: OfficeObjects, bank: THREE.Group, x: number, gpu: boolean) {
  const rack=o.group(bank,x,0);
  rack.name=gpu?"GPU cabinet":"Network cabinet";
  o.box(rack,0,1.02,0,.749,2.04,.86,graphite,.39,.42);
  const material=o.sharedMaterial("rack-face/"+gpu,()=>{
    const map=o.texture(256,640,c=>{
      c.fillStyle="#0d181e";c.fillRect(0,0,256,640);
      const n=gpu?8:14;
      const pitch=606/n;
      for(let i=0;i<n;i++){
        const y=17+i*pitch;
        const metal=c.createLinearGradient(0,y,0,y+pitch);
        metal.addColorStop(0,"#87969b");metal.addColorStop(.08,"#414f57");
        metal.addColorStop(.94,"#273038");metal.addColorStop(1,"#11181b");
        c.fillStyle=metal;c.fillRect(2,y,252,pitch-3);
        c.fillStyle="#10181c";
        for(let j=0;j<16;j++)c.fillRect(22+j*11,y+7,7,pitch-19);
        c.fillStyle=gpu?"#a1ed7d":"#5ac6ef";c.fillRect(214,y+10,16,6);
        c.fillStyle="#f4bd5b";c.fillRect(214,y+21,7,4);
        c.fillStyle="#b4c5c9";c.fillRect(6,y+9,5,pitch-21);
        c.fillRect(244,y+9,5,pitch-21);
      }
    });
    return new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:"#bfdef8",emissiveIntensity:.31,roughness:.47,metalness:.27});
  });
  for(const side of [-1,1]){
    const plate=o.mesh(rack,o.geometry("rack plate",()=>new THREE.PlaneGeometry(.674,1.89)),material,0,1.03,side*.432);
    plate.rotation.y=side===1?0:Math.PI;
    plate.castShadow=false;
    plate.userData.deskSurface=true;
    for(const edge of [-1,1])o.box(rack,edge*.348,1.026,side*.438,.024,1.94,.037,ink);
    o.box(rack,.298,1.01,side*.46,.016,.244,.047,chrome);
  }
  // The return plenum is visible from the dollhouse camera.
  for(const z of [-.212,.212]){
    o.cylinder(rack,0,2.047,z,.18,.18,.019,ink);
    for(let j=-3;j<=3;j++) o.box(rack,0,2.06,z+j*.046,.336-j*j*.013,.008,.012,chrome);
  }
}

function coolant(o:OfficeObjects,bank:THREE.Group,span:number) {
  const kit=furnishing(o,bank);
  const group=o.group(bank,0,0);
  group.name="Coolant manifold";
  for(const side of [-1,1]){
    const color=side<0?cold:copper;
    const z=-.61+side*.064;
    const header=o.cylinder(group,0,2.19,z,.041,.041,span,color);
    header.rotation.z=Math.PI/2;
    for(const end of [-1,1]){
      const x=end*(span/2-.085);
      kit.wire([[x,.12,z],[x,1.96,z],[x*.99,2.15,z],[x*.91,2.19,z]],.035,color);
      for(const y of [.33,1.03,1.92])o.cylinder(group,x,y,z,.047,.047,.06,chrome);
    }
  }
}

// A full-size datacenter fits inside the existing glass suite and retains the
// original service stop and yaw. Compact, moved rooms keep their smaller kit.
export function computeRoom(o:OfficeObjects,area:THREE.Group,p:Piece,stage:number,solids:Rect[]) {
  if(!p.suite || !["server_closet","server_room"].includes(p.upgradeId??"") ||
    p.w<5.25 || p.d<3.4 || p.scale!==1 || !stage)return false;
  area.userData.upgrade=p.upgradeId;
  const bank=o.group(area,0,0);
  bank.position.y=.044;
  bank.name="Compute aisle";
  bank.userData.part="keep";
  const kit=furnishing(o,bank);
  // One exposed node → paired nodes → enclosed cabinets → GPU cluster → liquid cooling.
  utilities(o,bank,area,p.upgradeId!,stage<=2?stage:stage-2);
  const span=stage===1?.84:stage===2?1.76:stage===3?3.46:5.02;
  solids.push(bounds({...p,w:span,d:1.25}));
  const count=stage>=4?2:stage===3?1:0;
  for(const side of [-1,1]){
    for(let i=0;i<count;i++)cabinet(o,bank,side*(1.31+i*.806),stage>=4);
    if(stage>=2){
      o.box(bank,side*(span/2-.032),2.22,.09,.05,.34,.043,chrome);
      o.box(bank,0,2.341,side*.194,span,.058,.036,graphite);
    }
  }
  if(stage>=2) {
    for(let i=0;i<18;i++)o.box(bank,span*(i/17-.5),2.32,0,.027,.023,.397,chrome);
    for(let i=0;i<4;i++)o.box(bank,0,2.352,(i-1.5)*.071,span,.022,.023,[cold,"#d9aa3a",cold,ink][i]);
  }
  if(stage>=3) {
    for(let i=-5;i<=5;i++)o.box(bank,0,.01,.993+i*.047,span,.016,.021,chrome);
    kit.label(0,2.015,-.443,1.04,.123,stage===3?"SERVER HALL":"GPU COMPUTE",ink,ivory).rotation.y=Math.PI;
  }
  if(stage===5)coolant(o,bank,span);
  // The technician's presence switches the overhead indicator to amber.
  const light=o.box(bank,0,2.064,.462,.43,.032,.042,ivory);
  light.name="Service indicator";
  const ready=o.glow("#73ecc9"), servicing=o.glow("#ffac43");
  o.animate(light,()=>{light.material=area.userData.inUse?servicing:ready;});
  return true;
}

// One display in a vacant service bay gives each lease an identity even before
// the first upgrade. No part occupies custom floors or displaces a paid item.
export function departmentBay(o:OfficeObjects,zone:THREE.Group,size:OfficeSizeId,slot:UpgradeSlot,
  facility:Facility,items:Piece[],solids:Rect[]) {
  const primary=getLayoutById(size)!.slots.find(s=>s.site===slot.site && s.type!=="workstation" &&
    (facility.area!=="compute" || facility.fittings[s.id]==="server_room"));
  if(slot.id!==primary?.id)return false;
  const {x,z}=furnishingBay(size,slot);
  const rect={x,z,w:3.72,d:1.14};
  if(items.some(item=>overlaps(rect,bounds(item))))return false;
  solids.push(rect);
  const g=o.group(zone,0,0);
  g.position.y=.036;
  g.name=facility.title+" exhibit";
  const kit=furnishing(o,g),accent=departmentTrim[facility.area];
  o.contact(g,0,0,4.14,1.59);
  if(facility.area==="compute"){
    // Electrical distribution cabinets are part of the lease. Actual servers
    // and service calls start with the first infrastructure investment.
    for(let i=-1;i<=1;i++){
      const dx=i*.93;
      o.box(g,dx,.96,0,.91,1.92,.72,"#88959c",.46,.21);
      o.box(g,dx,.98,.367,.853,1.81,.035,"#d6dbd9");
      for(let j=0;j<8;j++)o.box(g,dx,.249+j*.041,.394,.642,.017,.014,graphite);
      o.box(g,dx,1.33,.388,.387,.223,.026,ink);
      for(const s of [-1,1])o.box(g,dx+s*.077,1.33,.407,.093,.057,.014,s>0?cold:"#cdd3af");
      o.box(g,dx+.367,1.024,.406,.024,.197,.036,ink);
      kit.label(dx,1.736,.39,.64,.096,["POWER","BACKUP","COOLING"][i+1],accent,ivory);
    }
    return true;
  }
  kit.box(0,.39,0,3.47,.78,.82,accent);
  kit.box(0,.794,0,3.59,.049,.887,ivory,"detail","stone");
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.568;
    o.box(g,x,.387,.418,.549,.731,.018,accent);
    o.box(g,x,.654,.438,.177,.028,.026,chrome);
  }
  switch(facility.area) {
    case "product":
    case "research": {
      // Bench-top manipulator and checkerboard calibration target.
      const finish=facility.area==="research"?ivory:"#cf7335";
      o.cylinder(g,-.58,.916,0,.224,.275,.19,graphite);
      const arm=o.group(g,-.58,0);
      arm.name="Calibration arm";
      const joints=[[0,1.006],[-.32,1.72],[.636,1.955],[.745,1.611]];
      for(const [i,[x,y]] of joints.entries()){
        o.cylinder(arm,x,y,0,.121,.121,.197,graphite).rotation.x=Math.PI/2;
        if(i===0)continue;
        const [px,py]=joints[i-1];
        const length=Math.hypot(x-px,y-py);
        o.box(arm,(x+px)/2,(y+py)/2,0,.159,length,.172,finish).rotation.z=Math.atan2(px-x,y-py);
      }
      for(const side of [-1,1])o.box(arm,.745+side*.068,1.508,0,.028,.192,.043,ink);
      o.animate(arm,t=>{arm.rotation.y=.18*Math.sin(t*.83);});
      for(let i=0;i<7;i++)for(let j=0;j<6;j++)o.box(g,.17+.102*i,.826,-.265+j*.102,.1,.012,.1,(i+j)%2?ivory:ink);
      break;
    }
    case "corporate":
    case "clients":
      // Architectural scale model on a presentation plinth.
      o.box(g,.08,.849,0,2.75,.06,.737,"#626f67");
      for(let i=0;i<7;i++) {
        const h=.18+(.5+.5*Math.sin(i*3.12+1))*.39+(i===3?.5:0);
        const x=(i-3)*.345,z=i%2?.15:-.092;
        o.box(g,x,.879+h/2,z,.3,h,.318,ivory);
        for(let j=.075;j<h;j+=.085)o.box(g,x,.876+j,z,.309,.014,.327,accent);
      }
      break;
    case "culture":
      { const shelf=o.group(g,0,0);
        shelf.position.y=.824;
        for(let i=-2;i<=2;i++)o.plant(shelf,i*.619,0,.72+Math.cos(i)*.14);
      }
      break;
    case "security":
    case "design":
      for(let i=-1;i<=1;i++)o.monitor(g,i*.968,.82,0,facility.area==="security"?0:2);
      break;
  }
  kit.label(0,.379,.43,1.43,.244,facility.title.toUpperCase(),ink,ivory);
  return true;
}
