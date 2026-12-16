import { furnishing, brass, ivory } from "./furnishing";
import { deskAccessories, founderPlate } from "./deskAccessories";
import { carpet, textured } from "./surfaceMaps";
import { workspaceOptions } from "../data/workspace";
import * as THREE from "three";
import type { OfficeSceneData } from "./createOfficeScene";
import type { OfficeObjects } from "./officeObjects";

import { founderId } from "../data/contributors";
import { identitySeed } from "../data/employeeIdentity";

type Staff = OfficeSceneData["employees"];
export function deskZones(staff: Staff, slotCount: number) {
  const zones = Array.from({ length: slotCount }, () => [] as Staff);
  staff.forEach((person, i) => zones[i % slotCount].push(person));
  return zones;
}

// Hash each choice independently so colleagues hired together do not get
// identical desktop kits. A move or a reload keeps a person's belongings.
export function deskKit(id:string){
  const pick=(salt:string,n:number)=>{
    let h=identitySeed(salt+"/"+id);
    h=Math.imul(h^(h>>>16),0x45d9f3b);
    return ((h^(h>>>16))>>>0)%n;
  };
  const colors=["#ae5337","#347980","#8c5065","#615f90","#37634c","#b47d33","#415476"];
  const props=["Journal","Succulent","Prototype","Radio","Camera","Globe","Books","Photo"] as const;
  return {prop:props[pick("kit",props.length)],color:colors[pick("cover",colors.length)],
    mat:colors[pick("mat",colors.length)],notes:pick("notes",4),turn:(pick("turn",17)-8)*.03};
}

export function personalDesk(o:OfficeObjects,desk:THREE.Group,person:Staff[number],standing:boolean,dual:boolean,privateRoom=false) {
  const kit=deskKit(person.id);
  const workspace=person.workspace;
  const y=standing?1.16:.86;
  const prop=workspace?.keepsake??kit.prop;
  const accent=workspace && workspace.office!=="Original" ?
    workspaceOptions.office.find(w=>w.name===workspace.office)!.color : undefined;
  if(workspace?.desk && workspace.desk!=="Original"){
    const top=desk.getObjectByName("Desktop") as THREE.Mesh;
    top.material=o.worktopMaterial(workspaceOptions.desk.find(w=>w.name===workspace.desk)!.color);
  }
  const effects=o.group(desk,0,0);
  effects.name="Personal effects";
  effects.userData.part="keep";
  if(person.id===founderId)founderPlate(o,effects,y,person.name?.trim());
  deskAccessories(o,effects,y,kit,prop,accent??kit.mat,dual && !standing && kit.notes>=2);
  if(accent){
    const rug=o.box(effects,0,privateRoom?.014:.061,.66,privateRoom?2.83:1.53,.014,privateRoom?2.04:1.14,accent);
    rug.material=carpet(o,accent,privateRoom?2.83:1.53,privateRoom?2.04:1.14);
    rug.userData.part="keep";
    if(privateRoom && desk.parent instanceof THREE.Group){
      const room=desk.parent;
      const wall=o.box(room,0,1.085,-1.641,3.24,2.16,.042,accent);
      wall.material=textured(o,"linen",accent,4,3);
      for(const s of [-1,1])o.box(room,s*1.49,1.08,-1.611,.033,2.14,.026,brass);
      furnishing(o,room).lamp(1.26,-1.03);
    }
  }
  if(person.working){
    const light=o.box(effects,.34,y-.044,.423,.095,.012,.011,ivory);
    light.material=o.glow("#92ddba");
  }
}

// Three skips hidden objects during drawing but still walks their whole
// hierarchy for transforms. Refresh a cutaway floor when it reappears.
// Explicit updateWorldMatrix calls (routing and world positions) still work.
export class OfficeFloor extends THREE.Group {
  override updateMatrixWorld(force?: boolean) {
    if (this.visible) super.updateMatrixWorld(force);
  }
}

// Batch the opaque, repeated primitives. The originals remain on the picking
// layer with their parent transforms, so individual slots are still selectable.
export function batchOffice(room: THREE.Group, roots:THREE.Object3D[]=[room]) {
  room.updateWorldMatrix(true,true);
  // Exterior trim is instanced under its own visibility switch. Express
  // instance matrices in that group's local space, including on upper floors.
  const local=room.matrixWorld.clone().invert();
  // Only untouched, whole spheres can be replaced by a scaled unit ball.
  // A partial or deformed sphere may be a recessed handle or a shaped shell.
  function ballShape(g:THREE.BufferGeometry){
    const position=g.getAttribute("position");
    return g instanceof THREE.SphereGeometry && g.parameters.phiLength===2*Math.PI &&
      g.parameters.thetaLength===Math.PI && position instanceof THREE.BufferAttribute && position.version===0;
  }
  const buckets = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[]>();
  for(const root of roots)root.traverse(node => {
    if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)
      || !!node.userData.exterior!==!!room.userData.exterior || node.material.transparent) return;
    const {geometry,material}=node;
    const exact=node.userData.deskSurface;
    if(!exact&&(node.userData.unbatched||material.map||material.emissive.getHex()!==0||!node.castShadow))return;
    const shape=geometry.type==="BoxGeometry"?"box":ballShape(geometry)?"ball":geometry.uuid;
    // Textured desk parts share the exact material and UVs. A repainted
    // top therefore never picks up its neighbor's stain, and live LCD
    // brightness changes still reach every instance.
    const key=exact?[geometry.uuid,material.uuid,node.castShadow,node.receiveShadow].join("/")
      :shape+"/"+material.roughness+"/"+material.metalness;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(node);
  });
  const groups: { batch: THREE.InstancedMesh; moving: { mesh: THREE.Mesh; index: number; scale: THREE.Vector3 }[] }[] = [];
  const motionRoots = new Set<THREE.Object3D>();
  const matrix = new THREE.Matrix4();
  for (const meshes of buckets.values()) {
    if (meshes.length < 3) continue;
    const { geometry, material } = meshes[0];
    const exact=meshes[0].userData.deskSurface;
    const box=!exact&&geometry.type==="BoxGeometry";
    const ball=!exact&&ballShape(geometry);
    const shape = box ? new THREE.BoxGeometry() : ball ? new THREE.SphereGeometry(1, 12, 8) : geometry;
    const mat=exact?material:material.clone();
    if(!exact)mat.color.set("#ffffff");
    const batch = new THREE.InstancedMesh(shape, mat, meshes.length);
    batch.castShadow=meshes[0].castShadow;
    batch.receiveShadow=meshes[0].receiveShadow;
    const moving = [];
    for (const [index, mesh] of meshes.entries()) {
      const scale = new THREE.Vector3(1, 1, 1);
      if (box && mesh.geometry instanceof THREE.BoxGeometry) {
        const { width, height, depth } = mesh.geometry.parameters;
        scale.set(width, height, depth);
      } else if (ball && mesh.geometry instanceof THREE.SphereGeometry) scale.setScalar(mesh.geometry.parameters.radius);
      batch.setMatrixAt(index, matrix.multiplyMatrices(local,mesh.matrixWorld).scale(scale));
      if(!exact)batch.setColorAt(index, mesh.material.color);
      mesh.layers.set(1);
      let part: THREE.Object3D | null = mesh;
      while (part && !part.userData.moving) part = part.parent;
      if (part) {
        motionRoots.add(part);
        moving.push({ mesh, index, scale });
      }
    }
    if(room.userData.exterior)batch.userData.exterior=true;
    room.add(batch);
    if (moving.length) {
      batch.frustumCulled = false;
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      groups.push({ batch, moving });
    }
  }
  return () => {
    // The renderer updates the complete visible scene after syncing.
    // Only animated instance sources need fresh transforms before that.
    for (const part of motionRoots) part.updateWorldMatrix(true, true);
    for (const { batch, moving } of groups) {
      for (const { mesh, index, scale } of moving) batch.setMatrixAt(index, matrix.multiplyMatrices(local,mesh.matrixWorld).scale(scale));
      batch.instanceMatrix.needsUpdate = true;
    }
  };
}
