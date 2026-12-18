import { journeyLabel } from "../scene/routines";
import { employeePortraitKey } from "../data/staffPortraits";
import { standardWorkspace } from "../data/workspace";
import { founderId } from "../data/contributors";
import { useContributors } from "../hooks/useContributors";
import { eastTenant } from "../data/fifthFloor";
import { useOfficeWalls } from "../hooks/useOfficeWalls";
import "./people.css";
import { activePlans } from "../data/walkGrid";
import { facilityFor, officeSites, seatPlan } from "../data/officeSites";
import { getLayoutById } from "../data/officeLayouts";
import { defaultDesign } from "../data/officeStyles";
import { demeanor } from "../scene/employeeActing";
import { playSound } from "../systems/audio";
import type { OfficeSizeId, InstalledUpgrade } from "../data/officeLayouts";
import { relocateOfficeUpgrades } from "../data/officeRelocation";
import { officeTours } from "../scene/officeTours";
import { ownership } from "../store/investors";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGameStore } from "../store/gameStore";
import {
  createOfficeScene,
  type OfficeSceneController, type JourneyStatus,
} from "../scene/createOfficeScene";
import EmployeePortrait from "./EmployeePortrait";
import { deskMoment, firstName, officeMoments, ridingTogether, thought, type Moment } from "../store/teamStories";
import { Button } from "./ui/Primitives";

export default function OfficeScene({
  selectedSlot, siteId = 0,
  onSelect, onFounder,
  wins,
  previewSize,
  architectMode = true,
  initiallyOpen = false,
  covered,
}: {
  previewSize?: OfficeSizeId;
  architectMode?: boolean;
  siteId?: number;
  initiallyOpen?: boolean;
  covered?: boolean;
  selectedSlot: string | null;
  wins: number;
  onSelect?: (slotId: string) => void;
  onFounder?: () => void;
}) {
  const {opaque,toggle:toggleWalls}=useOfficeWalls();
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<OfficeSceneController | null>(null);
  const design = useGameStore(s => s.office.design) ?? defaultDesign;
  const [previewNight, setPreviewNight] = useState(design.night);
  const night = previewSize ? previewNight : design.night;
  const [open, setOpen] = useState(!opaque && (initiallyOpen || previewSize === "house"));
  const door = useRef(open);
  const [error, setError] = useState(false);
  const session = useGameStore(s=>s.officeTravel);
  const lease = useGameStore(s=>s.office);
  const current = lease.size;
  // Preview the same transferred equipment and private offices used on move-in.
  const office = useMemo(()=>previewSize ? {
    ...lease, size:previewSize, floorPlans:officeSites(current).length ? lease.floorPlans : undefined,
    installedUpgrades:relocateOfficeUpgrades(lease.installedUpgrades,previewSize,current),
  } : lease,[lease,previewSize,current]);
  const size = office.size;
  const sites = officeSites(size);
  const [journeys,setJourneys] = useState<JourneyStatus[]>([]);
  const [visitor,setVisitor] = useState("");
  const [destination,setDestination] = useState<number>();
  const previousSize = useRef(size);
  const [activeTour, setActiveTour] = useState<{ size: OfficeSizeId; stop: number }>();
  const tour = activeTour?.size === size ? activeTour.stop : -1;
  const stops = size === "hacker_den" ? [] : officeTours[size];
  const companyName = useGameStore(s => s.companyName);
  const launches = useGameStore((s) => s.totalProjectsCompleted);
  const deals = useGameStore((s) => s.funding.deals);
  const upgrades = JSON.stringify(office.installedUpgrades);
  const previousItems = useRef(upgrades);
  const roster = useContributors();
  const founder = useGameStore(s => s.founder);
  const employees = useGameStore(s => s.employees);
  const jobs = useGameStore(s => s.projects);
  const staff = JSON.stringify(roster.map(e => ({
    id: e.id, role: e.role, name: e.name, portraitId:e.portraitId, portrait: e.id === founderId ? founder?.portrait : employeePortraitKey(e),
    workspace:e.id===founderId ? founder?.workspace??standardWorkspace : undefined,
    away: !!e.career?.leaveUntil, working: e.id === founderId || jobs.some(p => p.team.includes(e.id)),
  })));
  const day = useGameStore(s => s.daysPlayed);
  const { assignments, finishes } = office;
  // Rebuild meshes on transfers, never on changes to budgets and policies.
  const members = JSON.stringify(office.organization?.members??{});
  const plans=activePlans(office,roster);
  const floorPlans=useMemo(()=>JSON.stringify(plans),[plans]);
  const facility=facilityFor(size,siteId);
  const computeStation=facility?.area==="compute" && office.installedUpgrades.find(item=>
    facility.fittings[item.slotId]==="server_room" && (item.upgradeId==="server_room" || item.upgradeId==="server_closet"));
  const present = roster.filter(e=>!e.career?.leaveUntil);
  const desks = getLayoutById(size)!.slots.filter(slot=>slot.type==="workstation");
  const seats = seatPlan(roster,desks,assignments,{size,organization:office.organization,floorPlans:plans});
  const person = present.find(e=>e.id===visitor) ?? present[0];
  const home = person && desks[seats.findIndex(team=>team.includes(person))]?.site;
  const destinations = sites.filter(s=>s.id!==home);
  const target = destinations.find(s=>s.id===destination) ?? destinations.find(s=>s.id===siteId) ?? destinations[0];
  const founderAction = useRef(onFounder);
  useEffect(() => { founderAction.current = onFounder; }, [onFounder]);
  const talk = useCallback((id: string) => {
    if (id === founderId) founderAction.current?.();
    else useGameStore.getState().talkTo(id);
  }, []);
  const [travel, setTravel] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [following, setFollowing] = useState<string | null>(null);
  const journey = following ? journeys.find(j=>j.id===following) : journeys[0];
  const traveler = roster.find(e=>e.id===journey?.id);
  const riders = journey?.riders && ridingTogether(journey.riders,roster);
  const hostName = roster.find(e=>e.id===journey?.host)?.name;
  const hosting = journeys.some(j=>j.host===person?.id);
  const tracked = roster.find(e => !e.career?.leaveUntil && e.id === following);
  const moments = officeMoments({ employees, founder, projects: jobs, daysPlayed: day, office });
  const plan = JSON.stringify(moments);
  const expressions = JSON.stringify(roster.map(e => [e.id, demeanor(e, day)]));
  const moment: Moment | undefined = tracked
    ? moments.find(m => m.ids.includes(tracked.id)) ?? deskMoment(tracked, jobs, founder?.mission)
    : moments[index % moments.length];
  const people = moment?.ids.map(id => roster.find(e => e.id === id)!) ?? [];
  const enRoute = people.some(p => travel.includes(p.id));
  const paused = useGameStore(s => s.isPaused || !!s.conversationId || !!s.activeEvent ||
    !!s.activeStoryMilestone || !!s.monthlyReport || s.meetingOpen) || !!covered;
  const speed = useGameStore((s) => s.gameSpeed);
  const selectRef = useRef(onSelect);
  const initialSite = useRef(siteId);
  useEffect(()=>{initialSite.current=siteId;},[siteId]);
  function toggleDoor() {
    door.current = !door.current;
    controller.current?.setDoorOpen(door.current);
    setOpen(door.current);
    playSound("garage");
  }
  useEffect(() => {
    selectRef.current = onSelect;
  }, [onSelect]);
  useEffect(() => {
    if (!host.current) return;
    let scene: OfficeSceneController;
    try {
      scene = createOfficeScene(
        host.current,
        {
          size, companyName, organization: { members:JSON.parse(members) },
          resume:previewSize ? undefined : session(),
          onResume:previewSize ? undefined : setFollowing,
          upgrades: JSON.parse(upgrades),
          employees: JSON.parse(staff),
          design, finishes, assignments, floorPlans:floorPlans ? JSON.parse(floorPlans) : undefined,
          night, launches, wins, rounds: deals.length, stake: ownership(deals),
        },
        previewSize || !architectMode ? undefined : (id) => selectRef.current?.(id),
        toggleDoor,
        door.current,
        previewSize ? undefined : talk,
        previewSize ? undefined : setTravel,
        previewSize ? undefined : setJourneys,
      );
      controller.current = scene;
      scene.setWalls(useOfficeWalls.getState().opaque);
      scene.viewSite(initialSite.current);
      if (previousSize.current !== size) {
        previousSize.current = size;
        if (size === "house") {
          door.current = true;
          scene.setDoorOpen(true);
          setOpen(true);
        }
        scene.reveal();
      } else if (!previewSize && previousItems.current !== upgrades) {
        const before: InstalledUpgrade[] = JSON.parse(previousItems.current);
        const now: InstalledUpgrade[] = JSON.parse(upgrades);
        const changed = now.find(item => !before.some(old => old.slotId === item.slotId &&
          old.upgradeId === item.upgradeId && old.level === item.level));
        if (changed) {
          setFollowing(null);
          setActiveTour(undefined);
          scene.showUpgrade(changed.slotId);
        }
      }
      previousItems.current = upgrades;
      setError(false);
    } catch (error) {
      console.error("Unable to start office renderer", error);
      setError(true);
      return;
    }
    const detach=previewSize ? undefined : session.attach(()=>scene.checkpoint?.());
    return () => {
      detach?.();
      scene.dispose();
      controller.current = null;
    };
  }, [size, previewSize, upgrades, staff, design, night, launches, wins, finishes, assignments, members, architectMode, floorPlans, companyName, session, deals, talk]);
  useEffect(()=>{
    // Close an open bay when the player encloses the room. The independent
    // roller switch still works until the next change of office or wall mode.
    if(opaque && door.current){
      door.current=false;
      controller.current?.setDoorOpen(false);
      setOpen(false);
    }
  },[opaque,size]);
  useEffect(()=>{
    controller.current?.setWalls(opaque);
  },[opaque]);
  useEffect(() => {
    controller.current?.viewSite(siteId);
    setFollowing(null);
    setActiveTour(undefined);
  }, [siteId]);
  useEffect(() => {
    if (tour >= 0) controller.current?.focus(tour);
  }, [tour, size, opaque, upgrades, staff, design, night, launches, wins, finishes, assignments, members, architectMode, floorPlans, companyName, session, deals]);
  function finishTour() {
    setFollowing(null);
    setActiveTour(undefined);
    controller.current?.reset();
  }
  useEffect(() => {
    controller.current?.setSimulation(paused, speed);
    controller.current?.select(architectMode ? selectedSlot : null);
  }, [paused, speed, selectedSlot, size, upgrades, staff, design, night, launches, wins, finishes, assignments, members, architectMode, floorPlans, companyName, session, deals]);
  useEffect(() => {
    controller.current?.expressions(JSON.parse(expressions));
  }, [expressions, size, upgrades, staff, design, night, launches, wins, finishes, assignments, members, architectMode, floorPlans, companyName, session, deals]);
  useEffect(() => {
    controller.current?.routine(JSON.parse(plan));
  }, [plan, size, upgrades, staff, design, night, launches, wins, finishes, assignments, members, architectMode, floorPlans, companyName, session, deals]);
  useEffect(()=>{
    controller.current?.projects(jobs);
  },[jobs,size,previewSize,upgrades,staff,design,night,launches,wins,finishes,assignments,members,architectMode,floorPlans,companyName,session,deals,talk]);
  function display(kind:"projects"|"photos"){
    setFollowing(null);
    setActiveTour(undefined);
    controller.current?.display(kind);
  }
  const trackedId = tracked?.id;
  useEffect(() => {
    if (trackedId) controller.current?.follow(trackedId);
  }, [trackedId, size, upgrades, staff, design, night, launches, wins, finishes, assignments, members, architectMode, floorPlans, companyName, session, deals]);
  return (
    <>
    <div className={`office-scene ${night ? "is-night" : ""}`}>
      <div ref={host} className="office-canvas" />
      {error && (
        <div className="scene-fallback">
          <h3>Office rendering is unavailable</h3>
          <p>
            Enable browser hardware acceleration to view the 3D office. All
            upgrades are available through the area buttons below.
          </p>
        </div>
      )}
      <div className="scene-top-label">
        {(size === "hacker_den" || size === "house") && !error && (
          <button className="garage-toggle" onClick={toggleDoor}>
            <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M2 17V6l8-4 8 4v11M5 17V8h10v9M5 11h10" />
              {!open && <path d="M5 14h10M5 17h10" />}
            </svg>
            {open ? "Close garage door" : "Open garage door"}
          </button>
        )}
        {size==="half"&&!error&&(
          <select className="garage-toggle" aria-label="Floor 5 camera" value={tour}
            onChange={e=>{
              const stop=Number(e.target.value);
              if(stop<0)return finishTour();
              setFollowing(null);
              setActiveTour({size,stop});
            }}>
            <option value={-1}>Floor 5</option>
            {stops.map((s,i)=><option key={s.title} value={i}>{s.title==="East wing"?eastTenant(companyName)+" · East":s.title}</option>)}
          </select>
        )}
        {size !== "hacker_den" && (!sites.length || !siteId && !tracked) && !error && (
          <button className="garage-toggle tour-toggle"
            onClick={() => {
              setFollowing(null);
              if (tour + 1 === stops.length) finishTour();
              else setActiveTour({ size, stop: tour + 1 });
            }}>
            {tour === -1 ? "Take a tour  →" : tour + 1 === stops.length ? "End tour" : "Next stop  →"}
          </button>
        )}
        {sites.length>0 && !error && tour < 0 && (!!siteId || !!journey || !!tracked) && <span className="tour-stop">
          {journey && traveler ? `${riders ?? firstName(traveler)} · ${journey.phase} → ${journey.to}` : tracked?.name ?? sites.find(s=>s.id===siteId)?.label ?? "All floors"}
        </span>}
        {stops[tour] && size!=="half" ? (
          <span className="tour-stop" role="status">{tour + 1}/{stops.length} · {stops[tour].title}</span>
        ) : <span className="scene-live">
          <span className={`status-dot ${paused ? "paused" : ""}`} />
          {paused ? "SIMULATION PAUSED" : `LIVE · ${speed}×`}
        </span>}
      </div>
      <div className="scene-bottom">
        <span>
          {tracked ? "Following " + tracked.name : "Drag to orbit · Scroll to zoom"}
          {!previewSize && <><i>·</i> {architectMode ? "Select a person or area" : "Select a teammate"}</>}
        </span>
        <div className="scene-controls">
          {(size==="hacker_den"||size==="house") && (
            <Button icon="neighborhood" aria-label="View neighborhood" title="View neighborhood"
              onClick={()=>{setFollowing(null);setActiveTour(undefined);controller.current?.neighborhood();}} />
          )}
          <Button aria-pressed={opaque} onClick={toggleWalls} className="wall-mode"
            title={opaque?"Return to cutaway":"Show four opaque walls"}>4 walls</Button>
          <Button
            icon={night ? "moon" : "sun"}
            aria-label={
              night ? "Switch to daylight" : "Switch to evening lighting"
            }
            onClick={() => previewSize ? setPreviewNight(!night) : useGameStore.getState().styleOffice({ night: !night })}
          />
          <Button
            icon="minus"
            aria-label="Zoom out"
            onClick={() => controller.current?.zoom(-1)}
          />
          <Button
            icon="plus"
            aria-label="Zoom in"
            onClick={() => controller.current?.zoom(1)}
          />
          <Button
            icon="rotate"
            aria-label="Reset camera"
            onClick={finishTour}
          />
        </div>
      </div>
    </div>
    {!previewSize && !error && <nav className="office-channels" aria-label="Office displays">
      <button onClick={()=>display("projects")}>Project TV <span>{jobs.length} active</span></button>
      {size==="building" && <button onClick={()=>display("photos")}>Team photos</button>}
      {computeStation && <button onClick={()=>{
        setFollowing(null);
        setActiveTour(undefined);
        controller.current?.showUpgrade(computeStation.slotId,true);
      }}>Inspect server aisle</button>}
      {size==="campus" && journeys.filter(j=>(j.outside || j.shuttle) && (!j.riders || j.riders[0]===j.id)).map(j=>{
        const group = j.riders ?? [j.id];
        const names = group.map(id=>roster.find(p=>p.id===id)?.name).join(", ");
        const selected = !!tracked && group.includes(tracked.id);
        const {route,phase}=journeyLabel(j);
        return <button key={j.id} aria-pressed={selected} title={names} onClick={()=>{
          if(selected)return finishTour();
          setActiveTour(undefined);setFollowing(j.id);
        }}>{route} <span>{phase} · {names}</span></button>;
      })}
    </nav>}
    {!previewSize && sites.length>0 && person && !error && <div className="office-travel">
      <select aria-label="Employee to follow" value={person.id} onChange={e=>{setVisitor(e.target.value); setDestination(undefined);}}>
        {present.map(p=><option key={p.id} value={p.id}>{p.name} · {sites.find(s=>s.id===desks[seats.findIndex(team=>team.includes(p))]?.site)?.code}</option>)}
      </select>
      <span>→</span>
      <select aria-label="Visit floor" value={target.id} onChange={e=>setDestination(Number(e.target.value))}>
        {destinations.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
      <button className="moment-action" title={hosting ? "Hosting a desk visit" : "Visit this floor, then return to today’s routine"} disabled={paused || hosting || window.matchMedia("(prefers-reduced-motion: reduce)").matches || journeys.some(j=>j.id===person.id)}
        onClick={()=>{
          setActiveTour(undefined);
          controller.current?.visit(person.id,target.id);
          setFollowing(person.id);
          controller.current?.follow(person.id);
        }}>{paused ? "Resume to visit" : window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "Motion off" : hosting ? "Hosting" : "Visit & follow"}</button>
      {traveler && !tracked && <button className="moment-action" onClick={()=>{setActiveTour(undefined); setFollowing(traveler.id);}}>Follow {firstName(traveler)}</button>}
      {tracked && <button className="moment-action" onClick={finishTour}>{siteId ? "Back to floor" : "Back to overview"}</button>}
    </div>}
    {!previewSize && moment && <section className="moment-strip" aria-label="Around the office">
      <div className="moment-cast">
        {people.map(e => <button key={e.id} title={e.id === founderId ? "Open founder story" : `Check in with ${e.name}`}
          aria-label={e.id === founderId ? "Open founder story" : `Check in with ${e.name}`} onClick={() => talk(e.id)}>
          <EmployeePortrait employee={e} />{firstName(e)}
        </button>)}
      </div>
      <div className="moment-copy">
        {tracked && journey?.id===tracked.id ? <><strong>{journey.phase} → {journey.to}</strong>{riders ?? tracked.name}{journey.meeting && " · Team review"}{hostName && " · Desk visit with " + hostName}</> : enRoute ? <><strong>On the move</strong>
          {people.filter(p => travel.includes(p.id)).map(firstName).join(" & ")} · {moment.kind === "desk" ? "Returning to work" : moment.title}
        </> : <><strong>{moment.title}</strong>
        <b>{firstName(people[0])}</b> “{moment.kind === "desk" && people[0].id !== founderId ? thought(people[0], day, jobs) : moment.line}”
        {moment.answer && <> <b>{firstName(people[moment.teamMeeting?2:1])}</b> “{moment.answer}”</>}</>}
      </div>
      {!error && <button className="moment-action" onClick={() => {
        if (tracked) finishTour();
        else { setActiveTour(undefined); setFollowing(people[0].id); }
      }}>{tracked ? "Full office" : "Follow"}</button>}
      {founder && !tracked && !error && people[0]?.id !== founderId && <button className="moment-action"
        onClick={() => { setActiveTour(undefined); setFollowing(founderId); }}>Follow founder</button>}
      {moments.length > 1 && !tracked && <button className="moment-action" aria-label="Next office moment"
        onClick={() => setIndex(i => (i + 1) % moments.length)}>{index % moments.length + 1}/{moments.length} →</button>}
    </section>}
    </>
  );
}
