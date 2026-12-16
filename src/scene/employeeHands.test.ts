import { Box3, CanvasTexture, Group, Matrix4, Mesh, Vector3 } from "three";
import { expect, it, vi } from "vitest";
import { OfficeObjects } from "./officeObjects";
import { installEquipment } from "./installedEquipment";
import { stageTeam } from "./routines";

function fixture(){
  const room=new Group();
  const o=new OfficeObjects();
  vi.spyOn(o,"texture").mockImplementation(()=>new CanvasTexture(document.createElement("canvas")));
  return {room,o};
}

it.each([false,true])("presses and releases the actual keycaps with both hands (standing=%s)",standing=>{
  const {o,room}=fixture();
  const desk=o.desk(room,1,-2,0,false,standing).group;
  desk.rotation.y=Math.PI/2;
  desk.scale.setScalar(.87);
  const seats=new Map([["worker",{desk,working:true,standing,portrait:standing?2:1}]]);
  const team=stageTeam(o,room,18,12,seats,new Map());
  const {mesh}=team.actors.get("worker")!;
  const keyboard=desk.getObjectByName("Mechanical keycaps") as Mesh;
  keyboard.geometry.computeBoundingBox();
  const bounds=keyboard.geometry.boundingBox!;
  const {skinIndex}=mesh.geometry.attributes;
  // Measure the skinned pad against the rotated keyboard, not the finger joint.
  const tips=new Map<string,number[]>();
  for(let i=0;i<skinIndex.count;i++){
    const name=mesh.skeleton.bones[skinIndex.getX(i)].name;
    if(!name.startsWith("tip"))continue;
    if(!tips.has(name))tips.set(name,[]);
    tips.get(name)!.push(i);
  }
  const matrix=new Matrix4(), point=new Vector3(), pad=new Vector3();
  const min=new Map<string,number>(),max=new Map<string,number>();
  let simultaneous=0;
  for(let f=0;f<300;f++){
    team.tick(f/30);
    room.updateMatrixWorld();
    matrix.copy(keyboard.matrixWorld).invert().multiply(mesh.matrixWorld);
    let down=0;
    for(const [name,vertices] of tips){
      pad.y=Infinity;
      for(const vertex of vertices){
        mesh.getVertexPosition(vertex,point).applyMatrix4(matrix);
        if(point.y<pad.y)pad.copy(point);
      }
      const gap=pad.y-bounds.max.y;
      min.set(name,Math.min(min.get(name)??Infinity,gap));
      max.set(name,Math.max(max.get(name)??-Infinity,gap));
      if(gap<.004){
        down++;
        expect(pad.x).toBeGreaterThan(bounds.min.x);
        expect(pad.x).toBeLessThan(bounds.max.x);
        expect(pad.z).toBeGreaterThan(bounds.min.z);
        expect(pad.z).toBeLessThan(bounds.max.z);
      }
    }
    simultaneous=Math.max(simultaneous,down);
  }
  expect(tips.size).toBe(8);
  for(const name of tips.keys()){
    expect(min.get(name)!,name).toBeGreaterThan(-.003);
    expect(min.get(name)!,name).toBeLessThan(.004);
    expect(max.get(name)!,name).toBeGreaterThan(.009);
  }
  expect(simultaneous).toBe(1);
  o.dispose(room);
});

it.each([1,2])("picks up each mug from the Coffee Corner and holds it through a sip (party of %i)",count=>{
  const {o,room}=fixture();
  const station=o.group(room,2,-1,-Math.PI/2);
  station.scale.setScalar(.83);
  installEquipment(o,station,"hacker_den","coffee_corner",2,"#615242",false,2.64);
  const ids=["study-1","study-2"].slice(0,count);
  const seats=new Map(ids.map((id,i)=>[id,{desk:o.group(room,-4+i*2,2),standing:false,working:true,portrait:i+1}]));
  const team=stageTeam(o,room,18,12,seats,new Map([["bay",station]]));
  const parked=station.getObjectsByProperty("name","Counter mug");
  expect(parked).toHaveLength(2);
  expect(parked.every(m=>m.visible)).toBe(true);
  team.plan([{kind:"coffee",ids,slotId:"bay",title:"",line:""}],true);
  room.updateMatrixWorld();
  const worktop=new Box3().setFromObject(station.getObjectByName("Coffee worktop")!);
  const cups=ids.map((id,i)=>{
    const {mesh}=team.actors.get(id)!;
    const cup=mesh.getObjectByName("Employee mug")!;
    // A pair reaches with opposite hands, on their respective sides of the station.
    const side=i===0?".R":".L";
    const hand=mesh.skeleton.getBoneByName("hand"+side)!;
    const finger=mesh.skeleton.getBoneByName("tip2"+side)!;
    const freeFinger=mesh.skeleton.getBoneByName(i===0?"tip2.L":"tip2.R")!;
    const lip=mesh.skeleton.getBoneByName("lip")!;
    const origin=cup.getWorldPosition(new Vector3());
    expect(cup.visible).toBe(true);
    expect(parked[i].visible).toBe(false);
    expect(parked[i].getWorldPosition(new Vector3()).distanceTo(origin)).toBeLessThan(.001);
    expect(new Box3().setFromObject(cup).min.y).toBeCloseTo(worktop.max.y,3);
    expect(worktop.containsPoint(origin.clone().setY(worktop.max.y))).toBe(true);
    expect(Math.abs(finger.rotation.z)).toBeLessThan(.4);
    return {cup,hand,finger,freeFinger,lip,origin,grip:new Vector3(),rimGrip:new Vector3(),
      shift:0,lipGap:Infinity,slip:0,high:0,minCurl:Infinity};
  });
  for(let f=0;f<=450;f++){
    const time=f/30;
    team.tick(time);
    room.updateMatrixWorld();
    for(const c of cups){
      const p=c.cup.getWorldPosition(new Vector3());
      const free=c.freeFinger.getWorldPosition(new Vector3());
      expect(free.y-worktop.max.y).toBeGreaterThan(.005);
      expect(free.y-worktop.max.y).toBeLessThan(.06);
      expect(worktop.containsPoint(free.setY(worktop.max.y))).toBe(true);
      if(time<=.6)c.shift=Math.max(c.shift,c.origin.distanceTo(p));
      if(time>=.7){
        c.high=Math.max(c.high,p.y);
        c.minCurl=Math.min(c.minCurl,Math.abs(c.finger.rotation.z));
        const rim=c.cup.localToWorld(new Vector3(0,.078,-.059));
        c.lipGap=Math.min(c.lipGap,rim.distanceTo(c.lip.getWorldPosition(new Vector3())));
        // The wrist and mug rotate together. Check the center and rim in hand space.
        const local=c.hand.worldToLocal(p),localRim=c.hand.worldToLocal(rim);
        if(f===21){
          c.grip.copy(local);
          c.rimGrip.copy(localRim);
        }else c.slip=Math.max(c.slip,c.grip.distanceTo(local),c.rimGrip.distanceTo(localRim));
      }
    }
  }
  for(const c of cups){
    expect(c.shift).toBeLessThan(.001);
    expect(c.high).toBeGreaterThan(c.origin.y+.25);
    expect(c.minCurl).toBeGreaterThan(.9);
    expect(c.grip.length()).toBeLessThan(.18);
    expect(c.slip).toBeLessThan(.001);
    expect(c.lipGap).toBeLessThan(.008);
  }
  team.plan([]);
  team.tick(16.9);
  for(const c of cups){
    expect(c.cup.visible).toBe(true);
    expect(c.cup.getWorldPosition(new Vector3()).distanceTo(c.origin)).toBeLessThan(.001);
    expect(Math.abs(c.finger.rotation.z)).toBeLessThan(.4);
  }
  team.tick(17.1);
  expect(team.trips.size).toBe(count);
  expect(cups.every(c=>!c.cup.visible)).toBe(true);
  expect(parked.every(m=>m.visible)).toBe(true);
  o.dispose(room);
});
