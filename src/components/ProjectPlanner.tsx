import { contributors, founderId } from "../data/contributors";
import EmployeePortrait from "./EmployeePortrait";
import { useContributors } from "../hooks/useContributors";
import { launchOutlook, rivals } from "../store/valley";
import { RivalChallenge } from "./ValleyNews";
import { useState } from "react";
import { launchRevenue, useGameStore, type Project } from "../store/gameStore";
import { projectTypes } from "../data/projectTypes";
import { useTeamAssignment } from "../hooks/useTeamAssignment";
import { showNotification } from "../systems/feedback";
import { Button, Modal } from "./ui/Primitives";


const scopes = [
  { label: "Quick demo", time: 0.6, quality: -1 },
  { label: "Standard", time: 1, quality: 0 },
  { label: "Polished", time: 1.4, quality: 1 },
];

export default function ProjectPlanner({ onClose, onStarted }: { onClose: () => void; onStarted?: () => void }) {
  const projects = useGameStore((s) => s.projects);
  const employees = useContributors();
  const [scope, setScope] = useState(scopes[1]);
  const { getTeamImpact } = useTeamAssignment(null);
  const money = useGameStore((s) => s.money);
  const unlocked = useGameStore((s) => s.unlockedProjectTypes);
  const [selectedType, setSelectedType] = useState("");
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [name, setName] = useState("");
  const available = employees.filter(
    (e) => !e.career?.leaveUntil && !projects.some((p) => p.team.includes(e.id)),
  );
  const type = projectTypes.find((t) => t.id === selectedType);
  const validIds = teamIds.filter((id) => available.some((e) => e.id === id));
  const canStart =
    !!type &&
    money >= type.baseCost &&
    validIds.length >= type.minTeamSize &&
    validIds.length <= type.maxTeamSize;
  const options = type ? scopes.map((option) => {
    const project: Project = {
      id: "preview",
      name: name.trim() || type.name,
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
  const outlook = estimate && type && launchOutlook(estimate, type.baseQuality, launchRevenue(estimate), launches);
  const start = () => {
    if (!type || !draft || !canStart) return;
    const state = useGameStore.getState();
    const roster = contributors(state);
    const team = validIds.filter(
      (id) =>
        roster.some((e) => !e.career?.leaveUntil && e.id === id) &&
        !state.projects.some((p) => p.team.includes(id)),
    );
    if (team.length < type.minTeamSize || !state.spendMoney(type.baseCost))
      return;
    state.addProject({ ...draft, id: crypto.randomUUID(), team });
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
              placeholder={type.name}
            />
            <span className="eyebrow">
              02 / ASSEMBLE THE TEAM · {validIds.length} /{" "}
              {type.maxTeamSize}
            </span>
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
            {draft && preview?.etaDays && (
              <div className="forecast" role="status">
                <strong>Launch estimate</strong>
                {preview.etaDays} days · {preview.expectedQuality.toFixed(1)}/10 quality · ${launchRevenue({ ...draft, quality: preview.expectedQuality }).toLocaleString()} revenue
                {outlook && <small>{outlook.stars}/5 stars · {outlook.won ? "On track to beat" : "Below the target set by"} {rivals[outlook.rival].founder} if this ships next</small>}
              </div>
            )}
            <p className="muted">
              {money < type.baseCost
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
