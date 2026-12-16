import { beforeEach, expect, it } from 'vitest';
import { gameEvents } from '../data/events';
import { officeLayouts, premiumCoffee } from '../data/officeLayouts';
import { useGameStore as store } from './gameStore';

const game = store.getState;
const activeEvent = gameEvents.find(event => event.id === 'coffee-crisis')!;
const buy = () => game().handleEventChoice(activeEvent.id, 'premium');

beforeEach(() => {
  localStorage.clear();
  game().initializeGame();
  store.setState({ activeEvent, money: 10000 });
});

it('installs actual equipment in a compatible slot in every office', () => {
  for (const layout of officeLayouts) {
    const plan = premiumCoffee({ size: layout.id, installedUpgrades: [] });
    expect(layout.slots.find(s => s.id === plan?.installedUpgrades[0].slotId)?.type).toBe('amenity');
  }
});

it('charges once, persists the Coffee Corner and respects the level cap', () => {
  buy();
  buy();
  expect(game().money).toBe(8000);
  expect(game().loadGame()).toBe(true);
  for (const level of [1,2,3,3]) {
    expect(game().office.installedUpgrades.filter(u => u.upgradeId === 'coffee_corner'))
      .toEqual([{ slotId:'corner_1', upgradeId:'coffee_corner', level }]);
    store.setState({ activeEvent });
    buy();
  }
});

it('never displaces equipment or charges for a blocked installation', () => {
  const installedUpgrades = [{ slotId:'corner_1', upgradeId:'snack_bar', level:1 }];
  store.setState({ office: { ...game().office, installedUpgrades } });
  buy();
  expect(game().money).toBe(10000);
  expect(game().activeEvent).toBe(activeEvent);
  game().handleEventChoice(activeEvent.id, 'basic');
  expect(game().money).toBe(9500);
  expect(game().office.installedUpgrades).toEqual(installedUpgrades);
});
