import { defaultFounder } from "../data/founder";
import type { Employee } from "../store/gameStore";
import { leasePlans } from "../data/walkGrid";
import { founderMember, founderId } from "../data/contributors";
import { eastTenant } from "../data/fifthFloor";
import { officeTours } from "../scene/officeTours";
import { useEffect, useMemo, useRef, useState } from 'react';
import { calculateTotalEffects, getLayoutById, getUpgradesForSlot, companyLayouts, type OfficeSizeId } from '../data/officeLayouts';
import { createOfficeScene, type JourneyStatus, type OfficeSceneController } from '../scene/createOfficeScene';
import { widths } from '../data/floorPlan';
import { officeSites } from '../data/officeSites';

import { purposes, ridingTogether, scheduleOffice, type Moment } from "../store/teamStories";
import CompanyNameDialog from '../components/CompanyNameDialog';
import { defaultCompanyName } from '../data/company';
import './OfficeStudy.css';

const presets: Record<string,string> = {
  workshop:'server_closet', meeting:'meeting_booth', conf_room:'conference_room', training:'conference_room',
  board_room:'conference_room', summit:'conference_room', auditorium:'conference_room', den:'nap_corner',
  quiet_room:'nap_corner', recovery:'nap_corner', gym:'full_gym', lounge:'game_corner', game_room:'game_corner',
  recreation:'game_corner', lobby_ground:'lobby', lobby:'lobby', entrance:'reception_desk', reception:'reception_desk',
  terrace:'snack_bar', cafe:'coffee_corner', archives:'storage_closet', lab:'meeting_booth',
};


/** Development-only fixtures: no store import, storage access or game actions. */
export default function OfficeStudy() {
  const [size, setSize] = useState<OfficeSizeId>(() => {
    const stage=new URLSearchParams(location.search).get("stage");
    return stage==="building" || stage==="campus" || stage==="large" ? stage : "medium";
  });
  const [journeys,setJourneys]=useState<JourneyStatus[]>([]);
  const [params]=useState(()=>new URLSearchParams(location.search));
  const prefer=params.get("follow");
  const [watchTrips,setWatchTrips]=useState(prefer==="trips" || prefer==="shuttle" || prefer==="outdoors");
  const riders=useRef<HTMLDivElement>(null);
  const [tracking,setTracking]=useState<string>();
  const [activity,setActivity]=useState<Moment[]>([]);
  const invite=useRef<Moment | undefined>(undefined);
  const [invited,setInvited]=useState(false);
  const refresh=useRef<(() => void) | undefined>(undefined);
  const [companyName,setCompanyName] = useState(defaultCompanyName);
  const [renaming,setRenaming] = useState(false);
  const officeLayouts=companyLayouts(companyName);
  const [opaque,setOpaque]=useState(false);
  const [night, setNight] = useState(false);
  const [animated, setAnimated] = useState(true);
  const [full, setFull] = useState(true);
  const [upgraded, setUpgraded] = useState(true);
  const [vacant,setVacant] = useState(false);
  const [floor,setFloor] = useState<number>();
  const sites=officeSites(size);
  const tours=size==="hacker_den" ? [] : officeTours[size];
  const site=floor===0 ? undefined : sites.find(s=>s.id===floor) ?? sites[0];
  const [selected, setSelected] = useState<string | null>(null);
  const [choices, setChoices]=useState<Record<string,string>>({});
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<OfficeSceneController | null>(null);
  const layout = getLayoutById(size)!;
  const upgrades = useMemo(() => layout.slots.flatMap((slot) => {
    if(vacant) return [];
    const options = getUpgradesForSlot(slot.type, size);
    const choice=options.find(o=>o.id===choices[size+"/"+slot.id]);
    const upgrade = choice ?? (slot.type === 'workstation'
      ? options.find((option) => option.id === (upgraded ? 'dev_workstations' : 'basic_desks'))
      : options.find(option=>option.id===presets[slot.id]) ?? options.find((option) => option.id === ({ amenity: upgraded ? 'full_kitchen' : 'coffee_corner', infrastructure: 'server_room', executive: 'exec_office', wellness: 'meditation_space', utility: 'storage_closet' } as Record<string, string>)[slot.type]) ?? options[0]);
    // Base capacity study leaves workstations unupgraded, with furnished amenities.
    return upgrade && (slot.type !== 'workstation' || upgraded || choice)
      ? [{ slotId: slot.id, upgradeId: upgrade.id, level: upgraded ? upgrade.maxLevel : 1 }]
      : [];
  }), [layout, size, upgraded, vacant, choices]);
  const slot=layout.slots.find(s=>s.id===selected);
  const picked=upgrades.find(u=>u.slotId===selected);
  const kind=purposes[picked?.upgradeId as keyof typeof purposes];
  const capacity = layout.baseCapacity + calculateTotalEffects(upgrades).capacity;
  const employees = useMemo<Employee[]>(() => {
    const names=["Taylor","Morgan","Casey","Riley","Cameron","Avery","Devon","Ari","Jordan","Remy","Sam","Drew"];
    const surnames=["Park","Chen","Lee","Flores","Singh","Reyes","Green","Kim","Rossi","Ortega","Patel","Jones","Martin","Ali","Price"];
    const roles = ["engineer","designer","researcher","manager"] as const;
    const founder=founderMember(defaultFounder);
    const staff = Array.from({length:full?capacity:0},(_,i)=>({
      id:"study-"+(i+1),name:names[i%names.length]+" "+surnames[Math.floor(i/names.length)],
      portrait:(i+1)%50,role:roles[i%roles.length],skills:founder.skills,traits:[],morale:85,salary:0,
    }));
    return [founder,...staff];
  }, [full,capacity]);
  const plans=useMemo(()=>leasePlans({size,installedUpgrades:upgrades},employees),[size,upgrades,employees]);
  const width=widths[size];
  useEffect(() => {
    if (!host.current) return;
    let elapsed=0, last="";
    setJourneys([]);
    setTracking(undefined);
    invite.current=undefined;
    setInvited(false);
    const projects=["Pocket Atlas","Signal Garden","Open Studio"].map((name,i)=>({
      id:"demo"+i,name,team:employees.slice(i*3,i*3+3).map(e=>e.id),progress:0,maxProgress:100,
    })).filter(p=>p.team.length);
    function update(second:number) {
      scene.projects(projects.map((p,i)=>({...p,progress:(68+42*i+Math.floor(second/(2+i)))%101})));
      elapsed=second;
      const scheduled=scheduleOffice(employees,{size,installedUpgrades:upgrades},plans,second);
      const demo=invite.current;
      const next=demo ? [demo,...scheduled.filter(m=>m.slotId!==demo.slotId && !m.ids.some(id=>demo.ids.includes(id)))] : scheduled;
      const key=JSON.stringify(next);
      if(key===last)return;
      last=key;
      scene.routine(next);
      setActivity(next);
    }
    const scene=createOfficeScene(host.current,{
      size,companyName,upgrades,night,launches:0,wins:0,rounds:0,stake:100,onOfficeSecond:update,
      employees:employees.map(e=>({id:e.id,name:e.name,role:e.role,working:true,
        workspace:e.id===founderId?{desk:"Walnut",keepsake:"Launch trophy",office:"Pacific"}:undefined,
        portrait:e.id===founderId?defaultFounder.portrait:e.portrait})),
    },id=>{setWatchTrips(false);setTracking(undefined);setSelected(id);},()=>{},true,undefined,undefined,setJourneys);
    controller.current=scene;
    refresh.current=()=>update(elapsed);
    update(0);
    return () => { refresh.current=undefined;controller.current=null;scene.dispose(); };
  }, [size, upgrades, employees, night, companyName, plans]);
  useEffect(() => { controller.current?.setWalls(opaque);controller.current?.setDoorOpen(!opaque); }, [opaque,size,upgrades,employees,night,companyName]);
  useEffect(() => { controller.current?.viewSite(site?.id ?? 0); }, [site?.id, size, upgrades, employees, night, companyName]);
  useEffect(()=>{
    const board=params.get("display");
    if(board==="projects" || board==="photos" && size==="building")controller.current?.display(board);
  },[params,size]);
  useEffect(()=>{ if(riders.current)riders.current.scrollLeft=0; },[tracking]);
  useEffect(() => { controller.current?.select(selected); }, [selected, size, upgrades, employees, night, companyName]);
  useEffect(()=>{
    if(selected && picked) controller.current?.showUpgrade(selected,true);
  },[selected,picked,employees,night,companyName]);
  function follow(id?:string) {
    setTracking(id);
    setWatchTrips(false);
    if(id)controller.current?.follow(id);
  }
  useEffect(()=>{
    if(!watchTrips || !journeys.length)return;
    const current=journeys.find(j=>j.id===tracking);
    const priority=journeys.filter(j=>prefer==="shuttle"?j.shuttle:prefer==="outdoors" && j.outside);
    if(priority.length){
      if(current && priority.includes(current))return;
      const pick=priority.find(j=>j.phase===j.outside || j.phase==="Riding shuttle")??priority[0];
      setTracking(pick.id);
      controller.current?.follow(pick.id);
      return;
    }
    if(current && (!current.outside || !journeys.some(j=>j.meeting)))return;
    const traveler=journeys.find(j=>j.meeting && j.from) ?? journeys.find(j=>j.phase==="Crossing plaza" || j.phase==="Riding lift")
      ?? journeys.find(j=>j.from) ?? journeys[0];
    setTracking(traveler.id);
    controller.current?.follow(traveler.id);
  },[journeys,tracking,watchTrips,prefer]);
  function demonstrate(){
    if(!kind || !selected) return;
    const ids=employees.slice(0,kind==="game"||kind==="meeting"?2:1).map(e=>e.id);
    setInvited(true);
    invite.current={kind,slotId:selected,ids,title:picked ? slot!.name : "Visit",line:""};
    refresh.current?.();
    setAnimated(true);
  }
  // Reapply after scene changes, without rebuilding the renderer on play/pause.
  useEffect(() => { controller.current?.setSimulation(!animated, 1); }, [animated, size, upgrades, employees, night, companyName]);

  const visiblePieces=plans[site?.id??0]??[];
  const here=activity.filter(m=>m.slotId ? visiblePieces.some(p=>p.id===m.slotId) : visiblePieces.some(p=>p.occupantId===m.ids[0]));
  return <main className="office-study">
    {renaming && <CompanyNameDialog preview current={companyName} onClose={()=>setRenaming(false)}
      onConfirm={name=>{setCompanyName(name);setRenaming(false);}} />}
    <header className="office-study-header">
      <div><p className="office-study-eyebrow">Office preview · Live routines</p><h1>{officeLayouts.find(l=>l.id===size)?.name}</h1><p>{layout.description}</p></div>
      <a href="/">Return to game</a>
    </header>
    <nav className="office-study-stages" aria-label="Building stage">
      {officeLayouts.map((stage, index) => <button key={stage.id} aria-pressed={stage.id === size} onClick={() => { setSize(stage.id); setFloor(undefined); setSelected(null); }}>{index + 1}. {stage.name}</button>)}
    </nav>
    <div className="office-study-controls">
      <button onClick={()=>setRenaming(true)}>Rename company</button>
      <button aria-pressed={animated} onClick={() => setAnimated(!animated)}>{animated ? 'Pause animation' : 'Play animation'}</button>
      <button onClick={() => setNight(!night)}>{night ? 'Switch to daylight' : 'Switch to evening'}</button>
      <button aria-pressed={opaque} onClick={()=>setOpaque(!opaque)}>4 walls</button>
      <button onClick={()=>follow(employees[0].id)}>Follow founder</button>
      <button onClick={()=>{follow();controller.current?.display("projects");}}>Project TV</button>
      {size==="building" && <button onClick={()=>{follow();controller.current?.display("photos");}}>Team photos</button>}
      <button aria-pressed={full} onClick={() => setFull(!full)}>{full ? 'Full team' : 'Founder only'}</button>
      <button aria-pressed={vacant} onClick={() => setVacant(!vacant)}>Empty bays</button>
      {sites.length>0 && <select aria-label="Preview floor" value={site?.id??0} onChange={e=>{follow();setFloor(Number(e.target.value));setSelected(null);}}>
        <option value={0}>{size==="campus"?"All buildings":"All floors"}</option>
        {sites.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
      </select>}
      <button disabled={vacant} aria-pressed={upgraded} onClick={() => setUpgraded(!upgraded)}>{upgraded ? 'Maximum upgrades' : 'Base capacity'}</button>
      {(size==="hacker_den"||size==="house") && <button onClick={() => controller.current?.neighborhood()}>Neighborhood</button>}
      {tours.map((stop,i)=>(size==="half" || stop.hallway) && <button key={stop.title} onClick={()=>{follow();controller.current?.focus(i);}}>{stop.title==="East wing"?stop.title+" · "+eastTenant(companyName):stop.title}</button>)}
      <button onClick={() => {follow();controller.current?.reset();}}>Reset camera</button>
      <button aria-label="Zoom in" onClick={() => controller.current?.zoom(1)}>+</button>
      <button aria-label="Zoom out" onClick={() => controller.current?.zoom(-1)}>−</button>
      <span>{size==="half"?"West wing · ":""}{employees.length} {employees.length===1?"person":"people"} · {capacity} team seats + founder · {width.toFixed(1)} × {(width*.72).toFixed(1)} m</span>
    </div>
    {sites.length>0 && <div className="study-trips" aria-label="Live trips">
      <button aria-pressed={watchTrips} onClick={()=>{
        if(watchTrips) {follow();controller.current?.reset();}
        else setWatchTrips(true);
      }}>{watchTrips?"Following trips":"Follow trips"}</button>
      <div className="study-riders" ref={riders}>
        {!journeys.length && <span>{animated?"No one in transit":"Paused"}</span>}
        {journeys.map(j=>{
          if(j.riders && j.riders[0]!==j.id)return null;
          const name=j.riders ? ridingTogether(j.riders,employees)
            : employees.find(e=>e.id===j.id)?.name;
          const hostName=employees.find(e=>e.id===j.host)?.name;
          const route=j.outside && j.phase!==j.outside ? j.outside : j.shuttle ? "Shuttle to "+j.to : j.from ? j.from+" → "+j.to : j.to;
          return <button key={j.id} aria-pressed={tracking===j.id || !!tracking && !!j.riders?.includes(tracking)}
            title={j.meeting?"Team review · "+name:hostName ? "Visiting "+hostName : "Follow "+name} onClick={()=>follow(j.id)}>
            <b>{name}</b> {route} · {j.phase}</button>;
        })}
      </div>
    </div>}
    <div className="office-study-canvas" ref={host} />
    {visiblePieces.length>0 && <div className="study-activity" aria-label="Office activity">
      <strong>{animated?"Around the office":"Paused"}</strong>
      {here.map(m=><button key={m.ids[0]} title={m.ids.map(id=>employees.find(e=>e.id===id)?.name).join(" & ")}
        onClick={()=>{
          if(m.slotId){follow();controller.current?.showUpgrade(m.slotId,true);}
          else follow(m.visitSite?m.ids[1]:m.ids[0]);
        }}>
        {m.title}</button>)}
    </div>}
    <div className="office-study-areas" aria-label="Focus furnishing area">
      {layout.slots.filter(slot=>slot.site===site?.id).map(slot => <button key={slot.id} aria-pressed={selected === slot.id} onClick={() => { follow();setSelected(slot.id); controller.current?.showUpgrade(slot.id,true); }}>{slot.name}</button>)}
    </div>
    {slot && !vacant && <div className="office-study-controls">
      <select aria-label="Furnishing" value={picked?.upgradeId??"basic_desks"} onChange={event=>setChoices({...choices,[size+"/"+slot.id]:event.target.value})}>
        {getUpgradesForSlot(slot.type,size).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      {kind && <button disabled={kind==="game" && employees.length<2} onClick={demonstrate}>Invite founder here</button>}

    </div>}
    {invited && <button onClick={()=>{setInvited(false);invite.current=undefined; refresh.current?.();}}>Resume founder’s routine</button>}
    <p className="office-study-note">Drag to orbit. Pick an activity to watch it up close. This preview leaves your saved company untouched.</p>
  </main>;
}
