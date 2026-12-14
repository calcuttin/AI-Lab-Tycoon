import { getUpgradeById, type OfficeSizeId, type UpgradeSlot } from "./officeLayouts";
import { getFurnishingAreas } from "./officeRelocation";
import type { Finish } from "./officeStyles";
import { seatPlan } from "./officeSites";
import type { Employee, Office } from "../store/gameStore";

export const widths = { hacker_den:9, house:14, small:15, half:16, medium:18, large:18, building:18, campus:18 };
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
  ownerId?:string; occupantId?:string; paint?:Partial<Record<"body"|"detail"|"base"|"panel"|"frame",Finish>>};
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

export function starterFurniture(size:OfficeSizeId):Piece[] {
  return size==="hacker_den" ? [{...fixture("sofa","garage-sofa",-3.2,1.15),
    name:"Garage sofa",turn:3,d:1.75}] : [];
}
export function displayName(p:Piece,items:Piece[]){
  if(p.kind==="desk"&&p.occupantId&&items.some(q=>q.ownerId===p.occupantId))return "Open desk";
  if(p.kind==="private"&&p.ownerId) {
    const owner=items.find(q=>q.occupantId===p.ownerId);
    if(owner)return p.name+" · "+owner.name;
  }
  return p.name;
}

export function fixedAreas(size:OfficeSizeId):Rect[] {
  const w=widths[size],d=w*.72;
  const items:Rect[] = [
    {x:-w/2+.21,z:0,w:.42,d}, {x:0,z:-d/2+.24,w,d:.48},
    {x:0,z:d/2-.47,w,d:.94},
  ];
  if(size==="hacker_den") items.push({x:-2.65,z:-2.76,w:2.7,d:1});
  if(size==="house") {
    for(const s of [-1,1]) items.push({x:-1.5,z:s*3.16,w:.26,d:3.84});
    items.push({x:-6.4,z:2.58,w:1.06,d:2.7});
  }
  if(size==="medium") items.push({x:-1.75,z:-d/2+1.44,w:5.08,d:2.31});
  if(size==="large") items.push({x:-6,z:-d/2+.65,w:5.7,d:1.34});
  if(size==="small") items.push({x:5.76,z:1.46,w:.46,d:.55});
  if(size==="half") items.push({x:w/2-.2,z:0,w:.4,d});
  return items;
}

export function equipmentFit(id:string, spanX:number, spanZ:number) {
  const game=id==="game_corner", gym=id==="gym_corner"||id==="full_gym";
  const meeting=["conference_room","meeting_booth","exec_office"].includes(id);
  const rack=["server_closet","server_room","it_closet","storage_closet"].includes(id);
  const w=game?3.25:id==="full_gym"?2.3:gym?1.05:rack?1.75:id==="full_kitchen"?3.2:id==="exec_office"?3.25:2.64;
  const d=meeting?2.53:game?1.27:gym?1.87:2.12;
  const forward=Math.min(1,spanX/w,spanZ/d), sideways=Math.min(1,spanX/d,spanZ/w);
  return {w,d,scale:Math.max(forward,sideways),turn:sideways>forward?1:0};
}

export function deskGrid(slot:UpgradeSlot,count:number,width:number,garage:boolean) {
  const spanX=slot.width*(width-1.4)/100,spanZ=slot.height*(width*.72-1.4)/100;
  const cols=garage ? count<=4?2:3 : Math.min(count,Math.ceil(Math.sqrt(count*spanX/spanZ)));
  const rows=Math.ceil(count/cols);
  const scale=Math.min(1,spanX/(cols*1.95),spanZ/(rows*2.15));
  return {cols,rows,scale};
}

// Physical desk IDs belong to a studio, even when its occupant changes.
export function corePieces(office:Pick<Office,"size"|"installedUpgrades"|"assignments">, staff:(Pick<Employee,"name"|"role">&{id?:string})[],site:number) {
  const areas=getFurnishingAreas(office.size,office.installedUpgrades);
  const desks=areas.filter(s=>s.type==="workstation");
  const zones=seatPlan(staff,desks,office.assignments);
  const width=widths[office.size],depth=width*.72,garage=office.size==="hacker_den";
  const pieces:Piece[]=[];
  for(const slot of areas) {
    if((slot.site??0)!==site) continue;
    const x=((slot.x+slot.width/2)/100-.5)*(width-1.4);
    const z=((slot.y+slot.height/2)/100-.5)*(depth-1.4);
    if(slot.type==="workstation") {
      const members=zones[desks.indexOf(slot)],count=Math.max(2,members.length);
      const {cols,rows,scale}=deskGrid(slot,count,width,garage);
      for(let i=0;i<count;i++) pieces.push({id:slot.id+"/"+i,kind:"desk",occupantId:members[i]?.id,name:members[i]?.name??"Open desk",
        turn:0,scale,w:1.86*scale,d:1.93*scale,x:x+(i%cols-(cols-1)/2)*1.95*scale,
        z:z-(garage ? .44 : .33)+((Math.floor(i/cols)-(rows-1)/2)*2.15+.35)*scale});
    } else {
      const item=office.installedUpgrades.find(u=>u.slotId===slot.id);
      const upgrade=item && getUpgradeById(item.upgradeId);
      if(!upgrade) continue;
      const {w,d,scale,turn}=equipmentFit(upgrade.id,slot.width*(width-1.4)/100,slot.height*(depth-1.4)/100);
      pieces.push({kind:"equipment",id:slot.id,name:upgrade.name,x,z,w:w*scale,d:d*scale,scale,turn});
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
  const placed=saved.filter(p=>!isCore(p)).map(p=>{
    if(p.kind!=="private" || !p.ownerId) return p;
    // A department transfer or departure releases the office for focus sessions.
    if(!occupants.delete(p.ownerId)) return {...p,ownerId:undefined};
    return p;
  });
  const pending:Piece[]=[];
  for(const item of required) {
    const prior=saved.find(p=>p.id===item.id);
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
  if(!isRoom(p)) return [];
  const half=p.w/2, side=half-.65;
  return [[0,-half,p.w,.1],[-half,0,.1,p.d],[half,0,.1,p.d],
    [-(half-side/2),half,side,.1],[half-side/2,half,side,.1]].map(([x,z,w,d])=>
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
    const d=p.kind==="desk"? .9*scale : p.kind==="board" ? .24 : p.kind==="equipment"?p.d*.45:p.d*.64;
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
    default: return [[-.5,.9],[.5,.9]];
  }
}

export function accessPoints(p:Piece) {
  if (isWall(p)||p.kind==="plant") return [];
  if (p.id==="garage-sofa") return [localPoint(p,.41,-.23)];
  if (isRoom(p)) return [localPoint(p,0,p.d/2+.36), ...roomSeats(p.kind).map(([x,z])=>localPoint(p,x,z))];
  return [localPoint(p,0,p.kind==="desk" ? .49*(p.scale??1):p.d/2-.06)];
}
