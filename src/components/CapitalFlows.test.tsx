import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { generateRandomEmployee } from '../data/recruiting';
import { useGameStore as store } from '../store/gameStore';
import { roadshowDays } from '../store/investors';
import EventModal from './EventModal';
import InvestorMeeting from './InvestorMeeting';
import MarketView from './MarketView';
import MilestonesPanel from './MilestonesPanel';

let host: HTMLDivElement;
let root: Root;
const game = store.getState;
function click(label: string) {
  const target = [...host.querySelectorAll('button')].find(b => b.textContent?.includes(label));
  if (!target) throw new Error('Missing button ' + label);
  act(() => target.click());
}
function campus() {
  const employees = Array.from({length: 25}, () => generateRandomEmployee());
  const shippedProducts = Array.from({length: 8}, (_, i) => ({
    id: String(i), name: 'Line ' + i, type: 'type-' + i, dailyRevenue: 3000, unlockedAt: '2026-01-01',
  }));
  store.setState({
    totalRevenueEver: 72_000_000, companyPhase: 'unicorn', employees,
    totalProjectsCompleted: shippedProducts.length, shippedProducts, daysPlayed: 800,
    office: { ...game().office, size: 'campus', level: 8 },
  });
}
beforeEach(() => {
  localStorage.clear();
  game().initializeGame('Valley Company');
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable:true, value() { this.setAttribute('open',''); } });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable:true, value() { this.removeAttribute('open'); } });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });

it('explains the next funding target and the separate debt-free listing path', () => {
  act(() => root.render(<MarketView navigate={vi.fn()} />));
  expect(host.textContent).toContain('ship 1 more product');
  expect(host.textContent).toContain('$72M lifetime revenue');
  expect(host.textContent).not.toContain('Start roadshow');
  act(() => store.setState({ fundingRound: 'seed', totalProjectsCompleted: 10, debt: 1 }));
  expect(host.textContent).toContain('launch 2 new product types');
  expect(host.textContent).toContain('hire 2 more employees');
  expect(host.textContent).toContain('clear outstanding debt');
});

it('lists only after approving both the roadshow and final terms', () => {
  campus();
  act(() => root.render(<MarketView navigate={vi.fn()} />));
  click('Start roadshow');
  click('Keep private');
  expect(game().funding.roadshowEnds).toBeUndefined();
  click('Start roadshow');
  click('Confirm roadshow');
  expect(host.textContent).toContain('14 days left');
  expect(game().fundingRound).toBe('none');
  act(() => store.setState({daysPlayed: game().daysPlayed + roadshowDays}));
  click('List shares');
  expect(host.textContent).toContain('76.5%');
  click('Confirm listing');
  expect(game().fundingRound).toBe('ipo');
  expect(host.textContent).toContain('Your company went public');
  expect(host.textContent).not.toContain('Review acquisition');
});

it('quotes a buyout, permits backing out and requires a second confirmation', () => {
  campus();
  act(() => root.render(<><MarketView navigate={vi.fn()} /><EventModal /></>));
  click('Review acquisition');
  click('Sell to OmniCorp');
  expect(game().fundingRound).toBe('none');
  click('Go back');
  click('Sell to OmniCorp');
  click('Confirm sale');
  expect(game().fundingRound).toBe('acquired');
  expect(host.textContent).toContain('0.0% founder stake');
  expect(host.textContent).toContain('OmniCorp acquired the studio');
  expect(host.querySelector('dialog')).toBeNull();
});

it('confirms New Game+ and allows switching back from the milestones panel', () => {
  campus();
  act(() => root.render(<MilestonesPanel />));
  expect(host.textContent).toContain('Lifetime sales & contracts');
  click('Start New Game+');
  click('Keep playing');
  expect(game().office.size).toBe('campus');
  click('Start New Game+');
  click('Confirm New Game+');
  expect(game().office.size).toBe('hacker_den');
  click('Restore previous run');
  click('Switch runs');
  expect(game().office.size).toBe('campus');
  expect(game().companyName).toBe('Valley Company');
});

it('supports pausing from the meeting and resuming on The Valley without another popup', () => {
  const offer = { round: 'seed' as const, investor: 0, cash: 50000, equity: 10 };
  store.setState({ funding: { ...game().funding, offer }, meetingOpen: true });
  act(() => root.render(<InvestorMeeting />));
  click('Pause offers');
  expect(game().meetingOpen).toBe(false);
  expect(game().funding.offer).toBeNull();
  act(() => root.render(<MarketView navigate={vi.fn()} />));
  expect(host.textContent).toContain('Your terms are on hold');
  click('Resume offers');
  expect(game().meetingOpen).toBe(false);
  expect(host.textContent).toContain('Review $50,000 offer');
  click('Pause offers');
  expect(game().funding.suspended).toBe(true);
  expect(host.textContent).not.toContain('Review $50,000 offer');
});

it('offers live float options, plays the opening bell, skips and replays without crediting a second IPO', () => {
  campus();
  act(()=>root.render(<MarketView navigate={vi.fn()}/>));
  click('Use our finance team');
  click('Deliver 6 contracts');
  click('Hold a 40% margin');
  expect(host.textContent).toContain('0/6 new contracts');
  click('Start roadshow');
  click('Confirm roadshow');
  click('10%');
  expect(game().funding.float).toBe(10);
  expect(host.textContent).toContain('81.0% retained');
  act(()=>store.setState({daysPlayed:game().daysPlayed+roadshowDays}));
  click('List shares');
  click('Confirm listing');
  const {money,legacyPoints}=game();
  expect(host.querySelector('dialog[open]')?.textContent).toContain('Startup Garage');
  click('Skip film');
  expect(host.querySelector('dialog[open]')?.textContent).toContain('Founder achievement');
  click('Return to The Valley');
  expect(host.querySelector('dialog[open]')).toBeNull();
  act(()=>game().togglePause());
  click('Replay opening bell');
  expect(game().isPaused).toBe(true);
  click('Skip film');
  click('Return to The Valley');
  expect(game().isPaused).toBe(false);
  expect(game().money).toBe(money);
  expect(game().legacyPoints).toBe(legacyPoints);
  expect(game().funding.deals).toHaveLength(1);
});

it('replays older public saves without inventing a listing history or changing funds', () => {
  campus();
  const {money,funding}=game();
  store.setState({fundingRound:'ipo',funding:{...funding,
    exit:{kind:'ipo',value:26_280_000,day:780,bonus:100,founderValue:20_104_200,debtPaid:0}}});
  act(()=>root.render(<MarketView navigate={vi.fn()}/>));
  click('Replay opening bell');
  click('Skip film');
  const summary=host.querySelector('dialog[open]')?.textContent;
  expect(summary).toContain('$26,280,000');
  expect(summary).not.toContain('Team at listing');
  click('Return to The Valley');
  expect(game().isPaused).toBe(true);
  expect(game().money).toBe(money);
});
