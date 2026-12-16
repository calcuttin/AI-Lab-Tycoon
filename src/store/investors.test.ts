import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { gameEvents } from '../data/events';
import { defaultFounder } from '../data/founder';
import { generateRandomEmployee } from '../data/recruiting';
import { useGameStore as store } from './gameStore';
import { saveKey } from './saveSlots';
import { exitTerms, incomingOffer, incubatorOwnership, ownership, prestigePreview, previousRunLabel, roadshowDays } from './investors';

const game = store.getState;
const event = (id: string) => gameEvents.find(e => e.id === id)!;
const acquisition = event('acquisition-offer');

function campus() {
  const employees = Array.from({length: 25}, () => generateRandomEmployee());
  const shippedProducts = Array.from({length: 8}, (_, i) => ({
    id: String(i), name: 'Product ' + i, type: 'type-' + i, dailyRevenue: 3000, unlockedAt: '2026-01-01',
  }));
  store.setState({
    totalRevenueEver: 72_000_000, companyPhase: 'unicorn', employees,
    totalProjectsCompleted: shippedProducts.length, shippedProducts, daysPlayed: 800,
    office: { ...game().office, size: 'campus', level: 8 },
  });
  // Settle the eight launches before measuring cash from a financing decision.
  game().syncStoryMilestones();
  game().dismissStoryMilestone();
}

beforeEach(() => {
  localStorage.clear();
  game().initializeGame('High Tide', defaultFounder);
});
afterEach(() => vi.restoreAllMocks());

it('cannot fund a ten-product demo loop by renaming the same product or upgrading old saves', () => {
  campus();
  for (const type of [undefined, 'chatbot-basic']) {
    const products = Array.from({ length: 10 }, (_, i) => ({ ...game().shippedProducts[0], type, name: 'Label ' + i }));
    const company = { ...game(), totalProjectsCompleted: 10, shippedProducts: products };
    expect(incomingOffer(game().funding, 'none', 81, company, Math.random)?.round).toBe('seed');
    expect(incomingOffer(game().funding, 'seed', 81, company, Math.random)).toBeNull();
  }
});

it('closes the investment event as Seed and dilutes extra advisor shares on the same cap table', () => {
  game().triggerEvent(event('equity-for-couch'));
  game().handleEventChoice('equity-for-couch', 'give-slice');
  expect(game().fundingRound).toBe('none');
  expect(ownership(game().funding.deals)).toBeCloseTo(88.2);
  game().triggerEvent(event('vc-funding'));
  game().handleEventChoice('vc-funding', 'accept');
  expect(game().loadGame()).toBe(true);
  expect(game().money).toBe(150000);
  expect(game().fundingRound).toBe('seed');
  expect(ownership(game().funding.deals)).toBeCloseTo(79.38);
  expect(incubatorOwnership(game().funding.deals)).toBeCloseTo(10.62);
  game().triggerEvent(event('vc-funding'));
  expect(game().activeEvent).toBeNull();
  expect(game().funding.deals).toHaveLength(2);
});

it('models a board seat as extra dilution and a longer approval process only after funding', () => {
  const board = event('board-seat');
  store.setState({ office: { ...game().office, size: 'small' }, money: 150000 });
  game().triggerEvent(board);
  expect(game().activeEvent).toBeNull();
  const offer = { round: 'seed' as const, investor: 0, cash: 50000, equity: 10 };
  store.setState({ funding: { ...game().funding, offer } });
  game().resolveOffer(true);
  game().triggerEvent(board);
  game().handleEventChoice(board.id, 'accept');
  expect(game().money).toBe(275000);
  expect(game().fundingRound).toBe('seed');
  expect(ownership(game().funding.deals)).toBeCloseTo(78.57);
  expect(exitTerms(game()).tourLength).toBe(roadshowDays + 7);
});

it('a bootstrapped company can list after a saved roadshow with live valuation and eligibility checks', () => {
  expect(game().takeCompanyPublic()).toBe(false);
  campus();
  store.setState({ totalRevenueEver: 71_999_999 });
  expect(game().takeCompanyPublic()).toBe(false);
  store.setState({ totalRevenueEver: 72_000_000, debt: 100 });
  expect(game().takeCompanyPublic()).toBe(false);
  game().repayDebt();
  expect(game().takeCompanyPublic()).toBe(true);
  const { funding, money, daysPlayed, shippedProducts } = game();
  expect(funding.roadshowEnds).toBe(daysPlayed + roadshowDays);
  expect(incomingOffer(funding, 'none', daysPlayed + 20, game(), Math.random)).toBeNull();
  expect(game().takeCompanyPublic()).toBe(false);
  game().initializeGame();
  expect(game().loadGame()).toBe(true);
  store.setState({ daysPlayed: daysPlayed + roadshowDays, shippedProducts: shippedProducts.slice(1) });
  expect(game().takeCompanyPublic()).toBe(false);
  store.setState({ shippedProducts });
  const terms = exitTerms(game());
  expect(game().takeCompanyPublic()).toBe(true);
  expect(game().money).toBe(money + terms.cash);
  expect(ownership(game().funding.deals)).toBeCloseTo(76.5);
  expect(game().legacyPoints).toBe(100);
  expect(game().fundingRound).toBe('ipo');
  expect(game().takeCompanyPublic()).toBe(false);
  expect(acquisition.triggerCondition!(game())).toBe(false);
  expect(game().loadGame()).toBe(true);
  expect(game().funding.exit?.kind).toBe('ipo');
  expect(incomingOffer(game().funding, game().fundingRound, 1000, game(), Math.random)).toBeNull();
});

it('honors an older roadshow in progress and applies new terms if the founder cancels', () => {
  campus();
  store.setState({totalRevenueEver:48_000_000, funding:{...game().funding,roadshowEnds:810}});
  game().saveGame();
  game().initializeGame();
  expect(game().loadGame()).toBe(true);
  expect(exitTerms(game()).canList).toBe(false);
  store.setState({daysPlayed:810});
  expect(exitTerms(game()).canList).toBe(true);
  game().cancelRoadshow();
  expect(game().takeCompanyPublic()).toBe(false);
});

it('allows a company to shelve the roadshow and seek investment again', () => {
  campus();
  expect(game().takeCompanyPublic()).toBe(true);
  game().cancelRoadshow();
  expect(game().loadGame()).toBe(true);
  expect(game().funding.roadshowEnds).toBeUndefined();
  expect(incomingOffer(game().funding, 'none', 801, game(), Math.random)?.round).toBe('seed');
});

it('reserves a counterbid, services debt and pays shareholders once while the company keeps running', () => {
  game().triggerEvent(acquisition);
  expect(game().activeEvent).toBeNull();
  campus();
  const { money, daysPlayed, employees } = game();
  game().triggerEvent(acquisition);
  game().handleEventChoice(acquisition.id, 'counter');
  expect(acquisition.triggerCondition!(game())).toBe(false);
  store.setState({ daysPlayed: daysPlayed + 14, debt: 10000 });
  expect(acquisition.triggerCondition!(game())).toBe(true);
  const terms = exitTerms(game());
  expect(terms.bid).toBe(Math.floor((terms.operations + money) * 1.25));
  expect(terms.proceeds).toBe(Math.floor((terms.bid - 10000) * 0.9));
  game().triggerEvent(acquisition);
  game().handleEventChoice(acquisition.id, 'accept');
  game().handleEventChoice(acquisition.id, 'accept');
  expect(game().money).toBe(money);
  expect(game().debt).toBe(0);
  expect(game().funding.exit?.founderValue).toBe(terms.proceeds);
  expect(ownership(game().funding.deals)).toBe(0);
  expect(game().funding.deals).toHaveLength(1);
  expect(game().legacyPoints).toBe(Math.floor(terms.proceeds / 10000));
  expect(game().takeCompanyPublic()).toBe(false);
  expect(game().loadGame()).toBe(true);
  expect(game().fundingRound).toBe('acquired');
  expect(game().employees).toHaveLength(employees.length);
  while (game().activeStoryMilestone) game().dismissStoryMilestone();
  game().setGameSpeed(1);
  game().advanceDay();
  expect(game().daysPlayed).toBe(daysPlayed + 15);
});

it('gates New Game+ and swaps full snapshots in both directions without compounding rewards', () => {
  expect(game().prestigeReset()).toBe(false);
  expect(previousRunLabel()).toBeNull();
  campus();
  store.setState({ debt: 2000 });
  expect(game().prestigeReset()).toBe(false);
  game().repayDebt();
  const expected = prestigePreview(game());
  expect(game().prestigeReset()).toBe(true);
  expect(previousRunLabel()).toContain('High Tide');
  expect(game().money).toBe(expected.cash);
  expect(game().money).toBeGreaterThan(110000);
  expect(game().prestigeReset()).toBe(false);
  expect(game().employees).toHaveLength(0);
  game().renameCompany('Low Tide');
  expect(game().loadGame()).toBe(true);
  expect(game().companyName).toBe('Low Tide');
  const before = localStorage.getItem('aiLabTycoonSave');
  expect(game().restorePreviousRun()).toBe(true);
  expect(localStorage.getItem('aiLabTycoonSave')).toBe(before);
  expect(game().companyName).toBe('High Tide');
  expect(game().employees).toHaveLength(25);
  expect(game().office.size).toBe('campus');
  expect(game().prestigeLevel).toBe(0);
  expect(game().restorePreviousRun()).toBe(true);
  expect(game().companyName).toBe('Low Tide');
  expect(game().office.size).toBe('hacker_den');
  expect(game().prestigeLevel).toBe(1);
  expect(game().legacyPoints).toBe(expected.legacy);
  expect(game().isPaused).toBe(true);
});

it('refuses to reset if a recovery copy cannot be saved', () => {
  campus();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage quota'); });
  expect(game().prestigeReset()).toBe(false);
  expect(game().office.size).toBe('campus');
  expect(game().prestigeLevel).toBe(0);
});

it('keeps pitches out of a bootstrapped company through reloads without locking it out of a future IPO', () => {
  store.setState({ totalProjectsCompleted: 1 });
  game().resolveOffer('suspend');
  expect(game().loadGame()).toBe(true);
  expect(game().funding.suspended).toBe(true);
  game().triggerEvent(event('vc-funding'));
  expect(game().activeEvent).toBeNull();
  while (game().activeStoryMilestone) game().dismissStoryMilestone();
  game().setGameSpeed(1);
  game().advanceDay();
  expect(game().funding.offer).toBeNull();
  expect(game().meetingOpen).toBe(false);
  game().resolveOffer('resume');
  game().advanceDay();
  expect(game().meetingOpen).toBe(true);
  game().resolveOffer('suspend');
  expect(game().meetingOpen).toBe(false);
  campus();
  expect(game().takeCompanyPublic()).toBe(true);
  expect(game().funding.heldOffer).toBeUndefined();
});

it('preserves a single counter when paused and an ordinary pass still lasts 14 days', () => {
  const offer = { round: 'seed' as const, investor: 1, cash: 50000, equity: 10 };
  store.setState({ meetingOpen: true, totalProjectsCompleted: 1, funding: { ...game().funding, offer } });
  game().counterOffer('equity');
  const signed = game().funding.offer;
  game().resolveOffer('suspend');
  game().resolveOffer('suspend');
  game().resolveOffer(true);
  expect(game().funding.deals).toHaveLength(0);
  expect(game().loadGame()).toBe(true);
  game().resolveOffer('resume');
  game().counterOffer('cash');
  expect(game().funding.offer).toEqual(signed);
  expect(game().meetingOpen).toBe(false);
  game().resolveOffer(false);
  game().resolveOffer('suspend');
  game().resolveOffer('resume');
  expect(incomingOffer(game().funding, 'none', 13, game(), Math.random)).toBeNull();
  expect(incomingOffer(game().funding, 'none', 14, game(), Math.random)?.round).toBe('seed');
});

it('loads an old pair of saves and keeps writing to the chosen slot after a restart', () => {
  const record = { money: 80000, currentDate: '2025-01-01', daysPlayed: 10, reputation: 0 };
  localStorage.setItem('aiLabTycoonSave', JSON.stringify({ ...record, companyName: 'Primary' }));
  localStorage.setItem('aiLabTycoonPreviousRun', JSON.stringify({ ...record, companyName: 'Second' }));
  expect(game().loadGame()).toBe(true);
  expect(game().companyName).toBe('Primary');
  expect(previousRunLabel()).toBe('Second · Day 11');
  expect(game().restorePreviousRun()).toBe(true);
  expect(saveKey()).toBe('aiLabTycoonPreviousRun');
  game().renameCompany('Second generation');
  game().initializeGame();
  expect(game().loadGame()).toBe(true);
  expect(game().companyName).toBe('Second generation');
  expect(game().restorePreviousRun()).toBe(true);
  expect(game().companyName).toBe('Primary');
  expect(previousRunLabel()).toBe('Second generation · Day 11');
});

it('keeps both companies if the active slot cannot be switched during a restore', () => {
  campus();
  expect(game().prestigeReset()).toBe(true);
  game().renameCompany('Low Tide');
  const write = Storage.prototype.setItem;
  const active = saveKey();
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function(this: Storage, key, value) {
    if (key === 'aiLabTycoonActiveSlot') throw new Error('Interrupted switch');
    write.call(this, key, value);
  });
  expect(game().restorePreviousRun()).toBe(false);
  expect(saveKey()).toBe(active);
  expect(game().companyName).toBe('Low Tide');
  spy.mockRestore();
  expect(game().loadGame()).toBe(true);
  expect(game().companyName).toBe('Low Tide');
  expect(game().restorePreviousRun()).toBe(true);
  expect(game().companyName).toBe('High Tide');
});

it('prices operating profit, cash, debt and new shares once and preserves the actual listing history', () => {
  campus();
  store.setState({money:45_000_000, totalContractsCompleted:91, leaseStart:510});
  const initial=exitTerms(game());
  const salaries=game().employees.reduce((n,e)=>n+e.salary,0);
  expect(initial.annualProfit).toBe(24000*365 - (salaries+game().office.rent)*12);
  const moreCash=exitTerms({...game(),money:46_000_000});
  expect(moreCash.preMoney-initial.preMoney).toBe(1_000_000);
  expect(moreCash.operations).toBe(initial.operations);
  expect(exitTerms({...game(),debt:2500}).preMoney).toBe(initial.preMoney-2500);
  const moreRent=exitTerms({...game(),office:{...game().office,rent:game().office.rent+1000}});
  expect(moreRent.preMoney).toBe(initial.preMoney-18_000);
  expect(game().setFloat(10)).toBe(false);
  expect(game().takeCompanyPublic()).toBe(true);
  for(const equity of [10,15,20] as const) {
    expect(game().setFloat(equity)).toBe(true);
    const t=exitTerms(game());
    expect(t.value).toBe(t.preMoney+t.cash);
    expect(t.cash/t.value*100).toBeCloseTo(equity);
    expect(t.preMoney).toBe(initial.preMoney);
    expect(t.retained).toBeCloseTo(90*(100-equity)/100);
  }
  expect(game().loadGame()).toBe(true);
  expect(game().funding.float).toBe(20);
  store.setState({daysPlayed:814});
  expect(game().takeCompanyPublic()).toBe(true);
  const exit=game().funding.exit!;
  expect(exit.history).toMatchObject({company:'High Tide',employees:25,contracts:91,launches:8,campusDay:510});
  expect(exit.founderValue).toBe(Math.floor(initial.preMoney*.9));
  expect(game().setFloat(10)).toBe(false);
  expect(game().isPaused).toBe(true);
  game().renameCompany('Later Name');
  game().saveGame();
  expect(game().loadGame()).toBe(true);
  expect(game().funding.exit).toEqual(exit);
});

it('locks optional IPO decisions once, tracks new work through reload and prices the live promise', () => {
  campus();
  store.setState({money:90000,totalRevenueEver:51_999_999,totalContractsCompleted:20});
  expect(game().prepareIPO('internal')).toBe(false);
  store.setState({totalRevenueEver:52_000_000});
  expect(game().prepareIPO('external')).toBe(false);
  expect(game().prepareIPO('internal')).toBe(true);
  expect(game().prepareIPO('clients')).toBe(false);
  expect(game().money).toBe(90000);
  store.setState({daysPlayed:859,totalRevenueEver:58_000_000});
  expect(exitTerms(game()).premium).toBe(0);
  expect(game().prepareIPO('clients')).toBe(true);
  expect(game().prepareIPO('research')).toBe(false);
  expect(game().prepareIPO('growth')).toBe(false);
  store.setState({daysPlayed:860,totalRevenueEver:65_000_000,totalContractsCompleted:25});
  expect(exitTerms(game()).premium).toBe(2);
  expect(game().prepareIPO('growth')).toBe(true);
  expect(game().loadGame()).toBe(true);
  expect(exitTerms(game()).progress).toBe(5);
  store.setState({totalContractsCompleted:26,totalRevenueEver:72_000_000});
  expect(exitTerms(game()).premium).toBe(5);
  const products=game().shippedProducts;
  store.setState({shippedProducts:products.map((p,i)=>i?p:{...p, dailyRevenue:p.dailyRevenue+120})});
  expect(exitTerms(game()).premium).toBe(8);
  expect(game().takeCompanyPublic()).toBe(true);
  expect(game().prepareIPO('margin')).toBe(false);
  store.setState({shippedProducts:products});
  expect(exitTerms(game()).premium).toBe(5);
  expect(game().setFloat(20)).toBe(true);
  game().cancelRoadshow();
  expect(exitTerms(game()).equity).toBe(15);
  expect(exitTerms(game()).progress).toBe(6);
});

it('deducts outside audit fees only once and rewards refinements and a profitable pitch', () => {
  campus();
  store.setState({money:400000});
  expect(game().prepareIPO('external')).toBe(true);
  expect(game().prepareIPO('external')).toBe(false);
  expect(game().money).toBe(280000);
  expect(game().prepareIPO('research')).toBe(true);
  expect(game().prepareIPO('margin')).toBe(true);
  expect(exitTerms(game()).premium).toBe(5);
  store.setState({shippedProducts:game().shippedProducts.map((p,i)=>({...p,refinements:i<2?1:0}))});
  expect(exitTerms(game()).premium).toBe(8);
  store.setState({office:{...game().office,rent:900000}});
  expect(exitTerms(game()).premium).toBe(5);
});
