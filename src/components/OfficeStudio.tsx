import { standardWorkspace } from "../data/workspace";
import { contributors, founderId } from "../data/contributors";
import { useOfficeWalls } from "../hooks/useOfficeWalls";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { catalog, displayName, fixture, isCore, isRoom, isWall, type Piece, type Tool } from "../data/floorPlan";
import { defaultDesign, materials, type Finish, type Surfaces } from "../data/officeStyles";
import { inspectPlan, furnishedFloor } from "../data/walkGrid";
import { createStudio } from "../scene/studio";
import { useGameStore } from "../store/gameStore";
import { ownership } from "../store/investors";
import { PlanSymbol } from "./FloorEditor";
import { Button, Modal } from "./ui/Primitives";
import "./officeStudio.css";

type Draft = {items:Piece[];surfaces:Surfaces};
type Part = keyof NonNullable<Piece["paint"]>;
const colors={Chalk:"#f3ecd9",Sand:"#dcb47c",Toffee:"#985838",Terracotta:"#c05b3c",Honey:"#e5a633",Rose:"#bd7281",
  Sage:"#99ad82",Pine:"#38736b",Lagoon:"#448aaa",Navy:"#344b6a",Plum:"#83688d",Ink:"#32383b"};
const tips:Partial<Record<Piece["kind"],string>>={
  private:"Reserve this desk for someone based here or let teammates drop in for focused work.",
  kitchen:"Teammates stop at the counter for lunch and conversation.",
  lounge:"Two seats for coffee and downtime between tasks.",
  meeting:"Teams meet here for reviews. Keep the sliding door clear.",
  desk:"The chair and personal items move with the desk.",
  equipment:"This upgrade keeps its level and bonuses.",
};
const targets:Record<keyof Surfaces,string>={floor:"Floor",walls:"Walls",trim:"Trim"};
function parts(p:Piece):Partial<Record<Part,string>>{
  if(p.suite)return {body:"Equipment", detail:"Detail", base:"Base", panel:"Walls", frame:"Frame"};
  if(isRoom(p))return {
    body:({private:"Desk",lounge:"Sofa",kitchen:"Cabinets"} as Record<string,string>)[p.kind]??"Table",
    detail:p.kind==="lounge"?"Cushions":p.kind==="kitchen"?"Counter":"Chair",
    base:"Floor", panel:"Walls",frame:"Frame",
  };
  if(isWall(p))return {body:"Panel",detail:"Frame"};
  if(p.kind==="desk")return {body:"Top",detail:"Chair",base:"Base"};
  if(p.kind==="sofa")return {body:"Sofa",detail:"Cushions",base:"Rug"};
  if(p.kind==="plant")return {body:"Planter"};
  if(p.kind==="board")return {body:"Stand",detail:"Board"};
  return {body:"Body",detail:"Detail",base:"Frame"};
}
export default function OfficeStudio({site,title,wins,close}:{site:number;title:string;wins:number;close:()=>void}){
  const [state]=useState(useGameStore.getState);
  const {office,funding,totalProjectsCompleted}=state;
  const [employees]=useState(()=>contributors(state));
  const {size}=office;
  const [history,setHistory]=useState<Draft[]>(()=>[{
    items:furnishedFloor(office,employees,site),
    surfaces:office.finishes?.[site]?.surfaces??office.design?.surfaces??{},
  }]);
  const [index,setIndex]=useState(0);
  const {items,surfaces}=history[index];
  const [id,setId]=useState("");
  const [tool,setTool]=useState<Tool>();
  const [part,setPart]=useState<Part>("body");
  const [surface,setSurface]=useState<keyof Surfaces>("floor");
  const [library,setLibrary]=useState(true);
  const [message,notify]=useState("");
  const [failed,setFailed]=useState(false);
  const viewport=useRef<HTMLDivElement>(null);
  const {opaque,toggle:toggleWalls}=useOfficeWalls();
  const studio=useRef<ReturnType<typeof createStudio>>(null);
  const tray=useRef<number|null>(null);
  const focus=items.find(p=>p.id===id);
  const finish=focus?focus.paint?.[part]:surfaces[surface];
  const {error}=inspectPlan(size,items);
  const initial=history[0];
  function select(next:string){
    if(next!==id)setPart("body");
    setId(next);setLibrary(false);setTool(undefined);notify("");
  }
  function commit(draft:Draft){
    setHistory([...history.slice(0,index+1),draft]);setIndex(index+1);notify("");
  }
  function move(piece:Piece){
    const next=items.some(q=>q.id===piece.id)
      ?items.map(q=>q.id===piece.id?piece:q):[...items,piece];
    const issue=inspectPlan(size,next).error;
    if(issue&&!error){notify(issue);return;}
    commit({items:next,surfaces});select(piece.id);
  }
  function paint(value?:Finish) {
    if(focus)move({...focus,paint:{...focus.paint,[part]:value}});
    else commit({items,surfaces:{...surfaces,[surface]:value}});
  }
  function step(n:number) {
    const next=Math.max(0,Math.min(history.length-1,index+n));
    if(!history[next].items.some(p=>p.id===id)){setId("");setPart("body");}
    setIndex(next);notify("");setTool(undefined);
  }
  function remove(){
    if(!focus||isCore(focus))return;
    commit({items:items.filter(p=>p.id!==id),surfaces});select("");setLibrary(true);
  }
  function rotate(){if(focus)move({...focus,turn:(focus.turn+1)%4});}
  const onMove=useEffectEvent(move);
  const onSelect=useEffectEvent(select);
  useEffect(()=>{
    const game=useGameStore.getState();
    if(!game.isPaused)game.togglePause();
    try {
      studio.current=createStudio(viewport.current!,{
        size,companyName:state.companyName,upgrades:office.installedUpgrades,
        employees:employees.map(e=>({...e,working:e.id===founderId || state.projects.some(p=>p.team.includes(e.id)),
          workspace:e.id===founderId ? state.founder?.workspace??standardWorkspace : undefined})),
        organization:office.organization,
        design:office.design??defaultDesign,night:!!office.design?.night,assignments:office.assignments,finishes:office.finishes,
        floorPlans:{[site]:initial.items},launches:totalProjectsCompleted,wins,rounds:funding.deals.length,stake:ownership(funding.deals),
      },site,{select:id=>onSelect(id),move:p=>onMove(p),message:notify});
    }catch(e){console.error("Unable to open 3D studio",e);setFailed(true);}
    return ()=>{
      studio.current?.dispose();studio.current=null;
      if(!game.isPaused&&useGameStore.getState().isPaused)game.togglePause();
    };
  },[office,employees,funding,initial,site,size,totalProjectsCompleted,wins,state]);
  useEffect(()=>{studio.current?.setWalls(opaque);},[opaque,office,employees,funding,initial,site,size,totalProjectsCompleted,wins,state]);
  useEffect(()=>{studio.current?.sync(items,surfaces,id,tool);},[items,surfaces,id,tool]);
  function save(){
    if(useGameStore.getState().saveFloor(site,items,surfaces))close();
    else notify("Check desk and doorway access before applying changes.");
  }
  const desks=items.filter(p=>p.kind==="desk"&&p.occupantId);
  return <Modal title={"Design in 3D · "+title} onClose={close}>
    <div className="studio" onKeyDown={e=>{
      if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="z"){e.preventDefault();step(e.shiftKey?1:-1);return;}
      if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();remove();}
      if(e.key.toLowerCase()==="r")rotate();
      const n=({ArrowLeft:[-.25,0],ArrowRight:[.25,0],ArrowUp:[0,-.25],ArrowDown:[0,.25]} as Record<string,number[]>)[e.key];
      if(focus&&n){e.preventDefault();move({...focus,x:focus.x+n[0],z:focus.z+n[1]});}
    }}>
      <div className="studio-stage">
        <div ref={viewport} className="studio-canvas"/>
        {failed && <p>3D unavailable. Close this window and use Edit floor to change the layout.</p>}
        <div className="studio-camera">
          <button onClick={()=>studio.current?.reset()}>Perspective</button>
          <button onClick={()=>studio.current?.reset(true)}>Top view</button>
          <button aria-pressed={opaque} onClick={toggleWalls} title={opaque?"Return to cutaway":"Show four opaque walls"}>4 walls</button>
          <button aria-label="Zoom out" onClick={()=>studio.current?.zoom(1.2)}>−</button>
          <button aria-label="Zoom in" onClick={()=>studio.current?.zoom(.83)}>+</button>
        </div>
        <div className="studio-help">{tool?"Place "+catalog[tool].name.toLowerCase()+" on the floor":focus?"Drag to move · R to rotate · Arrow keys to nudge":"Drag furniture to move · Drag open space to orbit · Scroll to zoom"}</div>
      </div>
      <aside>
        <div className="studio-row studio-tabs">
          <button aria-pressed={library} onClick={()=>{select("");setLibrary(true);}}>Build</button>
          <button aria-pressed={!library} onClick={()=>{select("");}}>Finishes</button>
        </div>
        {library?<><p>Drag from the tray or pick a piece and tap the floor.</p>
          {(["Rooms","Furnishings"] as const).map((label,i)=><div key={label}>
            <h3>{label}</h3>
            <div className="studio-tray">{(Object.keys(catalog) as Tool[]).filter(t=>isRoom(fixture(t,"",0,0))===!i).map(t=>{
              const p=fixture(t,"",0,0);
              return <button key={t} aria-pressed={tool===t} onPointerDown={e=>{
                if(e.button!==0)return;
                e.currentTarget.setPointerCapture(e.pointerId);tray.current=e.pointerId;
              }} onPointerMove={e=>{if(e.pointerId===tray.current)studio.current?.tray(t,e.clientX,e.clientY);}}
              onPointerCancel={()=>{tray.current=null;studio.current?.tray(t,-1,-1);}}
              onPointerUp={e=>{
                if(e.pointerId!==tray.current)return;
                tray.current=null;
                if(!studio.current?.tray(t,e.clientX,e.clientY,true)){notify("");setTool(tool===t?undefined:t);}
              }} onClick={e=>{if(!e.detail)setTool(tool===t?undefined:t);}}>
                <svg aria-hidden="true" viewBox={[-p.w*.6,-p.w*.6,p.w*1.2,p.w*1.2].join(" ")}><PlanSymbol p={p}/></svg>{p.name}
              </button>;
            })}</div>
          </div>)}
          {tool&&<p>{tips[tool]??"Select a placed piece to change its finish."}</p>}
        </>:<>
          <h3>Customize</h3>
          <select aria-label="Edit object" value={id} onChange={e=>select(e.target.value)}>
            <option value="">Office surfaces</option>
            {items.map((p,i)=><option key={p.id} value={p.id}>{p.kind==="desk"?"Desk · ":""}{displayName(p,items)} · {i+1}</option>)}
          </select>
          {focus&&<>
            <div className="studio-row">
              <button onClick={rotate}>Rotate 90°</button>
              {!isCore(focus)&&<button onClick={remove}>Remove</button>}
            </div>
            {isWall(focus)&&<div className="studio-row">
              <button aria-label="Shorten" disabled={focus.w<=.5} onClick={()=>move({...focus,w:focus.w-.25})}>−</button>
              <span>{focus.w.toFixed(2)} m</span>
              <button aria-label="Lengthen" onClick={()=>move({...focus,w:focus.w+.25})}>+</button>
            </div>}
            {focus.kind==="private"&&<>
              <h3>Assigned desk</h3>
              <select aria-label="Assigned desk" value={focus.ownerId??""} onChange={e=>move({...focus,ownerId:e.target.value||undefined})}>
                <option value="">Shared focus space</option>
                {desks.map(d=><option key={d.id} value={d.occupantId}
                  disabled={items.some(p=>p.id!==id&&p.ownerId===d.occupantId)}>{d.name}</option>)}
              </select>
            </>}
          </>}
          <div className="studio-row studio-parts">
            {Object.entries(focus?parts(focus):targets).map(([key,label])=><button key={key}
              aria-pressed={key===(focus?part:surface)} onClick={()=>focus?setPart(key as Part):setSurface(key as keyof Surfaces)}>{label}</button>)}
          </div>
          <h3>Material</h3>
          <div className="studio-samples">
            {Object.entries(materials).map(([name,color])=><button key={name} aria-pressed={finish?.material===name}
              onClick={()=>paint({material:name as Finish["material"],color:finish?.tinted?finish.color:color,tinted:finish?.tinted})}><i className={"sample-"+name} style={{backgroundColor:color}}/>{name}</button>)}
          </div>
          <h3>Color</h3>
          <div className="studio-swatches">
            {Object.entries(colors).map(([name,color])=><button key={name} style={{backgroundColor:color}} title={name}
              aria-label={name} aria-pressed={finish?.color===color} onClick={()=>paint({color,tinted:true,material:finish?.material??"Matte"})}/>)}
          </div>
          <div className="studio-row">
            <label><input aria-label="Custom color" type="color" value={finish?.color??"#e0dccc"}
              onChange={e=>paint({color:e.target.value,tinted:true,material:finish?.material??"Matte"})}/>{finish?.color??"Custom"}</label>
            <button disabled={!finish} onClick={()=>paint()}>Reset</button>
          </div>
          <p>{focus?tips[focus.kind]:"Pick a piece in the office to style its individual surfaces."}</p>
        </>}
      </aside>
      <footer>
        <button disabled={!index} onClick={()=>step(-1)}>Undo</button>
        <button disabled={index===history.length-1} onClick={()=>step(1)}>Redo</button>
        <span role="status" className={message||error?"studio-error":""}>{message||error||"Routes clear · 0.25 m grid"}</span>
        <Button variant="ghost" onClick={close}>Cancel</Button>
        <Button variant="primary" icon="check" disabled={!!error||failed} onClick={save}>Apply design</Button>
      </footer>
    </div>
  </Modal>;
}
