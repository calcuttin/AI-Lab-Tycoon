import * as THREE from "three";
import type { Site } from "../data/officeSites";
import type { OfficeObjects } from "./officeObjects";
import { officePaths } from "./officePaths";

export const storey = 5.6;
export function siteOrigin(site: Site, campus: boolean, width: number) {
  return new THREE.Vector3(campus ? (site.wing - 1) * (width + 6) : 0, site.level * storey, 0);
}
export type Floor = { site: Site; room: THREE.Group; root: THREE.Group };
const V = THREE.Vector3;
const { smoothstep, lerp } = THREE.MathUtils;
const liftX = [-2.65, 2.65];
const travelTime = (from: number, to: number) => from === to ? 0 : 1 + Math.abs(from-to)/4.2;
export type Phase = "Walking" | "Waiting for lift" | "Boarding" | "Riding lift" | "Exiting lift" | "Crossing plaza";
type Part = { start: number; end: number; phase: Phase; sample: (t:number) => { position: THREE.Vector3; angle: number; gait: number } };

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
  const doors = [-1,1].map(side => o.box(group,side*.49,1.21,-.98,1,2.34,.08,"#7b9698",.35,.55));
  const landings: {height:number; panels: THREE.Group[]}[] = [];
  let available = 0, lastY = 0;
  const calls: { depart:number; arrive:number; leave:number; stop:number; end:number; prior:number; from:number; to:number }[] = [];
  return {
    group, x, landings,
    eta: (clock:number, y:number) => Math.max(clock, available) + travelTime(lastY,y),
    reserve(clock:number, ready:number, from:number, to:number) {
      const depart = Math.max(clock, available);
      const arrive = depart + travelTime(lastY,from);
      const leave = Math.max(ready, arrive + .38) + 1.66;
      const stop = leave + travelTime(from,to);
      const call = { depart, arrive, leave, stop, end:stop+2.06, from, to, prior:lastY };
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
        open = smoothstep(t,start,start+.36) * (1-smoothstep(t,end-.36,end));
      }
      doors.forEach((door,i) => door.position.x = (i ? 1 : -1)*(.49+.49*open));
      for (const landing of landings) {
        const gap = Math.abs(landing.height-group.position.y)<.01 ? open : 0;
        landing.panels.forEach((panel,i)=>panel.position.x=(i?1:-1)*(.5+.5*gap));
      }
    },
  };
}

export function transitNetwork(o: OfficeObjects, scene: THREE.Group, floors: Floor[], w:number, d:number) {
  const edge = d/2;
  const ground = floors.filter(f => !f.site.level);
  const banks = ground.map(f => liftX.map(x => liftCar(o,scene,f.room.position.x+x,edge+1.14)));
  const paths = new Map(floors.map(f => [f, officePaths(f.room,w,d)]));
  const at = (p:THREE.Vector3) => floors.reduce((a,b) =>
    b.room.position.distanceToSquared(p) < a.room.position.distanceToSquared(p) ? b : a);
  for (const {room,site} of floors) {
    for (const [index,x] of liftX.entries()) {
      const entry = o.group(room,x,edge+.035);
      const panels = [-1,1].map(side=>{
        const panel=o.group(entry,side*.5,0);
        panel.userData.moving=true;
        o.box(panel,0,.46,0,.99,.89,.06,"#52717a",.37,.4);
        o.box(panel,0,.96,0,.99,.09,.07,"#d8b671");
        o.box(panel,side*.47,1.65,0,.055,1.41,.06,"#52717a");
        return panel;
      });
      banks[site.wing][index].landings.push({height:room.position.y,panels});
      for (const side of [-1,1]) {
        o.box(room,x+side*1.17,2.56,edge+1.1,.12,storey,.22,"#425a67");
        o.box(room,x+side*1.17,1.32,edge,.19,2.74,.22,"#243142");
        o.box(room,x+side*1.17,1.26,edge-.13,.105,.24,.05,"#ffda80").material=o.glow("#ffdf81");
      }
      o.box(room,x,2.77,edge,2.52,.3,.24,"#243142");
      o.sign(room,site.code,"LIFT " + (x<0?"01":"02"),1.4,.66,x,2.95,edge+.14,true);
    }
    for (const side of [-1,1]) {
      const length=w/2-3.95;
      o.box(room,side*(3.95+length/2),1,edge,length,.08,.1,"#af9168");
      for (let i=0;i<5;i++) o.box(room,side*(3.95+i*length/4),.53,edge,.06,.96,.07,"#485767");
    }
    if (site.level || ground.length===1) o.box(room,0,.57,edge,2.8,1.05,.09,"#39606a");
  }

  function journey(from: THREE.Vector3, to: THREE.Vector3, clock:number, speed:number) {
    const a = at(from), b = at(to);
    if (a === b) return;
    const parts: Part[] = [];
    let time = clock + .42;
    let here = from.clone();
    function walk(end: THREE.Vector3, floor?: Floor, phase:Phase="Walking", duration?:number) {
      const origin = floor?.room.position ?? new V();
      const path = floor ? paths.get(floor)!(here.clone().sub(origin), end.clone().sub(origin))
        : new THREE.LineCurve3(here.clone(),end.clone());
      const start=time;
      time += duration ?? Math.max(.08,path.getLength()/speed);
      parts.push({start,end:time,phase,sample:u => {
        const v=path.getTangentAt(u);
        return {position:path.getPointAt(u).add(origin), angle:Math.atan2(v.x,v.z), gait:1};
      }});
      here=end.clone();
    }
    function lift(src:Floor, dst:Floor, outdoor:boolean) {
      const y = src.room.position.y, target = dst.room.position.y;
      const cars=banks[src.site.wing];
      const eta = (car:typeof cars[number]) => car.eta(clock,y)+Math.abs(here.x-car.x)/speed;
      const car=eta(cars[0])<=eta(cars[1]) ? cars[0] : cars[1];
      const lobby = new V(car.x,y+.06,edge-.66);
      walk(lobby,outdoor ? undefined : src);
      const call=car.reserve(clock,time,y,target);
      parts.push({start:time,end:call.leave-1.28,phase:"Waiting for lift",
        sample:()=>({position:lobby,angle:0,gait:0})});
      time=call.leave-1.28;
      walk(new V(car.x,y+.06,edge+1.14),undefined,"Boarding",1.13);
      parts.push({start:time,end:call.stop+.4,phase:"Riding lift",sample:u=>{
        const t=lerp(call.leave-.15,call.stop+.4,u);
        const height=lerp(y,target,smoothstep(t,call.leave,call.stop));
        return {position:new V(car.x,height+.06,edge+1.14),angle:Math.PI*smoothstep(u,0,.42),gait:0};
      }});
      time=call.stop+.4;
      here.y=target+.06;
      walk(new V(car.x,target+.06,edge-.66),undefined,"Exiting lift",1.15);
    }
    if (a.site.wing === b.site.wing) lift(a,b,false);
    else {
      if (a.site.level) lift(a,ground[a.site.wing],false);
      const x=a.room.position.x, dest=b.room.position.x, side=Math.sign(dest-x);
      walk(new V(x+.36*side,.06,edge-.65),a.site.level ? undefined : a);
      const lane=edge+5+.44*side;
      walk(new V(x+.36*side,.08,lane),undefined,"Crossing plaza");
      walk(new V(dest+.36*side,.08,lane),undefined,"Crossing plaza");
      walk(new V(dest+.36*side,.06,edge-.65),undefined,"Crossing plaza");
      if (b.site.level) lift(ground[b.site.wing],b,true);
    }
    walk(to,b);
    return {duration:time-clock+.42, target:b.site, source:a.site, sample(t:number) {
      const part=parts.find(p=>t<p.end) ?? parts[parts.length-1];
      const u=THREE.MathUtils.clamp((t-part.start)/Math.max(.001,part.end-part.start),0,1);
      return {...part.sample(u), phase:part.phase};
    }};
  }
  return { journey, at, floors, banks,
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
