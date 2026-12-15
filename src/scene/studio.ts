import * as THREE from "three";
import { angle, fixture, isCore, isRoom, localPoint, snap, type Piece, type Point, type Tool } from "../data/floorPlan";
import type { Surfaces } from "../data/officeStyles";
import { inspectPlan } from "../data/walkGrid";
import { buildOffice, type OfficeSceneData } from "./createOfficeScene";
import { OfficeObjects } from "./officeObjects";
import { personalDesk } from "./teamLife";
import { buildCustomFloor } from "./customFloor";

type StudioEvents = {
  select:(id:string)=>void;
  move:(p:Piece)=>void;
  message:(text:string)=>void;
};
type Drag = {id:number; piece:Piece; start:Point; adding:boolean; candidate?:Piece};
export function createStudio(host:HTMLDivElement,data:OfficeSceneData,site:number,events:StudioEvents) {
  const {scene,view,walls,bay,camera,renderer,controls,assets,models,paintShell,palette,lighting,room,width,floors}=buildOffice(host,data,data.size==="house",false,site);
  const level=floors[0]?.room??room;
  const canvas=renderer.domElement;
  canvas.setAttribute("aria-label","3D floor editor. Drag furniture to move it or drag open floor to orbit.");
  canvas.tabIndex=0;
  controls.enableDamping=false;
  controls.enablePan=true;
  controls.minPolarAngle=.005;
  controls.maxPolarAngle=1.27;
  controls.minAzimuthAngle=-1.45;
  controls.maxAzimuthAngle=1.45;
  controls.minDistance=2.9;
  controls.maxDistance=width*4.5;
  const ray=new THREE.Raycaster(), ground=new THREE.Plane(new THREE.Vector3(0,1,0),-.05);
  const outline=assets.group(level,0,0);
  const tint=new THREE.MeshBasicMaterial({color:"#a7ffbc",depthWrite:false,depthTest:false,transparent:true,opacity:.94});
  const fill=tint.clone();fill.opacity=.12;
  const border=[[-.5,0],[.5,0],[0,-.5],[0,.5]].map(([x,z])=>assets.box(outline,x,.117,z,1,.016,1,"#ffffff"));
  const front=assets.box(outline,0,.117,0,.65,.016,.13,"#ffffff");
  for(const mesh of [...border,front]){mesh.material=tint;mesh.renderOrder=11;mesh.castShadow=false;}
  const patch=assets.box(outline,0,.116,0,1,.01,1,"#ffffff");
  patch.material=fill;patch.renderOrder=10;patch.castShadow=false;
  outline.visible=false;
  function highlight(p?:Piece,error=false) {
    outline.visible=!!p;
    if(!p)return;
    outline.position.set(p.x,0,p.z);
    outline.rotation.y=angle(p);
    tint.color.set(error?"#ff4b30":"#73ffab");
    fill.color.copy(tint.color);
    patch.scale.set(p.w,1,p.d);
    front.visible=isRoom(p)||!!p.suite||p.kind==="desk";
    front.position.z=p.d/2;
    border.forEach((m,i)=>{
      const side=i%2?1:-1;
      m.position.x=i<2?side*p.w/2:0;
      m.position.z=i<2?0:side*p.d/2;
      m.scale.set(i<2?.044:p.w,1,i<2?p.d:.044);
    });
  }
  let items:Piece[]=[], selected="", tool:Tool|undefined, drag:Drag|undefined;
  let invalid=false;
  const extras=new Map<string,{dispose:()=>void;length:number;owner?:string}>();
  function remove(id:string){
    const group=models.get(id)!.node;
    group.removeFromParent();
    extras.get(id)?.dispose();
    extras.delete(id);models.delete(id);
  }
  function position(p:Piece) {
    const extra=extras.get(p.id);
    if(extra && (extra.length!==p.w || extra.owner!==p.ownerId))remove(p.id);
    if(!models.has(p.id)&&!isCore(p)){
      const kit=new OfficeObjects(), parent=new THREE.Group();
      const desks=new Map<string,ReturnType<OfficeObjects["desk"]>>();
      buildCustomFloor(kit,parent,data.size,[p],new Map(),desks);
      const owner=p.ownerId && data.employees.find(e=>e.id===p.ownerId);
      const desk=owner && desks.get(owner.id);
      if(owner && desk)personalDesk(kit,desk.group,owner,false,true,true);
      const node=parent.children[0] as THREE.Group;
      level.add(node);
      models.set(p.id,{node,paint:palette.piece(node,p)});
      extras.set(p.id,{length:p.w,owner:p.ownerId,dispose:()=>kit.dispose(node)});
    }
    const model=models.get(p.id);
    if(!model)return;
    const {node}=model;
    const center=p.kind==="desk"?localPoint(p,0,-.35*(p.scale??1)):p;
    node.position.copy(node.parent!.worldToLocal(new THREE.Vector3(center.x,0,center.z)));
    // Installed models are already oriented inside their picking group.
    if(p.kind==="equipment"){
      node.userData.initialTurn??=p.turn;
      node.rotation.y=angle(p)+node.userData.initialTurn*Math.PI/2;
    } else node.rotation.y=angle(p);
  }
  function render(){view.render();}
  function reset(top=false) {
    const distance=width*Math.max(top?1.32:1.74,1.85/camera.aspect);
    controls.target.set(0,top?0:.52,0);
    camera.position.set(top?0:.24,top?1:.85,top?.006:.58).normalize().multiplyScalar(distance).add(controls.target);
    controls.update();render();
  }
  let sized=false;
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    if(!sized)reset();else render();
    sized=true;
  }
  assets.onTextureReady=render;
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  resize();
  controls.addEventListener("change",render);
  function point(x:number,y:number){
    const r=canvas.getBoundingClientRect();
    if(x<r.left||x>r.right||y<r.top||y>r.bottom)return;
    ray.setFromCamera(new THREE.Vector2((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height),camera);
    const floor=ray.ray.intersectPlane(ground,new THREE.Vector3());
    if(!floor)return;
    const obstruction=ray.intersectObjects(walls.filter(w=>w.shell.visible).map(w=>w.shell),true)[0];
    if(obstruction && obstruction.distance<ray.ray.origin.distanceTo(floor))return;
    return floor;
  }
  function pick(){
    const hit=ray.intersectObjects(Array.from(models.values(),m=>m.node),true)[0];
    let node:THREE.Object3D|null=hit?.object;
    while(node&&!node.userData.pieceId)node=node.parent;
    return items.find(p=>p.id===node?.userData.pieceId);
  }
  function restore(draw=true){
    for(const id of extras.keys())if(!items.some(p=>p.id===id))remove(id);
    const assigned=new Set(items.map(p=>p.ownerId).filter(Boolean));
    for(const p of items){
      position(p);
      if(p.kind==="desk" && p.occupantId){
        const props=models.get(p.id)?.node.getObjectByName("Personal effects");
        if(props)props.visible=!assigned.has(p.occupantId);
      }
    }
    highlight(items.find(p=>p.id===selected));if(draw)render();
  }
  function preview(p:Piece){
    const error=inspectPlan(data.size,[p,...items.filter(q=>q.id!==p.id)]).error;
    position(p);highlight(p,!!error);render();events.message(error);
  }
  function add(kind:Tool,v:Point) {
    return fixture(kind,"fit-"+crypto.getRandomValues(new Uint32Array(3)).join("-"),snap(v.x),snap(v.z));
  }
  function down(e:PointerEvent) {
    if(e.button!==0||drag||e.shiftKey||e.ctrlKey)return;
    canvas.focus({preventScroll:true});
    const start=point(e.clientX,e.clientY);
    if(!start)return;
    const piece=tool?add(tool,start):pick();
    if(!piece)return;
    e.stopImmediatePropagation();
    controls.enabled=false;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,start,piece,adding:!!tool};
    canvas.style.cursor="grabbing";
    if(tool){drag.candidate=piece;preview(piece);}
    else {events.select(piece.id);events.message("");highlight(piece);render();}
  }
  function move(e:PointerEvent) {
    const v=point(e.clientX,e.clientY);
    if(!drag){
      if(!e.buttons)canvas.style.cursor=tool?"crosshair":v&&pick()?"grab":"move";
      return;
    }
    if(drag.id!==e.pointerId||!v)return;
    const {piece,start,adding}=drag;
    const x=adding?v.x:piece.x+v.x-start.x,z=adding?v.z:piece.z+v.z-start.z;
    const same=!adding&&Math.hypot(v.x-start.x,v.z-start.z)<.095;
    const next=same?piece:{...piece,x:snap(x),z:snap(z)};
    if(next.x===drag.candidate?.x&&next.z===drag.candidate.z)return;
    drag.candidate=next;
    preview(next);
  }
  function end(e:PointerEvent) {
    if(!drag||drag.id!==e.pointerId)return;
    const drop=e.type==="pointerup" && point(e.clientX,e.clientY);
    if(drop)move(e);
    const {piece,candidate,adding}=drag;
    drag=undefined;controls.enabled=true;canvas.style.cursor="grab";
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    if(drop&&candidate&&(adding||candidate.x!==piece.x||candidate.z!==piece.z)){
      const error=inspectPlan(data.size,[candidate,...items.filter(p=>p.id!==candidate.id)]).error;
      if(!error || invalid){events.move(candidate);return;}
      events.message(error);
    }else events.message("");
    restore();
  }
  const listeners=new AbortController();
  const options={signal:listeners.signal,capture:true};
  canvas.addEventListener("pointerdown",down,options);
  canvas.addEventListener("pointermove",move,options);
  for(const type of ["pointercancel","pointerup","lostpointercapture"] as const)canvas.addEventListener(type,end,options);
  let tray:Piece|undefined;
  return {
    reset,
    setWalls(opaque:boolean){
      for(const wall of walls)wall.shell.visible=opaque;
      bay?.setLift(!opaque && data.size==="house"?1:0);
      controls.minAzimuthAngle=opaque?-Infinity:-1.45;
      controls.maxAzimuthAngle=opaque?Infinity:1.45;
      render();
    },
    zoom(factor:number){
      camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
      controls.update();
    },
    tray(kind:Tool,x:number,y:number,drop=false) {
      const v=point(x,y);
      if(!v){if(tray){tray=undefined;restore();events.message("");}return false;}
      tray=tray?{...tray,x:snap(v.x),z:snap(v.z)}:add(kind,v);
      if(!drop)preview(tray);
      else{
        const candidate=tray;
        tray=undefined;
        restore();
        events.move(candidate);
      }
      return true;
    },
    sync(pieces:Piece[],surfaces:Surfaces,id:string,adding?:Tool){
      items=pieces;selected=id;tool=adding;
      invalid=!!inspectPlan(data.size,items).error;
      if(drag||tray)return;
      paintShell?.(surfaces);
      restore(false);
      for(const p of items)models.get(p.id)?.paint(p.paint);
      canvas.style.cursor=tool?"crosshair":"grab";
      render();
    },
    dispose(){
      listeners.abort();observer.disconnect();controls.removeEventListener("change",render);
      controls.dispose();palette.dispose();assets.dispose(scene);view.dispose();lighting.dispose();
      renderer.dispose();renderer.forceContextLoss();canvas.remove();
    },
  };
}
