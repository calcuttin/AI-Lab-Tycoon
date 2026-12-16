import { cleanProductName, suggestProductName } from "../store/productNames";
import { PayrollWarning } from './CompanyOperations';
import { contributors, founderId } from "../data/contributors";
import EmployeePortrait from "./EmployeePortrait";
import { useContributors } from "../hooks/useContributors";
import { launchOutlook, rivals } from "../store/valley";
import { launchProjection, rolloutTerms } from "../store/demand";
import { financeForecast } from "../store/operations";
import { RivalChallenge } from "./ValleyNews";
import { useState } from "react";
import { launchRevenue, useGameStore, type GameState, type Project } from "../store/gameStore";
import { projectTypes } from "../data/projectTypes";
import { useTeamAssignment } from "../hooks/useTeamAssignment";
import { showNotification } from "../systems/feedback";
import { Button, Modal } from "./ui/Primitives";


const scopes = [
  { label: "Quick demo", time: 0.6, quality: -1 },
  { label: "Standard", time: 1, quality: 0 },
  { label: "Polished", time: 1.4, quality: 1 },
];

function repeatAdvice(s: GameState, type: string, available: number) {
  const releases = s.shippedProducts.filter(p => p.type === type);
  const options = releases.flatMap(product => {
    const terms = rolloutTerms(product, s.daysPlayed, s.totalRevenueEver);
    return terms ? [{ product, terms }] : [];
  });
  // One release may still be building its audience while another can grow today.
  const ready = options.filter(o => o.terms.ready).sort((a, b) => a.terms.cost - b.terms.cost)[0];
  const next = ready ?? options[0];
  let reason = "";
  if (next) {
    const { product, terms } = next;
    const { daysLeft, salesLeft, cost } = terms;
    if (daysLeft) {
      const wait = `${daysLeft} more ${daysLeft === 1 ? "day" : "days"}`;
      reason = product.rollout ? `${product.name} has ${wait} in its current rollout.`
        : `${product.name} needs ${wait} to build an audience.`;
    } else if (salesLeft) {
      reason = `${terms.name} requires $${salesLeft.toLocaleString()} more in sales and contracts.`;
    } else if (s.debt) {
      return "Settle outstanding bills before entering a new market.";
    } else if (s.money < cost) {
      return `You need $${(cost - s.money).toLocaleString()} more for ${product.name}’s next rollout.`;
    } else if (financeForecast(s, cost).shortfall) {
      return `A $${cost.toLocaleString()} rollout would put payroll at risk. Check Cash flow at HQ.`;
    } else {
      return `Expand ${product.name} under Live products. ${terms.name} costs $${cost.toLocaleString()} and adds $${terms.income.toLocaleString()}/day at completion.`;
    }
  }
  const untried = projectTypes.filter(t =>
    !s.shippedProducts.some(p => p.type === t.id) && !s.projects.some(p => p.type === t.id));
  const fresh = untried.find(t => s.unlockedProjectTypes.includes(t.id)
    && t.minTeamSize <= available && t.baseCost <= s.money && !financeForecast(s, t.baseCost).shortfall);
  if (fresh) return `${reason} ${fresh.name} reaches a different audience.`.trim();
  const study = s.researchNodes.find(n => n.unlocked && !n.completed &&
    untried.some(t => !s.unlockedProjectTypes.includes(t.id) && t.requiredTech.includes(n.id)
      && t.requiredTech.every(id => id === n.id || s.unlockedTechnologies.includes(id))));
  return study ? `${reason} ${study.name} unlocks new products in the Research lab.`.trim() : reason;
}

export default function ProjectPlanner({ onClose, onStarted }: { onClose: () => void; onStarted?: () => void }) {
  const projects = useGameStore((s) => s.projects);
  const employees = useContributors();
  const [scope, setScope] = useState(scopes[1]);
  const { getTeamImpact } = useTeamAssignment(null);
  const money = useGameStore((s) => s.money);
  const unlocked = useGameStore((s) => s.unlockedProjectTypes);
  const products = useGameStore((s) => s.shippedProducts);
  const competitors = useGameStore((s) => s.competitors);
  const [selectedType, setSelectedType] = useState("");
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [name, setName] = useState("");
  const available = employees.filter(
    (e) => !e.career?.leaveUntil && !projects.some((p) => p.team.includes(e.id)),
  );
  const type = projectTypes.find((t) => t.id === selectedType);
  const validIds = teamIds.filter((id) => available.some((e) => e.id === id));
  const enteredName = cleanProductName(name);
  const suggestion = suggestProductName(enteredName || type?.name || "", [...products, ...projects]);
  const duplicate = !!enteredName && enteredName !== suggestion;
  const canStart =
    !duplicate &&
    !!type &&
    money >= type.baseCost &&
    validIds.length >= type.minTeamSize &&
    validIds.length <= type.maxTeamSize;
  const options = type ? scopes.map((option) => {
    const project: Project = {
      id: "preview",
      name: enteredName || suggestion,
      type: type.id,
      complexity: type.complexity,
      progress: 0,
      maxProgress: Math.round(type.baseTime * option.time),
      team: validIds,
      quality: Math.min(10, Math.max(1, type.baseQuality + option.quality)),
      marketAppeal: type.marketAppeal,
    };
    return { option, project, estimate: getTeamImpact(project) };
  }) : [];
  const selected = options.find(({ option }) => scope === option);
  const draft = selected?.project;
  const preview = selected?.estimate;
  const launches = useGameStore(s => s.totalProjectsCompleted);
  const estimate = draft && preview?.etaDays
    ? { ...draft, quality: preview.expectedQuality, workdays: preview.etaDays }
    : null;
  const sales = estimate ? launchRevenue(estimate, products) : 0;
  const projection = estimate && launchProjection(estimate, products, competitors);
  const advice = useGameStore(s => projection?.repeat ? repeatAdvice(s, selectedType, available.length) : "");
  const outlook = estimate && type && launchOutlook(estimate, type.baseQuality, sales, launches);
  const shared = validIds.some(id => (preview?.allocation.get(id) ?? 1) < 1);
  const start = () => {
    if (!type || !draft || !canStart) return;
    const state = useGameStore.getState();
    const roster = contributors(state);
    const team = validIds.filter(
      (id) =>
        roster.some((e) => !e.career?.leaveUntil && e.id === id) &&
        !state.projects.some((p) => p.team.includes(id)),
    );
    if (!state.unlockedProjectTypes.includes(type.id) || team.length < type.minTeamSize ||
        team.length > type.maxTeamSize) return;
    if (!state.addProject({ ...draft, id: crypto.randomUUID(), team }, type.baseCost)) return;
    onClose();
    onStarted?.();
    showNotification(
      "Project started. The demo is now only slightly fictional.",
      "success",
    );
  };
  return (
    <Modal title="Build the next big thing" onClose={onClose}>
      <div className="modal-body planner">
        <RivalChallenge brief />
        <span className="eyebrow">01 / PICK A PRODUCT</span>
        <div className="choice-grid">
          {projectTypes
            .filter((t) => unlocked.includes(t.id))
            .map((t) => (
              <button
                key={t.id}
                className={`choice-card ${selectedType === t.id ? "selected" : ""}`}
                aria-pressed={selectedType === t.id}
                onClick={() => {
                  setSelectedType(t.id);
                  setTeamIds([]);
                }}
              >
                <strong>{t.name}</strong>
                <small>{t.description}</small>
                {products.some(p => p.type === t.id)
                  ? <small>Already on sale · less demand for repeats</small>
                  : projects.some(p => p.type === t.id) && <small>Already in development</small>}
                <span>
                  <span>${t.baseCost.toLocaleString()}</span>
                  <span>
                    {t.minTeamSize}–{t.maxTeamSize} people
                  </span>
                  <span>{t.complexity} complexity</span>
                </span>
              </button>
            ))}
        </div>
        {type && (
          <>
            <label className="eyebrow" htmlFor="project-name">
              PROJECT NAME
            </label>
            <input
              id="project-name"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              placeholder={enteredName ? type.name : suggestion}
              aria-invalid={duplicate}
              aria-describedby={duplicate ? "project-name-error" : undefined}
            />
            {duplicate && <div className="name-conflict" id="project-name-error" role="alert">
              <span>That name is already in use. Choose a different name or use this one.</span>
              <Button onClick={() => setName(suggestion)}>Use {suggestion}</Button>
            </div>}
            <span className="eyebrow">
              02 / ASSEMBLE THE TEAM · {validIds.length} /{" "}
              {type.maxTeamSize}
            </span>
            <p className="muted">Mix roles to work faster. Creativity and research improve quality.
              {type.complexity === 'complex' || type.complexity === 'revolutionary'
                ? ' Research skill also speeds up this build.' : null}</p>
            <div className="choice-grid">
              {available.map((e) => (
                <button
                  className={`choice-card ${validIds.includes(e.id) ? "selected" : ""}`}
                  aria-pressed={validIds.includes(e.id)}
                  key={e.id}
                  disabled={
                    !validIds.includes(e.id) &&
                    validIds.length >= type.maxTeamSize
                  }
                  onClick={() =>
                    setTeamIds((ids) =>
                      ids.includes(e.id)
                        ? ids.filter((id) => id !== e.id)
                        : [...ids, e.id],
                    )
                  }
                >
                  <strong className="builder-name"><EmployeePortrait employee={e} />{e.name}{e.id === founderId && " · Founder"}{validIds.includes(e.id) && <span aria-hidden="true"> ✓</span>}</strong>
                  <small>
                    {e.role} · Development {e.skills.development} · Research{" "}
                    {e.skills.research} · Creativity {e.skills.creativity} · Management {e.skills.management}
                    {validIds.includes(e.id) && (preview?.allocation.get(e.id) ?? 1) < 1 &&
                      <strong> · {Math.round((preview?.allocation.get(e.id) ?? 1) * 100)}% available</strong>}
                  </small>
                </button>
              ))}
            </div>
            {!available.length && (
              <p>
                No one available. Hire from the Team tab or free someone
                from another project.
              </p>
            )}
            <span className="eyebrow">03 / CHOOSE YOUR RELEASE</span>
            <div className="release-options">
              {options.map(({ option, project, estimate }) => (
                <button key={option.label} aria-pressed={scope === option} onClick={() => setScope(option)}>
                  <strong>{option.label}{scope === option && <span aria-hidden="true"> ✓</span>}</strong>
                  <small>{estimate.etaDays ? `~${estimate.etaDays} days` : `${project.maxProgress} work units`}</small>
                  <small>{estimate.etaDays ? `${estimate.expectedQuality.toFixed(1)}/10 est. quality` : `${project.quality}/10 starting quality`}</small>
                </button>
              ))}
            </div>
            {projection && preview?.etaDays && (
              <div className="forecast" role="status">
                <strong>Launch estimate</strong>
                {preview.etaDays} days · {preview.expectedQuality.toFixed(1)}/10 quality · ${sales.toLocaleString()} revenue
                <small>{projection.customers.toLocaleString()} subscribers · ${projection.dailyRevenue.toLocaleString()}/day at launch</small>
                {projection.repeat > 0 && <small>Previous releases reduce demand for this product. {advice}</small>}
                {projects.some(p => p.type === draft?.type) && <small>A similar build is underway. The first to launch gets the larger audience.</small>}
                {shared && <small>Some teammates split time with the lab or a client. This estimate includes their current workload.</small>}
                {outlook && <small>{outlook.stars}/5 stars · {outlook.won ? "On track to beat" : "Below the target set by"} {rivals[outlook.rival].founder} if this ships next</small>}
              </div>
            )}
            <PayrollWarning spend={type.baseCost} />
            <p className="muted">
              {duplicate ? "Resolve the name conflict to start this project." : money < type.baseCost
                ? `You need $${(type.baseCost - money).toLocaleString()} more to fund this project.`
                : canStart ? "Estimates change with morale, policies and team size." : `Assign at least ${type.minTeamSize} ${type.minTeamSize === 1 ? "person" : "people"}. Work progresses while the simulation is running.`}
            </p>
          </>
        )}
        <div className="modal-actions">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!canStart} onClick={start}>
            Start project
            {type ? ` · $${type.baseCost.toLocaleString()}` : ""}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
