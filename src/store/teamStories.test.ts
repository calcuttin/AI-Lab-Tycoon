import { beforeEach, expect, it } from "vitest";
import { type Employee, type Project, useGameStore } from "./gameStore";
import { identitySeed } from "../data/employeeIdentity";
import { leasePlans } from "../data/walkGrid";
import { officeSites } from "../data/officeSites";
import { upgradeOptions } from "../data/officeLayouts";
import { developTeam, lifeOf, officeMoments, onboard, ridingTogether, scheduleOffice, supportTeam, thought, withoutTeammate } from "./teamStories";

const state = useGameStore.getState;
const people: Employee[] = ["Sam Lee", "Pat Chen", "Dee Smith"].map((name, i) => ({
  id: "staff" + i, name, role: "engineer", morale: 66, salary: 4000, traits: i === 1 ? ["Burnout Risk"] : [],
  skills: { development: 4, management: 2, creativity: 5, research: 3 },
}));
const project: Project = {
  id: "p", name: "Pocket Planet", type: "chatbot-basic", team: ["staff0","staff1"],
  complexity: "simple", progress: 0, maxProgress: 40, quality: 3, marketAppeal: 2,
};
beforeEach(() => {
  localStorage.clear();
  state().initializeGame();
});

it.each(upgradeOptions.filter(u => u.slotType !== "workstation"))("assigns real people to $name", item => {
  const scene = { ...state(), employees: people, projects: [project], office: {
    ...state().office, installedUpgrades: [{ slotId: "sample", upgradeId: item.id, level: 1 }],
  } };
  const moments = officeMoments(scene);
  expect(moments.some(m => m.slotId === "sample")).toBe(true);
  expect(moments.flatMap(m => m.ids).length).toBe(new Set(moments.flatMap(m => m.ids)).size);
  expect(officeMoments({ ...scene, office: state().office }).some(m => m.slotId === "sample")).toBe(false);
});

it("rotates the cast and never invents a second person to play a match", () => {
  const office = { ...state().office, installedUpgrades: [{ slotId: "a", upgradeId: "game_corner", level: 1 }] };
  const alone = { ...state(), office, employees: people.slice(0,1) };
  expect(officeMoments(alone)[0].kind).toBe("desk");
  const sets = new Set<string>();
  for (let day=0;day<120;day+=12) {
    const cast = officeMoments({ ...alone, employees: people, daysPlayed: day })[0];
    expect(cast.ids).toHaveLength(2);
    sets.add(cast.ids.join());
  }
  expect(sets.size).toBeGreaterThan(1);
});

it("remembers actual launches and grows symmetric bonds without mutating the previous roster", () => {
  const initial = people.map(e => onboard(e,0));
  let employees = initial;
  for(let daysPlayed=0;daysPlayed<40;daysPlayed++) {
    employees = developTeam({ ...state(), employees, projects: [project], daysPlayed }, employees,
      daysPlayed === 39 ? [project] : []);
  }
  const sam = lifeOf(employees[0]);
  expect(sam.launches).toBe(1);
  expect(sam.memories[0].text).toContain("Pocket Planet with Pat Chen");
  expect(lifeOf(employees[2]).launches).toBe(0);
  expect(sam.bonds.staff1).toBe(lifeOf(employees[1]).bonds.staff0);
  expect(sam.bonds.staff1).toBeGreaterThanOrEqual(20);
  expect(lifeOf(initial[0]).bonds).toEqual({});
  expect(lifeOf(withoutTeammate(employees,"staff1")[0]).bonds.staff1).toBeUndefined();
});

it("gives a tired teammate a week of recovery and a personal follow-up", () => {
  const initial = { ...people[1], life: { ...lifeOf(people[1]), energy: 32 } };
  const care = supportTeam([initial], initial.id, "rest", 0)!;
  expect(care[0].morale).toBe(70);
  function simulate(employees: Employee[], policy: "crunch" | "wellness") {
    for(let daysPlayed=0;daysPlayed<7;daysPlayed++)
      employees = developTeam({ ...state(), policy, employees, projects: [project], daysPlayed }, employees, []);
    return employees[0];
  }
  const alone = simulate([initial],"crunch");
  const supported = simulate(care,"crunch");
  expect(lifeOf(supported).energy - lifeOf(alone).energy).toBeCloseTo(14);
  expect(thought(supported,7,[project])).toContain("made space");
  expect(lifeOf(simulate([initial],"wellness")).energy).toBeGreaterThan(lifeOf(alone).energy);
  expect(alone.morale).toBeLessThan(initial.morale);
});

it("persists a directed pairing, blocks overlapping pairs, and resumes without an open dialog", () => {
  people.forEach(e => state().addEmployee(e));
  state().togglePause();
  state().talkTo("staff0");
  state().advanceDay();
  expect(state().daysPlayed).toBe(0);
  expect(state().checkIn("staff0","introduce","staff0")).toBe(false);
  expect(state().checkIn("staff0","introduce","staff2")).toBe(true);
  expect(state().checkIn("staff1","introduce","staff2")).toBe(false);
  expect(state().checkIn("staff0","credit")).toBe(false);
  state().initializeGame();
  expect(state().loadGame()).toBe(true);
  expect(state().conversationId).toBeNull();
  expect(officeMoments(state())[0].ids).toEqual(["staff0","staff2"]);
  expect(lifeOf(state().employees[2]).bonds.staff0).toBe(4);
  expect(state().checkIn("staff0","credit")).toBe(false);
  useGameStore.setState({daysPlayed:14});
  expect(state().checkIn("staff0","credit")).toBe(true);
});

it("lets an older company build memories without inventing hiring dates", () => {
  useGameStore.setState({ employees: people, daysPlayed: 80 });
  state().saveGame();
  expect(state().loadGame()).toBe(true);
  const roster = developTeam(state(),state().employees,[]);
  expect(lifeOf(roster[0]).joined).toBeUndefined();
  expect(lifeOf(roster[0]).energy).toBeGreaterThan(0);
});

it.each([8, 12, 36])("staggers room handoffs and gives all %i people time at their desks", count => {
  const employees=Array.from({length:count},(_,i)=>({...people[i%3],id:"team-"+i,name:"Hire "+i}));
  const office={...state().office,size:"medium" as const,installedUpgrades:[
    ["conf_room","conference_room"], ["kitchen","full_kitchen"], ["lounge","game_corner"],
    ["wellness","nap_corner"], ["server","server_room"],
  ].map(([slotId,upgradeId])=>({slotId,upgradeId,level:1}))};
  const schedule=(daysPlayed:number)=>officeMoments({employees,office,daysPlayed,projects:[]});
  const first=schedule(0).map(m=>m.kind);
  expect(first).toEqual(expect.arrayContaining(["meeting","coffee","game"]));
  if(count===36)expect(first).toEqual(expect.arrayContaining(["walk","pair","nap"]));
  const working=new Set<string>(), social=new Set<string>(), meetings=new Set<string>();
  let previous=new Map<string,string>();
  for(let day=0;day<=180;day++){
    const moments=schedule(day);
    const ids=moments.flatMap(m=>m.ids);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeLessThanOrEqual(count===36?18:count-3);
    const rooms=moments.filter(m=>m.slotId);
    const cast=new Map(rooms.map(m=>[m.slotId!,m.ids.join("/")]));
    expect(cast.size).toBe(rooms.length);
    if(day)expect(rooms.filter(m=>previous.get(m.slotId!)!==m.ids.join("/")).length).toBeLessThanOrEqual(1);
    previous=cast;
    meetings.add(cast.get("conf_room")!);
    for(const id of ids)social.add(id);
    for(const {id} of employees)if(!ids.includes(id))working.add(id);
  }
  expect(meetings.size).toBeGreaterThan(3);
  expect(working.size).toBe(count);
  expect(social.size).toBe(count);
});

it.each(["large","building","campus"] as const)("keeps %s visits separate from local shifts and rotates the visitors",size=>{
  const count=size==="large"?61:size==="building"?145:169;
  // A team of only engineers would have no reason to work in the HQ wing.
  const roles=["engineer","researcher","manager","designer"] as const;
  const employees=Array.from({length:count},(_,i)=>({...people[i%3],id:"staff"+i,role:roles[i%roles.length]}));
  const office={...state().office,size,installedUpgrades:[]};
  const plans=leasePlans(office,employees);
  const sites=officeSites(size);
  const at=(id:string)=>sites.find(s=>plans[s.id].some(p=>p.occupantId===id))!;
  const guests=new Set<string>(),wings=new Set<number>();
  let simultaneous=false;
  let previous=new Map<string,string>();
  for(let daysPlayed=0;daysPlayed<270;daysPlayed++){
    const moments=officeMoments({employees,office,daysPlayed,projects:[]});
    const participants=moments.flatMap(m=>m.ids);
    expect(new Set(participants).size).toBe(participants.length);
    const trips=moments.filter(m=>m.visitSite);
    const cast=new Map(trips.map(m=>[m.title,m.ids.join("/")]));
    for(const [route,people] of cast)if(previous.has(route))expect(people,route+" day "+daysPlayed).toBe(previous.get(route));
    previous=cast;
    if(trips.length)expect(moments.some(m=>m.kind==="meeting")).toBe(true);
    const kinds=new Set<boolean>();
    for(const {ids:[host,guest],visitSite} of trips){
      const start=at(guest),end=at(host);
      expect(end.id).toBe(visitSite);
      expect(start.id).not.toBe(visitSite);
      guests.add(guest);
      wings.add(start.wing);
      kinds.add(start.wing===end.wing);
    }
    if(kinds.size===2)simultaneous=true;
  }
  expect(wings.size).toBe(size==="campus"?3:1);
  expect(simultaneous).toBe(size==="campus");
  expect(guests.size).toBeGreaterThan(5);
});

it("sends a small team to a staffed building only when four real seats are available",()=>{
  const staff=Array.from({length:4},(_,i)=>({...people[i%3],id:"staff"+i,name:i===3?"Sam Park":people[i].name}));
  const office={size:"campus" as const,installedUpgrades:[]};
  const lease=leasePlans(office,staff);
  const desk=(i:number)=>({...lease[1].find(p=>p.occupantId)!,id:"desk"+i,occupantId:staff[i].id});
  const room=lease[7].find(p=>p.kind==="meeting")!;
  const plans={2:[desk(0),desk(1)],7:[desk(2),desk(3),room]};
  const moment=scheduleOffice(staff,office,plans,1).find(m=>m.teamMeeting)!;
  expect(moment.title).toContain("A2 → B3");
  expect(moment.ids).toEqual(staff.map(p=>p.id));
  expect(moment.slotId).toBe(room.id);
  expect(ridingTogether(["staff0","staff3"],staff)).toBe("Sam Lee & Sam Park");
  expect(scheduleOffice(staff.slice(1),office,plans,1).some(m=>m.teamMeeting)).toBe(false);
  expect(scheduleOffice(staff,office,{...plans,7:[desk(2),desk(3)]},1).some(m=>m.teamMeeting)).toBe(false);
});

it("keeps the office clock and camera through a game save and drops stale travel on a new run",()=>{
  const checkpoint={layout:12,following:people[0].id,deskTime:0,
    travel:{clock:62.43,people:[],routes:[],network:undefined,plan:0}};
  const detach=state().officeTravel.attach(()=>checkpoint);
  state().saveGame();
  const save=JSON.parse(localStorage.getItem("aiLabTycoonSave")!);
  expect(save.officeTravel.checkpoint.travel.clock).toBe(62.43);
  checkpoint.travel.clock=71;
  detach();
  expect(state().officeTravel()?.travel.clock).toBe(71);
  state().initializeGame();
  expect(state().officeTravel()).toBeUndefined();
  expect(state().loadGame()).toBe(true);
  expect(state().officeTravel()).toMatchObject({following:people[0].id,travel:{clock:62.43}});
  // Corrupt just the clock, retaining the checksum from the valid checkpoint.
  localStorage.setItem("aiLabTycoonSave",JSON.stringify({
    currentDate:"2025-01-02",money:75000,reputation:0,researchPoints:0,
    officeTravel:{
      version:1,checksum:identitySeed(JSON.stringify(checkpoint)),
      checkpoint:{...checkpoint,travel:{...checkpoint.travel,clock:null}},
    },
  }));
  expect(state().loadGame()).toBe(true);
  expect(state().officeTravel()).toBeUndefined();
});
