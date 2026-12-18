import { getLayoutById, getUpgradeById, type OfficeSizeId, type UpgradeSlot } from "./officeLayouts";
import { getFurnishingAreas } from "./officeRelocation";
import type { Finish } from "./officeStyles";
import { seatPlan } from "./officeSites";
import type { Employee, Office } from "../store/gameStore";

export const widths = { hacker_den:12, house:18.5, small:21, half:23, medium:25, large:25, building:26, campus:27 };
export const catalog = {
  private: {name:"Private office", w:3.5, d:3.5},
  kitchen: {name:"Kitchen", w:3.5, d:3.5},
  lounge: {name:"Break room", w:3.5, d:3.5},
  meeting: {name:"Meeting room", w:3.5, d:3.5},
  wall: {name:"Wall", w:2.5, d:.14},
  glass: {name:"Glass wall", w:2.5, d:.14},
  sofa: {name:"Lounge sofa", w:2.25, d:1.25},
  plant: {name:"Planter", w:.75, d:.75},
  board: {name:"Whiteboard", w:1.75, d:1.25},
};
export type Tool = keyof typeof catalog;
export type Point = {x:number; z:number};
export type Rect = Point & {w:number; d:number};
export type Piece = Rect & {id:string; kind:Tool|"desk"|"equipment"; turn:number; name:string; scale?:number;
  suite?:boolean; cubicle?:boolean; starterFor?:string; upgradeId?:string; ownerId?:string; occupantId?:string; paint?:Partial<Record<"body"|"detail"|"base"|"panel"|"frame",Finish>>};
export const isRoom = (p:Piece) => ["meeting","private","kitchen","lounge"].includes(p.kind);
export type FloorPlans = Record<number, Piece[]>;
export const isWall = (p:Piece) => p.kind==="wall" || p.kind==="glass";
export const isCore = (p:Piece) => p.kind==="desk" || p.kind==="equipment";
export const snap = (v:number) => Math.round(v*4)/4;
export const bounds = (p:Piece):Rect => p.turn%2 ? {...p,w:p.d,d:p.w} : p;
export const angle = (p:Piece) => -p.turn*Math.PI/2;
export function localPoint(p:Piece,x:number,z:number):Point {
  const cos=Math.round(Math.cos(angle(p))), sin=Math.round(Math.sin(angle(p)));
  return {x:p.x+x*cos+z*sin,z:p.z+z*cos-x*sin};
}
export function fixture(kind:Tool,id:string,x:number,z:number):Piece {
  return {...catalog[kind],x,z,kind,id,turn:0};
}

// A lease includes a few usable rooms. Paid fittings replace the standard
// furniture in the same bay. All rooms can be moved or removed in the studio.
export function starterFurniture(size:OfficeSizeId,site=0):Piece[] {
  if(size==="hacker_den") return [{...fixture("sofa","garage-sofa",-4.5,1.18),
    name:"Garage sofa",turn:3,d:1.75}];
  const items:Piece[]=[];
  function add(kind:Tool, key:string, bay:Bay, starterFor?:string) {
    const [x,z,spanX,spanZ,turn=0]=bay;
    const piece=fixture(kind,"lease-"+site+"-"+key,x,z);
    if(kind==="meeting")piece.name="Conference room";
    items.push({...piece,turn,starterFor,...roomSize(spanX,spanZ,turn)});
  }
  if (size==="house" || size==="small" || size==="half" || size==="medium") {
    add("private","private",bays[size]!.private);
  } else {
    // Rooms on either side of the studios open into the two side halls.
    const depth=widths[size]/2-8.61;
    const edge=8.13+depth/2;
    for (const side of [-1,1]) {
      const x=side*edge,turn=side<0?3:1;
      add(side<0?"private":"meeting",side<0?"private":"meeting",[x,-5.94,depth,3.44,turn]);
      add(side<0?"kitchen":"lounge",side<0?"pantry":"break",[x,-2.50,depth,3.44,turn]);
    }
  }
  for(const slot of getLayoutById(size)!.slots.filter(s=>(s.site??0)===site)){
    const kind=slot.id==="meeting"||slot.id==="conf_room"?"meeting":
      slot.id==="lounge"||slot.id==="den"?"lounge":
      slot.id==="kitchen"||slot.id==="break_area"||size==="house"&&slot.id==="corner_1"?"kitchen":null;
    if(!kind)continue;
    const {x,z,spanX,spanZ,turn}=furnishingBay(size,slot);
    add(kind,slot.id,[x,z,spanX,spanZ,turn],slot.id);
  }
  return items;
}
export function displayName(p:Piece,items:Piece[]){
  if(p.kind==="desk"&&p.occupantId&&items.some(q=>q.ownerId===p.occupantId))return "Open desk";
  if(p.kind==="private"&&p.ownerId) {
    const owner=items.find(q=>q.occupantId===p.ownerId);
    if(owner)return p.name+" · "+owner.name;
  }
  return p.name;
}

type Hall = [x:number, z:number, width:number, length:number, across?:boolean];
export function hallwaySpans(size:OfficeSizeId) {
  const w=widths[size],d=w*.72;
  const spans:Hall[]=[];
  const hall=(...span:Hall)=>spans.push(span);
  if(size==="hacker_den")return spans;
  if(size==="house"){
    hall(4.44,-.13,1.19,d-1.26);
    hall(-5.04,0,1.24,7.62,true);
  }else if(size==="small"||size==="half"){
    hall(-.62,-.25,1.48,d-1.74);
    hall(5.11,.12,2.12,12.42);
    hall(2.05,2.44,1.86,6.26,true);
    hall(-w/4-.32,-.24,.84,w/2-1.22,true);
  }else if(size==="medium"){
    hall(-.78,1.09,2.86,14.43);
    hall(6.58,-.1,2.30,16.82);
    hall(2.10,.10,1.84,8.96,true);
    hall(2.10,7.85,1.34,8.96,true);
  }else{
    hall(0,-.25,1.38,d-1.67);
    hall(0,.035,1.73,w-1.45,true);
    for(const side of [-1,1])hall(side*7.61,-4.15,1.03,7.14);
    hall(0,d/2-1.88,1.75,w-1.54,true);
  }
  return spans;
}

export const loftPlanters=[-11.44,6.58];

export function fixedAreas(size:OfficeSizeId):Rect[] {
  const w=widths[size],d=w*.72;
  const items:Rect[] = [
    {x:-w/2+.21,z:0,w:.42,d}, {x:0,z:-d/2+.24,w,d:.48},
    {x:0,z:d/2-.47,w,d:.94},
  ];
  if(size==="hacker_den") items.push({x:-w/2+1.84,z:-d/2+.52,w:2.7,d:1});
  if(size==="house") {
    for(const s of [-1,1]) items.push({x:-w/2+5.5,z:s*(d/4+.65),w:.26,d:d/2-1.3});
    items.push({x:-w/2+.6,z:2.58,w:1.06,d:2.7});
  }
  if(size==="medium") {
    items.push({x:-1.75,z:-d/2+1.44,w:5.08,d:2.31});
    for(const x of loftPlanters) items.push({x,z:-d/2+1.04,w:1.04,d:1.04});
  }
  if(size==="large") items.push({x:-6,z:-d/2+.65,w:5.7,d:1.34});
  if(size==="small") items.push({x:w/2-.5,z:1.46,w:.46,d:.55},
    {x:5.07,z:-d/2+.57,w:1.92,d:1.14},{x:-w/2+.53,z:2.72,w:1.06,d:3.51});
  if(size==="half") items.push({x:w/2-.2,z:0,w:.4,d});
  return items;
}

// Furnishing clearances in metres, including the employee's approach.
// The percentage map is a fallback for carried items and regular floor bays.
type Bay = [x:number, z:number, spanX:number, spanZ:number, turn?:number];
// In the commercial leases work bays flank the main circulation spine.
// Suites open toward this spine or the cross hall between work and services.
const bays: Partial<Record<OfficeSizeId, Record<string, Bay>>> = {
  hacker_den: {
    main_work:[-.51,-.33,5.94,6.49], corner_1:[4.33,1.61,2.85,3.3,1], closet:[4.33,-1.96,2.85,3.3,1],
  },
  house: {
    main_work:[.63,-.39,6.32,9.64], corner_1:[7,-4.22,3.9,3.92,1],
    private:[7,-.3,3.9,3.92,1], den:[7,3.62,3.9,3.92,1],
    closet:[-6.43,-3.5,3.76,3.76], workshop:[-5.94,2.99,3.76,3.76,2],
  },
  medium: {
    dev_area:[-6.65,-5.37,8.21,5.16],research_area:[-6.65,-.04,8.21,5.16],open_space:[-6.65,5.21,8.21,5.16],
    // A continuous east wing faces a second run of rooms across a 2.3 m hall.
    // Two openings in the west side connect the studios and the front lobby.
    private:[9.96,-6.29,4.46,4.06,1], kitchen:[9.96,-2.23,4.46,4.06,1],
    conf_room:[9.96,1.83,4.46,4.06,1], wellness:[9.96,5.89,4.46,4.06,1],
    closet:[3.19,-6.445,4.48,3.75,3], lounge:[3.19,-2.695,4.48,3.75,3],
    server:[3.19,2.87,4.48,3.70,3], reception:[3.19,6.39,4.48,3.34,0],
  },
};
for(const size of ["small","half"] as const){
  const east=widths[size]/2-(size==="small"?.74:.54), west=-widths[size]/4-(size==="small"?.16:.38);
  const edge=(east+6.17)/2;
  bays[size]={
    main_work:[west,-3.38,widths[size]/2-2.55,5.68],secondary_work:[west,2.91,widths[size]/2-2.55,5.68],
    break_area:[2.11,-4.74,3.88,4.16,3], meeting:[2.11,-.58,3.88,4.16,3],
    entrance:[2.11,4.95,3.88,2.76,0],private:[edge,-4.62,east-6.17,4.4,1],
    den:[edge,-.22,east-6.17,4.4,1],closet:[edge,4.18,east-6.17,4.4,1],
  };
}
function roomSize(spanX:number,spanZ:number,turn:number) {
  return turn%2 ? {w:spanZ,d:spanX} : {w:spanX,d:spanZ};
}
export function furnishingBay(size: OfficeSizeId, slot: UpgradeSlot) {
  const width = widths[size]-1.4, depth = widths[size]*.72-1.4;
  let bay=bays[size]?.[slot.id];
  if (slot.site) {
    const same=getLayoutById(size)!.slots.filter(s=>s.site===slot.site && (s.type==="workstation")===(slot.type==="workstation"));
    const i=same.findIndex(s=>s.id===slot.id);
    const span=same.length===2?6.68:5.43;
    const sign=i<same.length/2?-1:1;
    const x=sign*(.84+span*(Math.abs(i-(same.length-1)/2)));
    bay=slot.type==="workstation" ? [i?3.94:-3.94,-4.56,6.34,6.64] :
      [x,3.2,span,4.6,2];
  }
  const [x,z,spanX,spanZ,turn]=bay??[
    ((slot.x+slot.width/2)/100-.5)*width, ((slot.y+slot.height/2)/100-.5)*depth,
    slot.width*width/100, slot.height*depth/100,
  ];
  return {x,z,spanX,spanZ,turn};
}

export function equipmentFit(id:string, spanX:number, spanZ:number, preferredTurn?:number, saved?:Piece) {
  const game=id==="game_corner", gym=id==="gym_corner"||id==="full_gym";
  const meeting=["conference_room","meeting_booth","exec_office"].includes(id);
  const rack=["server_closet","server_room","it_closet","storage_closet"].includes(id);
  const w=game?3.25:id==="full_gym"?2.3:gym?1.05:rack?1.75:id==="full_kitchen"?3.2:id==="exec_office"?3.25:2.64;
  const d=meeting?2.53:game?1.27:gym?1.87:2.12;
  // A two-bay floor has space for a complete suite with side cabinetry.
  // Retain the footprint of an existing, hand-placed compact furnishing.
  if(saved?.scale && Math.abs(saved.w-w*saved.scale)<.001 && Math.abs(saved.d-d*saved.scale)<.001)
    return {w,d,scale:saved.scale,turn:saved.turn};
  if(spanX>=6 && spanZ>=3) return {w:5.9,d:2.92,scale:1,turn:preferredTurn??0};
  const forward=Math.min(1,spanX/w,spanZ/d), sideways=Math.min(1,spanX/d,spanZ/w);
  const turn = preferredTurn ?? (sideways>forward ? 1 : 0);
  return {w,d,scale:turn%2 ? sideways : forward,turn};
}

export function deskGrid(slot:UpgradeSlot,count:number,size:OfficeSizeId) {
  const {spanX,spanZ}=furnishingBay(size,slot);
  const pitchX=1.97, pitchZ=size==="hacker_den"?2.16:2.46;
  let cols=1, scale=0;
  for(let n=1;n<=count;n++) {
    const fit=Math.min(1,spanX/(n*pitchX),spanZ/(Math.ceil(count/n)*pitchZ));
    if(fit>scale || (fit===scale && n<=Math.ceil(Math.sqrt(count)))) {
      scale=fit;
      cols=n;
    }
  }
  // Split deep banks where the bay has room for an internal aisle.
  const spare=spanX-cols*pitchX*scale;
  const gap=cols>=3 && spare>=.9 && size!=="house" && size!=="hacker_den" ? Math.min(1.46,spare) : 0;
  return {cols,rows:Math.ceil(count/cols),scale,pitchX,pitchZ,gap};
}

type Lease = Pick<Office,"size"|"installedUpgrades"|"assignments"|"floorPlans"|"organization">;
type Residents = Partial<Pick<Employee,"name"|"role"|"id">>[];
// A seating pass covers the whole lease. Reuse it across all twelve floors.
export function stationPlan(office: Lease, staff: Residents) {
  const areas=getFurnishingAreas(office.size,office.installedUpgrades);
  const desks=areas.filter(s=>s.type==="workstation");
  const zones=seatPlan(staff,desks,office.assignments,office);
  return {areas,desks,zones};
}

// Physical desk IDs belong to a studio, even when its occupant changes.
export function corePieces(office: Lease, staff: Residents, site:number, plan=stationPlan(office,staff)) {
  const {areas,desks,zones}=plan;
  const {size}=office;
  const cubicle=size!=="hacker_den" && size!=="house";
  const minDesks={hacker_den:4,house:6,small:4,half:6,medium:6,large:6,building:4,campus:4}[size];
  const pieces:Piece[]=[];
  for(const slot of areas) {
    if((slot.site??0)!==site || (slot.type==="workstation" && slot.id.startsWith("carried-"))) continue;
    const {x,z,spanX,spanZ,turn:preferred}=furnishingBay(office.size,slot);
    if(slot.type==="workstation") {
      const members=zones[desks.indexOf(slot)];
      const saved=office.floorPlans?.[site]?.filter(p=>p.kind==="desk" && p.id.startsWith(slot.id+"/")).length;
      const count=Math.max(saved || minDesks,members.length);
      const {cols,rows,scale,pitchX,pitchZ,gap}=deskGrid(slot,count,size);
      for(let i=0;i<count;i++) pieces.push({id:slot.id+"/"+i,kind:"desk",occupantId:members[i]?.id,name:members[i]?.name??"Open desk",
        turn:0,scale,cubicle,w:1.86*scale,d:1.93*scale,
        x:x+(i%cols-(cols-1)/2)*pitchX*scale+(i%cols<cols/2?-gap:gap)/2,
        z:z+((rows-1)/2-Math.floor(i/cols))*pitchZ*scale});
    } else {
      const item=office.installedUpgrades.find(u=>u.slotId===slot.id);
      const upgrade=item && getUpgradeById(item.upgradeId);
      if(!upgrade) continue;
      const saved=office.floorPlans?.[site]?.find(p=>p.id===slot.id);
      const {w,d,scale,turn}=equipmentFit(upgrade.id,spanX,spanZ,preferred,saved);
      // Keep the kitchen walls when its counter changes. The garage has an open workbench.
      const openCounter = size==="hacker_den" && slot.type==="amenity";
      const suite=!openCounter && !["lobby","reception_desk"].includes(upgrade.id);
      const footprint = !suite ? {w:w*scale,d:d*scale}
        : saved?.suite ? {w:saved.w,d:saved.d}
        : size==="hacker_den" ? {w:3.22,d:2.76}
        : preferred===undefined ? {w:Math.max(3.68,w*scale+.48),d:3.68}
        : roomSize(spanX,spanZ,turn);
      pieces.push({kind:"equipment",suite,upgradeId:upgrade.id,id:slot.id,name:upgrade.name,x,z,
        ...footprint,scale,turn});
    }
  }
  return pieces;
}

export function overlaps(a:Rect,b:Rect) {
  return Math.abs(a.x-b.x)<(a.w+b.w)/2-.005 && Math.abs(a.z-b.z)<(a.d+b.d)/2-.005;
}

export function placementError(size:OfficeSizeId,p:Piece,others:Piece[]):string {
  const rect=bounds(p),width=widths[size];
  if(Math.abs(rect.x)+rect.w/2>width/2-.12 || Math.abs(rect.z)+rect.d/2>width*.36-.1) return "Keep the entire piece on the floor.";
  if(fixedAreas(size).some(r=>overlaps(rect,r))) return "Keep entrances, fixtures and the front aisle clear.";
  const hit=others.find(q=>q.id!==p.id && !(isWall(p)&&isWall(q)) && overlaps(rect,bounds(q)));
  return hit ? "Overlaps "+hit.name+"." : "";
}

// A move, hire or upgrade may change required desks. Keep user-built rooms
// in place and find the closest free position for any new or resized piece.
export function furnish(size:OfficeSizeId,required:Piece[],saved:Piece[]=[]):Piece[] {
  const occupants=new Set(required.filter(p=>p.kind==="desk").map(p=>p.occupantId));
  const placed=saved.filter(p=>!isCore(p) && !(p.starterFor && required.some(r=>r.id===p.starterFor))).map(p=>{
    if(p.kind!=="private" || !p.ownerId) return p;
    // A department transfer or departure releases the office for focus sessions.
    if(!occupants.delete(p.ownerId)) return {...p,ownerId:undefined};
    return p;
  });
  const pending:Piece[]=[];
  for(const item of required) {
    const prior=saved.find(p=>p.id===item.id) ?? saved.find(p=>p.starterFor===item.id);
    const piece=prior ? {...item,paint:prior.paint,x:prior.x,z:prior.z,turn:prior.turn} : item;
    if(placementError(size,piece,placed)) pending.push(piece);
    else placed.push(piece);
  }
  for(const p of pending) {
    const width=widths[size];
    let best=p,distance=Infinity;
    for(let x=-width/2;x<width/2;x+=.25) for(let z=-snap(width*.36);z<width*.36;z+=.25) {
      const delta=(x-p.x)**2+(z-p.z)**2;
      if(delta>=distance) continue;
      const candidate={...p,x,z};
      if(!placementError(size,candidate,placed)) {best=candidate; distance=delta;}
    }
    placed.push(best);
  }
  return placed;
}

// The same partition rectangles are used to build meshes and block routing.
export function partitions(p:Piece):Rect[] {
  if(isWall(p)) return [bounds(p)];
  if(!isRoom(p) && !p.suite) return [];
  const half=p.w/2, end=p.d/2, side=half-.65;
  return [[0,-end,p.w,.1],[-half,0,.1,p.d],[half,0,.1,p.d],
    [-(half-side/2),end,side,.1],[half-side/2,end,side,.1]].map(([x,z,w,d])=>
      ({...localPoint(p,x,z),w:p.turn%2?d:w,d:p.turn%2?w:d}));
}

export function obstacles(size:OfficeSizeId,items:Piece[]) {
  const walls=items.flatMap(partitions);
  const fixed=fixedAreas(size).slice(3);
  const furniture=items.flatMap(p=>{
    if(isWall(p)) return [];
    if(p.kind==="meeting") return [bounds({...p,w:1.8,d:1.1})];
    const block=(x:number,z:number,w:number,d:number)=>bounds({...p,...localPoint(p,x,z),w,d});
    if(p.id==="garage-sofa") return [block(0,-.63,2.17,.42),block(-.52,.56,.96,.54)];
    if(p.kind==="private") return [block(0,-.78,1.68,.87),block(-1.33,-1.28,.48,.56)];
    if(p.kind==="kitchen") return [block(0,-1.22,3.2,.88)];
    if(p.kind==="lounge") return [block(0,-1.34,2.18,.45),block(1.32,-.5,.55,.55),block(-1.36,-1.21,.49,.58)];
    const scale=p.scale??1;
    if(p.kind==="equipment"){
      const solid=(x:number,z:number,w:number,d:number)=>block(x*scale,z*scale,w*scale,d*scale);
      switch(p.upgradeId){
        case "reception_desk":
        case "lobby": return [solid(0,0,2.44,.824)];
        case "exec_office": return [solid(0,-.065,2.05,.8),solid(1.367,-.559,.407,1.363)];
        case "game_corner": return [solid(0,0,1.85,1.13)];
        case "meeting_booth":
        case "conference_room": return p.suite && p.upgradeId==="conference_room" ? [solid(0,0,1.85,1.04)] : [
          solid(0,0,1.85,p.upgradeId==="meeting_booth"?.67:1.04),
          solid(0,-1.17,2.4,.07), ...[-1,1].map(side=>solid(side*1.21,0,.07,2.34)),
        ];
      }
    }
    if (p.kind==="desk" && p.cubicle) return [
      block(0,-.435*scale,1.86*scale,1.055*scale),
      ...[-1,1].map(s=>block(s*.91*scale,-.39*scale,.045*scale,1.12*scale)),
    ];
    const d=p.kind==="desk"? .9*scale : p.kind==="board" ? .24 : p.kind==="equipment"?Math.min(2.12*scale,p.d)*.45:p.d*.64;
    const offset=p.kind==="plant"?0:p.kind==="desk"?-.35*scale:(d-p.d)*.4;
    return [bounds({...p,...localPoint(p,0,offset),d})];
  });
  return [...walls,...fixed,...furniture];
}

// Local stop positions shared by route validation, chairs and employee poses.
export function roomSeats(kind:Piece["kind"]):[number,number][] {
  switch(kind) {
    case "private": return [[0,.06]];
    case "kitchen": return [[-.55,-.19],[.55,-.19]];
    case "lounge": return [[-.48,-.78],[.48,-.78]];
    case "meeting": return [[-.5,.9],[.5,.9],[-.5,-.9],[.5,-.9]];
    default: return [[-.5,.9],[.5,.9]];
  }
}

// Stop on the working side of counters, on the correct side of each
// net, or in a real chair. Validate both seats before accepting a move.
export function equipmentStops(id?:string):[number,number][] {
  switch(id){
    case "reception_desk":
    case "lobby": return [[-.378,-.794]];
    case "exec_office": return [[0,-.845]];
    case "meeting_booth": return [[-.5,.746],[.5,.746]];
    case "conference_room": return [[-.5,.899],[.5,.899],[-.5,-.899],[.5,-.899]];
    case "game_corner": return [[-1.36,0],[1.36,0]];
    case "it_closet": return [[-.425,.91]];
    case "server_room": return [[-.414,.91]];
    default: return [];
  }
}

export function accessPoints(p:Piece) {
  if(p.kind==="equipment"){
    const stops=equipmentStops(p.upgradeId), scale=p.scale??1;
    const points=stops.length?stops.map(([x,z])=>localPoint(p,x*scale,z*scale)):[localPoint(p,0,.9*scale)];
    if(p.suite) points.push(localPoint(p,0,p.d/2+.36));
    return points;
  }
  if (isWall(p)||p.kind==="plant") return [];
  if (p.id==="garage-sofa") return [localPoint(p,.41,-.23)];
  if (isRoom(p)) return [localPoint(p,0,p.d/2+.36), ...roomSeats(p.kind).map(([x,z])=>localPoint(p,x,z))];
  return [localPoint(p,0,p.kind==="desk" ? .49*(p.scale??1):p.d/2-.06)];
}
