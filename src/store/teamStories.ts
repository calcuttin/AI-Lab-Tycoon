import { contributors, founderId } from "../data/contributors";
import { labSchedule, staffedProjects } from "./labSchedule";
import { departmentFor } from "../data/departments";
import { facilityFor, officeSites } from "../data/officeSites";
import { livePlans } from "../data/walkGrid";
import { identitySeed } from "../data/employeeIdentity";
import type { FloorPlans } from "../data/floorPlan";
import type { InstalledUpgrade, OfficeSizeId } from "../data/officeLayouts";
import type { Employee, GameState, Office, Project } from "./gameStore";

export type Support = "rest" | "credit" | "introduce";
export type Life = {
  joined?: number;
  lastClientDay?: number;
  energy: number;
  launches: number;
  bonds: Record<string, number>;
  memories: { day: number; text: string; friendId?: string }[];
  checkIn?: { day: number; reply: string; choice: Support; peerId?: string };
};
export const interval = 12;
export const checkInWait = 14;
export const clamp = (n: number) => Math.max(0, Math.min(100, n));
export const firstName = (person: Employee) => person.name.split(" ")[0];
export function ridingTogether(ids:string[],roster:{id:string;name:string}[]){
  const names=ids.map(id=>roster.find(p=>p.id===id)?.name ?? id);
  const first=names.map(name=>name.split(" ")[0]);
  return (new Set(first).size===names.length ? first : names).join(" & ");
}
export function lifeOf(person: Employee): Life {
  return person.life ?? { energy: 85, launches: 0, bonds: {}, memories: [] };
}

const personalities = [
  { name: "The tinkerer", favorite: "server", bio: "Repairs old radios on weekends. Keeps a spare cable for absolutely everything.", voice: "Give me the broken one. I want to know why it failed." },
  { name: "The host", favorite: "coffee", bio: "Remembers everyone’s coffee order. Starts a breakfast club in every office.", voice: "I made a second pot. Who’s got five minutes?" },
  { name: "The listener", favorite: "quiet", bio: "Sketches people on the train. Needs a quiet stretch to turn conversations into ideas.", voice: "Can I sleep on that? My best ideas arrive on the walk home." },
  { name: "The competitor", favorite: "game", bio: "Grew up playing doubles with an older sibling. Still keeps a handwritten scorebook.", voice: "One more round. I’m trying a different serve this time." },
  { name: "The coach", favorite: "meeting", bio: "Tutors on Saturdays. Lives for the moment a tricky concept clicks for someone.", voice: "Can you show me where you got stuck? We can work backwards." },
  { name: "The pacer", favorite: "gym", bio: "Trains for local road races. Talks through tough problems on a long walk.", voice: "I’ve been staring at this all morning. Let’s take a lap." },
  { name: "The night owl", favorite: "nap", bio: "Plays bass at tiny venues after work. Keeps earplugs and a sweater in the desk drawer.", voice: "I wrote the fix on a set list. Let me find it." },
  { name: "The regular", favorite: "kitchen", bio: "Tests family recipes on willing colleagues. Labels every container except their own.", voice: "Does anyone want the last dumpling? I’m taking the container home." },
] as const;

export function personality(person: Employee) {
  const seed = identitySeed(person.id);
  const traits = person.traits ?? [];
  if (traits.includes("Coffee Addict")) return personalities[1];
  if (traits.includes("Burnout Risk")) return personalities[seed % 2 ? 6 : 2];
  if (traits.includes("Genius")) return personalities[seed % 2 ? 0 : 4];
  if (traits.includes("Overpromiser")) return personalities[seed % 2 ? 3 : 5];
  return personalities[(seed >>> 13) % personalities.length];
}

export const purposes = {
  coffee_corner: "coffee", snack_bar: "kitchen", full_kitchen: "kitchen",
  game_corner: "game", gym_corner: "gym", full_gym: "gym",
  meditation_space: "quiet", nap_corner: "nap",
  server_closet: "server", server_room: "server", it_closet: "server",
  meeting_booth: "meeting", conference_room: "meeting",
  reception_desk: "welcome", lobby: "welcome", exec_office: "review",
  storage_closet: "stock",
} as const;
export type Activity = typeof purposes[keyof typeof purposes] | "pair" | "walk" | "desk";
export type CampusBreak="Lunch outside" | "Bench break" | "Walking together";
export type Moment = {
  kind: Activity;
  slotId?: string;
  visitSite?: number;
  teamMeeting?: boolean;
  outside?:{activity:CampusBreak;round:number};
  ids: string[];
  title: string;
  line: string;
  answer?: string;
};
const scenes: Record<Exclude<Activity, "desk" | "pair">, [string, string, string?]> = {
  coffee: ["Coffee break", "I saved you the last of the good beans.", "Then I owe you a refill."],
  kitchen: ["Lunch together", "I brought extra. Want to share?", "I’ll get the dishes."],
  game: ["Table tennis", "That clipped the edge. Nine all.", "Best of three?"],
  gym: ["Treadmill break", "Half a mile and I can think again."],
  quiet: ["A quiet minute", "I’m leaving my phone at my desk for this one."],
  nap: ["Power nap", "Wake me in twenty. The sweater makes a decent pillow."],
  server: ["Checking the racks", "I can hear that fan from my desk. Let’s check the temperatures."],
  meeting: ["Design review", "Can we cut a step from the first run?", "Let’s try it without the sign-up screen."],
  welcome: ["Front desk", "I’m getting the visitor badges ready."],
  review: ["Planning the week", "There’s room for one more thing on the calendar. I’m leaving it empty."],
  stock: ["Restocking", "Found the adapters. They were in the box marked ‘misc’."],
  walk: ["Stretching their legs", "A lap around the office usually clears my head."],
};
const solo: Partial<Record<Activity, [string, string]>> = {
  kitchen: ["Lunch break", "I’m getting something to eat before the next call."],
  coffee: ["Making coffee", "I’ll put another pot on before I go."],
  meeting: ["Taking a call", "Let me pull up the latest build."],
};
const exchanges = [
  ["You caught the bug I kept missing.", "I made the same mistake last week."],
  ["Can you try this without reading the instructions?", "Sure. I already closed them."],
  ["I’ve got two ways to do this.", "Show me the one you’d want to maintain."],
  ["How did you get that down to one click?", "I moved the default. Let me show you."],
];
const alternate: Partial<Record<Activity, [string, string]>> = {
  coffee: ["Still taking yours black?", "You remembered. Thanks."],
  kitchen: ["Want to split this? I packed too much again.", "Deal. I brought dessert."],
  game: ["You’ve been practicing that serve.", "Lunch breaks finally paid off."],
  meeting: ["What if we showed the rough draft today?", "I’ll take notes. You walk us through it."],
};

type Roster = Pick<GameState, "employees" | "projects" | "daysPlayed" | "office"> & Partial<Pick<GameState, "founder">>;

export function deskMoment(person: Employee, projects: Project[], mission?: string): Moment {
  const job = projects.find(p => p.team.includes(person.id));
  const founder = person.id === founderId;
  const title = job ? "Building " + job.name : founder ? "Founder at work" : "At their desk";
  const line = !founder ? personality(person).voice : job ? "One more test before we ship."
    : mission ? "The plan is to " + mission : "Sketching the next prototype. This might actually work.";
  return {kind: "desk", ids: [person.id], title, line};
}

type RoomUse = {kind:typeof purposes[keyof typeof purposes];slotId:string;upgradeId:string};
function roomMoment({kind, slotId, upgradeId}:RoomUse, lead:Employee, other:Employee|undefined, round:number):Moment {
    const [title, line, answer] = scenes[kind];
    const close = other && (lead.life?.bonds[other.id] ?? 0) >= 20;
    const dialogue = other && round % 2 ? alternate[kind] : undefined;
    const reunion = close && kind === "coffee" ? [
      "Same order as usual, " + firstName(other) + "?",
      "You know me too well. I’ll get tomorrow’s.",
    ] : undefined;
    const alone = upgradeId==="gym_corner" ? ["Bike break","One more hill, then back to the build."]
      : !other && kind==="kitchen" && (upgradeId==="full_kitchen" || upgradeId==="kitchen") ? ["Kitchen cleanup","I’ll wash my mug before the next call."]
      : upgradeId==="private" ? ["Focus session","I finally have the quiet I need to finish this."]
      : !other && (upgradeId==="lounge" ? ["Taking a breather","Five minutes on this couch and I’ll be ready to get back to it."] : solo[kind]);
    const ids = other ? [lead.id, other.id] : [lead.id];
    return { kind, slotId, ids, title: alone ? alone[0] : upgradeId==="lounge" ? "Catching up in the break room" : title,
      line: alone ? alone[1] : reunion?.[0] ?? dialogue?.[0] ?? line, answer: other ? reunion?.[1] ?? dialogue?.[1] ?? answer : undefined };
}

// Reserve enough people for normal desk work, even on a busy floor.
function floorActivities(staff:Employee[], rooms:RoomUse[], day:number, site:number, jobs:Map<string,Project>) {
  const moments:Moment[]=[];
  const teams:{choices:RoomUse[]; count:number}[]=[];
  const n=staff.length;
  const deskMinimum=n<8?2:3;
  const roomBudget=Math.max(n>=11?6:5,Math.floor(n*.38));
  let remaining=Math.min(n-deskMinimum,roomBudget);
  const take=(choices:RoomUse[],count:number)=>{
    if(!choices.length || remaining<count)return;
    teams.push({choices,count});
    remaining-=count;
  };
  const meetings=rooms.filter(r=>r.kind==="meeting");
  const kitchen=rooms.filter(r=>r.kind==="kitchen" || r.upgradeId==="coffee_corner");
  const leisure=rooms.filter(r=>["quiet","game","nap","gym"].includes(r.kind) || r.upgradeId==="lounge");
  const service=rooms.filter(r=>!meetings.includes(r) && !kitchen.includes(r) && !leisure.includes(r));
  const games=leisure.filter(r=>r.kind==="game");
  const rest=leisure.filter(r=>r.kind!=="game");
  // On the smallest floors, the meeting pair can also take a turn at the table.
  take(n===6 ? [...meetings,...games] : meetings,2);
  take(kitchen,n>=11?2:1);
  if(n===6) {
    take(rest,1);
  } else if(games.length && rest.length && remaining>=3) {
    take(games,2);
    take(rest,remaining>=2 && rest.some(r=>r.upgradeId==="lounge")?2:1);
  } else {
    take(leisure,leisure.some(r=>r.kind==="game" || r.upgradeId==="lounge")?2:1);
  }
  const stations=Math.min(service.length,remaining);
  for(let i=0;i<stations;i++) take(service.filter((_,j)=>j%stations===i),1);
  // Share a shift with maintenance tasks when there is no dedicated spot.
  if(!stations && service.length && teams.length) teams[teams.length-1].choices.push(...service);

  const pairWork=n>=12 || !teams.length;
  const walkers=n>=20?2:n>=9?1:0;
  const seats=teams.reduce((sum,t)=>sum+t.count,0)+(pairWork?2:0)+walkers;
  if(!seats)return moments;
  const order=staff.slice().sort((a,b)=>identitySeed(a.id+"/office")-identitySeed(b.id+"/office"));
  // A single circular roster lets everyone rotate back to their desk. Change
  // groups in order, taking at most the free end of the roster each round.
  // Alternating the stride by one also changes who pairs up.
  const batchSize=Math.max(3,Math.min(seats,Math.floor(n/3)));
  const stride=Math.min(n-seats,batchSize)-.5;
  const period=36;
  const clock=day+site*5+period+10;
  let cursor=0;
  function group(count:number) {
    const turn=Math.floor((clock-Math.floor(cursor*30/seats))/period);
    const start=cursor-Math.floor(turn*stride);
    const at=(i:number)=>order[((i%n)+n)%n];
    cursor+=count;
    return {turn,lead:at(start),partner:at(start+1)};
  }
  for(const {choices,count} of teams) {
    const {turn,lead,partner}=group(count);
    const room=choices[turn%choices.length];
    const other=count===2 && ["coffee","meeting","game","kitchen"].includes(room.kind) ? partner : undefined;
    // Both the built-in kitchen and the full upgrade have a coffee maker.
    const coffee=room.kind==="kitchen" && room.upgradeId!=="snack_bar" && turn%3!==2;
    const use=coffee ? {...room,kind:"coffee" as const} : room;
    moments.push(roomMoment(use,lead,other,turn));
  }
  if(pairWork) {
    const {turn,lead,partner}=group(2);
    const job=jobs.get(lead.id);
    const [line,answer]=exchanges[turn%exchanges.length];
    moments.push({kind:"pair",ids:[lead.id,partner.id],title:job?"Comparing notes on "+job.name:"Comparing notes",line,answer});
  }
  for(let i=0;i<walkers;i++) {
    const {lead}=group(1);
    moments.push({kind:"walk",ids:[lead.id],title:scenes.walk[0],line:scenes.walk[1]});
  }
  return moments;
}

type WorkingFloor = {site:number; staff:Employee[]; rooms:RoomUse[]};

// Reserve colleagues for a desk review before filling the local rooms. Use
// the departure day's roster, so a coffee handoff cannot change a rider.
function teamVisits(size:OfficeSizeId, floors:WorkingFloor[], day:number, jobs:Map<string,Project>) {
  const sites=officeSites(size);
  const staffed=sites.flatMap(site=>{
    const floor=floors.find(f=>f.site===site.id);
    return floor && floor.staff.length>=2 ? [{...site,floor}] : [];
  });
  const visits:Moment[]=[];
  if(!staffed.length || (staffed.length<2 && size!=="campus"))return visits;
  const reserved=new Set<string>();
  // Keep two visitors and two local reviewers together for a whole meeting.
  // Use separate invitations from desk visits so neither can replace a rider
  // during a long crossing. Only rooms with a real second row of chairs qualify.
  const interval=size==="campus"?128:92;
  const round=Math.floor((day-1)/interval);
  const roomFor=(f:WorkingFloor)=>f.rooms.find(r=>r.kind==="meeting" && r.upgradeId!=="meeting_booth");
  const destinations=staffed.filter(s=>roomFor(s.floor));
  const interBuilding=size==="campus" && staffed.some(s=>destinations.some(d=>d.wing!==s.wing));
  const sources=staffed.filter(s=>destinations.some(d=>d!==s && (!interBuilding || d.wing!==s.wing)));
  if(sources.length && round>=0 && (day-1)%interval<(size==="campus"?93:54)){
    const source=sources[(1+round*(sources.length%5?5:1))%sources.length];
    const possible=destinations.filter(d=>d!==source && (!interBuilding || d.wing!==source.wing));
    const nearby=possible.filter(d=>size==="campus" ? Math.abs(d.wing-source.wing)===1 : Math.abs(d.level-source.level)<=5);
    const choices=nearby.length?nearby:possible;
    const target=choices[(round+2)%choices.length];
    const room=roomFor(target.floor)!;
    function delegates(f:WorkingFloor) {
      const pool=f.staff.length>=6 ? f.staff.filter((_,i)=>i%3===0) : f.staff;
      const lead=pool[round%pool.length];
      const job=jobs.get(lead.id);
      const partner=pool.find(p=>p!==lead && job && jobs.get(p.id)===job)??pool[(round+1)%pool.length];
      return [lead.id,partner.id];
    }
    const ids=[...delegates(source.floor),...delegates(target.floor)];
    for(const id of ids)reserved.add(id);
    visits.push({kind:"meeting",slotId:room.slotId,ids,teamMeeting:true,
      title:"Team review · "+source.code+" → "+target.code,
      line:"We brought the new prototype. Can we try it together?",answer:"I’ll put the usage numbers up on the screen."});
  }
  // Cover every staffed floor even with a partially occupied building.
  const step=staffed.length%5 ? 5 : 1;
  function startTrip(start:number,period:number,duration:number,across:boolean) {
    const first=Math.max(0,Math.floor((day-start-duration)/period)+1);
    for(let round=first; start+round*period<=day; round++) {
      const departure=start+round*period;
      const source=staffed[(round*step+(size==="campus" && !across ? 8 : 0))%staffed.length];
      const options=staffed.filter(s=>s!==source && (s.wing!==source.wing)===across);
      if(!options.length)continue;
      // Prefer nearby floors or the next building so both lifts can keep up.
      const nearby=options.filter(s=>across ? Math.abs(s.wing-source.wing)===1 : Math.abs(s.level-source.level)<=4);
      const choices=nearby.length?nearby:options;
      const target=choices[(round+(across?1:2))%choices.length];
      function available({staff,rooms,site}:WorkingFloor) {
        // Two successive appointments can overlap. Give them disjoint
        // candidates so ending one cannot reassign the other in mid-flight.
        const courtyardTeam=size==="campus" && staff.length>=9;
        const pool=courtyardTeam ? staff.filter((_,i)=>i%3===1)
          : staff.length>=6 && sources.length ? staff.filter((_,i)=>i%3!==0) : staff;
        const campus=size==="campus" && pool.length>=4;
        const turn=round%2+(campus && !across ? 2 : 0);
        const candidates=pool.filter((_,i)=>i%(campus?4:2)===turn);
        const tasks=staff.length>=6?floorActivities(staff,rooms,departure-1,site,jobs):[];
        const busy=new Set(tasks.flatMap(m=>m.ids));
        const seated=candidates.filter(p=>!busy.has(p.id));
        return seated.length ? seated : candidates;
      }
      const guests=available(source.floor), hosts=available(target.floor);
      if(!guests.length || !hosts.length)continue;
      const rotation=round+Math.floor(round/staffed.length);
      const guest=guests[rotation%guests.length];
      const job=jobs.get(guest.id);
      const host=hosts.find(h=>job && jobs.get(h.id)===job) ?? hosts[rotation%hosts.length];
      if(reserved.has(guest.id) || reserved.has(host.id))continue;
      reserved.add(host.id);
      reserved.add(guest.id);
      const [line,answer]=exchanges[round%exchanges.length];
      visits.push({kind:"pair",ids:[host.id,guest.id],visitSite:target.id,line,answer,
        title:job && jobs.get(host.id)===job ? "Reviewing "+job.name : "Desk visit · "+source.code+" → "+target.code});
    }
  }
  if(size==="campus")startTrip(2,41,77,true);
  startTrip(size==="campus"?8:2,size==="campus"?35:27,44,false);
  // One pair per building. Rotate through the staffed levels, allowing time
  // for both lifts. Keep desk appointments and review participants free.
  if(size==="campus")for(const wing of new Set(staffed.map(s=>s.wing))){
    const levels=staffed.filter(s=>s.wing===wing && s.floor.staff.length>=4);
    const shift=day+wing*4,turn=Math.floor(shift/76);
    if(!levels.length || shift%76>=61)continue;
    const {staff}=levels[turn%levels.length].floor;
    const pool=staff.filter((_,i)=>staff.length<9 || i%3===2);
    const lead=Math.floor(turn/levels.length)%pool.length;
    const ids=[pool[lead].id,pool[(lead+1)%pool.length].id];
    if(ids.some(id=>reserved.has(id)))continue;
    const activity=(["Bench break","Lunch outside","Walking together"] as const)[(turn+wing)%3];
    visits.push({kind:"pair",ids,outside:{activity,round:turn},title:activity,
      line:activity==="Lunch outside"?"Is that the last focaccia?":"How about a few minutes away from our screens?",
      answer:activity==="Lunch outside"?"Half of it has your name on it.":"I know a spot by the trees."});
    ids.forEach(id=>reserved.add(id));
  }
  for(const floor of floors){
    floor.staff=floor.staff.filter(p=>!reserved.has(p.id));
    floor.rooms=floor.rooms.filter(r=>!visits.some(v=>v.slotId===r.slotId));
  }
  return visits;
}

// The game, the employee memory system and the standalone study share the
// same schedule. The study supplies its own clock and residents.
export function officeMoments(state: Roster): Moment[] {
  const employees=contributors(state);
  return scheduleOffice(employees, state.office, livePlans(state.office,employees),
    state.daysPlayed,state.projects,state.founder?.mission);
}

export function scheduleOffice(roster: Employee[],
  office:Pick<Office,"size"|"installedUpgrades"|"floorPlans"|"organization">,
  plans:FloorPlans,daysPlayed:number, assigned:Project[]=[], mission?:string):Moment[] {
  const employees = roster.filter(e => !e.career?.leaveUntil);
  if (!employees.length) return [];
  const projects = staffedProjects(assigned, employees);
  const round = Math.floor(daysPlayed / interval);
  if (employees.length === 1 && employees[0].id === founderId && (!round || round % 3 !== 2)) {
    return [deskMoment(employees[0], projects, mission)];
  }
  const rooms = office.installedUpgrades.flatMap((item: InstalledUpgrade) => {
    const kind = purposes[item.upgradeId as keyof typeof purposes];
    return kind && (kind !== "game" || employees.length > 1) ? [{ ...item, kind }] : [];
  });
  const spaces = Object.values(plans).flat().filter(p => p.id !== "garage-sofa" || office.floorPlans?.[0]);
  // Newly built rooms take priority over the standard furnishings.
  spaces.sort((a,b) => Number(a.id.startsWith("lease-")) - Number(b.id.startsWith("lease-")));
  for(const piece of spaces) {
    const kind=piece.kind==="private" && !piece.ownerId ? "review" : piece.kind==="kitchen" ? "kitchen" :
      piece.kind==="lounge" ? "coffee" : piece.kind==="meeting" ? "meeting" : piece.kind==="sofa" ? "quiet" : piece.kind==="board" ? "review" : null;
    if(kind) rooms.push({kind,slotId:piece.id,upgradeId:piece.kind,level:1});
  }
  const free = employees.filter(e => !e.career?.dispute);
  const jobs = new Map(projects.flatMap(p => p.team.map(id => [id, p] as const)));
  const moments: Moment[] = [];
  for (const e of employees) {
    const req = e.career?.request;
    if (req?.kind === "conflict" && req.peerId && employees.some(p => p.id === req.peerId)) {
      if(moments.some(m=>m.ids.includes(e.id)||m.ids.includes(req.peerId!)))continue;
      moments.push({ kind: "pair", ids: [e.id, req.peerId], title: "A difficult conversation", line: req.line, answer: req.answer });
      for(const participant of [e.id,req.peerId]) {
        const index=free.findIndex(p=>p.id===participant);
        if(index>=0)free.splice(index,1);
      }
    }
  }
  // Recent introductions take priority over spontaneous interactions. Never
  // reserve either person twice, even if several introductions overlap.
  for (const host of employees) {
    const invitation = host.life?.checkIn;
    if (!invitation?.peerId || daysPlayed - invitation.day >= 7 || !free.includes(host)) continue;
    const guest = free.find(p => p.id === invitation.peerId);
    if (!guest) continue;
    moments.push({ kind: "pair", ids: [host.id, guest.id], title: "Working together",
      line: "Thanks for making time, " + firstName(guest) + ". Can I show you my draft?",
      answer: "Of course. Let’s walk through it together." });
    free.splice(free.indexOf(host), 1);
    free.splice(free.indexOf(guest), 1);
  }
  // Keep a busy floor active even when the camera is looking elsewhere.
  // Smaller teams still share amenities across floors and ride the lifts.
  const multiFloor=Object.keys(plans).length>1;
  if(free.length>=8 || (free.length>=6 && office.size!=="hacker_den") || (multiFloor && free.length>=4)) {
    const byFloor=Object.entries(plans).map(([key,pieces])=>{
      const people=new Set(pieces.map(p=>p.occupantId));
      const stations=new Set(pieces.map(p=>p.id));
      return {site:+key, staff:free.filter(e=>people.has(e.id)), rooms:rooms.filter(r=>stations.has(r.slotId))};
    });
    // A team spread thinly over several levels still shares its amenities.
    // Only interrupt that rotation for a booked four-person review.
    const distributed=byFloor.filter(f=>f.staff.length>=2).length>=2;
    if(distributed && free.length<8 && !byFloor.some(f=>f.staff.length>=4)){
      const review=teamVisits(office.size,byFloor,daysPlayed,jobs).find(m=>m.teamMeeting);
      if(review){
        moments.push(review);
        for(const id of review.ids)free.splice(free.findIndex(e=>e.id===id),1);
        rooms.splice(rooms.findIndex(room=>room.slotId===review.slotId),1);
      }
    }else if(byFloor.some(f=>f.staff.length>=4) || distributed){
      if(byFloor.length>1) moments.push(...teamVisits(office.size,byFloor,daysPlayed,jobs));
      // Use the local IT rotation only after meeting and travel reservations.
      // A single-person site can still inspect its own rack, then return to work.
      for(const floor of byFloor) {
        const rack = floor.rooms.find(r=>r.upgradeId==="server_room" || r.upgradeId==="server_closet");
        if(rack && round%3===1 && facilityFor(office.size,floor.site)?.area==='compute'){
          const shift=Math.floor(round/3);
          const crew=floor.staff.filter(e=>departmentFor(e,office)==="it");
          if(crew.length){
            const tech=crew[shift%crew.length];
            const [title,line]=[
              ["Checking rack temperatures","Let’s check the inlet temperatures before the next training run."],
              ["Testing the backup","The copy finished. Now I want to see it restore."],
              ["Tracing a network cable","Found it. Someone labelled both ends ‘other end’."],
            ][shift%3];
            moments.push({kind:"server",slotId:rack.slotId,ids:[tech.id],title,line});
            floor.staff=floor.staff.filter(e=>e!==tech);
            floor.rooms=floor.rooms.filter(r=>r!==rack);
          }
        }
        if(floor.staff.length>=6) moments.push(...floorActivities(floor.staff,floor.rooms,daysPlayed,floor.site,jobs));
        else if(floor.staff.length>=2 && floor.rooms.length) {
          const turn=Math.floor((daysPlayed+floor.site*5)/24);
          const use=floor.rooms[turn%floor.rooms.length];
          const a=floor.staff[turn%floor.staff.length];
          const b=floor.staff[(turn+1)%floor.staff.length];
          moments.push(roomMoment(use,a,["meeting","coffee","game","kitchen"].includes(use.kind)?b:undefined,turn));
        }
      }
      if(moments.length)return moments;
    }
  }
  const seats = employees.length === 2 && round % 3 === 1 ? 1 : Math.max(2, Math.ceil(employees.length / 3));
  let away = 0;
  // Keep some quiet desk time even in a garage with just one or two hires.
  const deskRound = (employees.length === 1 && round % 2 === 1) ||
    (employees.length === 2 && round % 3 === 2);
  for (let i = 0; !deskRound && i < rooms.length && free.length && away < seats; i++) {
    const rotation = employees.length === 1 ? Math.floor(round / 2)
      : employees.length === 2 ? round - Math.floor(round / 3) : round;
    const { kind, slotId, upgradeId } = rooms[(rotation + i) % rooms.length];
    if (kind === "game" && (free.length < 2 || away + 2 > seats)) continue;
    const pair = ["meeting", "game", "coffee", "kitchen"].includes(kind)
      && free.length > 1 && away + 2 <= seats && (kind === "game" || employees.length > 2 || round % 3 === 0);
    function score(e: Employee, partner?: Employee) {
      const work = jobs.get(e.id);
      const key = identitySeed(e.id);
      const fit = personality(e).favorite === kind;
      const specialist = (kind === "server" && (e.role === "engineer" || departmentFor(e,office)==="it")) ||
        (["meeting", "review", "welcome"].includes(kind) && e.role === "manager");
      const shared = partner && work && jobs.get(partner.id) === work;
      const familiar = partner && (e.life?.bonds[partner.id] ?? 0) >= 6;
      // Rotate opportunities, including short breaks for people on a project.
      const variety = identitySeed(key + "/" + slotId + "/" + round * 7919) % 97;
      return variety + (fit ? 43 : 0) + (specialist ? 65 : 0) + (shared ? 28 : 0)
        + (familiar ? 16 : 0) + (!work ? 16 : 0);
    }
    const take = (partner?: Employee) => {
      const best = free.reduce((a, b) => score(a, partner) >= score(b, partner) ? a : b);
      free.splice(free.indexOf(best), 1);
      return best;
    };
    const lead = take();
    const other = pair ? take(lead) : undefined;
    moments.push(roomMoment({kind,slotId,upgradeId},lead,other,round+i));
    away += other ? 2 : 1;
  }
  if (free.length > 1 && (!rooms.length || !deskRound) && round % 3 !== 1 && (moments.length === 0 || round % 2 === 0)) {
    const a = free[round % free.length];
    const b = free.find(e => e !== a && jobs.get(a.id) && jobs.get(e.id) === jobs.get(a.id))
      ?? free[(free.indexOf(a) + 1) % free.length];
    const project = jobs.get(a.id);
    const [line, answer] = exchanges[(round + identitySeed(a.id)) % exchanges.length];
    moments.push({ kind: "pair", ids: [a.id, b.id],
      title: project ? "Comparing notes on " + project.name : "Comparing notes", line, answer });
    free.splice(free.indexOf(a), 1);
    free.splice(free.indexOf(b), 1);
  }
  if (office.size !== "hacker_den" && employees.length >= 4) {
    const walkers = free.filter(e => !jobs.has(e.id)).slice(0, Math.min(2, Math.floor(employees.length / 4)));
    for (const e of walkers) moments.push({ kind: "walk", ids: [e.id], title: scenes.walk[0], line: scenes.walk[1] });
  }
  if (!moments.length) {
    const e = employees[round % employees.length];
    moments.push(deskMoment(e, projects, mission));
  }
  return moments;
}

export function remember(life: Life, day: number, text: string, friendId?: string) {
  return { ...life, memories: [{ day, text, friendId }, ...life.memories].slice(0, 8) };
}

export function onboard(person: Employee, day: number): Employee {
  return { ...person, life: remember({ ...lifeOf(person), joined: day }, day, "Joined the team as " +
    (["engineer", "intern"].includes(person.role) ? "an " : "a ") + person.role + ".") };
}

type Workday = Roster & Pick<GameState, "policy"> & Partial<Pick<GameState, "researchNodes" | "contracts" | "applied">>;

export function developTeam(state: Workday, staff: Employee[], completed: Project[]): Employee[] {
  const moments = officeMoments(state);
  const schedule = labSchedule({ ...state, researchNodes: state.researchNodes ?? [] });
  const studying = new Set([...schedule.assignments.values()].map(a => a.person.id));
  const day = state.daysPlayed + 1;
  const cast = new Map(moments.flatMap(m => m.ids.map(id => [id, m] as const)));
  const index = new Map(contributors({ employees: staff, founder: state.founder }).map(e => [e.id, e]));
  return staff.map(e => {
    const old = lifeOf(e);
    if (e.career?.leaveUntil) return { ...e, morale: clamp(e.morale + 1), life: { ...old, energy: clamp(old.energy + 10) } };
    const scene = cast.get(e.id);
    const project = schedule.builds.find(p => p.team.includes(e.id));
    // Split duties add up to a single workday. A paused build leaves time
    // for recovery unless a study or client brief still needs this teammate.
    const working = project || studying.has(e.id) || schedule.crew?.has(e.id);
    const launch = completed.find(p => p.team.includes(e.id));
    const recovery = scene && ["nap", "quiet", "gym", "coffee", "kitchen", "game", "walk"].includes(scene.kind);
    const strain = state.policy === "crunch" ? 2.4 : state.policy === "wellness" ? 0.25 : 0.85;
    const supported = old.checkIn?.choice === "rest" && day - old.checkIn.day <= 7;
    const energy = clamp(old.energy + (working ? -strain * (e.traits?.includes("Burnout Risk") ? 1.25 : 1) : 2.1)
      + (recovery ? 1.1 : 0) + (supported ? 2 : 0));
    let life = { ...old, energy, bonds: { ...old.bonds } };
    if (schedule.crew?.has(e.id)) life.lastClientDay = day;
    const partner = scene?.ids.find(id => id !== e.id);
    const coworkers = new Set(project?.team);
    if (partner) coworkers.add(partner);
    if (scene?.teamMeeting) for(const id of scene.ids)coworkers.add(id);
    const morale = e.morale - (e.career?.dispute ? 0.5 : 0) - (energy < 25 && working ? 0.35 : 0);
    let newTie = 0;
    for (const id of coworkers) {
      const other = index.get(id);
      if (!other || id === e.id || other.career?.leaveUntil || id === e.career?.dispute) continue;
      const score = old.bonds[id] ?? 0;
      const bond = Math.min(100, score + (scene?.teamMeeting && scene.ids.includes(id) ? .25 : id === partner ? 0.75 : 0) + (project?.team.includes(id) ? 0.25 : 0) + (launch?.team.includes(id) ? 3 : 0));
      life.bonds[id] = bond;
      if (score < 6 && bond >= 6 && newTie < 1) {
        life = remember(life, day, "Found a rhythm working with " + other.name + ".");
        newTie = 1;
      } else if (score < 20 && bond >= 20 && newTie < 2) {
        life = remember(life, day, "Became friends with " + other.name + ".", other.id);
        newTie = 2;
      }
    }
    if ((scene?.slotId || partner === founderId) && scene && day % interval === 0) {
      const withWho = partner ? " with " + index.get(partner)?.name : "";
      const text = scene.title + withWho + ".";
      if (!life.memories.some(m => m.text === text)) life = remember(life, day, text);
    }
    if (old.checkIn?.choice === "rest" && day - old.checkIn.day === 7) {
      life = remember(life, day, "Kept my evenings free this week. " + offHours(e));
    }
    if (launch) {
      const colleagues = launch.team.filter(id => id !== e.id).map(id => index.get(id)?.name).filter(Boolean);
      const partnerNames = colleagues.length > 2 ? colleagues.length + " teammates" : colleagues.join(" and ");
      life = remember({ ...life, launches: old.launches + 1 }, day, "Shipped " + launch.name +
        (partnerNames ? " with " + partnerNames + "." : " solo."));
    }
    return { ...e, life, morale: clamp(morale + newTie) };
  });
}

export function pairingAvailable(team: Employee[], day: number) {
  const taken = new Set<string>();
  for (const person of team) {
    const invite = person.life?.checkIn;
    if (invite?.peerId && day - invite.day < 7) {
      taken.add(person.id);
      taken.add(invite.peerId);
    }
  }
  return team.filter(e => !taken.has(e.id) && !e.career?.leaveUntil && !e.career?.dispute && e.career?.request?.kind !== "notice");
}

export function supportTeam(team: Employee[], id: string, choice: Support, day: number, peerId?: string) {
  const person = team.find(e => e.id === id);
  if (!person || person.career?.leaveUntil || person.career?.request?.kind === "notice" || day - (person.life?.checkIn?.day ?? -Infinity) < checkInWait) return;
  const peer = choice === "introduce" ? team.find(e => e.id === peerId && e !== person) : undefined;
  if (choice === "introduce") {
    const free = pairingAvailable(team, day);
    if (!peer || !free.includes(person) || !free.includes(peer)) return;
  }
  const tired = lifeOf(person).energy < 45;
  const reply = choice === "rest" ? (tired ? "Thank you. I’ve been running on fumes." : "I can finally make dinner with my family this week.")
    : peer?.id === founderId ? "I’ve been wanting to walk you through my draft. How’s after lunch?"
    : peer ? "I’ll grab " + firstName(peer) + " after lunch. We should compare notes."
    : lifeOf(person).launches ? "Hearing you mention my part in the launch meant a lot." : "I wasn’t sure anyone had noticed. Thanks for saying that.";
  return team.map(e => {
    if (e !== person && e !== peer) return e;
    const other = e === person ? peer : person;
    let life = lifeOf(e);
    if (other) life = { ...life, bonds: { ...life.bonds, [other.id]: clamp((life.bonds[other.id] ?? 0) + 4) } };
    if (e === person) life = { ...life, checkIn: { day, choice, reply, peerId: peer?.id } };
    const text = other?.id === founderId ? "Paired up with " + other.name + ", our founder, for a week."
      : other ? "Paired up with " + other.name + " at your suggestion."
      : choice === "rest" ? "You protected my evenings for a week." : "You called out my work in front of the team.";
    const morale = choice === "credit" ? 5 : choice === "rest" ? (tired ? 4 : 1) : 2;
    const career = { ...e.career, strain: clamp((e.career?.strain ?? 0) - 16) };
    return { ...e, career, morale: clamp(e.morale + morale), life: remember(life, day, text) };
  });
}

export function withoutTeammate(team: Employee[], id: string) {
  return team.filter(e => e.id !== id).map(e => {
    if (e.career?.dispute === id) e = { ...e, career: { ...e.career, dispute: undefined, request: undefined } };
    if (!e.life || (!(id in e.life.bonds) && e.life.checkIn?.peerId !== id)) return e;
    const bonds = { ...e.life.bonds };
    delete bonds[id];
    const checkIn = e.life.checkIn?.peerId === id
      ? { ...e.life.checkIn, peerId: undefined, reply: "I’m glad we had a chance to work together." } : e.life.checkIn;
    return { ...e, life: { ...e.life, bonds, checkIn } };
  });
}

export function thought(e: Employee, day: number, projects: Project[]) {
  const life = lifeOf(e);
  if (e.career?.request) return e.career.request.line;
  if (e.career?.dispute) return "We need to sit down and talk about our handoffs.";
  if (e.career?.response?.day === day) return e.career.response.text;
  const recent = life.memories[0];
  if (recent && day - recent.day < 5 && recent.text.includes(" resigned.")) return recent.text;
  if (e.career?.leaveUntil) return "I’m on paid leave until day " + (e.career.leaveUntil + 1) + ".";
  if (e.career?.response && day - e.career.response.day < 4) return e.career.response.text;
  if (life.checkIn && day - life.checkIn.day <= 2) return life.checkIn.reply;
  if (life.checkIn?.choice === "rest" && day - life.checkIn.day >= 7 && day - life.checkIn.day <= 10)
    return offHours(e) + " I’m glad we made space for that.";
  if (life.energy < 35) return "I’m rereading the same line. I could use a few evenings off.";
  if (e.morale < 45) return "I’m having a hard time seeing where I fit here.";
  const job = projects.find(p => p.team.includes(e.id));
  if (job && job.progress >= job.maxProgress * 0.8) return "We’re close on " + job.name + ". Can we keep the scope small?";
  const latest = life.memories[0];
  if (latest && day - latest.day < 6 && latest.text.startsWith("Shipped ")) return "I keep refreshing the reviews. Has anyone tried it yet?";
  if (!job && !life.launches && life.joined !== undefined && day - life.joined > 5) return "I’d love to get my name on a release. Is there a project I can help with?";
  const favorite = teammatesInMind(e);
  if (favorite && day % 24 >= 12) return favorite;
  return personality(e).voice;
}

function teammatesInMind(e: Employee) {
  const life = lifeOf(e);
  const memory = life.memories.find(m => m.friendId && life.bonds[m.friendId] >= 20);
  return memory ? "I’m glad I got to know " + memory.text.slice("Became friends with ".length) +
    " It’s easier to ask for help now." : null;
}

function offHours(e: Employee) {
  return {
    coffee: "I had time to roast that new batch of beans.",
    server: "I got the old radio working again.",
    game: "I finally played a match with my sibling.",
    gym: "I got three good runs in.",
    quiet: "I filled another page of my sketchbook.",
    meeting: "I caught up on lesson plans for Saturday.",
    nap: "I made it to rehearsal on time.",
    kitchen: "I tried my grandmother’s soup recipe.",
  }[personality(e).favorite];
}

export function personalGoal(e: Employee, staff: Employee[]) {
  const life = lifeOf(e);
  if (life.energy < 35) return "Recover some energy. A lighter workload or protected evenings would help.";
  if (!life.launches) return "Get my name on a release.";
  if (staff.length < 2) return "Have someone to trade ideas with.";
  const closest = staff.filter(p => p.id !== e.id).sort((a,b) => (life.bonds[b.id] ?? 0) - (life.bonds[a.id] ?? 0))[0];
  if ((life.bonds[closest.id] ?? 0) < 6) return "Find a colleague I can turn to when I get stuck.";
  if ((life.bonds[closest.id] ?? 0) < 20) return "Get to know " + firstName(closest) + " better.";
  const skill = ({ engineer: "development", researcher: "research", designer: "creativity",
    manager: "management", intern: "development" } as const)[e.role];
  if (e.skills[skill] < 7) return "Train in " + skill + " until I reach level 7.";
  return "Get to " + (Math.floor(life.launches / 5) * 5 + 5) + " launches with this team.";
}
