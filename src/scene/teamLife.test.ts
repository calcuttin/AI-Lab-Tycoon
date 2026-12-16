import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from "three";
import { expect, it } from "vitest";
import { OfficeObjects } from "./officeObjects";
import { batchOffice, deskZones, OfficeFloor } from "./teamLife";
import { officeLayouts } from "../data/officeLayouts";
import { stageTeam, type Seat } from "./routines";
import { officePaths } from "./officePaths";
import type { Activity } from "../store/teamStories";

it.each(officeLayouts)("keeps exactly one desk for every employee in $name", layout => {
  const workspaces = layout.slots.filter(s => s.type === "workstation").length;
  for (let n = 0; n <= layout.baseCapacity + 8; n++) {
    const staff = Array.from({ length: n }, (_, i) => ({ id: String(i), working: i % 2 === 0 }));
    const desks = deskZones(staff, workspaces).flat();
    expect(desks).toHaveLength(n);
    expect(new Set(desks)).toEqual(new Set(staff));
  }
});

it("routes around a table instead of through its center", () => {
  const room = new Group();
  const table = new Mesh(new BoxGeometry(2, 1, 2), new MeshStandardMaterial());
  room.add(table);
  const route = officePaths(room, 9, 6)(new Vector3(-3,0,0), new Vector3(3,0,0));
  for(const p of route.getSpacedPoints(60)) expect(Math.max(Math.abs(p.x),Math.abs(p.z))).toBeGreaterThan(1);
});

it("moves actual staff between desks and equipment without replacing their models", () => {
  const assets = new OfficeObjects();
  const room = new Group();
  const bar = assets.group(room, 3, -1);
  const seats = new Map<string,Seat>();
  for(const id of ["a","b"])
    seats.set(id,{desk:assets.group(room,-3,id==="a"?-1:1),working:true,standing:false});
  const team = stageTeam(assets,room,15,11,seats,new Map([["room",bar]]));
  const alice = team.actors.get("a")!.group;
  const start = alice.position.clone();
  team.plan([{kind:"coffee",ids:["a","b"],slotId:"room",line:"",title:""}]);
  team.tick(2);
  expect(alice.position.x).toBeGreaterThan(start.x);
  expect(alice.position.x).toBeLessThan(2.4);
  team.tick(8);
  expect(alice.position.x).toBeCloseTo(2.4);
  expect(team.actors.get("b")!.group.position.x).toBeCloseTo(3.6);
  for (const kind of ["game","quiet","gym","nap","kitchen","stock","server","review","welcome","meeting"] as Activity[]) {
    team.plan([{kind,ids:["a"],slotId:"room",line:"",title:""}],true);
    expect(alice.position.x).toBeGreaterThan(1.4);
    room.updateMatrixWorld();
    alice.traverse(part => expect(part.matrixWorld.elements.every(Number.isFinite)).toBe(true));
  }
  team.plan([],true);
  expect(alice.position.equals(start)).toBe(true);
  expect(team.actors.size).toBe(2);
  assets.dispose(room);
});

it("animates batched furniture while preserving area picking at the new position", () => {
  const assets = new OfficeObjects();
  const room = new Group();
  const zone = assets.group(room, 1, 0);
  for (let i = 0; i < 3; i++) assets.box(zone, i, 1, 0, 0.5, 1, 0.5, "#ee4422");
  assets.animate(zone, t => { zone.position.x = 1 + t; });
  const sync = batchOffice(room);
  const batch = room.children.find(child => child instanceof InstancedMesh) as InstancedMesh;
  expect(batch.count).toBe(3);
  assets.tick(4);
  sync();
  const matrix = new Matrix4();
  batch.getMatrixAt(0, matrix);
  expect(new Vector3().setFromMatrixPosition(matrix).x).toBe(5);
  const ray = new Raycaster(new Vector3(5, 1, 2), new Vector3(0, 0, -1));
  ray.layers.enable(1);
  expect(ray.intersectObject(zone)[0].object.parent).toBe(zone);
  assets.dispose(room);
});

it("skips hidden floors, updating animated chairs and picking transforms on return", () => {
  const floor = new OfficeFloor();
  const assets = new OfficeObjects();
  const chair = assets.group(floor,0,0);
  for(let i=0;i<3;i++)assets.box(chair,i,1,0,.5,1,.5,"#ee4422");
  assets.animate(chair,t=>{chair.position.x=t;});
  const sync = batchOffice(floor);
  floor.visible=false;
  assets.tick(5);
  floor.updateMatrixWorld(true);
  expect(chair.matrixWorld.elements[12]).toBe(0);
  floor.visible=true;
  sync();
  floor.updateMatrixWorld(true);
  const matrix = new Matrix4();
  const batch = floor.children.find(n=>n instanceof InstancedMesh) as InstancedMesh;
  batch.getMatrixAt(0,matrix);
  expect(matrix.elements[12]).toBe(5);
  expect(chair.matrixWorld.elements[12]).toBe(5);
  assets.dispose(floor);
});
