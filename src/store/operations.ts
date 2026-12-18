import { organizationSalesBonus, moveOrganization, renewBudgets } from './organization';
import { companyPhases } from '../data/milestones';
import { officeLayouts, type OfficeSizeId } from '../data/officeLayouts';
import type { GameState } from './gameStore';
import { markets } from './demand';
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

// These signposts use the same cumulative receipts as the lease. They never
// gate a move or reset if a player downsizes, reloads or raises capital.
const checkpoints: Partial<Record<OfficeSizeId, number[]>> = {
  house: [100_000, 175_000, 250_000],
  small: [425_000, 550_000, 675_000],
  half: [1_000_000, 1_600_000, 2_000_000],
  medium: [3_000_000, 4_000_000, 5_000_000],
  large: [10_000_000, 13_000_000],
  building: [20_000_000, 30_000_000, 35_000_000],
};
export function salesGoal(size: OfficeSizeId, sales: number) {
  const steps = checkpoints[size];
  if (!steps || size === 'hacker_den') return null;
  const next = officeLayouts[officeLayouts.findIndex(o => o.id === size) + 1];
  if (!next || next.id === 'hacker_den') return null;
  const start = leases[size].earned;
  const finish = leases[next.id].earned;
  const targets = [...steps, ...markets.map(m => m.earned).filter(n => n > start && n < finish), finish].sort((a,b) => a-b);
  const index = targets.findIndex(n => n > sales);
  if (index < 0) return null;
  const target = targets[index];
  const from = targets[index - 1] ?? start;
  const market = markets.find(m => m.earned === target);
  return { from, target, market: market?.name, step: index + 1, count: targets.length };
}

// Two slow days in a month won't wipe out weeks of progress.
export const garageSubscriptions = { daily: 300, days: 28, window: 30 } as const;

type Company = Pick<GameState, 'money' | 'debt' | 'employees' | 'office' | 'shippedProducts' | 'companyPhase'> & Partial<Pick<GameState, 'daysPlayed'>>;
export function recurringIncome(s: Pick<Company, 'companyPhase' | 'shippedProducts'> & Partial<Pick<GameState, 'employees'|'daysPlayed'|'office'>>) {
  const multiplier = companyPhases.find(p => p.id === s.companyPhase)?.rewards.passiveIncomeBonus ?? 1;
  return Math.floor(s.shippedProducts.reduce((sum, p) => sum + launchIncome(p), 0) * multiplier * (1 + organizationSalesBonus(s)));
}

export function financeForecast(s: Company & Pick<GameState,'currentDate'>, spend = 0, addedSalary = 0) {
  const payroll = s.employees.reduce((total, e) => total + e.salary, addedSalary);
  const overhead = s.office.rent + payroll;
  const today = s.currentDate;
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() - today.getDate() + 1;
  const daily = recurringIncome(s);
  const day = s.daysPlayed;
  const grants = s.office.organization?.grants;
  const deadlines = grants && day !== undefined && s.office.level >= 4
    ? new Set(Object.values(grants).filter(end => end > day && end <= day + 30)) : undefined;
  let subscriptions = daily * 30, reserveReceipts = daily * Math.min(days, 30), renewals = 0;
  const projectedDebtService = Math.min(s.debt, Math.ceil(daily / 2) * (days - 1));
  let shortfall = Math.max(0, overhead + spend - s.money - daily * days + projectedDebtService);

  // A paid program covers the receipt on its last day. Match the daily
  // loop's collection, payroll and renewal order. Reprice subscriptions
  // only on expiry dates, never once per employee per forecast day.
  if (day !== undefined && deadlines?.size) {
    let office = s.office, rate = daily, cash = s.money - spend, debt = s.debt;
    const nextPayroll = days + new Date(today.getFullYear(), today.getMonth() + 2, 0).getDate();
    subscriptions = reserveReceipts = 0;
    for (let offset = 1; offset <= Math.max(days, 30); offset++) {
      if (offset <= 30) {
        subscriptions += rate;
        if (offset <= days) reserveReceipts += rate;
      }
      const bill = offset === days || offset === nextPayroll ? overhead : 0;
      cash += rate - bill;
      // A hypothetical purchase can exceed cash on hand. Keep that cost
      // in the shortfall estimate until the first payroll settles.
      if (offset >= days || cash >= 0) {
        const paid = settleCash(cash, debt, rate);
        if (offset === days) shortfall = paid.shortfall;
        cash = paid.money;
        debt = paid.debt;
      }
      if (!deadlines.has(day + offset)) continue;
      // Hold a prospective hire's pay alongside the regular salary reserve.
      const renewal = renewBudgets({office, employees:s.employees, daysPlayed:day+offset, money:cash-addedSalary, debt});
      if (renewal) {
        renewals += cash - addedSalary - renewal.money;
        cash = renewal.money + addedSalary;
        office = renewal.office;
      }
      if (offset < 30 || days > 30) rate = recurringIncome({...s, office, daysPlayed:day+offset});
    }
  }
  const net = subscriptions - overhead - renewals;
  return { days, daily, overhead, net, payroll, shortfall, subscriptions, renewals, reserveReceipts };
}

export function leaseTerms(s: Company & Pick<GameState, 'leaseStart'|'daysPlayed'|'totalRevenueEver'|'currentDate'|'subscriptionHistory'>) {
  const next = officeLayouts[officeLayouts.findIndex(o => o.id === s.office.size) + 1];
  if (!next || next.id === 'hacker_den') return null;
  const req = leases[next.id];
  const lines = new Set(s.shippedProducts.map(p => p.type ?? 'legacy')).size;
  // Paid days carry over. Renewal approvals end on the move and the new
  // office may unlock supporting departments that change the sales rate.
  const moved = s.office.organization && {...s.office, size:next.id, level:s.office.level+1,
    rent:next.baseRent, organization:moveOrganization(s.office.organization)};
  const forecast = financeForecast(moved ? {...s, office:moved} : s);
  const daily = moved ? recurringIncome(s) : forecast.daily;
  const reserve = Math.max(0, forecast.payroll + next.baseRent - forecast.reserveReceipts);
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
