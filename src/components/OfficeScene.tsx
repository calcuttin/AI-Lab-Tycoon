import "./people.css";
import { activePlans } from "../data/walkGrid";
import { officeSites, seatPlan } from "../data/officeSites";
import { getLayoutById } from "../data/officeLayouts";
import { defaultDesign } from "../data/officeStyles";
import { demeanor } from "../scene/employeeActing";
import { playSound } from "../systems/audio";
import type { OfficeSizeId, InstalledUpgrade } from "../data/officeLayouts";
import { relocateOfficeUpgrades } from "../data/officeRelocation";
import { officeTours } from "../scene/officeTours";
import { ownership } from "../store/investors";
import { useEffect, useRef, useState } from "react";
import { useGameStore } from "../store/gameStore";
import {
  createOfficeScene,
  type OfficeSceneController, type JourneyStatus,
} from "../scene/createOfficeScene";
import EmployeePortrait from "./EmployeePortrait";
import { firstName, officeMoments, thought, type Moment } from "../store/teamStories";
import { Button } from "./ui/Primitives";

export default function OfficeScene({
  selectedSlot, siteId = 0,
  onSelect,
  wins,
  previewSize,
  initiallyOpen = false,
  covered,
}: {
  previewSize?: OfficeSizeId;
  siteId?: number;
  initiallyOpen?: boolean;
  covered?: boolean;
  selectedSlot: string | null;
  wins: number;
  onSelect?: (slotId: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<OfficeSceneController | null>(null);
  const design = useGameStore(s => s.office.design) ?? defaultDesign;
  const [previewNight, setPreviewNight] = useState(design.night);
  const night = previewSize ? previewNight : design.night;
  const [open, setOpen] = useState(initiallyOpen || previewSize === "house");
  const door = useRef(open);
  const [error, setError] = useState(false);
  const current = useGameStore((s) => s.office.size);
  const size = previewSize ?? current;
  const sites = officeSites(size);
  const [journeys,setJourneys] = useState<JourneyStatus[]>([]);
  const [visitor,setVisitor] = useState("");
  const [destination,setDestination] = useState<number>();
  const previousSize = useRef(size);
  const [activeTour, setActiveTour] = useState<{ size: OfficeSizeId; stop: number }>();
  const tour = activeTour?.size === size ? activeTour.stop : -1;
  const stops = size === "hacker_den" ? [] : officeTours[size];
  const launches = useGameStore((s) => s.totalProjectsCompleted);
  const deals = useGameStore((s) => s.funding.deals);
  const upgrades = useGameStore((s) =>
    JSON.stringify(s.office.installedUpgrades),
  );
  const previousItems = useRef(upgrades);
  const staff = useGameStore((s) =>
    JSON.stringify(
      s.employees.map((e) => ({
        id: e.id, role:e.role, name: e.name, portrait: e.portrait, away: !!e.career?.leaveUntil,
        working: s.projects.some((p) => p.team.includes(e.id)),
      })),
    ),
  );
  const roster = useGameStore(s => s.employees);
  const jobs = useGameStore(s => s.projects);
  const day = useGameStore(s => s.daysPlayed);
  const office = useGameStore(s => s.office);
  const { assignments, finishes } = office;
  const floorPlans=activePlans(office,roster);
  const present = roster.filter(e=>!e.career?.leaveUntil);
  const desks = getLayoutById(size)!.slots.filter(slot=>slot.type==="workstation");
  const seats = seatPlan(roster,desks,assignments);
  const person = present.find(e=>e.id===visitor) ?? present[0];
  const home = person && desks[seats.findIndex(team=>team.includes(person))]?.site;
  const destinations = sites.filter(s=>s.id!==home);
  const target = destinations.find(s=>s.id===destination) ?? destinations.find(s=>s.id===siteId) ?? destinations[0];
  const talk = useGameStore(s => s.talkTo);
  const [travel, setTravel] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [following, setFollowing] = useState<string | null>(null);
  const journey = following ? journeys.find(j=>j.id===following) : journeys[0];
  const traveler = roster.find(e=>e.id===journey?.id);
  const hostName = roster.find(e=>e.id===journey?.host)?.name;
  const hosting = journeys.some(j=>j.host===person?.id);
  const tracked = roster.find(e => !e.career?.leaveUntil && e.id === following);
  const moments = officeMoments({ employees: roster, projects: jobs, daysPlayed: day,
    office: previewSize ? { ...office, size, floorPlans:officeSites(current).length ? office.floorPlans : undefined, installedUpgrades: relocateOfficeUpgrades(office.installedUpgrades, size) } : office });
  const plan = JSON.stringify(moments);
  const expressions = JSON.stringify(roster.map(e => [e.id, demeanor(e, day)]));
  const moment: Moment | undefined = tracked
    ? moments.find(m => m.ids.includes(tracked.id)) ?? { kind: "desk", ids: [tracked.id], title: "At their desk", line: thought(tracked, day, jobs) }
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
          size,
          upgrades: previewSize ? relocateOfficeUpgrades(JSON.parse(upgrades), previewSize) : JSON.parse(upgrades),
          employees: JSON.parse(staff),
          design, finishes, assignments, floorPlans:previewSize && !officeSites(current).length ? undefined : floorPlans, night, launches, wins, rounds: deals.length, stake: ownership(deals),
        },
        previewSize ? undefined : (id) => selectRef.current?.(id),
        toggleDoor,
        door.current,
        previewSize ? undefined : talk,
        previewSize ? undefined : setTravel,
        previewSize ? undefined : setJourneys,
      );
      controller.current = scene;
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
    return () => {
      scene.dispose();
      controller.current = null;
    };
  }, [size, previewSize, upgrades, staff, design, night, launches, wins, finishes, assignments, floorPlans, current, deals, talk]);
  useEffect(() => {
    controller.current?.viewSite(siteId);
    setFollowing(null);
    setActiveTour(undefined);
  }, [siteId]);
  useEffect(() => {
    if (tour >= 0) controller.current?.focus(tour);
  }, [tour, size, upgrades, staff, design, night, launches, wins, finishes, assignments, floorPlans, current, deals]);
  function finishTour() {
    setFollowing(null);
    setActiveTour(undefined);
    controller.current?.reset();
  }
  useEffect(() => {
    controller.current?.setSimulation(paused, speed);
    controller.current?.select(selectedSlot);
  }, [paused, speed, selectedSlot, size, upgrades, staff, design, night, launches, wins, finishes, assignments, floorPlans, current, deals]);
  useEffect(() => {
    controller.current?.expressions(JSON.parse(expressions));
  }, [expressions, size, upgrades, staff, design, night, launches, wins, finishes, assignments, floorPlans, current, deals]);
  useEffect(() => {
    controller.current?.routine(JSON.parse(plan));
  }, [plan, size, upgrades, staff, design, night, launches, wins, finishes, assignments, floorPlans, current, deals]);
  const trackedId = tracked?.id;
  useEffect(() => {
    if (trackedId) controller.current?.follow(trackedId);
  }, [trackedId, size, upgrades, staff, design, night, launches, wins, finishes, assignments, floorPlans, current, deals]);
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
          {journey && traveler ? `${firstName(traveler)} · ${journey.phase} → ${journey.to}` : tracked?.name ?? sites.find(s=>s.id===siteId)?.label ?? "All floors"}
        </span>}
        {stops[tour] ? (
          <span className="tour-stop" role="status">{tour + 1}/{stops.length} · {stops[tour].title}</span>
        ) : <span className="scene-live">
          <span className={`status-dot ${paused ? "paused" : ""}`} />
          {paused ? "SIMULATION PAUSED" : `LIVE · ${speed}×`}
        </span>}
      </div>
      <div className="scene-bottom">
        <span>
          {tracked ? "Following " + tracked.name : "Drag to orbit · Scroll to zoom"}
          {!previewSize && <><i>·</i> Select a person or area</>}
        </span>
        <div className="scene-controls">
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
        {people.map(e => <button key={e.id} title={`Check in with ${e.name}`}
          aria-label={`Check in with ${e.name}`} onClick={() => talk(e.id)}>
          <EmployeePortrait employee={e} />{firstName(e)}
        </button>)}
      </div>
      <div className="moment-copy">
        {tracked && journey?.id===tracked.id ? <><strong>{journey.phase} → {journey.to}</strong>{tracked.name}{hostName && " · Desk visit with " + hostName}</> : enRoute ? <><strong>On the move</strong>
          {people.filter(p => travel.includes(p.id)).map(firstName).join(" & ")} · {moment.kind === "desk" ? "Returning to work" : moment.title}
        </> : <><strong>{moment.title}</strong>
        <b>{firstName(people[0])}</b> “{moment.kind === "desk" ? thought(people[0], day, jobs) : moment.line}”
        {moment.answer && <> <b>{firstName(people[1])}</b> “{moment.answer}”</>}</>}
      </div>
      {!error && <button className="moment-action" onClick={() => {
        if (tracked) finishTour();
        else { setActiveTour(undefined); setFollowing(people[0].id); }
      }}>{tracked ? "Full office" : "Follow"}</button>}
      {moments.length > 1 && !tracked && <button className="moment-action" aria-label="Next office moment"
        onClick={() => setIndex(i => (i + 1) % moments.length)}>{index % moments.length + 1}/{moments.length} →</button>}
    </section>}
    </>
  );
}
