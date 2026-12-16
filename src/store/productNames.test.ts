import { beforeEach, expect, it } from 'vitest';
import { useGameStore as store, type Project, type ShippedProduct } from './gameStore';
import { suggestProductName } from './productNames';

const game = store.getState;
const chat: ShippedProduct = { id: 'first', type: 'chatbot-basic', name: 'Sunbeam Chat',
  customers: 50, dailyRevenue: 50, unlockedAt: '2024-02-01', rollout: { day: 162, level: 2, duration: 120 } };
const project: Project = { id: 'new', name: 'Sunbeam Chat', type: 'chatbot-advanced', complexity: 'medium',
  team: ['founder'], progress: 15, maxProgress: 60, quality: 6, marketAppeal: 5 };

beforeEach(() => {
  localStorage.clear();
  game().initializeGame();
});

it('repairs a loaded catalog once, reserving numbered names and preserving work and rollout data', () => {
  const later = { ...chat, id: 'second', type: 'chatbot-advanced', dailyRevenue: 395, customers: 177 };
  const numbered = { ...chat, id: 'third', name: 'Sunbeam Chat 2' };
  store.setState({ shippedProducts: [chat, later, numbered], projects: [project] });
  for (let i = 0; i < 2; i++) {
    game().saveGame();
    expect(game().loadGame()).toBe(true);
    expect(game().shippedProducts).toEqual([chat, { ...later, name: 'Sunbeam Chat 3' }, numbered]);
    expect(game().projects).toEqual([{ ...project, name: 'Sunbeam Chat 4' }]);
  }
});

it('rejects equivalent names in the store before charging, including during edits', () => {
  store.setState({ money: 5000, shippedProducts: [chat] });
  expect(game().addProject({ ...project, name: ' ＳUNBEAM  chat ' }, 2000)).toBe(false);
  expect(game().money).toBe(5000);
  expect(game().addProject({ ...project, name: '  Bright  Light ' }, 2000)).toBe(true);
  expect(game().addProject({ ...project, id: 'another', name: 'bright light' }, 2000)).toBe(false);
  game().updateProject('new', { name: 'sunbeam chat' });
  expect(game().projects.map(p => p.name)).toEqual(['Bright Light']);
  expect(game().money).toBe(3000);
});

it('suggests a name that fits the project field without breaking a surrogate pair', () => {
  const name = 'x'.repeat(77) + '🌞!';
  expect(suggestProductName(name, [{ name }])).toEqual('x'.repeat(77) + ' 2');
});
