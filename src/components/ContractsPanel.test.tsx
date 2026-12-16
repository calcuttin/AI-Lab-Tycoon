import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { defaultFounder } from '../data/founder';
import { useGameStore } from '../store/gameStore';
import ContractsPanel from './ContractsPanel';

const game = useGameStore.getState;
let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  localStorage.clear();
  game().initializeGame('Venture', defaultFounder);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it('explains availability, shows delivery progress, then replaces the brief with a paid receipt', () => {
  act(() => root.render(<ContractsPanel />));
  const card = host.querySelector('article[aria-label="Clean up the order queue"]')!;
  expect(card.textContent).toContain('4 days at the current pace');
  expect(card.textContent).toContain(defaultFounder.name);
  expect(host.querySelectorAll('article button:disabled')).toHaveLength(3);
  act(() => card.querySelector('button')!.click());
  expect(host.textContent).toContain('Finish current job first');
  expect(host.textContent).not.toContain('Insufficient skills');
  act(() => game().togglePause());
  act(() => game().advanceDay());
  expect(host.querySelector('progress')?.value).toBe(1);
  expect(host.textContent).toContain('25% delivered');
  for (let d = 1; d < 4; d++) act(() => game().advanceDay());
  expect(host.textContent).toContain('Paid $6,000');
  expect(host.querySelectorAll('article')).toHaveLength(4);
  expect(host.querySelector('progress')).toBeNull();
});

it('offers a confirmed withdrawal when a client loses its qualified crew', () => {
  game().addEmployee({
    id: 'e', name: 'Eli', role: 'engineer', salary: 6000, morale: 90, traits: [],
    skills: { development: 6, research: 4, creativity: 4, management: 2 },
  });
  expect(game().acceptContract('contract-1')).toBe(true);
  act(() => root.render(<ContractsPanel />));
  act(() => game().removeEmployee('e'));
  expect(host.textContent).toContain('At risk');
  const button = (label: string) => [...host.querySelectorAll('button')].find(b => b.textContent === label)!;
  act(() => button('Withdraw from job').click());
  expect(game().contracts.some(c => c.status === 'active')).toBe(true);
  act(() => button('Withdraw without payment').click());
  expect(host.textContent).toContain('Closed without payment');
  expect(game().totalContractsCompleted).toBe(0);
  expect(button('Accept contract').disabled).toBe(false);
});

it.each([null, { goalType: 'complete_contracts', target: 3 }])(
  'helps a legacy company with no money, staff or founder recover from a stale challenge %j', weeklyChallenge => {
    localStorage.setItem('aiLabTycoonSave', JSON.stringify({
      currentDate: '2025-01-03', daysPlayed: 7, companyName: 'Phoenix', money: 0, reputation: 0,
      contracts: [], totalContractsCompleted: 3, nextEventDay: 30, bridgeUsed: true,
      weeklyChallenge,
    }));
    expect(game().loadGame()).toBe(true);
    expect(game().founder).toBeNull();
    expect(game().employees).toEqual([]);
    act(() => root.render(<ContractsPanel onFounder={() => game().saveFounder(defaultFounder)} />));
    const button = (label: string) => [...host.querySelectorAll('button')].find(b => b.textContent === label)!;
    act(() => button('Create founder').click());
    expect(game().money).toBe(0);
    expect(button('Accept contract').disabled).toBe(false);
    act(() => button('Accept contract').click());
    act(() => game().setGameSpeed(1));
    act(() => game().advanceDay());
    expect(game().weeklyChallenge).toMatchObject({ goalType: 'complete_contracts', target: 1 });
    expect(game().dailyChallenge?.goalType).toBe('contract_days');
    for (let d = 1; d < 4; d++) act(() => game().advanceDay());
    expect(game().totalContractsCompleted).toBe(4);
    expect(game().money).toBeGreaterThanOrEqual(6000);
    expect(game().funding.deals).toHaveLength(0);
    expect(game().debt).toBe(0);
    act(() => { expect(game().loadGame()).toBe(true); });
    expect(game().founder?.name).toBe(defaultFounder.name);
    act(() => { expect(game().spendMoney(2000)).toBe(true); });
  });
