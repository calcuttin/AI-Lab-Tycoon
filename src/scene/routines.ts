import type { ModelPortrait } from "../data/founderLooks";
import * as THREE from "three";
import { equipmentStops, roomSeats, type hallwaySpans } from "../data/floorPlan";
import type { Activity, Moment, CampusBreak } from "../store/teamStories";
import { identitySeed } from "../data/employeeIdentity";
import type { Demeanor } from "./employeeActing";
import { coffeePivot, counterTurn, counterYaw, mugRest, mugScale } from "./employeeHands";
import { employeeModel } from "./employeeModel";
import type { OfficeObjects } from "./officeObjects";
import type { Passenger, Phase, Transit, Itinerary } from "./transit";
import { officePaths } from "./officePaths";

const pi = Math.PI;
const { smoothstep, lerp } = THREE.MathUtils;
export type JourneyStatus = {
  id:string; phase:Phase | "Getting ready" | "Visiting" | "Waiting for host" | "In meeting";
  outside?:CampusBreak; shuttle?:boolean; from?:string; to:string; host?:string; riders?:string[]; meeting?:string;
};
// Use the same compact, destination-specific labels in the game and the
// isolated campus preview, including the walk to each transit stop.
export function journeyLabel(j:JourneyStatus){
  const path=j.from ? j.from+" → "+j.to : j.to;
  const route=j.outside ?? (j.shuttle ? "Shuttle "+path : path);
  const phase=j.phase===j.outside ? j.to : j.phase.replace(" for shuttle","").replace(" shuttle","");
  return {route,phase};
}
export type Seat = { portrait?: ModelPortrait; desk: THREE.Group; chair?: THREE.Group; standing: boolean; working: boolean };
type Spot = { position: THREE.Vector3; angle: number; scale: number; seated: boolean };
type Lane = { speed: number; path: THREE.CatmullRomCurve3; length: number };
type Destination = Spot & { coffeeStart?: number; coffeeEnd?: number; attendees?:string[]; partner?: string; cue?: number; slotId?: string; kind: Activity; side: number; lane?: Lane };

function packCurve(path:THREE.CatmullRomCurve3) {
  return {points:path.points.map(point=>point.toArray()),tension:path.tension};
}
function unpackCurve({points,tension}:ReturnType<typeof packCurve>) {
  if(points.length<2 || points.some(p=>p.length!==3 || !p.every(Number.isFinite)))throw Error("Invalid path");
  return new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3().fromArray(p)),false,"catmullrom",tension);
}
export type TravelSnapshot=ReturnType<ReturnType<typeof stageTeam>["snapshot"]>;

function station(kind: Activity, side: number, paired: boolean, upgrade?:string): [number, number, number, number, boolean] {
  // X, Z, yaw, elevation and whether the furnishing supports a seated pose.
  const stops=equipmentStops(upgrade);
  const stop=stops[side===1?1:0]??stops[0];
  switch(upgrade) {
    case "coffee_corner": return [side*.60,.714,-side*counterYaw,.05,false];
    case "gym_corner": return [0,.264,pi,.338,true];
    case "nap_corner": return [-.588,.286,.241,-.014,true];
    case "meeting_booth":
    case "conference_room": return [...stop,pi+(paired?side*.51:0),.072,true];
    case "game_corner": return [...stop,-side*pi/2,.05,false];
    case "it_closet":
    case "server_room": return [...stop,pi,.05,false];
    case "exec_office": return [...stop,0,.077,true];
    case "reception_desk":
    case "lobby": return [...stop,0,.05,false];
    case "full_kitchen": if(!paired)return [.426,.707,pi,.05,false];
  }
  switch (kind) {
    case "gym": return [0, 0.19, pi, 0.21, false];
    case "quiet": return [0.3, 0.2, -0.4, -0.33, true];
    case "nap": return [0, 0.13, 0.1, 0.04, true];
    case "game": return [side * 1.36, 0, -side * pi / 2, 0.05, false];
    case "meeting": return [0.5 * side, 0.9, pi + side * 0.51, 0, true];
    case "review": return [0, 0.59, pi, 0, true];
    case "server": return [0, 0.91, pi, 0.05, false];
    case "stock": return [0, 0.8, pi, 0.05, false];
    case "welcome": return [-0.32, -0.79, 0, 0.05, false];
    default: return paired ? [side * 0.6, 0.96, -side * 1.57, 0.05, false] : [-0.22, 0.82, pi, 0.05, false];
  }
}

export function stageTeam(o: OfficeObjects, room: THREE.Group, width: number, depth: number,
  seats: Map<string, Seat>, areas: Map<string, THREE.Group>, transit?: Transit) {
  const route = transit?.route ?? officePaths(room, width, depth);
  function accessible(position:THREE.Vector3) {
    const floor=transit?.at(position).room ?? room;
    return floor.userData.reachablePoint?.(position) ?? position;
  }
  const actors = new Map<string, ReturnType<typeof employeeModel>>();
  // Routes and actors share the team's local coordinates, even when an
  // independently simulated suite is offset from the player's origin.
  function localPoint(group:THREE.Group,point:THREE.Vector3){
    return room.worldToLocal(group.localToWorld(point));
  }
  const homes = new Map<string, Spot>();
  const balls = new Map<string, THREE.Mesh>();
  const counterMugs = new Map<string, THREE.Group[]>();
  for (const [slot, area] of areas) {
    if(area.userData.upgrade==="coffee_corner"){
      // Keep each mug visible while the employees approach or walk away.
      // The wrist takes over at exactly the same position and orientation.
      counterMugs.set(slot,[-1,1].map(side=>{
        const [x,z,yaw]=station("coffee",side,true,"coffee_corner");
        const stance=o.group(area,x,z,yaw);
        const mug=o.group(stance,0,0);
        mug.name="Counter mug";
        mugRest(mug.position,side,area.userData.worktop);
        mug.scale.set(side*mugScale,mugScale,mugScale);
        o.mug(mug,0,-.077,0);
        mug.traverse(part=>{part.userData.unbatched=true;});
        return mug;
      }));
    }
    if (!area.userData.tableTennis) continue;
    const ball = o.sphere(area, 0, 1.21, 0, 0.06, "#fffbc7");
    ball.userData.unbatched = true;
    balls.set(slot, ball);
  }
  for (const [id, seat] of seats) {
    const { desk, standing } = seat;
    const position = localPoint(desk,new THREE.Vector3(0, standing ? 0.05 : 0, 0.84));
    const scale = desk.getWorldScale(new THREE.Vector3()).x;
    homes.set(id, { position, angle: pi + new THREE.Euler().setFromQuaternion(desk.getWorldQuaternion(new THREE.Quaternion()),"YXZ").y, seated: !standing, scale });
    actors.set(id, employeeModel(o, room, id, seat.portrait));
  }
  let clock = 0;
  let expressions = new Map<string, Demeanor>();
  const turns = new Map<string, { start: number; from: number }>();
  const destinations = new Map<string, Destination>();
  const trips = new Map<string, { path?: THREE.CatmullRomCurve3; journey?: ReturnType<Transit["journey"]>; start: number; duration: number;
    sitting: number; scale: number; angle: number; custom?: boolean }>();

  let latest: Moment[] = [];
  const lastBreak=new Map<string,number>();
  const pending = new Map<string, number>();
  const visits = new Map<string, {site:number; until?:number; host?:string; automatic?:boolean}>();

  // Use the floor's actual passageways for walking breaks. A moved wall or
  // cabinet can interrupt a corridor, so route these walks just like visits.
  const lanes=new Map<THREE.Group,THREE.CatmullRomCurve3[]>();
  function corridor(home: Spot, index:number) {
    const floor=transit?.at(home.position).room ?? room;
    const halls: ReturnType<typeof hallwaySpans> = floor.userData.halls ?? [];
    const [x,z,,length,across]=halls[index] ?? halls[0] ?? [0,depth/2-.52,1,width-1.4,true];
    const walks=lanes.get(floor)??[];
    lanes.set(floor,walks);
    if(!walks[index]) {
      function end(sign:number) {
        const reach=sign*(length/2-Math.min(1.3,length*.09));
        const target=new THREE.Vector3(x+(across?reach:0),.07,z+(across?0:reach));
        if(transit)target.add(floor.position);
        return accessible(target);
      }
      walks[index]=route(end(-1),end(1));
    }
    return walks[index];
  }

  function plan(moments: Moment[], immediate = false) {
    latest = moments;
    const next = new Map<string, Destination>();
    // Reserve a furnished space until its last participant has arrived
    // and the group has had time together, even across a schedule change.
    const reserved=new Set<string>();
    for(const [id,d] of destinations) {
      if(d.slotId && (trips.get(id)?.custom || trips.get(id)?.journey || pending.has(id))) reserved.add(d.slotId);
    }
    // On an ordinary return to work, release the mug before walking.
    // Keep booked meetings, new assignments and immediate cuts on time.
    if(!immediate)for(const [id,d] of destinations){
      if(d.coffeeStart===undefined || d.coffeeEnd!==undefined || !d.slotId ||
        reserved.has(d.slotId) || visits.has(id) || moments.some(m=>m.ids.includes(id) || m.slotId===d.slotId))continue;
      d.coffeeEnd=clock+2.05;
      pending.set(id,d.coffeeEnd);
    }
    // A scheduled desk review uses the same booked ride as a manual visit.
    // Keep the host available until the guest has actually had time to sit
    // with them, even if the game clock outruns a busy lift.
    const booked=new Set<string>();
    const occupiedOutdoors=new Set<string>();
    for(const [id,{journey}] of trips)if(journey?.outside){
      booked.add(id);
      occupiedOutdoors.add(journey.source.wing+journey.outside);
    }
    for(const [guest,visit] of visits){
      booked.add(guest);
      if(visit.host)booked.add(visit.host);
    }
    if(!immediate && transit)for(const {visitSite,ids:[host,guest]} of moments){
      if(!visitSite || booked.has(host) || booked.has(guest) || !homes.has(host) || !homes.has(guest))continue;
      visits.set(guest,{site:visitSite,host,automatic:true,until:clock+8});
      booked.add(host);
      booked.add(guest);
    }
    const calls: Moment[] = [];
    for (const [guest, visit] of visits) {
      if (visit.host) calls.push({ kind:"pair", ids:[visit.host, guest], title:"Desk visit", line:"" });
    }
    const local=booked.size?moments.filter(m=>!m.ids.some(id=>booked.has(id))):moments;
    const walkers = local.filter(m => m.kind === "walk");
    const gathering=new Set<string>();
    const departures=new Map<string,CampusBreak>();
    for (const moment of [...local,...calls]) {
      const { kind, ids, slotId } = moment;
      if(moment.outside){
        const {activity,round}=moment.outside;
        const home=homes.get(ids[0]);
        const floor=home && transit?.at(home.position);
        if(!immediate && floor && !occupiedOutdoors.has(floor.site.wing+activity) &&
          ids.every(id=>homes.has(id) && transit?.at(homes.get(id)!.position)===floor && lastBreak.get(id)!==round &&
          !trips.has(id) && !pending.has(id) && destinations.get(id)?.kind==="desk")){
          for(const id of ids){
            departures.set(id,activity);
            lastBreak.set(id,round);
          }
        }
        continue;
      }
      if(slotId && reserved.has(slotId) && !immediate)continue;
      // Nobody leaves alone if a teammate is finishing a previous activity.
      if(!immediate && moment.teamMeeting && ids.some(id=>trips.has(id) || pending.has(id) || reserved.has(destinations.get(id)?.slotId??""))){
        for(const id of ids)gathering.add(id);
        continue;
      }
      const cue = ids.length >= 2 ? identitySeed(ids.join("/")) % 1009 / 93 : undefined;
      const area = slotId && areas.get(slotId);
      ids.forEach((id, i) => {
        const home = homes.get(id);
        if (!home) return;
        const side = moment.teamMeeting ? (i<2?-1:1) : i===0?-1:1;
        const partner = moment.teamMeeting ? ids[(i+2)%4] : ids.length===2 ? ids[1-i] : undefined;
        if (area) {
          const fixture=area.userData.fixture;
          if(moment.teamMeeting){
            const [x,z]=(fixture==="meeting"?roomSeats("meeting"):equipmentStops("conference_room"))[i];
            const position=localPoint(area,new THREE.Vector3(x,fixture==="meeting"?.09:.072,z));
            const angle=area.rotation.y+(z>0?pi:0)+Math.sign(x*z)*.17;
            next.set(id,{position,angle,scale:area.scale.x,seated:true,slotId,kind,side,partner,cue,attendees:ids});
            return;
          }
          const [sx,sz]=roomSeats(fixture)[i] ?? [0,0];
          const [x, z, angle, y, seated] = fixture==="private" ? [sx,sz,pi,.09,true] as const
            : fixture==="kitchen" ? (partner ? [sx,sz,-side*1.97,.09,false] as const : [.426,-.513,pi,.09,false] as const)
            : fixture==="lounge" ? [sx,sz,partner?-side*.53:0,.145,true] as const
            : fixture==="meeting" ? [sx,sz,pi+side*.51,.09,true] as const
            : slotId==="garage-sofa" ? [.41,-.23,-.13,.055,true] as const
            : fixture==="sofa" ? [.24,.04,.1,.055,true] as const
            : area.userData.fixture==="board" ? [0,.32,pi,.05,false] as const : station(kind, side, ids.length > 1,area.userData.upgrade);
          const position = localPoint(area,new THREE.Vector3(area.userData.beltX ?? x, y, z));
          next.set(id, { partner, cue, slotId, position, angle: angle + area.rotation.y, scale: area.scale.x, seated, kind, side });
        } else if (kind === "pair") {
          const host = homes.get(ids[0])!;
          if (!host) return;
          const position = host.position.clone();
          const dir = position.x > (transit?.at(position).room.position.x ?? 0) ? -1 : 1;
          const rotation=host.angle-pi;
          const axis=new THREE.Vector3(0,1,0);
          const sideSpot=(sign:number)=>host.position.clone().add(new THREE.Vector3(sign*1.02,.05,.32)
            .applyAxisAngle(axis,rotation).multiplyScalar(host.scale));
          let facing=dir;
          let guest=accessible(sideSpot(dir));
          if(guest.distanceTo(sideSpot(dir))>.28) {
            facing=-dir;
            guest=accessible(sideSpot(facing));
          }
          if(i) position.copy(guest);
          next.set(id, { ...host, partner, cue, position, angle: rotation + (i ? -facing * 1.87 : facing * 1.28),
            seated: !i && host.seated, kind, side });
        } else if (kind === "walk") {
          const path=corridor(home,walkers.indexOf(moment)%2);
          const length=path.getLength();
          if(length<.8)return;
          const start=path.getPointAt(.2);
          const facing=path.getTangentAt(.2);
          next.set(id, { position:start, angle:Math.atan2(facing.x,facing.z),
            seated: false, scale: 1, lane: { path, length, speed: 1.13 * (expressions.get(id)?.pace ?? 1) }, kind, side });
        }
      });
    }
    const passengers:Passenger[]=[];
    for (const [id, actor] of actors) {
      if(gathering.has(id))continue;
      // A new day can change the plan while a rider is between floors.
      // Finish the booked journey before taking the latest instruction.
      const ongoing=trips.get(id);
      const currentSlot=destinations.get(id)?.slotId;
      if (!immediate && currentSlot && reserved.has(currentSlot)) continue;
      if (ongoing?.journey || ongoing?.custom && !immediate || pending.has(id)) continue;
      const visit = visits.get(id);
      const floor = transit?.floors.find(f => f.site.id === visit?.site);
      if (floor && visit && !visit.host) {
        const position = floor.room.position.clone().add(new THREE.Vector3(0, .06, -depth/2+1.8));
        next.set(id, {position:accessible(position), angle:Math.PI, scale:1, seated:false, kind:"desk", side:1});
      }
      const prior = destinations.get(id);
      const dest = next.get(id) ?? { ...homes.get(id)!, kind: "desk", side: 1 };
      const outside=departures.get(id);
      if (!outside && prior && prior.kind === dest.kind && prior.partner === dest.partner && prior.slotId === dest.slotId &&
          prior.position.equals(dest.position) && prior.angle === dest.angle && prior.coffeeEnd===undefined) continue;
      destinations.set(id, dest);
      turns.delete(id);
      if (prior && !immediate && prior.position.equals(dest.position) && prior.angle !== dest.angle)
        turns.set(id, { start: clock, from: actor.group.rotation.y });
      if (!prior || immediate || !outside && prior.position.equals(dest.position)) {
        trips.delete(id);
        actor.group.position.copy(dest.position);
        actor.group.rotation.y = dest.angle;
        actor.group.scale.setScalar(dest.scale);
        continue;
      }
      const speed = 1.65 * (expressions.get(id)?.pace ?? 1);
      passengers.push({id,from:actor.group.position,to:dest.position,speed,outside,shuttle:visit?.automatic});
      trips.set(id, {start:clock,duration:0,scale:actor.group.scale.x,
        sitting:Number(prior.seated),angle:actor.group.rotation.y});
    }
    const routes=transit?.journeys(passengers,clock);
    for(const {id,from,to,speed} of passengers){
      const trip=trips.get(id)!;
      trip.journey=routes?.get(id);
      trip.custom=!!(transit?.at(to).room??room).userData.solids;
      if(trip.journey)trip.duration=trip.journey.duration;
      else{
        trip.path=route(from,to);
        trip.duration=Math.min(trip.custom?Infinity:6.2,trip.path.getLength()/speed)+.85;
      }
      const visit=visits.get(id);
      if(visit)visit.until=clock+trip.duration+(visit.automatic?8:4);
    }
    tick(clock);
  }

  function tick(t: number, idleTime=0) {
    clock = t;
    transit?.tick(t);
    let reschedule = false;
    for (const [id,until] of pending) if (t >= until) {
      pending.delete(id);
      reschedule = true;
    }
    for (const [id,visit] of visits) if (visit.until && t >= visit.until) {
      if(visit.automatic && latest.some(m=>m.visitSite===visit.site && m.ids[1]===id && m.ids[0]===visit.host))continue;
      visits.delete(id);
      reschedule = true;
    }
    for(const mugs of counterMugs.values())for(const mug of mugs)mug.visible=true;
    for(const area of areas.values()){
      area.userData.inUse=false;
      area.userData.rinsing=false;
    }
    for (const [id, actor] of actors) {
      const dest = destinations.get(id)!;
      const trip = trips.get(id);
      const { group } = actor;
      let sitting = Number(dest.seated);
      let moving = false;
      let gait = 1, turnAhead=0;
      let seatedPhase:Phase|undefined;
      if (trip && t - trip.start < trip.duration) {
        const elapsed = t - trip.start;
        const ending = smoothstep(elapsed, trip.duration - 0.42, trip.duration);
        const starting = smoothstep(elapsed, 0, 0.42);
        const fraction = THREE.MathUtils.clamp((elapsed - 0.42) / (trip.duration - 0.84), 0, 1);
        sitting = trip.sitting * (1 - starting) + sitting * ending;
        const leg = trip.journey?.sample(t);
        turnAhead=leg?.turnAhead??0;
        if(leg?.seated!==undefined){
          sitting=leg.seated;
          if(sitting>.83)seatedPhase=leg.phase;
        }
        const tangent = trip.path?.getTangentAt(fraction);
        const direction = leg?.angle ?? Math.atan2(tangent!.x, tangent!.z);
        group.rotation.y = direction + shortTurn(direction, trip.angle) * (1 - starting)
          + shortTurn(direction, dest.angle) * ending;
        group.position.copy(leg?.position ?? trip.path!.getPointAt(fraction));
        group.scale.setScalar(lerp(trip.scale, dest.scale, fraction));
        gait = starting * (1-ending) * (leg?.gait ?? 1);
        moving = true;
      } else {
        if (trip?.journey || trip?.custom) {
          const partnerTrip=dest.partner && trips.get(dest.partner);
          const together=dest.slotId && dest.partner
            && destinations.get(dest.partner)?.slotId===dest.slotId;
          const arrival=together && partnerTrip ? Math.max(t,partnerTrip.start+partnerTrip.duration) : t;
          if(dest.attendees) {
            // Reserve every chair through the final arrival and a full review.
            const until=Math.max(...dest.attendees.map(person=>{
              const leg=trips.get(person);
              return leg ? leg.start+leg.duration : t;
            }))+12;
            for(const person of dest.attendees)pending.set(person,until);
          }else{
            const until=arrival + (visits.has(id) ? .1 : together ? 4 : 2.5);
            pending.set(id,until);
            if(together && dest.partner) pending.set(dest.partner,until);
          }
        }
        if (trip) trips.delete(id);
        group.position.copy(dest.position);
        group.scale.setScalar(dest.scale);
        group.rotation.y = dest.angle;
        const swivel = turns.get(id);
        if (swivel) {
          const weight = smoothstep(t - swivel.start, 0, .6);
          group.rotation.y = swivel.from + shortTurn(swivel.from, dest.angle) * weight;
          if (weight === 1) turns.delete(id);
        }
        if (dest.lane) {
          const { path, length, speed } = dest.lane;
          const phase = (.2 + (t - (group.userData.entered ??= t)) * speed / length)%2;
          const u=1-Math.abs(1-phase);
          const facing=path.getTangentAt(u);
          group.position.copy(path.getPointAt(u));
          const turn=Math.min(.18,.23/length);
          const direction=phase<1 ? 0 : pi;
          const yaw=direction+pi*(smoothstep(u,1-turn,1)-smoothstep(turn-u,0,turn))*.5*(phase<1?1:-1);
          group.rotation.y = Math.atan2(facing.x,facing.z)+yaw;
        } else group.userData.entered = undefined;
      }
      const seat = seats.get(id)!;
      if (seat.chair) {
        const atDesk = (dest.kind === "pair" || dest.kind === "desk") && dest.seated && !moving;
        const angle = atDesk ? shortTurn(homes.get(id)!.angle, group.rotation.y) : 0;
        seat.chair.rotation.y = angle * sitting;
      }
      const mood = expressions.get(id);
      const partner = dest.partner && destinations.get(dest.partner);
      let pitch, yaw;
      const arrival = dest.partner && trips.get(dest.partner);
      const waiting = dest.attendees ? dest.attendees.some(person=>trips.has(person))
        : (!!arrival && t < arrival.start + arrival.duration) || (!!partner && partner.partner !== id);
      if (partner && dest.partner && !waiting && partner.partner === id) {
        const dx = partner.position.x - dest.position.x;
        const dz = partner.position.z - dest.position.z;
        const dy = eyeLevel(dest, actor.height) - eyeLevel(partner, actors.get(dest.partner)!.height);
        pitch = Math.atan2(dy, Math.hypot(dx, dz));
        yaw = THREE.MathUtils.clamp(shortTurn(dest.angle, Math.atan2(dx, dz)), -.62, .62);
      }
      const stationArea=dest.slotId ? areas.get(dest.slotId) : undefined;
      const atCounter=dest.kind==="coffee" && stationArea?.userData.upgrade==="coffee_corner" && !moving && (!waiting || dest.coffeeEnd!==undefined);
      let coffeeElapsed;
      if(atCounter){
        const mug=counterMugs.get(dest.slotId!)![dest.side<0?0:1];
        mug.visible=false;
        dest.coffeeStart??=t;
        const remaining=dest.coffeeEnd===undefined ? Infinity : Math.max(0,dest.coffeeEnd-t);
        coffeeElapsed=Math.min(t-dest.coffeeStart,remaining);
        if(partner){
          group.rotation.y=dest.angle+dest.side*coffeePivot(coffeeElapsed);
          yaw=dest.side*(counterYaw-counterTurn-pi/2);
        }
      }
      const rinsing=dest.kind==="kitchen" && (stationArea?.userData.upgrade==="full_kitchen" || stationArea?.userData.fixture==="kitchen") && !dest.partner && !moving;
      if(stationArea && !moving){
        stationArea.userData.inUse=true;
        stationArea.userData.rinsing=rinsing;
      }
      const footRest=stationArea?.userData.upgrade==="nap_corner" && !moving ? .093 : 0;
      if(seatedPhase==="Lunch outside" || seatedPhase==="Bench break"){
        const side=trip!.journey!.riders.indexOf(id)===0?-1:1;
        actor.pose("pair",t,sitting,side,false,false,false,0,true,
          {demeanor:mood,yaw:side*.53,cue:trip!.start,lunch:seatedPhase==="Lunch outside"});
      }else actor.pose(waiting && !atCounter ? "desk" : dest.kind, t+(dest.kind==="desk" && !moving?idleTime:0), sitting, dest.side, seat.working && !waiting && !visits.has(id),
        moving, mood?.tired ?? false, gait, !!partner, { demeanor: mood, cue: dest.cue, pitch, yaw, turnAhead, rinsing, footRest,
          coffeeElapsed,
          coffeeSurface:atCounter ? stationArea.userData.worktop-.05 : undefined, fixture: stationArea?.userData.fixture, cycling: stationArea?.userData.upgrade==="gym_corner" });
    }
    if (reschedule) return plan(latest);
    for (const [slotId, ball] of balls) {
      const players = Array.from(destinations.entries()).filter(([id, d]) =>
        d.kind === "game" && d.slotId === slotId && !trips.has(id));
      ball.visible = players.length === 2;
      const phase = (t / 0.88) % 2;
      ball.position.set((1 - Math.abs(1 - phase) * 2) * 0.98, 0.98 + Math.abs(Math.cos(phase * 2 * pi)) * 0.36,
        0.14 * Math.sin(t * 2));
    }
  }
  // A reservation can precede departure while someone finishes a local
  // task. Report what the actor is doing, even as the schedule changes.
  function journeys():JourneyStatus[] {
    if(!transit)return [];
    const entries:JourneyStatus[]=[];
    for(const [id,{journey}] of trips)if(journey)entries.push({
      id,phase:journey.sample(clock).phase,from:journey.outside?undefined:journey.source.code,
      to:journey.target.code,outside:journey.outside,shuttle:journey.shuttle,
      host:visits.get(id)?.host,riders:journey.riders.length>1?journey.riders:undefined,
      meeting:destinations.get(id)?.attendees ? destinations.get(id)?.slotId : undefined,
    });
    for(const [id,dest] of destinations) {
      if(!dest.attendees || dest.attendees.indexOf(id)>=2 || trips.has(id))continue;
      const waiting=dest.attendees.some(person=>trips.has(person));
      entries.push({id,phase:waiting?"Waiting for group":"In meeting",to:transit.at(dest.position).site.code,
        riders:dest.attendees.slice(0,2),meeting:dest.slotId});
    }
    for(const [id,{site,host}] of visits) {
      if(trips.get(id)?.journey)continue;
      const here=transit.at(actors.get(id)!.group.position).site;
      const there=transit.floors.find(f=>f.site.id===site)!.site;
      const ready=here.id===site && (!host || destinations.get(id)?.partner===host);
      const waiting=host && (trips.has(host) || destinations.get(host)?.partner!==id);
      entries.push({id,host,from:here===there ? undefined : here.code,to:there.code,
        phase:!ready ? "Getting ready" : trips.has(id) ? "Walking" : waiting ? "Waiting for host" : "Visiting"});
    }
    return entries;
  }

  // A snapshot contains only active plans. One shared itinerary serves the
  // whole party, including members who have already reached their seats.
  function snapshot(){
    const routes:Itinerary[]=[];
    const people=Array.from(actors,([id,actor])=>{
      const {position,lane,...destination}=destinations.get(id)!;
      const trip=trips.get(id);
      function packTrip({path,journey,...timing}:NonNullable<typeof trip>){
        const route=journey?.itinerary;
        if(route && !routes.includes(route))routes.push(route);
        return {...timing,path:path && packCurve(path),route:route && routes.indexOf(route)};
      }
      return {id,position:position.toArray(),destination,distance:actor.distance,
        entered:actor.group.userData.entered as number|undefined,turn:turns.get(id),
        pending:pending.get(id),lastBreak:lastBreak.get(id),visit:visits.get(id),
        lane:lane && {...lane,path:packCurve(lane.path)},trip:trip && packTrip(trip)};
    });
    return {clock,people,routes,network:transit?.snapshot(),plan:identitySeed(JSON.stringify(latest))};
  }

  function restore(saved:ReturnType<typeof snapshot>,moments:Moment[]){
    const initial=transit?.snapshot();
    try {
      if(!Number.isFinite(saved.clock) || saved.clock<0 || saved.clock>1e10 ||
         saved.people.length!==actors.size || !!saved.network!==!!transit)return false;
      const routes=saved.routes.map(itinerary=>{
        if(!transit || !itinerary.passengers.every(p=>actors.has(p.id) && p.speed>0 && p.speed<10 &&
           [...p.from,...p.to].every(Number.isFinite)))throw Error("Invalid passengers");
        return transit.replay(itinerary);
      });
      destinations.clear();
      for(const p of saved.people){
        const {id,trip,visit,lane}=p;
        const actor=actors.get(id);
        if(!actor || destinations.has(id) || !Number.isFinite(p.distance) ||
           p.position.length!==3 || !p.position.every(Number.isFinite) ||
           (visit && !transit?.floors.some(f=>f.site.id===visit.site)) ||
           (p.destination.partner && !actors.has(p.destination.partner)))throw Error("Stale destination");
        destinations.set(id,{...p.destination,position:new THREE.Vector3().fromArray(p.position),
          lane:lane && {...lane,path:unpackCurve(lane.path)}});
        if(visit)visits.set(id,{...visit});
        if(p.pending!==undefined)pending.set(id,p.pending);
        if(p.lastBreak!==undefined)lastBreak.set(id,p.lastBreak);
        if(p.turn)turns.set(id,p.turn);
        if(trip){
          const {route,path,...timing}=trip;
          const riders=route===undefined ? undefined : routes[route];
          const journey=riders?.[riders[0].riders.indexOf(id)];
          if(!journey && !path)throw Error("Missing journey");
          trips.set(id,{...timing,journey,path:path && unpackCurve(path)});
        }
        actor.group.userData.entered=p.entered;
        actor.resume(p.distance);
      }
      if(saved.network)transit!.restore(saved.network);
      latest=moments;
      tick(saved.clock);
      if(saved.plan!==identitySeed(JSON.stringify(moments)))plan(moments);
      return true;
    }catch{
      // An incompatible visual checkpoint must never prevent loading a company.
      if(initial)transit!.restore(initial);
      for(const map of [destinations,trips,visits,pending,lastBreak,turns])map.clear();
      for(const actor of actors.values()){actor.resume(0);actor.group.userData.entered=undefined;}
      clock=0;
      plan([],true);
      return false;
    }
  }
  plan([], true);
  return { actors, plan, tick, trips, journeys, snapshot, restore,
    visit(id:string,site:number) {
      if (!actors.has(id) || !transit?.floors.some(f=>f.site.id===site) || visits.has(id)) return;
      const hosts = new Set([...visits.values()].map(v=>v.host));
      if (hosts.has(id)) return;
      const host = [...homes].find(([other,home]) => other!==id && transit.at(home.position).site.id===site &&
        !visits.has(other) && !hosts.has(other) && !trips.has(other) && !pending.has(other) &&
        destinations.get(other)?.kind==="desk")?.[0];
      visits.set(id,{site,host});
      plan(latest);
    },
    visits,
    setExpressions(entries: [string, Demeanor][]) { expressions = new Map(entries); } };
}

function eyeLevel(spot: Spot, height: number) {
  return spot.position.y + spot.scale * ((spot.seated ? .692 : .94 * height) + .712 * height);
}

function shortTurn(a: number, b: number) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}
