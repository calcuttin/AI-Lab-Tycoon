import { CanvasTexture, Group, Mesh, Vector3 } from "three";
import { expect, it, vi } from "vitest";
import { fixture, localPoint, partitions, roomSeats, type Piece } from "../data/floorPlan";
import { finishes } from "./finishes";
import { inspectPlan } from "../data/walkGrid";
import { buildCustomFloor } from "./customFloor";
import { OfficeObjects } from "./officeObjects";
import { officePaths } from "./officePaths";
import { stageTeam } from "./routines";

function scene(items:Piece[]) {
  const o=new OfficeObjects(), room=new Group(), stations=new Map<string,Group>();
  vi.spyOn(o,"texture").mockImplementation(()=>new CanvasTexture(document.createElement("canvas")));
  const gates=buildCustomFloor(o,room,"large",items,stations);
  return {o,room,stations,gates};
}

it.each([0,1,2,3])("enters a glass meeting room only through its door at quarter turn %s",turn=>{
  const meeting={...fixture("meeting","meet",0,0),turn};
  const {o,room}=scene([meeting]);
  const walls=partitions(meeting);
  const chair=localPoint(meeting,-.5,.9);
  const path=officePaths(room,18,12.96)(new Vector3(-5,.05,-4),new Vector3(chair.x,0,chair.z));
  const entrance=localPoint(meeting,0,1.75);
  const samples=path.getSpacedPoints(500);
  expect(samples.some(p=>Math.hypot(p.x-entrance.x,p.z-entrance.z)<.5)).toBe(true);
  for(const r of walls) {
    expect(samples.every(p=>Math.abs(p.x-r.x)>r.w/2+.14 || Math.abs(p.z-r.z)>r.d/2+.14)).toBe(true);
  }
  o.dispose(room);
});

it("walks a detour from a real desk and opens the door only while passing through it",()=>{
  const wall={...fixture("wall","wall",0,-1),turn:1,w:7};
  const roomPlan=fixture("meeting","user-room",4,1);
  const {o,room,stations,gates}=scene([wall,roomPlan]);
  const desk=o.group(room,-4,-3);
  const team=stageTeam(o,room,18,12.96,new Map([["sam",{desk,working:true,standing:false}]]),stations);
  const actor=team.actors.get("sam")!.group;
  const door=room.getObjectByName("Meeting room")!.children.find(c=>c.userData.moving)!;
  team.plan([{kind:"meeting",title:"Design review",line:"",ids:["sam"],slotId:"user-room"}]);
  let opened=false;
  const end=team.trips.get("sam")!.duration+1;
  for(let t=0;t<end;t+=.04) {
    team.tick(t);
    gates([actor],.04);
    const {x,z}=actor.position;
    if(Math.abs(x)<.15) expect(z>2.65||z< -4.65).toBe(true);
    if(door.position.x>1) opened=true;
  }
  expect(opened).toBe(true);
  expect(door.position.x).toBeCloseTo(0);
  expect(actor.position.x).toBeCloseTo(3.5);
  expect(actor.position.z).toBeCloseTo(1.9);
  expect(team.trips.size).toBe(0);
  o.dispose(room);
});

it("uses the rotated sofa and board in their local orientation",()=>{
  const sofa={...fixture("sofa","rest",3,0),turn:1};
  const board={...fixture("board","write",-3,2),turn:3};
  const {o,room,stations}=scene([sofa,board]);
  const desk=o.group(room,0,-3);
  const team=stageTeam(o,room,18,12.96,new Map([["sam",{desk,working:true,standing:false}]]),stations);
  const actor=team.actors.get("sam")!.group;
  team.plan([{kind:"quiet",ids:["sam"],title:"",line:"",slotId:"rest"}]);
  team.tick(9);
  team.tick(12);
  expect(actor.position.x).toBeCloseTo(2.96);
  expect(actor.position.z).toBeCloseTo(.24);
  team.plan([{kind:"review",ids:["sam"],title:"",line:"",slotId:"write"}]);
  team.tick(22);
  expect(actor.position.x).toBeCloseTo(-2.68);
  expect(actor.rotation.y).toBeCloseTo(-Math.PI/2);
  o.dispose(room);
});

it("keeps the first arrival seated while a partner is still on the way",()=>{
  const meeting=fixture("meeting","huddle",5,2);
  const {o,room,stations}=scene([meeting]);
  const seats=new Map([["near",{desk:o.group(room,5,4.5),working:false,standing:false}],
    ["far",{desk:o.group(room,-7,-4),working:false,standing:false}]]);
  const team=stageTeam(o,room,18,12.96,seats,stations);
  team.plan([{kind:"meeting",ids:["near","far"],title:"Review",line:"",slotId:"huddle"}]);
  const end=team.trips.get("far")!.duration;
  team.tick(team.trips.get("near")!.duration+.1);
  team.plan([]);
  team.tick(end-.1);
  expect(team.trips.has("near")).toBe(false);
  team.tick(end+.1);
  expect(team.trips.size).toBe(0);
  team.tick(end+5);
  expect(team.trips.size).toBe(2);
  o.dispose(room);
});

it.each(["kitchen","private","lounge"] as const)("walks through the sliding door to the %s fixtures in every orientation",kind=>{
  for(const turn of [0,1,2,3]){
    const p={...fixture(kind,"room",0,0),turn};
    const {o,room,stations,gates}=scene([p]);
    expect(inspectPlan("large",[p]).error).toBe("");
    const blocker={...fixture("wall","block",0,0),...localPoint(p,0,2),w:4,turn};
    expect(inspectPlan("large",[p,blocker]).error).toContain("clear route");
    const stops=roomSeats(kind);
    const ids=stops.map((_,i)=>"person"+i);
    const team=stageTeam(o,room,18,12.96,new Map(ids.map((id,i)=>[id,{
      desk:o.group(room,5-i*10,-4),working:true,standing:false,
    }])),stations);
    const actors=ids.map(id=>team.actors.get(id)!.group);
    team.plan([{kind:kind==="lounge"?"coffee":kind==="private"?"review":"kitchen",ids,title:"",line:"",slotId:p.id}]);
    const end=Math.max(...ids.map(id=>team.trips.get(id)!.duration));
    const passed=new Set<number>(),entry=localPoint(p,0,1.75);
    for(let t=0;t<end+.5;t+=.09){
      team.tick(t);gates(actors,.09);
      actors.forEach(({position:v},i)=>{
        if(Math.hypot(v.x-entry.x,v.z-entry.z)<.5)passed.add(i);
      });
    }
    expect(passed.size).toBe(ids.length);
    actors.forEach(({position:v},i)=>{
      const target=localPoint(p,...stops[i]);
      expect(v.x).toBeCloseTo(target.x);
      expect(v.z).toBeCloseTo(target.z);
    });
    o.dispose(room);
  }
});

it("uses the rotated office as an assigned employee's home desk",()=>{
  const p={...fixture("private","room",-2,1),turn:1,ownerId:"sam"};
  const {o,room,stations}=scene([]);
  const offices=new Map<string,ReturnType<OfficeObjects["desk"]>>();
  buildCustomFloor(o,room,"large",[p],stations,offices);
  const home=offices.get("sam")!;
  const team=stageTeam(o,room,18,12.96,new Map([["sam",{desk:home.group,chair:home.chair,working:true,standing:false}]]),stations);
  const actor=team.actors.get("sam")!.group;
  expect(actor.position.x).toBeCloseTo(-2.06);
  expect(actor.position.z).toBeCloseTo(1);
  expect(actor.rotation.y).toBeCloseTo(Math.PI/2);
  o.dispose(room);
});

it("keeps finish changes local and restores original materials without tinting appliances",()=>{
  const a=fixture("kitchen","a",-3,0),b=fixture("kitchen","b",3,0);
  const {o,room,stations}=scene([a,b]);
  const palette=finishes(o);
  const paint=palette.piece(stations.get("a")!,a);
  const find=(id:string,color:string)=>{
    let target:Mesh|undefined;
    stations.get(id)!.traverse(obj=>{
      if(obj instanceof Mesh&&obj.material.color?.getHexString()===color)target=obj;
    });
    return target!;
  };
  const cabinet=find("a","b97a4e"),matching=find("b","b97a4e"),fridge=find("a","d6d7ce");
  const initial=cabinet.material,metal=fridge.material;
  expect(matching.material).toBe(initial);
  paint({body:{material:"Walnut",color:"#997762"}});
  expect(cabinet.material).not.toBe(initial);
  expect(matching.material).toBe(initial);
  expect(fridge.material).toBe(metal);
  paint();
  expect(cabinet.material).toBe(initial);
  palette.dispose();o.dispose(room);
});

it.each(["meeting","kitchen"] as const)("activates the built-in %s equipment only after entering the room",kind=>{
  const piece={...fixture(kind,"suite",3,1),turn:3};
  const {o,room,stations}=scene([piece]);
  const team=stageTeam(o,room,18,12.96,new Map([["sam",{desk:o.group(room,-2,-1),working:true,standing:false}]]),stations);
  const prop=stations.get(piece.id)!.getObjectByName(kind==="meeting"?"Presentation":"Faucet stream")!;
  team.plan([{kind,slotId:piece.id,ids:["sam"],title:"",line:""}]);
  const end=team.trips.get("sam")!.duration;
  team.tick(end/2);
  o.tick(end/2);
  expect(prop.visible).toBe(false);
  const active=Math.ceil(end/6)*6+.3;
  team.tick(active);
  o.tick(active);
  expect(prop.visible).toBe(true);
  if(kind==="kitchen"){
    const target=localPoint(piece,.426,-.513);
    const {position}=team.actors.get("sam")!.group;
    expect(position.x).toBeCloseTo(target.x);
    expect(position.z).toBeCloseTo(target.z);
  }
  team.tick(active+4);
  team.plan([]);
  team.tick(active+6);
  o.tick(active+6);
  expect(prop.visible).toBe(false);
  o.dispose(room);
});

it("prefers an adjacent hallway over cutting between workstations", () => {
  const room = new Group();
  room.userData.halls = [[0, 0, 1.2, 14, true]];
  const path = officePaths(room,18,12.96)(new Vector3(-6,.05,1.4),new Vector3(6,.05,1.4));
  expect(Math.abs(path.getPointAt(.5).z)).toBeLessThan(.8);
});

it("builds one common partition between neighboring suites",()=>{
  const {o,room}=scene([fixture("meeting","meeting",-1.75,0),fixture("kitchen","kitchen",1.75,0)]);
  expect(room.getObjectsByProperty("name","Room partition")).toHaveLength(3);
  o.dispose(room);
});

it("walks both directions down the available hallway during an automatic break",()=>{
  const {o,room,stations}=scene([]);
  room.userData.halls=[[2,0,2,9]];
  const desk=o.group(room,-3,-3);
  const team=stageTeam(o,room,18,12.96,new Map([["sam",{desk,working:true,standing:false}]]),stations);
  const actor=team.actors.get("sam")!.group;
  team.plan([{kind:"walk",title:"Walking",line:"",ids:["sam"]}],true);
  const z=[];
  for(let t=0;t<16;t+=.25) {
    team.tick(t);
    expect(actor.position.x).toBeCloseTo(2,1);
    z.push(actor.position.z);
  }
  expect(Math.max(...z)).toBeGreaterThan(3.5);
  expect(Math.min(...z)).toBeLessThan(-3.5);
  o.dispose(room);
});
