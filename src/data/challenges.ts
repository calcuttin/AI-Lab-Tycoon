import type { GameState } from '../store/gameStore';
import { calculateRoomBonuses, calculateUpgradeBonuses, computeCombinedBonuses } from '../store/bonuses';
import { labSchedule } from '../store/labSchedule';
import { withOrganizationBonuses } from '../store/organization';
import { computeProjectDailyProgress } from '../store/projectProgress';
import { contractStaffing } from './contracts';
import { contributors } from './contributors';
import { trainingCost } from './founder';
import { getLayoutById } from './officeLayouts';
import { projectTypes } from './projectTypes';

export type ChallengeType = 'daily' | 'weekly';

export type ChallengeGoalType =
  | 'complete_projects'
  | 'earn_money'
  | 'hire_employees'
  | 'complete_research'
  | 'train_employees'
  | 'complete_contracts'
  | 'reach_morale'
  | 'ship_products'
  | 'project_days'
  | 'contract_days';

export interface Challenge {
  id: string;
  type: ChallengeType;
  title: string;
  description: string;
  icon: string;
  goalType: ChallengeGoalType;
  target: number;
  rewardMoney: number;
  rewardReputation: number;
  rewardLegacy?: number;
}

type Situation = Pick<GameState, 'employees' | 'projects' | 'founder' | 'researchNodes' | 'contracts' |
  'money' | 'office' | 'unlockedTechnologies' | 'policy'>;

type Goal = Omit<Challenge, 'type' | 'id' | 'rewardLegacy'>;

const build = (weekly: boolean): Goal => ({
  goalType: 'project_days', icon: '💻', target: weekly ? 4 : 1,
  title: weekly ? 'Four days of building' : 'Get a project moving',
  description: weekly ? 'Make progress on projects on four different days.' : 'Spend a day working on a staffed project.',
  rewardMoney: weekly ? 1_200 : 125, rewardReputation: weekly ? 2 : 0,
});

// Only schedule finishes that fit in the remaining window at the current
// pace. When a brief or study takes longer, offer progress goals instead.
function eligible(state: Situation, day: number, weekly: boolean) {
  const window = weekly ? 7 - day % 7 : 1;
  const goals: Goal[] = [];
  const { employees, office, projects, contracts, researchNodes, founder, money } = state;
  const roster = contributors(state).filter(e => !e.career?.leaveUntil);
  const upgrades = calculateUpgradeBonuses(office.installedUpgrades ?? []);
  const rooms = calculateRoomBonuses(office.rooms);
  const combined = withOrganizationBonuses({ ...state, daysPlayed: day }, computeCombinedBonuses(rooms, upgrades));
  const plan = labSchedule(state, combined.researchBonus);
  const estimates = projects.map(p => computeProjectDailyProgress(p, roster.filter(e => p.team.includes(e.id)),
    state.policy, office.upgrades.computers, combined, rooms, plan).etaDays).filter(days => days !== null);
  const canStart = money >= projectTypes[0].baseCost && roster.some(e => projects.every(p => !p.team.includes(e.id)));
  const effort = weekly ? 4 : 1;
  if (window >= effort && (canStart || estimates.some(days => days >= effort))) goals.push(build(weekly));
  if (estimates.some(days => days <= window)) goals.push({
    goalType: 'complete_projects', icon: '📦', title: 'Release day', description: 'Finish and ship one project.',
    target: 1, rewardMoney: weekly ? 1_500 : 500, rewardReputation: weekly ? 3 : 1,
  });

  const active = contracts.find(c => c.status === 'active');
  const offers = active ? [active] : contracts.filter(c => c.status === 'available');
  const viable = offers.map(c => {
    const { days, rate } = contractStaffing(c, state, plan.contractShares);
    const timeLeft = c.deadline - (day - (c.acceptedOnDay ?? day));
    return { days, rate, timeLeft };
  });
  if (viable.some(c => c.days <= Math.min(c.timeLeft, window))) {
    goals.push({
      goalType: 'complete_contracts', icon: '📋', title: 'Deliver a contract', description: 'Finish one client brief before the deadline.',
      target: 1, rewardMoney: weekly ? 1_500 : 500, rewardReputation: weekly ? 3 : 1,
    });
  } else if (!weekly && viable.some(c => c.rate > 0 && c.timeLeft > 0)) {
    goals.push({
      goalType: 'contract_days', icon: '📋', title: 'Client work', description: 'Make progress on a contract today.',
      target: 1, rewardMoney: 125, rewardReputation: 0,
    });
  }

  if (researchNodes.some(n => {
    const rate = plan.assignments.get(n.id)?.rate ?? 0;
    return rate > 0 && (!weekly || n.timeRequired - n.progress <= window * rate);
  })) goals.push({
    goalType: 'complete_research', icon: '🔬', target: 1,
    title: weekly ? 'Finish a study' : 'Lab work',
    description: weekly ? 'Complete a research study.' : 'Advance an active study today.',
    rewardMoney: weekly ? 1_500 : 125, rewardReputation: weekly ? 3 : 0,
  });

  const capacity = (getLayoutById(office.size)?.baseCapacity ?? 0) + upgrades.capacity;
  if (money >= 12_000 && employees.length < capacity) goals.push({
    goalType: 'hire_employees', icon: '👤', title: 'New teammate', description: 'Hire one employee.',
    target: 1, rewardMoney: weekly ? 1_200 : 400, rewardReputation: weekly ? 2 : 1,
  });
  const skills = ['development', 'creativity', 'research', 'management'] as const;
  if (employees.some(e => !e.career?.leaveUntil && !e.career?.request &&
    skills.some(skill => e.skills[skill] < 10 && trainingCost(skill, founder) <= money))) goals.push({
    goalType: 'train_employees', icon: '🎓', title: 'Learn a skill', description: 'Fund a training session for one employee.',
    target: 1, rewardMoney: weekly ? 1_000 : 400, rewardReputation: weekly ? 2 : 1,
  });
  if (!weekly && employees.length && employees.reduce((n, e) => n + e.morale, 0) / employees.length >= 81) goals.push({
    goalType: 'reach_morale', icon: '☀️', title: 'Team morale', description: 'End the day with average team morale of at least 80%.',
    target: 80, rewardMoney: 50, rewardReputation: 0,
  });
  // A small firm may spend a full week delivering a single large brief.
  if (!goals.length && weekly && viable.some(c => c.rate > 0 && c.timeLeft >= Math.min(3, window))) {
    const target = Math.min(3, window);
    goals.push({
      goalType: 'contract_days', icon: '📋', title: 'Client work',
      description: `Make progress on client work for ${target} ${target === 1 ? 'day' : 'days'}.`,
      target, rewardMoney: 300 * target, rewardReputation: 1,
    });
  }
  return goals;
}

function generate(type: ChallengeType, seed: number, state?: Situation, day = seed) {
  const weekly = type === 'weekly';
  const goals = state ? eligible(state, day, weekly) : [build(weekly)];
  if (!goals.length) return null;
  const goal = goals[seed % goals.length];
  return { id: `${type}-${seed}`, type, ...goal, ...(weekly && { rewardLegacy: 1 }) };
}

export function generateDailyChallenge(daySeed: number): Challenge;
export function generateDailyChallenge(daySeed: number, state?: Situation): Challenge | null;
export function generateDailyChallenge(daySeed: number, state?: Situation) {
  return generate('daily', daySeed, state);
}

export function generateWeeklyChallenge(weekSeed: number): Challenge;
export function generateWeeklyChallenge(weekSeed: number, state?: Situation, day?: number): Challenge | null;
export function generateWeeklyChallenge(weekSeed: number, state?: Situation, day = weekSeed * 7) {
  return generate('weekly', weekSeed, state, day);
}
