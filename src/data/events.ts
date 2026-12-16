import type { Origin } from './founder';
import type { FundingRound } from '../store/gameStore';
import type { Funding } from '../store/investors';
import { valleyIncidents } from './valleyIncidents';

export interface EventDecision {
  eventId: string;
  choiceId: string;
  day: number;
}

export interface EventGameState {
  founder?: { origin: Origin } | null;
  money: number;
  reputation: number;
  employees: unknown[];
  projects: unknown[];
  researchNodes: Array<{ completed?: boolean }>;
  office: { size: string };
  totalProjectsCompleted: number;
  eventHistory: string[];
  funding?: Funding;
  fundingRound?: FundingRound;
  totalRevenueEver?: number;
  eventLog?: EventDecision[];
  daysPlayed?: number;
  leaseStart?: number;
  researchPoints?: number;
}

const getOfficeSize = (state: EventGameState) => state.office.size;
const getEmployeeCount = (state: EventGameState) => state.employees.length;
const getProjectCount = (state: EventGameState) => state.projects.length;
const getMoney = (state: EventGameState) => state.money;
const getReputation = (state: EventGameState) => state.reputation;
const getTotalProjectsCompleted = (state: EventGameState) => state.totalProjectsCompleted;
const getCompletedResearchCount = (state: EventGameState) =>
  state.researchNodes.filter((node) => node.completed).length;
const hasSeenEvent = (state: EventGameState, id: string) => state.eventHistory.includes(id);

const isEarlyStage = (state: EventGameState) => ['hacker_den', 'house'].includes(getOfficeSize(state));
const isMidStage = (state: EventGameState) => ['small', 'half', 'medium'].includes(getOfficeSize(state));
const isLateStage = (state: EventGameState) => ['large', 'building', 'campus'].includes(getOfficeSize(state));
const isHostel = isEarlyStage;
const privateCompany = (s: EventGameState) =>
  s.fundingRound !== 'ipo' && s.fundingRound !== 'acquired' && !s.funding?.roadshowEnds;
export const openToAcquisition = (s: EventGameState) =>
  privateCompany(s) && ['building', 'campus'].includes(s.office.size) &&
  (s.totalRevenueEver ?? 0) >= 8_000_000 && (s.daysPlayed ?? 0) >= (s.funding?.counterBidDay ?? 0);

export interface GameEvent {
  id: string;
  title: string;
  description: string;
  probability: number;
  repeatable?: boolean;
  follows?: Pick<EventDecision, 'eventId' | 'choiceId'>;
  triggerCondition?: (state: EventGameState) => boolean;
  choices: {
    id: string;
    label: string;
    description?: string;
    outcome?: string;
    origin?: Origin;
    effects: {
      money?: number;
      capital?: 'seed' | 'advisor' | 'board' | 'sell' | 'counter';
      reputation?: number;
      researchPoints?: number;
      unlockTech?: string[];
      unlockProject?: string[];
      fireEmployee?: boolean;
      hire?: number; // Monthly salary, separate from the signing cost.
      paidLeave?: number;
      boostMorale?: number;
    };
  }[];
}

export type EventChoice = GameEvent['choices'][number];

export function availableToFounder(choice: EventChoice, origin?: Origin) {
  return !choice.origin || choice.origin === origin;
}

export function choiceIssue(effects: EventChoice['effects'], cash: number, points: number, teamSize: number) {
  if ((effects.money ?? 0) < -Math.max(0, cash)) return 'Insufficient cash';
  if ((effects.researchPoints ?? 0) < -Math.max(0, points)) return 'Insufficient research points';
  if (effects.fireEmployee && !teamSize) return 'No employees';
  return null;
}

export const gameEvents: GameEvent[] = [
  ...valleyIncidents,
  {
    id: 'pool-all-nighter',
    title: 'Poolside All-Nighter',
    description:
      "The team was supposed to ship tonight. Instead Erik invited everyone over for a stand-up in his pool. Laptops are on pool floats. Someone is pair-programming from a flamingo. Jared brought towels and a risk assessment.",
    probability: 0.12,
    triggerCondition: (state) =>
      (isEarlyStage(state) || isMidStage(state)) && getEmployeeCount(state) >= 3,
    choices: [
      {
        id: 'join',
        label: 'Get In The Pool',
        description: 'Culture is a feature',
        effects: { boostMorale: 20, researchPoints: -2 },
      },
      {
        id: 'haul',
        label: 'Haul Them Inside',
        description: 'The build still has to pass',
        effects: { researchPoints: 4, boostMorale: -10 },
      },
      {
        id: 'pizza',
        label: 'Order Pizza To The Deep End',
        description: 'Enable the incident',
        effects: { money: -400, boostMorale: 12 },
      },
    ],
  },
  {
    id: 'garage-mural',
    title: 'The Garage Mural Debacle',
    description:
      "Erik hired a street artist to 'signal vision' on the garage door. The mural is a heroic engineer as a warrior shaking hands with Lady Liberty. The HOA is in the driveway. Dinesh is convinced the warrior looks exactly like him, and not in a good way.",
    probability: 0.1,
    triggerCondition: (state) => isEarlyStage(state) && !hasSeenEvent(state, 'garage-mural'),
    choices: [
      {
        id: 'paint',
        label: 'Paint Over It Tonight',
        description: 'HOA peace is cheaper than a rebrand',
        effects: { money: -2500, reputation: 5 },
      },
      {
        id: 'lean-in',
        label: 'Make It The Company Logo',
        description: 'Erik is already printing stickers',
        effects: { reputation: -10, money: -800 },
      },
      {
        id: 'blame-artist',
        label: 'Blame The Artist',
        description: 'Classic incubator move',
        effects: { reputation: -5 },
      },
    ],
  },
  {
    id: 'incubator-tenants',
    title: "Erik's Other Tenants",
    description:
      "Erik rented the remaining bedrooms to a juice-cleanse founder and a DJ who tests drop bass at 11 a.m. Your engineers cannot hear the build server. The juicer is using your Ethernet.",
    probability: 0.1,
    triggerCondition: (state) =>
      isEarlyStage(state) && getEmployeeCount(state) >= 2 && !hasSeenEvent(state, 'incubator-tenants'),
    choices: [
      {
        id: 'buyout',
        label: 'Buy Out Their Leases',
        description: 'Peace is a line item',
        effects: { money: -6000, boostMorale: 15 },
      },
      {
        id: 'noise-code',
        label: 'Institute Quiet Hours',
        description: "Jared will laminate a schedule",
        effects: { reputation: 5 },
      },
      {
        id: 'endure',
        label: 'Code Through The Drop',
        description: 'This is the grindset',
        effects: { boostMorale: -12, researchPoints: -2 },
      },
    ],
  },
  {
    id: 'hostel-rager',
    title: "Erik's Networking Mixer",
    description:
      "Erik called it a mixer. It is a rager. Beer pong is using your whiteboard markers as balls. Two engineers are making out on the only clean couch. Someone is shirtless on the ping-pong table pitching a DAO. Jared is holding a dustpan like a shield.",
    probability: 0.11,
    triggerCondition: (state) => isHostel(state) && getEmployeeCount(state) >= 3,
    choices: [
      {
        id: 'shut-it-down',
        label: 'Kill The Music',
        description: 'Become the adult in the room',
        effects: { boostMorale: -15, reputation: 5 },
      },
      {
        id: 'lean-in',
        label: 'Charge Cover At The Door',
        description: 'If you cannot beat culture, invoice it',
        effects: { money: 800, reputation: -8, researchPoints: -3 },
      },
      {
        id: 'hide',
        label: 'Code In The Closet',
        description: 'The build still has to pass',
        effects: { researchPoints: 2, boostMorale: -5 },
      },
    ],
  },
  {
    id: 'always-on-cam',
    title: 'The Webcam Was Live',
    description:
      "An intern left a webcam streaming to a public URL. The internet now has Gilfoyle in a towel, Dinesh refreshing a dating app, and Jared whispering affirmations to a houseplant. Tech Twitter is being unkind.",
    probability: 0.09,
    triggerCondition: (state) =>
      isHostel(state) && getEmployeeCount(state) >= 2 && !hasSeenEvent(state, 'always-on-cam'),
    choices: [
      {
        id: 'unplug',
        label: 'Yank The Cable',
        description: 'Then write a very sincere post',
        effects: { reputation: -10 },
      },
      {
        id: 'clip-it',
        label: 'Lean Into The Bits',
        description: 'Humiliation is distribution',
        effects: { reputation: 8, boostMorale: -12 },
      },
      {
        id: 'blame-intern',
        label: 'Fire The Intern Energy',
        description: 'Someone has to be the lesson',
        effects: { fireEmployee: true, reputation: -5 },
      },
    ],
  },
  {
    id: 'pitch-bong',
    title: 'Monica Walked In',
    description:
      "Monica came for a product check-in. The coffee table is a bong, a pizza box, and your pitch deck with a beer ring on slide three. Gilfoyle says this is 'optimal creative conditions.' She does not look convinced.",
    probability: 0.09,
    triggerCondition: (state) =>
      isHostel(state) && getReputation(state) >= 10 && !hasSeenEvent(state, 'pitch-bong'),
    choices: [
      {
        id: 'air-out',
        label: 'Open Every Window',
        description: 'Pretend it was the neighbors',
        effects: { reputation: -8 },
      },
      {
        id: 'own-it',
        label: 'Call It Founder Wellness',
        description: 'The Valley invented this excuse',
        effects: { reputation: -15, boostMorale: 10 },
      },
      {
        id: 'jared-talks',
        label: 'Let Jared Explain',
        description: 'He has a laminated incident report',
        effects: { reputation: 5, money: -500 },
      },
    ],
  },
  {
    id: 'hot-tub-board',
    title: 'Board Meeting In The Jacuzzi',
    description:
      "Russ wants to 'take this offline' in the cracked backyard jacuzzi. He is already in it. Champagne is in the filter. He says real billionaires do not wear shirts to cap-table talks.",
    probability: 0.08,
    triggerCondition: (state) =>
      isHostel(state) && getMoney(state) >= 40000 && !hasSeenEvent(state, 'hot-tub-board'),
    choices: [
      {
        id: 'get-in',
        label: 'Get In The Water',
        description: 'Doors that go like this, jets that go like that',
        effects: { money: 15000, reputation: -12, boostMorale: 8 },
      },
      {
        id: 'towel',
        label: 'Sit On The Deck Fully Dressed',
        description: 'Keep some dignity',
        effects: { reputation: 6 },
      },
      {
        id: 'reschedule',
        label: 'Reschedule For A Table',
        description: 'Russ will call you a coward',
        effects: { reputation: -5, researchPoints: 3 },
      },
    ],
  },
  {
    id: 'dinesh-video-mom',
    title: "Dinesh's Mom Is On Zoom",
    description:
      "Dinesh is promising his mother he works at a respectable company. Behind him, a roommate in boxers is shotgunning a beer and someone just walked through frame in a towel asking who ate the biryani.",
    probability: 0.1,
    triggerCondition: (state) => isHostel(state) && getEmployeeCount(state) >= 3,
    choices: [
      {
        id: 'clear-frame',
        label: 'Herd Everyone Out Of Frame',
        description: 'Protect the bit',
        effects: { boostMorale: -6, reputation: 4 },
      },
      {
        id: 'say-hi',
        label: 'Wave To His Mom',
        description: 'She already saw the towel',
        effects: { boostMorale: 12, reputation: -6 },
      },
      {
        id: 'mute',
        label: 'Hit Mute And Keep Coding',
        description: "Dinesh's problem",
        effects: { researchPoints: 2, boostMorale: -8 },
      },
    ],
  },
  {
    id: 'adult-bandwidth',
    title: 'The Bandwidth Bill From Hell',
    description:
      "The Wi-Fi is dying because a tenant is running an adult livestream out of the back bedroom. Ring light under the door. Your GPU is rendering someone else's 'brand.' Legal would like a word you cannot afford.",
    probability: 0.08,
    triggerCondition: (state) =>
      isHostel(state) && getEmployeeCount(state) >= 2 && !hasSeenEvent(state, 'adult-bandwidth'),
    choices: [
      {
        id: 'cut-ethernet',
        label: 'Cut The Ethernet',
        description: 'And change the password',
        effects: { boostMorale: -5, reputation: 4 },
      },
      {
        id: 'charge-rent',
        label: 'Invoice Them For Compute',
        description: 'Sin taxes, but make it SaaS',
        effects: { money: 3500, reputation: -14 },
      },
      {
        id: 'ignore',
        label: 'Put On Headphones',
        description: 'You heard nothing',
        effects: { reputation: -8, money: -2000 },
      },
    ],
  },
  {
    id: 'see-food-demo',
    title: 'It Only Sees Hot Dogs',
    description:
      "An intern trained a food classifier on one weekend and a dare. At dinner it identifies everything — salad, biryani, Jared's sad soup — as a hot dog. Erik wants to pivot the whole company into 'food tech.'",
    probability: 0.09,
    triggerCondition: (state) =>
      isHostel(state) && getEmployeeCount(state) >= 2 && !hasSeenEvent(state, 'see-food-demo'),
    choices: [
      {
        id: 'kill-it',
        label: 'Delete The Model',
        description: 'This is not the product',
        effects: { reputation: 5 },
      },
      {
        id: 'demo',
        label: 'Show Investors Anyway',
        description: 'It is technically computer vision',
        effects: { money: 8000, reputation: -10 },
      },
      {
        id: 'open-source',
        label: 'Dump It On GitHub',
        description: 'Let it be someone else\'s meme',
        effects: { reputation: 12, researchPoints: 2 },
      },
    ],
  },
  {
    id: 'living-room-whiteboard',
    title: 'The Living Room Is Math Now',
    description:
      "Gilfoyle covered every wall, window, and the back of the TV in compression proofs. The HOA thinks you started a cult. Dinesh added a competing formula in red. Nobody can find the light switch.",
    probability: 0.1,
    triggerCondition: (state) =>
      isHostel(state) && getCompletedResearchCount(state) >= 1 && !hasSeenEvent(state, 'living-room-whiteboard'),
    choices: [
      {
        id: 'photograph',
        label: 'Photograph It For The Deck',
        description: 'Looks like you have IP',
        effects: { reputation: 8, researchPoints: 4 },
      },
      {
        id: 'paint',
        label: 'Prime The Walls',
        description: 'Get the deposit back someday',
        effects: { money: -1200, boostMorale: 6 },
      },
      {
        id: 'leave-it',
        label: 'Live Inside The Proof',
        description: 'This is the grindset',
        effects: { researchPoints: 6, boostMorale: -8 },
      },
    ],
  },
  {
    id: 'kegerator-culture',
    title: 'Standup Is At The Kegerator',
    description:
      "Erik installed a kegerator where the coffee machine was. Attendance at morning standup has never been higher. Velocity has never been lower. Someone filed a ticket titled 'IPA regression.'",
    probability: 0.1,
    triggerCondition: (state) => isHostel(state) && getEmployeeCount(state) >= 3,
    choices: [
      {
        id: 'keep-it',
        label: 'Make It Official Culture',
        description: 'Free beer is a hiring tool',
        effects: { boostMorale: 18, researchPoints: -3, money: -600 },
      },
      {
        id: 'coffee-back',
        label: 'Bring Back Coffee',
        description: 'Be the villain',
        effects: { boostMorale: -10, researchPoints: 4 },
      },
      {
        id: 'after-hours',
        label: 'Keg After Six Only',
        description: "Jared will make a sign",
        effects: { reputation: 4, money: -200 },
      },
    ],
  },
  {
    id: 'fridge-crime',
    title: 'The Fridge Is A Crime Scene',
    description:
      "The incubator fridge contains: three-week takeout, a longevity founder's labeled blood bag, oat milk with a personality, and something sentient in tupperware. OSHA would like a word. OSHA does not have this address.",
    probability: 0.09,
    triggerCondition: (state) => isHostel(state) && getEmployeeCount(state) >= 2,
    choices: [
      {
        id: 'purge',
        label: 'Hazmat The Whole Shelf',
        description: 'Jared already bought gloves',
        effects: { money: -150, boostMorale: 10 },
      },
      {
        id: 'rules',
        label: 'Assign Named Shelves',
        description: 'A doomed bureaucracy',
        effects: { reputation: 3 },
      },
      {
        id: 'ignore',
        label: 'Eat Out Forever',
        description: 'The real burn rate',
        effects: { money: -400, boostMorale: -6 },
      },
    ],
  },
  {
    id: 'equity-for-couch',
    title: 'Erik Wants Equity For The Couch',
    description:
      "Erik has decided that letting you crash at the incubator is 'seed plus housing plus mentorship.' He wants 8% and a reserved parking pad for a car he does not own. He mentioned a vision quest.",
    probability: 0.08,
    triggerCondition: (state) =>
      isHostel(state) && privateCompany(state) && !hasSeenEvent(state, 'equity-for-couch'),
    choices: [
      {
        id: 'negotiate',
        label: 'Talk Him Down To Beer',
        description: 'Pay in kegerator privileges',
        effects: { money: -400, reputation: 6 },
      },
      {
        id: 'give-slice',
        label: 'Give Him Two Percent',
        description: 'Give Erik 2% of the company for the lease.',
        effects: { capital: 'advisor', reputation: -8, boostMorale: 5 },
      },
      {
        id: 'sleep-garage',
        label: 'Move Into The Garage',
        description: 'Independence, plus raccoons',
        effects: { boostMorale: -10, researchPoints: 3 },
      },
    ],
  },
  {
    id: 'intern-rating-model',
    title: 'The Intern Trained A Creep Model',
    description:
      "An intern scraped photos and trained a 'hot or not' ranker on company GPUs. It is sleazy, it is already in a group chat, and Monica will smell it from Sand Hill. Dinesh is pretending he never opened the notebook.",
    probability: 0.08,
    triggerCondition: (state) =>
      isHostel(state) && getEmployeeCount(state) >= 3 && !hasSeenEvent(state, 'intern-rating-model'),
    choices: [
      {
        id: 'delete',
        label: 'Wipe The Drives',
        description: 'And the group chat',
        effects: { reputation: 8, fireEmployee: true },
      },
      {
        id: 'reframe',
        label: 'Call It A Fairness Audit',
        description: 'It will not save you',
        effects: { reputation: -20, money: -3000 },
      },
      {
        id: 'confess',
        label: 'Tell Monica First',
        description: 'Pain now, company later',
        effects: { reputation: -6, money: -500 },
      },
    ],
  },
  {
    id: 'vc-funding',
    title: 'Russ Hanneman Wants to Invest',
    description:
      "A flashy billionaire with a car that has doors that go 'like this' wants to invest. He's offering $50,000 but wants 10% of your company (reputation hit).",
    probability: 0.15,
    triggerCondition: (state) => isEarlyStage(state) && getMoney(state) < 200000 &&
      (!state.fundingRound || state.fundingRound === 'none') && !state.funding?.offer && !state.funding?.suspended,
    choices: [
      {
        id: 'accept',
        label: 'Take the Money',
        description: 'Close Seed now. Russ gets 10% of the company.',
        effects: { capital: 'seed', money: 50000, reputation: -5 },
      },
      {
        id: 'decline',
        label: 'Politely Decline',
        description: 'Keep your independence',
        effects: { reputation: 10 },
      },
    ],
  },
  {
    id: 'open-source',
    title: 'Open Source Request from Gilfoyle',
    description:
      "Your lead architect wants to open-source your core algorithm. 'It's the right thing to do,' he says, barely hiding his disdain for proprietary software.",
    probability: 0.1,
    triggerCondition: (state) => getCompletedResearchCount(state) >= 1,
    choices: [
      {
        id: 'accept',
        label: 'Open Source It',
        description: 'Share with the community',
        effects: { reputation: 25, researchPoints: 10, money: -10000 },
      },
      {
        id: 'decline',
        label: 'Keep It Proprietary',
        description: 'Protect your IP',
        effects: { reputation: -5, money: 15000 },
      },
    ],
  },
  {
    id: 'safety-scandal',
    title: 'AI Safety Scandal!',
    description:
      "Your AI accidentally tweeted something controversial. Monica from Raviga is calling. The press is outside. Gavin Belson is laughing somewhere.",
    probability: 0.08,
    triggerCondition: (state) => getReputation(state) >= 30,
    choices: [
      {
        id: 'apologize',
        label: 'Public Apology',
        description: 'Take responsibility',
        effects: { reputation: -15, money: -20000 },
      },
      {
        id: 'blame-training',
        label: 'Blame the Training Data',
        description: "It's a classic move",
        effects: { reputation: -25 },
      },
      {
        id: 'double-down',
        label: 'The Gavin Belson Approach',
        description: "'Consider the elephant...'",
        effects: { reputation: -50, money: 10000 },
      },
    ],
  },
  {
    id: 'talent-war',
    title: 'Hooli is Poaching Your Team',
    description:
      "Gavin Belson is offering your best engineers double their salary. 'It's business,' his assistant says with a smirk.",
    probability: 0.1,
    triggerCondition: (state) => getEmployeeCount(state) >= 6,
    choices: [
      {
        id: 'match-offer',
        label: 'Match the Offers',
        description: 'Keep your team together',
        effects: { money: -30000 },
      },
      {
        id: 'let-go',
        label: 'Let Them Go',
        description: 'Sometimes you have to let talent walk',
        effects: { fireEmployee: true, reputation: -5 },
      },
      {
        id: 'counter-poach',
        label: 'Poach FROM Hooli',
        description: 'Recruit a Hooli engineer with at least 7 development',
        effects: { money: -50000, reputation: 15, hire: 8500 },
      },
    ],
  },
  {
    id: 'viral-demo',
    title: 'Your Demo Went Viral!',
    description:
      "Dinesh can't believe it - his code is famous! Your product demo has 10 million views. VCs are calling.",
    probability: 0.05,
    triggerCondition: (state) => getTotalProjectsCompleted(state) >= 1,
    choices: [
      {
        id: 'capitalize',
        label: 'Ride the Wave',
        description: 'Maximum PR push',
        effects: { reputation: 30, money: 25000 },
      },
      {
        id: 'stay-humble',
        label: 'Stay Humble',
        description: 'Focus on the product, not the hype',
        effects: { reputation: 15, researchPoints: 5 },
      },
    ],
  },
  {
    id: 'tech-conference',
    title: 'TechCrunch Disrupt Invitation',
    description:
      "You've been invited to present at TechCrunch Disrupt! Erik Bachmann insists on coaching you. Do you accept?",
    probability: 0.12,
    triggerCondition: (state) => isMidStage(state) && getReputation(state) >= 10,
    choices: [
      {
        id: 'present',
        label: 'Accept & Present',
        description: 'Big stage, big opportunity',
        effects: { money: -5000, reputation: 20 },
      },
      {
        id: 'decline',
        label: 'Too Busy Building',
        description: 'Skip the conference circuit',
        effects: { researchPoints: 5 },
      },
      {
        id: 'erik-present',
        label: "Let Erik Present",
        description: 'What could go wrong?',
        effects: { reputation: -10, money: -5000 },
      },
    ],
  },
  {
    id: 'acquisition-offer',
    title: 'Acquisition Offer from OmniCorp',
    description:
      'OmniCorp wants the whole company. You can stay on as studio head. The buyer pays off debt first, then pays shareholders according to their stakes.',
    probability: 0.08,
    triggerCondition: openToAcquisition,
    choices: [
      {
        id: 'decline',
        label: 'Stay independent',
        description: 'Keep the option of a future IPO.',
        effects: {},
      },
      {
        id: 'counter',
        label: 'Ask for a 25% premium',
        description: 'Walk away today. OmniCorp will price a new bid in 14 days based on sales then.',
        outcome: 'OmniCorp agreed to a premium. Return to The Valley in 14 days for the new bid.',
        effects: { capital: 'counter' },
      },
      {
        id: 'accept',
        label: 'Sell to OmniCorp',
        description: 'Sell all shares. Keep managing the studio or start New Game+.',
        outcome: 'OmniCorp acquired your company. Your team stays together. Review the sale in The Valley.',
        effects: { capital: 'sell' },
      },
    ],
  },
  {
    id: 'server-crash',
    title: 'Servers on Fire (Literally)',
    description:
      "Gilfoyle's 'optimal cooling solution' failed. Your server room is smoking. He's blaming Dinesh.",
    probability: 0.1,
    triggerCondition: (state) => getCompletedResearchCount(state) >= 2,
    choices: [
      {
        id: 'cloud',
        label: 'Emergency Cloud Migration',
        description: 'Gilfoyle will hate this',
        effects: { money: -25000, reputation: -5 },
      },
      {
        id: 'rebuild',
        label: 'Rebuild In-House',
        description: 'Gilfoyle-approved solution',
        effects: { money: -15000, researchPoints: -3 },
      },
    ],
  },
  {
    id: 'coffee-crisis',
    title: 'Coffee Machine Broke',
    description:
      "The team’s trusty brewer is dead. Someone opened a support ticket with the kettle.",
    probability: 0.15,
    triggerCondition: (state) => getEmployeeCount(state) >= 3,
    choices: [
      {
        id: 'premium',
        label: 'Buy Premium Machine',
        description: 'Install or upgrade a Coffee Corner.',
        effects: { money: -2000, boostMorale: 20 },
      },
      {
        id: 'basic',
        label: 'Repair the brewer',
        description: 'Keep the current setup. No office upgrades.',
        effects: { money: -500 },
      },
      {
        id: 'nothing',
        label: 'Coffee is a Crutch',
        description: 'Real engineers drink water',
        effects: { boostMorale: -10 },
      },
    ],
  },
  {
    id: 'patent-troll',
    title: 'Patent Troll Attack',
    description:
      "A mysterious LLC claims you're violating their patent on 'using computers to do stuff.' Their lawyers want $100,000.",
    probability: 0.08,
    triggerCondition: (state) => getReputation(state) >= 20,
    choices: [
      {
        id: 'settle',
        label: 'Settle Out of Court',
        description: 'Make it go away',
        effects: { money: -50000 },
      },
      {
        id: 'fight',
        label: 'Fight in Court',
        description: 'Expensive but principled',
        effects: { money: -80000, reputation: 20 },
      },
      {
        id: 'ignore',
        label: 'Ignore Them',
        description: 'Bold strategy',
        effects: { reputation: -10 },
      },
    ],
  },
  {
    id: 'dinesh-vs-gilfoyle',
    title: 'Dinesh vs Gilfoyle: Code War',
    description:
      "Dinesh and Gilfoyle are fighting over whose algorithm is better. Productivity has halted. They're both threatening to quit.",
    probability: 0.12,
    triggerCondition: (state) => getEmployeeCount(state) >= 4,
    choices: [
      {
        id: 'dinesh',
        label: "Use Dinesh's Code",
        description: 'He needs the win',
        effects: { reputation: 5, researchPoints: 3 },
      },
      {
        id: 'gilfoyle',
        label: "Use Gilfoyle's Code",
        description: "It's probably better",
        effects: { researchPoints: 5 },
      },
      {
        id: 'merge',
        label: 'Force Them to Collaborate',
        description: "Jared's suggestion",
        effects: { reputation: 10, researchPoints: 8 },
      },
    ],
  },
  {
    id: 'three-comma-club',
    title: 'Three Comma Club Invitation',
    description:
      "Russ Hanneman has invited you to his exclusive 'Three Comma Club' party. It costs $10,000 to attend, but the networking could be valuable.",
    probability: 0.06,
    triggerCondition: (state) => getMoney(state) >= 150000,
    choices: [
      {
        id: 'attend',
        label: 'Attend the Party',
        description: 'Doors that go like this',
        effects: { money: -10000, reputation: 25 },
      },
      {
        id: 'decline',
        label: 'Stay Home and Code',
        description: 'Parties are for closers',
        effects: { researchPoints: 5 },
      },
    ],
  },
  {
    id: 'erik-idea',
    title: "Erik's Big Idea",
    description:
      "Erik Bachmann has a 'revolutionary' idea: AI-powered blockchain NFTs for the metaverse. He wants you to pivot.",
    probability: 0.1,
    triggerCondition: (state) => isEarlyStage(state) || isMidStage(state),
    choices: [
      {
        id: 'humor',
        label: 'Humor Him',
        description: 'Pretend to consider it',
        effects: { reputation: -5 },
      },
      {
        id: 'decline',
        label: 'Hard Pass',
        description: 'Stay focused',
        effects: { reputation: 5 },
      },
      {
        id: 'steal',
        label: 'Steal His Whiskey Instead',
        description: 'The real value',
        effects: { reputation: 2 },
      },
    ],
  },
  {
    id: 'government-contract',
    title: 'Government Contract Opportunity',
    description:
      "A three-letter agency wants your AI for 'national security purposes.' The money is good, but... ethics?",
    probability: 0.07,
    triggerCondition: (state) => isLateStage(state) && getReputation(state) >= 40,
    choices: [
      {
        id: 'accept',
        label: 'Take the Contract',
        description: 'Money is money',
        effects: { money: 100000, reputation: -20 },
      },
      {
        id: 'decline',
        label: 'Decline Ethically',
        description: 'Some lines you don\'t cross',
        effects: { reputation: 15 },
      },
    ],
  },
  {
    id: 'jareds-breakdown',
    title: "Jared's Emotional Breakdown",
    description:
      "Jared is crying in the server room again. He says he's 'never felt more alive' and wants to organize a team retreat.",
    probability: 0.1,
    triggerCondition: (state) => getEmployeeCount(state) >= 5,
    choices: [
      {
        id: 'retreat',
        label: 'Approve the Retreat',
        description: 'Team bonding!',
        effects: { money: -8000, boostMorale: 15 },
      },
      {
        id: 'console',
        label: 'Console Him',
        description: 'Be a good boss',
        effects: { reputation: 5, boostMorale: 5 },
      },
      {
        id: 'ignore',
        label: 'Pretend You Didn\'t See',
        description: 'Classic startup move',
        effects: {},
      },
    ],
  },
  {
    id: 'employee-burnout',
    title: 'Employee Burnout Crisis',
    description:
      "Your team is showing signs of burnout. Long hours, missed deadlines, and morale is dropping. Jared suggests mandatory time off.",
    probability: 0.12,
    triggerCondition: (state) => getEmployeeCount(state) >= 8,
    choices: [
      {
        id: 'time-off',
        label: 'Mandatory Time Off',
        description: 'Give the most tired staff a break',
        effects: { money: -5000, boostMorale: 20, paidLeave: 3 },
      },
      {
        id: 'push-harder',
        label: 'Push Through It',
        description: 'Startups require sacrifice',
        effects: { boostMorale: -15, reputation: -5 },
      },
      {
        id: 'hire-more',
        label: 'Hire More People',
        description: 'Recruit an engineer with at least 5 development',
        effects: { money: -6000, reputation: 10, hire: 6000 },
      },
    ],
  },
  {
    id: 'competitor-launch',
    title: 'Competitor Launches Similar Product',
    description:
      "Hooli just launched a product suspiciously similar to yours. Gavin Belson is on TV claiming they 'innovated first.'",
    probability: 0.09,
    triggerCondition: (state) => getTotalProjectsCompleted(state) >= 3,
    choices: [
      {
        id: 'sue',
        label: 'Threaten Legal Action',
        description: 'Fight back',
        effects: { money: -30000, reputation: 5 },
      },
      {
        id: 'innovate',
        label: 'Innovate Faster',
        description: 'Stay ahead of the competition',
        effects: { reputation: 15, researchPoints: 10 },
      },
      {
        id: 'ignore',
        label: 'Focus on Quality',
        description: 'Let the product speak',
        effects: { reputation: 10 },
      },
    ],
  },
  {
    id: 'media-interview',
    title: 'Tech Blog Wants an Interview',
    description:
      "TechCrunch wants to interview you about your AI lab. It's free publicity, but you'll need to prepare.",
    probability: 0.11,
    triggerCondition: (state) => getReputation(state) >= 15,
    choices: [
      {
        id: 'accept',
        label: 'Do the Interview',
        description: 'Free marketing',
        effects: { reputation: 20, money: -2000 },
      },
      {
        id: 'decline',
        label: 'Too Busy',
        description: 'Focus on building',
        effects: {},
      },
      {
        id: 'send-jared',
        label: 'Send Jared Instead',
        description: 'He loves this stuff',
        effects: { reputation: 10 },
      },
    ],
  },
  {
    id: 'first-lease',
    title: 'The Coworking Renewal',
    description:
      "Sunset Works wants a longer commitment on your suite. The new agreement includes a security deposit and a surprising number of clauses about kombucha.",
    probability: 0.09,
    triggerCondition: (state) => getOfficeSize(state) === 'small' && !hasSeenEvent(state, 'first-lease'),
    choices: [
      {
        id: 'sign',
        label: 'Sign the Lease',
        description: 'Stability beats chaos',
        effects: { money: -15000, reputation: 5 },
      },
      {
        id: 'negotiate',
        label: 'Negotiate Hard',
        description: 'Classic startup move',
        effects: { money: -8000, reputation: 2 },
      },
      {
        id: 'month-to-month',
        label: 'Month-to-Month',
        description: 'Keep flexibility',
        effects: { reputation: -3 },
      },
    ],
  },
  {
    id: 'it-closet',
    title: 'The Server Closet',
    description:
      'The shared IT closet at Sunset Works hums loudly enough to wake the startup next door. They claim they were brainstorming.',
    probability: 0.1,
    triggerCondition: (state) => getOfficeSize(state) === 'small' && !hasSeenEvent(state, 'it-closet'),
    choices: [
      {
        id: 'upgrade-ventilation',
        label: 'Upgrade Ventilation',
        description: 'Prevent heat issues',
        effects: { money: -6000, reputation: 3 },
      },
      {
        id: 'ignore',
        label: 'Ignore the Hum',
        description: 'What could go wrong?',
        effects: { reputation: -2 },
      },
    ],
  },
  {
    id: 'ops-manager',
    title: 'Operations Are Getting Real',
    description:
      "A full floor at Garden Loft means someone has to manage deliveries, repairs and the thermostat treaty. Jared found an operations firm.",
    probability: 0.08,
    triggerCondition: (state) => getOfficeSize(state) === 'medium' && !hasSeenEvent(state, 'ops-manager'),
    choices: [
      {
        id: 'hire',
        label: 'Contract the operations firm',
        description: 'Professionalize the chaos',
        effects: { money: -20000, reputation: 8 },
      },
      {
        id: 'delay',
        label: 'Delay the Hire',
        description: 'Keep lean a bit longer',
        effects: { reputation: -2 },
      },
    ],
  },
  {
    id: 'security-audit',
    title: 'Security Audit Required',
    description:
      "A big client requests a security audit before signing a mid-tier deal.",
    probability: 0.1,
    triggerCondition: (state) => getOfficeSize(state) === 'medium' && getReputation(state) >= 20,
    choices: [
      {
        id: 'audit',
        label: 'Do the Audit',
        description: 'Legitimize your stack',
        effects: { money: -12000, reputation: 10 },
      },
      {
        id: 'skip',
        label: 'Skip for Now',
        description: 'Move faster',
        effects: { reputation: -5 },
      },
    ],
  },
  {
    id: 'enterprise-request',
    title: 'Enterprise Feature Request',
    description:
      "A Fortune 500 buyer toured Skyline Floors. They want enterprise features before their next visit.",
    probability: 0.09,
    triggerCondition: (state) => getOfficeSize(state) === 'large' && getTotalProjectsCompleted(state) >= 3,
    choices: [
      {
        id: 'accept',
        label: 'Build It',
        description: 'Revenue and credibility',
        effects: { money: 80000, reputation: 10 },
      },
      {
        id: 'decline',
        label: 'Stay Product-First',
        description: 'Avoid feature creep',
        effects: { reputation: 5, researchPoints: 5 },
      },
    ],
  },
  {
    id: 'compliance-team',
    title: 'Compliance Team Onboarding',
    description:
      "Each team at Skyline Floors uses a different filing system. A compliance firm offers to get your records in order.",
    probability: 0.08,
    triggerCondition: (state) => getOfficeSize(state) === 'large' && getReputation(state) >= 35,
    choices: [
      {
        id: 'hire',
        label: 'Retain a compliance firm',
        description: 'Play it safe',
        effects: { money: -30000, reputation: 15 },
      },
      {
        id: 'lobby',
        label: 'Lobby Instead',
        description: 'Influence the rules',
        effects: { money: -20000, reputation: 5 },
      },
    ],
  },
  {
    id: 'campus-launch',
    title: 'Campus Launch Event',
    description:
      'Your campus grand opening is here. Press, investors, and competitors are watching.',
    probability: 0.07,
    triggerCondition: (state) => getOfficeSize(state) === 'campus' && privateCompany(state) &&
      (state.daysPlayed ?? 0) - (state.leaseStart ?? 0) <= 45 && !hasSeenEvent(state, 'campus-launch'),
    choices: [
      {
        id: 'big-launch',
        label: 'Go Big',
        description: 'PR blitz and fireworks',
        effects: { money: -50000, reputation: 25 },
      },
      {
        id: 'quiet-launch',
        label: 'Quiet Launch',
        description: 'Keep it focused',
        effects: { reputation: 10, researchPoints: 10 },
      },
    ],
  },
  {
    id: 'campus-traffic',
    title: 'Campus Traffic Problems',
    description:
      'Your campus traffic is out of control. The city wants a solution.',
    probability: 0.07,
    triggerCondition: (state) => getOfficeSize(state) === 'campus' && getEmployeeCount(state) >= 15,
    choices: [
      {
        id: 'shuttle',
        label: 'Run Shuttles',
        description: 'Operationally complex, politically smart',
        effects: { money: -25000, reputation: 10 },
      },
      {
        id: 'parking',
        label: 'Build Parking',
        description: 'Costly but straightforward',
        effects: { money: -40000 },
      },
    ],
  },
  {
    id: 'demo-day',
    title: 'Accelerator Demo Day',
    description:
      'An accelerator invites you to demo now that you have real momentum.',
    probability: 0.08,
    triggerCondition: (state) => isEarlyStage(state) && getProjectCount(state) >= 1 && !hasSeenEvent(state, 'demo-day'),
    choices: [
      {
        id: 'pitch',
        label: 'Pitch Confidently',
        description: 'Go for the headline',
        effects: { reputation: 12, money: 15000 },
      },
      {
        id: 'soft-pitch',
        label: 'Soft Launch',
        description: 'Low risk, lower reward',
        effects: { reputation: 6, researchPoints: 3 },
      },
    ],
  },
  {
    id: 'brand-partnership',
    title: 'Brand Partnership Offer',
    description:
      'A consumer brand wants to slap your AI badge on their product.',
    probability: 0.07,
    triggerCondition: (state) => isMidStage(state) && getReputation(state) >= 20 && !hasSeenEvent(state, 'brand-partnership'),
    choices: [
      {
        id: 'accept',
        label: 'Accept Deal',
        description: 'Revenue and visibility',
        effects: { money: 40000, reputation: 8 },
      },
      {
        id: 'decline',
        label: 'Protect the Brand',
        description: 'Stay focused on core mission',
        effects: { reputation: 5, researchPoints: 5 },
      },
    ],
  },
  {
    id: 'board-seat',
    title: 'Investor Board Seat',
    description:
      'Investors want a board seat in exchange for growth capital.',
    probability: 0.06,
    triggerCondition: (state) => isMidStage(state) && privateCompany(state) && getMoney(state) >= 150000 &&
      !!state.funding?.deals.some(deal => deal.cash > 0) && !state.funding.suspended && !hasSeenEvent(state, 'board-seat'),
    choices: [
      {
        id: 'accept',
        label: 'Grant the Seat',
        description: 'Sell 3% to the growth syndicate. Director approval adds seven days to a future IPO roadshow.',
        effects: { capital: 'board', money: 75000, reputation: 5 },
      },
      {
        id: 'decline',
        label: 'Keep Control',
        description: 'Maintain independence',
        effects: { reputation: 8 },
      },
    ],
  },
  {
    id: 'ipo-rumor',
    title: 'IPO Rumors Swirl',
    description:
      'The press is speculating about an IPO. The hype is real.',
    probability: 0.05,
    triggerCondition: (state) => isLateStage(state) && privateCompany(state) && getReputation(state) >= 60 && !hasSeenEvent(state, 'ipo-rumor'),
    choices: [
      {
        id: 'embrace',
        label: 'Embrace the Hype',
        description: 'Book a paid speaking tour. Your actual listing still needs a roadshow.',
        effects: { reputation: 20, money: 50000 },
      },
      {
        id: 'deny',
        label: 'Deny Everything',
        description: 'Keep building quietly',
        effects: { reputation: 8, researchPoints: 10 },
      },
    ],
  },
  {
    id: 'industry-award',
    title: 'Industry Award Nomination',
    description:
      'You are nominated for a major industry award in your category.',
    probability: 0.06,
    triggerCondition: (state) => isLateStage(state) && getTotalProjectsCompleted(state) >= 5 && !hasSeenEvent(state, 'industry-award'),
    choices: [
      {
        id: 'campaign',
        label: 'Campaign for It',
        description: 'Go all in on PR',
        effects: { money: -20000, reputation: 20 },
      },
      {
        id: 'humble',
        label: 'Stay Humble',
        description: 'Let the work speak',
        effects: { reputation: 10, researchPoints: 5 },
      },
    ],
  },
  {
    id: 'gpu-shortage',
    title: 'GPU Shortage Hits',
    description:
      'A global GPU shortage slows training and drives up compute costs.',
    probability: 0.08,
    triggerCondition: (state) => isMidStage(state) && !hasSeenEvent(state, 'gpu-shortage'),
    choices: [
      {
        id: 'pay-premium',
        label: 'Pay the Premium',
        description: 'Keep projects moving',
        effects: { money: -30000, reputation: 5 },
      },
      {
        id: 'slow-down',
        label: 'Slow Down Training',
        description: 'Save cash, lose momentum',
        effects: { reputation: -5, researchPoints: -5 },
      },
    ],
  },
  {
    id: 'export-controls',
    title: 'Chip Export Controls',
    description:
      'New export controls restrict access to advanced chips.',
    probability: 0.06,
    triggerCondition: (state) => isLateStage(state) && getCompletedResearchCount(state) >= 3 && !hasSeenEvent(state, 'export-controls'),
    choices: [
      {
        id: 'domestic',
        label: 'Source Domestically',
        description: 'More expensive, more reliable',
        effects: { money: -50000, reputation: 5 },
      },
      {
        id: 'optimize',
        label: 'Optimize Models',
        description: 'Work around constraints',
        effects: { researchPoints: 10, reputation: 3 },
      },
    ],
  },
  {
    id: 'open-source-sota',
    title: 'Open-Source Breakthrough',
    description:
      'A new open-source model sets a surprising benchmark.',
    probability: 0.07,
    triggerCondition: (state) => getCompletedResearchCount(state) >= 2 && !hasSeenEvent(state, 'open-source-sota'),
    choices: [
      {
        id: 'adopt',
        label: 'Adopt and Improve',
        description: 'Build on the momentum',
        effects: { researchPoints: 12, reputation: 6 },
      },
      {
        id: 'compete',
        label: 'Compete Head‑On',
        description: 'Proprietary edge',
        effects: { money: -15000, reputation: 8 },
      },
    ],
  },
  {
    id: 'data-leak',
    title: 'Training Data Leak',
    description:
      'A dataset used in training is found to contain sensitive data.',
    probability: 0.06,
    triggerCondition: (state) => getReputation(state) >= 20 && !hasSeenEvent(state, 'data-leak'),
    choices: [
      {
        id: 'purge',
        label: 'Purge and Re‑train',
        description: 'Do the right thing',
        effects: { money: -40000, reputation: 10 },
      },
      {
        id: 'downplay',
        label: 'Downplay It',
        description: 'Ride out the storm',
        effects: { reputation: -15 },
      },
    ],
  },
  {
    id: 'regulatory-update',
    title: 'AI Regulation Update',
    description:
      'New AI regulations require transparency reports.',
    probability: 0.06,
    triggerCondition: (state) => isLateStage(state) && getReputation(state) >= 30 && !hasSeenEvent(state, 'regulatory-update'),
    choices: [
      {
        id: 'comply',
        label: 'Comply Fully',
        description: 'Build trust',
        effects: { money: -20000, reputation: 12 },
      },
      {
        id: 'minimal',
        label: 'Minimal Compliance',
        description: 'Meet the letter, not the spirit',
        effects: { reputation: -5 },
      },
    ],
  },
];
