import { projectTypes } from '../data/projectTypes';
import type { Competitor, Project, ShippedProduct } from './gameStore';
import { labShare, launchOutlook } from './valley';

const catalog = new Map(projectTypes.map(t => [t.id, t]));
const rate = (cost: number) => cost >= 50_000 ? 5 : cost >= 20_000 ? 3 : cost >= 10_000 ? 2 : 1;
const repeats = (type: string, products: ShippedProduct[]) => products.filter(p => p.type === type).length;
// A new name or simultaneous launch doesn't open up a second addressable market.
const novelty = (copies: number) => 1 / (1 + 1.8 * copies * copies);

export function productSales(project: Project, products: ShippedProduct[]) {
  const t = catalog.get(project.type);
  const quality = Math.max(0, Math.min(10, project.quality));
  if (!t) return Math.floor(project.marketAppeal * 100 * quality * (1 + project.team.length * .05));
  const team = Math.min(.12, .03 * Math.max(0, project.team.length - t.minTeamSize));
  return Math.round(t.baseCost * (.23 + quality * .045 + project.marketAppeal * .018 + team)
    * novelty(repeats(project.type, products)));
}

function audience(stars: number, share: number) {
  return (.54 + .15 * stars) * (1 + Math.min(50, share) / 100);
}

export function launchProjection(project: Project, products: ShippedProduct[], competitors: Competitor[]) {
  const t = catalog.get(project.type);
  const cost = t?.baseCost ?? 2000;
  const repeat = repeats(project.type, products);
  const stars = launchOutlook(project, t?.baseQuality ?? project.quality, productSales(project, products), products.length).stars;
  const base = (110 + cost * .009) / rate(cost);
  const customers = Math.max(0, Math.round(base * novelty(repeat) * audience(stars, labShare(competitors))));
  return { repeat, customers, demand: novelty(repeat), dailyRevenue: customers * rate(cost) };
}

// Sales milestones fall between moves. An investor check never opens a market.
export const markets = [
  { name: 'Regional launch', earned: 0, duration: 90 },
  { name: 'National rollout', earned: 1_250_000, duration: 120 },
  { name: 'International launch', earned: 7_500_000, duration: 150 },
  { name: 'Enterprise sales', earned: 24_000_000, duration: 180 },
  { name: 'Global licensing', earned: 52_000_000, duration: 210 },
];
const audienceDays = 90;
export function rolloutTerms(product: ShippedProduct, day: number, earned: number) {
  const t = product.type && catalog.get(product.type);
  const level = product.rollout?.level ?? 0;
  const market = markets[level];
  if (!t || !product.launchCustomers || !market) return null;
  const daysLeft = Math.max(0, (product.rollout?.day ?? product.launchDay ?? day) + (product.rollout?.duration ?? audienceDays) - day);
  const salesLeft = Math.max(0, market.earned - earned);
  // Base the return on the original audience, so clones stay unattractive.
  const additional = Math.ceil(product.launchCustomers * .29);
  const cost = Math.round(t.baseCost * (.65 + .22 * level));
  const income = additional * rate(t.baseCost);
  const expressDays = market.duration / 3;
  return { daysLeft, salesLeft, ready: daysLeft === 0 && salesLeft === 0,
    level: level + 1, name: market.name, cost, additional, income, duration: market.duration,
    expressCost: cost + Math.max(7500, income * (expressDays + 5)), expressDays };
}

// Gradually acquire subscribers after release and during each new market rollout.
// Legacy products retain their saved daily revenue and review response.
export function growSubscriptions(products: ShippedProduct[], day: number, competitors: Competitor[]) {
  const share = labShare(competitors);
  return products.map(product => {
    const t = product.type && catalog.get(product.type);
    if (!t || !product.launchCustomers || product.launchDay == null) return product;
    const age = Math.max(0, day - product.launchDay);
    const rollout = product.rollout;
    const expansion = rollout ? (rollout.level - 1 + Math.min(1, Math.max(0, day - rollout.day) / (rollout.duration ?? audienceDays))) : 0;
    const conversion = .12 + .03 * (product.reception?.stars ?? 3) + Math.min(50, share) / 175;
    const customers = product.launchCustomers + Math.floor(product.launchCustomers * conversion * Math.min(1, age / audienceDays))
      + Math.floor(Math.ceil(product.launchCustomers * .29) * expansion);
    if (product.customers === customers) return product;
    return { ...product, customers, dailyRevenue: customers * rate(t.baseCost) };
  });
}

// The quote and the transaction use the same day, market and audience gates.
export function readyRollouts(products: ShippedProduct[], day: number, sales: number) {
  return products.flatMap(product => {
    const terms = rolloutTerms(product, day, sales);
    return terms?.ready ? [{ product, terms }] : [];
  });
}

export function rolloutQuote(items: ReturnType<typeof readyRollouts>, express: boolean) {
  return items.reduce((sum, { terms }) => ({
    cost: sum.cost + (express ? terms.expressCost : terms.cost),
    income: sum.income + terms.income,
    days: Math.max(sum.days, express ? terms.expressDays : terms.duration),
  }), { cost: 0, income: 0, days: 0 });
}
