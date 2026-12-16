import type { GameState, ShippedProduct } from './gameStore';

export type Applied = { productId: string; progress: number; leadId?: string };
export const studyCost = 8;
export const studyWork = 36;
export function refinementIncome(level = 0) {
  return Number.isSafeInteger(level) && level > 0 ? Math.round(180 * Math.sqrt(level)) : 0;
}
export function nextIncome(product: ShippedProduct) {
  return refinementIncome((product.refinements ?? 0) + 1) - refinementIncome(product.refinements);
}

export function restoreApplied(saved: Applied | undefined, products: ShippedProduct[]) {
  if (saved && products.some(p => p.id === saved.productId) && Number.isFinite(saved.progress) &&
      saved.progress >= 0 && saved.progress < studyWork) {
    return { productId: saved.productId, progress: saved.progress,
      leadId: typeof saved.leadId === 'string' ? saved.leadId : undefined };
  }
  return null;
}

type Stats = Pick<GameState, 'employees' | 'totalContractsCompleted' | 'shippedProducts' | 'daysPlayed'>;
const counts = {
  contracts: (s: Stats) => s.totalContractsCompleted,
  staff: (s: Stats) => s.employees.length,
  products: (s: Stats) => s.shippedProducts.length,
  upgrades: (s: Stats) => s.shippedProducts.reduce((n, p) => n + (p.refinements ?? 0), 0),
  markets: (s: Stats) => s.shippedProducts.reduce((n, p) => n + (p.rollout
    ? p.rollout.level - Number(p.rollout.day + p.rollout.duration > s.daysPlayed) : 0), 0),
};
type Metric = keyof typeof counts;
export type Route = 'growth' | 'lab';
type Target = { metric: Metric; amount: number; label: string };
type Objective = { threshold: number; name: string } & Record<Route, Target>;
const clients = (amount: number): Target => ({ metric: 'contracts', amount, label: 'Deliver ' + amount + ' client contracts' });
const hiring = (amount: number): Target => ({ metric: 'staff', amount, label: 'Grow the team by ' + amount });
const labs = (amount: number): Target => ({ metric: 'upgrades', amount, label: 'Finish ' + amount + ' product refinements' });
const launches = (amount: number): Target => ({ metric: 'markets', amount, label: 'Complete ' + amount + ' market rollouts' });
const product: Target = { metric: 'products', amount: 1, label: 'Ship a product' };

// One optional decision per sales milestone. An unfinished commitment survives
// the next milestone, office moves and reloads. Only work after opting in counts.
const objectives: Objective[] = [
  { threshold: 10, name: 'Prove demand', growth: clients(3), lab: product },
  { threshold: 13, name: 'Reach new markets', growth: launches(3), lab: clients(4) },
  { threshold: 16, name: 'Staff the tower', growth: hiring(5), lab: clients(4) },
  { threshold: 20, name: 'Product quality drive', growth: clients(5), lab: labs(2) },
  { threshold: 24, name: 'Enterprise debut', growth: launches(5), lab: hiring(6) },
  { threshold: 30, name: 'Build a second team', growth: hiring(6), lab: clients(5) },
  { threshold: 35, name: 'Campus showcase', growth: product, lab: labs(3) },
  { threshold: 40, name: 'Campus partnerships', growth: clients(6), lab: labs(4) },
  { threshold: 52, name: 'License worldwide', growth: launches(6), lab: clients(7) },
];
export const rewards = {
  growth: { money: 125000, points: 0, rep: 10 },
  lab: { money: 0, points: 24, rep: 20 },
};
export type Strategy = { completed: number; active?: { threshold: number; route: Route; baseline: number } };
export function restoreStrategy(saved?: Strategy): Strategy {
  const completed = objectives.find(o => o.threshold === saved?.completed)?.threshold ?? 0;
  const a = saved?.active;
  if (a && a.threshold > completed && objectives.some(o => o.threshold === a.threshold) &&
      (a.route === 'growth' || a.route === 'lab') && Number.isSafeInteger(a.baseline) && a.baseline >= 0) {
    return { completed, active: { threshold: a.threshold, route: a.route, baseline: a.baseline } };
  }
  return { completed };
}

export function objectiveFor(s: Pick<GameState, 'strategy' | 'totalRevenueEver'>) {
  const { active, completed } = s.strategy;
  if (active) return objectives.find(o => o.threshold === active.threshold);
  return objectives.filter(o => o.threshold > completed && s.totalRevenueEver >= o.threshold * 1e6).at(-1);
}

export function chooseStrategy(s: GameState, threshold: number, route: Route) {
  const offer = objectiveFor(s);
  if (!offer || offer.threshold !== threshold || (route !== 'growth' && route !== 'lab') ||
      route === s.strategy.active?.route) return;
  const baseline = counts[offer[route].metric](s);
  return { ...s.strategy, active: { threshold, route, baseline } };
}

export function strategyProgress(s: Stats & Pick<GameState, 'strategy'>) {
  const active = s.strategy.active;
  if (!active) return;
  const objective = objectives.find(o => o.threshold === active.threshold);
  if (!objective) return;
  const target = objective[active.route];
  const done = Math.max(0, counts[target.metric](s) - active.baseline);
  return { objective, target, done, route: active.route, reward: done >= target.amount ? rewards[active.route] : null };
}
