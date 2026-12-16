import { companyPhases } from '../data/milestones';
import { officeLayouts, type OfficeSizeId } from '../data/officeLayouts';
import type { GameState } from './gameStore';
import { launchIncome } from './valley';

type Lease = { hires: number; lines: number; earned: number; days: number };
const leases: Record<Exclude<OfficeSizeId, 'hacker_den'>, Lease> = {
  house:    { hires: 1,  lines: 1, earned: 45_000,     days: 60 },
  small:    { hires: 3,  lines: 2, earned: 325_000,    days: 28 },
  half:     { hires: 6,  lines: 3, earned: 800_000,    days: 35 },
  medium:   { hires: 10, lines: 4, earned: 2_200_000,  days: 42 },
  large:    { hires: 16, lines: 5, earned: 6_000_000,  days: 56 },
  building: { hires: 25, lines: 7, earned: 16_000_000, days: 70 },
  campus:   { hires: 42, lines: 9, earned: 40_000_000, days: 90 },
};

// Two slow days in a month won't wipe out weeks of progress.
export const garageSubscriptions = { daily: 300, days: 28, window: 30 } as const;

type Company = Pick<GameState, 'money' | 'debt' | 'employees' | 'office' | 'shippedProducts' | 'companyPhase'>;
export function recurringIncome(s: Pick<Company, 'companyPhase' | 'shippedProducts'>) {
  const multiplier = companyPhases.find(p => p.id === s.companyPhase)?.rewards.passiveIncomeBonus ?? 1;
  return Math.floor(s.shippedProducts.reduce((sum, p) => sum + launchIncome(p), 0) * multiplier);
}

export function financeForecast(s: Company & Pick<GameState,'currentDate'>, spend = 0, addedSalary = 0) {
  const payroll = s.employees.reduce((total, e) => total + e.salary, addedSalary);
  const overhead = s.office.rent + payroll;
  const today = s.currentDate;
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() - today.getDate() + 1;
  const daily = recurringIncome(s);
  const net = daily * 30 - overhead;
  const projectedDebtService = Math.min(s.debt, Math.ceil(daily / 2) * (days - 1));
  const shortfall = Math.max(0, overhead + spend - s.money - daily * days + projectedDebtService);
  return { days, daily, overhead, net, payroll, shortfall };
}

export function leaseTerms(s: Company & Pick<GameState, 'leaseStart'|'daysPlayed'|'totalRevenueEver'|'currentDate'|'subscriptionHistory'>) {
  const next = officeLayouts[officeLayouts.findIndex(o => o.id === s.office.size) + 1];
  if (!next || next.id === 'hacker_den') return null;
  const req = leases[next.id];
  const lines = new Set(s.shippedProducts.map(p => p.type ?? 'legacy')).size;
  const { payroll, daily, days } = financeForecast(s);
  const reserve = Math.max(0, payroll + next.baseRent - daily * Math.min(days, 30));
  const target = garageSubscriptions;
  const subscriptions = next.id === 'house' ? {
    label: `Days at $${target.daily}+ in subscriptions`,
    actual: s.subscriptionHistory.filter(amount => amount >= target.daily).length,
    target: target.days,
  } : null;
  const checks: { label: string; actual: number; target: number; cash?: boolean }[] = [
    { label: 'Days in current office', actual: s.daysPlayed - s.leaseStart, target: req.days },
    { label: 'Employees', actual: s.employees.length, target: req.hires },
    { label: 'Distinct product lines', actual: lines, target: req.lines },
    { label: 'Lifetime sales and contracts', actual: s.totalRevenueEver, target: req.earned, cash: true },
    ...(subscriptions ? [subscriptions] : []),
    { label: 'Move and next payroll reserve', actual: s.money, target: next.upgradeCost + reserve, cash: true },
  ];
  const met = checks.filter(c => c.actual >= c.target).length;
  return { next, checks, met, daily, subscriptions, reserve, eligible: !s.debt && met === checks.length };
}

// Cover the month's obligations first, then service outstanding bills from receipts.
// Keep half of new receipts available so recovery doesn't require taking VC money.
export function settleCash(cashAfterBills: number, oldDebt: number, receipts: number) {
  const shortfall = Math.max(0, -cashAfterBills);
  const available = Math.max(0, cashAfterBills);
  const paid = Math.min(oldDebt, available, Math.ceil(receipts / 2));
  return { money: available - paid, debt: oldDebt - paid + shortfall, shortfall, paid };
}

export function bridgeTerms(s: Company & Pick<GameState,'bridgeUsed'|'currentDate'>) {
  const { overhead, shortfall } = financeForecast(s);
  const amount = Math.min(250_000, Math.max(15_000, overhead));
  return { amount, due: amount + Math.ceil(amount * 8 / 100), available: !s.bridgeUsed && (shortfall > 0 || s.debt > 0 || s.money < 5000) };
}
