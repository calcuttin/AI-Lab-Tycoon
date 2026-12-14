import * as THREE from "three";
import { roomSeats } from "../data/floorPlan";
import type { Activity, Moment } from "../store/teamStories";
import { identitySeed } from "../data/employeeIdentity";
import type { Demeanor } from "./employeeActing";
import { employeeModel } from "./employeeModel";
import type { OfficeObjects } from "./officeObjects";
import type { Transit } from "./transit";
import { officePaths } from "./officePaths";

const pi = Math.PI;
const { smoothstep, lerp } = THREE.MathUtils;
export type Seat = { portrait?: number; desk: THREE.Group; chair?: THREE.Group; standing: boolean; working: boolean };
type Spot = { position: THREE.Vector3; angle: number; scale: number; seated: boolean };
type Lane = { speed: number; center: number; length: number };
type Destination = Spot & { partner?: string; cue?: number; slotId?: string; kind: Activity; side: number; lane?: Lane };

function station(kind: Activity, side: number, paired: boolean): [number, number, number, number, boolean] {
  // X, Z, yaw, elevation and whether the furnishing supports a seated pose.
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
  const homes = new Map<string, Spot>();
  const balls = new Map<string, THREE.Mesh>();
  for (const [slot, area] of areas) {
    if (!area.userData.tableTennis) continue;
    const ball = o.sphere(area, 0, 1.21, 0, 0.06, "#fffbc7");
    ball.userData.unbatched = true;
    balls.set(slot, ball);
  }
  for (const [id, seat] of seats) {
    const { desk, standing } = seat;
    const position = desk.localToWorld(new THREE.Vector3(0, standing ? 0.05 : 0, 0.84));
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
  const pending = new Map<string, number>();
  const visits = new Map<string, {site:number; until?:number; host?:string}>();

  function plan(moments: Moment[], immediate = false) {
    latest = moments;
    const next = new Map<string, Destination>();
    // Reserve a furnished space until its last participant has arrived
    // and the group has had time together, even across a schedule change.
    const reserved=new Set<string>();
    for(const [id,d] of destinations) {
      if(d.slotId && areas.get(d.slotId)?.userData.fixture && (trips.has(id)||pending.has(id))) reserved.add(d.slotId);
    }
    const calls: Moment[] = [];
    for (const [guest, visit] of visits) {
      if (visit.host) calls.push({ kind:"pair", ids:[visit.host, guest], title:"Desk visit", line:"" });
    }
    const walkers = moments.filter(m => m.kind === "walk");
    for (const moment of [...moments,...calls]) {
      const { kind, ids, slotId } = moment;
      if(slotId && reserved.has(slotId) && !immediate) continue;
      const cue = ids.length === 2 ? identitySeed(ids.join("/")) % 1009 / 93 : undefined;
      const area = slotId && areas.get(slotId);
      ids.forEach((id, i) => {
        const home = homes.get(id);
        if (!home) return;
        const side = i === 0 ? -1 : 1;
        const partner = ids.length === 2 ? ids[1 - i] : undefined;
        if (area) {
          const fixture=area.userData.fixture;
          const [sx,sz]=roomSeats(fixture)[i] ?? [0,0];
          const [x, z, angle, y, seated] = fixture==="private" ? [sx,sz,pi,.09,true] as const
            : fixture==="kitchen" ? [sx,sz,partner?-side*1.97:pi,.09,false] as const
            : fixture==="lounge" ? [sx,sz,partner?-side*.53:0,.145,true] as const
            : fixture==="meeting" ? [sx,sz,pi+side*.51,.09,true] as const
            : slotId==="garage-sofa" ? [.41,-.23,-.13,.055,true] as const
            : fixture==="sofa" ? [.24,.04,.1,.055,true] as const
            : area.userData.fixture==="board" ? [0,.32,pi,.05,false] as const : station(kind, side, ids.length > 1);
          const position = area.localToWorld(new THREE.Vector3(x, y, z));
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
          const origin = transit?.at(home.position).room.position ?? new THREE.Vector3();
          const center = origin.x + (walkers.length === 1 ? 0 : (walkers.indexOf(moment) ? 1 : -1) * width * 0.245);
          const length = (width - 2.7) / walkers.length;
          next.set(id, { position: new THREE.Vector3(center, origin.y + 0.07, depth / 2 - 0.45), angle: pi / 2,
            seated: false, scale: 1, lane: { center, length, speed: 1.13 * (expressions.get(id)?.pace ?? 1) }, kind, side });
        }
      });
    }
    for (const [id, actor] of actors) {
      // A new day can change the plan while a rider is between floors.
      // Finish the booked journey before taking the latest instruction.
      const ongoing=trips.get(id);
      if (ongoing?.journey || ongoing?.custom && !immediate || pending.has(id)) continue;
      const visit = visits.get(id);
      const floor = transit?.floors.find(f => f.site.id === visit?.site);
      if (floor && visit && !visit.host) {
        const position = floor.room.position.clone().add(new THREE.Vector3(0, .06, -depth/2+1.8));
        next.set(id, {position:accessible(position), angle:Math.PI, scale:1, seated:false, kind:"desk", side:1});
      }
      const prior = destinations.get(id);
      const dest = next.get(id) ?? { ...homes.get(id)!, kind: "desk", side: 1 };
      if (prior && prior.kind === dest.kind && prior.partner === dest.partner &&
          prior.position.equals(dest.position) && prior.angle === dest.angle) continue;
      destinations.set(id, dest);
      turns.delete(id);
      if (prior && !immediate && prior.position.equals(dest.position) && prior.angle !== dest.angle)
        turns.set(id, { start: clock, from: actor.group.rotation.y });
      if (!prior || immediate || prior.position.equals(dest.position)) {
        trips.delete(id);
        actor.group.position.copy(dest.position);
        actor.group.rotation.y = dest.angle;
        actor.group.scale.setScalar(dest.scale);
        continue;
      }
      const speed = 1.65 * (expressions.get(id)?.pace ?? 1);
      const journey = transit?.journey(actor.group.position,dest.position,clock,speed);
      const path = journey ? undefined : route(actor.group.position, dest.position);
      const custom = !!(transit?.at(dest.position).room ?? room).userData.solids;
      const duration = journey?.duration ?? Math.min(custom ? Infinity : 6.2, path!.getLength() / speed) + .85;
      if (visit) visit.until = clock + duration + 4;
      trips.set(id, { path, journey, start: clock, duration, custom,
        scale: actor.group.scale.x, sitting: Number(prior.seated), angle: actor.group.rotation.y });
    }
    tick(clock);
  }

  function tick(t: number) {
    clock = t;
    transit?.tick(t);
    let reschedule = false;
    for (const [id,until] of pending) if (t >= until) {
      pending.delete(id);
      reschedule = true;
    }
    for (const [id,visit] of visits) if (visit.until && t >= visit.until) {
      visits.delete(id);
      reschedule = true;
    }
    for (const [id, actor] of actors) {
      const dest = destinations.get(id)!;
      const trip = trips.get(id);
      const { group } = actor;
      let sitting = Number(dest.seated);
      let moving = false;
      let gait = 1;
      if (trip && t - trip.start < trip.duration) {
        const elapsed = t - trip.start;
        const ending = smoothstep(elapsed, trip.duration - 0.42, trip.duration);
        const starting = smoothstep(elapsed, 0, 0.42);
        const fraction = THREE.MathUtils.clamp((elapsed - 0.42) / (trip.duration - 0.84), 0, 1);
        sitting = trip.sitting * (1 - starting) + sitting * ending;
        const leg = trip.journey?.sample(t);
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
          const together=dest.slotId && dest.partner && areas.get(dest.slotId)?.userData.fixture
            && destinations.get(dest.partner)?.slotId===dest.slotId;
          const arrival=together && partnerTrip ? Math.max(t,partnerTrip.start+partnerTrip.duration) : t;
          const until=arrival + (visits.has(id) ? .1 : together ? 4 : 2.5);
          pending.set(id,until);
          if(together && dest.partner) pending.set(dest.partner,until);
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
          const { center, length, speed } = dest.lane;
          const phase = (t - (group.userData.entered ??= t)) * speed / length;
          group.position.x = center + length * Math.asin(Math.sin(phase * pi)) / pi;
          group.rotation.y = pi / 2 * THREE.MathUtils.clamp(Math.cos(phase * pi) * 6, -1, 1);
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
      const waiting = (!!arrival && t < arrival.start + arrival.duration) || (!!partner && partner.partner !== id);
      if (partner && dest.partner && !waiting && partner.partner === id) {
        const dx = partner.position.x - dest.position.x;
        const dz = partner.position.z - dest.position.z;
        const dy = eyeLevel(dest, actor.height) - eyeLevel(partner, actors.get(dest.partner)!.height);
        pitch = Math.atan2(dy, Math.hypot(dx, dz));
        yaw = THREE.MathUtils.clamp(shortTurn(dest.angle, Math.atan2(dx, dz)), -.62, .62);
      }
      actor.pose(waiting ? "desk" : dest.kind, t, sitting, dest.side, seat.working && !waiting && !visits.has(id),
        moving, mood?.tired ?? false, gait, !!partner, { demeanor: mood, cue: dest.cue, pitch, yaw, fixture: dest.slotId ? areas.get(dest.slotId)?.userData.fixture : undefined });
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
  plan([], true);
  return { actors, plan, tick, trips,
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
