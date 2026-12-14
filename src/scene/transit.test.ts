import { Group, Vector3 } from "three";
import { expect, it, vi } from "vitest";
import { officeSites } from "../data/officeSites";
import { OfficeObjects } from "./officeObjects";
import { stageTeam } from "./routines";
import { siteOrigin, transitNetwork } from "./transit";

function setup(size:"large"|"building"|"campus") {
  const o=new OfficeObjects(), scene=new Group();
  vi.spyOn(o,"sign").mockImplementation(() => o.box(scene,0,0,0,1,1,1,"#333"));
  const floors=officeSites(size).map(site=>{
    const root=new Group(), room=new Group();
    room.position.copy(siteOrigin(site,size==="campus",18));
    root.add(room);
    return {room,root,site};
  });
  const network=transitNetwork(o,scene,floors,18,13);
  return {o,scene,floors,network};
}

it("takes a real actor down to the promenade, up the other lift, then home",()=>{
  const {o,scene,network,floors}=setup("campus");
  const desk=o.group(floors[3].room,-3,-2);
  const seats=new Map([["a",{desk,working:true,standing:false}]]);
  const team=stageTeam(o,scene,18,13,seats,new Map(),network);
  const actor=team.actors.get("a")!.group;
  const start=actor.position.clone();
  team.visit("a",11);
  const journey=team.trips.get("a")!.journey!;
  expect(journey.source.code).toBe("A4");
  expect(journey.target.code).toBe("C3");
  const phases=new Set<string>();
  let reached=false;
  for(let i=0;i<=Math.ceil(journey.duration*10);i++){
    const t=i/10;
    team.tick(t);
    const {phase}=journey.sample(t);
    phases.add(phase);
    if(phase==="Crossing plaza") {
      expect(actor.position.y).toBeLessThan(.1);
      if(Math.abs(actor.position.x)<20) expect(actor.position.z).toBeGreaterThan(10);
    }
    if(phase==="Riding lift") {
      const car=network.banks.flat().find(c=>c.x===actor.position.x)!;
      expect(actor.position.y).toBeCloseTo(car.group.position.y+.06);
      expect(actor.position.z).toBeCloseTo(car.group.position.z);
      if(!reached) {
        const p=actor.position.clone();
        team.plan([]);
        team.tick(t);
        expect(actor.position.equals(p)).toBe(true);
        reached=true;
      }
    }
  }
  expect([...phases]).toEqual(["Walking","Waiting for lift","Boarding","Riding lift","Exiting lift","Crossing plaza"]);
  expect(network.at(actor.position).site.code).toBe("C3");
  team.tick(journey.duration+5);
  const back=team.trips.get("a")!;
  expect(back.journey?.target.code).toBe("A4");
  team.tick(back.start+back.duration+1);
  expect(team.actors.get("a")!.group).toBe(actor);
  expect(actor.position.equals(start)).toBe(true);
  expect(team.visits.size).toBe(0);
});

it.each(["large","building"] as const)("queues competing calls for the two %s cars without double booking",size=>{
  const {network,floors}=setup(size);
  const rides=[0,1,2,3].map(i=>network.journey(new Vector3(i,0,0),floors.at(-1)!.room.position,0,1.6)!);
  expect(rides.every(ride=>ride.source.level===0)).toBe(true);
  const duration=Math.max(...rides.map(r=>r.duration));
  let max=0;
  for(let t=0;t<duration;t+=.1) {
    network.tick(t);
    const passengers=rides.map(ride=>ride.sample(t)).filter(s=>s.phase==="Riding lift");
    max=Math.max(max,passengers.length);
    expect(new Set(passengers.map(p=>p.position.x)).size).toBe(passengers.length);
    for(const p of passengers) expect(network.banks[0].find(c=>c.x===p.position.x)!.group.position.y+.06).toBeCloseTo(p.position.y);
  }
  expect(max).toBe(2);
  expect(rides.every(r=>r.sample(duration).position.distanceTo(floors.at(-1)!.room.position)<.001)).toBe(true);
});

it("uses an available coworker's desk for a visit and turns the chair back afterwards",()=>{
  const {o,scene,network,floors}=setup("large");
  const desk=o.group(floors[1].room,-3,-2);
  const chair=o.group(desk,0,.84);
  const seats=new Map([
    ["host",{desk,chair,working:false,standing:false}],
    ["guest",{desk:o.group(floors[0].room,1,0),working:false,standing:false}],
  ]);
  const team=stageTeam(o,scene,18,13,seats,new Map(),network);
  team.visit("guest",8);
  const arrival=team.trips.get("guest")!.duration;
  expect(team.visits.get("guest")?.host).toBe("host");
  team.tick(arrival+.2);
  const host=team.actors.get("host")!.group;
  const guest=team.actors.get("guest")!.group;
  expect(host.position.distanceTo(guest.position)).toBeCloseTo(1.07,1);
  expect(Math.abs(chair.rotation.y)).toBeGreaterThan(1);
  team.tick(arrival+5);
  team.tick(arrival+6);
  expect(chair.rotation.y).toBeCloseTo(0);
  expect(team.trips.get("guest")?.journey?.target.code).toBe("F7");
});
