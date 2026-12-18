import {
  departmentFor, departmentIds, departmentNames, departmentUnlocked, isDepartment, type Department,
} from '../data/departments';
import type { Employee, GameState, Office } from './gameStore';
import type { CombinedBonuses } from './bonuses';
import { decide, topics, type advanceCare } from './employeeCare';
import { lifeOf, remember } from './teamStories';

export { departmentFor, departmentIds, departmentNames, departmentUnlocked, type Department };
type Director = { employeeId: string; since: number; executive?: boolean; delegated?: boolean };
export type Organization = {
  members: Record<string, Department>;
  payBands?: Record<string, 'director' | 'executive'>;
  directors?: Partial<Record<Department, Director>>;
  grants?: Partial<Record<Department, number>>;
  renewals?: Department[];
  priority?: Department;
};
export type OrgAction =
  | { type: 'assign' | 'lead'; department: Department; employeeId: string }
  | { type: 'fund' | 'promote' | 'delegate' | 'prioritize' | 'renew'; department: Department };

// Keeping pay after a transfer should not create a new raise on each reappointment.
export function leadershipRaise(office: Office, employeeId: string, promote = false) {
  const band = office.organization?.payBands?.[employeeId];
  if (band === 'executive') return 0;
  return promote ? 15 : band === 'director' ? 0 : 10;
}

const grantDays = 30;
const executiveDays = 30;
const executiveTitles: Record<Department, string> = {
  engineering: 'Chief Technology Officer', research: 'Chief Scientist', design: 'Chief Product Officer',
  sales: 'Chief Revenue Officer', it: 'Chief Information Officer', people: 'Chief People Officer',
  marketing: 'Chief Marketing Officer', success: 'Chief Customer Officer', finance: 'Chief Financial Officer',
  security: 'Chief Information Security Officer', legal: 'General Counsel', strategy: 'Chief Strategy Officer',
};

// The first number is the maximum output of a fully funded team with an
// executive. A supporting department contributes only while people are present.
const programs = {
  engineering: { metric: 'build', max: .12, partner: 'design' },
  research: { metric: 'study', max: .18, partner: 'it' },
  design: { metric: 'build', max: .08, partner: 'engineering' },
  sales: { metric: 'income', max: .032, partner: 'success' },
  it: { metric: 'compute', max: 12, partner: 'engineering' },
  people: { metric: 'morale', max: .25, partner: 'finance' },
  marketing: { metric: 'income', max: .024, partner: 'design' },
  success: { metric: 'income', max: .024, partner: 'engineering' },
  finance: { metric: 'build', max: .05, partner: 'people' },
  security: { metric: 'study', max: .09, partner: 'it' },
  legal: { metric: 'income', max: .02, partner: 'sales' },
  strategy: { metric: 'income', max: .025, partner: 'finance' },
} as const;

const benefits = {
  build: 'base project speed bonus', study: 'base lab speed bonus', compute: 'compute capacity',
  income: 'subscription income', morale: 'morale per day',
};
const descriptions: Record<Department,string> = {
  engineering: 'Release tooling', research: 'Model training', design: 'Prototype testing', sales: 'Client renewals',
  it: 'Cloud capacity', people: 'Team coaching', marketing: 'Product campaigns', success: 'Customer retention',
  finance: 'Procurement support', security: 'Secure lab access', legal: 'License negotiations', strategy: 'Channel partners',
};

type Team = Pick<GameState,'employees' | 'office' | 'daysPlayed'>;
type Lab = Partial<Pick<GameState,'projects' | 'researchNodes' | 'applied' | 'shippedProducts'>>;
type Company = Team & Lab;
type Board = Company & Partial<Pick<GameState,'money'|'debt'>>;
const available = (e: Employee) => !e.career?.leaveUntil && e.career?.request?.kind !== 'notice';
export const canDirect = (e: Employee) => e.role !== 'intern' && available(e);

// Drop references to past employees and expired grants on reload. Only a
// director's own department can retain their approval rights.
export function restoreOrganization(
  raw: Organization | undefined, employees: Employee[], day: number,
): Organization | undefined {
  if (!raw || typeof raw !== 'object') return;
  const members = Object.fromEntries(employees.flatMap(({ id }) => {
    const dept = raw.members?.[id];
    return isDepartment(dept) ? [[id, dept]] : [];
  }));
  const payBands = Object.fromEntries(employees.flatMap(({ id }) => {
    const band = raw.payBands?.[id];
    return band === 'director' || band === 'executive' ? [[id, band]] : [];
  }));
  const directors: Organization['directors'] = {};
  const grants: Organization['grants'] = {};
  for (const id of departmentIds) {
    const post = raw.directors?.[id];
    if (post && members[post.employeeId] === id && Number.isSafeInteger(post.since) &&
      post.since >= 0 && post.since <= day && employees.some(e => e.id === post.employeeId && e.role !== 'intern')) {
      if (post.executive === true || !Object.hasOwn(payBands,post.employeeId)) {
        payBands[post.employeeId] = post.executive === true ? 'executive' : 'director';
      }
      directors[id] = {
        employeeId: post.employeeId, since: post.since,
        executive: post.executive === true, delegated: post.delegated === true,
      };
    }
    const expiry = raw.grants?.[id];
    if (expiry && Number.isSafeInteger(expiry) && expiry > day && expiry <= day + grantDays) grants[id] = expiry;
  }
  const renewals = departmentIds.filter(id => grants[id] && Array.isArray(raw.renewals) && raw.renewals.includes(id));
  return { members, directors, grants, payBands, ...(renewals.length ? {renewals} : {}), priority: isDepartment(raw.priority) ? raw.priority : undefined };
}

function operatingTeams(s: Board) {
  const { office, employees, daysPlayed } = s;
  const org = office.organization;
  const teams = new Map<Department,Employee[]>();
  for (const employee of employees) {
    const home = departmentFor(employee,office);
    if (!teams.has(home)) teams.set(home, []);
    teams.get(home)!.push(employee);
  }
  const open = departmentIds.filter(id => departmentUnlocked(id, office.size));
  const directorsUnlocked = office.level >= 5;
  const budget = [0,0,0,0,1500,3000,6000,8500,12000][office.level] ?? 12000;
  return open.map(id => {
    const members = teams.get(id) ?? [];
    const post = directorsUnlocked && org?.directors?.[id] || undefined;
    const leader = post && members.find(e => e.id === post.employeeId && e.role !== 'intern');
    const executive = !!leader && !!post?.executive;
    const delegated = !!leader && !!post?.delegated;
    const staffed = members.filter(available).length;
    const salary = members.reduce((sum,e) => sum + e.salary,0);
    const daysToPromotion = post ? Math.max(0, post.since + executiveDays - daysPlayed) : executiveDays;
    const onDuty = !!leader && available(leader);
    const priority = org?.priority === id && members.length > 0 && office.level >= 4;
    const fundedDays = office.level >= 4 ? Math.max(0,(org?.grants?.[id] ?? 0) - daysPlayed) : 0;
    const canFund = office.level >= 4 && !fundedDays && staffed > 0 && !s.debt && (s.money ?? 0) >= budget;
    const canLead = directorsUnlocked && !s.debt && members.some(e=>e!==leader && canDirect(e));
    const canPromote = office.level >= 6 && !s.debt && onDuty && !executive && !daysToPromotion;
    const executiveTitle = executiveTitles[id];
    const title = executive ? executiveTitle : 'Director of ' + departmentNames[id];
    const leadership = leader && onDuty
      ? (.3 + Math.min(10, leader.skills.management) * .012 + (executive ? .18 : 0)) : 0;
    const effort = (leadership + (fundedDays ? .4 : 0)) * Math.min(1, staffed / 3) * (priority ? 1.35 : 1);
    return { id, name: departmentNames[id], members, staffed, salary, leader, onDuty, title, executiveTitle,
      executive, delegated, priority, fundedDays, budget, daysToPromotion, canPromote, canLead,
      canDelegate: !!leader, canFund, effort };
  });
}

export function hardwareCapacity(upgrades: Office['installedUpgrades']) {
  return upgrades.reduce((sum,u) =>
    sum + (u.upgradeId === 'server_room' ? 10 : u.upgradeId === 'server_closet' ? 3 : 0) * u.level,0);
}

export function organizationReport(s: Board) {
  const teams = operatingTeams(s);
  const active = new Set(teams.filter(t=>t.staffed).map(t=>t.id));
  const outputs = teams.map(t => {
    const { partner, max, metric } = programs[t.id];
    const supportNeeded = departmentUnlocked(partner,s.office.size) && !active.has(partner);
    const value = max * Math.min(1,t.effort) * (supportNeeded ? .6 : 1);
    return { ...t, metric, value, dependency: supportNeeded ? departmentNames[partner] : undefined };
  });

  // Shared IT headroom services deployed products, active builds and lab jobs.
  // Saturation affects extra research throughput only. Legacy work continues.
  const computeUsed = (s.shippedProducts?.length ?? 0) +
    (s.projects ?? []).reduce((n,p) => n + (p.complexity === 'revolutionary' ? 6 : 2),0) +
    (s.researchNodes ?? []).filter(n => !n.completed && n.progress > 0).length * 4 + (s.applied ? 4 : 0);
  const it = outputs.find(t => t.id === 'it');
  const hardware = hardwareCapacity(s.office.installedUpgrades ?? []);
  const computeCapacity = 6 + hardware + (it?.staffed ?? 0) * 2 + Math.round(it?.value ?? 0);
  const saturated = computeUsed > computeCapacity;
  const totals = { build: 0, study: 0, income: 0, morale: 0, compute: 0 };
  const rows = outputs.map(t => {
    const { metric, dependency } = t;
    const constrained = saturated && metric === 'study';
    const value = constrained ? t.value * computeCapacity / computeUsed : t.value;
    totals[metric] += value;
    const unit = metric === 'compute' ? String(Math.round(value))
      : metric === 'morale' ? value.toFixed(2) : (value*100).toFixed(1) + '%';
    const benefit = descriptions[t.id] + ' · ' + (value ? '+' + unit + ' ' : '') + benefits[metric];
    const status = !t.members.length ? 'Unstaffed' : !t.staffed ? 'Away'
      : t.leader && !t.onDuty ? 'Director away' : constrained ? 'Compute limited'
      : t.id === 'it' && saturated ? 'At capacity' : dependency ? 'Needs ' + dependency
      : !value ? 'Founder managed' : t.priority ? 'Company priority' : 'On track';
    return { ...t, status, benefit, value };
  });
  const bonuses = { productivityBonus: totals.build, researchBonus: totals.study,
    moraleBonus: totals.morale, reputationBonus: 0 };
  return { rows, bonuses, computeCapacity, computeUsed, salesBonus: totals.income, priority: rows.find(row=>row.priority)?.id };
}

function activeReport(s: Partial<Company>) {
  if (!s.office?.organization || !s.employees || s.daysPlayed === undefined || s.office.level < 4) return;
  return organizationReport({ ...s, office:s.office, employees:s.employees, daysPlayed:s.daysPlayed });
}

export function withOrganizationBonuses(s: Partial<Company>, bonuses: CombinedBonuses): CombinedBonuses {
  const effects = activeReport(s)?.bonuses;
  return effects ? { ...bonuses, productivityBonus: bonuses.productivityBonus + effects.productivityBonus,
    researchBonus: bonuses.researchBonus + effects.researchBonus, moraleBonus: bonuses.moraleBonus + effects.moraleBonus } : bonuses;
}
export function organizationSalesBonus(s: Partial<Company>) {
  return activeReport(s)?.salesBonus ?? 0;
}

export function manageOrganization(s: Board, action: OrgAction): Partial<GameState> | undefined {
  const id = action.department;
  const { office, employees, daysPlayed } = s;
  if (office.level < 4 || !isDepartment(id) || !departmentUnlocked(id, office.size)) return;
  const org: Organization = restoreOrganization(office.organization, employees, daysPlayed) ?? { members: {} };
  const row = operatingTeams(s).find(t=>t.id === id)!;
  const result: Partial<GameState> = { office: { ...office, organization: org } };
  switch (action.type) {
    case 'assign': {
      const employee = employees.find(e=>e.id===action.employeeId);
      if (!employee || departmentFor(employee,office) === id) return;
      // The previous team may be temporarily closed after a downsize.
      const previous = org.members[employee.id];
      if (previous && org.directors?.[previous]?.employeeId === employee.id) delete org.directors[previous];
      org.members = { ...org.members, [employee.id]:id };
      break;
    }
    case 'lead':
    case 'promote': {
      const promote = action.type === 'promote';
      const person = action.type === 'lead' ? row.members.find(e=>e.id===action.employeeId) : row.leader;
      if (!person || !canDirect(person) || (promote ? !row.canPromote : !row.canLead || person===row.leader)) return;
      const previous = org.members[person.id];
      if (previous && org.directors?.[previous]?.employeeId === person.id) delete org.directors[previous];
      org.members = { ...org.members, [person.id]:id };
      const raise = leadershipRaise(office, person.id, promote);
      if (raise) org.payBands = { ...org.payBands, [person.id]:promote ? 'executive' : 'director' };
      const director: Director = { employeeId:person.id, since:daysPlayed,
        executive:promote, delegated:promote && row.delegated };
      org.directors = { ...org.directors, [id]:director };
      const title = promote ? row.executiveTitle : 'Director of ' + row.name;
      result.employees = employees.map(e=>e!==person ? e : {
        ...e, salary:e.salary + Math.round(e.salary * raise / 100),
        life:remember(lifeOf(e),daysPlayed,'Appointed ' + title + '.'),
      });
      break;
    }
    case 'fund':
      if (!row.canFund || s.money === undefined) return;
      org.grants = { ...org.grants, [id]:daysPlayed + grantDays };
      result.money = s.money - row.budget;
      break;
    case 'renew':
      if (!row.fundedDays) return;
      org.renewals = org.renewals?.includes(id) ? org.renewals.filter(team=>team!==id) : [...org.renewals ?? [], id];
      break;
    case 'prioritize':
      if (!row.priority && !row.staffed) return;
      org.priority = row.priority ? undefined : id;
      break;
    case 'delegate': {
      const post = org.directors?.[id];
      if (!row.canDelegate || !post) return;
      post.delegated = !row.delegated;
      break;
    }
    default: return;
  }
  return result;
}

// Managers may approve rest and offer in-house learning. Keep compensation,
// conflicts, resignations and their own requests on the founder's desk.
export function delegateCare(office: Office, care: ReturnType<typeof advanceCare>, day: number) {
  const directors = office.organization?.directors;
  if (!directors || office.level < 5) return care;
  const employee = care.employees.find(e => e.career?.request?.opened === day);
  const request = employee?.career?.request;
  if (!employee || !request || !['leave','workshop','talk'].includes(request.kind)) return care;
  const home = departmentFor(employee,office);
  const post = directors[home];
  if (!post?.delegated || post.employeeId === employee.id) return care;
  const leader = care.employees.find(e => e.id===post.employeeId);
  if (!leader || !canDirect(leader) || departmentFor(leader,office) !== home) return care;
  const response = request.kind === 'leave' ? 'accept' : 'compromise';
  const resolved = decide({ ...care, money:0, reputation:0 }, employee.id, request.opened, response);
  if (!resolved) return care;
  const note = request.kind === 'leave' ? 'approved paid leave for ' : 'arranged in-house learning for ';
  const original = employee.name + ' · ' + topics[request.kind] + ' · See Team';
  const events = care.events.map(event=> event===original ? leader.name + ' ' + note + employee.name + '.' : event);
  return { ...care, employees:resolved.employees, events };
}

// Run after the day's payroll and debt settlement. Only renew an approved
// price on its due date. If a team is empty or cash gets tight, stop once.
export function renewBudgets(s: Team & Pick<GameState,'money'|'debt'>) {
  const org = s.office.organization;
  const due = org?.renewals?.filter(id => org.grants?.[id] === s.daysPlayed);
  if (!org || !due?.length) return;
  const grants = { ...org.grants };
  const events = [];
  const reserve = s.employees.reduce((sum,e)=>sum+e.salary,s.office.rent);
  let money = s.money;
  for (const row of operatingTeams(s)) {
    if (!due.includes(row.id)) continue;
    if (row.canFund && money >= reserve + row.budget) {
      money -= row.budget;
      grants[row.id] = s.daysPlayed + grantDays;
      events.push(row.name+' renewed · $'+row.budget.toLocaleString('en-US')+' for 30 days.');
    } else {
      events.push(row.name+' renewal stopped · '+(!row.staffed ? 'No active staff.' : 'Payroll protected.'));
    }
  }
  const renewals = org.renewals?.filter(id => (grants[id] ?? 0) > s.daysPlayed);
  return { money, office: { ...s.office, organization: { ...org, grants, renewals } }, events };
}

// A new lease changes the 30-day price, so it needs fresh approval.
export function moveOrganization(org?: Organization) {
  return org?.renewals?.length ? { ...org, renewals: undefined } : org;
}
