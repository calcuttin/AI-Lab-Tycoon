import { Box3, CanvasTexture, Group, Mesh, Vector3 } from "three";
import { expect, it, vi } from "vitest";
import { purposes } from "../store/teamStories";
import { accessPoints, corePieces, equipmentFit, furnishingBay, furnish, placementError } from "../data/floorPlan";
import { getUpgradesForSlot, officeLayouts, upgradeOptions } from "../data/officeLayouts";
import { inspectPlan } from "../data/walkGrid";
import { officeStyles } from "../data/officeStyles";
import { OfficeObjects } from "./officeObjects";
import { batchOffice } from "./teamLife";
import { stageTeam } from "./routines";
import { installEquipment } from "./installedEquipment";
import { finishes } from "./finishes";

it.each(officeLayouts)("keeps $name equipment out of the other bays, built-ins and aisles", layout=>{
  const size=layout.id;
  const staff=Array.from({length:layout.baseCapacity},(_,i)=>({name:"Colleague "+i,role:"designer" as const}));
  const slots=layout.slots.filter(s=>s.type!=="workstation");
  for(const slot of slots) {
    for(const upgrade of getUpgradesForSlot(slot.type,size)) {
      const installedUpgrades = slots.map(s=>({
        slotId:s.id,level:1,upgradeId:s===slot?upgrade.id:getUpgradesForSlot(s.type,size)[0].id,
      }));
      const pieces=corePieces({size,installedUpgrades},staff,slot.site??0);
      const piece=pieces.find(p=>p.id===slot.id)!;
      expect(placementError(size,piece,pieces),slot.id+" "+upgrade.id).toBe("");
      expect(inspectPlan(size,furnish(size,pieces)).error,slot.id+" "+upgrade.id).toBe("");
    }
  }
});

it.each(upgradeOptions.filter(u=>u.slotType!=="workstation"))("grounds $id at both ends of its progression",upgrade=>{
  const o=new OfficeObjects();
  vi.spyOn(o,"texture").mockImplementation(()=>new CanvasTexture(document.createElement("canvas")));
  for(const width of [3.4,7]) {
    let previous=0;
    for(let level=1;level<=upgrade.maxLevel;level++) {
      const fit=equipmentFit(upgrade.id,width,3.1);
      const group=new Group();
      installEquipment(o,group,"campus",upgrade.id,level,officeStyles.campus.trim,true,fit.w);
      group.updateMatrixWorld(true);
      const bounds=new Box3();
      let parts=0;
      group.traverse(mesh=>{
        if(!(mesh instanceof Mesh) || !mesh.castShadow) return;
        parts++;
        bounds.union(new Box3().setFromObject(mesh));
      });
      expect(bounds.min.y).toBeCloseTo(.035,1);
      const span=bounds.getSize(new Vector3());
      expect(span.x).toBeLessThanOrEqual(fit.w+.1);
      expect(span.z).toBeLessThanOrEqual(fit.d+.1);
      expect(parts).toBeGreaterThan(previous);
      previous=parts;
      o.dispose(group);
    }
  }
});

it("places a runner on the belt of a rotated gym, clear of the weights",()=>{
  const o=new OfficeObjects();
  vi.spyOn(o,"texture").mockImplementation(()=>new CanvasTexture(document.createElement("canvas")));
  const room=new Group();
  const gym=o.group(room,3,-1,-Math.PI/2);
  gym.scale.setScalar(.8);
  installEquipment(o,gym,"medium","full_gym",2,"#446644",false,2.3);
  const desk=o.group(room,-3,1);
  const team=stageTeam(o,room,18,12,new Map([["a",{desk,working:true,standing:false}]]),new Map([["gym",gym]]));
  team.plan([{kind:"gym",ids:["a"],slotId:"gym",title:"",line:""}],true);
  const runner=gym.worldToLocal(team.actors.get("a")!.group.position.clone());
  expect(runner.x).toBeCloseTo(-.47);
  expect(runner.z).toBeCloseTo(.19);
  o.dispose(room);
});

it("preserves a previously placed compact rack when the default mail room expands",()=>{
  const slot=officeLayouts.find(l=>l.id==="building")!.slots.find(s=>s.id==="mail")!;
  const {spanX,spanZ}=furnishingBay("building",slot);
  const prior={id:"mail",kind:"equipment" as const,name:"Rack",x:3,z:1,w:1.75,d:2.12,scale:1,turn:1};
  expect(equipmentFit("storage_closet",spanX,spanZ).w).toBeGreaterThan(5);
  expect(equipmentFit("storage_closet",spanX,spanZ,undefined,prior)).toEqual({w:1.75,d:2.12,scale:1,turn:1});
});

it.each([1,2,3])("fits the level %i coffee bench in the garage with a clear serving aisle", level=>{
  const o=new OfficeObjects(), room=new Group();
  const slot=officeLayouts.find(l=>l.id==="hacker_den")!.slots.find(s=>s.id==="corner_1")!;
  const {spanX,spanZ}=furnishingBay("hacker_den",slot);
  const fit=equipmentFit("coffee_corner",spanX,spanZ);
  const bench=o.group(room,0,0);
  bench.scale.setScalar(fit.scale);
  installEquipment(o,bench,"hacker_den","coffee_corner",level,"#615242",true,fit.w);
  // Floor contact shadows and airborne steam do not obstruct employees.
  const bounds=new Box3();
  bench.updateMatrixWorld(true);
  bench.traverse(mesh=>{
    if(mesh instanceof Mesh && mesh.castShadow) bounds.union(new Box3().setFromObject(mesh));
  });
  expect(bounds.min.y).toBeCloseTo(.035,2);
  expect(bounds.max.y).toBeLessThan(2.65);
  expect(Math.max(-bounds.min.x,bounds.max.x)).toBeLessThanOrEqual(spanX/2);
  expect(bounds.min.z).toBeGreaterThan(-spanZ/2);
  expect(bounds.max.z).toBeLessThan(.82*fit.scale-.25);
  const vapor=bench.getObjectByName("Coffee vapor") as Mesh;
  const drip=bench.getObjectByName("Coffee drip") as Mesh;
  const before=vapor.position.clone(), height=drip.position.y;
  o.tick(.3);
  expect(vapor.position.y).toBeGreaterThan(before.y);
  expect(vapor.castShadow).toBe(false);
  expect(drip.position.y).toBeLessThan(height);
  o.dispose(room);
});

it("allows restaining the bench without repainting the brewer, then restores the wood grain",()=>{
  const o=new OfficeObjects(), area=new Group();
  installEquipment(o,area,"hacker_den","coffee_corner",1,"#615242",false,2.64);
  const palette=finishes(o);
  const paint=palette.piece(area,{id:"corner_1",kind:"equipment",name:"Coffee",turn:0,x:0,z:0,w:2.64,d:2.12});
  const top=area.getObjectByName("Coffee worktop") as Mesh;
  const maker=area.getObjectByName("Drip brewer")!.children[0] as Mesh;
  const wood=top.material, finish=maker.material;
  paint({detail:{material:"Matte",color:"#374352"}});
  expect(top.material).not.toBe(wood);
  expect(maker.material).toBe(finish);
  paint();
  expect(top.material).toBe(wood);
  palette.dispose();
  o.dispose(area);
});

it.each(Object.entries(purposes))("uses %s after a rotated installation and releases it on departure",(id,kind)=>{
  const o=new OfficeObjects(), room=new Group();
  vi.spyOn(o,"texture").mockImplementation(()=>new CanvasTexture(document.createElement("canvas")));
  const bay=o.group(room,2,-1,-Math.PI/2);
  bay.scale.setScalar(.83);
  installEquipment(o,bay,"campus",id,2,"#517652",false,5.9);
  const ids=id==="conference_room"?["a","b","c","d"]:["meeting","game"].includes(kind)?["a","b"]:["a"];
  const desks=new Map(ids.map((person,i)=>[person,{desk:o.group(room,-4+i*2,2),working:true,standing:false}]));
  const team=stageTeam(o,room,18,12,desks,new Map([["bay",bay]]));
  const sync=batchOffice(room);
  const at=(t:number)=>{
    team.tick(t);
    o.tick(t);
    sync();
  };
  const display=bay.getObjectByName("Presentation") ?? bay.getObjectByName("Faucet stream");
  const paddles=bay.getObjectByName("Resting paddles");
  const pedal=bay.getObjectByName("Cycle pedal");
  const belt=bay.getObjectByName("Belt seam");
  at(0);
  const foot=pedal?.getWorldPosition(new Vector3());
  const seam=belt?.position.z;
  expect(bay.userData.inUse).toBe(false);
  team.plan([{kind,slotId:"bay",ids,title:"",line:"",teamMeeting:id==="conference_room"}],true);
  at(.31);
  expect(bay.userData.inUse).toBe(true);
  if(id==="nap_corner"){
    const actor=team.actors.get("a")!;
    for(const side of [".L",".R"]){
      const ankle=actor.mesh.skeleton.getBoneByName("foot"+side)!.getWorldPosition(new Vector3());
      // Above the woven rug and within a shoe's height of its surface.
      const height=bay.worldToLocal(ankle).y-(.035/.83+.04);
      expect(height).toBeGreaterThan(.05);
      expect(height).toBeLessThan(.13);
    }
  }
  if(id==="conference_room"||id==="full_kitchen")expect(display?.visible).toBe(true);
  if(id==="game_corner")expect(paddles?.visible).toBe(false);
  if(id==="gym_corner")expect(pedal!.getWorldPosition(new Vector3()).distanceTo(foot!)).toBeGreaterThan(.1);
  if(id==="full_gym")expect(belt!.position.z).not.toBe(seam);
  if(["welcome","review","game","meeting"].includes(kind)){
    const stops=accessPoints({kind:"equipment",id:"bay",upgradeId:id,name:id,x:2,z:-1,turn:1,w:5.9*.83,d:2.92*.83,scale:.83});
    expect(stops).toHaveLength(ids.length);
    ids.forEach((person,i)=>{
      const position=team.actors.get(person)!.group.position;
      expect(position.x).toBeCloseTo(stops[i].x);
      expect(position.z).toBeCloseTo(stops[i].z);
    });
  }
  team.plan([],true);
  at(.63);
  expect(bay.userData.inUse).toBe(false);
  if(display)expect(display.visible).toBe(false);
  if(paddles)expect(paddles.visible).toBe(true);
  if(belt)expect(belt.position.z).toBe(seam);
  if(pedal)expect(pedal.getWorldPosition(new Vector3()).distanceTo(foot!)).toBeLessThan(.001);
  o.dispose(room);
});
