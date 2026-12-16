import { refinementIncome } from './strategy';
import { projectTypes } from '../data/projectTypes';
import type { Competitor, Project, ShippedProduct } from './gameStore';

export const rivals = {
  cortex: {
    founder: 'Mira Vale', style: 'The perfectionist', color: '#93c9fa',
    goal: 'Ship with 3.0 quality or better', metric: 'quality', target: 3,
    boast: 'We test our tests. What do you test?',
    win: 'I ran the benchmark twice. You earned that one.',
    loss: 'Love the ambition. Call me when it survives a Tuesday.',
    moves: {
      success: [
        'won a hospital pilot after six months of testing',
        'landed a bank pilot after a flawless demo',
        'published its test suite and broke the download counter',
        'cut its error rate in half',
      ],
      setback: [
        'delayed a release over a single flaky test',
        'missed a conference while rehearsing its safety checks',
        'recalled a benchmark after finding the answers in the training set',
        'paused signups to investigate a rounding error',
      ],
    },
    pace: 0.10, reach: 1.4,
  },
  nexus: {
    founder: 'Kit Park', style: 'The speedrunner', color: '#ffac87',
    goal: 'Ship in 15 workdays or fewer', metric: 'speed', target: 15,
    boast: 'Your roadmap has quarters. Mine has Tuesdays.',
    win: 'Already live? Fine. Rematch.',
    loss: 'We shipped three updates while you were picking a font.',
    moves: {
      success: [
        'broke the live demo speed record',
        'turned a weekend prototype into a paid product',
        'launched a new feature during a competitor’s keynote',
        'sold out its beta in 90 seconds',
      ],
      setback: [
        'shipped a leaderboard that ranks everyone first',
        'pushed its staging site live by mistake',
        'issued an emergency fix for its emergency fix',
        'forgot to register the domain for launch day',
      ],
    },
    pace: 0.19, reach: 0.9,
  },
  collective: {
    founder: 'Sol Okafor', style: 'The community builder', color: '#82d6bb',
    goal: 'Launch with at least two teammates', metric: 'team', target: 2,
    boast: 'One genius is a bottleneck. Bring a friend.',
    win: 'That team could start a movement. Send us the repo.',
    loss: 'Solo again? Even our coffee machine has two maintainers.',
    moves: {
      success: [
        'turned volunteer translations into a global launch',
        'won a grant for its open developer tools',
        'signed its thousandth contributor',
        'filled a stadium for a free coding workshop',
      ],
      setback: [
        'split its community over a new license',
        'spent a week voting on a new logo',
        'lost its lead maintainer to a rival fork',
        'accidentally made the community mailing list read-only',
      ],
    },
    pace: 0.16, reach: 1.1,
  },
  ethos: {
    founder: 'Ari Vega', style: 'The trust evangelist', color: '#c9adff',
    goal: 'Earn a launch rating of at least 4 stars', metric: 'stars', target: 4,
    boast: 'I read the one-star reviews first.',
    win: 'Your users actually trust you. Protect that.',
    loss: 'Your customers have notes. I made a spreadsheet.',
    moves: {
      success: [
        'earned a coveted independent trust certification',
        'won a public sector contract with plain-language terms',
        'released an audit customers actually read',
        'earned top marks in an independent privacy survey',
      ],
      setback: [
        'pulled its chatbot after it invented a refund policy',
        'had to retract a claim about its transparency',
        'discovered its FAQ bot had made up a new company policy',
        'lost a pilot after a confusing consent form',
      ],
    },
    pace: 0.12, reach: 1.5,
  },
  omnicorp: {
    founder: 'Bea Mercer', style: 'The dealmaker', color: '#eac16e',
    goal: 'Make at least $1,200 in launch sales', metric: 'sales', target: 1200,
    boast: 'I’ll trade you a thousand likes for one paying customer.',
    win: 'That sales number got my board’s attention. Unfortunately.',
    loss: 'Nice demo. Now try sending an invoice.',
    moves: {
      success: [
        'bundled its suite with every new office printer',
        'signed a nationwide distribution deal',
        'landed a chain of hotels with a custom concierge',
        'turned a free trial into a multiyear contract',
      ],
      setback: [
        'lost a major client to its own cancellation bot',
        'sent a discount code to existing subscribers by mistake',
        'lost a bid when its pricing spreadsheet crashed',
        'promised two clients exclusive rights to the same product',
      ],
    },
    pace: 0.20, reach: 1.25,
  },
} as const;

export type RivalId = keyof typeof rivals;
const rotation = Object.keys(rivals) as RivalId[];
export const nextRival = (launches: number) => rotation[launches % rotation.length];
export function profileFor(id: string) {
  return rotation.includes(id as RivalId) ? rivals[id as RivalId] : undefined;
}

export type Response = 'patch' | 'community';
export interface Reception {
  rival: RivalId;
  won: boolean;
  result: string;
  stars: number;
  shareGain: number;
  reviews: { by: string; text: string; stars: number }[];
  response?: Response;
}

export const responses = {
  patch: { label: 'Ship a patch', cost: 1200, income: 40, rep: 0 },
  community: { label: 'Host a user Q&A', cost: 0, income: 10, rep: 3 },
};

const voices = [
  ['June · Beta tester', 'I found the bug before I found the settings.', 'A little rough, but I came back after lunch.', 'I forgot this was a beta. Can I invite my team?'],
  ['Theo · Lab Notes', 'The demo had a very productive editing team.', 'The idea works. The edges still need sanding.', 'Rare footage of a pitch deck telling the truth.'],
  ['Inez · Small business owner', 'I spent my entire free trial reading the help page.', 'I can see this saving time after a little training.', 'I just cancelled two other subscriptions.'],
  ['Max · Power user', 'I got a beautiful error message. Twice.', 'It handles the easy stuff. My weird cases can wait.', 'I tried to break it. It fixed my workflow instead.'],
  ['Priya · Product Weekly', 'The waitlist was the most stable feature.', 'There’s a real product hiding under the launch hype.', 'The first tool this month I kept after the review.'],
];

// One reviewer tries the actual use case. The other two rotate through the press pool.
const fieldTests: Record<string, string[]> = {
  'chatbot-basic': ['It forgot my name in the next sentence.', 'Great at greetings. Gets shy about follow-up questions.', 'It handled my whole support queue before breakfast.'],
  'chatbot-advanced': ['It cited three books I apparently wrote.', 'Long chats still need a recap.', 'It remembered a promise I made forty messages ago.'],
  'image-generator': ['Every portrait came with a bonus thumb.', 'Beautiful light. Still negotiating with the hands.', 'We framed the first image in our studio.'],
  'code-assistant': ['It deleted the test to fix the bug.', 'The autocomplete is solid. Read the diffs.', 'It caught a race condition in my lunch break.'],
  'voice-ai': ['My voicemail sounds haunted.', 'Convincing until it hits my surname.', 'Even the little pauses sound human.'],
  'vision-model': ['My cat is apparently a small bus.', 'Great in daylight. Fuzzy at dusk.', 'It spotted a loose stitch from across the room.'],
  'multimodal': ['My audio got turned into a pie chart.', 'It reads the slides if I narrate slowly.', 'It turned my whiteboard and voice memo into a plan.'],
  'agent-system': ['It booked the same meeting four times.', 'It handles the routine stuff with supervision.', 'I gave it a goal and went for a walk. Done.'],
  'safety-framework': ['It flagged our welcome email.', 'Catches the obvious stuff. Needs tuning.', 'It caught an issue our whole team missed.'],
  agi: ['It keeps asking me for help.', 'Very smart, still baffled by our expense form.', 'I think it just promoted itself.'],
  'api-platform': ['The quickstart took my whole weekend.', 'Good docs. Spiky latency.', 'Our first integration went live in minutes.'],
  'dev-tools': ['The installer needs an installer.', 'Our builds are faster once it’s configured.', 'Our build finished before the coffee did.'],
  'vertical-saas': ['I miss my spreadsheet.', 'It fits most of our back office.', 'Finally a tool that speaks our industry’s language.'],
  'content-moderation': ['It banned the moderator.', 'Spam is down. Sarcasm is risky.', 'We finally reopened the comments.'],
  'recommendation-engine': ['I bought one lamp. Now it’s all lamps.', 'Good picks, a little predictable.', 'It found my new favorite album on day one.'],
  'document-ai': ['It filed my invoice under poetry.', 'It reads most receipts if I flatten them.', 'My entire filing cabinet is searchable.'],
  'game-ai': ['My teammate spent the match facing a wall.', 'Fun opponents until you learn the pattern.', 'My opponent learned my favorite trick. Rematch!'],
};

// The score compares the finished product with the promise of its category.
// Reviews are snapshots. A later patch cannot rewrite an old rivalry result.
export function launchOutlook(project: Project, baseQuality: number, sales: number, index: number) {
  const rival = nextRival(index);
  const { metric, target } = rivals[rival];
  // A category that already starts at 10 cannot gain another quality point.
  // Credit its extra testing in reviews, keeping a demo distinct from a
  // polished release even if a great team hits the ceiling on both.
  const standard = projectTypes.find(t => t.id === project.type)?.baseTime ?? project.maxProgress;
  const testing = baseQuality === 10 ? Math.sign(project.maxProgress - standard) : 0;
  const stars = Math.min(5, Math.max(1, Math.round(
    2.5 + (project.quality - baseQuality + testing) * 0.8 + project.quality * 0.13
  )));
  const metrics = { quality: project.quality, speed: project.workdays, team: project.team.length, stars, sales };
  const won = metric === 'speed' ? (metrics.speed ?? Infinity) <= target : metrics[metric] >= target;
  const result = {
    quality: project.quality.toFixed(2) + ' quality',
    speed: (project.workdays ?? 0) + ' workdays',
    team: project.team.length + (project.team.length === 1 ? ' teammate' : ' teammates'),
    stars: stars + ' stars',
    sales: '$' + sales.toLocaleString() + ' in sales',
  }[metric];
  return { rival, won, stars, result };
}

export function reviewLaunch(project: Project, baseQuality: number, sales: number, index: number): Reception {
  const outlook = launchOutlook(project, baseQuality, sales, index);
  const { stars } = outlook;
  const reviews = [0, 1, -1].map((offset, i) => {
    const voice = voices[(index * 2 + i) % voices.length];
    const rating = Math.min(5, Math.max(1, stars + offset));
    const tone = rating < 3 ? 0 : rating === 3 ? 1 : 2;
    const fieldTest = i === 0 && fieldTests[project.type]?.[tone];
    return { by: voice[0], text: fieldTest || voice[tone + 1], stars: rating };
  });
  return { ...outlook, reviews, shareGain: 0 };
}

export const labShare = (companies: Competitor[]) =>
  Math.max(0, Number((100 - companies.reduce((total, c) => total + c.marketShare, 0)).toFixed(10)));

// Transfer audience from the featured rival. Never mint market share or wipe out a rival.
export function compete(companies: Competitor[], reception: Reception, demand = 1) {
  const opponent = companies.find(c => c.id === reception.rival);
  const gain = Math.max(0, Math.min((opponent?.marketShare ?? 0) - 0.5,
    (reception.stars * 0.25 + (reception.won ? 1.5 : 0)) * demand));
  const quote = rivals[reception.rival][reception.won ? 'win' : 'loss'];
  return {
    companies: companies.map(c => c !== opponent ? c : {
      ...c, marketShare: c.marketShare - gain, recentActivity: [quote, ...c.recentActivity].slice(0, 5),
    }),
    reception: { ...reception, shareGain: gain },
  };
}

export function responseTerms(product: ShippedProduct, response: Response) {
  const offer = responses[response];
  const demand = product.demand ?? 1;
  return { ...offer, income: Math.floor(offer.income * demand), rep: Math.floor(offer.rep * demand) };
}

export function launchIncome(product: ShippedProduct) {
  const response = product.reception?.response;
  return product.dailyRevenue + refinementIncome(product.refinements) + (response ? responseTerms(product, response).income : 0);
}

export function rivalRecord(products: ShippedProduct[]) {
  const beaten = new Set<RivalId>();
  const record = new Map<string, { wins: number; losses: number }>();
  for (const { reception } of products) {
    if (!reception) continue;
    const { rival, won } = reception;
    const entry = record.get(rival) ?? { wins: 0, losses: 0 };
    if (won) beaten.add(rival);
    entry[won ? 'wins' : 'losses']++;
    record.set(rival, entry);
  }
  return { record, beaten, total: rotation.length, champion: beaten.size === rotation.length };
}

// Choose the least recently seen story of the right tone. This uses the
// existing saved history and leaves the simulation’s random stream alone.
export function rivalHeadline(company: Competitor, success: boolean) {
  const profile = profileFor(company.id);
  if (!profile) return company.name;
  const pool = profile.moves[success ? 'success' : 'setback'];
  const headlines = pool.map(move => company.name + ' ' + move);
  const unseen = headlines.find(text => !company.recentActivity.includes(text));
  return unseen ?? headlines.reduce((oldest, text) =>
    company.recentActivity.indexOf(text) > company.recentActivity.indexOf(oldest) ? text : oldest);
}
