import { useState } from "react";
import {
  useGameStore,
  calculateUpgradeBonuses,
  type Employee,
} from "../store/gameStore";
import { generateRandomEmployee } from "../data/recruiting";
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
  const [shortlist, setShortlist] = useState(() => {
    const list: Employee[] = [];
    while (list.length < 3) list.push(generateRandomEmployee([...employees, ...list]));
    return list;
  });
  const [candidate, setCandidate] = useState<Employee | null>(null);
  const [departure, setDeparture] = useState<Employee | null>(null);
  const capacity =
    getLayoutById(office.size)!.baseCapacity +
    calculateUpgradeBonuses(office.installedUpgrades).capacity;
  const payroll = employees.reduce((sum, e) => sum + e.salary, 0);
  const hire = () => {
    if (!candidate || employees.length >= capacity) return;
    const state = useGameStore.getState();
    if (!state.spendMoney(candidate.salary)) return;
    state.addEmployee(candidate);
    if (shortlist.includes(candidate)) {
      setShortlist(shortlist.map(e => e === candidate ? generateRandomEmployee([...employees, ...shortlist]) : e));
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
            onClick={() => setCandidate(generateRandomEmployee([...employees, ...shortlist]))}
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
            return (
              <article className="employee-card" key={employee.id}>
                <Identity employee={employee} />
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
                <p className="employee-quote">“{personality(person).voice}”</p>
                <Skills employee={person} />
                <div className="employee-footer">
                  <span>${person.salary.toLocaleString()} / month</span>
                  <Button onClick={() => setCandidate(person)} aria-label={`Meet ${person.name}`}>Meet {person.name.split(" ")[0]}</Button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      {candidate && (
        <Modal
          title="Your next co-conspirator"
          onClose={() => setCandidate(null)}
        >
          <div className="modal-body">
            <Identity employee={candidate} />
            <p className="person-tag">{personality(candidate).name} · {candidate.traits.join(" · ") || candidate.role}</p>
            <p>{personality(candidate).bio}</p>
            <p className="employee-quote">“{personality(candidate).voice}”</p>
            <Skills employee={candidate} />
            <div className="bonus-list">
              <div>
                <span>Signing cost</span>
                <strong>${candidate.salary.toLocaleString()}</strong>
              </div>
              <div>
                <span>Monthly salary</span>
                <strong>${candidate.salary.toLocaleString()}</strong>
              </div>
              <div>
                <span>Starting morale</span>
                <strong>{candidate.morale}%</strong>
              </div>
            </div>
            {employees.length >= capacity && (
              <p>
                Your office is full. Add desks or expand Headquarters before
                hiring.
              </p>
            )}
            {money < candidate.salary && (
              <p>You need more cash to cover the signing cost.</p>
            )}
            <div className="modal-actions">
              <Button onClick={() => setCandidate(generateRandomEmployee([...employees, ...shortlist]))}>
                Next candidate
              </Button>
              <Button
                variant="primary"
                disabled={
                  money < candidate.salary || employees.length >= capacity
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
