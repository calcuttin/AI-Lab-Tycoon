import { moveEstablishedCompany } from '../testing/lease';
import { expect, it } from "vitest";
import { officeLayouts } from "./officeLayouts";
import { officeSites } from "./officeSites";
import { corePieces, starterFurniture, fixture, furnish, localPoint, type Piece } from "./floorPlan";
import { activePlans, inspectPlan } from "./walkGrid";
import { useGameStore, type Employee } from "../store/gameStore";
import { interval, officeMoments } from "../store/teamStories";

const people:Employee[] = Array.from({length:50},(_,i)=>({
  traits:[],id:"person"+i, name:"Sam "+i, role:"designer", morale:80, salary:5000,
  skills:{development:4,research:5,creativity:3,management:2},
}));
const game=useGameStore.getState;
it.each(officeLayouts)("opens a usable plan for each $name floor",layout=>{
  for(const count of [0,2,layout.baseCapacity]) {
    const sites=officeSites(layout.id).map(s=>s.id);
    for(const site of sites.length ? sites : [0]) {
      const core=corePieces({size:layout.id,installedUpgrades:[]},people.slice(0,count),site);
      const starter=starterFurniture(layout.id);
      const plan=furnish(layout.id,core,starter);
      expect(plan).toHaveLength(core.length+starter.length);
      expect(inspectPlan(layout.id,plan).error,layout.id+" "+count+" staff").toBe("");
    }
  }
});

it("blocks overlaps, closed doors and a sealed workstation, including rotated doors",()=>{
  const room=fixture("meeting","review",0,0);
  const wall={...fixture("wall","barrier",0,2),w:4};
  const planter=fixture("plant","garden",0,0);
  expect(inspectPlan("large",[room,planter]).error).toContain("Overlaps");
  for(let turn=0;turn<4;turn++) {
    const rotated={...room,turn};
    expect(inspectPlan("large",[rotated]).error).toBe("");
    expect(inspectPlan("large",[rotated,{...wall,...localPoint(rotated,0,2),turn}]).error).toContain("clear route");
  }
  const desk:Piece={kind:"desk",name:"Assigned desk",id:"desk",x:0,z:0,w:1.86,d:1.93,turn:0};
  const box=[wall,{...wall,id:"north",z:-2},{...wall,id:"west",turn:1,x:-2,z:0},{...wall,id:"east",turn:1,x:2,z:0}];
  expect(inspectPlan("large",[desk,...box]).error).toContain("Assigned desk");
  expect(inspectPlan("large",[desk,...box.slice(1)]).error).toBe("");
});

it("retains edited desks and meeting rooms through saves, new hires, tower and campus moves",()=>{
  game().initializeGame();
  useGameStore.setState({money:3_000_000,employees:people.slice(0,2)});
  for(let i=0;i<5;i++) moveEstablishedCompany();
  const {office,employees}=game();
  const base=furnish("large",corePieces(office,employees,7));
  const room=fixture("meeting","user-room",4,2);
  const desk={...base[0],x:-6,z:-3.5,turn:1};
  const plan=[desk,...base.slice(1),room,fixture("sofa","break",-5,2),fixture("board","board",0,-4)];
  expect(game().saveFloor(8,plan)).toBe(false);
  expect(game().saveFloor(7,[room])).toBe(false);
  expect(game().saveFloor(7,plan)).toBe(true);
  expect(game().loadGame()).toBe(true);
  expect(game().office.floorPlans?.[7]).toEqual(plan);
  const scenes=Array.from({length:16},(_,i)=>officeMoments({...game(),daysPlayed:i*interval})).flat();
  expect(scenes.some(s=>s.kind==="meeting"&&s.slotId===room.id&&s.ids.length===2)).toBe(true);
  expect(scenes.some(s=>s.kind==="quiet"&&s.slotId==="break")).toBe(true);
  expect(scenes.some(s=>s.kind==="review"&&s.slotId==="board")).toBe(true);
  useGameStore.setState({employees:people.slice(0,16)});
  for(let i=0;i<2;i++) moveEstablishedCompany();
  const plans=activePlans(game().office,game().employees);
  expect(plans?.[7]).toContainEqual(room);
  expect(plans?.[7]?.find(p=>p.id===desk.id)).toMatchObject({x:-6,z:-3.5,turn:1});
  expect(plans?.[8]).toBeUndefined();
  expect(game().saveFloor(7)).toBe(true);
  expect(game().office.floorPlans?.[7]).toBeUndefined();
  game().initializeGame();
});


it("moves and rotates a paid furnishing without changing its cost, level or activity",()=>{
  game().initializeGame();
  useGameStore.setState({money:3_000_000,employees:people.slice(0,3)});
  for(let i=0;i<5;i++) moveEstablishedCompany();
  expect(game().installUpgrade("cafeteria","coffee_corner")).toBe(true);
  const {office,money,employees}=game();
  const items=furnish(office.size,corePieces(office,employees,7)).map(p=>
    p.id==="cafeteria"?{...p,x:5,z:2,turn:1}:p);
  expect(game().saveFloor(7,items)).toBe(true);
  expect(game().loadGame()).toBe(true);
  expect(game().money).toBe(money);
  expect(game().office.installedUpgrades).toEqual(office.installedUpgrades);
  expect(activePlans(game().office,game().employees)?.[7].find(p=>p.id==="cafeteria")).toMatchObject({x:5,z:2,turn:1});
  expect(officeMoments(game()).some(m=>m.kind==="coffee" && m.slotId==="cafeteria")).toBe(true);
  game().initializeGame();
});

it("saves separate finishes per surface and desk and releases a private office after a departure",()=>{
  game().initializeGame();
  // Keep the original two people on each of Skyline's three floors.
  const roles = ["engineer","designer","researcher"] as const;
  useGameStore.setState({money:3_000_000,employees:people.slice(0,6).map((e,i)=>({...e,role:roles[i%3]}))});
  for(let i=0;i<5;i++) moveEstablishedCompany();
  game().assignDepartment("engineer","eng_floor");
  const {office,employees}=game();
  const base=furnish("large",corePieces(office,employees,7));
  const owner=base[0].occupantId!;
  const oak={material:"Oak",color:"#efab67"} as const;
  const chair={material:"Linen",color:"#887869"} as const;
  const plan=[{...base[0],paint:{body:oak,detail:chair}},...base.slice(1),
    {...fixture("private","office",0,2),ownerId:owner,turn:1,paint:{base:chair}},
    fixture("kitchen","lunch",-5,2),fixture("lounge","rest",5,2)];
  const surfaces={floor:oak,walls:chair};
  expect(game().saveFloor(7,plan,surfaces)).toBe(true);
  expect(game().loadGame()).toBe(true);
  expect(game().office.finishes?.[7]?.surfaces).toEqual(surfaces);
  expect(game().office.finishes?.[8]).toBeUndefined();
  const pieces=activePlans(game().office,employees)![7];
  expect(pieces.find(p=>p.id===base[0].id)?.paint).toEqual({body:oak,detail:chair});
  expect(pieces.find(p=>p.id==="office")).toMatchObject({ownerId:owner,paint:{base:chair}});
  const scenes=(employees:Employee[])=>Array.from({length:10},(_,i)=>
    officeMoments({...game(),employees,daysPlayed:interval*i})).flat();
  const occupied=scenes(employees);
  expect(occupied.some(s=>s.slotId==="office")).toBe(false);
  expect(occupied.some(s=>s.slotId==="lunch"&&s.ids.length===2&&s.kind==="kitchen")).toBe(true);
  expect(occupied.some(s=>s.slotId==="rest"&&s.ids.length===2&&s.kind==="coffee")).toBe(true);
  const remaining=employees.filter(e=>e.id!==owner);
  expect(scenes(remaining).some(s=>s.slotId==="office"&&s.kind==="review")).toBe(true);
  game().initializeGame();
});
