import type { Employee, Office } from "../store/gameStore";
import { starterFurniture, corePieces, stationPlan, furnish, type FloorPlans, accessPoints, obstacles, placementError, widths, type Piece, type Point, type Rect } from "./floorPlan";
import { officeSites } from "./officeSites";
import type { OfficeSizeId } from "./officeLayouts";

// Grid coordinates are local metres on a single floor, including in a tower.
export function walkGrid(width:number,depth:number,solids:Rect[]=[]) {
  const unit=.2;
  const cols=Math.floor((width-.48)/unit),rows=Math.floor((depth-.48)/unit);
  const ox=(cols-1)/2,oz=(rows-1)/2;
  const column=(x:number)=>Math.round(x/unit+ox);
  const row=(z:number)=>Math.round(z/unit+oz);
  const point=(key:number)=>({x:(key%cols-ox)*unit,z:(Math.floor(key/cols)-oz)*unit});
  const cell=({x,z}:Point)=>Math.max(0,Math.min(rows-1,row(z)))*cols+Math.max(0,Math.min(cols-1,column(x)));
  const blocked=new Uint8Array(cols*rows);
  for(const r of solids) {
    const sx=r.w/2+.19, sz=r.d/2+.19;
    for(let j=Math.max(0,Math.ceil((r.z-sz)/unit+oz));j<=Math.min(rows-1,Math.floor((r.z+sz)/unit+oz));j++)
      for(let i=Math.max(0,Math.ceil((r.x-sx)/unit+ox));i<=Math.min(cols-1,Math.floor((r.x+sx)/unit+ox));i++)
        blocked[j*cols+i]=1;
  }
  const steps=[-1,1,cols,-cols,cols-1,cols+1,-cols-1,-cols+1];
  function allowed(here:number,next:number) {
    const dx=next%cols-here%cols;
    return next>=0 && next<blocked.length && !blocked[next] && Math.abs(dx)<=1 &&
      (!dx || !blocked[here+dx] && !blocked[next-dx]);
  }
  function nearest(p:Point,accept:(key:number)=>boolean) {
    const key=cell(p);
    if(accept(key)) return key;
    let best=-1,distance=Infinity;
    for(let i=0;i<blocked.length;i++) {
      if(!accept(i)) continue;
      const q=point(i), delta=(p.x-q.x)**2+(p.z-q.z)**2;
      if(delta<distance) { best=i; distance=delta; }
    }
    return best;
  }
  const exit=cell({x:0,z:depth/2-.5});
  const queue=[exit],parent=new Int32Array(blocked.length).fill(-1);
  parent[exit]=exit;
  for(let i=0;i<queue.length;i++) {
    const key=queue[i];
    for(const step of steps) {
      const next=key+step;
      if(parent[next]===-1 && allowed(key,next)) {parent[next]=key;queue.push(next);}
    }
  }
  const reachable=(p:Point)=>nearest(p,k=>parent[k]>=0);
  function path(p:Point) {
    const points=[p];
    let here=reachable(p);
    const q=point(here);
    if(Math.hypot(q.x-p.x,q.z-p.z)>.32) return [];
    while(here!==exit) {points.push(point(here));here=parent[here];}
    points.push(point(exit));
    return points;
  }
  return {blocked,allowed,reachable,path,steps,point,column,row,cols,rows,unit,ox,oz};
}

export function inspectPlan(size:OfficeSizeId,items:Piece[]) {
  const width=widths[size],grid=walkGrid(width,width*.72,obstacles(size,items));
  for(const piece of items) {
    const error=placementError(size,piece,items);
    if(error) return {error,id:piece.id,grid};
    if(accessPoints(piece).some(p=>!grid.path(p).length))
      return {error:"Leave a clear route to "+piece.name+".",id:piece.id,grid};
  }
  return {error:"",id:"",grid};
}

// Layout only depends on the roster order and roles, not daily morale or pay.
const layouts = new WeakMap<Office,{key:string;plans:FloorPlans}>();
export function activePlans(office:Office,staff:Employee[]):FloorPlans | undefined {
  if(!office.floorPlans) return;
  const key=JSON.stringify(staff.map(e=>[e.id,e.name,e.role]));
  const cached=layouts.get(office);
  if(cached?.key===key) return cached.plans;
  const plans:FloorPlans={};
  const seats=stationPlan(office,staff);
  for(const [floor,saved] of Object.entries(office.floorPlans)) {
    const items=furnish(office.size,corePieces(office,staff,+floor,seats),saved);
    if(!inspectPlan(office.size,items).error) plans[+floor]=items;
  }
  layouts.set(office,{key,plans});
  return plans;
}

// Render, animate and edit the same floor, including leases with no saved edits.
type Lease = Parameters<typeof corePieces>[0];
type Residents = Parameters<typeof corePieces>[1];
export function furnishedFloor(office:Lease,staff:Residents,site:number,reset=false) {
  const saved=reset?undefined:office.floorPlans?.[site];
  const required=corePieces(reset?{...office,floorPlans:undefined}:office,staff,site);
  return furnish(office.size,required,saved??starterFurniture(office.size,site));
}

export function leasePlans(office:Lease,staff:Residents,custom?:FloorPlans) {
  const ids=officeSites(office.size).map(site=>site.id);
  const plans:FloorPlans={};
  // Unedited floors must honor private offices on other floors or a tenant
  // could receive two separate workstations after a department move.
  const lease={...office,floorPlans:custom};
  const seats=stationPlan(lease,staff);
  for(const id of ids.length?ids:[0]){
    plans[id]=custom?.[id]??furnish(lease.size,corePieces(lease,staff,id,seats), starterFurniture(lease.size,id));
  }
  return plans;
}

const live = new WeakMap<Office,{key:string;plans:FloorPlans}>();
export function livePlans(office:Office,staff:Employee[]) {
  const key=JSON.stringify(staff.map(e=>[e.id,e.name,e.role]));
  const cached=live.get(office);
  if(cached?.key===key)return cached.plans;
  const plans=leasePlans(office,staff,activePlans(office,staff));
  live.set(office,{key,plans});
  return plans;
}
