import * as THREE from "three";
import type { OfficeObjects } from "./officeObjects";
import { textured } from "./surfaceMaps";
import { pavementLight } from "./officeOutlook";

// A bidirectional electric shuttle runs A–B–C–B. All times, including
// passenger reservations, use the paused office clock.
const stops=[0,1,2,1];
// Leave the first A-bound run enough time for a walk from a back-row desk.
const interval=18, dwell=9, first=21;
export const stopX=2.63, roadZ=9.4, benchX=4.7, benchZ=2.37;
const stop=(n:number)=>stops[((n%4)+4)%4];
export const seatX=[-.41,.41,-1.23,1.23];
export function shuttleState(t:number,spread:number){
  const n=Math.floor((t-first)/interval),elapsed=t-first-n*interval;
  const a=stop(n),b=stop(n+1);
  const f=THREE.MathUtils.smoothstep(elapsed,dwell,interval);
  const open=THREE.MathUtils.smoothstep(elapsed,0,.82)*(1-THREE.MathUtils.smoothstep(elapsed,dwell-.82,dwell));
  return {x:stopX+(a-1+(b-a)*f)*spread,open,wing:a,next:b};
}

export function shuttleReservations(){
  const occupied=new Map<number,Set<number>>();
  const reserve=(from:number,to:number,ready:number,size:number,now=0)=>{
    const length=Math.abs(to-from);
    if(!length || size<1 || size>seatX.length || !stops.includes(from) || !stops.includes(to))
      throw new Error("Invalid shuttle route");
    const earliest=Math.ceil((ready-first-3.8)/interval);
    // An earlier plan can reach the stop later than a newly issued one.
    // Retain bookings until their actual departure, not the latest ETA.
    for(const leg of occupied.keys())if(first+leg*interval+dwell<now)occupied.delete(leg);
    for(let n=earliest;;n++){
      if(stop(n)!==from || stop(n+length)!==to)continue;
      const legs=Array.from({length},(_,i)=>n+i);
      const seats=seatX.map((_,i)=>i).filter(i=>legs.every(k=>!occupied.get(k)?.has(i))).slice(0,size);
      if(seats.length!==size)continue;
      for(const k of legs){
        if(!occupied.has(k))occupied.set(k,new Set());
        for(const i of seats)occupied.get(k)!.add(i);
      }
      return {seats,board:first+n*interval+3.8,exit:first+(n+length)*interval+1};
    }
  };
  return Object.assign(reserve,{
    snapshot:()=>Array.from(occupied,([leg,seats])=>[leg,[...seats]] as const),
    restore(bookings:readonly (readonly [number,readonly number[]])[]){
      occupied.clear();
      for(const [leg,seats] of bookings) occupied.set(leg,new Set(seats));
    }
  });
}

export function campusShuttle(o:OfficeObjects,room:THREE.Group,spread:number,boulevard:number,night:boolean){
  const iron="#233438",ivory="#efe9d9",teal="#206861";
  const stone=textured(o,"pavers","#d6cdb9",.55,2.16);
  for(const [i,wing] of [-1,0,1].entries()){
    const platform=o.group(room,wing*spread+stopX,boulevard);
    o.box(platform,0,-.19,5.01,1.78,.443,6.8,ivory).material=stone;
    o.box(platform,0,-.18,7.85,4.73,.44,1.22,ivory).material=textured(o,"pavers","#cfc4af",1.47,.38);
    o.box(platform,0,.044,8.32,4.72,.01,.113,"#e7b650");
    const post=o.group(platform,1.88,7.26);
    o.cylinder(post,0,1.09,0,.045,.062,2.19,iron);
    o.box(post,0,1.98,0,1.26,.66,.09,teal);
    o.sign(post,"SHUTTLE   "+"ABC"[i],"A    •    B    •    C       /       CAMPUS",1.23,.61,0,1.98,-.051,true).rotation.y=Math.PI;
    o.sign(post,"SHUTTLE   "+"ABC"[i],"CAMPUS   /   ELECTRIC",1.23,.61,0,1.98,.051,true);
    if(night)pavementLight(o,platform,0,.056,7.66,3.24);
  }
  const bus=o.group(room,0,boulevard+roadZ);
  bus.name="Campus shuttle";
  const glass=new THREE.MeshStandardMaterial({color:"#a9d6de",opacity:.17,transparent:true,depthWrite:false,roughness:.16});
  o.box(bus,0,-.057,0,4.67,.206,1.86,teal);
  o.box(bus,0,.056,0,4.59,.027,1.82,iron);
  o.box(bus,0,2.116,0,4.68,.141,1.94,ivory);
  o.box(bus,0,2.193,0,3.31,.042,1.3,"#334952");
  for(let j=-4;j<=4;j++)o.box(bus,j*.364,2.218,0,.017,.009,1.3,"#849899");
  const route=o.texture(768,96,c=>{
    c.fillStyle="#122829";c.fillRect(0,0,768,96);
    c.fillStyle="#dfeca8";c.textAlign="center";
    c.font='650 59px "DM Sans Variable", sans-serif';
    c.fillText("CAMPUS    A  •  B  •  C",384,69);
  });
  const panel=o.mesh(bus,new THREE.PlaneGeometry(1.88,.235),
    new THREE.MeshBasicMaterial({map:route,toneMapped:false}),0,2.054,-.981);
  panel.rotation.y=Math.PI;
  o.box(bus,0,2.054,-.974,1.93,.252,.012,iron);
  const wheels:THREE.Mesh[]=[];
  for(const s of [-1,1]){
    o.box(bus,0,2.032,s*.932,4.61,.09,.044,teal);
    o.box(bus,0,1.981,s*.793,3.99,.028,.072,ivory).material=o.glow("#ffeac1");
    o.box(bus,s*2.28,.325,0,.089,.57,1.85,teal);
    o.box(bus,s*2.28,1.323,0,.028,1.43,1.8,iron).material=glass;
    for(const side of [-1,1]){
      o.box(bus,s*2.25,1.04,side*.902,.119,2,.098,iron);
      const wheel=o.group(bus,s*1.945,side*.845);
      wheel.position.y=.048;
      o.cylinder(wheel,0,0,0,.317,.317,.201,"#202224").rotation.x=Math.PI/2;
      o.cylinder(wheel,0,0,side*.106,.195,.195,.035,"#aebbb9").rotation.x=Math.PI/2;
      wheels.push(o.box(wheel,0,0,side*.135,.044,.312,.019,iron));
      o.box(bus,s*2.335,.475,side*.62,.035,.125,.294,ivory).material=o.glow("#ffebbf");
    }
  }
  o.box(bus,0,.36,.91,4.51,.57,.046,teal);
  o.box(bus,0,1.325,.909,4.48,1.36,.027,iron).material=glass;
  for(const x of seatX){
    o.box(bus,x,.3,.274,.728,.45,.51,iron);
    o.box(bus,x,.531,.28,.741,.078,.54,"#476964");
    o.box(bus,x,.833,.58,.728,.658,.094,"#496d68");
  }
  const panels=[-1,1].flatMap(s=>[0,1,2].map(index=>{
    const leaf=o.group(bus,0,-.878+index*.054);
    o.box(leaf,0,1.07,0,.724,1.924,.025,iron).material=glass;
    for(const edge of [-1,1])o.box(leaf,edge*.359,1.065,0,.026,1.933,.039,iron);
    o.box(leaf,0,.286,0,.722,.412,.04,teal);
    o.box(leaf,0,.43,-.022,.722,.035,.004,"#d1da8a");
    return {leaf,s,index};
  }));
  o.animate(bus,t=>{
    const {x,open}=shuttleState(t,spread);
    bus.position.x=x;
    for(const {leaf,s,index} of panels)leaf.position.x=s*THREE.MathUtils.lerp(.366+index*.732,1.874,open);
    for(const wheel of wheels)wheel.rotation.z=-x/.317;
  });
}
