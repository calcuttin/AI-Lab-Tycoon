import { ExecutiveOverview } from './ExecutiveOverview';
import { ZonePanel } from './ZonePanel';
import { ListingPlan } from './ListingPlan';
import { studyCost } from '../store/strategy';
import { trialTerms } from "../store/researchTrials";
import { founderId } from "../data/contributors";
import { useContributors } from "../hooks/useContributors";
import { useWorkload } from "../hooks/useWorkload";
import { labSchedule } from "../store/labSchedule";
import { FounderNotice } from "./FounderStory";
import UpgradeArtwork from "./UpgradeArtwork";
import UpgradePreview from "./UpgradePreview";
import UpgradeInspection from "./UpgradeInspection";
import IllustratedGarage from "./IllustratedGarage";
import { officeMoments } from "../store/teamStories";
import EmployeePortrait from "./EmployeePortrait";
import type { Screening } from "./MoveFilm";
import { loadIntroSettings } from "../intro/settings";
import { officeSites, seatPlan } from "../data/officeSites";
import { FloorDirectory } from "./FloorDirectory";
import FloorEditor from "./FloorEditor";
import { activePlans } from "../data/walkGrid";
import OfficeDesigner from "./OfficeDesigner";
import OfficeJourney from "./OfficeJourney";
import { officeStyles } from "../data/officeStyles";
import { OfferNotice, RivalChallenge, Stars } from "./ValleyNews";
import { CashFlow, LeaseChecklist } from "./CompanyOperations";
import { leaseTerms } from "../store/operations";
import { incubatorOwnership } from "../store/investors";
import { lazy, Suspense, useRef, useState } from "react";
import { useGameStore, calculateUpgradeBonuses, operatingBonuses } from "../store/gameStore";
import {
  getUpgradesForSlot,
  getUpgradeById,
  companyLayouts,
  type UpgradeSlotType,
} from "../data/officeLayouts";
import { getFurnishingAreas } from "../data/officeRelocation";
import { Button, Badge, Modal, PageHeader } from "./ui/Primitives";
import Icon, { type IconName } from "./ui/Icon";
import LaunchChecklist from "./TutorialOverlay";
import type { View } from "./GameScreen";
const OfficeStudio = lazy(()=>import("./OfficeStudio"));
const OfficeScene = lazy(() => import("./OfficeScene"));
const icons: Record<UpgradeSlotType, IconName> = {
  workstation: "chip",
  amenity: "coffee",
  infrastructure: "research",
  wellness: "leaf",
  executive: "office",
  utility: "box",
};
const dollars = (value: number) =>
  `$${Math.round(value).toLocaleString("en-US")}`;

export default function OfficeView({
  navigate, onScreen, screening, onFounder,
}: {
  onScreen?: (screening: Screening) => void;
  onFounder?: () => void;
  screening?: boolean;
  navigate?: (view: View) => void;
}) {
  const office = useGameStore((s) => s.office);
  const workload = useWorkload();
  const { employees, founder, projects } = workload;
  const roster = useContributors();
  const money = useGameStore((s) => s.money);
  const reputation = useGameStore((s) => s.reputation);
  const research = useGameStore((s) => s.researchPoints);
  const days = useGameStore((s) => s.daysPlayed);
  const [illustrated, setIllustrated] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const speed = useGameStore(s => s.gameSpeed);
  const [editing,setEditing]=useState<"plan"|"studio">();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const sites = officeSites(office.size);
  const managed = office.size === "medium" || !!sites.length;
  const [architectAt, setArchitectAt] = useState<string>();
  const architect = !managed || architectAt === office.size;
  const [executiveOpen,setExecutiveOpen] = useState(false);
  function chooseSite(id: number) {
    setSiteId(id);
    setSelectedId(null);
  }
  function visitSite(id: number) {
    chooseSite(id);
    setExecutiveOpen(false);
    requestAnimationFrame(() => panel.current?.scrollIntoView({block: "start"}));
  }
  const [siteId, setSiteId] = useState<number>();
  const site = sites.find(s=>s.id===(siteId ?? sites[0]?.id));
  const inspector = useRef<HTMLElement>(null);
  function selectArea(id: string | null) {
    const area = areas.find(a=>a.id===id);
    if (area?.site) setSiteId(area.site);
    setSelectedId(id);
    if (id) requestAnimationFrame(() => inspector.current?.scrollIntoView({ block: "nearest" }));
  }
  const [arrival, setArrival] = useState(0);
  const panel = useRef<HTMLElement>(null);
  function showInstallation(success: boolean) {
    if (success) requestAnimationFrame(() => panel.current?.scrollIntoView({block: "start"}));
  }
  const wins = useGameStore(s => s.shippedProducts.filter(p => p.reception?.won).length);
  const launches = useGameStore(s => s.totalProjectsCompleted);
  const canMove = useGameStore(s => !!leaseTerms(s)?.eligible);
  const [expand, setExpand] = useState(false);
  const companyName = useGameStore(s => s.companyName);
  const officeLayouts = companyLayouts(companyName);
  const layout = officeLayouts.find(l => l.id === office.size)!;
  const bonuses = calculateUpgradeBonuses(office.installedUpgrades || []);
  const areas = getFurnishingAreas(office.size, office.installedUpgrades);
  const selected = architect ? areas.find((s) => s.id === selectedId) : undefined;
  const installed = office.installedUpgrades.find(
    (u) => u.slotId === selectedId,
  );
  const upgrade = installed && getUpgradeById(installed.upgradeId);
  const visit = installed && officeMoments({ employees, founder, office, projects, daysPlayed: days })
    .find(m => m.slotId === installed.slotId);
  const desks = areas.filter(a => a.type === "workstation");
  const seats = seatPlan(roster,desks,office.assignments,office);
  const occupants = visit ? roster.filter(person => visit.ids.includes(person.id))
    : selected?.type === "workstation" ? seats[desks.indexOf(selected)].filter(e=>!e.career?.leaveUntil) : [];
  const next =
    officeLayouts[officeLayouts.findIndex((l) => l.id === office.size) + 1];
  const salaries = employees.reduce((sum, e) => sum + e.salary, 0);
  const overhead = salaries + office.rent;
  const morale = employees.length
    ? Math.round(
        employees.reduce((sum, e) => sum + e.morale, 0) / employees.length,
      )
    : 0;
  const present = roster.filter(e => !e.career?.leaveUntil);
  const researchBonus = useGameStore(s => operatingBonuses(s).researchBonus);
  const schedule = labSchedule(workload, researchBonus);
  const openTrial = workload.researchNodes.some(node =>
    trialTerms(node, "client", schedule.assignments.get(node.id)?.rate ?? 0));
  const latest = useGameStore((s) => s.shippedProducts.at(-1));
  const canRefine = !workload.applied && research >= studyCost && workload.researchNodes.every(n => n.completed)
    && !!latest;
  const needsClient = !workload.contracts.some(c => c.status === "active") &&
    workload.researchNodes.some(n => n.trial?.kind === "client" && n.trial.remaining);
  const working = new Set([
    ...schedule.projectShares.keys(), ...schedule.crew ?? [],
    ...Array.from(schedule.assignments.values(), a => a.person.id),
  ]).size;
  const blocked = projects.length - schedule.builds.length;
  const upgrades = selected
    ? getUpgradesForSlot(selected.type, office.size)
    : [];
  const levelCost =
    installed && upgrade ? Math.floor(upgrade.cost * installed.level * 0.6) : 0;
  const news = useGameStore((s) => s.competitorNews[0]);
  const deals = useGameStore((s) => s.funding.deals);
  const firstLaunch = launches === 0;
  const paused = useGameStore((s) => s.isPaused);
  const needsTeam = !roster.length;
  const ready = working > 0 && paused;
  const welcome = firstLaunch && !employees.length && !projects.length && !working && days === 0;
  const guide = firstLaunch && !needsTeam && !projects.length && !working;
  const title = welcome && office.size === "hacker_den" ? "Welcome to the garage."
    : guide ? "Your team is ready."
    : firstLaunch ? "Your first launch."
    : office.size === "hacker_den" ? "Your little corner of the Valley."
    : officeStyles[office.size].era + ".";
  return (
    <div className="headquarters" data-office={office.size}>
      {previewId && <UpgradePreview initialId={previewId} onClose={() => setPreviewId(null)} />}
      <PageHeader
        eyebrow={`${companyName}  /  HEADQUARTERS  /  DAY ${days + 1}`}
        title={title}
        description={welcome && office.size === "hacker_den"
          ? `${founder ? founder.name + " is at the workbench. Build solo or hire your first teammate." : "Start by hiring your first teammate."} ${dollars(money)} in the bank.`
          : ready ? "The clock is paused. Press Play to get your team working."
          : blocked ? `${blocked} ${blocked === 1 ? 'project needs' : 'projects need'} more people. Reassign teammates or wait for them to return from leave.`
          : guide ? "Pick a product and give your team their first assignment."
          : office.size === "hacker_den" ? "Big ideas. Borrowed furniture. A completely reasonable burn rate."
          : `${layout.name} · ${working} working, ${present.length - working} idle. ${layout.baseCapacity + bonuses.capacity - employees.length} open seats.`}
        action={
          <Button
            icon={ready ? "play" : needsTeam ? "team" : "projects"}
            variant="primary"
            onClick={() => ready ? useGameStore.getState().togglePause()
              : navigate?.(needsTeam ? "employees" : "projects")}
          >
            {ready ? "Play simulation" : needsTeam ? "Hire a teammate" : projects.length ? "Manage projects" : "Plan a project"}
          </Button>
        }
      />
      {onFounder && <FounderNotice open={onFounder} />}
      <div className="metrics-grid">
        <div className="metric">
          <span>
            Cash in the bank <Icon name="chart" size={15} />
          </span>
          <strong>{dollars(money)}</strong>
          <small>
            {overhead > 0
              ? `${Math.max(0, money / overhead).toFixed(1)} months of overhead covered`
              : "No overhead. Suspiciously efficient."}
          </small>
          <div className="metric-line mint" />
        </div>
        <div className="metric">
          <span>
            Monthly overhead <Icon name="contract" size={15} />
          </span>
          <strong>
            {dollars(overhead)}
            <em>/ mo</em>
          </strong>
          <small>Payroll + rent. The price of disruption.</small>
          <div className="metric-line amber" />
        </div>
        <div className="metric">
          <span>
            Team morale <Icon name="team" size={15} />
          </span>
          <strong>
            {!employees.length ? "—" : morale}
            {!!employees.length && <em>/ 100</em>}
          </strong>
          <small>
            {employees.length
              ? morale >= 70
                ? "Cautiously buying into the vision."
                : "The all-hands could have been an email."
              : "Hire someone to believe in you."}
          </small>
          <div className="metric-line mint" />
        </div>
        <div className="metric">
          <span>
            Reputation <Icon name="flag" size={15} />
          </span>
          <strong>
            {Math.round(reputation)}
            <em> rep</em>
          </strong>
          <small>
            {Math.round(research)} research points · {schedule.builds.length} active {schedule.builds.length === 1 ? 'project' : 'projects'}
          </small>
          {(needsClient || openTrial || canRefine) && <button className="lab-link" onClick={() => navigate?.("research")}>
            {needsClient ? "Pilot needs a contract" : canRefine ? "Refine a product" : "Research trial available"} →
          </button>}
          <div className="metric-line lilac" />
        </div>
      </div>
      {(managed || office.size === "half") && <ExecutiveOverview open={executiveOpen} toggle={setExecutiveOpen} visit={visitSite} />}
      <CashFlow projects={() => navigate?.("projects")} contracts={() => navigate?.("contracts")} moved={() => {
        setSelectedId(null); setSiteId(undefined); setEditing(undefined); setArchitectAt(undefined); setArrival(0);
      }} />
      {office.size === "campus" && <ListingPlan openMarket={() => navigate?.("market")} />}
      <div className="hq-grid">
        <section className="office-panel" ref={panel}>
          {arrival > 0 && <div className="arrival" key={arrival} role="status">
            <div><strong>Welcome to {layout.name} · +{arrival} seats</strong>
              <p>{officeStyles[office.size].detail}</p>
            </div>
            <button aria-label="Dismiss office celebration" onClick={() => setArrival(0)}>×</button>
          </div>}
          {editing==="studio" && <Suspense fallback={<span>Opening design studio…</span>}>
            <OfficeStudio site={site?.id??0} title={site?.label??layout.name} wins={wins}
              close={()=>{setEditing(undefined);setSelectedId(null);}} />
          </Suspense>}
          {editing==="plan" && <FloorEditor site={site?.id??0} title={site?.label??layout.name}
            close={()=>{setEditing(undefined);setSelectedId(null);}} />}
          <div className="section-heading">
            <div className="section-title">
              <Icon name="office" />
              <h2>{layout.name}</h2>
              <Badge>LEVEL {office.level}</Badge>
            </div>
            {managed && <Button icon="box" aria-pressed={architect} onClick={()=>{
              setSelectedId(null);
              setArchitectAt(architect ? undefined : office.size);
            }}>{architect ? "Back to zones" : "Architect mode"}</Button>}
            {architect && (!sites.length||site) && <div className="design-actions"><Button icon="box" variant="primary" onClick={()=>setEditing("studio")}>Design in 3D</Button>
              <Button icon="projects" className="edit-floor" onClick={()=>setEditing("plan")}>Edit floor</Button></div>}
            <span className="muted" title={office.size === "hacker_den" ? "New tables appear as the team grows." : undefined}>
              {employees.length} / {layout.baseCapacity + bonuses.capacity}{" "}
              {office.size === "hacker_den" ? "team spots" : "seats"}{founder && " + founder"}
            </span>
          </div>
          {architect && (!sites.length || site) && office.floorPlans?.[site?.id??0] && !activePlans(office,roster)?.[site?.id??0] &&
            <div className="arrival">Using the original layout. Edit this floor to make space for the new desks or equipment.</div>}
          {sites.length > 0 && <FloorDirectory sites={sites} current={site} desks={desks} seats={seats}
            choose={chooseSite} />}
          {office.size === "hacker_den" && (
            <div className="garage-view-switch" role="group" aria-label="Office presentation">
              <button type="button" aria-pressed={illustrated} onClick={() => setIllustrated(true)}>Garage view</button>
              <button type="button" aria-pressed={!illustrated} onClick={() => setIllustrated(false)}>3D layout</button>
              <span>Select a work area to inspect or furnish it</span>
            </div>
          )}
          {office.size === "hacker_den" && illustrated ? (
            <IllustratedGarage companyName={companyName} selectedSlot={selected?.id ?? null} onSelect={setSelectedId}
              upgrades={office.installedUpgrades} paused={paused} speed={speed} working={working} staff={roster.length} />
          ) : <Suspense
            fallback={
              <div className="office-scene scene-loading">
                Opening {layout.name}…
              </div>
            }
          >
            <OfficeScene
              architectMode={architect}
              siteId={site?.id ?? 0}
              initiallyOpen={welcome && office.size === "hacker_den"}
              covered={executiveOpen || !!editing || !!previewId || expand || screening}
              wins={wins}
              selectedSlot={selected?.id ?? null}
              onFounder={onFounder} onSelect={architect ? selectArea : undefined}
            />
          </Suspense>}
          <div className="office-footnote">
            <span>
              <span className="status-dot" />
              {working} working · {present.length - working} idle
            </span>
            <span>{dollars(office.rent)} monthly rent</span>
          </div>
          {architect && (!sites.length || site) && <OfficeDesigner site={site} />}
          {!architect && <ZonePanel key={office.size} site={site?.id} choose={chooseSite} />}
          <OfficeJourney ready={canMove} companyName={companyName} onReplay={layout => onScreen?.({ layout, replay: true })} size={office.size} launches={launches} wins={wins} deals={deals.length} onExplore={() => setExpand(true)} />
          {architect && <div className="area-picker">
            <div className="area-picker-heading">
              <span className="eyebrow">{site?.label ?? "OFFICE AREAS"}</span>
              <button type="button" className="ui-button" onClick={() => setPreviewId("basic_desks")}>Browse all upgrades</button>
            </div>
            <div className="area-buttons">
              {sites.length>0 && !site && sites.map(s=><button key={s.id} className="area-button" onClick={()=>setSiteId(s.id)}>
                <Icon name="office" size={17} /><span>{s.label}<small>{areas.filter(a=>a.site===s.id && office.installedUpgrades.some(item=>item.slotId===a.id)).length} installed</small></span>
              </button>)}
              {areas.filter(slot=>!sites.length || (slot.site ?? sites[0].id)===site?.id).map((slot) => {
                const item = office.installedUpgrades.find(
                  (u) => u.slotId === slot.id,
                );
                return (
                  <button
                    key={slot.id}
                    className={`area-button ${selectedId === slot.id ? "selected" : ""}`}
                    onClick={() =>
                      selectArea(selectedId === slot.id ? null : slot.id)
                    }
                    aria-pressed={selectedId === slot.id}
                  >
                    <Icon name={icons[slot.type]} size={17} />
                    <span>
                      {slot.name}
                      <small>
                        {item
                          ? `${getUpgradeById(item.upgradeId)?.name} · Lv ${item.level}`
                          : "Choose equipment"}
                      </small>
                    </span>
                    <Icon name={item ? "check" : "plus"} size={14} />
                  </button>
                );
              })}
            </div>
          </div>}
        </section>
        <aside className="hq-inspector">
          <OfferNotice />
          {selected ? (
            <section ref={inspector} className="inspector-card">
              <div className="section-heading">
                <h2>{selected.name}</h2>
                <Button
                  icon="close"
                  variant="ghost"
                  aria-label="Close area details"
                  onClick={() => setSelectedId(null)}
                />
              </div>
              <div className="inspector-body">
                <span className="object-icon">
                  <Icon name={icons[selected.type]} size={28} />
                </span>
                <h3>{upgrade ? upgrade.name : "Make yourself at home."}</h3>
                <p>
                  {upgrade
                    ? upgrade.description
                    : "Choose equipment for this area. It moves with you when you expand."}
                </p>
                {occupants.length > 0 && <div className="area-crew">
                  <span>{visit?.title ?? "Assigned desks"}</span>
                  <div>{occupants.map(person => (
                    <button key={person.id} aria-label={`Check in with ${person.name} from ${selected.name}`}
                      title={person.name} onClick={() => person.id === founderId ? onFounder?.() : useGameStore.getState().talkTo(person.id)}>
                      <EmployeePortrait employee={person} />
                      {person.name.split(" ")[0]}
                    </button>
                  ))}</div>
                </div>}
                {upgrade && installed ? (
                  <>
                    <UpgradeInspection key={selected.id} installed={installed} areaName={selected.name}
                      onClose={() => setSelectedId(null)} onExpand={() => setPreviewId(upgrade.id)} />
                    <Badge tone="green">
                      Installed · Level {installed.level} / {upgrade.maxLevel}
                    </Badge>
                    <div className="bonus-list">
                      {Object.entries(upgrade.effects).map(([key, value]) => (
                        <div key={key}>
                          <span>{key.replace(/([A-Z])/g, " $1")}</span>
                          <strong>
                            +
                            {[
                              "productivity",
                              "research",
                              "burnoutReduction",
                            ].includes(key)
                              ? `${Math.round(value * (key === "capacity" ? 1 : 1 + (installed.level - 1) * 0.4) * 100)}%`
                              : value *
                                (key === "capacity"
                                  ? 1
                                  : 1 + (installed.level - 1) * 0.4)}
                          </strong>
                        </div>
                      ))}
                    </div>
                    {sites.length ? <select className="transfer-item" value="" aria-label="Relocate equipment" onChange={e=>{
                      const dest = layout.slots.find(s=>s.id===e.target.value);
                      if (dest && useGameStore.getState().moveEquipment(selected.id,dest.id)) {
                        setSiteId(dest.site);
                        setSelectedId(dest.id);
                        showInstallation(true);
                      }
                    }}>
                      <option value="">Move or swap equipment…</option>
                      {layout.slots.filter(s=>s.type===selected.type && s.id!==selected.id).map(slot=>
                        <option value={slot.id} key={slot.id}>{office.installedUpgrades.some(item=>item.slotId===slot.id) ? "Swap" : "Move"} · {sites.find(s=>s.id===slot.site)?.code} · {slot.name}</option>)}
                    </select> : layout.slots.filter(s => s.type === selected.type && s.id !== selected.id).map(slot => (
                      <Button key={slot.id} onClick={() => {
                        if (useGameStore.getState().moveEquipment(selected.id, slot.id)) {
                          setSelectedId(slot.id);
                          showInstallation(true);
                        }
                      }}>
                        {office.installedUpgrades.some(item => item.slotId === slot.id) ? "Swap with" : "Move to"} {slot.name}
                      </Button>
                    ))}
                    {installed.level < upgrade.maxLevel && (
                      <Button
                        variant="primary"
                        disabled={money < levelCost}
                        onClick={() =>
                          showInstallation(useGameStore.getState().upgradeSlot(selected.id))
                        }
                      >
                        Upgrade · {dollars(levelCost)}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      onClick={() =>
                        useGameStore.getState().removeSlotUpgrade(selected.id)
                      }
                    >
                      Sell for {dollars(upgrade.cost * 0.5)}
                    </Button>
                  </>
                ) : (
                  <div className="upgrade-list">
                    {upgrades.map((option) => (
                      <div className="upgrade-option upgrade-option--illustrated" key={option.id}>
                        <button type="button" className="upgrade-photo-button" aria-label={`Preview ${option.name}`} onClick={() => setPreviewId(option.id)}>
                          <UpgradeArtwork upgradeId={option.id} thumbnail /><span>Take a closer look ↗</span>
                        </button>
                        <div>
                          <strong>{option.name}</strong>
                          <small>{option.description}</small>
                        </div>
                        <Button
                          variant="secondary"
                          aria-label={`Install ${option.name} for ${dollars(option.cost)}`}
                          disabled={
                            money < option.cost ||
                            (!!option.requiresEmployees &&
                              employees.length < option.requiresEmployees)
                          }
                          onClick={() =>
                            showInstallation(useGameStore.getState().installUpgrade(selected.id, option.id))
                          }
                        >
                          {dollars(option.cost)} <Icon name="plus" size={13} />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          ) : (
            <>
              {firstLaunch ? <LaunchChecklist /> : (
                <>
                  <section className="hq-wire">
                    <RivalChallenge brief />
                    {news && <span>Valley wire · {news.headline}</span>}
                    <button onClick={() => navigate?.("market")}>Scout rivals →</button>
                  </section>
                  {latest?.reception && (
                    <button className="recent-review" onClick={() => navigate?.("projects")}>
                      <span className="eyebrow">LATEST RELEASE</span>
                      <h3>{latest.name}</h3>
                      <Stars score={latest.reception.stars} />
                      <p>“{latest.reception.reviews[0].text}”</p>
                      <strong>{latest.reception.response ? "View reviews" : "Respond to reviews"} →</strong>
                    </button>
                  )}
                </>
              )}
              {!firstLaunch && projects.length > 0 && <section className="inspector-card">
                <div className="section-heading">
                  <h2>The next big thing</h2>
                  <Badge>{projects.length}</Badge>
                </div>
                <div className="inspector-body">
                  {
                    projects.slice(0, 3).map((project) => {
                      const progress = Math.min(
                        100,
                        Math.floor(
                          (project.progress / project.maxProgress) * 100,
                        ),
                      );
                      return (
                        <button
                          className="project-preview"
                          key={project.id}
                          onClick={() => navigate?.("projects")}
                        >
                          <span>
                            <strong>{project.name}</strong>
                            <Icon name="arrow" size={15} />
                          </span>
                          <small>
                            {schedule.builds.includes(project) ? `${project.team.length} assigned` : 'On hold · needs staff'} · {progress}% complete
                          </small>
                          <div className="ui-progress">
                            <div style={{ width: `${progress}%` }} />
                          </div>
                        </button>
                      );
                    })
                  }
                </div>
              </section>}
              <section className="mentor-card">
                <div className="mentor-heading">
                  <span className="mentor-avatar">EB</span>
                  <div>
                    Erik Bachmann
                    <small>Incubator owner · {incubatorOwnership(deals).toFixed(1)}% stake</small>
                  </div>

                </div>
                <blockquote>
                  “
                  {
                    [
                      office.size === "hacker_den"
                        ? "The garage isn’t small. It’s an exclusive, high-density innovation campus."
                        : "Look at this place. We’re one espresso machine away from a second mortgage.",
                      "You don’t need revenue. You need a better explanation for not having revenue.",
                      "A pivot is just a mistake with a press release.",
                      "The coffee machine is not an expense. It is your entire retention strategy.",
                    ][Math.floor(days / 3) % 4]
                  }
                  ”
                </blockquote>
                <span className="eyebrow">UNSOLICITED FOUNDER ADVICE</span>
              </section>
            </>
          )}
        </aside>
      </div>
      <div className="hq-bottom">
        <div>
          <span className="eyebrow">THE OPERATING PRINCIPLE</span>
          <p>Move fast. Break things. Tell investors it’s a feature.</p>
        </div>
        <span>
          Day {days + 1} of changing the world <Icon name="arrow" size={16} />
        </span>
      </div>
      {expand && next && (
        <Modal title={`Move to ${next.name}`} onClose={() => setExpand(false)}>
          <div className="modal-body">
            <div className="lease-preview">
              <Suspense fallback={<div className="office-scene scene-loading">Opening {next.name}…</div>}>
                <OfficeScene previewSize={next.id} wins={wins} selectedSlot={null} />
              </Suspense>
            </div>
            <p>{officeStyles[next.id].detail}</p>
            <LeaseChecklist />
            <div className="bonus-list">
              <div>
                <span>One-time relocation</span>
                <strong>{dollars(next.upgradeCost)}</strong>
              </div>
              <div>
                <span>New monthly rent</span>
                <strong>{dollars(next.baseRent)}</strong>
              </div>
              <div>
                <span>Base capacity</span>
                <strong>{next.baseCapacity} seats</strong>
              </div>
            </div>
            <p className="muted">
              {money < next.upgradeCost ? dollars(next.upgradeCost - money) + " more needed" : dollars(money - next.upgradeCost) + " after the move"} · {next.baseCapacity - layout.baseCapacity} more base seats.
              {" "}All installed equipment keeps its level and bonuses.
              {!!office.organization?.renewals?.length && " Budget renewals stop on moving day. Paid periods stay active."}
            </p>
            <Button
              variant="primary"
              disabled={!canMove}
              onClick={() => {
                useGameStore.getState().upgradeOfficeSize();
                if (useGameStore.getState().office.size !== next.id) return;
                if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && loadIntroSettings().playMoves)
                  onScreen?.({ layout: next, replay: false });
                setArrival(next.baseCapacity - layout.baseCapacity);
                requestAnimationFrame(() => panel.current?.scrollIntoView({block: "start"}));
                setSelectedId(null);
                setSiteId(undefined);
                setArchitectAt(undefined);
                setExpand(false);
              }}
            >
              Sign the lease · {dollars(next.upgradeCost)}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
