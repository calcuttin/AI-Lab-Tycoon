import { fixture } from "../data/floorPlan";
import { buildCustomFloor } from "./customFloor";
import { deskKit, personalDesk } from "./teamLife";
import { projectRows } from "./officeDisplays";
import * as THREE from "three";
import {expect,it,vi} from "vitest";
import {officeLayouts} from "../data/officeLayouts";
import {floorMaterial,officeWidths} from "./architecture";
import {finishes} from "./finishes";
import {officeCamera} from "./officeCamera";
import {officeLighting} from "./officeLighting";
import {OfficeObjects} from "./officeObjects";
import {windowWall} from "./officeOutlook";
import {surfaceMaps} from "./surfaceMaps";

function kit(){
  const o=new OfficeObjects();
  vi.spyOn(o,"texture").mockImplementation(()=>new THREE.CanvasTexture(document.createElement("canvas")));
  return o;
}

it.each(officeLayouts)("keeps $name floor colour, relief and roughness aligned",layout=>{
  const o=kit(),room=new THREE.Group();
  const tiles=floorMaterial(o,layout.id,"Carpet");
  expect(tiles.map!.name).toBe("carpet albedo");
  expect(tiles.map!.repeat.x*2.4).toBeCloseTo(officeWidths[layout.id]);
  expect(tiles.map!.repeat.y*2.4).toBeCloseTo(officeWidths[layout.id]*.72);
  tiles.dispose();
  const finish=floorMaterial(o,layout.id);
  const surface=o.mesh(room,new THREE.PlaneGeometry(),finish,0,0,0);
  const original=finish.map!;
  expect(original.colorSpace).toBe(THREE.SRGBColorSpace);
  expect(finish.bumpMap!.colorSpace).toBe(THREE.NoColorSpace);
  expect(finish.roughnessMap).toBe(finish.bumpMap);
  expect(finish.bumpMap!.repeat.equals(original.repeat)).toBe(true);
  expect(floorMaterial(o,layout.id).map).toBe(original);
  const palette=finishes(o), repaint=palette.shell(room,surface,"","");
  repaint({floor:{material:"Steel",color:"#aaaaaa"}});
  const metal=surface.material as THREE.MeshStandardMaterial;
  expect(metal.metalness).toBeGreaterThan(.65);
  expect(metal.bumpMap).not.toBe(finish.bumpMap);
  repaint({floor:{material:"Matte",color:"#999999"}});
  expect(metal.bumpMap).toBeNull();
  expect(metal.roughnessMap).toBeNull();
  repaint();
  expect(surface.material).toBe(finish);
  palette.dispose();
  o.dispose(room);
});

it("shares grain data across offices but releases GPU resources independently",()=>{
  const a=kit(),b=kit();
  const left=surfaceMaps(a,"oak"),right=surfaceMaps(b,"oak");
  // Check identity before handing values to Vitest so it doesn't diff
  // half a megabyte of pixels for two distinct texture instances.
  expect(Object.is(left.map,right.map)).toBe(false);
  expect(Object.is(left.map.image.data,right.map.image.data)).toBe(true);
  const disposed=vi.spyOn(right.map,"dispose");
  a.dispose(new THREE.Group());
  expect(disposed).not.toHaveBeenCalled();
  b.dispose(new THREE.Group());
  expect(disposed).toHaveBeenCalledOnce();
});

it("cuts arched reveals out of brick and leaves the masonry above the curve",()=>{
  const o=kit(),wall=new THREE.Group();
  const bays=[-2,2].map(x=>({x,width:2,sill:1,head:3,arch:true}));
  windowWall(o,wall,{width:8,height:4,depth:.2,frame:"#343a40",color:"#dd9966",brick:true},bays);
  wall.updateMatrixWorld(true);
  const cast=(x:number,y:number)=>new THREE.Raycaster(new THREE.Vector3(x,y,1),
    new THREE.Vector3(0,0,-1)).intersectObject(wall).map(h=>h.object as THREE.Mesh);
  const [left]=cast(-2,2.8),[right]=cast(2,2.8);
  expect(left.name).toBe("Window glass");
  expect(right.material).toBe(left.material);
  expect(cast(2.92,2.87)[0].userData.shellPart).toBe("walls");
  expect(cast(0,2.4)[0].userData.shellPart).toBe("walls");
  o.dispose(wall);
});

it("moves sunlight with the active storey, keeping the cutaway out of the campus overview",()=>{
  const o=kit(),scene=new THREE.Scene();
  const renderer={extensions:{has:()=>false},capabilities:{maxTextureSize:1024}} as unknown as THREE.WebGLRenderer;
  const lighting=officeLighting(renderer,scene,o,"campus",officeWidths.campus,false);
  const mask=scene.getObjectByName("Cutaway roof shadows") as THREE.Mesh;
  const sun=scene.children.find(obj=>obj instanceof THREE.DirectionalLight)!;
  const offset=mask.position.clone();
  const floor=new THREE.Vector3(24,11,0);
  lighting.focus(floor);
  expect(sun.target.position.equals(floor)).toBe(true);
  expect(mask.position.distanceTo(floor.clone().add(offset))).toBeLessThan(.0001);
  expect(sun.shadow.mapSize.x).toBe(1024);
  lighting.focus(floor,true);
  expect(mask.visible).toBe(false);
  lighting.dispose();o.dispose(scene);
});

it("renders directly when floating point colour targets are unavailable",()=>{
  const render=vi.fn(),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  const renderer={extensions:{has:()=>false},render} as unknown as THREE.WebGLRenderer;
  const view=officeCamera(renderer,scene,camera);
  view.render();
  expect(render).toHaveBeenCalledWith(scene,camera);
  view.dispose();
});


it("assigns varied desk kits by employee and keeps belongings attached when a desk moves",()=>{
  const kits=Array.from({length:80},(_,i)=>deskKit("staff-"+i));
  expect(new Set(kits.map(k=>k.prop)).size).toBe(8);
  expect(deskKit("staff-53")).toEqual(kits[53]);
  const o=kit(),room=new THREE.Group(),desk=o.desk(room,0,0,0).group;
  personalDesk(o,desk,{id:"staff-53",working:true},false,false);
  const keepsake=desk.getObjectByName(kits[53].prop)!;
  const before=keepsake.getWorldPosition(new THREE.Vector3());
  desk.position.x+=2;
  expect(keepsake.getWorldPosition(new THREE.Vector3()).x).toBeCloseTo(before.x+2);
  o.dispose(room);
});

it("refreshes the project screen from the current team and live progress",()=>{
  const people=[{id:"a",name:"Cleo Chen",working:true},{id:"b",name:"Aya White",working:true}];
  const job={name:"Studio",id:"demo",team:["b","a"],progress:3,maxProgress:12};
  expect(projectRows([job],people)).toEqual([{name:"Studio",team:"Aya  ·  Cleo",percent:25}]);
  expect(projectRows([{...job,team:[],progress:15}],people)[0]).toMatchObject({team:"Unassigned",percent:100});
  expect(projectRows([],people)).toEqual([]);
});

it("carries founder finishes and the launch trophy into an assigned private office",()=>{
  const o=kit(),room=new THREE.Group();
  const office={...fixture("private","founder-office",0,0),ownerId:"founder"};
  const desks=new Map<string,ReturnType<OfficeObjects["desk"]>>();
  buildCustomFloor(o,room,"building",[office],new Map(),desks);
  const desk=desks.get("founder")!.group;
  personalDesk(o,desk,{id:"founder",name:"Lou",working:true,
    workspace:{desk:"Walnut",keepsake:"Launch trophy",office:"Pacific"}},false,true,true);
  const top=desk.getObjectByName("Desktop") as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  expect(top.material.color.getHexString()).toBe("865237");
  const effects=desk.getObjectByName("Personal effects")!;
  expect(effects.getObjectByName("Launch trophy")).toBeDefined();
  expect(effects.children.some(obj=>obj instanceof THREE.Mesh && obj.material.color.getHexString()==="356870")).toBe(true);
  o.dispose(room);
});
