import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";
import { finishes } from "./finishes";
import { buildGarage } from "./garage";
import { OfficeObjects } from "./officeObjects";
import { pantry } from "./amenities";
import { batchOffice } from "./teamLife";
import { dressDesk } from "./workspaces";

function studio(){
  const o=new OfficeObjects(),room=new THREE.Group();
  vi.spyOn(o,"texture").mockImplementation(()=>new THREE.CanvasTexture(document.createElement("canvas")));
  vi.spyOn(THREE.TextureLoader.prototype,"loadAsync").mockRejectedValue(new Error("offline"));
  return {o,room};
}
afterEach(()=>vi.restoreAllMocks());

it.each([
  ["basic_desks",false,false],["dev_workstations",true,false],
  ["standing_desks",true,true],["pod_workstations",false,false],
] as const)("keeps %s usable and aligned with the employee rig",async(kind,dual,standing)=>{
  const {o,room}=studio();
  const {group,chair}=o.desk(room,0,0,0,dual,standing);
  dressDesk(o,group,kind,0,3,true);
  await o.whenFurnitureReady();
  room.updateMatrixWorld(true);
  const bounds=(name:string)=>new THREE.Box3().setFromObject(group.getObjectByName(name)!,true);
  const top=bounds("Desktop");
  expect(top.max.y).toBeCloseTo(standing?1.16:.86,5);
  expect(bounds("Mechanical keycaps").max.y).toBeCloseTo(top.max.y+.04,5);
  expect(bounds("Wireless mouse").min.y).toBeCloseTo(top.max.y+.006,5);
  expect(group.getObjectsByProperty("name","Monitor glass")).toHaveLength(dual?2:1);
  expect(!!group.getObjectByName("Twin monitor arm")).toBe(dual);
  expect(!!group.getObjectByName("Open laptop")).toBe(kind==="basic_desks");
  expect(!!chair).toBe(!standing);
  if(kind==="pod_workstations"){
    expect(bounds("Pod glass").max.x).toBeLessThan(-.32);
    expect(group.getObjectByName("Rolling pedestal")).toBeUndefined();
  }else{
    const cart=bounds("Rolling pedestal");
    expect(cart.max.x).toBeLessThan(.723-(standing?.113:.054)/2);
    expect(cart.max.y).toBeLessThan(top.min.y);
    expect(cart.min.x).toBeGreaterThan(.3);
  }
  expect(bounds("Suspended computer").max.x).toBeLessThan(-.33);
  expect(bounds("Suspended computer").min.y).toBeGreaterThan(.035);
  o.dispose(room);
});

it("shares the wood, keycaps and screens but repaints only the selected worktop",()=>{
  const {o,room}=studio();
  const a=o.desk(room,0,0,0),b=o.desk(room,2,0,0);
  type Surface=THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  const top=a.group.getObjectByName("Desktop") as Surface;
  const other=b.group.getObjectByName("Desktop") as Surface;
  const original=top.material;
  for(const name of ["Desktop","Mechanical keycaps","Monitor glass"]){
    const left=a.group.getObjectByName(name) as Surface,right=b.group.getObjectByName(name) as Surface;
    expect(left.geometry).toBe(right.geometry);
    expect(left.material).toBe(right.material);
  }
  original.normalMap=new THREE.Texture();
  const palette=finishes(o);
  const paint=palette.piece(a.group,{id:"desk",kind:"desk",x:0,z:0,w:2,d:2,turn:0,name:"Desk"});
  paint({body:{material:"Matte",color:"#667788"}});
  expect(top.material.normalMap).toBeNull();
  expect(top.material.color.getHexString()).toBe("667788");
  expect(other.material).toBe(original);
  expect(other.material.normalMap).toBeTruthy();
  paint({});
  expect(top.material).toBe(original);
  palette.dispose();o.dispose(room);
});

it("instances the garage chairs without absorbing the doors or losing chair motion",()=>{
  const {o,room}=studio();
  const {door}=buildGarage(o,room,{size:"hacker_den",night:false,upgrades:[],employees:[],
    launches:0,wins:0,rounds:0,stake:100});
  room.updateMatrixWorld(true);
  const lead=room.getObjectByName("Workbench extension")!;
  const bounds=new THREE.Box3().setFromObject(lead,true);
  expect(bounds.min.y).toBeGreaterThan(.035);
  expect(bounds.max.x).toBeLessThan(-5);
  const zone=o.group(room,1,0);
  const {chair}=o.desk(zone,0,0,0);
  const sync=batchOffice(room,[zone]);
  door.traverse(node=>expect(node.layers.mask).toBe(1));
  const spoke=chair!.getObjectByName("Caster spoke") as THREE.Mesh;
  const batch=room.children.find(node=>node instanceof THREE.InstancedMesh&&node.geometry===spoke.geometry) as THREE.InstancedMesh;
  const matrix=new THREE.Matrix4();
  batch.getMatrixAt(0,matrix);
  const oldZ=matrix.elements[14];
  chair!.position.z+=.28;
  sync();batch.getMatrixAt(0,matrix);
  expect(matrix.elements[14]-oldZ).toBeCloseTo(.28);
  o.dispose(room);
});

it("keeps repeated screens lit while batching hand-shaped cabinet pulls at their true size",()=>{
  const {o,room}=studio();
  for(let i=0;i<3;i++){
    o.desk(room,i*2,0,0);
    const kitchen=o.group(room,i*4,4);
    pantry(o,kitchen,kitchen,true,3,false);
  }
  const pull=o.geometry("pantry-cup-pull",()=>{throw new Error("Missing drawer handles");});
  const lcd=room.getObjectByName("Monitor glass") as THREE.Mesh;
  batchOffice(room);
  const instances=room.children.filter(node=>node instanceof THREE.InstancedMesh);
  const panels=instances.find(node=>node.geometry===lcd.geometry);
  expect(panels?.material).toBe(lcd.material);
  expect(panels?.count).toBe(3);
  expect(panels?.castShadow).toBe(false);
  const handles=instances.find(node=>node.geometry===pull);
  expect(handles?.count).toBe(6);
  const transform=new THREE.Matrix4();
  handles!.getMatrixAt(0,transform);
  const box=new THREE.Box3().setFromBufferAttribute(pull.getAttribute("position") as THREE.BufferAttribute);
  expect(box.applyMatrix4(transform).getSize(new THREE.Vector3()).x).toBeCloseTo(.126);
  o.dispose(room);
});

it("cuts through the counter so the faucet reaches the bowl",()=>{
  const {o,room}=studio();
  pantry(o,room,room,true,3,false);
  room.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(.43,1.04,.065),new THREE.Vector3(0,-1,0));
  const [hit]=ray.intersectObject(room);
  expect(hit.object.name).toBe("Recessed steel sink");
  expect(hit.point.y).toBeLessThan(.85);
  const stream=room.getObjectByName("Faucet stream")!;
  room.userData.rinsing=true;
  o.tick(.5);
  expect(stream.visible).toBe(true);
  expect(Math.abs(new THREE.Box3().setFromObject(stream).min.y-hit.point.y)).toBeLessThan(.01);
  room.userData.rinsing=false;
  o.tick(.75);
  expect(stream.visible).toBe(false);
  o.dispose(room);
});
