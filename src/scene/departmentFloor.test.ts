import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { accessPoints, angle, fixture, furnishingBay, obstacles, widths, type Rect } from "../data/floorPlan";
import { getLayoutById, type InstalledUpgrade } from "../data/officeLayouts";
import { facilitiesFor } from "../data/officeSites";
import { furnishedFloor, leasePlans, walkGrid } from "../data/walkGrid";
import type { Employee } from "../store/gameStore";
import { facilityLevel, zoneOffer } from "../store/facilities";
import { scheduleOffice } from "../store/teamStories";
import { computeRoom, departmentBay } from "./departmentFloor";
import { OfficeObjects } from "./officeObjects";
import { batchOffice } from "./teamLife";
import { stageTeam } from "./routines";

function assets(){
  const o=new OfficeObjects();
  vi.spyOn(o,"texture").mockImplementation(()=>new THREE.CanvasTexture(document.createElement("canvas")));
  return o;
}
const sizes=["large","building","campus"] as const;
const staff: Employee[]=Array.from({length:24},(_,i)=>({
  id:"tech"+i,name:"Name "+i,role:"engineer",salary:5300,traits:[],morale:81,
  skills:{development:5,management:2,research:4,creativity:3},
}));
const members=Object.fromEntries(staff.map((e,i)=>[e.id,i===0?"it" as const:"engineering" as const]));

it.each(sizes)("keeps all five %s compute tiers within their suite and maintains paths to every desk",size=>{
  const facility=facilitiesFor(size).find(f=>f.area==="compute")!;
  const site=facility.site;
  expect(site).toBe(size==="campus"?10:7);
  let installedUpgrades:InstalledUpgrade[]=[];
  let previous=0;
  for(let stage=1;stage<=5;stage++){
    installedUpgrades=zoneOffer({size,installedUpgrades},facility).installedUpgrades;
    expect(facilityLevel(size,site,installedUpgrades)).toBe(stage);
    const lease={size,installedUpgrades,organization:{members}};
    const plan=furnishedFloor(lease,staff,site);
    const p=plan.find(piece=>piece.upgradeId?.startsWith("server_"))!;
    const o=assets(),g=new THREE.Group();
    const solids=obstacles(size,plan);
    expect(computeRoom(o,g,p,stage,solids)).toBe(true);
    const grid=walkGrid(widths[size],widths[size]*.72,solids);
    for(const point of plan.flatMap(accessPoints))expect(grid.path(point).length).toBeGreaterThan(0);
    const box=new THREE.Box3().setFromObject(g);
    expect(box.max.x).toBeLessThan(p.w/2-.06);
    expect(box.min.x).toBeGreaterThan(-p.w/2+.06);
    expect(box.max.z).toBeLessThan(p.d/2-.12);
    expect(box.max.y).toBeLessThan(2.5);
    expect(g.getObjectsByProperty("name","GPU cabinet").length).toBe(stage>=4?4:0);
    expect(!!g.getObjectByName("Coolant manifold")).toBe(stage===5);
    let count=0;
    g.traverse(mesh=>{if(mesh instanceof THREE.Mesh)count++;});
    expect(count).toBeGreaterThan(previous);
    previous=count;
    expect(computeRoom(o,new THREE.Group(),{...p,w:3.68},stage,[])).toBe(false);
    o.dispose(g);
  }
});

it.each(sizes)("keeps each %s exhibit in a free bay and respects custom furniture",size=>{
  const o=assets(),root=new THREE.Group();
  for(const facility of facilitiesFor(size)){
    const items=furnishedFloor({size,installedUpgrades:[]},staff,facility.site);
    const solids:Rect[]=obstacles(size,items);
    let count=0;
    for(const slot of getLayoutById(size)!.slots.filter(s=>s.site===facility.site && s.type!=="workstation")){
      const {x,z,spanX,spanZ}=furnishingBay(size,slot);
      const zone=o.group(root,x,z);
      if(!departmentBay(o,zone,size,slot,facility,items,solids))continue;
      count++;
      const box=new THREE.Box3().setFromObject(zone);
      expect(box.min.x).toBeGreaterThan(x-spanX/2);
      expect(box.max.x).toBeLessThan(x+spanX/2);
      expect(box.min.z).toBeGreaterThan(z-spanZ/2);
      expect(box.max.z).toBeLessThan(z+spanZ/2);
      expect(departmentBay(o,zone,size,slot,facility,[fixture("plant","mine",x,z)],[])).toBe(false);
    }
    expect(count).toBe(1);
    const grid=walkGrid(widths[size],widths[size]*.72,solids);
    for(const point of items.flatMap(accessPoints))expect(grid.path(point).length).toBeGreaterThan(0);
  }
  o.dispose(root);
});

it("lets a solo IT technician inspect the rotated bank and signals active service without double booking",()=>{
  const size="building",site=7;
  const office={size:"building" as const,installedUpgrades:[{slotId:"data_center",upgradeId:"server_room",level:3}],organization:{members}};
  const plans=leasePlans(office,staff);
  const moments=scheduleOffice(staff,office,plans,12);
  const ids=moments.flatMap(m=>m.ids);
  expect(ids.length).toBe(new Set(ids).size);
  const check=moments.find(m=>m.slotId==="data_center")!;
  expect(check.ids).toEqual(["tech0"]);
  expect(check.kind).toBe("server");
  const absent=staff.map((e,i)=>i?e:{...e,career:{leaveUntil:30}});
  expect(scheduleOffice(absent,office,plans,12).some(m=>m.ids.includes("tech0"))).toBe(false);
  const o=assets(),room=new THREE.Group();
  const p=plans[site].find(piece=>piece.id==="data_center")!;
  const rack=o.group(room,p.x,p.z,angle(p));
  room.userData.solids=obstacles(size,plans[site]);
  computeRoom(o,rack,p,5,room.userData.solids);
  const key=check.ids[0];
  const desks=new Map([[key,{desk:o.group(room,-3,-4),standing:false,working:true}]]);
  const team=stageTeam(o,room,widths[size],widths[size]*.72,desks,new Map([[p.id,rack]]));
  const sync=batchOffice(room);
  const light=rack.getObjectByName("Service indicator") as THREE.Mesh;
  const normal=light.material;
  team.plan([check],true);
  o.tick(1);sync();
  expect(light.material===normal).toBe(false);
  const tech=team.actors.get(key)!.group.position;
  const stop=accessPoints(p)[0];
  expect(tech.x).toBeCloseTo(stop.x);
  expect(tech.z).toBeCloseTo(stop.z);
  team.plan([],true);
  o.tick(2);sync();
  expect(light.material===normal).toBe(true);
  o.dispose(room);
});
