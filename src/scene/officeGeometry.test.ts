import { eastTenant, fifthFloor } from "../data/fifthFloor";
import { fifthFloorNeighbors } from "./fifthFloor";
import {expect,it,vi} from "vitest";
import * as THREE from "three";
import {officeLayouts, type OfficeSizeId} from "../data/officeLayouts";
import {officeSites} from "../data/officeSites";
import {officeWidths} from "./architecture";
import {officeWalls} from "./officeWalls";
import {OfficeObjects} from "./officeObjects";
import {buildOfficeDetails} from "./officeEvolution";
import {buildGarage,doorX} from "./garage";
import {commercialBlock,neighborhood} from "./neighborhood";
import {batchOffice} from "./teamLife";
import {siteOrigin,storey} from "./transit";
import {employeeModel} from "./employeeModel";
import {finishes} from "./finishes";

function assets(){
  const o=new OfficeObjects();
  vi.spyOn(o,"texture").mockImplementation(()=>new THREE.CanvasTexture(document.createElement("canvas")));
  return o;
}
function office(size:OfficeSizeId){
  return {size,site:officeSites(size)[0],employees:[],upgrades:[],launches:0,rounds:0,wins:0,stake:100,night:true};
}
function checkGlazing(root:THREE.Group,count:number){
  root.updateMatrixWorld(true);
  const panes=root.getObjectsByProperty("name","Window glass") as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[];
  expect(panes).toHaveLength(count);
  for(const pane of panes){
    expect(pane.material.transparent).toBe(true);
    expect(pane.material.depthWrite).toBe(false);
    expect(pane.material.map).toBeNull();
    expect(pane.castShadow).toBe(false);
    pane.geometry.computeBoundingBox();
    const local=new THREE.Vector3(.32,pane.geometry.boundingBox!.min.y+.95,0);
    // Offset from the mullion and crossbar. Probe through the thickness of
    // the whole reveal from both sides, catching hidden backing surfaces.
    for(const side of [-1,1]){
      const start=pane.localToWorld(local.clone().setZ(side*.185));
      const dir=new THREE.Vector3(0,0,-side).transformDirection(pane.matrixWorld);
      const hits=new THREE.Raycaster(start,dir,0,.37).intersectObject(root);
      expect(hits.map(hit=>hit.object.id)).toEqual([pane.id]);
    }
  }
}
it.each(officeLayouts)("closes all four elevations of $name without baking the near walls into the cutaway",layout=>{
  const o=assets(), room=new THREE.Group(),data=office(layout.id);
  const width=officeWidths[data.size],depth=width*.72;
  if(data.size==="hacker_den")buildGarage(o,room,data).setLift(0);
  buildOfficeDetails(o,room,width,depth,data);
  const {shell}=officeWalls(o,room,data,width,depth);
  expect(shell.visible).toBe(false);
  const windows={hacker_den:0,house:0,small:1,half:1,medium:0,large:4,building:4,campus:4};
  expect(shell.getObjectsByProperty("name","Window glass")).toHaveLength(windows[data.size]);
  const permanent={hacker_den:0,house:0,small:3,half:4,medium:8,large:6,building:4,campus:4};
  batchOffice(room);
  shell.traverse(node=>expect(node.layers.mask).toBe(1));
  shell.visible=true;
  batchOffice(shell);
  checkGlazing(room,windows[data.size]+permanent[data.size]);
  for(const [x,z] of [[1,0],[-1,0],[0,-1],[0,1]]){
    const distance=x?width/2:depth/2;
    const ray=new THREE.Raycaster(new THREE.Vector3(x?0:width*.32,1.84,0),
      new THREE.Vector3(x,0,z),distance-.32,distance+.24);
    ray.layers.enable(1);
    const hits=ray.intersectObject(room,true);
    expect(hits.some(h=>h.object instanceof THREE.Mesh && (!h.object.material.transparent || h.object.name==="Window glass")),[x,z].join(",")).toBe(true);
  }
  const surface=o.box(room,0,-.05,0,width,.1,depth,"#997755");
  const paint=finishes(o);
  paint.shell(room,surface,"","")({walls:{color:"#006666",material:"Matte"}});
  shell.traverse(node=>{
    if(node instanceof THREE.Mesh && node.userData.shellPart==="walls"){
      expect(node.material.color.getHexString()).toBe("006666");
      expect(node.material.transparent).toBe(false);
    }
  });
  paint.dispose();o.dispose(room);
});

it.each(["hacker_den","house"] as const)("keeps %s on the block with a clear floor and driveway",size=>{
  const o=assets(),scene=new THREE.Group(),room=new THREE.Group(),data=office(size);
  const w=officeWidths[size],d=w*.72, garage=size==="hacker_den";
  const bay=garage?doorX:-w/2+2.75;
  if(garage)buildGarage(o,room,data);
  buildOfficeDetails(o,room,w,d,data);
  const windows=room.getObjectsByProperty("name","Street glass");
  expect(windows).toHaveLength(garage?1:2);
  room.updateMatrixWorld();
  for(const pane of windows){
    const origin=pane.localToWorld(new THREE.Vector3(.32,0,.32));
    const direction=new THREE.Vector3(0,0,-1).transformDirection(pane.matrixWorld);
    const hits=new THREE.Raycaster(origin,direction,0,.58).intersectObject(room);
    expect(hits.map(hit=>hit.object)).toEqual([pane]);
  }
  const street=neighborhood(o,scene,d,bay,data.night);
  scene.updateMatrixWorld();
  expect(street.getObjectsByProperty("name","Bungalow").length).toBeGreaterThan(4);
  const driveway=street.getObjectByName("Garage driveway")!;
  expect(driveway.getWorldPosition(new THREE.Vector3()).x).toBeCloseTo(bay);
  const inside=new THREE.Box3(new THREE.Vector3(-w/2,.1,-d/2),new THREE.Vector3(w/2,3,d/2));
  const approach=new THREE.Box3(new THREE.Vector3(bay-2.46,.1,-d/2-6.6),new THREE.Vector3(bay+2.46,2.3,-d/2));
  // Inspect individual component bounds, since the batch spans the entire block.
  street.traverse(node=>{
    if(!(node instanceof THREE.Mesh)||node instanceof THREE.InstancedMesh)return;
    const bounds=new THREE.Box3().setFromObject(node);
    if(inside.intersectsBox(bounds)||approach.intersectsBox(bounds))
      throw Error("Outdoor prop blocking floor or driveway: "+JSON.stringify(bounds));
  });
  o.dispose(scene);o.dispose(room);
});

it.each(["small","half","medium","large","building","campus"] as const)(
  "keeps moving traffic and roadside props off the %s office lot",size=>{
    const o=assets(),scene=new THREE.Group(),depth=officeWidths[size]*.72;
    const street=commercialBlock(o,scene,size,depth,-.42,true)!;
    scene.updateMatrixWorld();
    checkGlazing(street,33);
    const lane=new THREE.Box3(new THREE.Vector3(-65,.08,-3.4),new THREE.Vector3(65,2.4,3.4))
      .translate(street.position);
    expect(lane.max.z).toBeLessThan(-depth/2);
    street.traverse(node=>{
      if(!(node instanceof THREE.Mesh)||node instanceof THREE.InstancedMesh)return;
      if(node.parent?.userData.moving)return;
      const bounds=new THREE.Box3().setFromObject(node,true);
      if(lane.intersectsBox(bounds))throw Error("Stationary object in traffic lane: "+JSON.stringify(bounds));
    });
    const car=street.children.find(node=>node.userData.moving)!;
    const start=car.position.clone();
    o.tick(1);
    expect(car.position.x).not.toBe(start.x);
    expect(car.position.z).toBe(start.z);
    o.dispose(scene);
  });

it("runs a separate East Wing team and moves a visitor through the open lobby doors",()=>{
  const o=assets(),scene=new THREE.Scene();
  const {team,room,lift,shared,shell,tick}=fifthFloorNeighbors(o,scene,false);
  expect(room.name).toBe("Nexus Intelligence");
  expect(eastTenant("Nexus Intelligence")).toBe("Collective Labs");
  expect(shell.visible).toBe(false);
  expect(team.actors.size).toBe(6);
  expect(room.getObjectsByProperty("name","Window glass")).toHaveLength(3);
  expect(shared.position.x).toBe(fifthFloor.center);
  const {east,width,lobbyWidth,doorway}=fifthFloor;
  const visitor=lift.rider.group;
  const actor=team.actors.get("east-staff-0")!.group;
  const meeting=actor.position.clone();
  expect(meeting.x).toBeLessThan(-4);
  let crossed=0,opened=0,coffee=false;
  const position=new THREE.Vector3();
  for(let i=0;i<=144;i++){
    const time=i/4;
    tick(time,[]);
    if(Math.abs(visitor.position.x-lobbyWidth/2)<.41){
      expect(Math.abs(visitor.position.z-doorway)).toBeLessThan(.23);
      expect(lift.eastDoor.position.x).toBeLessThan(-1.5);
      crossed++;
    }
    if(visitor.visible&&Math.abs(visitor.position.z+3.99)<.24){
      expect(lift.panels[1].position.x).toBeGreaterThan(1.27);
      opened++;
    }
    for(const {group} of team.actors.values()){
      group.getWorldPosition(position);
      if(Math.abs(position.x-east)>width/2||Math.abs(position.z)>fifthFloor.depth/2)
        throw Error("East Wing routine left the tenant suite");
      if(position.x-east< -6.2&&position.z>0)coffee=true;
    }
    if(time===9)expect(visitor.position.x).toBeGreaterThan(lobbyWidth/2+2);
    if(time===25)expect(actor.position.distanceTo(meeting)).toBeGreaterThan(3);
  }
  expect(crossed).toBeGreaterThan(1);
  expect(opened).toBeGreaterThan(1);
  expect(coffee).toBe(true);
  const before=visitor.position.clone();
  tick(36,[]);
  expect(visitor.position.equals(before)).toBe(true);
  o.dispose(scene);
});

it("opens the campus entrance only for people at this building on the ground floor",()=>{
  const o=assets(),room=new THREE.Group(),data=office("campus"),w=officeWidths.campus;
  room.position.copy(siteOrigin(data.site!,true,w));
  const {shell,approach,panels}=officeWalls(o,room,data,w,w*.72);
  shell.visible=true;
  batchOffice(shell);
  const trim=shell.children.find(c=>c instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
  const trimBounds=new THREE.Box3().setFromObject(trim);
  expect(trimBounds.min.x).toBeGreaterThan(room.position.x-w/2-1);
  expect(trimBounds.max.x).toBeLessThan(room.position.x+w/2+1);
  const actor=new THREE.Group();
  actor.position.set(room.position.x+.36,storey,w*.36);
  const pane=panels[1].getObjectByName("Sliding door glass") as THREE.Mesh<THREE.PlaneGeometry,THREE.MeshStandardMaterial>;
  expect(pane.material.transparent).toBe(true);
  const start=pane.getWorldPosition(new THREE.Vector3()).x;
  approach([actor]);
  expect(pane.getWorldPosition(new THREE.Vector3()).x).toBe(start);
  actor.position.y=.06;
  approach([actor]);
  expect(start-pane.getWorldPosition(new THREE.Vector3()).x).toBeGreaterThan(1);
  actor.position.x=0;
  approach([actor]);
  expect(pane.getWorldPosition(new THREE.Vector3()).x).toBe(start);
  o.dispose(room);
});

it("retains shaped chair components and individual keycaps after instancing",()=>{
  const o=assets(),room=new THREE.Group();
  const desks=[0,2,4].map(x=>o.desk(room,x,0,0));
  const caps=desks.map(d=>d.group.getObjectByName("Mechanical keycaps") as THREE.Mesh);
  expect(caps[0].geometry).toBe(caps[1].geometry);
  expect(caps[0].geometry.attributes.position.count).toBeGreaterThan(5000);
  const net=desks[0].chair!.getObjectByName("Suspended mesh") as THREE.Mesh;
  expect((net.material as THREE.MeshStandardMaterial).alphaTest).toBeGreaterThan(0);
  const netBounds=new THREE.Box3().setFromObject(net);
  expect(netBounds.max.z-netBounds.min.z).toBeGreaterThan(.1);
  batchOffice(room);
  expect(room.children.some(n=>n instanceof THREE.InstancedMesh && n.geometry===caps[0].geometry)).toBe(true);
  expect(room.children.some(n=>n instanceof THREE.InstancedMesh && n.geometry.type==="RoundedBoxGeometry")).toBe(true);
  o.dispose(room);
});

it("distinguishes skin, cloth, eye and metal responses within a single skinned draw",()=>{
  const o=assets(),room=new THREE.Group();
  const {mesh}=employeeModel(o,room,"kim",2);
  const {position,tailoring}=mesh.geometry.attributes;
  expect(tailoring.count).toBe(position.count);
  expect(tailoring.normalized).toBe(true);
  expect(mesh.geometry.groups).toHaveLength(0);
  const peaks=[0,0,0,0];
  for(let i=0;i<tailoring.count;i++)
    for(let c=0;c<4;c++)peaks[c]=Math.max(peaks[c],tailoring.getComponent(i,c));
  expect(peaks.every(p=>p>.5)).toBe(true);
  o.dispose(room);
});
