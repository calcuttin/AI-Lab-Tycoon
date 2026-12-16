import * as THREE from "three";
import { eastTenant, fifthFloor as floor } from "../data/fifthFloor";
import type { Moment } from "../store/teamStories";
import type { OfficeObjects } from "./officeObjects";
import { batchOffice, personalDesk } from "./teamLife";
import { stageTeam, type Seat } from "./routines";
import { employeeModel } from "./employeeModel";
import { glassPane, windowWall, plantTree } from "./officeOutlook";
import { carpet, textured } from "./surfaceMaps";
import { furnishing } from "./furnishing";
import { dressDesk } from "./workspaces";

const {width,depth,center,east,lobbyWidth,span,doorway}=floor;
const ivory="#f3e5cc", steel="#293943", clay="#bc542d", copper="#e59a58", slate="#334556";
const sides=[-1,1];

// Four storeys below the lease, on a single uninterrupted structural grid.
export function officePodium(o:OfficeObjects,scene:THREE.Scene,night:boolean){
  const base=o.group(scene,center,0);
  base.name="Floors 1–4";
  const level=-floor.street/4;
  o.box(base,0,floor.street/2-.26,0,span-.33,-floor.street-.48,depth-.33,steel);
  for(let i=1;i<=4;i++){
    const y=-level*i;
    o.box(base,0,y+level-.44,0,span+.42,.32,depth+.42,"#bab9af");
    for(const side of sides){
      const wall=o.group(base,0,side*depth/2,side===1?0:Math.PI);
      for(let j=-4;j<=4;j++){
        const x=j*4.06;
        o.box(wall,x,y+1.53,-.1,3.91,2.34,.12,"#476170",.19,.49);
        if(night&&(j+5*i)%4===0)
          o.box(wall,x,y+2.28,-.025,3.69,.084,.05,ivory).material=o.glow("#ffce91");
        o.box(wall,x,y+1.55,0,.084,2.49,.12,steel);
      }
      o.box(base,side*(span/2-.07),y+1.55,0,.19,2.37,depth-.39,"#476170",.21,.46);
    }
  }
  for(let j=-4.5;j<=4.5;j++)
    o.box(base,j*4.06,floor.street/2,0,.18,-floor.street,depth+.24,"#85918e");
  o.box(base,0,floor.street+3.28,depth/2+1.26,5.83,.21,2.83,steel);
  for(const side of sides)o.box(base,side*2.62,floor.street+1.59,depth/2+2.38,.17,3.18,.17,steel);
  // The higher lease looks over the roofs of the shops and across the
  // next city block. Keep their roofline below the playable storey.
  for(let i=-4;i<=4;i++){
    const h=[14,21,16,12,18,12,19,15,22][i+4];
    const block=o.group(base,i*13.51,-42-2.5*Math.cos(i*4));
    block.position.y=floor.street;
    const color=[slate,"#af9177","#998d80","#627374"][(i+4)%4];
    o.box(block,0,h/2,0,12.32,h,10.9,color);
    o.box(block,0,h,0,12.71,.29,11.34,"#b8b6a4");
    o.box(block,2,h+.62,1,4.2,1.14,2.87,"#787e7b");
    for(const sign of sides){
      o.cylinder(block,2+sign,h+1.22,1,.79,.79,.12,steel);
      for(let row=0;row<Math.floor(h/3.22);row++){
        const pane=o.box(block,sign*2.94,h-1.77-row*3.22,5.48,4.92,1.68,.1,"#425764",.26,.48);
        if(night&&(i+row+sign)%3===0)pane.material=o.glow("#d4b683");
        o.box(block,sign*2.94,h-2.68-row*3.22,5.56,5.17,.12,.35,"#d1be9c");
      }
    }
    if(Math.abs(i)<4)plantTree(o,block,-3.6,7.62,2.28+.31*(i%3));
  }
  batchOffice(base);
}

function suiteEntry(o:OfficeObjects,root:THREE.Group,side:number){
  const portal=o.group(root,side*(lobbyWidth/2-.075),doorway,-Math.PI/2);
  for(const sign of sides)o.box(portal,sign*.82,1.37,0,.087,2.74,.19,steel);
  o.box(portal,0,2.68,0,1.74,.14,.21,steel);
  const panel=o.group(portal,0,-side*.144);
  panel.userData.moving=true;
  glassPane(o,panel,new THREE.PlaneGeometry(1.56,2.51),0,1.34,0,"Suite entry glass");
  for(const sign of sides)o.box(panel,sign*.766,1.33,0,.044,2.56,.063,steel);
  o.box(panel,0,1.11,0,1.57,.13,.045,side>0?clay:"#276663");
  return panel;
}

function lobby(o:OfficeObjects,root:THREE.Group,tenant:string,night:boolean){
  const slab=o.box(root,0,-.19,0,lobbyWidth,.45,depth+.23,"#cebeaa");
  slab.material=textured(o,"limestone","#d9cab1",3,6);
  for(const s of sides){
    o.box(root,s*1.29,.041,0,.044,.008,depth,copper);
    for(let i=0;i<7;i++)o.box(root,s*1.12,.04,-4.56+i*1.52,2.24,.005,.016,"#ab9d8e");
  }
  const lift=o.group(root,0,-depth/2+1.38);
  lift.name="Shared lift";
  o.box(lift,0,2,-1.38,lobbyWidth,4,.18,slate);
  o.box(lift,0,3.41,-.49,lobbyWidth,1.18,1.93,steel);
  for(const s of sides){
    o.box(lift,s*1.69,1.42,-.48,1.42,2.84,1.92,"#80604a");
    for(let i=0;i<7;i++)o.box(lift,s*(1.09+i*.19),1.42,.492,.056,2.84,.045,copper);
    o.box(lift,s*.995,1.42,.5,.097,2.84,.135,steel);
    o.plant(root,s*1.79,-3.27,.96);
  }
  const panels=sides.map(s=>{
    const door=o.box(lift,s*.49,1.43,.394,.98,2.78,.087,"#92a2a4",.32,.61);
    door.userData.moving=true;
    return door;
  });
  const lit=o.box(lift,0,2.975,.496,1.91,.049,.05,copper);
  lit.material=o.glow("#ffc174");
  furnishing(o,lift).label(0,3.47,.495,1.76,.75,"05",steel,ivory);
  o.box(lift,1.24,1.19,.53,.18,.47,.083,steel);
  for(const y of [1.11,1.28])o.sphere(lift,1.24,y,.58,.049,copper).material=o.glow("#ffe3af");
  const west=suiteEntry(o,root,-1),eastDoor=suiteEntry(o,root,1);
  for(const s of sides){
    const wall=o.group(root,s*2.16,-.25,-s*Math.PI/2);
    const color=s===1?clay:"#195354";
    o.box(wall,0,1.39,0,3.64,2.78,.12,color);
    furnishing(o,wall).label(0,2.11,.075,3.48,.73,s===1?tenant:o.companyName,color,ivory);
    o.sofa(wall,0,.51,s===1?clay:"#36736f");
    o.plant(root,s*1.89,2.18,.88);
  }
  const mat=o.box(root,0,.052,doorway,4.45,.024,1.45,steel);
  mat.material=carpet(o,steel,4.45,1.45);
  furnishing(o,root).label(0,.068,doorway,3.95,1.08,"‹  WEST    05    EAST  ›",steel,ivory).rotation.x=-Math.PI/2;
  if(night){
    const light=new THREE.PointLight("#ffddac",16,7);
    light.position.set(0,3.35,0);
    root.add(light);
  }
  // An East Wing colleague comes up in the lift, stops at the check-in
  // counter and returns. Approach distances drive both sets of doors.
  const rider=employeeModel(o,root,"east-visitor",21);
  const path=new THREE.CatmullRomCurve3([
    [0,-4.88],[0,-2.94],[0,2.96],[.19,4.36],[1.06,doorway],
    [3.44,doorway],[5.31,doorway],[5.58,4.32]
  ].map(([x,z])=>new THREE.Vector3(x,.05,z)),false,"catmullrom",.33);
  function tick(t:number,people:THREE.Group[]){
    const phase=(t+4)%36;
    const back=phase>18;
    const leg=back?30-phase:phase;
    const u=THREE.MathUtils.clamp((leg-1.4)/10.6,0,1);
    const tangent=path.getTangentAt(u);
    const moving=u>0&&u<1;
    rider.group.visible=phase<30;
    rider.group.position.copy(path.getPointAt(u));
    rider.group.rotation.y=Math.atan2(tangent.x,tangent.z)+Math.PI*THREE.MathUtils.smoothstep(phase,17.3,18);
    const chatting=phase>=12&&phase<=17.3;
    rider.pose(chatting?"pair":"desk",t,0,-1,false,moving,false,1,chatting,{cue:2,yaw:.41});

    const open=THREE.MathUtils.smoothstep(leg,.12,.94)*(1-THREE.MathUtils.smoothstep(leg,2.67,3.43));
    panels.forEach((p,i)=>p.position.x=sides[i]*(.49+open*.93));
    lit.material=o.glow(open>0?"#9fffab":"#ffc174");
    const p=rider.group.position;
    eastDoor.position.x=-1.62*(1-THREE.MathUtils.smoothstep(Math.hypot(p.x-lobbyWidth/2,p.z-doorway),.6,1.63));
    let nearest=Infinity;
    for(const {position:q} of people)nearest=Math.min(nearest,Math.hypot(q.x-width/2,q.z-doorway));
    west.position.x=-1.62*(1-THREE.MathUtils.smoothstep(nearest,.48,1.58));
  }
  return {tick,rider,panels,eastDoor};
}

// Separate scene, staff and activity schedule. No tenant furniture or actor
// enters the player's editable pieces, payroll, desk allocation or pick list.
export function fifthFloorNeighbors(o:OfficeObjects,scene:THREE.Scene,night:boolean){
  const name=eastTenant(o.companyName);
  const shared=o.group(scene,center,0);
  shared.name="Shared lobby · 05";
  const lift=lobby(o,shared,name,night);
  const room=o.group(scene,east,0);
  room.name=name;
  const slab=o.box(room,0,-.218,0,width+.13,.505,depth+.28,"#bfa886");
  slab.material=textured(o,"boards","#bc926e",4,4);
  const back=o.group(room,0,-depth/2);
  const windows=[-1,1,3].map(i=>({x:i*1.84,width:2.97,sill:.82,head:3.66}));
  windowWall(o,back,{width,height:4,depth:.23,color:slate,frame:ivory},windows);
  for(const bay of windows)o.box(back,bay.x,2.95,0,bay.width,.085,.12,ivory);
  o.box(back,0,4,.03,width+.19,.2,.47,steel);
  const identity=furnishing(o,back);
  o.box(back,-5.63,2.29,.16,4.35,1.66,.11,clay);
  identity.label(-5.63,2.47,.226,4.31,.97,name,clay,ivory);
  identity.label(-5.63,1.91,.23,3.16,.42,"EAST WING   /   05",clay,ivory);
  o.box(room,-width/2,.57,-.92,.145,1.14,depth-1.84,slate);
  o.box(room,-width/2,1.14,-.92,.18,.086,depth-1.84,steel);
  const shell=o.group(shared,0,0);
  shell.name="East exterior";
  shell.visible=false;
  const outside=o.group(shell,center,depth/2+.075,Math.PI);
  windowWall(o,outside,{width,height:4,depth:.15,color:slate,frame:steel},
    [-4.3,3.6].map(x=>({x,width:3.28,head:3.39,sill:.72,mullion:true})));
  const right=o.group(shell,center+width/2+.075,0,-Math.PI/2);
  windowWall(o,right,{width:depth+.28,height:4,depth:.15,color:slate,frame:ivory},
    [{x:-2.84,width:3.01,head:3.66,sill:.82}]);
  o.box(shell,0,2,depth/2+.075,lobbyWidth,4,.15,steel);
  o.box(shell,lobbyWidth/2,2,-.92,.16,4,depth-1.84,slate);
  o.box(shell,lobbyWidth/2,3.37,doorway,.16,1.26,1.84,slate);
  o.box(shell,width/2,4,depth/2+.075,width+lobbyWidth,.16,.33,steel);
  shell.traverse(node=>node.userData.exterior=true);
  batchOffice(shell);

  const seats=new Map<string,Seat>(),areas=new Map<string,THREE.Group>();
  const ids=Array.from({length:6},(_,i)=>"east-staff-"+i);
  for(const [i,id] of ids.entries()){
    const x=-1.26+(i%3)*2.23,z=i<3?-3.4:.58;
    const desk=o.desk(room,x,z,i+3,i%2===0||i===5,i===5);
    personalDesk(o,desk.group,{id,working:true},desk.standing,i%2===0);
    dressDesk(o,desk.group,desk.standing?"standing_desks":i%2===0?"dev_workstations":"basic_desks",i,1,false);
    seats.set(id,{desk:desk.group,chair:desk.chair,working:true,portrait:[14,18,12,23,17,15][i],standing:desk.standing});
    o.box(room,x,3.54,z,1.74,.065,.14,ivory).material=o.glow("#ffebbc");
    for(const sign of sides)o.box(room,x+sign*.64,3.81,z,.024,.53,.024,steel);
  }
  const rug=o.box(room,-5.46,.046,-2.74,3.65,.017,3.52,clay);
  rug.material=carpet(o,clay,3.65,3.52);
  areas.set("pitch",o.meeting(room,-5.46,-2.74,"#915434"));
  const bar=o.coffee(room,-7.43,1.02,true,clay,ivory,true);
  bar.rotation.y=Math.PI/2;
  areas.set("bar",bar);
  o.box(room,-4.84,.56,3.26,2.94,1.06,.93,slate);
  o.box(room,-4.84,1.12,3.26,3.14,.12,1.05,ivory);
  furnishing(o,room).label(-4.84,.68,3.74,2.67,.52,"05  /  EAST",slate,ivory);
  const terminal=o.group(room,-5.58,3.26,Math.PI);
  o.monitor(terminal,0,1.18,0,2);
  const host=employeeModel(o,room,"east-reception",19);
  host.group.position.set(-4.74,.05,2.41);
  const badge=furnishing(o,room);
  badge.potted(-3.79,1.19,3.12,1.18);
  o.plant(room,-3.03,3.25,.84);
  const review=o.group(room,6.31,1.35,-Math.PI/2);
  o.box(review,0,1.45,0,4.06,2.91,.15,slate);
  o.box(review,0,1.96,.091,3.42,1.54,.09,steel);
  furnishing(o,review).label(0,2.34,.143,3.18,.48,"SPRINT   /   05",steel,ivory);
  for(let j=0;j<5;j++)o.box(review,(j-2)*.55,1.4+j*.054,.15,.31,.21+j*.108,.022,j===4?copper:"#70b8ae");
  o.sofa(room,6.34,-2.58,clay).rotation.y=-Math.PI/2;
  o.plant(room,6.43,-4.64,1.31);
  o.plant(room,6.41,4.29,1.21);
  if(night){
    for(const x of [-4.2,2.7]){
      const lamp=new THREE.PointLight("#ffdab1",34,10);
      lamp.position.set(x,3.44,0);
      room.add(lamp);
    }
  }
  const team=stageTeam(o,room,width,depth,seats,areas);
  const syncRoom=batchOffice(room),syncLift=batchOffice(shared);
  let last=-1;
  function tick(t:number,people:THREE.Group[]){
    const phase=Math.floor(t/12);
    if(phase!==last){
      const moments:Moment[]=[];
      const task=(kind:Moment["kind"],a:number,b:number,slotId?:string)=>
        moments.push({kind,ids:[ids[a],ids[b]],slotId,title:"",line:""});
      switch(phase%6){
        case 0:task("meeting",0,1,"pitch");task("pair",4,5);break;
        case 1:task("coffee",3,4,"bar");break;
        case 2:task("pair",1,2);break;
        case 3:task("meeting",0,3,"pitch");task("coffee",4,5,"bar");break;
        case 4:task("pair",2,1);break;
        case 5:task("coffee",0,3,"bar");break;
      }
      team.plan(moments,last<0);
      last=phase;
    }
    team.tick(t);
    lift.tick(t,people);
    const visitor=lift.rider.group.position;
    const greeting=visitor.x>5 && visitor.z>3.92;
    host.pose(greeting?"pair":"desk",t,0,1,!greeting,false,false,1,greeting,{cue:2,yaw:greeting?0:-.45});

    syncRoom();syncLift();
  }
  tick(0,[]);
  return {room,shared,shell,team,lift,host,tick};
}
