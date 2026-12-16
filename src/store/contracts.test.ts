import { beforeEach, expect, it } from 'vitest';
import { generateDailyChallenge, generateWeeklyChallenge } from '../data/challenges';
import { contractStaffing, getInitialContracts, refreshContracts } from '../data/contracts';
import { defaultFounder } from '../data/founder';
import { officeLayouts } from '../data/officeLayouts';
import { labSchedule } from './labSchedule';
import {
  isAchievementUnlocked, updateContractsForDay, useGameStore, type Employee, type Project,
} from './gameStore';

const game = useGameStore.getState;
const specialist: Employee = {
  id: 'ari', name: 'Ari', role: 'engineer', salary: 6000, morale: 90, traits: [],
  skills: { development: 5, research: 2, creativity: 3, management: 2 },
};
const project: Project = {
  id: 'build', name: 'Assistant', type: 'chatbot-basic', complexity: 'simple', progress: 0,
  team: ['ari'], marketAppeal: 3, quality: 2, maxProgress: 30,
};

beforeEach(() => {
  localStorage.clear();
  game().initializeGame('Pilot', defaultFounder);
  useGameStore.setState({ isPaused: false, nextEventDay: 9999 });
});

it('offers a zero-cash solo founder a recurring route back to paid projects', () => {
  useGameStore.setState({ money: 0 });
  expect(game().acceptContract('contract-1')).toBe(false);
  expect(game().acceptContract('contract-4')).toBe(true);
  expect(game().acceptContract('contract-2')).toBe(false);
  for (let i = 0; i < 4; i++) game().advanceDay();
  expect(game().totalRevenueEver).toBe(6000);
  expect(game().totalContractsCompleted).toBe(1);
  const replacement = game().contracts.find(c => c.status === 'available' && c.stream === 3)!;
  expect(replacement.id).not.toBe('contract-4');
  expect(game().acceptContract(replacement.id)).toBe(true);
  game().advanceDay();
  expect(game().totalRevenueEver).toBe(6000);
});

it('preserves work on leave, resumes on return, and never pays after an unstaffed deadline', () => {
  useGameStore.setState({ employees: [specialist] });
  expect(game().acceptContract('contract-1')).toBe(true);
  game().advanceDay();
  const leave = { ...specialist, career: { leaveUntil: 10 } };
  const staffed = game();
  const off = { ...staffed, employees: [leave] };
  const paused = updateContractsForDay(staffed.contracts, 2, off);
  expect(paused.contracts.find(c => c.id === 'contract-1')?.progress).toBe(1);
  const back = updateContractsForDay(paused.contracts, 3, staffed);
  expect(back.contracts.find(c => c.id === 'contract-1')?.progress).toBe(2);
  const missed = updateContractsForDay(back.contracts, 60, { ...staffed, employees: [] });
  expect(missed.revenue).toBe(0);
  expect(missed.contracts.find(c => c.id === 'contract-1')?.status).toBe('failed');
  expect(missed.contracts.filter(c => c.status === 'available')).toHaveLength(4);
  expect(updateContractsForDay(missed.contracts, 61, staffed).revenue).toBe(0);
});

it('allows a stalled business to release its client and take freelance work without a payout', () => {
  useGameStore.setState({ employees: [specialist], money: 0 });
  expect(game().acceptContract('contract-1')).toBe(true);
  expect(game().withdrawContract('contract-1')).toBe(false);
  game().removeEmployee(specialist.id);
  expect(game().withdrawContract('contract-1')).toBe(true);
  expect(game().withdrawContract('contract-1')).toBe(false);
  expect(game().money).toBe(0);
  expect(game().acceptContract('contract-4')).toBe(true);
  expect(game().totalContractsCompleted).toBe(0);
});

it('uses the same workload for delivery estimates, project effort and actual contract progress', () => {
  useGameStore.setState({ employees: [specialist], projects: [project] });
  const job = game().contracts[0];
  const estimate = contractStaffing(job, game());
  expect(estimate.days).toBe(36);
  expect(game().acceptContract(job.id)).toBe(true);
  expect(labSchedule(game()).projectShares.get(specialist.id)).toBeCloseTo(2 / 3);
  let board = game().contracts;
  for (let day = 1; day <= estimate.days; day++) {
    const result = updateContractsForDay(board, day, game());
    expect(result.revenue).toBe(day === estimate.days ? job.reward : 0);
    board = result.contracts;
  }
  useGameStore.setState({ employees: [specialist, { ...specialist, id: 'free' }] });
  expect(contractStaffing(job, game()).days).toBe(12);
  expect(labSchedule(game()).projectShares.get(specialist.id)).toBe(1);
});

it('replenishes exhausted legacy saves, scales client budgets and keeps bounded history', () => {
  const old = getInitialContracts().slice(0, 3).map(c => ({
    ...c, status: 'completed' as const, progress: c.workRequired, stream: undefined,
  }));
  useGameStore.setState({ contracts: old, totalContractsCompleted: 3 });
  game().saveGame();
  expect(game().loadGame()).toBe(true);
  const staff = Array.from({ length: 10 }, (_, i) => ({ ...specialist, id: String(i) }));
  let day = 0;
  let firstFee = 0;
  useGameStore.setState({ employees: staff });
  for (let i = 0; i < 19; i++) {
    const offers = game().contracts.filter(c => c.status === 'available');
    expect(offers).toHaveLength(4);
    expect(offers.some(c => c.stream === 3 && c.reward === 6000)).toBe(true);
    const job = offers.find(c => c.stream === 0)!;
    expect(game().acceptContract(job.id)).toBe(true);
    if (i === 0) firstFee = job.reward;
    if (i > 15) expect(job.reward).toBeGreaterThan(firstFee);
    for (let j = 0; j < job.workRequired; j++) {
      const result = updateContractsForDay(game().contracts, ++day, game());
      useGameStore.setState({ contracts: result.contracts, daysPlayed: day,
        totalContractsCompleted: game().totalContractsCompleted + result.completedCount });
    }
    expect(game().totalContractsCompleted).toBe(4 + i);
    expect(game().contracts.length).toBeLessThanOrEqual(8);
    expect(new Set(game().contracts.map(c => c.id)).size).toBe(game().contracts.length);
    expect(isAchievementUnlocked('contract-master', game())).toBe(i >= 1);
  }
});

it('credits one project workday across simultaneous projects and settles week one on day seven', () => {
  useGameStore.setState({ employees: [specialist], projects: [
    { ...project, maxProgress: 100 }, { ...project, id: 'b', maxProgress: 100, team: ['founder'] },
  ] });
  expect(game().dailyChallenge?.goalType).toBe('project_days');
  expect(game().weeklyChallenge).toMatchObject({ goalType: 'project_days', target: 4 });
  for (let day = 1; day <= 7; day++) {
    game().advanceDay();
    if (day < 7) expect(game().weeklyChallengeProgress.project_days).toBe(day);
  }
  expect(game().totalWeeklyChallengesCompleted).toBe(1);
  expect(game().weeklyChallengeProgress).toEqual({});
});

it('schedules deadlines within the window and avoids exhausted research, unaffordable hires and implausible shipment goals', () => {
  useGameStore.setState({ money: 0 });
  expect(generateWeeklyChallenge(1, game())).toMatchObject({ goalType: 'complete_contracts', target: 1 });
  expect(generateDailyChallenge(1, game())).toMatchObject({ goalType: 'contract_days', target: 1 });
  useGameStore.setState({ employees: [specialist] });
  game().acceptContract('contract-1');
  for (let seed = 1; seed <= 30; seed++) {
    const daily = generateDailyChallenge(seed, game());
    expect(['contract_days', 'reach_morale']).toContain(daily?.goalType);
    expect(daily?.rewardMoney).toBeLessThanOrEqual(125);
  }
  expect(generateWeeklyChallenge(1, game())?.goalType).not.toBe('complete_contracts');
});

it('requires new workstations for Dev Den and twenty campus slots for Tech Campus', () => {
  expect(isAchievementUnlocked('room-dev-pit', game())).toBe(false);
  const campus = officeLayouts.find(l => l.id === 'campus')!;
  const installed = campus.slots.slice(0, 20).map(slot => ({
    slotId: slot.id, upgradeId: 'dev_workstations', level: 1,
  }));
  for (const count of [8, 19, 20]) {
    const state = { ...game(), office: { ...game().office, size: campus.id, installedUpgrades: installed.slice(0, count) } };
    expect(isAchievementUnlocked('room-dev-pit', state)).toBe(true);
    expect(isAchievementUnlocked('campus-full', state)).toBe(count === 20);
  }
});

it('rotates twelve distinct briefs per category, keeps signed work and refreshes idle offers', () => {
  for (const stream of [0, 1, 2, 3]) {
    let board = getInitialContracts();
    const names = new Set<string>();
    for (let count = 1; count <= 12; count++) {
      board = refreshContracts(board.map(c => c.stream === stream && c.status === 'available'
        ? { ...c, status: 'completed' } : c), count, count);
      const offers = board.filter(c => c.status === 'available');
      expect(offers).toHaveLength(4);
      names.add(offers.find(c => c.stream === stream)!.title);
      if (count === 3) expect(offers.every(c => c.offeredAtDelivery === 3)).toBe(true);
      expect(refreshContracts(board, count + 1, count)).toEqual(board);
    }
    expect(names.size).toBe(12);
  }
  const signed = { ...getInitialContracts()[1], status: 'active' as const, progress: 4 };
  expect(refreshContracts([signed], 280, 11)).toContainEqual(signed);
});
