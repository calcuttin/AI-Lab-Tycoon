import { Group, Vector3 } from "three";
import { expect, it, vi } from "vitest";
import { officeSites } from "../data/officeSites";
import { departmentIds, departmentUnlocked } from "../data/departments";
import { founderMember } from "../data/contributors";
import { defaultFounder } from "../data/founder";
import { angle, hallwaySpans, localPoint, obstacles, roomSeats, widths, type FloorPlans } from "../data/floorPlan";
import { leasePlans } from "../data/walkGrid";
import { scheduleOffice } from "../store/teamStories";
import { OfficeObjects } from "./officeObjects";
import { stageTeam } from "./routines";
import { benchZ, shuttleReservations, shuttleState } from "./campusTransit";
import { siteOrigin, transitNetwork } from "./transit";

function setup(size:"large"|"building"|"campus",plans?:FloorPlans) {
  const width=plans?widths[size]:18, depth=plans?width*.72:13;
  const o=new OfficeObjects(), scene=new Group();
  vi.spyOn(o,"sign").mockImplementation(() => o.box(scene,0,0,0,1,1,1,"#333"));
  const floors=officeSites(size).map(site=>{
    const root=new Group(), room=new Group();
    room.position.copy(siteOrigin(site,size==="campus",width));
    if(plans) {
      room.userData.solids=obstacles(size,plans[site.id]);
      room.userData.halls=hallwaySpans(size);
    }
    root.add(room);
    return {room,root,site};
  });
  const network=transitNetwork(o,scene,floors,width,depth);
  return {o,scene,floors,network,width,depth};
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

// A roster of engineers now clusters near its home desks. Staff the full
// company to exercise all three buildings and the ground and upper levels.
function fullLease(size:"building"|"campus"){
  const founder=founderMember(defaultFounder);
  const staff=[founder,...Array.from({length:size==="campus"?168:144},(_,i)=>({...founder,id:"staff"+i}))];
  const departments=departmentIds.filter(id=>departmentUnlocked(id,size));
  const members=Object.fromEntries(staff.slice(1).map((p,i)=>[p.id,departments[i%departments.length]]));
  return {staff,office:{size,installedUpgrades:[],organization:{members}}};
}

it.each(["building","campus"] as const)("runs a scheduled %s desk visit and return without player input",size=>{
  const {staff,office}=fullLease(size);
  const plans=leasePlans(office,staff);
  const appointment=scheduleOffice(staff,office,plans,2).find(m=>m.visitSite)!;
  const {o,scene,network,floors,width,depth}=setup(size,plans);
  const [host,guest]=appointment.ids;
  const seats=new Map(appointment.ids.map(id=>{
    const floor=floors.find(f=>plans[f.site.id].some(p=>p.occupantId===id))!;
    const piece=plans[floor.site.id].find(p=>p.occupantId===id)!;
    const desk=o.group(floor.room,piece.x,piece.z-.35);
    return [id,{desk,working:true,standing:false}] as const;
  }));
  const team=stageTeam(o,scene,width,depth,seats,new Map(),network);
  const actor=team.actors.get(guest)!.group;
  const home=actor.position.clone();
  team.plan([appointment]);
  const outbound=team.trips.get(guest)!.journey!;
  expect(outbound.target.id).toBe(appointment.visitSite);
  expect(outbound.source.wing!==outbound.target.wing).toBe(size==="campus");
  const phases=new Set<string>();
  for(let t=0;t<outbound.duration;t+=.2){
    team.tick(t);
    const status=team.journeys().find(j=>j.id===guest)!;
    phases.add(status.phase);
    if(status.phase==="Boarding shuttle" || status.phase==="Leaving shuttle"){
      expect(shuttleState(t,width+6).open).toBeCloseTo(1);
    }
    if(status.phase==="Riding shuttle"){
      const bus=shuttleState(t,width+6);
      expect(Math.abs(actor.position.x-bus.x)).toBeCloseTo(.41);
      if(bus.open===0)expect(outbound.sample(t).seated).toBe(1);
    }
    if(status.phase==="Riding lift"){
      expect(network.banks.flat().some(c=>Math.abs(c.x-actor.position.x)<.01 &&
        Math.abs(c.group.position.y+.06-actor.position.y)<.01)).toBe(true);
      team.plan([]); // A calendar change cannot interrupt the ride or dismiss the host.
    }
  }
  expect(phases.has("Riding lift")).toBe(true);
  expect(phases.has("Crossing plaza")).toBe(size==="campus");
  if(size==="campus")expect([...phases]).toEqual(expect.arrayContaining([
    "Waiting for shuttle","Boarding shuttle","Riding shuttle","Leaving shuttle",
  ]));
  team.tick(outbound.duration+.5);
  expect(team.journeys()).toContainEqual(expect.objectContaining({id:guest,host,phase:"Visiting"}));
  expect(actor.position.distanceTo(team.actors.get(host)!.group.position)).toBeLessThan(1.6);
  team.tick(outbound.duration+9);
  const back=team.trips.get(guest)!;
  expect(back.journey?.target).toBe(outbound.source);
  team.tick(back.start+back.duration+.5);
  expect(actor.position.distanceTo(home)).toBeLessThan(.01);
  expect(team.journeys()).toEqual([]);
  o.dispose(scene);
});

it("does not announce a visit until the traveler reaches the host",()=>{
  const {o,scene,network,floors}=setup("large");
  floors[0].room.userData.solids=[];
  const board=o.group(floors[0].room,2,0);
  board.userData.fixture="board";
  const seats=new Map([
    ["guest",{desk:o.group(floors[0].room,-3,0),working:true,standing:false}],
    ["host",{desk:o.group(floors[1].room,1,0),working:true,standing:false}],
  ]);
  const team=stageTeam(o,scene,18,13,seats,new Map([["board",board]]),network);
  team.plan([{kind:"review",ids:["guest"],slotId:"board",title:"Review",line:""}]);
  const arrival=team.trips.get("guest")!.duration;
  team.tick(arrival+.1);
  team.plan([{kind:"pair",ids:["host","guest"],visitSite:8,title:"Visit",line:""}]);
  expect(team.journeys()[0]).toMatchObject({from:"F7",to:"F8",phase:"Getting ready"});
  team.tick(arrival+3);
  const trip=team.trips.get("guest")!;
  expect(team.journeys()[0].phase).toBe("Walking");
  team.tick(trip.start+trip.duration+.1);
  expect(team.journeys()[0]).toMatchObject({to:"F8",phase:"Visiting",host:"host"});
  o.dispose(scene);
});

it("holds the car and landing doors fully open for both rows and splits overflow",()=>{
  const {network,floors}=setup("building");
  const to=floors[3].room.position;
  const routes=network.journeys(Array.from({length:5},(_,i)=>({
    from:new Vector3(i-2,0,i-1),to:new Vector3(i-2,to.y,0),id:"id"+i,speed:1.45,
  })),0);
  const first=routes.get("id0")!;
  expect(first.riders).toEqual(["id0","id1","id2","id3"]);
  expect(routes.get("id4")!.riders).toEqual(["id4"]);
  let waited=false,rode=false;
  for(let t=0;t<first.duration;t+=.06){
    network.tick(t);
    const samples=first.riders.map(id=>routes.get(id)!.sample(t));
    if(samples.every(s=>s.phase==="Waiting for lift" && !s.gait))waited=true;
    for(const sample of samples){
      if(!["Boarding","Riding lift","Exiting lift"].includes(sample.phase))continue;
      const car=network.banks[0].find(c=>Math.abs(c.x-sample.position.x)<.5)!;
      expect(sample.position.y).toBeCloseTo(car.group.position.y+.06);
      if(sample.phase!=="Riding lift"){
        const landing=car.landings.find(l=>Math.abs(l.height-car.group.position.y)<.001)!;
        for(const doors of [car.doors,landing.doors]){
          for(const leaf of doors.panels){
            expect(leaf.panel.position.x).toBeCloseTo(leaf.open);
            expect(leaf.panel.scale.x).toBe(1);
          }
        }
      }else if(car.group.position.y>.1 && car.group.position.y<to.y-.1){
        expect([car.doors,...car.landings.map(l=>l.doors)].every(doors=>
          doors.panels.every(leaf=>leaf.panel.position.x===leaf.closed))).toBe(true);
        expect(sample.gait).toBe(0);
      }
    }
    if(samples.every(s=>s.phase==="Riding lift")){
      rode=true;
      for(let i=0;i<4;i++) for(let j=i+1;j<4;j++)
        expect(samples[i].position.distanceTo(samples[j].position)).toBeGreaterThan(.7);
    }
  }
  expect(waited && rode).toBe(true);
});

it.each(["building","campus"] as const)("keeps the %s review together through both doors, four seats and a shared return",size=>{
  const founder=founderMember(defaultFounder);
  const staff=[founder,...Array.from({length:size==="campus"?168:144},(_,i)=>({...founder,id:"staff"+i}))];
  const office={size,installedUpgrades:[]};
  const plans=leasePlans(office,staff);
  const meeting=scheduleOffice(staff,office,plans,1).find(m=>m.teamMeeting)!;
  expect(meeting.ids).toHaveLength(4);
  const {o,scene,network,floors,width,depth}=setup(size,plans);
  const target=floors.find(f=>plans[f.site.id].some(p=>p.id===meeting.slotId))!;
  const piece=plans[target.site.id].find(p=>p.id===meeting.slotId)!;
  const area=o.group(target.room,piece.x,piece.z,angle(piece));
  area.userData.fixture="meeting";
  const seats=new Map(meeting.ids.map(id=>{
    const floor=floors.find(f=>plans[f.site.id].some(p=>p.occupantId===id))!;
    const desk=plans[floor.site.id].find(p=>p.occupantId===id)!;
    return [id,{desk:o.group(floor.room,desk.x,desk.z-.35),working:true,standing:false}] as const;
  }));
  const team=stageTeam(o,scene,width,depth,seats,new Map([[piece.id,area]]),network);
  const [a,b]=meeting.ids;
  const start=team.actors.get(a)!.group.position.clone();
  team.plan([meeting]);
  const journey=team.trips.get(a)!.journey!;
  expect(journey.riders).toEqual([a,b]);
  expect(journey.source.level).toBeGreaterThan(0);
  expect(journey.target.level).toBeGreaterThan(0);
  const arrival=Math.max(...Array.from(team.trips.values(),t=>t.duration));
  let riding=false,rides=0,plaza=false;
  for(let t=0;t<arrival;t+=.12){
    team.tick(t);
    const together=team.journeys().filter(j=>j.phase==="Riding lift").length===2;
    if(together && !riding)rides++;
    riding=together;
    if(together || team.journeys().every(j=>j.phase==="Crossing plaza")){
      const spacing=team.actors.get(a)!.group.position.distanceTo(team.actors.get(b)!.group.position);
      if(!together)plaza=true;
      expect(spacing).toBeGreaterThan(.55);
      expect(spacing).toBeLessThan(2);
    }
    if(together)team.plan([]);
  }
  expect(rides).toBe(size==="campus"?2:1);
  expect(plaza).toBe(size==="campus");
  team.tick(arrival+1);
  expect(team.journeys().filter(j=>j.phase==="In meeting")).toHaveLength(2);
  for(const [i,id] of meeting.ids.entries()){
    const seat=localPoint(piece,...roomSeats("meeting")[i]);
    const actor=team.actors.get(id)!.group.position.clone().sub(target.room.position);
    expect(actor.x).toBeCloseTo(seat.x);
    expect(actor.z).toBeCloseTo(seat.z);
  }
  team.tick(arrival+14);
  const back=team.trips.get(a)!;
  expect(back.journey?.riders).toEqual([a,b]);
  let returnedAcrossPlaza=false;
  for(let t=back.start;t<back.start+back.duration;t+=.14){
    team.tick(t);
    if(team.journeys().filter(j=>j.phase==="Crossing plaza").length===2){
      returnedAcrossPlaza=true;
      const first=team.actors.get(a)!.group.position, second=team.actors.get(b)!.group.position;
      expect(first.distanceTo(second)).toBeCloseTo(.78,2);
      expect(Math.max(first.z,second.z)).toBeLessThan(depth/2+6.4);
    }
  }
  expect(returnedAcrossPlaza).toBe(size==="campus");
  team.tick(back.start+back.duration+.1);
  expect(team.actors.get(a)!.group.position.distanceTo(start)).toBeLessThan(.01);
  o.dispose(scene);
});

it("reserves seats across both legs and leaves time to alight before boarding",()=>{
  const book=shuttleReservations();
  const first=book(0,2,0,3);
  const fourth=book(1,2,0,1);
  const later=book(1,2,0,1);
  expect(fourth.seats).toEqual([3]);
  expect(fourth.exit).toBe(first.exit);
  expect(later.board).toBeGreaterThan(first.exit);
  const back=book(2,0,0,4);
  expect(back.board).toBeGreaterThan(first.exit+1.36);
  expect(shuttleState(back.board,33)).toMatchObject({open:1,wing:2,next:1});
});

it.each([0,76])("takes three pairs outside on day %i, uses real bench seats and returns to the same desks once",day=>{
  const {staff,office}=fullLease("campus");
  const plans=leasePlans(office,staff);
  const breaks=scheduleOffice(staff,office,plans,day).filter(m=>m.outside);
  expect(breaks.map(m=>m.outside!.activity).sort()).toEqual(["Bench break","Lunch outside","Walking together"]);
  const {o,scene,network,floors,width,depth}=setup("campus",plans);
  const seats=new Map(breaks.flatMap(m=>m.ids).map(id=>{
    const floor=floors.find(f=>plans[f.site.id].some(p=>p.occupantId===id))!;
    const piece=plans[floor.site.id].find(p=>p.occupantId===id)!;
    return [id,{desk:o.group(floor.room,piece.x,piece.z-.35),working:true,standing:false}] as const;
  }));
  const team=stageTeam(o,scene,width,depth,seats,new Map(),network);
  const homes=new Map([...team.actors].map(([id,a])=>[id,a.group.position.clone()]));
  team.plan(breaks);
  expect(team.trips.size).toBe(6);
  const seen=new Set<string>();
  const lifted=new Set<string>();
  let abreastSeconds=0;
  for(let t=0;t<114;t+=.25){
    team.tick(t);
    if(t%5===0)team.plan(breaks);
    for(const {ids:[a,b],outside} of breaks){
      const sample=team.trips.get(a)?.journey?.sample(t);
      if(sample?.phase==="Riding lift")lifted.add(a);
      if(!sample || sample.phase!==outside!.activity)continue;
      const pa=team.actors.get(a)!.group.position,pb=team.actors.get(b)!.group.position;
      if(sample.phase==="Walking together"){
        if(Math.abs(pa.x-pb.x)>.01)continue;
        expect(Math.abs(pa.z-pb.z)).toBeGreaterThan(.6);
        abreastSeconds+=.25;
      }else{
        if(sample.seated!==1)continue;
        expect(pa.z).toBeCloseTo(depth/2+5+benchZ-.07);
        expect(pb.z).toBeCloseTo(pa.z);
        expect(Math.abs(pa.x-pb.x)).toBeCloseTo(.78);
      }
      seen.add(sample.phase);
    }
  }
  expect(seen.size).toBe(3);
  expect(abreastSeconds).toBeGreaterThan(17);
  expect(lifted.size).toBe(day===0?0:3);
  expect(team.journeys()).toEqual([]);
  for(const [id,position] of homes)expect(team.actors.get(id)!.group.position.equals(position)).toBe(true);
});

it.each(["Riding lift","Waiting for shuttle","Riding shuttle","Leaving shuttle"])(
  "resumes a group during %s without rebooking seats or lifts",phase=>{
    function create(){
      const {o,scene,floors,network}=setup("campus");
      const seats=new Map(["one","two","host1","host2"].map((id,i)=>[id,{
        desk:o.group(floors[i<2?3:10].room,i%2?3:-3,-2),working:true,standing:false
      }]));
      const team=stageTeam(o,scene,18,13,seats,new Map(),network);
      const plan=["one","two"].map((id,i)=>({kind:"pair" as const,ids:["host"+(i+1),id],
        visitSite:floors[10].site.id,title:"Visit",line:""}));
      return {team,network,plan,dispose:()=>o.dispose(scene)};
    }
    const original=create(),loaded=create();
    original.team.plan(original.plan);
    const trip=original.team.trips.get("one")!;
    let t=0;
    while(t<trip.duration && trip.journey!.sample(t).phase!==phase)t+=.25;
    expect(t).toBeLessThan(trip.duration);
    original.team.tick(t);
    const saved=JSON.parse(JSON.stringify(original.team.snapshot()));
    expect(saved.routes).toHaveLength(1);
    expect(loaded.team.restore(saved,loaded.plan)).toBe(true);
    for(;t<trip.duration+3;t+=.53){
      original.team.tick(t);
      loaded.team.tick(t);
      expect(loaded.team.journeys()).toEqual(original.team.journeys());
      expect(loaded.network.snapshot()).toEqual(original.network.snapshot());
      for(const [id,person] of original.team.actors){
        const resumed=loaded.team.actors.get(id)!;
        expect(resumed.group.position.distanceTo(person.group.position)).toBeLessThan(.00001);
        expect(resumed.distance).toBeCloseTo(person.distance);
      }
    }
    original.dispose();loaded.dispose();
  });
