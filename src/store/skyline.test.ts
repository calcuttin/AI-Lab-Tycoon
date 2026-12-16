import { beforeEach, expect, it } from 'vitest';
import { gameEvents } from '../data/events';
import { generateRandomEmployee } from '../data/recruiting';
import { advanceCare } from './employeeCare';
import { useGameStore as store, updateResearchForDay } from './gameStore';
import { lifeOf } from './teamStories';
import { trialOffer } from './researchTrials';

const game = store.getState;
const burnout = gameEvents.find(e => e.id === 'employee-burnout')!;
const study = () => game().researchNodes.find(n => n.id === 'agi-research')!;
beforeEach(() => {
  localStorage.clear();
  game().initializeGame();
  store.setState({ money: 100000, daysPlayed: 711, employees: [generateRandomEmployee([], 'researcher')],
    researchNodes: game().researchNodes.map(n => n.id === 'agi-research' ? { ...n, unlocked: true, progress: 89 } : n) });
});

it.each([
  ['employee-burnout', 'hire-more', 6000, 6000],
  ['talent-war', 'counter-poach', 50000, 8500],
] as const)('adds a real employee and counts the hire once for %s', (eventId, choice, fee, salary) => {
  store.setState({ activeEvent: gameEvents.find(e => e.id === eventId) });
  game().handleEventChoice(eventId, choice);
  game().handleEventChoice(eventId, choice);
  expect(game().loadGame()).toBe(true);
  expect(game().employees).toHaveLength(2);
  expect(game().employees[1]).toMatchObject({ role: 'engineer', salary, life: { joined: 711 } });
  expect(game().dailyChallengeProgress.hire_employees).toBe(1);
  expect(game().weeklyChallengeProgress.hire_employees).toBe(1);
  expect(game().money).toBe(100000 - fee);
});

it('blocks hiring without a seat and sends the two most tired available people on paid leave', () => {
  const employees = Array.from({ length: 10 }, (_, i) => {
    const p = generateRandomEmployee();
    return { ...p, life: { ...lifeOf(p), energy: 100 - 6 * i }, career: i === 9 ? { leaveUntil: 720 } : {} };
  });
  store.setState({ activeEvent: burnout, employees, office: { ...game().office, size: "house", installedUpgrades: [] } });
  game().handleEventChoice(burnout.id, 'hire-more');
  expect(game().activeEvent).toBe(burnout);
  expect(game().money).toBe(100000);
  game().handleEventChoice(burnout.id, 'time-off');
  expect(game().employees.flatMap(p => p.career?.leaveUntil ?? [])).toEqual([714, 714, 720]);
  expect(advanceCare(game().employees, [], [], 714, false).employees.filter(p => p.career?.leaveUntil)).toHaveLength(1);
});

function work(client = false) {
  store.setState({ researchNodes: updateResearchForDay(game(), { researchBonus: 0 }, client).researchNodes });
}

it('offers existing saves a pilot, counts only overlapping work days and credits it once', () => {
  expect(trialOffer(study())).toBe(10);
  game().startTrial(study().id, 'client');
  work();
  expect(study().trial?.remaining).toBe(7);
  const employees = game().employees;
  store.setState({ employees: [], founder: null });
  work(true);
  expect(study().trial?.remaining).toBe(7);
  store.setState({ employees });
  for (let i = 0; i < 6; i++) work(true);
  game().saveGame();
  expect(game().loadGame()).toBe(true);
  expect(study().trial?.remaining).toBe(1);
  const before = study().progress;
  work(true);
  expect(study().progress - before).toBeGreaterThan(28);
  game().saveGame();
  expect(game().loadGame()).toBe(true);
  expect(trialOffer(study())).toBeUndefined();
  game().startTrial(study().id, 'compute');
  expect(game().money).toBe(100000);
  const after = study().progress;
  work(true);
  expect(study().progress - after).toBeLessThan(3);
});

it('can replace a stalled pilot with a single paid run, with no charge on a failed start', () => {
  game().startTrial(study().id, 'client');
  store.setState({ money: 23999 });
  game().startTrial(study().id, 'compute');
  expect(study().trial?.kind).toBe('client');
  store.setState({ money: 48000 });
  game().startTrial(study().id, 'compute');
  game().startTrial(study().id, 'compute');
  expect(game().money).toBe(24000);
  for (let i = 0; i < 10; i++) work();
  expect(study().progress).toBeGreaterThan(109);
  expect(study().trial?.remaining).toBe(0);
});
