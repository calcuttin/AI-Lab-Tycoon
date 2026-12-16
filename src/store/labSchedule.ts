import { contributors } from '../data/contributors';
import { contractCrew } from '../data/contractCrew';
import { projectTypes } from '../data/projectTypes';
import type { Employee, GameState, Project } from './gameStore';

type Company = Pick<GameState, 'employees' | 'researchNodes' | 'projects'> &
  Partial<Pick<GameState, 'contracts' | 'founder' | 'unlockedTechnologies' | 'applied'>>;

export function researchCount(state: Pick<Company, 'employees' | 'founder'>) {
  return contributors(state).filter(e => e.role === 'researcher' && !e.career?.leaveUntil).length;
}

export function minimumStaff(project: Pick<Project, 'type'>) {
  return projectTypes.find(t => t.id === project.type)?.minTeamSize ?? 1;
}

export function staffedProjects(projects: Project[], roster: Employee[]) {
  const present = new Set(roster.filter(e => !e.career?.leaveUntil).map(e => e.id));
  return projects.filter(p => new Set(p.team.filter(id => present.has(id))).size >= minimumStaff(p));
}

// Upgrades keep helping large offices without letting a campus stack enough
// bonuses to finish every project or study in a single day.
export function effectiveBonus(total: number) {
  const extra = Math.max(0, total - .4);
  return Math.min(.4, total) + .6 * extra / (.6 + extra);
}

type LabAssignment = { person: Employee; rate: number; share: number };

export function labSchedule(state: Company, bonus = 0, proposedStudyId?: string, refinementTurn = 0) {
  const roster = contributors(state).filter(e => !e.career?.leaveUntil);
  const builds = staffedProjects(state.projects, roster);
  const building = new Map<string, number>();
  for (const p of builds) {
    for (const id of new Set(p.team)) building.set(id, (building.get(id) ?? 0) + 1);
  }

  // An idle lab specialist takes priority over a teammate already on a build.
  // A resignation or leave can queue older funded studies. They resume in
  // catalog order when a researcher returns, with all prior work intact.
  const researchers = roster.filter(e => e.role === 'researcher').sort((a, b) =>
    Number(building.has(a.id)) - Number(building.has(b.id)) || b.skills.research - a.skills.research);
  const funded = state.researchNodes.filter(n => n.unlocked && !n.completed &&
    (n.progress > 0 || n.id === proposedStudyId)).map(n => n.id);
  if (state.applied || proposedStudyId === 'applied') {
    // Rotate between refinements, never in the middle of one. Use the usual
    // available specialist as cover during leave or after a resignation.
    if (!funded.length && researchers.length) {
      const rested = researchers.filter(e => (e.life?.energy ?? 85) >= 40 && !building.has(e.id));
      const pool = rested.length ? rested : researchers;
      const lead = researchers.find(e => e.id === state.applied?.leadId) ?? pool[refinementTurn % pool.length];
      researchers.unshift(...researchers.splice(researchers.indexOf(lead), 1));
    }
    funded.push('applied');
  }
  const studyByPerson = new Map(researchers.slice(0, funded.length).map((e, i) => [e.id, funded[i]]));
  const activeContract = state.contracts?.find(c => c.status === 'active');
  const architecture = state.unlockedTechnologies?.includes('neural-architecture') ?? false;
  const labBonus = effectiveBonus(bonus) + (architecture ? .2 : 0);
  const assignments = new Map<string, LabAssignment>();
  const contractShares = new Map<string, number>();
  const projectShares = new Map<string, number>();

  for (const { id } of roster) {
    const projects = building.get(id) ?? 0;
    const study = studyByPerson.get(id);
    // Contract bids need the same availability estimate before signing.
    contractShares.set(id, projects ? (study || projects > 1 ? .25 : 1 / 3) : (study ? .5 : 1));
  }
  const crew = activeContract && contractCrew(activeContract, roster, contractShares);
  for (const person of roster) {
    const id = person.id;
    const projects = building.get(id) ?? 0;
    const study = studyByPerson.get(id);
    const available = crew?.has(id) ? 1 - (contractShares.get(id) ?? 0) : 1;
    // Existing saves can contain the same teammate on multiple builds.
    const share = available / Math.max(1, projects + Number(!!study));
    if (projects) projectShares.set(id, share);
    if (study) {
      const rate = (.75 + person.skills.research * .05) * (1 + labBonus) * share;
      assignments.set(study, { person, rate: Number(rate.toFixed(5)), share });
    }
  }
  return { assignments, projectShares, contractShares, builds, crew, architecture, labBonus };
}
