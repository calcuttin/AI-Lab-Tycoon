import { moveEstablishedCompany } from '../testing/lease';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { captureHotState } from './hotState';
import { calculateDailyFinance, isAchievementUnlocked, useGameStore, type Employee, type Project } from './gameStore';
import { compete, labShare, launchIncome, nextRival, reviewLaunch, rivalHeadline } from './valley';
import { founderLegacy, incomingOffer, initialFunding, leverage, negotiate, ownership, rounds } from './investors';
import { officeLayouts } from '../data/officeLayouts';

const state = useGameStore.getState;
const worker: Employee = {
  id: 'dev', name: 'Alex', role: 'engineer', salary: 3000, morale: 95, traits: [],
  skills: { development: 5, research: 2, creativity: 3, management: 3 },
};
const demo: Project = {
  id: 'a', name: 'Helpline', type: 'chatbot-basic', team: ['dev'], quality: 4,
  maxProgress: 1, progress: 0, complexity: 'simple', marketAppeal: 3, workdays: 15,
};
function launch() {
  useGameStore.setState({ employees: [worker], projects: [demo], isPaused: false });
  state().advanceDay();
  state().dismissStoryMilestone();
  return state().shippedProducts[0];
}
beforeEach(() => {
  localStorage.clear();
  state().initializeGame();
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
});
afterEach(() => vi.restoreAllMocks());

describe('rivals and reviews', () => {
  it('scores each rival on their own criterion and repeats the tour', () => {
    const good = { ...demo, team: ['dev', 'artist'] };
    const poor = { ...demo, quality: 1, workdays: 16 };
    expect([0,1,2,3,4,5].map(nextRival)).toEqual(['cortex','nexus','collective','ethos','omnicorp','cortex']);
    for (let i = 0; i < 5; i++) {
      expect(reviewLaunch(good, 2, 1200, i).won).toBe(true);
      expect(reviewLaunch(poor, 2, 1199, i).won).toBe(false);
    }
    expect(reviewLaunch({ ...demo, type: 'code-assistant' }, 2, 500, 1).reviews[0].text)
      .not.toBe(reviewLaunch(demo, 2, 500, 1).reviews[0].text);
  });

  it('caps the transfer at the rival’s remaining audience', () => {
    const opponent = { ...state().competitors[0], marketShare: 0.75 };
    const result = compete([opponent], reviewLaunch(demo, 2, 1000, 0));
    expect(result.reception.shareGain).toBeCloseTo(0.25);
    expect(result.companies[0].marketShare).toBeCloseTo(0.5);
    expect(opponent.marketShare).toBe(0.75);
  });

  it('handles two simultaneous releases and counts actual workdays', () => {
    useGameStore.setState({
      employees: [worker, { ...worker, id: 'two' }], isPaused: false,
      projects: [demo, { ...demo, id: 'b', team: ['two'] }],
    });
    state().advanceDay();
    const [a,b] = state().shippedProducts.map(p => p.reception!);
    expect(a).toMatchObject({ rival: 'cortex', won: true });
    expect(b).toMatchObject({ rival: 'nexus', won: false, result: '16 workdays' });
    expect(labShare(state().competitors)).toBeCloseTo(a.shareGain + b.shareGain);
    expect(state().competitorNews[0].headline).toContain('Mira Vale');
  });

  it('charges once for a patch, preserves the launch and pays its benefit after reloading', () => {
    const product = launch();
    const before = state().money;
    const passive = () => calculateDailyFinance(state(), state().currentDate, 0).passiveIncome;
    const income = passive();
    state().respondToReviews(product.id, 'patch');
    state().respondToReviews(product.id, 'community');
    expect(state().loadGame()).toBe(true);
    expect(state().money).toBe(before - 1200);
    expect(state().shippedProducts[0].reception).toEqual({ ...product.reception, response: 'patch' });
    expect(passive()).toBe(income + 40);
  });

  it('keeps the free Q&A available when a patch is unaffordable', () => {
    const product = launch();
    useGameStore.setState({ money: 0 });
    const rep = state().reputation;
    state().respondToReviews(product.id, 'patch');
    state().respondToReviews(product.id, 'community');
    state().respondToReviews(product.id, 'community');
    expect(state().reputation).toBe(rep + 3);
    expect(launchIncome(state().shippedProducts[0])).toBe(product.dailyRevenue + 10);
    expect(state().money).toBe(0);
  });
});

describe('investment meetings', () => {
  it('waits one day, freezes the clock, allows one counter and signs once across reloads', () => {
    const product = launch();
    expect(state().funding.offer).toBeNull();
    state().advanceDay();
    expect(state().meetingOpen).toBe(true);
    const day = state().daysPlayed;
    state().advanceDay();
    expect(state().daysPlayed).toBe(day);
    const offer = state().funding.offer!;
    expect(leverage(offer, 0, [product]).strong).toBe(true);
    expect(negotiate(offer, 'cash', false)).toMatchObject({ cash: 62500, equity: 14 });
    expect(negotiate(offer, 'equity', false)).toMatchObject({ cash: 40000, equity: 7 });
    state().counterOffer('equity');
    state().counterOffer('cash');
    state().setMeetingOpen(false);
    expect(state().loadGame()).toBe(true);
    expect(state().meetingOpen).toBe(false);
    expect(state().funding.offer).toMatchObject({ round: 'seed', cash: 50000, equity: 7 });
    const cash = state().money;
    state().resolveOffer(true);
    state().resolveOffer(true);
    state().loadGame();
    expect(state().money).toBe(cash + 50000);
    expect(state().funding.deals).toHaveLength(1);
    expect(ownership(state().funding.deals)).toBeCloseTo(83.7);
    expect(state().funding.nextDay).toBe(day + 7);
  });

  it('respects a pass for two weeks and reopens quietly', () => {
    launch();
    state().advanceDay();
    state().resolveOffer(false);
    for (let day = 1; day < 14; day++) state().advanceDay();
    expect(state().funding.offer).toBeNull();
    state().advanceDay();
    expect(state().funding.offer?.round).toBe('seed');
    expect(state().meetingOpen).toBe(false);
  });

  it('gates each round, compounds dilution and ends after Series C', () => {
    const funding = initialFunding();
    const portfolio = {
      totalProjectsCompleted: 30, employees: Array(12).fill(worker),
      shippedProducts: Array.from({length: 6}, (_, i) => ({
        id: String(i), name: 'V1', type: 'product-' + i, dailyRevenue: 200, unlockedAt: '2026-01-02',
      })),
    };
    rounds.forEach(({products, round, staff, lines}, i) => {
      const stage = rounds[i - 1]?.round ?? 'none';
      const traction = { ...portfolio, totalProjectsCompleted: products };
      expect(incomingOffer(funding, stage, 1, { ...traction, totalProjectsCompleted: products - 1 }, Math.random)).toBeNull();
      if (staff) expect(incomingOffer(funding, stage, 1, { ...traction, employees: portfolio.employees.slice(0, staff - 1) }, Math.random)).toBeNull();
      if (lines) expect(incomingOffer(funding, stage, 1, { ...traction, shippedProducts: portfolio.shippedProducts.slice(0, lines - 1) }, Math.random)).toBeNull();
      const offer = incomingOffer(funding, stage, 1, traction, Math.random)!;
      expect(offer.round).toBe(round);
      funding.deals.push({ ...offer, day: 1 });
    });
    expect(incomingOffer(funding, 'series_c', 200, portfolio, Math.random)).toBeNull();
    expect(ownership(funding.deals)).toBeCloseTo(90 * 0.9 * 0.85 * 0.82 * 0.8);
    expect(founderLegacy(100000, funding.deals)).toBe(4);
    useGameStore.setState({ funding, companyPhase: 'scale', totalRevenueEver: 100000, legacyPoints: 0 });
    expect(state().prestigeReset()).toBe(true);
    state().loadGame();
    expect(state().legacyPoints).toBe(6);
    expect(state().funding).toEqual(initialFunding());
  });
});

it('loads older companies without assigning imaginary reviews or deals', () => {
  // Model the old format directly so new save fields cannot leak into this fixture.
  const product = { id: 'legacy', name: 'Helpline', dailyRevenue: 120, unlockedAt: '2025-01-01' };
  localStorage.setItem('aiLabTycoonSave', JSON.stringify({
    currentDate: '2025-01-02', money: 100000, reputation: 0, researchPoints: 0,
    shippedProducts: [product],
  }));
  expect(state().loadGame()).toBe(true);
  state().respondToReviews(product.id, 'community');
  expect(state().shippedProducts[0]).toEqual(product);
  expect(state().money).toBe(100000);
  expect(launchIncome(state().shippedProducts[0])).toBe(product.dailyRevenue);
  expect(state().funding).toEqual(initialFunding());
});

it('moves through all offices, retaining installed furniture and enforcing relocation costs', () => {
  const upgrades = state().office.installedUpgrades.map(u => u.upgradeId);
  for (const layout of officeLayouts.slice(1)) {
    const before = state().office;
    useGameStore.setState({ money: layout.upgradeCost - 1 });
    moveEstablishedCompany();
    expect(state().office).toBe(before);
    useGameStore.setState({ money: layout.upgradeCost + 5 });
    moveEstablishedCompany();
    state().loadGame();
    expect(state().money).toBe(5);
    expect(state().office).toMatchObject({ size: layout.id, rent: layout.baseRent });
    expect(state().office.installedUpgrades.map(u => u.upgradeId)).toEqual(upgrades);
  }
  moveEstablishedCompany();
  expect(state().office.size).toBe('campus');
});

it('requires five distinct wins before awarding Valley Champion', () => {
  const product = launch();
  const shippedProducts = [0,1,2,3,0].map(i => ({
    ...product, reception: reviewLaunch({ ...demo, team: ['dev', 'two'] }, 2, 1200, i),
  }));
  const won = () => isAchievementUnlocked('valley-champion', { ...state(), shippedProducts });
  expect(won()).toBe(false);
  shippedProducts.push({ ...product, reception: reviewLaunch(demo, 2, 1200, 4) });
  expect(won()).toBe(true);
});

it('carries live data but no stale actions across a development refresh before saving', () => {
  const product = launch();
  state().advanceDay();
  state().counterOffer('cash');
  moveEstablishedCompany();
  const session = captureHotState(state());
  expect(session.saveGame).toBeUndefined();
  expect(session.advanceDay).toBeUndefined();
  state().initializeGame();
  useGameStore.setState(session);
  state().saveGame();
  state().initializeGame();
  expect(state().loadGame()).toBe(true);
  expect(state().shippedProducts[0]).toEqual(product);
  expect(state().office.size).toBe('house');
  expect(state().funding.offer?.counter).toBe('cash');
});

it('rotates founder-specific headlines even through a long winning streak', () => {
  for (const company of state().competitors) {
    let recentActivity: string[] = [];
    for (let day = 0; day < 10; day++) {
      const text = rivalHeadline({ ...company, recentActivity }, true);
      expect(recentActivity.slice(0, 3)).not.toContain(text);
      expect(text).toContain(company.name);
      recentActivity = [text, ...recentActivity].slice(0, 5);
    }
  }
});
