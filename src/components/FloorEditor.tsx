import { contributors } from "../data/contributors";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { accessPoints, catalog, displayName, fixedAreas, hallwaySpans, fixture, isCore, isRoom, isWall,
  snap, widths, type Piece, type Point, type Tool } from "../data/floorPlan";
import { inspectPlan, furnishedFloor } from "../data/walkGrid";
import { useGameStore } from "../store/gameStore";
import { Button, Modal } from "./ui/Primitives";
import "./floorEditor.css";

export function PlanSymbol({p}:{p:Piece}) {
  const {w,d,kind}=p;
  if(isWall(p)) return <>
    <rect x={-w/2} y={-.09} width={w} height={.18} fill={kind==="glass"?"#9ee0df":"#414f53"} stroke="#304750" strokeWidth=".04"/>
    {[-1,1].map(i=><circle key={i} cx={i*w/2} r=".085" fill="#304750"/>)}
  </>;
  if(kind==="plant") return <>
    <circle r=".35" fill="#a56541"/>
    {[0,60,120,180,240,300].map(i=><ellipse key={i} rx=".13" ry=".24" cy=".14" transform={`rotate(${i})`} fill={i%120?"#639159":"#376955"}/>)}
    <circle r=".1" fill="#adc870"/>
  </>;
  if(kind==="desk") return <g transform={`scale(${p.scale})`}>
    {p.cubicle && <path d="M-.91 .16V-.94H.91V.16" stroke="#385150" strokeWidth=".075" fill="none"/>}
    <rect x="-.88" y="-.81" rx=".09" width="1.76" height=".95" fill={p.paint?.body?.color??"#cc9765"} stroke="#76583c" strokeWidth=".04"/>
    <rect x="-.51" y="-.68" width="1.02" height=".14" rx=".04" fill="#263d44"/>
    <rect x="-.34" y="-.29" width=".68" height=".22" rx=".04" fill="#f1e6ca"/>
    <circle cx=".62" cy="-.35" r=".11" fill="#2f6f65"/>
    <rect x="-.37" y=".18" width=".74" height=".71" rx=".18" fill="#446763"/>
    <rect x="-.4" y=".69" width=".8" height=".2" rx=".08" fill="#203e3c"/>
  </g>;
  if(isRoom(p)) return <>
    <rect x={-w/2} y={-d/2} width={w} height={d} fill={p.paint?.base?.color??"#accbc3"}/>
    <path d={`M-.65 ${d/2}H${-w/2}V${-d/2}H${w/2}V${d/2}H.65`} fill="none" stroke="#335b60" strokeWidth=".13"/>
    <path d={`M-.65 ${d/2}H.65`} stroke="#2e7f72" strokeWidth=".06" strokeDasharray=".14 .09"/>
    <rect x="-1" y="-1.68" width="2" height=".14" fill="#203e3c"/>
    {kind==="kitchen"?<>
      <rect x="-1.61" y="-1.62" width="3.22" height=".82" fill="#fbf4d4"/>
      <rect x="-.61" y="-1.48" width=".53" height=".53" rx=".1" fill="#536169"/>
      <rect x=".87" y="-1.62" width=".74" height=".82" fill="#859b9c"/>
      <circle cx="-1.13" cy="-1.2" r=".29" fill="#7aa7ac"/>
      <path d="M-.6.04h.93v.47a.47.47 0 0 1-.93 0Z M.33.16h.2a.2.2 0 0 1 0 .4h-.2" fill="#faf6e5" stroke="#496967" strokeWidth=".09"/>
    </>:kind==="private"?<g transform="translate(0 -.42)"><PlanSymbol p={{...p,kind:"desk",scale:1.2}}/></g>
    :kind==="lounge"?<g transform="translate(0 -.73)"><PlanSymbol p={{...p,kind:"sofa"}}/><circle cx="1.32" cy=".44" r=".29" fill="#ad734b"/></g>
    :<><rect x="-.93" y="-.56" width="1.86" height="1.12" rx=".11" fill="#cd9562" stroke="#8a603e" strokeWidth=".05"/>
    {[[0,-.94],[-.5,.94],[.5,.94]].map(([x,y])=><rect key={x} x={x-.33} y={y-.31} rx=".13" width=".66" height=".62" fill="#345752"/>)}
    <rect x="-.62" y="-.25" width=".54" height=".4" fill="#faf2d6" transform="rotate(9)"/>
    <circle cx=".61" cy=".2" r=".13" fill="#497572"/></>}
  </>;
  if(kind==="sofa") return <>
    <rect x="-1.1" y="-.56" width="2.2" height=".96" rx=".15" fill="#9d533f"/>
    {[-.45,.45].map(x=><rect key={x} x={x-.428} y="-.34" width=".856" height=".69" rx=".08" fill={p.paint?.body?.color??"#df8e61"}/>)}
  </>;
  if(kind==="board") return <>
    <rect x="-.86" y="-.57" width="1.72" height=".36" rx=".04" fill="#f9faf3" stroke="#385150" strokeWidth=".065"/>
    {["#e3ab55","#d06d51","#509d9e"].map((c,i)=><rect key={c} x={-.58+i*.42} y="-.47" width=".27" height=".17" fill={c}/>)}
  </>;
  return <>
    <rect x={-w/2} y={-d/2} width={w} height={d} rx=".12" fill="#537381"/>
    {p.suite && <>
      <path d={`M-.65 ${d/2}H${-w/2}V${-d/2}H${w/2}V${d/2}H.65`} fill="none" stroke="#263d44" strokeWidth=".13"/>
      <path d={`M-.65 ${d/2}H.65`} stroke="#2e7f72" strokeWidth=".06" strokeDasharray=".14 .09"/>
    </>}
    <rect x={-.43*w} y={-.41*d} width={.86*w} height={d*.22} rx=".04" fill="#afcad0"/>
    <path d={`M-.16 ${d*.31}h.32l-.16 .16Z`} fill="#fff"/>
  </>;
}

type Drag = {start:Point;piece:Piece; mode:"add"|"move"|"draw"|"palette";pointer:number};
const tools = Object.keys(catalog) as Tool[];
const newPiece=(tool:Tool,x:number,z:number)=>fixture(tool,"fit-"+crypto.getRandomValues(new Uint32Array(3)).join("-"),snap(x),snap(z));
const replace=(items:Piece[],piece:Piece)=>[...items.filter(p=>p.id!==piece.id),piece];

export default function FloorEditor({site,title,close}:{site:number;title:string;close:()=>void}) {
  const {office}=useGameStore.getState();
  const employees=contributors(useGameStore.getState());
  const size=office.size,w=widths[size],d=w*.72;
  const [initial]=useState(()=>furnishedFloor(office,employees,site));
  const [history,setHistory]=useState([initial]);
  const [cursor,setCursor]=useState(0);
  const [selected,select]=useState("");
  const [tool,setTool]=useState<Tool>();
  const [ghost,preview]=useState<Piece>();
  const [message,notify]=useState("");
  const [reset,setReset]=useState(false);
  const drag=useRef<Drag|null>(null);
  const svg=useRef<SVGSVGElement>(null);
  const items=history[cursor];
  const shown=ghost?[ghost,...items.filter(p=>p.id!==ghost.id)]:items;
  const focus=ghost??items.find(p=>p.id===selected);
  const {error,id,grid}=inspectPlan(size,shown);
  const access=focus && accessPoints(focus)[0];
  const path=access?grid.path(access):[];
  useEffect(()=>{
    const game=useGameStore.getState();
    if(!game.isPaused) game.togglePause();
    return ()=>{ if(!game.isPaused && useGameStore.getState().isPaused) game.togglePause(); };
  },[]);
  function commit(pieces:Piece[],pick="") {
    setHistory([...history.slice(0,cursor+1),pieces]);
    setCursor(cursor+1);select(pick);notify("");setReset(false);
  }
  function move(p:Piece) {
    const next=replace(items,p);
    const check=inspectPlan(size,[p,...items.filter(q=>q.id!==p.id)]);
    if(check.error && !inspectPlan(size,items).error) {notify(check.error);return;}
    commit(next,p.id);setTool(undefined);
  }
  function coordinates(e:PointerEvent) {
    const box=svg.current!.getBoundingClientRect();
    return {x:((e.clientX-box.left)/box.width-.5)*w,z:((e.clientY-box.top)/box.height-.5)*d};
  }
  function begin(e:PointerEvent,mode:Drag["mode"],piece:Piece) {
    if(e.button!==0 || drag.current) return;
    e.stopPropagation();
    (mode==="move" ? svg.current! : e.currentTarget).setPointerCapture(e.pointerId);
    drag.current={start:coordinates(e),mode,piece,pointer:e.pointerId};
    notify("");
    if(mode==="move") {select(piece.id);setTool(undefined);}
  }
  function candidate(e:PointerEvent) {
    const active=drag.current;
    if(!active || e.pointerId!==active.pointer) return;
    const {piece,mode,start}=active;
    const {x,z}=coordinates(e);
    if(mode==="palette" && (Math.abs(x)>w/2 || Math.abs(z)>d/2)) return;
    if(mode==="move") {
      if(Math.hypot(x-start.x,z-start.z)<.08) return;
      return {...piece,x:snap(piece.x+x-start.x),z:snap(piece.z+z-start.z)};
    }
    if(mode==="draw") {
      const dx=snap(x)-snap(start.x), dz=snap(z)-snap(start.z);
      if(Math.max(Math.abs(dx),Math.abs(dz))>=.5) return Math.abs(dx)>=Math.abs(dz)
        ? {...piece,x:piece.x+dx/2,w:Math.abs(dx)} : {...piece,z:piece.z+dz/2,w:Math.abs(dz),turn:1};
    }
    return {...piece,x:snap(x),z:snap(z)};
  }
  function historyStep(n:number) {
    setCursor(Math.max(0,Math.min(history.length-1,cursor+n)));
    preview(undefined);select("");notify("");setTool(undefined);setReset(false);
  }
  function remove() {
    if(focus && !isCore(focus)) commit(items.filter(p=>p.id!==focus.id));
  }
  function rotate() {if(focus)move({...focus,turn:(focus.turn+1)%4});}
  function save() {
    if(useGameStore.getState().saveFloor(site,reset?undefined:items)) close();
    else notify("Layout changed. Check each desk and doorway.");
  }
  const hint=tool==="wall"||tool==="glass"?"Drag across the plan to draw a wall.":tool?"Tap the floor to place "+catalog[tool].name.toLowerCase()+"."
    :focus?"Drag to move · R to rotate · Arrow keys to nudge":"Drag a piece or choose an item to place.";
  return <Modal title={"Floor planner · "+title} onClose={close}>
    <div className="floor-editor"
      onPointerMove={e=>{if(drag.current)preview(candidate(e));}}
      onPointerCancel={()=>{drag.current=null;preview(undefined);}}
      onPointerUp={e=>{
        if(drag.current?.pointer!==e.pointerId)return;
        const p=candidate(e);drag.current=null;preview(undefined);
        if(p)move(p);
      }}
      onKeyDown={e=>{
        if(drag.current)return;
        if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="z") {e.preventDefault();historyStep(e.shiftKey?1:-1);return;}
        if(!focus)return;
        if(e.key==="Delete"||e.key==="Backspace") {e.preventDefault();remove();}
        if(e.key.toLowerCase()==="r") rotate();
        const nudge=({ArrowLeft:[-.25,0],ArrowRight:[.25,0],ArrowUp:[0,-.25],ArrowDown:[0,.25]} as Record<string,number[]>)[e.key];
        if(nudge) {e.preventDefault();move({...focus,x:focus.x+nudge[0],z:focus.z+nudge[1]});}
      }}>
      <aside>
        <div className="blueprint-tools">{tools.map(t=>{
          const p=fixture(t,"sample",0,0);
          return <button key={t} aria-pressed={tool===t}
            onPointerDown={e=>begin(e,"palette",newPiece(t,0,0))}
            onClick={e=>{
              if(e.detail && svg.current && e.clientX>=svg.current.getBoundingClientRect().left && e.clientX<=svg.current.getBoundingClientRect().right && e.clientY>=svg.current.getBoundingClientRect().top && e.clientY<=svg.current.getBoundingClientRect().bottom)return;
              select("");notify("");setTool(tool===t?undefined:t);
            }}>
            <svg aria-hidden="true" viewBox={`${-p.w*.62} ${-p.w*.62} ${1.24*p.w} ${1.24*p.w}`}><PlanSymbol p={p}/></svg>
            {p.name}
          </button>;
        })}</div>
        <p>Drag from this tray or tap to place. Use the area buttons below the office to buy upgrades.</p>
        <button className="restore-floor" onClick={()=>{commit(furnishedFloor(office,employees,site,true));setReset(true);setTool(undefined);}}>Restore original layout</button>
      </aside>
      <section>
        <div className="plan-bar">
          <span>{focus?focus.name+" · "+focus.w.toFixed(2)+" × "+focus.d.toFixed(2)+" m":"Grid · 0.25 m"}</span>
          <button disabled={!focus} onClick={rotate}>Rotate</button>
          <button disabled={!focus||isCore(focus)} onClick={remove}>Remove</button>
          <button disabled={!cursor} onClick={()=>historyStep(-1)}>Undo</button>
          <button disabled={cursor===history.length-1} onClick={()=>historyStep(1)}>Redo</button>
        </div>
        <svg ref={svg} className="plan-sheet" style={{cursor:tool?"crosshair":"default"}} tabIndex={0}
          aria-label="Floor plan" role="group" viewBox={`${-w/2} ${-d/2} ${w} ${d}`}
          onPointerDown={e=>{
            svg.current?.focus({preventScroll:true});
            if(!tool) {select("");notify("");return;}
            const {x,z}=coordinates(e);
            const p=newPiece(tool,x,z);
            begin(e,isWall(p)?"draw":"add",p);
          }}>
          <defs>
            <pattern id="quarter" width=".25" height=".25" patternUnits="userSpaceOnUse">
              <path d="M0 .25V0H.25" stroke="#d2d6c8" fill="none" strokeWidth=".014"/>
            </pattern>
            <pattern id="metre" width="1" height="1" patternUnits="userSpaceOnUse">
              <rect width="1" height="1" fill="url(#quarter)"/>
              <path d="M0 1V0H1" stroke="#bdc6ba" fill="none" strokeWidth=".027"/>
            </pattern>
            <pattern id="reserved" width=".19" height=".19" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
              <rect width=".19" height=".19" fill="#d3d8ca"/><path d="M0 0V.19" stroke="#acb6a9" strokeWidth=".055"/>
            </pattern>
          </defs>
          <rect x={-w/2} y={-d/2} width={w} height={d} fill="url(#metre)"/>
          {hallwaySpans(size).map(([x,z,width,length,across],i)=><rect key={i}
            x={x-(across?length:width)/2} y={z-(across?width:length)/2} width={across?length:width} height={across?width:length}
            fill="#9b7945" fillOpacity=".15" pointerEvents="none"/>)}
          {fixedAreas(size).map((r,i)=><rect key={i} x={r.x-r.w/2} y={r.z-r.d/2} width={r.w} height={r.d} fill="url(#reserved)"/>)}
          <text y={d/2-.36} textAnchor="middle" fontSize={w*.018} letterSpacing=".045" fontWeight="700" fill="#455b53">{site?"LIFTS  /  KEEP CLEAR":"ENTRANCE  /  KEEP CLEAR"}</text>
          {shown.map(p=><g key={p.id} transform={`translate(${p.x} ${p.z})`}
            className="plan-piece" pointerEvents={tool?"none":"all"} tabIndex={0} role="button"
            aria-label={p.kind==="desk"?"Desk · "+displayName(p,items):"Placed "+displayName(p,items)} onFocus={()=>{if(!drag.current)select(p.id);}}
            onPointerDown={e=>{if(!tool){svg.current?.focus({preventScroll:true});begin(e,"move",p);}}}
            onKeyDown={e=>{if(e.key==="Enter"||e.key===" ")select(p.id);}}>
            <title>{displayName(p,items)}</title>
            <g transform={`rotate(${90*p.turn})`}>
              <rect x={-p.w/2} y={-Math.max(.4,p.d)/2} width={p.w} height={Math.max(.4,p.d)} fill="transparent"/>
              <PlanSymbol p={p}/>
              {(p.id===focus?.id||id===p.id)&&<rect x={-p.w/2-.04} y={-p.d/2-.04} width={p.w+.08} height={p.d+.08}
                rx=".08" fill={id===p.id?"#d445302e":"#97e5b024"} stroke={id===p.id?"#c84633":"#158470"} strokeWidth=".07"/>}
            </g>
            {(p.kind==="desk"||p.kind==="equipment")&&<text textAnchor="middle" fill="white" stroke="#213632" strokeWidth=".065"
              paintOrder="stroke" fontSize={Math.min(p.w/6,.255)} y=".075" fontWeight="650">{p.kind==="desk"?displayName(p,items).split(" ")[0]:p.name.slice(0,16)}</text>}
          </g>)}
          {!!path.length && <polyline pointerEvents="none" points={path.map(p=>p.x+","+p.z).join(" ")} stroke="#00836f" strokeWidth=".066" strokeDasharray=".14 .09" strokeLinecap="round" fill="none"/>}
        </svg>
        <div className="plan-caption"><span>{hint}</span><span>{w} × {d.toFixed(1)} m</span></div>
      </section>
      <footer>
        <span role="status" className={error||message?"plan-alert":""}>
          {message||error||(reset?"Original layout will be restored.":path.length?"Route to the entrance is clear.":"Routes clear · No charge for layout changes")}
        </span>
        <Button variant="ghost" onClick={close}>Cancel</Button>
        <Button variant="primary" icon="check" disabled={!!ghost||!!error&&!reset} onClick={save}>Apply layout</Button>
      </footer>
    </div>
  </Modal>;
}
