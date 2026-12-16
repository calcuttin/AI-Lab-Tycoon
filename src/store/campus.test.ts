import { beforeEach, expect, it } from 'vitest';
import { contractStaffing } from '../data/contracts';
import { useGameStore as store, type ShippedProduct, type Employee } from './gameStore';
import { readyRollouts, rolloutQuote } from './demand';
import { labSchedule } from './labSchedule';
import { objectiveFor, strategyProgress, studyWork } from './strategy';
import { launchIncome } from './valley';

const game = store.getState;
const release: ShippedProduct = { id: 'a', type: 'chatbot-basic', name: 'Pilot', customers: 120, launchCustomers: 100,
  dailyRevenue: 120, launchDay: 1, unlockedAt: '2024-01-02' };
const staff: Employee = { id: 'lead', name: 'Juno', role: 'researcher', salary: 6000, morale: 95,
  skills: { development: 5, research: 5, creativity: 3, management: 1 }, traits: [] };
beforeEach(() => {
  localStorage.clear();
  game().initializeGame();
  store.setState({ money: 1000000, daysPlayed: 200, totalRevenueEver: 16000000, isPaused: false,
    nextEventDay: 9999, employees: [staff], researchPoints: 16, shippedProducts: [release,
      { ...release, id: 'b', name: 'Beta', rollout: { day: 100, duration: 90, level: 1 } }] });
});

it('rejects invalid batches atomically and applies each selected price and duration only once', () => {
  const ready = readyRollouts(game().shippedProducts, 200, 16000000);
  const quote = rolloutQuote(ready, true);
  for (const ids of [[], ['a','a'], ['a','unknown']]) expect(game().rollOutProducts(ids)).toBe(false);
  expect(game().money).toBe(1000000);
  store.setState({ money: quote.cost - 1 });
  expect(game().rollOutProducts(['a','b'], true)).toBe(false);
  expect(game().shippedProducts[0].rollout).toBeUndefined();
  store.setState({ money: quote.cost, debt: 1 });
  expect(game().rollOutProducts(['a','b'], true)).toBe(false);
  store.setState({ debt: 0 });
  expect(game().rollOutProducts(['a','b'], true)).toBe(true);
  expect(game().loadGame()).toBe(true);
  expect(game().money).toBe(0);
  expect(game().shippedProducts.map(p => p.rollout?.duration)).toEqual([30, 40]);
  expect(game().rollOutProducts(['a','b'], true)).toBe(false);
});

it('keeps a crew together then rotates the next shift in every view after reload', () => {
  store.setState({ employees: [staff, { ...staff, name: 'Ada', id: 'ada' }] });
  expect(game().acceptContract('contract-1')).toBe(true);
  const crew = () => [...labSchedule(game()).crew ?? []];
  for (let i = 0; i < 7; i++) {
    expect(crew()).toEqual(['lead']);
    store.setState({ activeStoryMilestone: null, activeEvent: null, isPaused: false });
    game().advanceDay();
  }
  game().saveGame();
  expect(game().loadGame()).toBe(true);
  expect(crew()).toEqual(['ada']);
  const job = game().contracts.find(c => c.status === 'active')!;
  expect(job.progress).toBe(7);
  expect(contractStaffing(job, game()).assigned[0].id).toBe('ada');
  store.setState({ employees: [staff, { ...staff, id: 'ada', career: { leaveUntil: 220 } }] });
  expect(crew()).toEqual(['lead']);
});

it('reserves real lab time, pauses on leave and permanently improves the chosen product', () => {
  expect(game().startRefinement('a')).toBe(false);
  store.setState({ researchNodes: game().researchNodes.map(n => ({ ...n, completed: true, progress: n.timeRequired })) });
  expect(game().startRefinement('missing')).toBe(false);
  expect(game().startRefinement('b')).toBe(true);
  expect(game().startRefinement('a')).toBe(false);
  expect(game().researchPoints).toBe(8);
  expect(game().loadGame()).toBe(true);
  store.setState({ employees: [{ ...staff, career: { leaveUntil: 225 } }], isPaused: false, activeStoryMilestone: null });
  game().advanceDay();
  expect(game().applied?.progress).toBe(0);
  store.setState({ employees: [staff], applied: { productId: 'b', progress: studyWork - .1 }, activeStoryMilestone: null, isPaused: false });
  expect(labSchedule(game()).assignments.get('applied')?.person.id).toBe('lead');
  game().advanceDay();
  expect(game().applied).toBeNull();
  game().saveGame();
  expect(game().loadGame()).toBe(true);
  const [a, b] = game().shippedProducts;
  expect(a.refinements).toBeUndefined();
  expect(launchIncome(b)).toBe(b.dailyRevenue + 180);
});

it('tracks new work across milestones and reloads without treating a reward as sales', () => {
  expect(game().setStrategy(20, 'lab')).toBe(false);
  expect(game().setStrategy(16, 'lab')).toBe(true);
  store.setState({ totalContractsCompleted: 3, totalRevenueEver: 20000000 });
  expect(strategyProgress(game())?.done).toBe(3);
  expect(objectiveFor(game())?.threshold).toBe(16);
  expect(game().setStrategy(16, 'growth')).toBe(true);
  expect(strategyProgress(game())?.done).toBe(0);
  game().saveGame();
  expect(game().loadGame()).toBe(true);
  store.setState({ employees: Array.from({ length: 6 }, (_, i) => ({ ...staff, id: String(i) })),
    isPaused: false, activeStoryMilestone: null, dailyChallenge: null, weeklyChallenge: null });
  game().advanceDay();
  expect(game().strategy).toEqual({ completed: 16 });
  expect(game().totalRevenueEver).toBe(20000000 + game().revenueThisDay);
  expect(game().money).toBe(1000000 + 125000 + game().revenueThisDay);
  expect(game().setStrategy(16, 'growth')).toBe(false);
  expect(objectiveFor(game())?.threshold).toBe(20);
});

it('rotates applied work between projects and keeps the lead across a reload with coverage on leave', () => {
  const second = { ...staff, id: 'second', skills: { ...staff.skills, research: 4 } };
  store.setState({ employees: [staff, second], founder: null,
    researchNodes: game().researchNodes.map(n => ({ ...n, completed: true, progress: n.timeRequired })) });
  const lead = () => labSchedule(game()).assignments.get('applied')?.person.id;
  expect(game().startRefinement('a')).toBe(true);
  expect(lead()).toBe(staff.id);
  store.setState({ applied: { ...game().applied!, progress: studyWork - .1 } });
  game().advanceDay();
  expect(game().startRefinement('b')).toBe(true);
  expect(lead()).toBe(second.id);
  expect(game().loadGame()).toBe(true);
  expect(lead()).toBe(second.id);
  store.setState({ employees: [staff, { ...second, career: { leaveUntil: 220 } }] });
  expect(lead()).toBe(staff.id);
  store.setState({ employees: [staff, second] });
  expect(lead()).toBe(second.id);
});
