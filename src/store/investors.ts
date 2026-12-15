import type { FundingRound, ShippedProduct } from './gameStore';

export const roundNames = {
  none: 'Bootstrapped', seed: 'Seed', series_a: 'Series A', series_b: 'Series B', series_c: 'Series C', ipo: 'Public',
};
export const rounds = [
  { round: 'seed', products: 1, cash: 50000, equity: 10, reputation: 20 },
  { round: 'series_a', products: 3, cash: 200000, equity: 15, reputation: 60 },
  { round: 'series_b', products: 6, cash: 650000, equity: 18, reputation: 120 },
  { round: 'series_c', products: 10, cash: 1500000, equity: 20, reputation: 200 },
] as const;

export const partners = [
  { name: 'Dev Shah', firm: 'Sidecar Capital', pitch: 'I back teams that ship. Show me customers who stay.' },
  { name: 'Jo Lin', firm: 'Orchard Ventures', pitch: 'My partners love a good chart. Yours is starting to go up.' },
  { name: 'Rae Moss', firm: 'Afterhours Fund', pitch: 'I’ve got a check, a deadline and exactly one free afternoon.' },
] as const;

export type Counter = 'cash' | 'equity';
export interface Offer {
  round: typeof rounds[number]['round'];
  investor: number;
  cash: number;
  equity: number;
  counter?: Counter;
  reply?: string;
}
export interface Funding {
  offer: Offer | null;
  deals: (Offer & { day: number })[];
  nextDay: number;
  passes: number;
}
export const initialFunding = (): Funding => ({ offer: null, deals: [], nextDay: 0, passes: 0 });
export const nextRound = (current: FundingRound) =>
  current === 'ipo' ? undefined : rounds[rounds.findIndex(r => r.round === current) + 1];

// Every round issues new shares. The incubator starts with the other ten percent.
export const ownership = (deals: Offer[]) =>
  deals.reduce((stake, deal) => stake * (1 - deal.equity / 100), 90);

export function incomingOffer(funding: Funding, stage: FundingRound, day: number, launches: number, rng: () => number) {
  const tier = nextRound(stage);
  if (!tier || funding.offer || day < funding.nextDay || launches < tier.products) return null;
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

export const founderLegacy = (revenue: number, deals: Offer[]) =>
  Math.floor(revenue * ownership(deals) / 100 / 10000);
