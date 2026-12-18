import { organizationReport } from '../store/organization';
import { departmentFor } from '../data/departments';
import { PayrollWarning } from './CompanyOperations';
import { useState } from "react";
import {
  useGameStore,
  calculateUpgradeBonuses,
  type Employee,
} from "../store/gameStore";
import { signingTerms } from '../data/founder';
import Background from './Background';
import { generateRandomEmployee, roles, type CandidateSource } from "../data/recruiting";
import { getCharacter } from "../data/characters";
import { getLayoutById } from "../data/officeLayouts";
import { Button, Badge, Modal, PageHeader } from "./ui/Primitives";
import { showNotification } from "../systems/feedback";
import { lifeOf, personality, thought } from "../store/teamStories";
import { TeamInbox } from "./TeamInbox";
import { jobTitle } from "../store/employeeCare";
import EmployeePortrait from "./EmployeePortrait";
import ProjectPlanner from "./ProjectPlanner";
import type { View } from "./GameScreen";

function Skills({ employee }: { employee: Employee }) {
  return (
    <div>
      {Object.entries(employee.skills).map(([key, value]) => (
        <div className="skill-row" key={key}>
          <span style={{ textTransform: "capitalize" }}>{key}</span>
          <div className="ui-progress">
            <div style={{ width: `${Math.min(100, value * 10)}%` }} />
          </div>
          <strong>{value}/10</strong>
        </div>
      ))}
    </div>
  );
}
function Identity({ employee }: { employee: Employee }) {
  return (
    <div className="employee-identity">
      <EmployeePortrait employee={employee} />
      <div>
        <h3>{getCharacter(employee.id)?.name ?? employee.name}</h3>
        <small>{jobTitle(employee)}</small>
      </div>
    </div>
  );
}
export default function EmployeesPanel({ navigate }: { navigate?: (view: View) => void }) {
  const [planning, setPlanning] = useState(false);
  const day = useGameStore(s => s.daysPlayed);
  const employees = useGameStore((s) => s.employees);
  const office = useGameStore((s) => s.office);
  const projects = useGameStore((s) => s.projects);
  const money = useGameStore((s) => s.money);
  const founder = useGameStore(s => s.founder);
  const launches = useGameStore(s => s.totalProjectsCompleted);
  const experienced = office.level >= 3 || launches >= 2 || day >= 60;
  const canRefer = founder && (founder.origin !== 'operator' || experienced);
  const [source, setSource] = useState<CandidateSource>('all');
  const [shortlist, setShortlist] = useState(() => {
    const list: Employee[] = [];
    // Start with a builder, a lab specialist and a wildcard.
    for (const role of ['engineer', 'researcher', roles[2 + Math.floor(Math.random() * 3)]] as const) {
      const staff = [...employees, ...list];
      const search = { founder, experienced,
        source: canRefer && !list.length ? 'network' as const : 'all' as const };
      let recruit = generateRandomEmployee(staff, role, search);
      for (let i = 0; i < 5 && list.some(p => personality(p) === personality(recruit)); i++) {
        recruit = generateRandomEmployee(staff, role, search);
      }
      list.push(recruit);
    }
    return list;
  });
  const [filter, setFilter] = useState<Employee['role'] | ''>('');
  const [candidate, setCandidate] = useState<Employee | null>(null);
  const [departure, setDeparture] = useState<Employee | null>(null);
  const capacity =
    getLayoutById(office.size)!.baseCapacity +
    calculateUpgradeBonuses(office.installedUpgrades).capacity;
  const departments = office.level >= 4 ? organizationReport({ office, employees, daysPlayed: day }).rows : [];
  const payroll = employees.reduce((sum, e) => sum + e.salary, 0);
  const terms = candidate && signingTerms(candidate, founder);
  const findCandidate = (role: Employee['role'] | '', pool = source) => {
    setSource(pool);
    setFilter(role);
    const staff = [...employees, ...shortlist];
    if (candidate && !staff.includes(candidate)) staff.push(candidate);
    setCandidate(generateRandomEmployee(staff, role || undefined, { founder, experienced, source: pool }));
  };
  const hire = () => {
    if (!candidate || employees.length >= capacity) return;
    const state = useGameStore.getState();
    if (!state.hireCandidate(candidate)) return;
    if (shortlist.includes(candidate)) {
      setShortlist(shortlist.map(e => e === candidate ? generateRandomEmployee([...employees, ...shortlist], e.role, { founder, experienced }) : e));
    }
    setCandidate(null);
    showNotification(
      `${candidate.name} joined. Someone should explain the equity.`,
      "success",
    );
  };
  return (
    <>
      <PageHeader
        eyebrow="YOUR MOST EXPENSIVE ASSET"
        title="Talent. Egos. Stock options."
        description="Build a team that can ship a product and survive a group chat."
        action={
          <Button
            icon="plus"
            variant="primary"
            onClick={() => findCandidate(filter)}
          >
            Find talent
          </Button>
        }
      />
      <div className="summary-strip">
        <span>
          <strong>
            {employees.length} / {capacity}
          </strong>{" "}
          seats filled
        </span>
        <span>
          <strong>${payroll.toLocaleString()}</strong> monthly payroll
        </span>
        <span>
          <strong>
            {
              employees.filter(
                (e) => !e.career?.leaveUntil && !projects.some((p) => p.team.includes(e.id)),
              ).length
            }
          </strong>{" "}
          available for a project
        </span>
      </div>
      <TeamInbox />
      {employees.some(e => !e.career?.leaveUntil) && !projects.length && (
        <div className="next-move">
          <div><span className="eyebrow">NEXT UP</span><h2>Give your team something to build.</h2></div>
          <Button variant="primary" icon="arrow" onClick={() => setPlanning(true)}>Plan a project</Button>
        </div>
      )}
      {planning && <ProjectPlanner onClose={() => setPlanning(false)} onStarted={() => navigate?.("projects")} />}
      {employees.length ? (
        <div className="employee-grid">
          {employees.map((employee) => {
            const project = projects.find((p) => p.team.includes(employee.id));
            const dept = departments.find(r => r.id === departmentFor(employee,office));
            return (
              <article className="employee-card" key={employee.id}>
                <Identity employee={employee} />
                {dept && <div className="person-tag">{dept.leader?.id === employee.id ? dept.title : dept.name + (dept.leader ? ' · Reports to ' + dept.leader.name : '')}</div>}
                <Background person={employee} />
                <div className="person-tag">{personality(employee).name} · {Math.round(lifeOf(employee).energy)}% energy</div>
                <p className="employee-quote">“{thought(employee, day, projects)}”</p>
                <Badge tone={project ? "green" : "amber"}>
                  {employee.career?.leaveUntil ? "ON LEAVE · BACK DAY " + (employee.career.leaveUntil + 1)
                    : employee.career?.dispute ? "IN CONFLICT" : (employee.career?.strain ?? 0) >= 50 ? "UNDER STRAIN" : project
                    ? `BUILDING · ${project.name}`
                    : "AVAILABLE FOR YOUR VISION"}
                </Badge>
                <div style={{ marginTop: 20 }}>
                  <Skills employee={employee} />
                </div>
                <div className="project-progress-label">
                  <span>Morale</span>
                  <strong>{Math.round(employee.morale)}%</strong>
                </div>
                <div className="ui-progress">
                  <div style={{ width: `${employee.morale}%` }} />
                </div>
                <Button variant="secondary" aria-label={`Check in with ${employee.name}`}
                  onClick={() => useGameStore.getState().talkTo(employee.id)}>{employee.career?.leaveUntil ? "View profile" : "Check in"}</Button>
                <div className="employee-footer">
                  <span>${employee.salary.toLocaleString()} / month</span>
                  <Button
                    variant="ghost"
                    onClick={() => setDeparture(employee)}
                  >
                    Let go
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="shortlist">
          <h2>{day === 0 ? "Pick your first teammate" : "Meet the candidates"}</h2>
          <p>Development and management drive speed. Creativity and research improve quality.</p>
          <div className="shortlist-grid">
            {shortlist.map((person) => (
              <article className="employee-card" key={person.id}>
                <Identity employee={person} />
                <Background person={person} />
                {founder && signingTerms(person, founder).discount > 0 && <Badge tone="green">Founder referral</Badge>}
                <p className="employee-quote">“{personality(person).voice}”</p>
                <Skills employee={person} />
                <div className="employee-footer">
                  <span>${person.salary.toLocaleString()} / month</span>
                  <Button onClick={() => { setFilter(''); setSource('all'); setCandidate(person); }} aria-label={`Meet ${person.name}`}>Meet {person.name.split(" ")[0]}</Button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      {candidate && terms && (
        <Modal
          title="Your next co-conspirator"
          onClose={() => setCandidate(null)}
        >
          <div className="modal-body recruit-profile">
            <div className="recruit-search">
              <label className="recruit-filter">
                Find by role
                <select value={filter} onChange={e => findCandidate(e.target.value as typeof filter)}>
                  <option value="">All roles</option>
                  {roles.map(role => <option key={role} value={role}>{role[0].toUpperCase() + role.slice(1)}</option>)}
                </select>
              </label>
              <label className="recruit-filter">
                Talent pool
                <select value={source} onChange={e => findCandidate(filter, e.target.value as CandidateSource)}>
                  <option value="all">All candidates</option>
                  <option value="campus">Campus recruits</option>
                  <option value="startup" disabled={!experienced}>Startup alumni</option>
                  {founder && <option value="network" disabled={!canRefer}>My network</option>}
                </select>
              </label>
            </div>
            {!experienced && <small className="recruit-note">Startup alumni join the pool at Sunset Works, after two launches or on day 61.</small>}
            <div className="recruit-heading">
              <Identity employee={candidate} />
              <Background person={candidate} details />
            </div>
            {(terms.discount > 0 || terms.morale > 0) && <div className="founder-benefit">
              {terms.discount > 0 && <div>{founder?.network} connection · {terms.discount}% off signing</div>}
              {terms.morale > 0 && <div>Mentor program · +{terms.morale} starting morale</div>}
            </div>}
            <p className="person-tag">{personality(candidate).name} · {candidate.traits.join(" · ") || candidate.role}</p>
            <p>{personality(candidate).bio}</p>
            <p className="employee-quote">“{personality(candidate).voice}”</p>
            <Skills employee={candidate} />
            <div className="bonus-list">
              <div>
                <span>Signing cost</span>
                <strong>${terms.cost.toLocaleString()}</strong>
              </div>
              <div>
                <span>Monthly salary</span>
                <strong>${candidate.salary.toLocaleString()}</strong>
              </div>
              <div>
                <span>Starting morale</span>
                <strong>{candidate.morale + terms.morale}%</strong>
              </div>
            </div>
            {employees.length >= capacity && (
              <p>
                Your office is full. Add desks or expand Headquarters before
                hiring.
              </p>
            )}
            <PayrollWarning spend={terms.cost} salary={candidate.salary} />
            {money < terms.cost && (
              <p>You need more cash to cover the signing cost.</p>
            )}
            <div className="modal-actions">
              <Button onClick={() => findCandidate(filter)}>
                Next candidate
              </Button>
              <Button
                variant="primary"
                disabled={
                  money < terms.cost || employees.length >= capacity
                }
                onClick={hire}
              >
                Hire {candidate.name.split(" ")[0]}
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {departure && (
        <Modal
          title={`Let ${departure.name} go?`}
          onClose={() => setDeparture(null)}
        >
          <div className="modal-body">
            <p>
              They’ll leave your team and their active project assignments.
              Monthly payroll will decrease by $
              {departure.salary.toLocaleString()}.
            </p>
            <div className="modal-actions">
              <Button onClick={() => setDeparture(null)}>
                Keep on the team
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  const state = useGameStore.getState();
                  state.removeEmployee(departure.id);
                  setDeparture(null);
                }}
              >
                Confirm departure
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
