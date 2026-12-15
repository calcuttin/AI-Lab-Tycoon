import { furnishing, ink, brass, ivory } from "./furnishing";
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
  const color=kit.color,prop=workspace?.keepsake??kit.prop;
  const accent=workspace && workspace.office!=="Original" ?
    workspaceOptions.office.find(w=>w.name===workspace.office)!.color : undefined;
  if(workspace?.desk && workspace.desk!=="Original"){
    const top=desk.getObjectByName("Desktop") as THREE.Mesh;
    top.material=textured(o,"oak",workspaceOptions.desk.find(w=>w.name===workspace.desk)!.color);
  }
  const effects=o.group(desk,0,0);
  effects.name="Personal effects";
  effects.userData.part="keep";
  if(person.id===founderId)
    o.sign(effects,person.name??"FOUNDER","FOUNDER",.63,.178,-.394,standing?1.105:.76,.439,true);
  const mat=o.box(effects,.034,y+.001,.216,1.154,.006,.337,accent??kit.mat);
  mat.userData.part="keep";
  const g=o.group(effects,-.679,.301,kit.turn);
  g.position.y=y;
  g.name=prop;
  g.userData.part="keep";
  const {box,ring,book,potted}=furnishing(o,g);
  if(prop==="Succulent"){
    potted(0,0,0,.83);
    o.cylinder(g,0,.053,0,.088,.077,.096,color);
  }else if(prop==="Launch trophy" || prop==="Founder's globe" || prop==="Globe"){
    box(0,.022,0,.157,.044,.137,ink);
    o.cylinder(g,0,.079,0,.019,.04,.109,brass);
    if(prop==="Launch trophy"){
      o.cylinder(g,0,.187,0,.078,.034,.119,brass);
      for(const s of [-1,1])ring(s*.062,.19,0,.044,.009,brass);
    }else{
      const orb=o.group(g,0,0);
      orb.rotation.z=.32;orb.position.y=.188;
      o.sphere(orb,0,0,0,.082,prop==="Globe"?"#387f90":"#24424a");
      for(const angle of [0,1.04,2.09])ring(0,.188,0,.084,.004,brass).rotation.y=angle;
      ring(0,.188,0,.086,.004,brass).rotation.x=Math.PI/2;
    }
  }else if(prop==="Prototype"){
    box(0,.029,0,.181,.057,.13,ink);
    box(0,.074,0,.156,.029,.117,"#39755c");
    box(-.02,.11,0,.065,.047,.063,"#373536");
    for(let i=0;i<4;i++)box(.051,.107,i*.022-.032,.019,.026,.012,i===2?"#ffbb34":"#92cab5");
    ring(-.065,.118,0,.049,.006,color);
  }else if(prop==="Radio" || prop==="Camera"){
    box(0,.073,0,.176,.134,.085,color);
    box(.036,.144,0,.061,.019,.036,ink);
    if(prop==="Camera"){
      o.cylinder(g,0,.072,.053,.057,.058,.061,ink).rotation.x=Math.PI/2;
      ring(0,.072,.086,.042,.006,"#95acaa");
    }else{
      for(let j=-2;j<=2;j++)box(-.017,.078+.015*j,.045,.094,.006,.007,ink);
      o.cylinder(g,.056,.084,.049,.02,.02,.021,ivory).rotation.x=Math.PI/2;
      o.cylinder(g,-.055,.209,0,.004,.005,.167,ink).rotation.z=.23;
    }
  }else if(prop==="Photo"){
    box(0,.099,0,.163,.198,.036,color);
    box(0,.103,.021,.136,.151,.006,"#a5c4cd");
    o.sphere(g,.025,.14,.026,.028,"#efbe66").scale.z=.1;
    box(0,.065,.027,.136,.067,.006,"#3c6763");
  }else{
    book(0,0,0,.192,color);
    if(prop==="Books")book(.008,.054,0,.17,kit.mat);
    else box(0,.062,0,.011,.014,.163,brass).rotation.y=.61;
  }
  for(let i=0;i<kit.notes;i++){
    const note=o.box(effects,-.432+i*.09,y+.006,.061,.081,.004,.083,["#f7d980","#f19c8b","#a3d6c8"][i]);
    note.rotation.y=kit.turn*(i+1);
    note.userData.part="keep";
  }
  if(dual && !standing && kit.notes>=2){
    const bottle=o.group(effects,.706,.217);
    bottle.position.y=y;bottle.userData.part="keep";
    o.cylinder(bottle,0,.118,0,.052,.06,.236,kit.mat);
    o.cylinder(bottle,0,.249,0,.036,.037,.039,ink);
  }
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
    const light=o.box(effects,.705,y-.044,.423,.095,.012,.011,ivory);
    light.material=o.glow("#92ddba");
  }
}

// Batch the opaque, repeated primitives. The originals remain on the picking
// layer with their parent transforms, so individual slots are still selectable.
export function batchOffice(room: THREE.Group) {
  room.updateWorldMatrix(true,true);
  // Exterior trim is instanced under its own visibility switch. Express
  // instance matrices in that group's local space, including on upper floors.
  const local=room.matrixWorld.clone().invert();
  const buckets = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[]>();
  room.traverse(node => {
    if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)
      || !!node.userData.exterior!==!!room.userData.exterior || node.userData.unbatched || node.material.map || node.material.transparent || node.material.emissive.getHex() !== 0
      || !node.castShadow) return;
    const { geometry, material } = node;
    const shape = geometry.type==="BoxGeometry" ? "box" :
      geometry instanceof THREE.SphereGeometry ? "ball" : geometry.uuid;
    const key = shape + "/" + material.roughness + "/" + material.metalness;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(node);
  });
  const groups: { batch: THREE.InstancedMesh; moving: { mesh: THREE.Mesh; index: number; scale: THREE.Vector3 }[] }[] = [];
  const matrix = new THREE.Matrix4();
  for (const meshes of buckets.values()) {
    if (meshes.length < 3) continue;
    const { geometry, material } = meshes[0];
    const box = geometry.type==="BoxGeometry";
    const ball = geometry instanceof THREE.SphereGeometry;
    const shape = box ? new THREE.BoxGeometry() : ball ? new THREE.SphereGeometry(1, 12, 8) : geometry;
    const mat = material.clone();
    mat.color.set("#ffffff");
    const batch = new THREE.InstancedMesh(shape, mat, meshes.length);
    batch.castShadow = batch.receiveShadow = true;
    const moving = [];
    for (const [index, mesh] of meshes.entries()) {
      const scale = new THREE.Vector3(1, 1, 1);
      if (box && mesh.geometry instanceof THREE.BoxGeometry) {
        const { width, height, depth } = mesh.geometry.parameters;
        scale.set(width, height, depth);
      } else if (mesh.geometry instanceof THREE.SphereGeometry) scale.setScalar(mesh.geometry.parameters.radius);
      batch.setMatrixAt(index, matrix.multiplyMatrices(local,mesh.matrixWorld).scale(scale));
      batch.setColorAt(index, mesh.material.color);
      mesh.layers.set(1);
      let part: THREE.Object3D | null = mesh;
      while (part && !part.userData.moving) part = part.parent;
      if (part) moving.push({ mesh, index, scale });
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
    room.updateMatrixWorld();
    for (const { batch, moving } of groups) {
      for (const { mesh, index, scale } of moving) batch.setMatrixAt(index, matrix.multiplyMatrices(local,mesh.matrixWorld).scale(scale));
      batch.instanceMatrix.needsUpdate = true;
    }
  };
}
