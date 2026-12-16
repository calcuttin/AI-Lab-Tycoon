import type { GameState } from './gameStore';
import { launchIncome } from './valley';

export const listingRevenue = 72_000_000;
export const milestones = [
  { sales: 52_000_000, title: 'Financial audit' },
  { sales: 58_000_000, title: 'Analyst meeting' },
  { sales: 65_000_000, title: 'Investor pitch' },
  { sales: listingRevenue, title: 'IPO roadshow' },
];
export type Brief = {
  audit?: { kind: 'internal' | 'external'; ready: number };
  analyst?: { kind: 'clients' | 'research'; baseline: number };
  pitch?: { kind: 'margin' | 'growth'; baseline: number };
};
export type PlanChoice = 'internal' | 'external' | 'clients' | 'research' | 'margin' | 'growth';
export const goals = { clients: 6, research: 2, margin: 40, growth: 120 };
export const auditFee = 120_000;
export const floats = [10, 15, 20] as const;
export type Float = typeof floats[number];

type Company = Pick<GameState, 'money' | 'debt' | 'employees' | 'office' | 'daysPlayed' |
  'funding' | 'fundingRound' | 'shippedProducts' | 'totalRevenueEver' | 'totalContractsCompleted'>;

export function listingProgress(s: Company) {
  const { audit, analyst, pitch } = s.funding.brief ?? {};
  const recurring = s.shippedProducts.reduce((n, p) => n + launchIncome(p), 0);
  const annualSales = recurring * 365;
  const overhead = s.office.rent + s.employees.reduce((n,e) => n + e.salary, 0);
  const annualProfit = annualSales - overhead * 12;
  const margin = annualSales ? 100 * annualProfit / annualSales : 0;
  const research = s.shippedProducts.reduce((n,p) => n + (p.refinements ?? 0), 0);
  const auditLeft = audit ? Math.max(0, audit.ready - s.daysPlayed) : undefined;
  const progress = analyst ? (analyst.kind === 'clients' ? s.totalContractsCompleted : research) - analyst.baseline : 0;
  const target = analyst?.kind === 'clients' ? goals.clients : goals.research;
  const growth = pitch ? recurring - pitch.baseline : 0;
  const delivered = pitch?.kind === 'growth' ? growth >= goals.growth : !!pitch && margin >= goals.margin;
  const premium = (auditLeft === 0 ? 2 : 0) + (progress >= target ? 3 : 0) + (delivered ? 3 : 0);
  const next = milestones.find(m => s.totalRevenueEver < m.sales);
  return { auditLeft, progress, target, growth, delivered, premium, next, annualProfit, margin, research, recurring, annualSales };
}

// Optional preparation never blocks a listing. Each decision locks its baseline
// at signing. The final price uses the live books, including any new payroll.
export function prepareListing(s: Company, choice: PlanChoice) {
  if (s.office.size !== 'campus' || s.funding.exit || s.funding.roadshowEnds ||
      s.fundingRound === 'ipo' || s.fundingRound === 'acquired') return;
  const brief: Brief = { ...s.funding.brief };
  const { research, recurring } = listingProgress(s);
  let fee = 0;
  switch (choice) {
    case 'internal': case 'external':
      if (brief.audit || s.totalRevenueEver < milestones[0].sales) return;
      fee = choice === 'external' ? auditFee : 0;
      if (fee && (s.money < fee || s.debt)) return;
      brief.audit = { kind: choice, ready: s.daysPlayed + (fee ? 0 : 60) };
      break;
    case 'clients': case 'research':
      if (brief.analyst || s.totalRevenueEver < milestones[1].sales) return;
      brief.analyst = { kind: choice, baseline: choice === 'clients' ? s.totalContractsCompleted : research };
      break;
    case 'growth': case 'margin':
      if (brief.pitch || s.totalRevenueEver < milestones[2].sales) return;
      brief.pitch = { kind: choice, baseline: recurring };
      break;
    default: return;
  }
  return { money: s.money - fee, funding: { ...s.funding, brief } };
}
