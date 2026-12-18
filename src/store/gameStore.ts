import { renewBudgets, moveOrganization, delegateCare, manageOrganization, restoreOrganization, withOrganizationBonuses, type OrgAction, type Organization } from './organization';
import { upgradeZoneState } from './facilities';
import { landmarks } from '../data/valleyIncidents';
import { floats, milestones as listingMilestones, prepareListing, type PlanChoice, type Float } from './listing';
import { chooseStrategy, restoreApplied, restoreStrategy, strategyProgress, studyCost, studyWork,
  type Applied, type Route, type Strategy } from './strategy';
import { restoreTrial, studyDay, trials, trialTerms, type Trial, type TrialKind } from './researchTrials';
import { eventHire, hasSeat, onBreak, staffingPlan, withHire } from './eventStaffing';
import { cleanProductName, restoreProductNames, suggestProductName } from './productNames';
import { labSchedule, researchCount } from './labSchedule';
import { launchProjection, productSales, growSubscriptions, markets, readyRollouts, rolloutQuote } from './demand';
import { salesGoal, leaseTerms, recurringIncome, settleCash, bridgeTerms, garageSubscriptions } from './operations';
import { travelSession } from "./officeTravel";
import { workspaceFor, type Workspace } from "../data/workspace";
import { contributors, founderId } from "../data/contributors";
import { founderChapter, founderFrom, pitchBonus, restoreFounder, signingTerms, trainingCost,
  type Experience, type Founder, type FounderProfile } from '../data/founder';
import { companyNameFrom, defaultCompanyName } from '../data/company';
import { advanceCare, decide, type Career, type Departure, type Decision } from './employeeCare';
import { developTeam, lifeOf, remember, supportTeam, withoutTeammate, type Life, type Support } from './teamStories';
import { compete, labShare, profileFor, responseTerms, reviewLaunch, rivalHeadline, rivalRecord, rivals, type Reception, type Response } from './valley';
import { incomingOffer, initialFunding, leverage, negotiate, campaignExit, exitTerms, eventCapital, prestigePreview, previousRunLabel, ownership, roundNames, type Counter, type Funding } from './investors';
import { activateSlot, alternateSlot, saveKey, type SaveSlot } from './saveSlots';
import { savedCharacter } from './savedCharacter';
import { create, type StateCreator, type StoreApi, type UseBoundStore } from 'zustand';
import { captureHotState, refreshHotStore, type HotStateSnapshot } from './hotState';
import { projectTypes } from '../data/projectTypes';
import { availableToFounder, choiceIssue, gameEvents, type EventDecision } from '../data/events';
import { getInitialEmployees } from '../data/initialTeam';
import type { EventGameState, GameEvent } from '../data/events';
import { companyPhases, type CompanyPhaseId } from '../data/milestones';
import { generateDailyChallenge, generateWeeklyChallenge, type Challenge, type ChallengeGoalType } from '../data/challenges';
import { type RoomTypeId, getRoomTypeById, officeGridSizes, type RoomEffects } from '../data/roomTypes';
import { premiumCoffee, officeLayouts, officeOrder, type InstalledUpgrade, type OfficeSizeId, getUpgradeById, getLayoutById } from '../data/officeLayouts';
import { defaultDesign, type OfficeDesign } from '../data/officeStyles';
import { corePieces, isCore, type Piece, type FloorPlans } from '../data/floorPlan';
import { inspectPlan } from '../data/walkGrid';
import { officeSites, type Assignments } from '../data/officeSites';
import { relocateOfficeUpgrades } from '../data/officeRelocation';
import { playSound } from '../systems/audio';
import { emitNotification, showNotification, triggerParticleEffect, type NotificationPayload } from '../systems/feedback';
import { computeProjectDailyProgress } from './projectProgress';
import { BALANCE } from '../data/balance';
import { shiftLength } from '../data/contractCrew';
import { getInitialContracts, contractStaffing, refreshContracts, type Contract } from '../data/contracts';
import { achievements } from '../data/achievements';
import { storyMilestones, type StoryMilestone } from '../data/characters';
import {
  calculateUpgradeBonuses,
  calculateRoomBonuses,
  computeCombinedBonuses,
  type CombinedBonuses,
  type OfficeRoom,
} from './bonuses';
import { evaluateStoryTrigger, collectStoryMilestones, restoreStory } from './storyMilestones';

export {
  calculateUpgradeBonuses,
  calculateRoomBonuses,
  computeCombinedBonuses,
  type CombinedBonuses,
  type OfficeRoom,
};

// Use the same staffing, grant dates and equipment in previews as the daily tick.
export function operatingBonuses(s: GameState) {
  return withOrganizationBonuses(s, computeCombinedBonuses(
    calculateRoomBonuses(s.office.rooms), calculateUpgradeBonuses(s.office.installedUpgrades),
  ));
}

export interface Employee {
  id: string;
  name: string;
  role: 'researcher' | 'engineer' | 'designer' | 'manager' | 'intern';
  skills: {
    research: number;
    development: number;
    creativity: number;
    management: number;
  };
  salary: number;
  morale: number;
  traits: string[];
  life?: Life;
  career?: Career;
  portrait?: number;
  portraitId?: string;
  experience?: Experience;
}

export interface Project {
  id: string;
  name: string;
  type: string;
  complexity: 'simple' | 'medium' | 'complex' | 'revolutionary';
  progress: number;
  workdays?: number;
  maxProgress: number;
  team: string[]; // employee IDs
  quality: number;
  marketAppeal: number;
}

export interface ResearchNode {
  trial?: Trial;
  id: string;
  name: string;
  description: string;
  cost: number;
  timeRequired: number;
  progress: number;
  unlocked: boolean;
  completed: boolean;
  prerequisites: string[];
  unlocks: string[];
}

export interface Office {
  level: number;
  size: OfficeSizeId;
  design?: OfficeDesign;
  finishes?: Record<number, Partial<OfficeDesign>>;
  assignments?: Assignments;
  organization?: Organization;
  floorPlans?: FloorPlans;
  upgrades: {
    computers: number;
    coffeeMachines: number;
    serverRacks: number;
    meetingRooms: number;
    napPods: number;
  };
  rent: number;
  // Room system (legacy, kept for backward compatibility)
  rooms: OfficeRoom[];
  gridWidth: number;
  gridHeight: number;
  // New slot-based upgrade system
  installedUpgrades: InstalledUpgrade[];
}

export interface Competitor {
  id: string;
  name: string;
  tagline: string;
  marketShare: number;
  reputation: number;
  recentActivity: string[];
}

export interface ShippedProduct {
  // Absent on releases shipped before the subscription economy.
  type?: string;
  refinements?: number;
  customers?: number;
  launchCustomers?: number;
  launchDay?: number;
  demand?: number;
  rollout?: { level: number; day: number; duration: number };
  id: string;
  name: string;
  dailyRevenue: number;
  launchRevenue?: number;
  reception?: Reception;
  quality?: number;
  unlockedAt: string;
}

export interface DailyLog {
  departmentSpend?: number;
  date: string;
  revenue: number;
  expenses: number;
  projectsCompleted: number;
  events: string[];
}

type MonthlyReport = DailyLog & { billedOn?: string };

// Older saves reported the opening bill for the month instead of its closing
// bill. The next month's first log still has the exact amount charged.
function restoreReport(report?: MonthlyReport | null, opening?: DailyLog): MonthlyReport | null {
  if (!report || report.billedOn || !opening) return report ?? null;
  const month = new Date(report.date);
  const expected = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  if (new Date(opening.date).toDateString() !== expected.toDateString()) return report;
  return { ...report, expenses: opening.expenses, billedOn: opening.date };
}

export type FundingRound = 'none' | 'seed' | 'series_a' | 'series_b' | 'series_c' | 'ipo' | 'acquired';

type Release = ShippedProduct & { launchRevenue: number; demand: number };
type ProjectUpdateResult = {
  launches: Release[];
  updatedProjects: Project[];
  completedProjects: Project[];
  revenue: number;
  reputationGain: number;
  moraleDeltasByEmployee: Map<string, number>;
};

type ResearchUpdateResult = {
  appliedRate: number;
  researchNodes: ResearchNode[];
  newlyCompletedResearch: string[];
};

type FinanceResult = {
  passiveIncome: number;
  totalRevenue: number;
  dailyExpenses: number;
  newMoney: number;
  isFirstOfMonth: boolean;
};

type PhaseTransitionResult = {
  nextPhase: CompanyPhaseId;
  phaseRepBonus: number;
  phaseName: string | null;
};

type ChallengeUpdateResult = {
  dailyChallenge: Challenge | null;
  weeklyChallenge: Challenge | null;
  dailyChallengeProgress: Partial<Record<ChallengeGoalType, number>>;
  weeklyChallengeProgress: Partial<Record<ChallengeGoalType, number>>;
  dailyChallengeDaySeed: number;
  weeklyChallengeWeekSeed: number;
  challengeMoney: number;
  challengeRep: number;
  challengeLegacy: number;
  dailyCompleted: boolean;
  weeklyCompleted: boolean;
};

type ChallengeUpdateInput = {
  dailyChallenge: Challenge | null;
  weeklyChallenge: Challenge | null;
  dailyChallengeProgress: Partial<Record<ChallengeGoalType, number>>;
  weeklyChallengeProgress: Partial<Record<ChallengeGoalType, number>>;
  daysPlayed: number;
  completedProjects: number;
  totalRevenue: number;
  avgMorale: number;
  completedResearch: number;
  madeResearchProgress?: boolean;
};

type RandomEventResult = {
  eventTriggered: boolean;
  event: GameEvent | null;
};

export function updateContractsForDay(
  contracts: Contract[],
  newDaysPlayed: number,
  state: Pick<GameState, 'employees' | 'projects' | 'researchNodes' | 'founder' | 'totalContractsCompleted'> & Partial<Pick<GameState, 'applied'>>,
): { contracts: Contract[]; completedCount: number; revenue: number } {
  let completedCount = 0;
  let revenue = 0;

  const updated = contracts.map((contract): Contract => {
    if (contract.status !== 'active') return contract;
    const acceptedOnDay = contract.acceptedOnDay ?? newDaysPlayed - 1;
    const elapsed = newDaysPlayed - acceptedOnDay;
    const { rate, assigned } = contractStaffing(contract, state);
    const worked = rate > 0 && elapsed > 0 && elapsed <= contract.deadline && contract.lastWorkedOnDay !== newDaysPlayed;
    const progress = contract.progress + (worked ? rate : 0);
    const shiftDays = ((contract.shiftDays ?? 0) + Number(worked)) % shiftLength;
    const next = { ...contract, acceptedOnDay, progress, shiftDays,
      crewIds: !worked ? contract.crewIds : shiftDays ? assigned.map(e => e.id) : undefined,
      lastWorkedOnDay: worked ? newDaysPlayed : contract.lastWorkedOnDay };
    if (worked && progress + 1e-8 >= contract.workRequired) {
      completedCount += 1;
      revenue += contract.reward;
      return { ...next, progress: contract.workRequired, status: 'completed', closedOnDay: newDaysPlayed };
    }
    if (elapsed >= contract.deadline) return { ...next, status: 'failed', closedOnDay: newDaysPlayed };
    return next;
  });
  const board = refreshContracts(updated, newDaysPlayed, state.totalContractsCompleted + completedCount);
  return { contracts: board, completedCount, revenue };
}

export function applyEmployeeMoraleForDay(
  employees: Employee[],
  moraleDeltasByEmployee: Map<string, number>,
  office: Office,
  combinedBonuses: CombinedBonuses,
): Employee[] {
  return employees.map(emp => {
    let newMorale = emp.morale + (moraleDeltasByEmployee.get(emp.id) ?? 0);

    // Coffee machines boost morale
    if (office.upgrades.coffeeMachines > 0) {
      newMorale = Math.min(100, newMorale + office.upgrades.coffeeMachines * 0.5);
    }

    // Nap pods reduce burnout
    if (office.upgrades.napPods > 0 && newMorale < 50) {
      newMorale = Math.min(100, newMorale + office.upgrades.napPods * 1);
    }

    // Room morale bonus (break room, gym, game room, etc.)
    if (combinedBonuses.moraleBonus) {
      newMorale = Math.min(100, newMorale + combinedBonuses.moraleBonus);
    }

    return {
      ...emp,
      morale: Math.max(0, Math.min(100, newMorale)),
    };
  });
}

export function calculateDailyFinance(
  state: GameState,
  newDate: Date,
  revenue: number,
): FinanceResult {
  // Passive income from shipped products
  const passiveIncome = recurringIncome(state);
  const totalRevenue = revenue + passiveIncome;

  // Pay salaries (only on first day of month)
  const isFirstOfMonth = newDate.getDate() === 1;
  const totalSalaries = state.employees.reduce((sum, e) => sum + e.salary, 0);
  const monthlyRent = state.office.rent;
  const dailyExpenses = isFirstOfMonth ? totalSalaries + monthlyRent : 0;
  const newMoney = state.money - dailyExpenses + totalRevenue;

  return {
    passiveIncome,
    totalRevenue,
    dailyExpenses,
    newMoney,
    isFirstOfMonth,
  };
}

export function computePhaseTransition(
  currentPhase: CompanyPhaseId,
  earnedRevenue: number,
  repSoFar: number,
  employeeCount: number,
  totalProjectsCompleted: number,
  completedProjectsToday: number,
  researchCompletedCount: number,
): PhaseTransitionResult {
  let phaseRepBonus = 0;
  const phaseIndex = companyPhases.findIndex((p) => p.id === currentPhase);
  let nextPhase = currentPhase;
  let phaseName: string | null = null;
  if (phaseIndex >= 0 && phaseIndex < companyPhases.length - 1) {
    const next = companyPhases[phaseIndex + 1];
    const req = next.requirement;
    const met =
      (req.revenue == null || earnedRevenue >= req.revenue) &&
      (req.reputation == null || repSoFar >= req.reputation) &&
      (req.employees == null || employeeCount >= req.employees) &&
      (req.projectsCompleted == null || totalProjectsCompleted + completedProjectsToday >= req.projectsCompleted) &&
      (req.researchCompleted == null || researchCompletedCount >= req.researchCompleted);
    if (met) {
      nextPhase = next.id;
      phaseName = next.name;
      if (next.rewards.reputationGain) {
        phaseRepBonus = next.rewards.reputationGain;
      }
    }
  }
  return { nextPhase, phaseRepBonus, phaseName };
}

export interface CompetitorNewsItem {
  day: number;
  competitor: string;
  headline: string;
  icon: string;
}

export function evolveCompetitors(
  competitors: Competitor[],
  daysPlayed: number,
  rng: () => number = Math.random
): { competitors: Competitor[]; news: CompetitorNewsItem[] } {
  const news: CompetitorNewsItem[] = [];

  const share = labShare(competitors);
  let pressure = 0;
  const updatedCompetitors = competitors.map((c) => {
    const profile = profileFor(c.id);
    const shift = (rng() - 0.5) * 1.2;
    pressure += shift * 0.2;
    let marketShare = c.marketShare + shift;
    let reputation = c.reputation;
    let recentActivity = c.recentActivity;
    if (profile && rng() < profile.pace) {
      const success = rng() < 0.68;
      const change = success ? profile.reach : -profile.reach;
      const headline = rivalHeadline(c, success);
      marketShare += change;
      pressure += change;
      reputation = Math.max(0, Math.min(100, reputation + (success ? 2 : -3)));
      recentActivity = [headline, ...recentActivity].slice(0, 5);
      news.push({ day: daysPlayed, competitor: c.name, headline, icon: success ? '↗' : '↘' });
    }
    return { ...c, marketShare: Math.max(0.5, marketShare), reputation, recentActivity };
  });

  // Rival wins erode a fraction of our audience. Small daily shifts exert less pressure than headline events.
  const retained = Math.min(95, share * (1 - pressure * 0.008));
  const total = updatedCompetitors.reduce((sum, c) => sum + c.marketShare, 0);
  const normalized = updatedCompetitors.map(c => ({
    ...c, marketShare: c.marketShare / total * (100 - retained),
  }));
  return { competitors: normalized, news };
}

export function updateChallengesForDay(
  input: ChallengeUpdateInput,
  context?: GameState & { madeProjectProgress: boolean },
): ChallengeUpdateResult {
  const newDaysPlayed = input.daysPlayed + 1;
  const worked = Number(input.completedProjects > 0 || context?.madeProjectProgress === true);
  const clientDay = Number(context?.contracts.some(c => c.lastWorkedOnDay === newDaysPlayed) ?? false);
  const dailyProgress: Partial<Record<ChallengeGoalType, number>> = {
    ...input.dailyChallengeProgress,
    project_days: worked,
    contract_days: clientDay,
    complete_projects: (input.dailyChallengeProgress.complete_projects ?? 0) + input.completedProjects,
    earn_money: (input.dailyChallengeProgress.earn_money ?? 0) + input.totalRevenue,
    reach_morale: Math.max(input.dailyChallengeProgress.reach_morale ?? 0, input.avgMorale),
    complete_research: input.madeResearchProgress ? 1 : input.completedResearch,
  };
  const weeklyProgress: Partial<Record<ChallengeGoalType, number>> = {
    ...input.weeklyChallengeProgress,
    project_days: (input.weeklyChallengeProgress.project_days ?? 0) + worked,
    contract_days: (input.weeklyChallengeProgress.contract_days ?? 0) + clientDay,
    complete_projects: (input.weeklyChallengeProgress.complete_projects ?? 0) + input.completedProjects,
    earn_money: (input.weeklyChallengeProgress.earn_money ?? 0) + input.totalRevenue,
    reach_morale: Math.max(input.weeklyChallengeProgress.reach_morale ?? 0, input.avgMorale),
    complete_research: (input.weeklyChallengeProgress.complete_research ?? 0) + input.completedResearch,
  };

  let challengeMoney = 0;
  let challengeRep = 0;
  let challengeLegacy = 0;
  let dailyCompleted = false;
  let weeklyCompleted = false;
  const nextWeek = Math.floor(newDaysPlayed / 7);
  const rollover = nextWeek > Math.floor(input.daysPlayed / 7);
  const daily = input.dailyChallenge;
  const weekly = input.weeklyChallenge;
  if (daily && (dailyProgress[daily.goalType] ?? 0) >= daily.target) {
    challengeMoney += daily.rewardMoney;
    challengeRep += daily.rewardReputation;
    dailyCompleted = true;
  }
  // Settle the outgoing week *after* crediting the seventh day's work.
  if (weekly && rollover && (weeklyProgress[weekly.goalType] ?? 0) >= weekly.target) {
    challengeMoney += weekly.rewardMoney;
    challengeRep += weekly.rewardReputation;
    challengeLegacy += weekly.rewardLegacy ?? 0;
    weeklyCompleted = true;
  }

  // An older save can carry a three-contract goal or default to project
  // work before the player can afford a first build. Preserve earned credit.
  const obsolete = weekly?.goalType === 'complete_contracts' && weekly.target > 1;
  const stranded = context && weekly && !weeklyProgress[weekly.goalType] &&
    !context.employees.length && !context.projects.length && context.money < projectTypes[0].baseCost &&
    ['project_days', 'complete_projects', 'ship_products', 'hire_employees', 'train_employees'].includes(weekly.goalType);
  return {
    dailyChallenge: generateDailyChallenge(newDaysPlayed, context),
    weeklyChallenge: rollover || !weekly || obsolete || stranded ? generateWeeklyChallenge(nextWeek, context, newDaysPlayed) : weekly,
    dailyChallengeProgress: {},
    weeklyChallengeProgress: rollover ? {} : weeklyProgress,
    dailyChallengeDaySeed: newDaysPlayed,
    weeklyChallengeWeekSeed: nextWeek,
    challengeMoney,
    challengeRep,
    challengeLegacy,
    dailyCompleted,
    weeklyCompleted,
  };
}

const decisionLimit = 24;

// Leave space to act on a report, launch or negotiation before another interruption.
function deferIncident({ daysPlayed, nextEventDay }: GameState) {
  return { nextEventDay: Math.max(nextEventDay, daysPlayed + 5) };
}

function restoreDecisions(log: unknown, day: number): EventDecision[] {
  if (!Array.isArray(log)) return [];
  return log.slice(0, decisionLimit).filter(entry => entry && Number.isInteger(entry.day) &&
    entry.day >= 0 && entry.day <= day && gameEvents.some(event =>
      event.id === entry.eventId && event.choices.some(choice => choice.id === entry.choiceId)));
}

function hasPlayableChoice(event: GameEvent, state: Pick<EventGameState, 'founder' | 'employees' | 'money' | 'researchPoints'>) {
  return event.choices.some(c => availableToFounder(c, state.founder?.origin) &&
    !choiceIssue(c.effects, state.money, state.researchPoints ?? 0, state.employees.length));
}

export function pickRandomEvent(
  activeEvent: GameEvent | null,
  eventHistory: string[],
  availableEvents: GameEvent[],
  state: EventGameState,
  rng: () => number = Math.random,
): RandomEventResult {
  const none = { eventTriggered: false, event: null };
  const log = state.eventLog ?? [];
  const last = log[0];
  const elapsed = (state.daysPlayed ?? 0) - (last?.day ?? 0);
  if (activeEvent || (last && elapsed < 9)) return none;
  // Guarantee a draw after a quiet stretch. Busy days are skipped by the caller.
  if (elapsed < (last ? 26 : 18) && rng() >= 0.10) return none;

  const seen = new Set(eventHistory);
  const eligible = availableEvents.filter(event =>
    (!event.triggerCondition || event.triggerCondition(state)) &&
    (!event.follows || (event.follows.eventId === last?.eventId && event.follows.choiceId === last.choiceId)) &&
    (!event.choices.length || hasPlayableChoice(event, state))
  );
  const fresh = eligible.filter(event => !seen.has(event.id));
  const callback = fresh.find(event => event.follows) ?? fresh.find(event => event.id === 'campus-launch');
  if (callback) return { eventTriggered: true, event: callback };

  // Keep follow-ups prompt, but let big companies work between interruptions.
  const late = state.office.size === 'building' || state.office.size === 'campus';
  if (late && last && elapsed < (fresh.length ? 15 : 19)) return none;
  let candidates = fresh;
  if (!candidates.length) {
    const evergreen = eligible.filter(event => event.repeatable);
    // Count distinct eligible stories. A move, a one-off or a legacy log
    // with duplicates must not push half the rotation out of memory.
    const ids = new Set(evergreen.map(event => event.id));
    const window = late ? Math.ceil(evergreen.length * .85) : Math.floor(evergreen.length / 2);
    const recent = new Set<string>();
    for (const { eventId } of log) {
      if (recent.size >= Math.min(window, evergreen.length - 1)) break;
      if (ids.has(eventId)) recent.add(eventId);
    }
    candidates = evergreen.filter(event => !recent.has(event.id));
  }
  if (!candidates.length) return none;

  const totalProbability = candidates.reduce((sum, e) => sum + e.probability, 0);
  let random = rng() * totalProbability;
  for (const event of candidates) {
    random -= event.probability;
    if (random <= 0) {
      return { eventTriggered: true, event };
    }
  }

  return { eventTriggered: true, event: candidates[candidates.length - 1] };
}

export function getChallengeNotifications(
  dailyCompleted: boolean,
  weeklyCompleted: boolean,
  dailyChallenge: Challenge | null,
  weeklyChallenge: Challenge | null,
): NotificationPayload[] {
  const notifications: NotificationPayload[] = [];
  if (dailyCompleted && dailyChallenge) {
    notifications.push({
      challenge: 'daily', reward: dailyChallenge.rewardMoney,
      message: `✅ Daily challenge completed! +$${dailyChallenge.rewardMoney.toLocaleString()}`,
      type: 'success',
      duration: 3000,
    });
  }
  if (weeklyCompleted && weeklyChallenge) {
    notifications.push({
      challenge: 'weekly', reward: weeklyChallenge.rewardMoney,
      message: `✅ Weekly challenge completed! +$${weeklyChallenge.rewardMoney.toLocaleString()}`,
      type: 'success',
      duration: 4000,
    });
  }
  return notifications;
}

export function getPhaseNotification(phaseName: string | null): NotificationPayload | null {
  if (!phaseName) return null;
  return {
    message: `🏆 Company phase: ${phaseName}!`,
    type: 'success',
    duration: 5000,
  };
}

export function launchRevenue(project: Project, products: ShippedProduct[] = []) {
  return productSales(project, products);
}

export function getProjectCompletionNotifications(projects: Project[], sales?: number[]): NotificationPayload[] {
  return projects.map((project, index) => ({
    message: `🎉 "${project.name}" completed! +$${(sales?.[index] ?? launchRevenue(project)).toLocaleString()}`,
    type: 'success',
    duration: 4000,
  }));
}

export function updateProjectsForDay(
  state: GameState,
  combinedBonuses: CombinedBonuses,
  roomBonuses: RoomEffects,
  date = state.currentDate,
): ProjectUpdateResult {
  const completedProjects: Project[] = [];
  let revenue = 0;
  let reputationGain = 0;
  const launches: Release[] = [];
  const moraleDeltasByEmployee = new Map<string, number>();

  const roster = contributors(state);
  const workload = labSchedule(state, combinedBonuses.researchBonus);
  const updatedProjects = state.projects
    .map(project => {
      const team = roster.filter(e => !e.career?.leaveUntil && project.team.includes(e.id));
      if (team.length === 0) return project;

      const progressPreview = computeProjectDailyProgress(
        project,
        team,
        state.policy,
        state.office.upgrades.computers,
        combinedBonuses,
        roomBonuses,
        workload,
      );
      const progressGain = progressPreview.dailyProgress;
      if (!progressGain) return project;
      const qualityIncrease = progressPreview.qualityPerDay;

      const totalMgmtSkill = team.reduce((sum, e) => sum + e.skills.management, 0);
      const avgMgmt = totalMgmtSkill / team.length;

      const newProgress = Math.min(Number((project.progress + progressGain).toFixed(5)), project.maxProgress);
      const newQuality = Math.min(10, project.quality + qualityIncrease);

      // Track morale changes without mutating state directly
      team.forEach(emp => {
        if (emp.morale > 0) {
          // Slight morale decrease from work, but less if morale is high
          let moraleChange = -0.1 + (emp.morale / 100) * 0.05 - (avgMgmt / 100) * 0.05;
          if (state.policy === 'crunch') {
            // Apply room burnout reduction to crunch penalty
            const crunchPenalty = 0.1 * (1 - (combinedBonuses.burnoutReduction ?? 0));
            moraleChange -= crunchPenalty;
          } else if (state.policy === 'wellness') {
            moraleChange += 0.08;
          }
          const currentDelta = moraleDeltasByEmployee.get(emp.id) ?? 0;
          const next = Math.max(0, Math.min(100, emp.morale + currentDelta + moraleChange));
          moraleDeltasByEmployee.set(emp.id, next - emp.morale);
        }
      });

      // Check if project is completed
      if (newProgress >= project.maxProgress && project.progress < project.maxProgress) {
        const finished = { ...project, progress: newProgress, workdays: (project.workdays ?? 0) + 1, quality: newQuality, team: team.map(e => e.id) };
        completedProjects.push(finished);
        const previous = launches.length ? [...state.shippedProducts, ...launches] : state.shippedProducts;
        const { customers, dailyRevenue, demand } = launchProjection(finished, previous, state.competitors);
        const sales = launchRevenue(finished, previous);
        revenue += sales;
        launches.push({
          id: `product-${finished.id}`, name: finished.name, type: finished.type, quality: newQuality,
          launchRevenue: sales, dailyRevenue, customers, demand,
          launchCustomers: customers, launchDay: state.daysPlayed + 1, unlockedAt: date.toISOString(),
        });

        reputationGain += Math.floor(demand * (
          newQuality * BALANCE.projectRevenue.reputationPerQuality
          + project.marketAppeal * BALANCE.projectRevenue.reputationPerAppeal
          + (team.length * BALANCE.projectRevenue.reputationPerTeamMember)),
        );

        return null; // Remove from active projects
      }

      return {
        ...project,
        progress: newProgress,
        workdays: (project.workdays ?? 0) + 1,
        quality: newQuality,
      };
    })
    .filter((p): p is Project => p !== null);

  return {
    updatedProjects,
    completedProjects,
    launches, revenue,
    reputationGain,
    moraleDeltasByEmployee,
  };
}

// Prerequisites are the source of truth, including for older saves whose
// forward unlock lists omitted entire branches of the research tree.
function unlockResearch(nodes: ResearchNode[], technologies: string[]) {
  const known = new Set(technologies);
  return nodes.map(node => !node.unlocked && node.prerequisites.every(id => known.has(id))
    ? { ...node, unlocked: true } : node);
}

// Saves used to serialize the entire research catalog. Refresh descriptions
// and prerequisite edges, but honor already paid work and completed studies.
function restoreResearch(saved: ResearchNode[] = [], technologies: string[] = [], products: string[] = []) {
  const byId = new Map(saved.map(node => [node.id, node]));
  const known = new Set([...technologies, ...saved.filter(n => n.completed).map(n => n.id)]);
  const nodes = initialResearchNodes.map(definition => {
    const prior = byId.get(definition.id);
    byId.delete(definition.id);
    const completed = known.has(definition.id);
    // A study already underway keeps the workload quoted when it was funded.
    const timeRequired = !completed && prior && prior.progress > 0 && prior.timeRequired > 0
      ? prior.timeRequired : definition.timeRequired;
    const progress = completed ? timeRequired : Math.max(0, Math.min(timeRequired, prior?.progress ?? 0));
    const node = { ...definition, timeRequired, completed, progress, unlocked: definition.unlocked || completed || progress > 0 };
    return { ...node, trial: restoreTrial(node, prior?.trial) };
  });
  const unlockedTechnologies = [...known];
  const builds = projectTypes.filter(t => t.requiredTech.every(id => known.has(id))).map(t => t.id);
  const legacy = products.filter(id => id !== 'agi' || known.has('agi-research'));
  return {
    researchNodes: unlockResearch([...nodes, ...byId.values()], unlockedTechnologies),
    unlockedTechnologies,
    unlockedProjectTypes: [...new Set([...legacy, ...builds])],
  };
}

export function researcherAvailable(employees: Employee[], founder?: Founder | null) {
  return researchCount({ employees, founder }) > 0;
}

// Leave the final day to the simulation so unlocks, milestones and challenges
// always settle together, even if a player spends points while paused.
export function researchBoost(node: ResearchNode, points: number) {
  if (node.completed || !node.unlocked || !node.progress) return 0;
  return Math.max(0, Math.min(10, Math.floor(points), Math.floor(node.timeRequired - node.progress - 1)));
}

export function updateResearchForDay(
  state: GameState,
  combinedBonuses: { researchBonus: number },
  clientWorked = false,
): ResearchUpdateResult {
  const { assignments } = labSchedule(state, combinedBonuses.researchBonus);
  const updatedResearch = state.researchNodes.map(node => {
    const assignment = assignments.get(node.id);
    return assignment ? studyDay(node, assignment.rate, clientWorked) : node;
  });

  const newlyCompletedResearch = updatedResearch
    .filter(node => node.completed && !state.unlockedTechnologies.includes(node.id))
    .map(node => node.id);
  const unlockedResearch = unlockResearch(updatedResearch, [...state.unlockedTechnologies, ...newlyCompletedResearch]);
  return { researchNodes: unlockedResearch, newlyCompletedResearch, appliedRate: assignments.get('applied')?.rate ?? 0 };
}

export interface GameState {
  officeTravel: ReturnType<typeof travelSession>;
  // Core resources
  money: number;
  reputation: number;
  researchPoints: number;
  applied: Applied | null;
  startRefinement: (productId: string) => boolean;
  strategy: Strategy;
  setStrategy: (threshold: number, route: Route) => boolean;
  
  // Time
  currentDate: Date;
  daySeconds: 1 | 24;
  setDaySeconds: (seconds: 1 | 24) => void;
  debt: number;
  bridgeUsed: boolean;
  leaseStart: number;
  downsize: () => boolean;
  quietReports: boolean;
  lastReport: MonthlyReport | null;
  setQuietReports: (quiet: boolean) => void;
  takeBridge: () => boolean;
  repayDebt: () => void;
  rollOutProducts: (ids: string[], express?: boolean) => boolean;
  rollOutProduct: (id: string, express?: boolean) => boolean;
  prepareIPO: (choice: PlanChoice) => boolean;
  setFloat: (equity: Float) => boolean;
  takeCompanyPublic: () => boolean;
  cancelRoadshow: () => void;
  restorePreviousRun: () => boolean;
  gameSpeed: 0 | 1 | 2 | 4;
  isPaused: boolean;
  
  // Game entities
  conversationId: string | null;
  departures: Departure[];
  respond: (id: string, opened: number, choice: Decision, late?: boolean) => boolean;
  talkTo: (id: string | null) => void;
  checkIn: (id: string, choice: Support, peerId?: string) => boolean;
  employees: Employee[];
  projects: Project[];
  researchNodes: ResearchNode[];
  office: Office;
  competitors: Competitor[];
  shippedProducts: ShippedProduct[];
  contracts: Contract[];
  policy: 'balanced' | 'crunch' | 'wellness';
  
  // Unlocked content
  unlockedTechnologies: string[];
  unlockedProjectTypes: string[];
  fundingRound: FundingRound;
  funding: Funding;
  meetingOpen: boolean;
  setMeetingOpen: (open: boolean) => void;
  counterOffer: (ask: Counter) => void;
  resolveOffer: (decision: boolean | 'suspend' | 'resume') => void;
  respondToReviews: (productId: string, response: Response) => void;
  companyPhase: CompanyPhaseId;
  
  // Challenges
  dailyChallenge: Challenge | null;
  weeklyChallenge: Challenge | null;
  dailyChallengeProgress: Partial<Record<ChallengeGoalType, number>>;
  weeklyChallengeProgress: Partial<Record<ChallengeGoalType, number>>;
  dailyChallengeDaySeed: number;
  weeklyChallengeWeekSeed: number;
  
  // Prestige
  prestigeLevel: number;
  legacyPoints: number;
  
  // Events
  activeEvent: GameEvent | null;
  eventHistory: string[];
  eventLog: EventDecision[];
  companyHistory: EventDecision[];
  nextEventDay: number;
  
  // Statistics
  totalProjectsCompleted: number;
  totalContractsCompleted: number;
  totalTrainingsDone: number;
  totalDailyChallengesCompleted: number;
  totalWeeklyChallengesCompleted: number;
  daysPlayed: number;
  totalRevenueEver: number;
  revenueThisDay: number;
  projectsCompletedThisDay: number;
  revenueHistory: number[];
  subscriptionHistory: number[];
  moraleHistory: number[];
  reputationHistory: number[];
  competitorNews: CompetitorNewsItem[];
  unlockedAchievements: string[];
  triggeredStoryMilestones: string[];
  activeStoryMilestone: (StoryMilestone & { additional?: StoryMilestone[] }) | null;
  dailyLogs: DailyLog[];
  monthlyReport: MonthlyReport | null;

  // Actions
  setGameSpeed: (speed: 0 | 1 | 2 | 4) => void;
  togglePause: () => void;
  setPolicy: (policy: GameState['policy']) => void;
  advanceDay: () => void;
  addMoney: (amount: number) => void;
  spendMoney: (amount: number) => boolean;
  addReputation: (amount: number) => void;
  addEmployee: (employee: Employee) => void;
  removeEmployee: (id: string) => void;
  addProject: (project: Project, cost?: number) => boolean;
  updateProject: (id: string, updates: Partial<Project>) => void;
  startTrial: (nodeId: string, kind: TrialKind) => void;
  startResearch: (nodeId: string) => void;
  boostResearch: (nodeId: string) => void;
  updateResearch: (nodeId: string, progress: number) => void;
  completeResearch: (nodeId: string) => void;
  upgradeOffice: (upgrade: keyof Office['upgrades']) => void;
  upgradeOfficeSize: () => void;
  saveFloor: (site:number, items?:Piece[], surfaces?:OfficeDesign['surfaces']) => boolean;
  styleOffice: (change: Partial<OfficeDesign>, site?: number) => void;
  upgradeZone: (id: string) => boolean;
  manageOrganization: (action: OrgAction) => boolean;
  assignDepartment: (role: Employee["role"], slot?: string) => void;
  moveEquipment: (from: string, to: string) => boolean;
  // Room system actions (legacy)
  placeRoom: (typeId: RoomTypeId, gridX: number, gridY: number) => boolean;
  removeRoom: (roomId: string) => void;
  upgradeRoom: (roomId: string) => boolean;
  // Slot-based upgrade system
  installUpgrade: (slotId: string, upgradeId: string) => boolean;
  upgradeSlot: (slotId: string) => boolean;
  removeSlotUpgrade: (slotId: string) => void;
  triggerEvent: (event: GameEvent) => void;
  handleEventChoice: (eventId: string, choiceId: string) => void;
  unlockAchievement: (achievementId: string) => boolean;
  syncStoryMilestones: () => void;
  dismissStoryMilestone: () => void;
  dismissMonthlyReport: () => void;
  trainEmployee: (employeeId: string, skill: keyof Employee['skills']) => void;
  acceptContract: (contractId: string) => boolean;
  withdrawContract: (contractId: string) => boolean;
  addLegacyPoints: (amount: number) => void;
  prestigeReset: () => boolean;
  companyName: string;
  renameCompany: (name: string) => void;
  founder: Founder | null;
  saveFounder: (profile: FounderProfile) => void;
  styleFounder:(change:Partial<Workspace>)=>void;
  decideChapter: (chapter: number, choice: string) => void;
  hireCandidate: (person: Employee) => boolean;
  initializeGame: (name?: string, founder?: FounderProfile | null) => void;
  saveGame: (slot?: SaveSlot) => void;
  loadGame: (slot?: SaveSlot) => boolean;
}

export function isAchievementUnlocked(id: string, state: GameState): boolean {
  const rooms = state.office.rooms;
  const roomTypes = new Set(rooms.map((room) => room.typeId));
  const installedUpgrades = state.office.installedUpgrades ?? [];
  const upgradeIds = new Set(installedUpgrades.map((upgrade) => upgrade.upgradeId));

  switch (id) {
    case 'valley-champion': return rivalRecord(state.shippedProducts).champion;
    case 'five-stars': return state.shippedProducts.some(p => p.reception?.stars === 5);
    case 'counter-signed': return state.funding.deals.some(deal => deal.counter);
    case 'market-leader': return state.competitors.length > 0 &&
      labShare(state.competitors) > Math.max(...state.competitors.map(c => c.marketShare));
    case 'first-hire': return state.employees.length >= 1;
    case 'first-project': return state.projects.length >= 1;
    case 'first-completion': return state.totalProjectsCompleted >= 1;
    case '100k': return state.totalRevenueEver >= 100_000;
    case '500k': return state.money >= 500_000;
    case 'millionaire': return state.money >= 1_000_000;
    case 'team-5': return state.employees.length >= 5;
    case 'team-10': return state.employees.length >= 10;
    case 'reputation-50': return state.reputation >= 50;
    case 'reputation-100': return state.reputation >= 100;
    case 'research-first': return state.researchNodes.some((node) => node.completed);
    case 'office-upgrade': return state.office.size !== 'hacker_den';
    case 'contract-master': return state.totalContractsCompleted >= 5;
    case 'training-expert': return state.totalTrainingsDone >= 10;
    case 'research-master':
      return state.researchNodes.length > 0 && state.researchNodes.every((node) => node.completed);
    case 'team-leader': return state.employees.length >= 20;
    case 'first-product': return state.shippedProducts.length >= 1;
    case 'five-products': return state.shippedProducts.length >= 5;
    case 'daily-challenge': return state.totalDailyChallengesCompleted >= 1;
    case 'weekly-challenge': return state.totalWeeklyChallengesCompleted >= 1;
    case 'phase-growth': return state.companyPhase !== 'startup';
    case 'phase-unicorn': return ['unicorn', 'empire', 'legend'].includes(state.companyPhase);
    case 'phase-legend': return state.companyPhase === 'legend';
    case 'days-30': return state.daysPlayed >= 30;
    case 'days-100': return state.daysPlayed >= 100;
    case 'projects-50': return state.totalProjectsCompleted >= 50;
    case 'revenue-1m': return state.totalRevenueEver >= 1_000_000;
    case 'prestige': return state.prestigeLevel >= 1;
    case 'legacy-100': return state.legacyPoints >= 100;
    case 'first-room': return rooms.length > 0 || installedUpgrades.some(item => item.upgradeId !== 'basic_desks');
    case 'rooms-5': return installedUpgrades.length >= 5;
    case 'rooms-10': return installedUpgrades.length >= 10;
    case 'rooms-20': return installedUpgrades.length >= 20;
    case 'room-upgrade': return installedUpgrades.some((upgrade) => upgrade.level >= 2);
    case 'room-max-level': return installedUpgrades.some((upgrade) => upgrade.level >= 3);
    case 'room-dev-pit': return upgradeIds.has('dev_workstations') || roomTypes.has('dev_pit');
    case 'room-server': return upgradeIds.has('server_room') || upgradeIds.has('server_closet') || roomTypes.has('server_room');
    case 'room-gym': return upgradeIds.has('gym_corner') || upgradeIds.has('full_gym') || roomTypes.has('gym');
    case 'room-exec': return upgradeIds.has('exec_office') || roomTypes.has('exec_office');
    case 'room-game': return upgradeIds.has('game_corner') || roomTypes.has('game_room');
    case 'room-variety': return upgradeIds.size >= 5;
    case 'room-all-types': return upgradeIds.size >= 8;
    case 'campus-full': return state.office.size === 'campus' && installedUpgrades.length >= 20;
    default: return false;
  }
}

const initialDate = new Date(2024, 0, 1);

const initialResearchNodes: ResearchNode[] = [
  {
    id: 'transformer-basics',
    name: 'Transformer Basics',
    description: 'Learn the fundamentals of attention mechanisms',
    cost: 5000,
    timeRequired: 30,
    progress: 0,
    unlocked: true,
    completed: false,
    prerequisites: [],
    unlocks: ['transformer-advanced', 'multimodal-basics', 'efficient-training'],
  },
  {
    id: 'transformer-advanced',
    name: 'Transformer 2.0',
    description: 'Attention is All You Need... Again',
    cost: 15000,
    timeRequired: 60,
    progress: 0,
    unlocked: false,
    completed: false,
    prerequisites: ['transformer-basics'],
    unlocks: ['rlhf-basics', 'few-shot-learning', 'neural-architecture'],
  },
  {
    id: 'rlhf-basics',
    name: 'RLHF for Dummies',
    description: 'Make models say what you want them to say',
    cost: 20000,
    timeRequired: 45,
    progress: 0,
    unlocked: false,
    completed: false,
    prerequisites: ['transformer-advanced'],
    unlocks: ['constitutional-ai', 'reinforcement-learning'],
  },
  {
    id: 'constitutional-ai',
    name: 'Constitutional AI (The Sequel)',
    description: 'AI that follows rules... sometimes',
    cost: 30000,
    timeRequired: 135,
    progress: 0,
    unlocked: false,
    completed: false,
    prerequisites: ['rlhf-basics'],
    unlocks: ['agent-systems'],
  },
  {
    id: 'multimodal-basics',
    name: 'Multimodal Foundations',
    description: 'Text-to-Image-to-Text-to-Image',
    cost: 25000,
    timeRequired: 75,
    progress: 0,
    unlocked: false,
    completed: false,
    prerequisites: ['transformer-basics'],
    unlocks: ['vision-models'],
  },
  {
    id: 'vision-models',
    name: 'GPT-Vision',
    description: 'See what the model sees',
    cost: 35000,
    timeRequired: 135,
    progress: 0,
    unlocked: false,
    completed: false,
    prerequisites: ['multimodal-basics'],
    unlocks: [],
  },
  {
    id: 'agent-systems',
    name: 'AutoGPT but Actually Good',
    description: 'AI Agents That Don\'t Hallucinate',
    cost: 50000,
    timeRequired: 180,
    progress: 0,
    unlocked: false,
    completed: false,
    prerequisites: ['constitutional-ai'],
    unlocks: ['agi-research'],
  },
  {
    id: 'agi-research',
    name: 'AGI Research',
    description: 'The final frontier... maybe',
    cost: 100000,
    timeRequired: 540,
    progress: 0,
    unlocked: false,
    completed: false,
    prerequisites: ['agent-systems', 'neural-architecture'],
    unlocks: [],
  },
  {
    id: 'efficient-training',
    name: 'Efficient Training Methods',
    description: 'Train models faster with less compute',
    cost: 12000,
    timeRequired: 45,
    progress: 0,
    unlocked: false,
    completed: false,
    prerequisites: ['transformer-basics'],
    unlocks: [],
  },
  {
    id: 'few-shot-learning',
    name: 'Few-Shot Learning',
    description: 'Teach models with minimal examples',
    cost: 18000,
    timeRequired: 50,
    progress: 0,
    unlocked: false,
    completed: false,
    prerequisites: ['transformer-advanced'],
    unlocks: [],
  },
  {
    id: 'reinforcement-learning',
    name: 'Reinforcement Learning',
    description: 'Let AI learn from its mistakes',
    cost: 22000,
    timeRequired: 55,
    progress: 0,
    unlocked: false,
    completed: false,
    prerequisites: ['rlhf-basics'],
    unlocks: [],
  },
  {
    id: 'neural-architecture',
    name: 'Neural Architecture Search',
    description: 'Speed up all lab studies by 20% and complex and revolutionary projects by 15%.',
    cost: 28000,
    timeRequired: 70,
    progress: 0,
    unlocked: false,
    completed: false,
    prerequisites: ['transformer-advanced'],
    unlocks: ['agi-research'],
  },
];

const initialCompetitors: Competitor[] = [
  {
    id: 'cortex',
    name: 'Cortex Systems',
    tagline: 'We\'ll make AGI safe... eventually',
    marketShare: 35,
    reputation: 85,
    recentActivity: [],
  },
  {
    id: 'ethos',
    name: 'Ethos AI',
    tagline: 'Constitutional AI experts',
    marketShare: 20,
    reputation: 75,
    recentActivity: [],
  },
  {
    id: 'nexus',
    name: 'Nexus Intelligence',
    tagline: 'We solve games, not problems',
    marketShare: 25,
    reputation: 80,
    recentActivity: [],
  },
  {
    id: 'collective',
    name: 'Collective Labs',
    tagline: 'Open source everything... except the good stuff',
    marketShare: 15,
    reputation: 70,
    recentActivity: [],
  },
  {
    id: 'omnicorp',
    name: 'OmniCorp Research',
    tagline: 'We have 50 AI products, pick one',
    marketShare: 5,
    reputation: 65,
    recentActivity: [],
  },
];

const createGameState: StateCreator<GameState> = (set, get) => ({
  officeTravel: travelSession(),
  companyName: defaultCompanyName,
  founder: null,
  saveFounder: (profile) => {
    const prev = get().founder;
    const next = founderFrom(profile);
    if (!companyNameFrom(profile.name)) return;
    // Editing a name or portrait cannot switch perks after founding.
    set({ founder: { ...prev, ...next, origin: prev?.origin ?? next.origin, network: prev?.network ?? next.network,
      journal: prev?.journal ?? [] } });
    get().saveGame();
  },
  styleFounder:change=>{
    const {founder}=get();
    if(!founder)return;
    const workspace=workspaceFor(founder.journal.length,{...founder.workspace,...change});
    set({founder:{...founder,workspace}});
    get().saveGame();
  },
  decideChapter: (chapter, id) => {
    const state = get();
    const { founder, daysPlayed } = state;
    if (!founder || founder.journal.length !== chapter) return;
    const choice = founderChapter(state)?.choices.find(c => c.id === id);
    if (!choice) return;
    const { reward, outcome, label } = choice;
    set({
      founder: { ...founder, journal: [...founder.journal, { choice: id, label, outcome, day: daysPlayed }] },
      money: state.money + (reward.money ?? 0),
      reputation: state.reputation + (reward.reputation ?? 0),
      researchPoints: state.researchPoints + (reward.researchPoints ?? 0),
      employees: reward.morale ? state.employees.map(e => ({
        ...e, morale: Math.min(100, e.morale + (reward.morale ?? 0)),
        life: remember(lifeOf(e), daysPlayed, founder.name + ' chose to ' + label.toLowerCase() + '.'),
      })) : state.employees,
      ...deferIncident(state),
    });
    get().syncStoryMilestones();
    get().saveGame();
  },
  renameCompany: (value) => {
    const companyName = companyNameFrom(value);
    if (!companyName || companyName === get().companyName) return;
    set({ companyName });
    get().saveGame();
  },
  // Initial state - Start with more money and paused
  money: 100000,
  debt: 0, bridgeUsed: false, leaseStart: 0, daySeconds: 24, lastReport: null, quietReports: false,
  reputation: 0,
  applied: null, strategy: { completed: 0 },
  researchPoints: 0,
  currentDate: initialDate,
  gameSpeed: 1,
  isPaused: true, // Start paused so player can get oriented
  conversationId: null,
  employees: getInitialEmployees(),
  departures: [],
  projects: [],
  researchNodes: initialResearchNodes,
  office: {
    level: 1,
    size: 'hacker_den',
    upgrades: {
      computers: 0,
      coffeeMachines: 0,
      serverRacks: 0,
      meetingRooms: 0,
      napPods: 0,
    },
    rent: 500,
    rooms: [
      { id: 'room-1', typeId: 'dev_pit', gridX: 0, gridY: 0, level: 1, condition: 100 },
    ],
    gridWidth: officeGridSizes.hacker_den.width,
    gridHeight: officeGridSizes.hacker_den.height,
    installedUpgrades: [
      { slotId: 'main_work', upgradeId: 'basic_desks', level: 1 },
    ],
  },
  competitors: initialCompetitors,
  shippedProducts: [],
  contracts: getInitialContracts(),
  policy: 'balanced',
  unlockedTechnologies: [],
  unlockedProjectTypes: ['chatbot-basic'],
  fundingRound: 'none',
  funding: initialFunding(),
  meetingOpen: false,
  companyPhase: 'startup',
  dailyChallenge: generateDailyChallenge(0),
  weeklyChallenge: generateWeeklyChallenge(0),
  dailyChallengeProgress: {},
  weeklyChallengeProgress: {},
  dailyChallengeDaySeed: 0,
  weeklyChallengeWeekSeed: 0,
  prestigeLevel: 0,
  legacyPoints: 0,
  activeEvent: null,
  eventHistory: [],
  eventLog: [], companyHistory: [],
  nextEventDay: 5,
  totalProjectsCompleted: 0,
  totalContractsCompleted: 0,
  totalTrainingsDone: 0,
  totalDailyChallengesCompleted: 0,
  totalWeeklyChallengesCompleted: 0,
  daysPlayed: 0,
  totalRevenueEver: 0,
  revenueThisDay: 0,
  projectsCompletedThisDay: 0,
  revenueHistory: [],
  subscriptionHistory: [],
  moraleHistory: [],
  reputationHistory: [],
  competitorNews: [],
  unlockedAchievements: [],
  triggeredStoryMilestones: ['first-steps'], // Introduced in Headquarters.
  activeStoryMilestone: null,
  dailyLogs: [],
  monthlyReport: null,

  // Actions
  setQuietReports: (quietReports) => { set({ quietReports }); get().saveGame(); },
  setDaySeconds: (daySeconds) => { set({ daySeconds }); get().saveGame(); },

  takeBridge: () => {
    const terms = bridgeTerms(get());
    if (!terms.available) return false;
    set(s => ({ bridgeUsed: true, money: s.money + terms.amount, debt: s.debt + terms.due }));
    get().saveGame();
    return true;
  },

  repayDebt: () => {
    const { money, debt } = get();
    const paid = Math.min(money, debt);
    if (paid <= 0) return;
    set({ money: money - paid, debt: debt - paid });
    get().saveGame();
  },

  downsize: () => {
    const state = get();
    const prev = officeLayouts[officeOrder.indexOf(state.office.size) - 1];
    if (!prev) return false;
    const { office } = state;
    const installedUpgrades = relocateOfficeUpgrades(office.installedUpgrades, prev.id, office.size);
    if (state.employees.length > prev.baseCapacity + calculateUpgradeBonuses(installedUpgrades).capacity) return false;
    const grid = officeGridSizes[prev.id];
    set({
      leaseStart: state.daysPlayed, officeTravel: travelSession(),
      office: { ...office, level: officeOrder.indexOf(prev.id) + 1, size: prev.id,
        floorPlans: undefined, assignments: undefined, finishes: undefined,
        organization: moveOrganization(office.organization),
        rent: prev.baseRent, installedUpgrades, gridWidth: grid.width, gridHeight: grid.height },
    });
    get().saveGame();
    return true;
  },

  rollOutProduct: (id, express) => get().rollOutProducts([id], express),

  rollOutProducts: (ids, express = false) => {
    const state = get();
    const selected = new Set(ids);
    if (state.debt || !ids.length || selected.size !== ids.length) return false;
    const items = readyRollouts(state.shippedProducts.filter(p => selected.has(p.id)), state.daysPlayed, state.totalRevenueEver);
    if (items.length !== ids.length) return false;
    const { cost } = rolloutQuote(items, express);
    if (state.money < cost) return false;
    const launches = new Map(items.map(({ product, terms }) => [product, {
      level: terms.level, day: state.daysPlayed, duration: express ? terms.expressDays : terms.duration,
    }]));
    set({
      money: state.money - cost,
      shippedProducts: state.shippedProducts.map(p => launches.has(p) ? { ...p, rollout: launches.get(p) } : p),
    });
    get().saveGame();
    return true;
  },

  setGameSpeed: (speed) => set({ gameSpeed: speed, isPaused: speed === 0 }),
  togglePause: () => set((state) => ({ isPaused: !state.isPaused, gameSpeed: state.gameSpeed || 1 })),
  setPolicy: (policy) => {
    set({ policy });
    get().saveGame();
  },
  
  advanceDay: () => {
    const state = get();
    if (state.isPaused || state.meetingOpen || state.conversationId || state.activeEvent ||
        state.monthlyReport || state.activeStoryMilestone) return;
    
    const newDate = new Date(state.currentDate);
    newDate.setDate(newDate.getDate() + 1);
    
    // Calculate room bonuses for this day (legacy system)
    const roomBonuses = calculateRoomBonuses(state.office.rooms);
    
    // Calculate slot upgrade bonuses (new system)
    const slotBonuses = calculateUpgradeBonuses(state.office.installedUpgrades || []);
    
    // Combined bonuses (use slot bonuses primarily, fall back to room bonuses)
    const combinedBonuses = withOrganizationBonuses(state, computeCombinedBonuses(roomBonuses, slotBonuses));
    
    const projectResult = updateProjectsForDay(state, combinedBonuses, roomBonuses, newDate);
    const {
      updatedProjects,
      completedProjects,
      launches, revenue,
      reputationGain,
      moraleDeltasByEmployee,
    } = projectResult;

    const newDaysPlayed = state.daysPlayed + 1;
    const contractResult = updateContractsForDay(state.contracts, newDaysPlayed, state);
    const clientWorked = contractResult.contracts.some(c => c.lastWorkedOnDay === newDaysPlayed);
    const researchResult = updateResearchForDay(state, combinedBonuses, clientWorked);
    const { researchNodes: unlockedResearch, newlyCompletedResearch } = researchResult;
    
    // Unlock project types based on completed research
    const allUnlockedTech = [...state.unlockedTechnologies, ...newlyCompletedResearch];
    const newUnlockedProjectTypes = projectTypes
      .filter((type) => {
        // Check if all required tech is now unlocked and project type isn't already unlocked
        return type.requiredTech.every((tech: string) => allUnlockedTech.includes(tech)) &&
          !state.unlockedProjectTypes.includes(type.id);
      })
      .map((type) => type.id);
    
    const applied = state.applied && { ...state.applied,
      progress: Number((state.applied.progress + researchResult.appliedRate).toFixed(5)) };
    const finished = applied && applied.progress >= studyWork
      ? state.shippedProducts.find(p => p.id === applied.productId) : undefined;
    const catalog = growSubscriptions(state.shippedProducts, newDaysPlayed, state.competitors).map(product =>
      product.id === finished?.id ? { ...product, refinements: (product.refinements ?? 0) + 1 } : product);
    const dailyChallengeProgress = {
      ...state.dailyChallengeProgress,
      ship_products: (state.dailyChallengeProgress.ship_products ?? 0) + launches.length,
      complete_contracts:
        (state.dailyChallengeProgress.complete_contracts ?? 0) + contractResult.completedCount,
    };
    const weeklyChallengeProgress = {
      ...state.weeklyChallengeProgress,
      ship_products: (state.weeklyChallengeProgress.ship_products ?? 0) + launches.length,
      complete_contracts:
        (state.weeklyChallengeProgress.complete_contracts ?? 0) + contractResult.completedCount,
    };
    const financeResult = calculateDailyFinance(
      state,
      newDate,
      revenue + contractResult.revenue,
    );
    const { totalRevenue, dailyExpenses, newMoney } = financeResult;
    
    // Update employee morale based on office upgrades and rooms
    const rng = Math.random;
    const afterMorale = applyEmployeeMoraleForDay(
      state.employees,
      moraleDeltasByEmployee,
      state.office,
      combinedBonuses,
    );
    
    const care = delegateCare(state.office, advanceCare(developTeam(state, afterMorale, completedProjects), updatedProjects,
      state.departures, newDaysPlayed, state.policy === 'crunch'), newDaysPlayed);
    const updatedEmployees = care.employees;

    const updatedUnlockedTypes = [...state.unlockedProjectTypes, ...newUnlockedProjectTypes];
    const uniqueUnlockedTypes = Array.from(new Set(updatedUnlockedTypes));
    
    // Update unlocked technologies
    const updatedUnlockedTech = [...state.unlockedTechnologies, ...newlyCompletedResearch];
    const uniqueUnlockedTech = Array.from(new Set(updatedUnlockedTech));
    
    // Challenge progress (today's activity)
    const avgMorale = updatedEmployees.length > 0
      ? updatedEmployees.reduce((s, e) => s + e.morale, 0) / updatedEmployees.length
      : 0;
    const challengeUpdate = updateChallengesForDay({
      dailyChallenge: state.dailyChallenge,
      weeklyChallenge: state.weeklyChallenge,
      dailyChallengeProgress,
      weeklyChallengeProgress,
      daysPlayed: state.daysPlayed,
      completedProjects: completedProjects.length,
      totalRevenue,
      avgMorale,
      completedResearch: newlyCompletedResearch.length,
      madeResearchProgress: unlockedResearch.some((node, i) => node.progress > state.researchNodes[i].progress),
    }, {
      ...state, employees: updatedEmployees, projects: care.projects, contracts: contractResult.contracts,
      researchNodes: unlockedResearch, money: Math.max(0, newMoney),
      madeProjectProgress: updatedProjects.some(p => p.progress > (state.projects.find(old => old.id === p.id)?.progress ?? 0)),
    });
    const {
      challengeMoney,
      challengeRep,
      challengeLegacy,
      dailyCompleted,
      weeklyCompleted,
    } = challengeUpdate;
    const nextDaily = challengeUpdate.dailyChallenge;
    const nextWeekly = challengeUpdate.weeklyChallenge;
    const nextDailyProgress = challengeUpdate.dailyChallengeProgress;
    const nextWeeklyProgress = challengeUpdate.weeklyChallengeProgress;

    const challengeNotifications = getChallengeNotifications(
      dailyCompleted,
      weeklyCompleted,
      state.dailyChallenge,
      state.weeklyChallenge
    );
    challengeNotifications.forEach((detail) => {
      emitNotification(detail);
    });
    
    // Company phase check (reputation from phase reward added to challengeRep below)
    const objective = strategyProgress({
      strategy: state.strategy, daysPlayed: newDaysPlayed, employees: updatedEmployees,
      totalContractsCompleted: state.totalContractsCompleted + contractResult.completedCount,
      shippedProducts: [...catalog, ...launches],
    });
    const prize = objective?.reward;
    // Objective grants can pay bills, but cannot unlock a market or a lease.
    const awards = challengeMoney + (prize?.money ?? 0);
    const settlement = settleCash(newMoney + awards, state.debt, totalRevenue + awards);
    const designBonus = state.founder?.origin === 'designer' ? 3 * completedProjects.length : 0;
    const labBonus = state.founder?.origin === 'academic' ? 3 * newlyCompletedResearch.length : 0;
    const repSoFar = state.reputation + reputationGain + challengeRep + designBonus + (prize?.rep ?? 0);
    const phaseTransition = computePhaseTransition(
      state.companyPhase,
      state.totalRevenueEver + totalRevenue,
      repSoFar,
      updatedEmployees.length,
      state.totalProjectsCompleted,
      completedProjects.length,
      unlockedResearch.filter((n) => n.completed).length
    );
    const nextPhase = phaseTransition.nextPhase;
    const phaseRepBonus = phaseTransition.phaseRepBonus;
    const phaseNotification = getPhaseNotification(phaseTransition.phaseName);
    if (phaseNotification) {
      emitNotification(phaseNotification);
    }
    // Add room reputation bonus
    const roomReputationGain = combinedBonuses.reputationBonus ?? 0;
    const newReputation = repSoFar + phaseRepBonus + roomReputationGain;
    
    // Competitor evolution (market share shifts + dynamic actions)
    const competitorResult = evolveCompetitors(state.competitors, newDaysPlayed, rng);
    let normalizedCompetitors = competitorResult.competitors;
    const launchNews: CompetitorNewsItem[] = [];
    const newProducts = launches.map((product, i) => {
      const project = completedProjects[i];
      const base = projectTypes.find(t => t.id === project.type)?.baseQuality ?? project.quality;
      const result = compete(normalizedCompetitors,
        reviewLaunch(project, base, product.launchRevenue, state.totalProjectsCompleted + i), product.demand);
      normalizedCompetitors = result.companies;
      const { reception } = result;
      const profile = rivals[reception.rival];
      const opponent = normalizedCompetitors.find(c => c.id === reception.rival);
      const headline = `${profile.founder} on ${product.name} — “${reception.won ? profile.win : profile.loss}”`;
      launchNews.push({ day: newDaysPlayed, competitor: opponent?.name ?? '', headline, icon: '★' });
      return { ...product, reception };
    });
    const newCompetitorNews = [...launchNews, ...competitorResult.news, ...state.competitorNews].slice(0, 20);
    // Use yesterday's launch count so an investor never steals the release celebration.
    const pitch = incomingOffer(state.funding, state.fundingRound, newDaysPlayed, state, rng);
    const labNews = unlockedResearch.flatMap((node, index) =>
      node.trial?.remaining === 0 && state.researchNodes[index].trial?.remaining
        ? [node.name + ' · ' + trials[node.trial.kind].name + ' complete. Study accelerated.'] : []);
    if (finished) labNews.push(finished.name + ' refined · Higher subscription income from tomorrow.');
    if (objective?.reward) labNews.push(objective.objective.name + ' complete · +' + objective.reward.rep + ' rep · ' +
      (objective.reward.points ? '+' + objective.reward.points + ' research points' : '+$' + objective.reward.money.toLocaleString()));
    const clientNews = contractResult.contracts.filter(c => c.closedOnDay === newDaysPlayed).map(c =>
      c.status === 'completed' ? `${c.client} paid $${c.reward.toLocaleString()}` : `${c.client} · contract expired`);
    const goal = salesGoal(state.office.size, state.totalRevenueEver);
    if (goal && goal.step < goal.count && state.totalRevenueEver + totalRevenue >= goal.target) {
      const milestone = '$' + goal.target.toLocaleString('en-US') + ' in lifetime sales and contracts';
      clientNews.push(milestone);
      // Market unlocks already have their own notification.
      if (!goal.market) showNotification(milestone, 'success');
    }
    const renewals = renewBudgets({ office: state.office, employees: updatedEmployees, daysPlayed: newDaysPlayed,
      money: settlement.money, debt: settlement.debt });
    const dailyLog: DailyLog = {
      date: newDate.toISOString(),
      revenue: totalRevenue,
      expenses: dailyExpenses,
      ...(renewals && { departmentSpend: settlement.money - renewals.money }),
      projectsCompleted: completedProjects.length,
      events: [...care.events, ...clientNews, ...labNews, ...(renewals?.events ?? []),
        ...(settlement.shortfall ? [`Outstanding payroll and rent · $${settlement.shortfall.toLocaleString()}`] : []),
        ...(settlement.paid ? [`Debt repaid · $${settlement.paid.toLocaleString()}`] : []),
      ],
    };
    // The first morning's bill closes the previous month. Keep the cash log
    // chronological, but count each bill exactly once in operating results.
    const isMonthlyRollover = financeResult.isFirstOfMonth;
    const monthlyReport = isMonthlyRollover
      ? {
          date: state.currentDate.toISOString(),
          billedOn: dailyLog.date,
          revenue: state.dailyLogs.reduce((sum, log) => sum + log.revenue, 0),
          expenses: dailyExpenses,
          departmentSpend: state.dailyLogs.reduce((sum, log) => sum + (log.departmentSpend ?? 0), 0),
          projectsCompleted: state.dailyLogs.reduce((sum, log) => sum + log.projectsCompleted, 0),
          events: state.dailyLogs.flatMap((log) => log.events),
        }
      : state.monthlyReport;
    const dailyLogs = isMonthlyRollover ? [dailyLog] : [...state.dailyLogs, dailyLog];
    
    set({
      currentDate: newDate,
      projects: care.projects,
      departures: care.departures,
      isPaused: state.isPaused || care.pause,
      researchNodes: unlockedResearch,
      employees: settlement.shortfall ? updatedEmployees.map(e => ({ ...e, morale: Math.max(0, e.morale - 12) })) : updatedEmployees,
      office: renewals?.office ?? state.office,
      money: renewals?.money ?? settlement.money, debt: settlement.debt,
      reputation: newReputation,
      strategy: objective?.reward ? { completed: objective.objective.threshold } : state.strategy,
      applied: finished ? null : applied,
      researchPoints: state.researchPoints + labBonus + (prize?.points ?? 0),
      unlockedProjectTypes: uniqueUnlockedTypes,
      unlockedTechnologies: uniqueUnlockedTech,
      totalProjectsCompleted: state.totalProjectsCompleted + completedProjects.length,
      totalRevenueEver: state.totalRevenueEver + totalRevenue,
      revenueThisDay: totalRevenue,
      projectsCompletedThisDay: completedProjects.length,
      daysPlayed: newDaysPlayed,
      dailyChallenge: nextDaily,
      weeklyChallenge: nextWeekly,
      dailyChallengeProgress: nextDailyProgress,
      weeklyChallengeProgress: nextWeeklyProgress,
      dailyChallengeDaySeed: challengeUpdate.dailyChallengeDaySeed,
      weeklyChallengeWeekSeed: challengeUpdate.weeklyChallengeWeekSeed,
      companyPhase: nextPhase,
      competitors: normalizedCompetitors,
      competitorNews: newCompetitorNews,
      contracts: contractResult.contracts,
      shippedProducts: [...catalog, ...newProducts],
      funding: pitch ? { ...state.funding, offer: pitch } : state.funding,
      meetingOpen: state.meetingOpen || (!!pitch && state.funding.passes === 0),
      legacyPoints: state.legacyPoints + challengeLegacy,
      totalContractsCompleted: state.totalContractsCompleted + contractResult.completedCount,
      totalDailyChallengesCompleted: state.totalDailyChallengesCompleted + (dailyCompleted ? 1 : 0),
      totalWeeklyChallengesCompleted: state.totalWeeklyChallengesCompleted + (weeklyCompleted ? 1 : 0),
      revenueHistory: [...state.revenueHistory, totalRevenue].slice(-30),
      subscriptionHistory: [...state.subscriptionHistory, financeResult.passiveIncome].slice(-garageSubscriptions.window),
      moraleHistory: [...state.moraleHistory, updatedEmployees.length > 0 ? updatedEmployees.reduce((s, e) => s + e.morale, 0) / updatedEmployees.length : 0].slice(-30),
      reputationHistory: [...state.reputationHistory, newReputation].slice(-30),
      dailyLogs,
      lastReport: monthlyReport ?? state.lastReport,
      monthlyReport: state.quietReports && !settlement.shortfall ? null : monthlyReport,
    });
    
    for (const market of markets) {
      if (state.totalRevenueEver < market.earned && state.totalRevenueEver + totalRevenue >= market.earned) {
        showNotification(market.name + ' unlocked · Expand live products in Projects.', 'success');
      }
    }
    if (state.office.size === 'campus' && !state.funding.exit && !state.funding.roadshowEnds) {
      for (const stage of listingMilestones) {
        if (state.totalRevenueEver < stage.sales && get().totalRevenueEver >= stage.sales)
          showNotification(stage.title + ' · Review your IPO plan at Headquarters.', 'success', 6500);
      }
    }
    if (state.funding.roadshowEnds === newDaysPlayed) showNotification('IPO tour complete. Review listing terms in The Valley.', 'success');
    for (const message of labNews) showNotification(message, 'success');
    for (const message of clientNews) showNotification(message, contractResult.completedCount ? 'success' : 'warning');
    if (settlement.shortfall) showNotification(`$${settlement.shortfall.toLocaleString()} in unpaid bills · Review cash flow at HQ`, 'error', 6500);
    if (designBonus) showNotification('Product designer · +' + designBonus + ' launch reputation', 'success');
    if (labBonus) showNotification('Lab researcher · +' + labBonus + ' research points', 'success');
    for (const node of unlockedResearch) {
      if (newlyCompletedResearch.includes(node.id)) showNotification(node.name + ' research complete.', 'success');
    }
    for (const message of renewals?.events ?? []) {
      if (message.includes('renewal stopped')) showNotification(message, 'warning');
    }
    for (const message of care.events) showNotification(message, message.endsWith('resigned.') ? 'error' : 'info');
    if (pitch && state.funding.passes > 0) {
      showNotification('A new offer is waiting in The Valley.', 'info');
    }
    // Show notification for completed projects
    if (completedProjects.length > 0) {
      const projectNotifications = getProjectCompletionNotifications(completedProjects, launches.map(l => l.launchRevenue));
      projectNotifications.forEach((detail, index) => {
        const review = newProducts[index].reception;
        const founder = rivals[review.rival].founder;
        const outcome = review.won ? `Beat ${founder}` : `${founder} won`;
        emitNotification({ ...detail, message: `${detail.message} · ${review.stars}★ · ${outcome} · +${review.shareGain.toFixed(2)} pts share` });
      });
      // Trigger celebration particle effects and audio
      triggerParticleEffect('celebration', window.innerWidth / 2, window.innerHeight / 3);
      playSound('success');
    }

    // Sound & particles for challenge completion
    if (dailyCompleted || weeklyCompleted) {
      triggerParticleEffect('reputation', window.innerWidth / 2, 50);
      playSound('levelup');
    }

    // Money particles when revenue is positive
    if (totalRevenue > 0) {
      triggerParticleEffect('money', 200, 30);
    }
    
    get().syncStoryMilestones();
    const updatedState = get();
    if (newDaysPlayed >= updatedState.nextEventDay && !pitch && !newProducts.length && !care.pause &&
        !updatedState.monthlyReport && !updatedState.activeStoryMilestone) {
      const { event } = pickRandomEvent(updatedState.activeEvent, updatedState.eventHistory, gameEvents, updatedState, rng);
      if (event) updatedState.triggerEvent(event);
    }
    get().saveGame();
  },
  
  setMeetingOpen: (open) => set(state => ({
    meetingOpen: open && !!state.funding.offer,
    ...(!open && state.meetingOpen ? deferIncident(state) : {}),
  })),

  counterOffer: (ask) => {
    const { funding, reputation, shippedProducts } = get();
    const { offer } = funding;
    if (!offer || offer.counter) return;
    const { strong } = leverage(offer, reputation, shippedProducts, pitchBonus(get().founder));
    set({ funding: { ...funding, offer: negotiate(offer, ask, strong) } });
    get().saveGame();
  },

  resolveOffer: (decision) => {
    const { funding, money, daysPlayed, fundingRound } = get();
    if (funding.exit || funding.roadshowEnds || fundingRound === 'acquired' || fundingRound === 'ipo') return;
    const { offer } = funding;
    if (decision === 'suspend' || decision === 'resume') {
      const suspended = decision === 'suspend';
      if (suspended === !!funding.suspended) return;
      // Hold negotiated terms outside the live inbox. Toggling cannot reset
      // a counteroffer, bypass the cooldown or generate a different investor.
      set({
        meetingOpen: false,
        funding: {
          ...funding, suspended, heldOffer: suspended ? offer ?? undefined : undefined,
          offer: suspended ? null : funding.heldOffer ?? null,
        },
        ...(get().meetingOpen ? deferIncident(get()) : {}),
      });
      get().saveGame();
      showNotification(suspended ? 'Offers paused. Resume any time in The Valley.' : 'Investment offers resumed.', 'info');
      return;
    }
    if (!offer || funding.suspended) return;
    if (decision) {
      const deals = [...funding.deals, { ...offer, day: daysPlayed }];
      set({
        fundingRound: offer.round, money: money + offer.cash, meetingOpen: false,
        ...deferIncident(get()),
        funding: { ...funding, deals, offer: null, nextDay: daysPlayed + 7, passes: 0 },
      });
      showNotification(`${roundNames[offer.round]} closed · +$${offer.cash.toLocaleString()} · ${ownership(deals).toFixed(1)}% retained`, 'success');
      playSound('levelup');
    } else {
      set({ ...deferIncident(get()), meetingOpen: false, funding: { ...funding, passes: funding.passes + 1, nextDay: daysPlayed + 14, offer: null } });
      showNotification('Passed. New offers can arrive in 14 game days.', 'info');
    }
    get().saveGame();
  },

  cancelRoadshow: () => {
    const { funding } = get();
    if (!funding.roadshowEnds || funding.exit) return;
    set({ funding: { ...funding, roadshowEnds: undefined, float: undefined } });
    get().saveGame();
    showNotification('Listing canceled. Manage private offers in The Valley.', 'info');
  },

  prepareIPO: (choice) => {
    const result = prepareListing(get(), choice);
    if (!result) return false;
    set(result);
    get().saveGame();
    return true;
  },
  setFloat: (equity) => {
    const { funding } = get();
    if (!funding.roadshowEnds || funding.exit || !floats.includes(equity)) return false;
    set({ funding: { ...funding, float: equity } });
    get().saveGame();
    return true;
  },
  takeCompanyPublic: () => {
    const state = get();
    const terms = exitTerms(state);
    if (!terms.canList || state.activeEvent || state.meetingOpen) return false;
    if (!state.funding.roadshowEnds) {
      set({ funding: { ...state.funding, offer: null, heldOffer: undefined, roadshowEnds: terms.roadshowEnds } });
      showNotification('Roadshow underway. Return to The Valley to approve your price after the tour.', 'success');
    } else {
      set({ ...campaignExit(state, 'ipo'), isPaused: true });
      showNotification(`${state.companyName} went public · +$${terms.cash.toLocaleString()} · +100 Legacy`, 'success', 6000);
      playSound('levelup');
    }
    get().saveGame();
    return true;
  },

  respondToReviews: (id, response) => {
    const state = get();
    const product = state.shippedProducts.find(p => p.id === id);
    const review = product?.reception;
    if (!review || !product || review.response) return;
    const action = responseTerms(product, response);
    if (!action.income || state.money < action.cost) return;
    set({
      money: state.money - action.cost, reputation: state.reputation + action.rep,
      shippedProducts: state.shippedProducts.map(p => p !== product ? p :
        { ...p, reception: { ...review, response } }),
    });
    get().syncStoryMilestones();
    get().saveGame();
    showNotification(`${product.name} · +$${action.income}/day${action.rep ? ' · +' + action.rep + ' rep' : ''}`, 'success');
    playSound('success');
  },

  addMoney: (amount) => set((state) => ({ money: state.money + amount })),
  
  spendMoney: (amount) => {
    const state = get();
    if (state.money >= amount) {
      set({ money: state.money - amount });
      return true;
    }
    return false;
  },
  
  addReputation: (amount) => set((state) => ({ reputation: state.reputation + amount })),
  
  talkTo: (id) => {
    if (id === null || get().employees.some(e => e.id === id)) set({ conversationId: id });
  },

  checkIn: (id, choice, peerId) => {
    const state = get();
    if (id === founderId) return false;
    const team = peerId === founderId ? contributors(state) : state.employees;
    const result = supportTeam(team, id, choice, state.daysPlayed, peerId);
    if (!result) return false;
    set({ employees: result.filter(e => e.id !== founderId) });
    get().saveGame();
    return true;
  },

  respond: (id, opened, choice, late) => {
    const state = get();
    const result = decide(state, id, opened, choice, late);
    if (!result) return false;
    const resigned = result.departures !== state.departures;
    set({ ...result, conversationId: resigned && state.conversationId === id ? null : state.conversationId });
    if (resigned) showNotification(result.departures[0].name + ' resigned.', 'info');
    get().saveGame();
    return true;
  },

  hireCandidate: (person) => {
    const { founder, office, employees, money } = get();
    const { cost, morale, discount } = signingTerms(person, founder);
    if (!hasSeat({ office, employees }) || employees.some(e => e.id === person.id) || money < cost) return false;
    const life = founder && discount
      ? remember(lifeOf(person), get().daysPlayed, 'Met ' + founder.name + ' through ' + founder.network + '.')
      : lifeOf(person);
    set({ money: money - cost });
    get().addEmployee({ ...person, life, morale: person.morale + morale });
    return true;
  },

  addEmployee: (employee) => {
    const state = get();
    if (state.employees.some(e => e.id === employee.id)) {
      console.warn('Employee already exists:', employee.id);
      return;
    }
    set(withHire(state, employee));
    get().saveGame();
  },
  
  removeEmployee: (id) => {
    set((state) => ({
      employees: withoutTeammate(state.employees, id),
      conversationId: id === state.conversationId ? null : state.conversationId,
      projects: state.projects.map(p => ({ ...p, team: p.team.filter(member => member !== id) })),
    }));
    get().saveGame();
  },

  addProject: (project, cost = 0) => {
    const { projects, shippedProducts, money } = get();
    const name = cleanProductName(project.name);
    if (!name || name !== suggestProductName(name, [...projects, ...shippedProducts]) ||
        !Number.isFinite(cost) || cost < 0 || cost > money) return false;
    set({ money: money - cost, projects: [...projects, { ...project, name }] });
    get().saveGame();
    return true;
  },

  updateProject: (id, updates) => {
    const { projects, shippedProducts } = get();
    if ('name' in updates) {
      const name = cleanProductName(updates.name ?? '');
      if (!name || name !== suggestProductName(name, [...projects.filter(p => p.id !== id), ...shippedProducts])) return;
      updates = { ...updates, name };
    }
    set({ projects: projects.map(p => p.id === id ? { ...p, ...updates } : p) });
    get().saveGame();
  },

  setStrategy: (threshold, route) => {
    const strategy = chooseStrategy(get(), threshold, route);
    if (!strategy) return false;
    set({ strategy });
    get().saveGame();
    return true;
  },

  startRefinement: (productId) => {
    const state = get();
    if (state.applied || state.researchPoints < studyCost || !researchCount(state) ||
        !state.researchNodes.length || state.researchNodes.some(n => !n.completed) ||
        !state.shippedProducts.some(p => p.id === productId)) return false;
    const turn = state.shippedProducts.reduce((n, product) => n + (product.refinements ?? 0), 0);
    const lead = labSchedule(state, 0, 'applied', turn).assignments.get('applied');
    if (!lead) return false;
    set({ applied: { productId, progress: 0, leadId: lead.person.id }, researchPoints: state.researchPoints - studyCost });
    get().saveGame();
    return true;
  },

  startTrial: (nodeId, kind) => {
    const state = get();
    const node = state.researchNodes.find(n => n.id === nodeId);
    const bonus = operatingBonuses(state).researchBonus;
    const assignment = labSchedule(state, bonus).assignments.get(nodeId);
    if (!node || !assignment) return;
    const terms = trialTerms(node, kind, assignment.rate);
    if (!terms || state.money < terms.cost) return;
    set({
      money: state.money - terms.cost,
      researchNodes: state.researchNodes.map(n => n === node ? { ...n, trial: terms.trial } : n),
    });
    get().saveGame();
  },

  startResearch: (nodeId) => {
    const state = get();
    const node = state.researchNodes.find(n => n.id === nodeId);
    if (!node || !node.unlocked || node.completed || node.progress > 0) return;
    const active = state.researchNodes.filter(n => n.progress > 0 && !n.completed).length;
    if (active >= researchCount(state) || state.money < node.cost) return;
    set({
      money: state.money - node.cost,
      researchNodes: state.researchNodes.map(n => n === node ? { ...n, progress: 1 } : n),
    });
    get().saveGame();
  },

  boostResearch: (nodeId) => {
    const state = get();
    const node = state.researchNodes.find(n => n.id === nodeId);
    if (!node || !labSchedule(state).assignments.has(nodeId)) return;
    const amount = researchBoost(node, state.researchPoints);
    if (!amount) return;
    set({
      researchPoints: state.researchPoints - amount,
      researchNodes: state.researchNodes.map(n => n === node ? { ...n, progress: n.progress + amount } : n),
    });
    get().saveGame();
  },
  
  updateResearch: (nodeId, progress) => set((state) => ({
    researchNodes: state.researchNodes.map(n =>
      n.id === nodeId ? { ...n, progress } : n
    ),
  })),
  
  completeResearch: (nodeId) => {
    const state = get();
    const node = state.researchNodes.find(n => n.id === nodeId);
    if (!node || node.completed || !node.unlocked || node.progress < node.timeRequired) return;
    
    const technologies = Array.from(new Set([...state.unlockedTechnologies, nodeId]));
    const nodes = state.researchNodes.map(n => n === node ? { ...n, progress: n.timeRequired, completed: true } : n);
    set({ unlockedTechnologies: technologies, researchNodes: unlockResearch(nodes, technologies) });
  },

  upgradeOffice: (upgrade) => {
    const state = get();
    const cost = {
      computers: 2000,
      coffeeMachines: 500,
      serverRacks: 5000,
      meetingRooms: 3000,
      napPods: 1000,
    }[upgrade];
    
    if (state.spendMoney(cost)) {
      set((state) => ({
        office: {
          ...state.office,
          upgrades: {
            ...state.office.upgrades,
            [upgrade]: state.office.upgrades[upgrade] + 1,
          },
        },
      }));
    }
  },
  
  upgradeZone: (id) => {
    const result = upgradeZoneState(get(), id);
    if (!result) return false;
    set(result);
    get().saveGame();
    playSound('levelup');
    return true;
  },

  manageOrganization: (action) => {
    const state = get();
    const result = manageOrganization(state, action);
    if (!result) return false;
    // Prepaid programs are cash expenses of the month they were approved.
    if (action.type === 'fund' && result.money !== undefined) {
      const amount = state.money - result.money;
      const log = state.dailyLogs.at(-1) ?? {
        date: state.currentDate.toISOString(), revenue: 0, expenses: 0, projectsCompleted: 0, events: [],
      };
      result.dailyLogs = [...state.dailyLogs.slice(0,-1), {
        ...log, departmentSpend: (log.departmentSpend ?? 0) + amount,
      }];
    }
    set(result);
    get().saveGame();
    return true;
  },

  assignDepartment: (role, slot) => {
    const { office } = get();
    if (slot && !getLayoutById(office.size)?.slots.some(s => s.site && s.type === 'workstation' && s.id === slot)) return;
    const assignments = { ...office.assignments };
    if (slot) assignments[role] = slot;
    else delete assignments[role];
    set({ office: { ...office, assignments } });
    get().saveGame();
  },

  saveFloor: (site, items, surfaces) => {
    const {office}=get();
    const floors=officeSites(office.size);
    if(floors.length ? !floors.some(f=>f.id===site) : site!==0) return false;
    const floorPlans={...office.floorPlans};
    if(items) {
      const required=corePieces(office,contributors(get()),site);
      if(new Set(items.map(p=>p.id)).size!==items.length ||
        items.filter(isCore).length!==required.length ||
        !required.every(p=>items.some(q=>q.id===p.id && q.kind===p.kind && p.w===q.w && p.d===q.d)) ||
        inspectPlan(office.size,items).error) return false;
      floorPlans[site]=items.map(p=>({...p}));
    } else delete floorPlans[site];
    const styled = !surfaces ? {} : site
      ? {finishes:{...office.finishes,[site]:{...office.finishes?.[site],surfaces}}}
      : {design:{...defaultDesign,...office.design,surfaces}};
    set({office:{...office,...styled,floorPlans}});
    get().saveGame();
    return true;
  },

  styleOffice: (change, site) => {
    const { office } = get();
    if (site !== undefined) {
      if (!officeSites(office.size).some(s => s.id === site)) return;
      const { night, ...finish } = change;
      const finishes = { ...office.finishes, [site]: { ...office.finishes?.[site], ...finish } };
      const design = night === undefined ? office.design : { ...defaultDesign, ...office.design, night };
      set({ office: { ...office, finishes, design } });
    } else set({ office: { ...office, design: { ...defaultDesign, ...office.design, ...change } } });
    get().saveGame();
  },

  moveEquipment: (from, to) => {
    const { office } = get();
    const items = office.installedUpgrades;
    const origin = items.find(item => item.slotId === from);
    const slots = getLayoutById(office.size)?.slots;
    const target = slots?.find(slot => slot.id === to);
    if (!origin || from === to || !target || target.type !== getUpgradeById(origin.upgradeId)?.slotType) return false;
    const displaced = items.find(item => item.slotId === to);
    if (displaced && !slots?.some(slot => slot.id === from && slot.type === target.type)) return false;
    const installedUpgrades = items.map(item => item === origin ? { ...item, slotId: to }
      : item === displaced ? { ...item, slotId: from } : item);
    set({ office: { ...office, installedUpgrades } });
    get().saveGame();
    return true;
  },

  upgradeOfficeSize: () => {
    const state = get();
    const terms = leaseTerms(state);
    if (!terms?.eligible) return;
    const { next } = terms;
    const grid = officeGridSizes[next.id];
    set({
      leaseStart: state.daysPlayed,
      money: state.money - next.upgradeCost,
      office: {
        ...state.office,
        size: next.id,
        organization: moveOrganization(state.office.organization),
        floorPlans: officeSites(state.office.size).length ? state.office.floorPlans : undefined,
        installedUpgrades: relocateOfficeUpgrades(state.office.installedUpgrades, next.id, state.office.size),
        level: officeOrder.indexOf(next.id) + 1,
        rent: next.baseRent,
        gridWidth: grid.width,
        gridHeight: grid.height,
      },
    });
    get().saveGame();
    triggerParticleEffect('celebration', window.innerWidth / 2, window.innerHeight / 3);
    playSound('levelup');
  },

  placeRoom: (typeId, gridX, gridY) => {
    const state = get();
    const roomType = getRoomTypeById(typeId);
    if (!roomType) return false;
    
    // Check if player can afford it
    if (state.money < roomType.baseCost) {
      showNotification(`Not enough money! Need $${roomType.baseCost.toLocaleString()}`, 'error');
      return false;
    }
    
    // Check office size requirement
    if (roomType.requirements?.officeSize) {
      const sizeOrder = officeOrder;
      const currentSizeIndex = sizeOrder.indexOf(state.office.size);
      const meetsSize = roomType.requirements.officeSize.some((reqSize) => {
        const reqIndex = sizeOrder.indexOf(reqSize);
        return currentSizeIndex >= reqIndex;
      });
      if (!meetsSize) {
        showNotification(`Requires ${roomType.requirements.officeSize[0]} office or larger`, 'error');
        return false;
      }
    }
    
    // Check employee requirement
    if (roomType.requirements?.minEmployees && state.employees.length < roomType.requirements.minEmployees) {
      showNotification(`Requires at least ${roomType.requirements.minEmployees} employees`, 'error');
      return false;
    }
    
    // Check maxPerOffice limit
    if (roomType.maxPerOffice) {
      const existingCount = state.office.rooms.filter(r => r.typeId === typeId).length;
      if (existingCount >= roomType.maxPerOffice) {
        showNotification(`Maximum ${roomType.maxPerOffice} ${roomType.name}(s) per office`, 'error');
        return false;
      }
    }
    
    // Check bounds
    if (gridX < 0 || gridY < 0 ||
        gridX + roomType.size.width > state.office.gridWidth ||
        gridY + roomType.size.height > state.office.gridHeight) {
      showNotification('Room does not fit in that location', 'error');
      return false;
    }
    
    // Check for overlapping rooms
    const occupiedCells = new Set<string>();
    for (const room of state.office.rooms) {
      const rt = getRoomTypeById(room.typeId);
      if (!rt) continue;
      for (let dx = 0; dx < rt.size.width; dx++) {
        for (let dy = 0; dy < rt.size.height; dy++) {
          occupiedCells.add(`${room.gridX + dx},${room.gridY + dy}`);
        }
      }
    }
    
    for (let dx = 0; dx < roomType.size.width; dx++) {
      for (let dy = 0; dy < roomType.size.height; dy++) {
        if (occupiedCells.has(`${gridX + dx},${gridY + dy}`)) {
          showNotification('Space is already occupied', 'error');
          return false;
        }
      }
    }
    
    // All checks passed - place the room
    const newRoom: OfficeRoom = {
      id: `room-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      typeId,
      gridX,
      gridY,
      level: 1,
      condition: 100,
    };
    
    set((state) => ({
      money: state.money - roomType.baseCost,
      office: {
        ...state.office,
        rooms: [...state.office.rooms, newRoom],
      },
    }));
    
    showNotification(`${roomType.name} placed!`, 'success');
    
    return true;
  },
  
  removeRoom: (roomId) => {
    const state = get();
    const room = state.office.rooms.find(r => r.id === roomId);
    if (!room) return;
    
    const roomType = getRoomTypeById(room.typeId);
    const refund = roomType ? Math.floor(roomType.baseCost * 0.5) : 0;
    
    set((state) => ({
      money: state.money + refund,
      office: {
        ...state.office,
        rooms: state.office.rooms.filter(r => r.id !== roomId),
      },
    }));
    
    showNotification(`Room removed. Refunded $${refund.toLocaleString()}`, 'info');
  },
  
  upgradeRoom: (roomId) => {
    const state = get();
    const room = state.office.rooms.find(r => r.id === roomId);
    if (!room) return false;
    
    const roomType = getRoomTypeById(room.typeId);
    if (!roomType || !roomType.upgradable) {
      showNotification('This room cannot be upgraded', 'error');
      return false;
    }
    
    if (room.level >= 3) {
      showNotification('Room is already at maximum level', 'error');
      return false;
    }
    
    const upgradeCost = Math.floor(roomType.baseCost * (room.level * 0.75));
    if (state.money < upgradeCost) {
      showNotification(`Not enough money! Need $${upgradeCost.toLocaleString()}`, 'error');
      return false;
    }
    
    set((state) => ({
      money: state.money - upgradeCost,
      office: {
        ...state.office,
        rooms: state.office.rooms.map(r =>
          r.id === roomId ? { ...r, level: r.level + 1 } : r
        ),
      },
    }));
    
    showNotification(`${roomType.name} upgraded to level ${room.level + 1}!`, 'success');
    
    return true;
  },
  
  // Slot-based upgrade system actions
  installUpgrade: (slotId, upgradeId) => {
    const state = get();
    const layout = getLayoutById(state.office.size);
    if (!layout) return false;
    
    const slot = layout.slots.find(s => s.id === slotId);
    if (!slot) {
      showNotification('Invalid slot', 'error');
      return false;
    }
    
    const upgrade = getUpgradeById(upgradeId);
    if (!upgrade) {
      showNotification('Invalid upgrade', 'error');
      return false;
    }
    
    // Check if slot type matches
    if (upgrade.slotType !== slot.type) {
      showNotification(`This upgrade doesn't fit in a ${slot.type} slot`, 'error');
      return false;
    }
    
    // Check if already installed in this slot
    const existingUpgrade = state.office.installedUpgrades.find(u => u.slotId === slotId);
    if (existingUpgrade) {
      showNotification('Slot already has an upgrade. Remove it first.', 'error');
      return false;
    }
    
    // Check cost
    if (state.money < upgrade.cost) {
      showNotification(`Not enough money! Need $${upgrade.cost.toLocaleString()}`, 'error');
      return false;
    }
    
    // Check office size requirement
    if (upgrade.requiresOffice) {
      const sizeOrder = officeOrder;
      const currentIndex = sizeOrder.indexOf(state.office.size);
      const requiredIndex = Math.min(...upgrade.requiresOffice.map(s => sizeOrder.indexOf(s)));
      if (currentIndex < requiredIndex) {
        showNotification(`Requires ${upgrade.requiresOffice[0]} office or larger`, 'error');
        return false;
      }
    }
    
    // Install the upgrade
    const newUpgrade: InstalledUpgrade = {
      slotId,
      upgradeId,
      level: 1,
    };
    
    set((state) => ({
      money: state.money - upgrade.cost,
      office: {
        ...state.office,
        installedUpgrades: [...state.office.installedUpgrades, newUpgrade],
      },
    }));
    
    get().saveGame();
    playSound('success');
    showNotification(`${upgrade.name} installed!`, 'success');
    
    return true;
  },
  
  upgradeSlot: (slotId) => {
    const state = get();
    const installed = state.office.installedUpgrades.find(u => u.slotId === slotId);
    if (!installed) {
      showNotification('No upgrade installed in this slot', 'error');
      return false;
    }
    
    const upgrade = getUpgradeById(installed.upgradeId);
    if (!upgrade) return false;
    
    if (installed.level >= upgrade.maxLevel) {
      showNotification('Already at maximum level', 'error');
      return false;
    }
    
    const upgradeCost = Math.floor(upgrade.cost * (installed.level * 0.6));
    if (state.money < upgradeCost) {
      showNotification(`Not enough money! Need $${upgradeCost.toLocaleString()}`, 'error');
      return false;
    }
    
    set((state) => ({
      money: state.money - upgradeCost,
      office: {
        ...state.office,
        installedUpgrades: state.office.installedUpgrades.map(u =>
          u.slotId === slotId ? { ...u, level: u.level + 1 } : u
        ),
      },
    }));
    
    get().saveGame();
    playSound('levelup');
    showNotification(`${upgrade.name} upgraded to level ${installed.level + 1}!`, 'success');
    
    return true;
  },
  
  removeSlotUpgrade: (slotId) => {
    const state = get();
    const installed = state.office.installedUpgrades.find(u => u.slotId === slotId);
    if (!installed) return;
    
    const upgrade = getUpgradeById(installed.upgradeId);
    const refund = upgrade ? Math.floor(upgrade.cost * 0.5) : 0;
    
    set((state) => ({
      money: state.money + refund,
      office: {
        ...state.office,
        installedUpgrades: state.office.installedUpgrades.filter(u => u.slotId !== slotId),
      },
    }));
    
    get().saveGame();
    showNotification(`Upgrade removed. Refunded $${refund.toLocaleString()}`, 'info');
  },
  
  triggerEvent: (event) => {
    const state = get();
    if (landmarks.has(event.id) && state.eventHistory.includes(event.id)) return;
    if (state.activeEvent) return; // Don't trigger if event already active
    
    if (event.triggerCondition && !event.triggerCondition(state)) return;
    
    if (!hasPlayableChoice(event, state)) return;
    set({ activeEvent: event });
  },
  
  handleEventChoice: (eventId, choiceId) => {
    const state = get();
    const event = state.activeEvent;
    if (!event || event.id !== eventId) return;
    
    const choice = event.choices.find(c => c.id === choiceId);
    if (!choice || !availableToFounder(choice, state.founder?.origin) ||
        choiceIssue(choice.effects, state.money, state.researchPoints, state.employees.length)) return;

    const staffing = staffingPlan(choice.effects, state);
    if (staffing.issue) return;
    const capital = eventCapital(state, choice.effects);
    if (!capital) return;

    const coffee = eventId === 'coffee-crisis' && choiceId === 'premium' ? premiumCoffee(state.office) : undefined;
    if (coffee === null) return;

    const hire = choice.effects.hire && eventHire(state, choice.effects.hire, choiceId === 'counter-poach');
    const hiring = hire ? withHire(state, hire) : undefined;
    const detail = hire ? hire.name + ' joined as an engineer.' : staffing.detail;
    const firedEmployeeId = choice.effects.fireEmployee && state.employees.length > 0
      ? state.employees[Math.floor(Math.random() * state.employees.length)].id
      : null;
    const remainingEmployees = firedEmployeeId
      ? withoutTeammate(state.employees, firedEmployeeId)
      : hiring?.employees ?? state.employees;
    const employees = choice.effects.boostMorale
      ? remainingEmployees.map((employee) => ({
          ...(staffing.days && staffing.people?.includes(employee) ? onBreak(employee, state.daysPlayed, staffing.days) : employee),
          morale: Math.max(0, Math.min(100, employee.morale + choice.effects.boostMorale!)),
        }))
      : remainingEmployees;

    set((current) => ({
      money: current.money + (choice.effects.money ?? 0),
      ...capital,
      office: coffee ? { ...current.office, installedUpgrades: coffee.installedUpgrades } : current.office,
      reputation: current.reputation + (choice.effects.reputation ?? 0),
      researchPoints: current.researchPoints + (choice.effects.researchPoints ?? 0),
      unlockedTechnologies: Array.from(new Set([
        ...current.unlockedTechnologies,
        ...(choice.effects.unlockTech ?? []),
      ])),
      unlockedProjectTypes: Array.from(new Set([
        ...current.unlockedProjectTypes,
        ...(choice.effects.unlockProject ?? []),
      ])),
      ...hiring,
      employees,
      conversationId: firedEmployeeId === current.conversationId ? null : current.conversationId,
      projects: firedEmployeeId
        ? current.projects.map(p => ({ ...p, team: p.team.filter(id => id !== firedEmployeeId) }))
        : current.projects,
      activeEvent: null,
      eventHistory: Array.from(new Set([...current.eventHistory, eventId])),
      companyHistory: landmarks.has(eventId)
        ? [...current.companyHistory, { eventId, choiceId, day: current.daysPlayed }] : current.companyHistory,
      eventLog: [{ eventId, choiceId, day: current.daysPlayed }, ...current.eventLog].slice(0, decisionLimit),
      dailyLogs: current.dailyLogs.map((log, i) => i === current.dailyLogs.length - 1
        ? { ...log, events: [...(log.events ?? []), event.title + ' · ' + choice.label + (detail ? ' · ' + detail : '')] } : log),
    }));
    const fired = state.employees.find(e => e.id === firedEmployeeId);
    showNotification(fired ? fired.name + ' left the company.' : detail ?? coffee?.detail ?? choice.outcome ?? choice.label,
      fired ? 'warning' : 'info', 4800);
    get().syncStoryMilestones();
    get().saveGame();
  },

  unlockAchievement: (achievementId) => {
    if (get().unlockedAchievements.includes(achievementId)) return false;
    set((current) => ({
      unlockedAchievements: [...current.unlockedAchievements, achievementId],
    }));
    return true;
  },

  syncStoryMilestones: () => {
    const state = get();
    if (state.activeEvent) return;
    const update = collectStoryMilestones(state);
    if (update) set(update);
  },

  dismissStoryMilestone: () => {
    set({ activeStoryMilestone: null, ...deferIncident(get()) });
    get().saveGame();
  },

  dismissMonthlyReport: () => {
    set({ monthlyReport: null, ...deferIncident(get()) });
    get().saveGame();
  },
  
  trainEmployee: (employeeId, skill) => {
    const state = get();
    const employee = state.employees.find(e => e.id === employeeId);
    if (!employee || employee.career?.leaveUntil || employee.career?.request) return;

    const cost = trainingCost(skill, state.founder);
    if (state.money < cost) return;
    if (employee.skills[skill] >= 10) return;

    if (state.spendMoney(cost)) {
      const updatedEmployees = state.employees.map(emp => {
        if (emp.id === employeeId) {
          return {
            ...emp,
            skills: {
              ...emp.skills,
              [skill]: Math.min(10, emp.skills[skill] + 1),
            },
            life: remember(lifeOf(emp), state.daysPlayed, `Trained in ${skill} and earned a raise.`),
            career: { ...emp.career, reviewed: state.daysPlayed },
            salary: Math.floor(emp.salary * 1.1), // Salary increases with training
          };
        }
        return emp;
      });
      const trainCount = (state.dailyChallengeProgress.train_employees ?? 0) + 1;
      const weekTrainCount = (state.weeklyChallengeProgress.train_employees ?? 0) + 1;
      set({
        employees: updatedEmployees,
        totalTrainingsDone: state.totalTrainingsDone + 1,
        dailyChallengeProgress: { ...state.dailyChallengeProgress, train_employees: trainCount },
        weeklyChallengeProgress: { ...state.weeklyChallengeProgress, train_employees: weekTrainCount },
      });
      get().saveGame();
    }
  },
  
  acceptContract: (contractId) => {
    const state = get();
    const contract = state.contracts.find((candidate) => candidate.id === contractId);
    if (
      !contract ||
      contract.status !== 'available' ||
      state.contracts.some((candidate) => candidate.status === 'active')
    ) return false;

    const { days } = contractStaffing(contract, state);
    if (days > contract.deadline) return false;

    set({
      contracts: state.contracts.map((candidate) =>
        candidate.id === contractId
          ? { ...candidate, status: 'active', acceptedOnDay: state.daysPlayed, progress: 0 }
          : candidate
      ),
    });
    get().saveGame();
    return true;
  },

  withdrawContract: (contractId) => {
    const state = get();
    const contract = state.contracts.find(c => c.id === contractId && c.status === 'active');
    if (!contract) return false;
    const remaining = contract.deadline - (state.daysPlayed - (contract.acceptedOnDay ?? state.daysPlayed));
    if (contractStaffing(contract, state).days <= remaining) return false;
    const closed = state.contracts.map(c => c === contract
      ? { ...c, status: 'failed' as const, closedOnDay: state.daysPlayed } : c);
    set({ contracts: refreshContracts(closed, state.daysPlayed, state.totalContractsCompleted) });
    get().saveGame();
    return true;
  },

  addLegacyPoints: (amount) => set((state) => ({ legacyPoints: state.legacyPoints + amount })),
  
  prestigeReset: () => {
    const state = get();
    const next = prestigePreview(state);
    if (next.reason || state.activeEvent || state.meetingOpen) return false;
    try {
      state.saveGame();
    } catch {
      showNotification('Unable to save a recovery copy. Your company is still active.', 'error');
      return false;
    }
    get().initializeGame(state.companyName, state.founder);
    set({
      prestigeLevel: next.level, legacyPoints: next.legacy, money: next.cash,
      unlockedAchievements: state.unlockedAchievements,
    });
    try {
      const slot = alternateSlot();
      get().saveGame(slot);
      activateSlot(slot);
    } catch {
      set(state);
      showNotification('Unable to save New Game+. Your original company is still active.', 'error');
      return false;
    }
    showNotification(`New Game+ · +${next.gain} Legacy · $${next.cash.toLocaleString()} starting cash`, 'success', 6000);
    return true;
  },

  restorePreviousRun: () => {
    const state = get();
    if (state.activeEvent || state.meetingOpen) return false;
    try {
      if (!previousRunLabel()) return false;
      state.saveGame();
      const slot = alternateSlot();
      if (!state.loadGame(slot)) throw new Error('Invalid checkpoint');
      activateSlot(slot);
    } catch {
      set(state);
      showNotification('Could not restore the previous run. Your current company is still active.', 'error');
      return false;
    }
    set({ isPaused: true });
    showNotification('Previous run restored and paused. You can switch back in Milestones.', 'success');
    return true;
  },

  saveGame: (slot) => {
    const state = get();
    const saveData = {
      officeTravel: state.officeTravel.save(),
      companyName: state.companyName,
      founder: state.founder,
      money: state.money,
      debt: state.debt, bridgeUsed: state.bridgeUsed, leaseStart: state.leaseStart, daySeconds: state.daySeconds,
      lastReport: state.lastReport, quietReports: state.quietReports,
      reputation: state.reputation,
      applied: state.applied, strategy: state.strategy,
      researchPoints: state.researchPoints,
      currentDate: state.currentDate.toISOString(),
      employees: state.employees.map(savedCharacter),
      departures: state.departures,
      projects: state.projects,
      researchNodes: state.researchNodes,
      office: state.office,
      policy: state.policy,
      unlockedTechnologies: state.unlockedTechnologies,
      unlockedProjectTypes: state.unlockedProjectTypes,
      eventHistory: state.eventHistory,
      eventLog: state.eventLog, companyHistory: state.companyHistory,
      nextEventDay: state.nextEventDay,
      activeEventId: state.activeEvent?.id ?? null,
      totalProjectsCompleted: state.totalProjectsCompleted,
      totalContractsCompleted: state.totalContractsCompleted,
      totalTrainingsDone: state.totalTrainingsDone,
      totalDailyChallengesCompleted: state.totalDailyChallengesCompleted,
      totalWeeklyChallengesCompleted: state.totalWeeklyChallengesCompleted,
      shippedProducts: state.shippedProducts,
      contracts: state.contracts,
      fundingRound: state.fundingRound,
      funding: state.funding,
      companyPhase: state.companyPhase,
      dailyChallenge: state.dailyChallenge,
      weeklyChallenge: state.weeklyChallenge,
      dailyChallengeProgress: state.dailyChallengeProgress,
      weeklyChallengeProgress: state.weeklyChallengeProgress,
      dailyChallengeDaySeed: state.dailyChallengeDaySeed,
      weeklyChallengeWeekSeed: state.weeklyChallengeWeekSeed,
      prestigeLevel: state.prestigeLevel,
      legacyPoints: state.legacyPoints,
      daysPlayed: state.daysPlayed,
      totalRevenueEver: state.totalRevenueEver,
      competitors: state.competitors,
      revenueHistory: state.revenueHistory,
      subscriptionHistory: state.subscriptionHistory,
      moraleHistory: state.moraleHistory,
      reputationHistory: state.reputationHistory,
      competitorNews: state.competitorNews,
      revenueThisDay: state.revenueThisDay,
      projectsCompletedThisDay: state.projectsCompletedThisDay,
      unlockedAchievements: state.unlockedAchievements,
      triggeredStoryMilestones: state.triggeredStoryMilestones,
      activeStoryId: state.activeStoryMilestone?.id ?? null,
      additionalStoryIds: state.activeStoryMilestone?.additional?.map(m => m.id),
      dailyLogs: state.dailyLogs,
      monthlyReport: state.monthlyReport,
      version: '1.2',
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(saveKey(slot), JSON.stringify(saveData));
  },
  
  loadGame: (slot) => {
    try {
      const saveData = localStorage.getItem(saveKey(slot));
      if (!saveData) return false;
      
      const data = JSON.parse(saveData);
      const daysPlayed = data.daysPlayed ?? 0;
      const founder = restoreFounder(data.founder);
      const size: OfficeSizeId = officeOrder.includes(data.office?.size) ? data.office.size : 'hacker_den';
      
      set({
        founder,
        officeTravel: travelSession(data.officeTravel),
        companyName: companyNameFrom(data.companyName) || defaultCompanyName,
        money: data.money,
        debt: Math.max(0, data.debt ?? 0), bridgeUsed: !!data.bridgeUsed,
        leaseStart: Math.max(0, Math.min(daysPlayed, data.leaseStart ?? 0)),
        daySeconds: data.daySeconds === 24 ? 24 : 1,
        lastReport: restoreReport(data.lastReport ?? data.monthlyReport, data.dailyLogs?.[0]), quietReports: !!data.quietReports,
        reputation: data.reputation,
        applied: restoreApplied(data.applied, data.shippedProducts ?? []),
        strategy: restoreStrategy(data.strategy),
        researchPoints: Math.max(0, data.researchPoints ?? 0),
        currentDate: new Date(data.currentDate),
        conversationId: null,
        employees: data.employees ?? [],
        departures: data.departures ?? [],
        ...restoreProductNames(data.shippedProducts ?? [], data.projects ?? []),
        ...restoreResearch(data.researchNodes ?? [], data.unlockedTechnologies ?? [], data.unlockedProjectTypes ?? []),
        office: {
          level: officeOrder.indexOf(size) + 1,
          size,
          design: { ...defaultDesign, ...data.office?.design },
          finishes: data.office?.finishes,
          assignments: data.office?.assignments,
          organization: restoreOrganization(data.office?.organization, data.employees ?? [], daysPlayed),
          floorPlans: data.office?.floorPlans,
          upgrades: data.office?.upgrades ?? { computers: 0, coffeeMachines: 0, serverRacks: 0, meetingRooms: 0, napPods: 0 },
          rent: data.office?.rent ?? 500,
          // Legacy grid rooms are preserved for old saves but no longer seeded by default.
          rooms: data.office?.rooms ?? [],
          gridWidth: data.office?.gridWidth ?? officeGridSizes[size].width,
          gridHeight: data.office?.gridHeight ?? officeGridSizes[size].height,
          // Backward compatibility: add installedUpgrades if missing
          installedUpgrades: relocateOfficeUpgrades(data.office?.installedUpgrades ?? [
            { slotId: 'main_work', upgradeId: 'basic_desks', level: 1 },
          ], size),
        },
        policy: data.policy || 'balanced',
        eventHistory: data.eventHistory ?? [],
        eventLog: restoreDecisions(data.eventLog, daysPlayed),
        companyHistory: restoreDecisions(data.companyHistory ?? data.eventLog, daysPlayed)
          .filter((entry, i, all) => landmarks.has(entry.eventId) && all.findIndex(e=>e.eventId===entry.eventId) === i)
          .sort((a,b)=>a.day-b.day),
        nextEventDay: data.nextEventDay ?? 5,
        activeEvent: gameEvents.find(event => event.id === data.activeEventId &&
          !(landmarks.has(event.id) && data.eventHistory?.includes(event.id)) &&
          hasPlayableChoice(event, { founder, money: data.money, researchPoints: data.researchPoints, employees: data.employees ?? [] })) ?? null,
        totalProjectsCompleted: data.totalProjectsCompleted ?? 0,
        contracts: refreshContracts(data.contracts ?? getInitialContracts(), daysPlayed, data.totalContractsCompleted ?? 0),
        fundingRound: data.fundingRound ?? 'none',
        funding: data.funding ?? initialFunding(),
        meetingOpen: false,
        companyPhase: data.companyPhase ?? 'startup',
        dailyChallenge: data.dailyChallenge ?? generateDailyChallenge(daysPlayed),
        weeklyChallenge: data.weeklyChallenge ?? generateWeeklyChallenge(Math.floor(daysPlayed / 7)),
        dailyChallengeProgress: data.dailyChallengeProgress ?? {},
        weeklyChallengeProgress: data.weeklyChallengeProgress ?? {},
        dailyChallengeDaySeed: data.dailyChallengeDaySeed ?? daysPlayed,
        weeklyChallengeWeekSeed: data.weeklyChallengeWeekSeed ?? Math.floor(daysPlayed / 7),
        prestigeLevel: data.prestigeLevel ?? 0,
        legacyPoints: data.legacyPoints ?? 0,
        totalContractsCompleted: data.totalContractsCompleted ?? 0,
        totalTrainingsDone: data.totalTrainingsDone ?? 0,
        totalDailyChallengesCompleted: data.totalDailyChallengesCompleted ?? 0,
        totalWeeklyChallengesCompleted: data.totalWeeklyChallengesCompleted ?? 0,
        daysPlayed,
        totalRevenueEver: data.totalRevenueEver ?? 0,
        revenueThisDay: data.revenueThisDay ?? 0,
        projectsCompletedThisDay: data.projectsCompletedThisDay ?? 0,
        competitors: data.competitors ?? initialCompetitors,
        revenueHistory: data.revenueHistory ?? [],
        // Older saves mix sales and client payments. Only credit verified subscription receipts.
        subscriptionHistory: Array.isArray(data.subscriptionHistory)
          ? data.subscriptionHistory.slice(-garageSubscriptions.window).map((n: number) => Number.isFinite(n) ? n : 0) : [],
        moraleHistory: data.moraleHistory ?? [],
        reputationHistory: data.reputationHistory ?? [],
        competitorNews: data.competitorNews ?? [],
        unlockedAchievements: data.unlockedAchievements ?? [],
        triggeredStoryMilestones: data.triggeredStoryMilestones ?? [],
        dailyLogs: data.dailyLogs ?? [],
        monthlyReport: restoreReport(data.monthlyReport, data.dailyLogs?.[0]),
        activeStoryMilestone: restoreStory(data.activeStoryId, data.additionalStoryIds),
      });

      const loadedState = get();
      if (!Array.isArray(data.unlockedAchievements)) {
        set({
          unlockedAchievements: achievements
            .filter((achievement) => isAchievementUnlocked(achievement.id, loadedState))
            .map((achievement) => achievement.id),
        });
      }
      if (!Array.isArray(data.triggeredStoryMilestones)) {
        set({
          triggeredStoryMilestones: storyMilestones
            .filter((milestone) => evaluateStoryTrigger(milestone, loadedState))
            .map((milestone) => milestone.id),
        });
      }
      
      get().syncStoryMilestones();
      return true;
    } catch (error) {
      console.error('Failed to load game:', error);
      return false;
    }
  },
  
  initializeGame: (name, profile) => {
    set({
      founder: profile ? { ...founderFrom(profile), journal: [] } : null,
      officeTravel: travelSession(),
      companyName: companyNameFrom(name) || defaultCompanyName,
      money: 100000,
      debt: 0, bridgeUsed: false, leaseStart: 0, daySeconds: get().daySeconds, lastReport: null, quietReports: false,
      reputation: 0,
      applied: null, strategy: { completed: 0 },
      researchPoints: 0,
      currentDate: initialDate,
      gameSpeed: 1,
      isPaused: true,
      conversationId: null,
      employees: getInitialEmployees(),
      departures: [],
      projects: [],
      researchNodes: initialResearchNodes,
      office: {
        level: 1,
        size: 'hacker_den',
        upgrades: { computers: 0, coffeeMachines: 0, serverRacks: 0, meetingRooms: 0, napPods: 0 },
        rent: 500,
        rooms: [],
        gridWidth: officeGridSizes.hacker_den.width,
        gridHeight: officeGridSizes.hacker_den.height,
        installedUpgrades: [
          { slotId: 'main_work', upgradeId: 'basic_desks', level: 1 },
        ],
      },
      competitors: initialCompetitors,
      shippedProducts: [],
      contracts: getInitialContracts(),
      policy: 'balanced',
      unlockedTechnologies: [],
      unlockedProjectTypes: ['chatbot-basic'],
      fundingRound: 'none',
      funding: initialFunding(),
      meetingOpen: false,
      companyPhase: 'startup',
      dailyChallenge: generateDailyChallenge(0),
      weeklyChallenge: generateWeeklyChallenge(0),
      dailyChallengeProgress: {},
      weeklyChallengeProgress: {},
      dailyChallengeDaySeed: 0,
      weeklyChallengeWeekSeed: 0,
      prestigeLevel: 0,
      legacyPoints: 0,
      activeEvent: null,
      eventHistory: [],
      eventLog: [], companyHistory: [],
      nextEventDay: 5,
      totalProjectsCompleted: 0,
      totalContractsCompleted: 0,
      totalTrainingsDone: 0,
      totalDailyChallengesCompleted: 0,
      totalWeeklyChallengesCompleted: 0,
      daysPlayed: 0,
      totalRevenueEver: 0,
      revenueThisDay: 0,
      projectsCompletedThisDay: 0,
      revenueHistory: [],
      subscriptionHistory: [],
      moraleHistory: [],
      reputationHistory: [],
      competitorNews: [],
      unlockedAchievements: [],
      triggeredStoryMilestones: ['first-steps'], // Introduced in Headquarters.
      activeStoryMilestone: null,
      dailyLogs: [],
      monthlyReport: null,
    });
  },
});


// Preserve the bound hook/API itself, not just values. Modules and timer closures
// that survive an update must keep reading and subscribing to this same company.
const retainedStore = import.meta.hot?.data?.companyStore as UseBoundStore<StoreApi<GameState>> | undefined;
export const useGameStore = retainedStore ?? create<GameState>(createGameState);

if (import.meta.hot?.data) {
  // Stable hook/API makes this a safe boundary for catalog dependency updates.
  import.meta.hot.accept();
  const snapshot = import.meta.hot.data.companyState as HotStateSnapshot | undefined;
  if (retainedStore || snapshot) {
    const travel = useGameStore.getState().officeTravel?.save();
    refreshHotStore(useGameStore, createGameState, snapshot);
    const restored = useGameStore.getState();
    // Refresh executable catalog definitions by ID after dependency edits.
    useGameStore.setState({
      officeTravel: travelSession(travel),
      activeEvent: restored.activeEvent
        ? gameEvents.find((event) => event.id === restored.activeEvent?.id) ?? restored.activeEvent
        : null,
      activeStoryMilestone: restoreStory(restored.activeStoryMilestone?.id,
        restored.activeStoryMilestone?.additional?.map(m => m.id)),
    });
  }
  import.meta.hot.dispose((data) => {
    data.companyStore = useGameStore;
    data.companyState = captureHotState(useGameStore.getState());
  });
}
