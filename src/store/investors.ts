import type { EventChoice } from '../data/events';
import type { FundingRound, GameState, ShippedProduct } from './gameStore';
import { launchIncome } from './valley';

export const roundNames = {
  none: 'Bootstrapped', seed: 'Seed', series_a: 'Series A', series_b: 'Series B', series_c: 'Series C',
  ipo: 'Public', acquired: 'Acquired', advisor: 'Advisor', board: 'Board',
};
export const rounds = [
  { round: 'seed', products: 1, lines: 0, staff: 0, cash: 50000, equity: 10, reputation: 20 },
  { round: 'series_a', products: 3, lines: 2, staff: 2, cash: 200000, equity: 15, reputation: 60 },
  { round: 'series_b', products: 6, lines: 4, staff: 6, cash: 650000, equity: 18, reputation: 120 },
  { round: 'series_c', products: 10, lines: 6, staff: 12, cash: 1500000, equity: 20, reputation: 200 },
] as const;

export const partners = [
  { name: 'Dev Shah', firm: 'Sidecar Capital', pitch: 'I back teams that ship. Show me customers who stay.' },
  { name: 'Jo Lin', firm: 'Orchard Ventures', pitch: 'My partners love a good chart. Yours is starting to go up.' },
  { name: 'Rae Moss', firm: 'Afterhours Fund', pitch: 'I’ve got a check, a deadline and exactly one free afternoon.' },
] as const;

type Round = typeof rounds[number];
export type Counter = 'cash' | 'equity';
export interface Offer {
  round: Round['round'];
  investor: number;
  cash: number;
  equity: number;
  counter?: Counter;
  reply?: string;
}
type Deal = (Offer | {
  round: 'advisor' | 'board' | 'seed' | 'ipo' | 'acquired';
  investor: string;
  cash: number;
  equity: number;
  counter?: never;
}) & { day: number };

export interface Funding {
  offer: Offer | null;
  deals: Deal[];
  nextDay: number;
  passes: number;
  suspended?: boolean;
  heldOffer?: Offer;
  roadshowEnds?: number;
  counterBidDay?: number;
  exit?: {
    kind: 'ipo' | 'acquired';
    day: number;
    value: number;
    founderValue: number;
    bonus: number;
    debtPaid: number;
  };
}
export const initialFunding = (): Funding => ({ offer: null, deals: [], nextDay: 0, passes: 0 });
export const nextRound = (current: FundingRound) =>
  current === 'ipo' || current === 'acquired' ? undefined : rounds[rounds.findIndex(r => r.round === current) + 1];

// Every round issues new shares. The incubator starts with the other ten percent.
type Shares = readonly { equity: number }[];
export const ownership = (deals: Shares) =>
  deals.reduce((stake, deal) => stake * (1 - deal.equity / 100), 90);

export const incubatorOwnership = (deals: Deal[]) =>
  deals.reduce((stake, deal) => stake * (1 - deal.equity / 100) + (deal.round === 'advisor' ? deal.equity : 0), 10);

// Pre-catalog saves have no product type. Their releases count as one legacy line.
const productLines = (products: ShippedProduct[]) => new Set(products.map(p => p.type || 'legacy')).size;
type Traction = Pick<GameState, 'shippedProducts' | 'employees' | 'totalProjectsCompleted'>;

export function roundNeeds(tier: Round, state: Traction) {
  const launches = tier.products - state.totalProjectsCompleted;
  const staff = tier.staff - state.employees.length;
  const lines = tier.lines - productLines(state.shippedProducts);
  return [
    launches > 0 && `ship ${launches} more ${launches === 1 ? 'product' : 'products'}`,
    lines > 0 && `launch ${lines} new product ${lines === 1 ? 'type' : 'types'}`,
    staff > 0 && `hire ${staff} more ${staff === 1 ? 'employee' : 'employees'}`,
  ].filter(Boolean);
}

export function incomingOffer(funding: Funding, stage: FundingRound, day: number, state: Traction, rng: () => number): Offer | null {
  const tier = nextRound(stage);
  if (!tier || funding.suspended || funding.offer || funding.roadshowEnds || funding.exit || day < funding.nextDay || roundNeeds(tier, state).length) return null;
  return {
    round: tier.round, cash: tier.cash, equity: tier.equity,
    investor: (Math.floor(rng() * partners.length) + funding.passes) % partners.length,
  };
}

export function leverage(offer: Offer, reputation: number, products: ShippedProduct[], bonus = 0) {
  const target = Math.max(0, rounds.find(r => r.round === offer.round)!.reputation - bonus);
  const popular = products.slice(-3).some(p => (p.reception?.stars ?? 0) >= 4);
  return { target, strong: popular || reputation >= target };
}

export function negotiate(offer: Offer, ask: Counter, strong: boolean): Offer {
  if (offer.counter) return offer;
  if (ask === 'equity') {
    return {
      ...offer, counter: ask, equity: offer.equity - 3,
      cash: strong ? offer.cash : Math.round(offer.cash * 0.8),
      reply: strong ? 'Your traction justifies it. Same check, three points less.' :
        'I can give you three points back if we trim the check by 20%.',
    };
  }
  return {
    ...offer, counter: ask, cash: Math.round(offer.cash * 1.25),
    equity: strong ? offer.equity : offer.equity + 4,
    reply: strong ? 'You’ve earned the bigger check. We’ll keep the same stake.' :
      'I’ll go 25% higher for four more points of equity. That’s my ceiling.',
  };
}

export const founderLegacy = (revenue: number, deals: Shares) =>
  Math.floor(revenue * ownership(deals) / 100 / 10000);

type Company = Pick<GameState, 'funding' | 'fundingRound' | 'totalRevenueEver' | 'shippedProducts' |
  'office' | 'employees' | 'daysPlayed' | 'debt'>;
export const roadshowDays = 14;
const publicFloat = 15;
const listingRevenue = 72_000_000;

// Quote both paths from the same underlying business. The company receives new
// capital at listing. A buyout pays creditors first, then existing shareholders.
export function exitTerms(s: Company) {
  const recurring = s.shippedProducts.reduce((n, p) => n + launchIncome(p), 0);
  const value = Math.max(500000, Math.floor(recurring * 365 * 3 / 1000) * 1000);
  const stake = ownership(s.funding.deals);
  const bid = Math.floor(value * (s.funding.counterBidDay ? 1.25 : 1));
  const proceeds = Math.floor(Math.max(0, bid - s.debt) * stake / 100);
  const tourLength = roadshowDays + (s.funding.deals.some(d => d.round === 'board') ? 7 : 0);
  const remaining = Math.max(0, (s.funding.roadshowEnds ?? 0) - s.daysPlayed);
  const needs = [
    s.office.size !== 'campus' && 'campus',
    s.employees.length < 25 && '25 employees',
    productLines(s.shippedProducts) < 8 && '8 product types',
    // Lifetime sales never decrease. Honor the terms of a roadshow already signed.
    !s.funding.roadshowEnds && s.totalRevenueEver < listingRevenue && `$${listingRevenue / 1_000_000}M lifetime revenue`,
    recurring < 18000 && '$18,000/day in subscriptions',
    s.debt > 0 && 'clear outstanding debt',
  ].filter(Boolean);
  const isPrivate = !s.funding.exit && s.fundingRound !== 'ipo' && s.fundingRound !== 'acquired';
  return {
    value, bid, proceeds, remaining, needs, isPrivate, recurring, tourLength, roadshowEnds: s.daysPlayed + tourLength,
    canList: isPrivate && !needs.length && !remaining,
    cash: Math.floor(value * publicFloat / 100), equity: publicFloat, retained: stake * (1 - publicFloat / 100),
  };
}

export function campaignExit(s: GameState, kind: 'ipo' | 'acquired'): Partial<GameState> {
  const terms = exitTerms(s);
  const sale = kind === 'acquired';
  const day = s.daysPlayed;
  const value = sale ? terms.bid : terms.value;
  const cash = sale ? 0 : terms.cash;
  const debtPaid = sale ? s.debt : 0;
  const founderValue = sale ? terms.proceeds : Math.floor(value * terms.retained / 100);
  const bonus = sale ? Math.floor(founderValue / 10000) : 100;
  const deal: Deal = {
    round: kind, day, equity: sale ? 100 : terms.equity, cash,
    investor: sale ? 'OmniCorp' : 'Public shareholders',
  };
  return {
    funding: {
      ...s.funding, deals: [...s.funding.deals, deal], offer: null, roadshowEnds: undefined, suspended: false, heldOffer: undefined,
      exit: { kind, day, value, founderValue, bonus, debtPaid },
    },
    fundingRound: kind, meetingOpen: false, money: s.money + cash, debt: s.debt - debtPaid,
    legacyPoints: s.legacyPoints + bonus,
  };
}

export function eventCapital(s: GameState, effects: EventChoice['effects']): Partial<GameState> | null {
  const { capital } = effects;
  if (!capital) return {};
  const { funding, daysPlayed: day, fundingRound } = s;
  if (funding.exit || funding.roadshowEnds || fundingRound === 'ipo' || fundingRound === 'acquired') return null;
  if ((capital === 'sell' || capital === 'counter') && (funding.counterBidDay ?? 0) > day) return null;
  if (capital === 'sell') {
    if (exitTerms(s).bid <= s.debt) return null;
    return campaignExit(s, 'acquired');
  }
  if (capital === 'counter') {
    if (funding.counterBidDay) return null;
    return { funding: { ...funding, counterBidDay: day + 14 } };
  }
  if (funding.suspended && (capital === 'seed' || capital === 'board')) return null;
  if (capital === 'board') {
    if (!funding.deals.some(d => d.cash > 0) || funding.deals.some(d => d.round === 'board')) return null;
    const deal: Deal = { round: 'board', day, investor: 'Growth syndicate', cash: effects.money ?? 0, equity: 3 };
    return { funding: { ...funding, deals: [...funding.deals, deal] } };
  }
  const seed = capital === 'seed';
  if (seed && (fundingRound !== 'none' || funding.offer)) return null;
  if (!seed && funding.deals.some(d => d.round === 'advisor')) return null;
  const deal: Deal = seed
    ? { round: 'seed', day, investor: 'Russ Hanneman', cash: effects.money ?? 0, equity: 10 }
    : { round: 'advisor', day, investor: 'Erik', cash: 0, equity: 2 };
  return {
    fundingRound: seed ? 'seed' : fundingRound,
    funding: {
      ...funding, deals: [...funding.deals, deal],
      ...(seed ? { offer: null, nextDay: day + 7, passes: 0 } : {}),
    },
  };
}

export function prestigePreview(s: Pick<GameState, 'totalProjectsCompleted' | 'daysPlayed' | 'totalRevenueEver' |
  'funding' | 'legacyPoints' | 'prestigeLevel' | 'companyPhase' | 'debt'>) {
  const milestone = s.funding.exit || ['scale', 'unicorn', 'empire', 'legend'].includes(s.companyPhase);
  const reason = !milestone ? 'Reach Scale-Up or complete an exit.' : s.debt > 0 ? 'Clear outstanding debt first.' : '';
  const stakeBonus = founderLegacy(s.totalRevenueEver, s.funding.deals);
  const gain = Math.floor(s.totalProjectsCompleted * 2 + s.daysPlayed * 0.5 + s.totalRevenueEver / 50000 + stakeBonus);
  const legacy = s.legacyPoints + gain;
  const level = s.prestigeLevel + 1;
  const legacyCash = Math.min(25000, 20 * legacy);
  return { reason, gain, stakeBonus, legacy, level, legacyCash, cash: 100000 + Math.min(50000, level * 10000) + legacyCash };
}

// The spare slot is a single reversible checkpoint, never nested in auto-saves.
const currentKey = 'aiLabTycoonSave';
const previousKey = 'aiLabTycoonPreviousRun';
export function backupRun(state: GameState) {
  try {
    state.saveGame();
    const current = localStorage.getItem(currentKey);
    if (!current) return false;
    localStorage.setItem(previousKey, current);
    return true;
  } catch {
    return false;
  }
}

export function previousRunLabel() {
  try {
    const raw = localStorage.getItem(previousKey);
    if (!raw) return null;
    const old = JSON.parse(raw);
    if (typeof old.companyName !== 'string' || !Number.isInteger(old.daysPlayed) ||
        !Number.isFinite(Date.parse(old.currentDate)) || !Number.isFinite(old.money)) return null;
    return `${old.companyName} · Day ${old.daysPlayed + 1}`;
  } catch {
    return null;
  }
}

// Write the smaller value first so a swap (including a failed load's rollback)
// never needs space for two copies of a large campaign.
function writePair(current: string, previous: string) {
  if (current.length <= previous.length) localStorage.setItem(currentKey, current);
  localStorage.setItem(previousKey, previous);
  if (current.length > previous.length) localStorage.setItem(currentKey, current);
}

export function swapPreviousRun(s: GameState) {
  if (!previousRunLabel()) return false;
  try {
    s.saveGame();
    const current = localStorage.getItem(currentKey);
    const old = localStorage.getItem(previousKey);
    if (!current || !old) return false;
    try {
      writePair(old, current);
      if (s.loadGame()) return true;
    } catch {
      // Roll back below. The store keeps its original in-memory snapshot too.
    }
    writePair(current, old);
  } catch {
    return false;
  }
  return false;
}
