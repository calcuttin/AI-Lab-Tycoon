import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { choiceIssue, gameEvents, type EventDecision } from '../data/events';
import { officeOrder } from '../data/officeLayouts';
import { projectTypes } from '../data/projectTypes';
import { valleyIncidents } from '../data/valleyIncidents';
import { generateRandomEmployee } from '../data/recruiting';
import { generateDailyChallenge, generateWeeklyChallenge } from '../data/challenges';
import { pickRandomEvent, updateChallengesForDay, updateResearchForDay, useGameStore as store } from './gameStore';

const state = store.getState;
const event = (id: string) => gameEvents.find(e => e.id === id)!;
beforeEach(() => {
  localStorage.clear();
  state().initializeGame();
  vi.spyOn(Math, 'random').mockReturnValue(.99);
});
afterEach(() => vi.restoreAllMocks());

it('gives every incident and response a stable ID, an outcome and a viable choice on an empty budget', () => {
  expect(new Set(gameEvents.map(e => e.id)).size).toBe(gameEvents.length);
  for (const e of valleyIncidents) {
    expect(e.probability).toBeGreaterThan(0);
    expect(e.choices.length).toBeGreaterThanOrEqual(2);
    expect(new Set(e.choices.map(c => c.id)).size).toBe(e.choices.length);
    expect(e.choices.every(c => c.outcome && c.label && Object.keys(c.effects).length)).toBe(true);
    expect(e.choices.some(c => !choiceIssue(c.effects, 0, 0, 1)), e.title).toBe(true);
    const parent = e.follows;
    if (parent) expect(event(parent.eventId).choices.some(c => c.id === parent.choiceId)).toBe(true);
  }
});

it.each(officeOrder)('keeps %s stocked after every one-off story has run', size => {
  const log: EventDecision[] = [];
  const company = { ...state(), office: { size }, employees: [{}], eventLog: log };
  const seen = gameEvents.map(e => e.id);
  const exclusive = valleyIncidents.filter(e => e.triggerCondition?.(company) &&
    officeOrder.every(other => other === size || !e.triggerCondition?.({ ...company, office: { size: other } })));
  expect(exclusive.length).toBeGreaterThanOrEqual(4);
  // Worst-case dice: never roll an incident naturally and always pick the same weight.
  for (let i = 1; i <= 40; i++) {
    company.daysPlayed = i * 26;
    const next = pickRandomEvent(null, seen, gameEvents, company, () => .999).event!;
    expect(next.repeatable).toBe(true);
    expect(next.triggerCondition?.(company)).toBe(true);
    expect(log.slice(0, 4).some(e => e.eventId === next.id)).toBe(false);
    log.unshift({ eventId: next.id, choiceId: next.choices[0].id, day: company.daysPlayed });
  }
});

it('restores an unanswered choice, blocks double charges and follows the choice across a move', () => {
  store.setState({ daysPlayed: 9, isPaused: false, money: 100 });
  state().triggerEvent(event('curbside-beta'));
  state().handleEventChoice('curbside-beta', 'bins');
  expect(state().money).toBe(100);
  expect(state().activeEvent?.id).toBe('curbside-beta');
  state().advanceDay();
  expect(state().daysPlayed).toBe(9);
  store.setState({ money: 10000 });
  state().saveGame();
  state().initializeGame();
  expect(state().loadGame()).toBe(true);
  expect(state().activeEvent).toBe(event('curbside-beta'));
  state().handleEventChoice('curbside-beta', 'bins');
  state().handleEventChoice('curbside-beta', 'bins');
  expect(state().loadGame()).toBe(true);
  expect(state().activeEvent).toBeNull();
  expect(state().money).toBe(9760);
  expect(state().eventLog).toEqual([{ eventId: 'curbside-beta', choiceId: 'bins', day: 9 }]);
  state().upgradeOfficeSize();
  const roll = () => pickRandomEvent(null, state().eventHistory, gameEvents, state(), () => 0).event;
  store.setState({ daysPlayed: 17 });
  expect(roll()).toBeNull();
  store.setState({ daysPlayed: 18 });
  expect(roll()?.id).toBe('county-pilot');
  store.setState({ eventLog: [{ ...state().eventLog[0], choiceId: 'data' }] });
  expect(roll()?.id).not.toBe('county-pilot');
  state().initializeGame();
  expect(state().eventLog).toEqual([]);
});

it('runs a full year of decisions without blocking, repeating a one-off, or losing a month', () => {
  vi.mocked(Math.random).mockReturnValue(.01);
  state().setGameSpeed(4);
  let reports = 0;
  const decisions: string[] = [];
  for (let day = 1; day <= 366; day++) {
    state().advanceDay();
    expect(state().daysPlayed).toBe(day);
    const current = state().activeEvent;
    if (current) {
      expect(state().monthlyReport).toBeNull();
      expect(state().activeStoryMilestone).toBeNull();
      if (!current.repeatable) expect(decisions).not.toContain(current.id);
      const previous = state().eventLog[0];
      if (previous) expect(day - previous.day).toBeGreaterThanOrEqual(9);
      const response = current.choices.find(c => !choiceIssue(c.effects, state().money, state().researchPoints, 0))!;
      state().handleEventChoice(current.id, response.id);
      decisions.push(current.id);
    }
    while (state().activeStoryMilestone) state().dismissStoryMilestone();
    if (state().monthlyReport) {
      reports++;
      state().dismissMonthlyReport();
    }
  }
  expect(reports).toBe(12);
  expect(decisions.length).toBeGreaterThan(30);
  expect(state().eventLog).toHaveLength(24);
  expect(state().loadGame()).toBe(true);
  expect(state().monthlyReport).toBeNull();
  expect(state().eventLog).toHaveLength(24);
});

it('rejects unaffordable incidents, invalid saved IDs and stale decision records', () => {
  store.setState({ money: 0, researchPoints: 0 });
  expect(pickRandomEvent(null, [], [event('server-crash')], {
    ...state(), researchNodes: [{ completed: true }, { completed: true }],
  }, () => 0).event).toBeNull();
  localStorage.setItem('aiLabTycoonSave', JSON.stringify({
    currentDate: '2025-01-02', money: 0, reputation: 0, researchPoints: 0, daysPlayed: 0,
    activeEventId: 'removed',
    eventLog: [null, { day: 9999, eventId: 'curbside-beta', choiceId: 'bins' }, { day: 0, eventId: 'removed' }],
  }));
  expect(state().loadGame()).toBe(true);
  expect(state().eventLog).toEqual([]);
  expect(state().activeEvent).toBeNull();
});

it('requires a researcher and applies saved points and fractional lab upgrades without skipping completion', () => {
  const start = () => state().startResearch('transformer-basics');
  start();
  expect(state().money).toBe(100000);
  state().addEmployee(generateRandomEmployee([], 'researcher'));
  store.setState({ researchPoints: 30 });
  start();
  start();
  expect(state().money).toBe(95000);
  const result = updateResearchForDay(state(), { researchBonus: .25 });
  expect(result.researchNodes[0].progress).toBe(2.25);
  for (let i = 0; i < 4; i++) state().boostResearch('transformer-basics');
  expect(state().loadGame()).toBe(true);
  expect(state().researchPoints).toBe(2);
  expect(state().researchNodes[0]).toMatchObject({ progress: 29, completed: false });
  state().setGameSpeed(1);
  state().advanceDay();
  expect(state().unlockedTechnologies).toContain('transformer-basics');
  expect(state().researchNodes.find(n => n.id === 'efficient-training')?.unlocked).toBe(true);
  expect(state().unlockedProjectTypes).toContain('voice-ai');
});

it('repairs old research saves and makes every product reachable through daily unlocks', () => {
  store.setState({ employees: [generateRandomEmployee([], 'researcher')], unlockedTechnologies: ['transformer-basics'],
    researchNodes: state().researchNodes.map(n => n.id === 'transformer-basics' ? { ...n, completed: true } : n) });
  state().saveGame();
  expect(state().loadGame()).toBe(true);
  expect(state().researchNodes.find(n => n.id === 'efficient-training')?.unlocked).toBe(true);
  for (let i = 0; i < state().researchNodes.length; i++) {
    const nodes = state().researchNodes.map(n => n.unlocked && !n.completed ? { ...n, progress: n.timeRequired - 1 } : n);
    const result = updateResearchForDay({ ...state(), researchNodes: nodes }, { researchBonus: 0 });
    store.setState({ researchNodes: result.researchNodes, unlockedTechnologies: [...state().unlockedTechnologies, ...result.newlyCompletedResearch] });
  }
  expect(state().researchNodes.every(n => n.completed)).toBe(true);
  for (const type of projectTypes) expect(type.requiredTech.every(t => state().unlockedTechnologies.includes(t)), type.id).toBe(true);
});

it('rotates missed dailies and counts the final day and actual lab progress correctly', () => {
  const weekly = { ...generateWeeklyChallenge(0), goalType: 'complete_projects' as const, target: 5 };
  const input = {
    daysPlayed: 6, dailyChallenge: generateDailyChallenge(6), weeklyChallenge: weekly,
    dailyChallengeProgress: {}, weeklyChallengeProgress: { complete_projects: 4 },
    completedProjects: 1, totalRevenue: 0, avgMorale: 0, completedResearch: 0,
  };
  expect(updateChallengesForDay(input)).toMatchObject({ weeklyCompleted: true, weeklyChallengeProgress: {},
    dailyChallenge: generateDailyChallenge(7), dailyChallengeProgress: {} });
  const research = { ...input.dailyChallenge, goalType: 'complete_research' as const, target: 1 };
  expect(updateChallengesForDay({ ...input, dailyChallenge: research, madeResearchProgress: true }).dailyCompleted).toBe(true);
});

it('keeps the days after a funding decision clear, even when an event is overdue', () => {
  store.setState({ daysPlayed: 20, totalProjectsCompleted: 1, isPaused: false });
  state().advanceDay();
  state().dismissStoryMilestone();
  expect(state().meetingOpen).toBe(true);
  state().resolveOffer(true);
  expect(state().loadGame()).toBe(true);
  for (let i = 0; i < 4; i++) {
    state().advanceDay();
    expect(state().activeEvent).toBeNull();
  }
  state().advanceDay();
  expect(state().activeEvent).not.toBeNull();
});

it('spaces repeated Campus interruptions and rotates through distinct incidents despite worst-case weights', () => {
  const log: EventDecision[] = [];
  const company = { ...state(), office:{size:'campus'}, employees:[{}], eventLog:log };
  const seen = gameEvents.map(e=>e.id);
  const draw = (day:number) => pickRandomEvent(null,seen,gameEvents,{...company,daysPlayed:day},()=>0).event;
  for(let i=1;i<=40;i++){
    const next = draw(i*26)!;
    expect(log.slice(0,16).some(e=>e.eventId===next.id)).toBe(false);
    log.unshift({eventId:next.id,choiceId:next.choices[0].id,day:i*26});
    expect(draw(i*26+18)).toBeNull();
  }
  const callback = pickRandomEvent(null, [], gameEvents, {...company, daysPlayed:100,
    eventLog:[{eventId:'campus-bird', choiceId:'fund', day:91}]},()=>0);
  expect(callback.event?.id).toBe('warbler-paper');
});

it('retains a public museum beyond the decision feed, follows it up and blocks a second opening', () => {
  store.setState({office:{...state().office,size:'campus'},employees:[generateRandomEmployee()],daysPlayed:2000});
  state().triggerEvent(event('campus-museum'));
  state().handleEventChoice('campus-museum','open');
  const cash=state().money;
  expect(pickRandomEvent(null,state().eventHistory,gameEvents,{...state(),daysPlayed:2026},()=>0).event?.id).toBe('museum-class');
  store.setState({eventLog:[],daysPlayed:2550});
  state().saveGame();
  state().initializeGame();
  expect(state().loadGame()).toBe(true);
  expect(state().companyHistory).toEqual([{eventId:'campus-museum',choiceId:'open',day:2000}]);
  state().triggerEvent(event('campus-museum'));
  expect(state().activeEvent).toBeNull();
  expect(state().money).toBe(cash);
  expect(pickRandomEvent(null,state().eventHistory,[event('campus-museum')],state(),()=>0).event).toBeNull();
});

it('prioritizes the campus arrival celebration and retires it for older leases', () => {
  const s={...state(),office:{size:'campus'},leaseStart:1820,daysPlayed:1839};
  expect(pickRandomEvent(null,[],gameEvents,s,()=>0).event?.id).toBe('campus-launch');
  expect(event('campus-launch').triggerCondition?.({...s,daysPlayed:1866})).toBe(false);
  expect(event('campus-bell').triggerCondition?.({...s,fundingRound:'ipo'})).toBe(false);
});
