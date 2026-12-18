import type { CampusBreak } from "../store/teamStories";
import { benchX, benchZ, roadZ, seatX, shuttleReservations, shuttleState, stopX } from "./campusTransit";
import * as THREE from "three";
import type { Site } from "../data/officeSites";
import type { OfficeObjects } from "./officeObjects";
import { carpet, textured } from "./surfaceMaps";
import { officePaths } from "./officePaths";

export const storey = 5.6;
export function siteOrigin(site: Site, campus: boolean, width: number) {
  return new THREE.Vector3(campus ? (site.wing - 1) * (width + 6) : 0, site.level * storey, 0);
}
export type Floor = { site: Site; room: THREE.Group; root: THREE.Group };
const V = THREE.Vector3;
const { smoothstep, lerp } = THREE.MathUtils;
export const liftX = [-2.65, 2.65];
const travelTime = (from: number, to: number) => from === to ? 0 : 1 + Math.abs(from-to)/4.2;
const doorTime=.78, clearance=.24, rowDelay=.76;
export const liftCapacity=4;
export type Passenger={id:string;from:THREE.Vector3;to:THREE.Vector3;speed:number;shuttle?:boolean;outside?:CampusBreak};
export type Phase = CampusBreak | "Waiting for shuttle" | "Boarding shuttle" | "Riding shuttle" | "Leaving shuttle" | "Waiting for group" | "Walking" | "Waiting for lift" | "Boarding" | "Riding lift" | "Exiting lift" | "Crossing plaza";
type LiftCall = Record<"depart"|"arrive"|"board"|"leave"|"stop"|"exit"|"end"|"prior"|"from"|"to",number>;
type CarState = { y:number; available:number; lastY:number; calls:LiftCall[] };
export type Itinerary = {
  clock:number;
  passengers:(Omit<Passenger,"from"|"to"> & { from:number[]; to:number[] })[];
  lifts:{ car:number; call:LiftCall }[];
  bus?:ReturnType<ReturnType<typeof shuttleReservations>>;
};
type Part = { start: number; end: number; phase: Phase; sample: (t:number) => { position: THREE.Vector3; angle: number; gait: number; seated?:number } };

// Two rigid leaves per side slide on parallel tracks. The inside leaf
// travels further and stacks behind the other in the same jamb pocket.
function liftDoors(o:OfficeObjects,parent:THREE.Group,landing:boolean){
  const finish=o.sharedMaterial("lift-steel",()=>textured(o,"steel","#b2bfbd",.5,2));
  const height=landing?2.54:2.34;
  const panels=[-1,1].flatMap(side=>[0,1].map(track=>{
    const closed=side*(.25+track*.5);
    const panel=o.group(parent,closed,(landing?0:-1.028)+track*.046);
    panel.userData.moving=true;
    const door=o.box(panel,0,height/2+.038,0,.5,height,.038,"#a0aeac");
    door.material=finish;
    door.name=landing?"Landing door":"Cabin door";
    o.box(panel,side*.239,height/2+.038,0,.022,height,.043,"#475354");
    o.box(panel,0,.114,0,.5,.117,.042,"#677875");
    return {panel,closed,open:side*1.036};
  }));
  return {panels,slide(gap:number){
    for(const leaf of panels)leaf.panel.position.x=lerp(leaf.closed,leaf.open,gap);
  }};
}

function liftCar(o: OfficeObjects, parent: THREE.Group, x: number, z: number) {
  const group = o.group(parent, x, z);
  const steel = "#26394a";
  const glass = new THREE.MeshStandardMaterial({ color:"#ade6fa",transparent:true,opacity:.15,depthWrite:false });
  group.name = "Panoramic lift";
  o.box(group,0,-.09,0,2.18,.26,2.1,steel);
  o.box(group,0,2.49,0,2.18,.16,2.1,steel);
  o.box(group,0,2.39,0,1.98,.045,2.08,"#ffe899").material = o.glow("#fff2bb");
  for (const side of [-1,1]) {
    o.box(group,side*1.04,1.21,0,.045,2.36,2,steel).material = glass;
    o.box(group,side*1.04,.89,0,.074,.067,2,"#dfa657");
    o.box(group,side*1.03,1.21,1,.074,2.44,.085,steel);
  }
  o.box(group,0,1.2,1,2.08,2.35,.025,steel).material = glass;
  o.box(group,0,.06,1.06,2.12,.074,.045,steel).material = o.glow("#ffce61");
  const trim=textured(o,"steel","#bbc5c5",2,1);
  const mat=o.box(group,0,.047,0,1.93,.014,1.9,steel);
  mat.material=carpet(o,"#505e63",1.93,1.9);
  for(const side of [-1,1]){
    o.box(group,side*.958,1.144,0,.052,.052,1.76,steel).material=trim;
    for(const z of [-.77,.77])o.box(group,side*.99,1.14,z,.094,.068,.06,steel).material=trim;
    o.box(group,side*.895,2.338,0,.044,.02,1.88,steel).material=o.glow("#ffedcf");
    o.box(group,side*.976,1.38,-.73,.043,.39,.18,steel);
    for(let i=0;i<4;i++)o.box(group,side*.948,1.27+i*.071,-.73,.017,.036,.087,steel).material=i===2?o.glow("#ffd17c"):trim;
  }
  const doors=liftDoors(o,group,false);
  const landings: {height:number; doors:ReturnType<typeof liftDoors>; lamps:THREE.Mesh[]}[] = [];
  let available = 0, lastY = 0;
  const calls:LiftCall[]=[];
  const called=o.glow("#ffc66d"), arrived=o.glow("#a2ffcf"), idle=o.material("#425359");
  return {
    group, x, landings, doors,
    snapshot:():CarState=>({y:group.position.y,available,lastY,calls:[...calls]}),
    restore(state:CarState) {
      group.position.y=state.y;
      available=state.available;
      lastY=state.lastY;
      calls.splice(0,calls.length,...state.calls);
    },
    eta: (clock:number, y:number) => Math.max(clock, available) + travelTime(lastY,y),
    reserve(clock:number, ready:number, from:number, to:number, crossing:number) {
      // Dispatch on approach. Hold the landing shut until the last person is
      // in the lobby. The car never moves with a door even partly open.
      const deadhead=travelTime(lastY,from);
      const depart=Math.max(clock,available,ready-deadhead);
      const arrive=depart+deadhead;
      const board=arrive+doorTime+clearance;
      const leave=board+crossing+clearance+doorTime;
      const stop=leave+travelTime(from,to);
      const exit=stop+doorTime+clearance;
      const call={depart,arrive,board,leave,stop,exit,end:exit+crossing+clearance+doorTime,from,to,prior:lastY};
      available = call.end;
      lastY = to;
      calls.push(call);
      return call;
    },
    tick(t:number) {
      while (calls.length && t >= calls[0].end) group.position.y = calls.shift()!.to;
      const c = calls[0];
      let open = 0;
      if (c && t >= c.depart) {
        group.position.y = t < c.arrive ? lerp(c.prior,c.from,smoothstep(t,c.depart,c.arrive))
          : lerp(c.from,c.to,smoothstep(t,c.leave,c.stop));
        const [start,end] = t < c.stop ? [c.arrive,c.leave] : [c.stop,c.end];
        open = smoothstep(t,start,start+doorTime) * (1-smoothstep(t,end-doorTime,end));
      }
      doors.slide(open);
      for (const landing of landings) {
        const gap = Math.abs(landing.height-group.position.y)<.01 ? open : 0;
        landing.doors.slide(gap);
        const waiting=c && c.from===landing.height && t<c.board;
        for(const lamp of landing.lamps)lamp.material=gap>.98?arrived:waiting?called:idle;
      }
    },
  };
}

export function transitNetwork(o: OfficeObjects, scene: THREE.Group, floors: Floor[], w:number, d:number) {
  const edge = d/2;
  const reserveShuttle=shuttleReservations();
  const ground = floors.filter(f => !f.site.level);
  const banks = ground.map(f => liftX.map(x => liftCar(o,scene,f.room.position.x+x,edge+1.14)));
  const paths = new Map(floors.map(f => [f, officePaths(f.room,w,d)]));
  const at = (p:THREE.Vector3) => floors.reduce((a,b) =>
    b.room.position.distanceToSquared(p) < a.room.position.distanceToSquared(p) ? b : a);
  for (const {room,site} of floors) {
    for (const [index,x] of liftX.entries()) {
      if(!site.level){
        o.box(room,x,-.342,edge+1.14,2.4,.231,2.29,"#566369");
        for(const side of [-1,1])o.box(room,x+side*1.17,-.112,edge+1.14,.115,.29,2.33,"#34464d");
      }
      const entry = o.group(room,x,edge+.035);
      const doors=liftDoors(o,entry,true);
      const lamps:THREE.Mesh[]=[];
      banks[site.wing][index].landings.push({height:room.position.y,doors,lamps});
      o.box(room,x,.035,edge,2.14,.045,.28,"#949999");
      for(const mark of [-.067,.067])o.box(room,x,.06,edge+mark,2.08,.003,.012,"#293b3f");
      for (const side of [-1,1]) {
        o.box(room,x+side*1.17,2.56,edge+1.1,.12,storey,.22,"#425a67");
        o.box(room,x+side*1.17,1.32,edge,.19,2.74,.22,"#243142");
        o.box(room,x+side*1.17,1.23,edge-.13,.15,.344,.036,"#949999");
        const call=o.box(room,x+side*1.17,1.26,edge-.161,.084,.08,.02,"#ffda80");
        call.userData.unbatched=true;
        lamps.push(call);
      }
      o.box(room,x,2.77,edge,2.52,.3,.24,"#243142");
      const sign="LIFT " + (x<0?"01":"02");
      o.sign(room,site.code,sign,1.4,.66,x,2.95,edge+.14,true);
      o.sign(room,site.code,sign,1.35,.51,x,2.85,edge-.14,true).rotation.y=Math.PI;
      const lamp=o.box(room,x,2.545,edge-.139,1.71,.042,.031,"#444444");
      lamp.userData.unbatched=true;
      lamps.push(lamp);
    }
    for (const side of [-1,1]) {
      const length=w/2-3.95;
      o.box(room,side*(3.95+length/2),1,edge,length,.08,.1,"#af9168");
      for (let i=0;i<5;i++) o.box(room,side*(3.95+i*length/4),.53,edge,.06,.96,.07,"#485767");
    }
    if (site.level || ground.length===1) o.box(room,0,.57,edge,2.8,1.05,.09,"#39606a");
  }

  // Build a shared itinerary before booking either lift. Each person has
  // their own approach path, queue spot, place in the car and final chair.
  function party(requests:Passenger[],clock:number,recorded?:Itinerary) {
    // Keep the initial points, not references to the actors' moving positions.
    // Rebuild curves from these and reuse bookings without reserving twice.
    const itinerary:Itinerary=recorded ?? {clock,lifts:[],passengers:requests.map(p=>({
      ...p,from:p.from.toArray(),to:p.to.toArray()
    }))};
    let liftIndex=0;
    const a=at(requests[0].from),b=at(requests[0].to);
    const pace=Math.min(...requests.map(p=>p.speed));
    const turnRadius=1.34,gap=.39;
    function passenger(request:Passenger,i:number) {
      const parts:Part[]=[];
      const column=requests.length===1?0:(i%2?1:-1);
      const row=Math.floor(i/2);
      const state={here:request.from.clone(),time:clock+.42};
      function walk(end:THREE.Vector3,floor?:Floor,phase:Phase="Walking",duration?:number) {
        const origin=floor?.room.position??new V();
        const path=floor ? paths.get(floor)!(state.here.clone().sub(origin),end.clone().sub(origin))
          : new THREE.LineCurve3(state.here.clone(),end.clone());
        const start=state.time;
        state.time+=duration??Math.max(.08,path.getLength()/pace);
        parts.push({start,end:state.time,phase,sample:u=>{
          const v=path.getTangentAt(u);
          return {position:path.getPointAt(u).add(origin),angle:Math.atan2(v.x,v.z),gait:1};
        }});
        state.here=end.clone();
      }
      function wait(end:number,phase:Phase,angle:number) {
        if(end<=state.time)return;
        const position=state.here.clone();
        parts.push({start:state.time,end,phase,sample:()=>({position,angle,gait:0})});
        state.time=end;
      }
      // Enter and leave the promenade abreast. The outer walker covers a
      // longer arc while both walkers round each corner in the same time.
      function corner(cx:number,cz:number,side:number,sign:number){
        const radius=turnRadius-side*column*gap;
        const start=state.time;
        state.time+=Math.PI*.5*turnRadius/pace;
        function sample(u:number){
          const a=u*Math.PI*.5;
          const dx=sign<0?-Math.cos(a):Math.sin(a);
          const dz=sign<0?Math.sin(a):Math.cos(a);
          return {position:new V(cx+side*radius*dx,.08,cz+radius*dz),
            angle:side*(sign<0?a:a+Math.PI*.5),gait:1};
        }
        parts.push({start,end:state.time,phase:"Crossing plaza",sample});
        state.here=sample(1).position;
      }
      return {request,column,row,state,walk,wait,parts,corner};
    }
    const travelers=requests.map(passenger);
    const ready=()=>Math.max(...travelers.map(r=>r.state.time));
    function lift(src:Floor,dst:Floor,outdoor:boolean) {
      const y=src.room.position.y,target=dst.room.position.y;
      const cars=banks[src.site.wing];
      const eta=(car:typeof cars[number])=>car.eta(ready(),y)+Math.abs(travelers[0].state.here.x-car.x)/pace;
      const index=recorded ? recorded.lifts[liftIndex].car : eta(cars[0])<=eta(cars[1])?0:1;
      const car=cars[index];
      const rows=Math.ceil(travelers.length/2);
      const crossing=1.59+(rows-1)*rowDelay;
      const queue=travelers.map(({column,row,walk})=>{
        const lobby=new V(car.x+column*.389,y+.06,edge-.88-row*.87);
        walk(lobby,outdoor?undefined:src);
        return lobby;
      });
      const call=recorded ? recorded.lifts[liftIndex++].call : car.reserve(clock,ready(),y,target,crossing);
      if(!recorded)itinerary.lifts.push({car:index,call});
      travelers.forEach(({column,row,walk,wait,state,parts},i)=>{
        wait(call.board+row*rowDelay,"Waiting for lift",0);
        const cabin=new V(car.x+column*.389,y+.06,edge+1.14+(rows===1?0:row?-.408:.408));
        walk(cabin,undefined,"Boarding",1.59);
        const start=state.time;
        const end=call.exit+(rows-1-row)*rowDelay;
        parts.push({start,end,phase:"Riding lift",sample:u=>{
          const t=lerp(start,end,u);
          const height=lerp(y,target,smoothstep(t,call.leave,call.stop));
          return {position:new V(cabin.x,height+.06,cabin.z),
            angle:(column>0?-1:1)*Math.PI*smoothstep(t,start,start+.89),gait:0};
        }});
        state.time=end;
        state.here.y=target+.06;
        walk(new V(queue[i].x,target+.06,edge-.88-(rows-1-row)*.87),undefined,"Exiting lift",1.59);
      });
    }
    const outside=requests[0].outside;
    const boulevard=edge+5;
    if(outside){
      const x=a.room.position.x;
      const direction=outside==="Lunch outside"?-1:1;
      if(a.site.level)lift(a,ground[a.site.wing],false);
      for(const r of travelers)r.walk(new V(x+r.column*gap,.06,edge-.77),a.site.level?undefined:a);
      const muster=ready();
      for(const {column,walk,wait,state,parts} of travelers){
        const lane=column*gap;
        wait(muster,"Waiting for group",0);
        if(outside==="Walking together"){
          // Align both walkers after turning onto the promenade. Each follows
          // a distinct radius around the bend and they swap sides going home.
          const sign=a.site.wing===2?-1:1;
          const begin=x+sign*.68,end=x+sign*11,radius=.62+sign*lane;
          walk(new V(x+lane,.06,boulevard-1.30),undefined,"Crossing plaza");
          walk(new V(begin,.06,boulevard-radius),undefined,outside,.79);
          walk(new V(end,.06,boulevard-radius),undefined,outside,9);
          const start=state.time;
          state.time+=1.72;
          parts.push({start,end:state.time,phase:outside,sample:u=>{
            const theta=u*Math.PI;
            return {position:new V(end+sign*Math.sin(theta)*radius,.06,
              boulevard-radius*Math.cos(theta)),angle:sign*(Math.PI/2-theta),gait:1};
          }});
          state.here=new V(end,.06,boulevard+radius);
          walk(new V(begin,.06,boulevard+radius),undefined,outside,9);
          walk(new V(x-lane,.06,boulevard-.06),undefined,outside,.79);
          walk(new V(x-lane,.06,edge-.77),undefined,"Crossing plaza");
        }else{
          walk(new V(x+lane,.06,boulevard-.68),undefined,"Crossing plaza");
          const bx=x+direction*benchX+lane;
          walk(new V(bx,.06,boulevard+.66),undefined,"Crossing plaza",4.2);
          const seat=new V(bx,.06,boulevard+benchZ-.07);
          walk(new V(bx,.06,seat.z-.49),undefined,"Crossing plaza");
          const start=state.time,stay=outside==="Lunch outside"?26:19;
          state.time+=stay;
          parts.push({start,end:state.time,phase:outside,sample:u=>{
            const t=u*stay;
            const seated=smoothstep(t,.41,1.14)*(1-smoothstep(t,stay-1.1,stay-.38));
            return {position:new V(bx,.06,seat.z-.49*(1-seated)),angle:Math.PI*smoothstep(t,0,.53)+column*.21*seated,
              seated,gait:0};
          }});
          walk(new V(bx,.06,boulevard+.35),undefined,"Crossing plaza");
          walk(new V(x+lane,.06,boulevard-.96),undefined,"Crossing plaza");
          walk(new V(x+lane,.06,edge-.77),undefined,"Crossing plaza");
        }
      }
      if(a.site.level){
        if(outside==="Walking together")for(const r of travelers)r.column*=-1;
        lift(ground[a.site.wing],a,true);
      }
    }else if(a.site.wing===b.site.wing)lift(a,b,false);
    else {
      if(a.site.level)lift(a,ground[a.site.wing],false);
      const x=a.room.position.x,dest=b.room.position.x,side=Math.sign(dest-x);
      for(const r of travelers)r.walk(new V(x+r.column*.39,.06,edge-.77-r.row*.85),a.site.level?undefined:a);
      const muster=ready();
      if(requests[0].shuttle){
        const crossing=(x:number,z:number)=>new V(x,.06,boulevard+z);
        for(const {column,walk,wait} of travelers){
          wait(muster,"Waiting for group",0);
          walk(crossing(x+column*gap,.35),undefined,"Crossing plaza");
          walk(crossing(x+stopX+column*gap,1.24),undefined,"Crossing plaza");
          walk(crossing(x+stopX+column*gap,7.32),undefined,"Crossing plaza");
        }
        const booking=recorded ? recorded.bus! : reserveShuttle(a.site.wing,b.site.wing,ready()+1.1,travelers.length,clock);
        if(!recorded)itinerary.bus=booking;
        travelers.forEach(({column,walk,wait,state,parts},i)=>{
          const seat=stopX+seatX[booking.seats[i]];
          walk(crossing(x+seat,7.87),undefined,"Crossing plaza",1);
          wait(booking.board,"Waiting for shuttle",0);
          walk(crossing(x+seat,roadZ-.24),undefined,"Boarding shuttle",1.25);
          const start=state.time,end=booking.exit;
          parts.push({start,end,phase:"Riding shuttle",sample:u=>{
            const t=lerp(start,end,u);
            const seated=smoothstep(t,.48+start,1.1+start)*(1-smoothstep(t,end-.95,end-.16));
            const bus=shuttleState(t,w+6);
            return {position:new V(bus.x+seat-stopX,.081,boulevard+roadZ-.24+.48*seated),
              angle:Math.PI*smoothstep(t,start,start+.55),gait:0,seated};
          }});
          state.time=end;
          state.here=crossing(dest+seat,roadZ-.24);
          walk(crossing(dest+seat,7.83),undefined,"Leaving shuttle",1.36);
          walk(crossing(dest+stopX+column*gap,7.19),undefined,"Crossing plaza");
          walk(crossing(dest+stopX+column*gap,1.22),undefined,"Crossing plaza");
          walk(crossing(dest+column*gap,.31),undefined,"Crossing plaza");
          walk(new V(dest+column*gap,.06,edge-.77),undefined,"Crossing plaza");
        });
      }else{
        const center=edge+5+side*.55;
        const turnZ=center-turnRadius;
        for(const r of travelers) {
          const {column,row,walk,wait,corner}=r;
          wait(muster+row*.73,"Waiting for group",0);
          walk(new V(x+column*gap,.08,turnZ),undefined,"Crossing plaza");
          corner(x+side*turnRadius,turnZ,side,-1);
          walk(new V(dest-side*turnRadius,.08,center-side*column*gap),undefined,"Crossing plaza");
          corner(dest-side*turnRadius,turnZ,side,1);
          r.column=-column;
          walk(new V(dest+r.column*gap,.06,edge-.77-row*.85),undefined,"Crossing plaza");
        }
      }
      if(b.site.level)lift(ground[b.site.wing],b,true);
    }
    const riders=requests.map(r=>r.id);
    return travelers.map(({request,state,walk,parts},i)=>{
      // File through narrow suite entrances, then take separate seats.
      if(i)travelers[i].wait(state.time+i*.56,"Waiting for group",Math.PI);
      walk(request.to,b);
      return {itinerary,duration:state.time-clock+.42,outside,shuttle:!!requests[0].shuttle && a.site.wing!==b.site.wing,target:b.site,source:a.site,riders,sample(t:number) {
        const index=parts.findIndex(p=>t<p.end);
        const part=parts[index]??parts[parts.length-1];
        const u=THREE.MathUtils.clamp((t-part.start)/Math.max(.001,part.end-part.start),0,1);
        const pose=part.sample(u);
        let turnAhead=0;
        if(pose.gait && index>=0){
          // Ease into corners from both sides. Look into the turn before
          // the feet follow, and come to rest at doors and queue positions.
          for(const sign of [-1,1]){
            const near=parts[index+sign];
            const dt=sign>0 ? part.end-t : t-part.start;
            if(!near || dt>.38)continue;
            const adjacent=near.sample(sign>0?0:1);
            const delta=adjacent.angle-pose.angle;
            const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
            const blend=1-smoothstep(dt,0,Math.min(.3,(part.end-part.start)*.5));
            if(!adjacent.gait)pose.gait*=1-blend;
            if(sign>0)turnAhead=THREE.MathUtils.clamp(angle,-.46,.46)*(1-smoothstep(dt,0,.38));
            pose.angle+=angle*blend*(adjacent.gait?.5:1);
          }
        }
        return {...pose,phase:part.phase,turnAhead};
      }};
    });
  }

  function journeys(requests:Passenger[],clock:number) {
    const routes=new Map<string,Passenger[]>();
    for(const request of requests) {
      const a=at(request.from),b=at(request.to);
      if(a===b && !request.outside)continue;
      const key=a.site.id+"/"+b.site.id+"/"+(request.outside??(request.shuttle?"bus":"walk"));
      if(!routes.has(key))routes.set(key,[]);
      routes.get(key)!.push(request);
    }
    const results=new Map<string,ReturnType<typeof party>[number]>();
    for(const route of routes.values())for(let i=0;i<route.length;i+=liftCapacity){
      const batch=route.slice(i,i+liftCapacity);
      party(batch,clock).forEach((trip,j)=>results.set(batch[j].id,trip));
    }
    return results;
  }
  function journey(from:THREE.Vector3,to:THREE.Vector3,clock:number,speed:number) {
    return journeys([{from,to,speed,id:"solo"}],clock).get("solo");
  }
  function snapshot(){
    return {cars:banks.flat().map(car=>car.snapshot()),bookings:reserveShuttle.snapshot()};
  }
  return { journey,journeys,at,floors,banks,snapshot,
    restore(state:ReturnType<typeof snapshot>){
      const cars=banks.flat();
      if(cars.length!==state.cars.length)throw Error("Changed lift layout");
      cars.forEach((car,i)=>car.restore(state.cars[i]));
      reserveShuttle.restore(state.bookings);
    },
    replay(saved:Itinerary){
      return party(saved.passengers.map(p=>({...p,from:new V().fromArray(p.from),to:new V().fromArray(p.to)})),saved.clock,saved);
    },
    route(from:THREE.Vector3,to:THREE.Vector3) {
      const floor=at(to), origin=floor.room.position;
      const curve=paths.get(floor)!(from.clone().sub(origin),to.clone().sub(origin));
      curve.points.forEach(p=>p.add(origin));
      return curve;
    },
    tick(t:number) { for(const bank of banks) for(const car of bank) car.tick(t); },
  };
}
export type Transit = ReturnType<typeof transitNetwork>;
