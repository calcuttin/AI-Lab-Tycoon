import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import EmployeePortrait from "../components/EmployeePortrait";
import { founderMember } from "../data/contributors";
import { defaultFounder } from "../data/founder";
import { employeePortraitKey } from "../data/staffPortraits";
import { buildOffice } from "../scene/createOfficeScene";
import { demeanor } from "../scene/employeeActing";
import { officeDisplays } from "../scene/officeDisplays";
import { stageTeam } from "../scene/routines";
import { batchOffice } from "../scene/teamLife";
import { interiorCeiling } from "../scene/workspaces";
import type { Employee } from "../store/gameStore";
import "./officeComparison.css";

const founder = founderMember(defaultFounder);
const staff: Employee[] = ["Taylor", "Morgan", "Casey", "Riley", "Cameron", "Avery", "Devon", "Ari"].map((name,i) => ({
  id: "study-"+(i+1), name: name+" Park", portrait: i+1,
  role: (["engineer","designer","researcher","manager"] as const)[i%4],
  skills: founder.skills, salary: 0, morale: 85, traits: [],
}));
const featured = staff.slice(0,2);
const scenes = {desk:"At work", pair:"Conversation", coffee:"Coffee break"};
type Activity = keyof typeof scenes;
type Angle = "Front" | "Three-quarter";
type Shot = { activity:Activity; focus:number; detail:boolean; hands?:boolean; faces?:"grid"|Angle };
const query = new URLSearchParams(location.search);
const initial = query.get("activity");
const activity = initial==="coffee" || initial==="pair" ? initial : "desk";
const pairs = [0,2,4,6];
const angles:Angle[] = ["Front","Three-quarter"];
const first = pairs[Number(query.get("pair"))-1] ?? 0;
const still = Math.max(0,Math.min(60,Number(query.get("time") ?? 2.4) || 0));
const headshots = (focus:number,faces:Shot["faces"]="grid"):Shot => ({activity:"desk",focus,detail:true,faces});

// Same room, lighting, desks, employee rigs and choreography as the game.
// Cut directly to the selected activity so each angle can be inspected at
// the very same instant, without opening a company or advancing a game day.
function compare(host: HTMLDivElement, grid: HTMLDivElement) {
  const data = {
    size:"small" as const, night:false, launches:0, wins:0, rounds:0, stake:100,
    employees:[founder,...staff].map(e=>({...e,portrait:employeePortraitKey(e),working:true})),
    upgrades:[
      {slotId:"main_work",upgradeId:"basic_desks",level:1},
      {slotId:"secondary_work",upgradeId:"dev_workstations",level:1},
      {slotId:"break_area",upgradeId:"coffee_corner",level:3},
      {slotId:"meeting",upgradeId:"meeting_booth",level:1},
    ],
  };
  const {assets, scene, room, width, depth, seats, stations, controls, camera, renderer,
    view, walls, lighting, palette, gates} = buildOffice(host,data,true,false);
  const team = stageTeam(assets,room,width,depth,seats,stations);
  team.setExpressions([founder,...staff].map(e=>[e.id,demeanor(e,0)]));
  const cast = staff.map(e=>team.actors.get(e.id)!);
  const eyes = cast.map(actor=>actor.mesh.skeleton.getBoneByName("lids")!);
  const people = Array.from(team.actors.values(),p=>p.group);
  const displays = officeDisplays(assets,data,[room],width);
  displays.update([{id:"demo",name:"Pocket Atlas",team:featured.map(e=>e.id),progress:68,maxProgress:100}]);
  for (const wall of walls) wall.shell.visible=true;
  scene.add(interiorCeiling(assets,data.size,false));
  const sync = batchOffice(room);
  controls.minDistance=.32;
  controls.maxDistance=6;
  controls.minAzimuthAngle=-Infinity;
  controls.maxAzimuthAngle=Infinity;
  controls.maxPolarAngle=Math.PI*.6;
  controls.enableDamping=false;
  renderer.domElement.setAttribute("aria-label","In-office employee comparison. Drag to orbit and scroll to zoom.");
  let paused=false, dirty=true, last=0, time=0;
  let shot: Shot | undefined;
  const invalidate=()=>{dirty=true;};
  controls.addEventListener("change",invalidate);
  assets.onTextureReady=invalidate;

  // Aim just behind the eyes so a turn shows the cheek and ear without
  // losing the nose. Leave headroom for taller curls and the tied bun.
  function headCamera(index:number,angle:Angle){
    const person=cast[index], scale=person.group.scale.y;
    const rotation=person.head.getWorldQuaternion(new THREE.Quaternion());
    const tall=staff[index].portrait===2 || staff[index].portrait===6;
    const span=(tall ? .385 : .36)*scale/Math.min(1,camera.aspect);
    const distance=span/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
    const center=eyes[index].localToWorld(new THREE.Vector3(0,0,-.044));
    center.add(new THREE.Vector3(0,-.020*scale,0).applyQuaternion(rotation));
    const turn=angle==="Front"?0:THREE.MathUtils.degToRad(37);
    const direction=new THREE.Vector3(Math.sin(turn),0,Math.cos(turn)).applyQuaternion(rotation);
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(direction,distance);
    camera.lookAt(center);
  }

  function frame(){
    if(!shot)return;
    if(shot.faces){
      if(shot.faces!=="grid"){
        headCamera(shot.focus,shot.faces);
        controls.update();
      }
      invalidate();
      return;
    }
    const {focus,activity,detail}=shot;
    const heads=cast.map(person=>person.head.getWorldPosition(new THREE.Vector3()));
    const both=focus<0;
    const subject=cast[Math.max(0,focus)];
    const scale=subject.group.scale.y;
    const target=both ? heads[0].clone().lerp(heads[1],.5) : heads[focus].clone();
    target.y+=(detail?.044:both?-.24:-.187)*scale;
    const eye=new THREE.Vector3();
    let span=detail?Math.max(.59,.43/camera.aspect):Math.max(1.16,.84/camera.aspect);
    if(activity==="desk"){
      eye.set(detail?.29:1.26,detail?.15:.59,.82).applyQuaternion(subject.group.quaternion);
      if(!detail)target.add(new THREE.Vector3(0,0,.17*scale).applyQuaternion(subject.group.quaternion));
    }else{
      // Keep the camera on the same side of the two coworkers for both singles.
      const axis=heads[1].clone().sub(heads[0]);
      axis.y=0;
      const gap=axis.length();
      axis.normalize();
      eye.set(-axis.z,.14,axis.x);
      if(both) span=Math.max(activity==="pair"?1.38:1.14,(gap/scale+.66)/camera.aspect);
      else {
        eye.addScaledVector(axis,focus===0?1.65:-1.65);
        target.addScaledVector(axis,(focus===0?.042:-.042)*scale);
      }
    }
    if(shot.hands){
      // Keep the keycaps and both palms in view, even during a typing pause.
      if(activity==="desk"){
        target.copy(subject.group.localToWorld(new THREE.Vector3(0,.96,.56)));
        eye.set(-.56,.71,-.43).applyQuaternion(subject.group.quaternion);
        span=Math.max(.39,.52/camera.aspect);
      }else{
        // Aim along the counter, clear of the brewer. Keep the framing
        // independent of the employee's turn from the mug to a coworker.
        const station=stations.get("break_area")!;
        const side=focus===0?-1:1;
        target.copy(station.localToWorld(new THREE.Vector3(side*.414,1.34,.49)));
        eye.set(-side,.48,.53).applyQuaternion(station.getWorldQuaternion(new THREE.Quaternion()));
        span=Math.max(.95,.69/camera.aspect);
      }
    }
    const distance=span*scale/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
    controls.target.copy(target);
    camera.position.copy(target).add(eye.setLength(distance));
    controls.update();
    invalidate();
  }
  function resize(){
    const contact=shot?.faces==="grid";
    const w=Math.max(1,host.clientWidth), h=Math.max(1,host.clientHeight);
    // Resolve thin strands and wire frames at display density for stills.
    const tile=(paused ? 960 : 480)/renderer.getPixelRatio();
    renderer.setSize(contact?tile:w,contact?tile:h,false);
    camera.aspect=contact?1:w/h;
    camera.fov=shot?.faces?22:32;
    camera.updateProjectionMatrix();
    frame();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  resize();
  renderer.setAnimationLoop(now=>{
    const fps=shot?.faces==="grid"?15:30;
    if(document.hidden || now-last<1000/fps)return;
    const dt=last?Math.min(1.5/fps,(now-last)/1000):0;
    last=now;
    if(paused && !dirty)return;
    if(!paused)time+=dt;
    draw(dt);
  });
  function draw(dt:number){
    team.tick(time);
    for(const gate of gates)gate(people,paused?0:dt);
    assets.tick(time);
    sync();
    if(shot?.faces==="grid"){
      // Render all four views of a single pose with the office's own
      // lighting and postprocessing. The sun's shadow map is camera-independent.
      const cells=grid.querySelectorAll("canvas");
      const start=shot.focus;
      const auto=renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate=false;
      renderer.shadowMap.needsUpdate=true;
      try{
        cells.forEach((cell,i)=>{
          const index=start+Math.floor(i/2);
          headCamera(index,angles[i%2]);
          render(.17*cast[index].group.scale.y);
          cell.getContext("2d")!.drawImage(renderer.domElement,0,0,cell.width,cell.height);
        });
      }finally{
        renderer.shadowMap.autoUpdate=auto;
      }
      dirty=false;
      return;
    }
    // Cut away partitions in front of the pair without changing the lighting.
    const reach=shot?.focus===-1 ? .68 : shot?.hands && shot.activity==="coffee" ? .48 : shot?.detail ? .54 : .76;
    render(shot?.faces ? .17*cast[shot.focus].group.scale.y : reach*cast[0].group.scale.y);
    dirty=false;
  }
  function render(reach:number){
    const near=Math.max(.045,controls.getDistance()-reach);
    if(camera.near!==near){
      camera.near=near;
      camera.updateProjectionMatrix();
    }
    view.render(controls.getDistance());
  }
  function show(next:Shot,instant?:number){
    if(shot?.activity!==next.activity){
      // Each cut has its own time origin, including the counter reach.
      time=next.activity==="coffee"?0:1;
      team.tick(0);
      team.plan(next.activity==="desk"?[]:[{
        kind:next.activity,ids:featured.map(e=>e.id),title:scenes[next.activity],line:"",
        slotId:next.activity==="coffee"?"break_area":undefined,
      }],true);
    }
    time=instant??(next.faces && !shot?.faces ? still : time);
    team.tick(time);
    const changed=shot?.faces!==next.faces;
    shot=next;
    if(changed)resize();
    else frame();
  }

  // Render a contact sheet with the same camera and motion clock. Each row
  // uses one saved portrait key throughout, including the live office views.
  const atlas=new Image();
  atlas.src="/team/portraits-a.jpg";
  async function save(){
    await Promise.all([atlas.decode(),assets.whenSkinsReady()]);
    if(!shot || !host.isConnected)return;
    const contact=shot.faces==="grid";
    const restore={shot,time,eye:camera.position.clone(),target:controls.target.clone()};
    const page=document.createElement("canvas");
    page.width=contact ? 1536 : 1660;
    page.height=contact ? 1128 : 1468;
    const ctx=page.getContext("2d")!;
    ctx.fillStyle="#141a17";
    ctx.fillRect(0,0,page.width,page.height);
    const label=(text:string,x:number,y:number)=>{
      ctx.fillStyle="#d0e8a9";
      ctx.font='600 24px "DM Sans Variable", sans-serif';
      ctx.fillText(text,x,y);
    };
    if(contact){
      // Capture the same four views shown in the gallery, including the
      // current blink and gaze. Keep the live WebGL buffer off the page.
      draw(0);
      const first=shot.focus;
      const cells=grid.querySelectorAll("canvas");
      if(cells.length!==4)return;
      const tile=atlas.naturalWidth/5;
      ctx.fillStyle="#f2f2e9";
      ctx.font='550 36px "DM Sans Variable", sans-serif';
      ctx.fillText("Sunset Works   /   Office headshots",32,52);
      ["Original portrait","Front","Three-quarter"].forEach((s,i)=>label(s,32+496*i,98));
      for(let row=0;row<2;row++){
        const e=staff[first+row], id=e.portrait!, y=120+496*row;
        ctx.drawImage(atlas,(id%5)*tile,Math.floor(id/5)*tile,tile,tile,32,y,480,480);
        const shade=ctx.createLinearGradient(0,y+375,0,y+480);
        shade.addColorStop(0,"#141a1700");
        shade.addColorStop(1,"#141a17ef");
        ctx.fillStyle=shade;
        ctx.fillRect(32,y+375,480,105);
        ctx.fillStyle="#ffffff";
        ctx.font='600 30px "DM Sans Variable", sans-serif';
        ctx.fillText(e.name,54,y+454);
        for(let i=0;i<2;i++)ctx.drawImage(cells[2*row+i],528+496*i,y);
      }
      return page.toDataURL("image/jpeg",.96);
    }
    function capture(activity:Activity,focus:number,instant:number,x:number,y:number){
      const w=focus<0?806:400,h=focus<0?510:400;
      const ratio=renderer.getPixelRatio();
      show({activity,focus,detail:focus>=0 && activity!=="desk"},instant);
      renderer.setSize(w/ratio,h/ratio,false);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
      frame();
      draw(0);
      ctx.drawImage(renderer.domElement,x,y,w,h);
    }
    try{
      ["Portrait","At work","Conversation","Coffee break"].forEach((s,i)=>label(s,20+406*i,40));
      const tile=atlas.naturalWidth/5;
      featured.forEach((e,i)=>{
        const y=60+i*406, id=e.portrait!;
        ctx.drawImage(atlas,(id%5)*tile,Math.floor(id/5)*tile,tile,tile,20,y,400,400);
        ctx.fillStyle="#141a17dd";
        ctx.fillRect(20,y+348,400,52);
        label(e.name,36,y+382);
        capture("desk",i,2.4,426,y);
        capture("pair",i,i===0?3.4:1.7,832,y);
        capture("coffee",i,i===0?7.55:4.43,1238,y);
      });
      label("Sunset Works   /   Desk conversation",20,915);
      label("Coffee Corner",832,915);
      capture("pair",-1,3.4,20,936);
      capture("coffee",-1,7.55,832,936);
      return page.toDataURL("image/jpeg",.95);
    }finally{
      resize();
      show(restore.shot,restore.time);
      controls.target.copy(restore.target);
      camera.position.copy(restore.eye);
      controls.update();
      draw(0);
    }
  }
  return {
    show,save,
    pause(value:boolean){
      const changed=paused!==value;
      paused=value;
      if(changed && shot?.faces==="grid")resize();
      invalidate();
    },
    frame,
    dispose(){
      renderer.setAnimationLoop(null);
      observer.disconnect();
      controls.dispose();
      displays.dispose();
      palette.dispose();
      assets.dispose(scene);
      view.dispose();
      lighting.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

export default function OfficeComparison(){
  const host=useRef<HTMLDivElement>(null);
  const grid=useRef<HTMLDivElement>(null);
  const preview=useRef<ReturnType<typeof compare>|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [sheet,setSheet]=useState<string>();
  async function openSheet(){
    const image=await preview.current?.save();
    if(image){
      setSheet(image);
      dialog.current?.showModal();
    }
  }
  const [paused,setPaused]=useState(matchMedia("(prefers-reduced-motion: reduce)").matches ||
    (initial==="faces" && query.get("live")!=="1"));
  const [shot,show]=useState<Shot>(initial==="faces" ? headshots(first)
    : {activity,focus:activity==="desk"?0:-1,detail:false});
  const pairStart=shot.focus-shot.focus%2;
  const pair=staff.slice(pairStart,pairStart+2);
  const gallery=shot.faces==="grid";
  useEffect(()=>{
    const live=compare(host.current!,grid.current!);
    preview.current=live;
    return ()=>{preview.current=null;live.dispose();};
  },[]);
  useEffect(()=>preview.current?.show(shot),[shot]);
  useEffect(()=>preview.current?.pause(paused || !!sheet),[paused,sheet]);
  function resetStill(){
    setPaused(true);
    preview.current?.show(shot,still);
  }
  return <main className="office-comparison">
    <header><div><small>Sunset Works</small><h1>{shot.faces?"Office headshots":"Employee close-ups"}</h1></div>
      <nav aria-label="Activity">{(Object.keys(scenes) as Activity[]).map(a=>
        <button key={a} aria-pressed={!shot.faces && shot.activity===a} onClick={()=>show({
          activity:a,focus:a==="desk"?Math.max(0,shot.focus%2):-1,detail:false,
        })}>{scenes[a]}</button>)}
        <button aria-pressed={!!shot.faces} onClick={()=>{
          if(!shot.faces)setPaused(true);
          show(headshots(shot.faces?pairStart:first));
        }}>Headshots</button>
      </nav>
    </header>
    <section className={gallery?"headshot-stage":shot.focus<0?"together":""}>
      <div className="office-lens" ref={host} hidden={gallery}/>
      <div ref={grid} hidden={!gallery} className="headshot-gallery">
        {gallery && <>
          <nav aria-label="Coworkers">{pairs.map(start=>
            <button key={start} aria-pressed={start===pairStart} onClick={()=>show(headshots(start))}>
              {staff[start].name.split(" ")[0]} &amp; {staff[start+1].name.split(" ")[0]}
            </button>)}</nav>
          <div className="headshot-row">{["Portrait",...angles].map(label=><small key={label}>{label}</small>)}</div>
          {pair.map((employee,i)=><div key={employee.id} className="headshot-row">
            <div className="headshot-reference">
              <EmployeePortrait employee={employee}/><span>{employee.name}</span>
            </div>
            {angles.map(angle=><button key={angle} aria-label={`Inspect ${employee.name}, ${angle}`}
              onClick={()=>show(headshots(pairStart+i,angle))}>
              <canvas width={480} height={480} aria-hidden="true"/>
            </button>)}
          </div>)}
          <p>Choose a 3D view to zoom in and orbit.</p>
        </>}
      </div>
      {!gallery && <aside aria-label="Portraits">
        <small>Original portraits</small>
        {(shot.faces?pair:featured).map((e,i)=><button key={e.id} aria-pressed={shot.focus===(shot.faces?pairStart:0)+i}
          onClick={()=>show({...shot,focus:(shot.faces?pairStart:0)+i,detail:!shot.hands})}>
          <EmployeePortrait employee={e}/><span>{e.name}<em>{e.role}</em></span>
        </button>)}
      </aside>}
    </section>
    <footer>
      <div><button onClick={()=>setPaused(!paused)}>{paused?"Play":"Pause"}</button>
      {shot.faces?<>{!gallery && <>
        <button onClick={()=>show(headshots(pairStart))}>All angles</button>
        {angles.map(angle=><button key={angle} aria-pressed={shot.faces===angle}
          onClick={()=>show(headshots(shot.focus,angle))}>{angle}</button>)}
      </>}
        <button onClick={resetStill}>Reset to {still}s</button>
      </>:<>
        {shot.activity!=="desk" && <button aria-pressed={shot.focus===-1}
          onClick={()=>show({...shot,focus:-1,detail:false,hands:false})}>Both coworkers</button>}
        {shot.focus!==-1 && <button onClick={()=>show({...shot,detail:!shot.detail,hands:false})}>{shot.detail?"Wider view":"Face close-up"}</button>}
        {shot.activity!=="pair" && <button aria-pressed={!!shot.hands} onClick={()=>show({...shot,
          focus:Math.max(0,shot.focus),detail:false,hands:!shot.hands})}>Hands</button>}
        {shot.activity==="coffee" && <button onClick={()=>{preview.current?.show(shot,0);setPaused(false);}}>Replay pickup</button>}
      </>}
      {!gallery && <button onClick={()=>preview.current?.frame()}>Reset camera</button>}
      <button onClick={openSheet}>{gallery?"Save headshots":"Compare all"}</button></div>
      {!gallery && <p>Pick a portrait to focus · Drag to orbit · Scroll to zoom</p>}
    </footer>
    <dialog ref={dialog} aria-label="Office comparison" onClose={()=>setSheet(undefined)}>
      {sheet && <><img src={sheet} alt={gallery ? pair.map(e=>e.name).join(" and ")+" with their original portraits, front and three-quarter views"
        : "Taylor and Morgan at work, in conversation and sipping coffee, with their portraits"}/>
        <div><a href={sheet} download={gallery ? "Sunset-Works-headshots-"+(pairStart/2+1)+".jpg" : "Sunset-Works-employees.jpg"}>Save image</a>
        <button onClick={()=>dialog.current?.close()}>Back to office</button></div></>}
    </dialog>
  </main>;
}
