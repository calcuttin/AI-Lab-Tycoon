import { officeName } from "./officeLayouts";
import { workspaceFor, type Workspace } from "./workspace";
import { companyNameFrom } from './company';
import { staffPortraitIds, type StaffPortraitId } from './staffPortraits';
import type { Employee, GameState } from '../store/gameStore';

export const universities = ['UC Berkeley', 'Stanford University', 'San José State', 'Carnegie Mellon', 'MIT', 'Georgia Tech', 'University of Waterloo', 'Howard University'];
export const designSchools = ['California College of the Arts', 'RISD', 'ArtCenter', 'Parsons'];
export const communities = ['Oakland Makers Guild', 'Mission Hack Night', 'South Bay Repair Club', 'Sunset Code Co-op'];
export const startups = ['ParcelPilot', 'Loopwell', 'Pocket Orchard', 'Cloud Canoe', 'Tiny Atlas', 'Layer Cake', 'Sprocket Health', 'Threadbare'];

export const backgrounds = {
  maker: {
    title: 'Self-taught builder', label: 'Community', contacts: communities,
    bio: 'You learned to code fixing the ticket printer at a neighborhood movie theater.',
    perk: 'Save 10% on employee training.',
    visitor: 'the projectionist who gave you a key to the booth',
    pitch: 'The theater still runs your first program. The manager wants to buy it outright, bugs and all.',
    choice: 'Sell the ticketing code', reward: { money: 3800 },
    outcome: 'Your first exit comes with a lifetime supply of popcorn.',
  },
  academic: {
    title: 'Lab researcher', label: 'University', contacts: universities,
    bio: 'You left a half-written dissertation and a campus lab with a suspiciously warm server closet.',
    perk: 'Earn 3 research points per completed study.',
    visitor: 'your old thesis advisor',
    pitch: 'Your advisor has found a spare GPU grant. The application is due yesterday. You still have the template.',
    choice: 'Revive your thesis project', reward: { researchPoints: 8 },
    outcome: 'The grant comes through. Your advisor has already added their name to the paper.',
  },
  designer: {
    title: 'Product designer', label: 'Design school', contacts: designSchools,
    bio: 'Your prototype beat the winning submission in a user test. You kept the rejection letter.',
    perk: 'Earn 3 extra reputation per product launch.',
    visitor: 'your harshest studio critic',
    pitch: 'The graduation show needs one more exhibit. Your unfinished prototype qualifies as interactive art.',
    choice: 'Stage a public demo', reward: { reputation: 9 },
    outcome: 'Three visitors ask to buy it. One asks what it says about loneliness.',
  },
  operator: {
    title: 'Startup veteran', label: 'Previous startup', contacts: startups,
    bio: 'You handed back the keys after the last pivot. Your old team still has a group chat.',
    perk: 'Lower the reputation needed to negotiate by 10 points.',
    visitor: 'the cofounder who shut down your last startup',
    pitch: 'The liquidation auction starts at noon. A former colleague has saved you the last customer list and the good swivel chair.',
    choice: 'Call the customers who opted in', reward: { money: 2000, reputation: 4 },
    outcome: 'Two customers return your call. The swivel chair is still under warranty.',
  },
};

export type Origin = keyof typeof backgrounds;
export type FounderProfile = {
  name: string;
  portrait: StaffPortraitId;
  origin: Origin;
  network: string;
  mission: string;
};
export const defaultFounder: FounderProfile = {
  name: 'Alex Rivera', portrait: 'staff-12', origin: 'maker', network: communities[0], mission: '',
};
export const missionLimit = 90;
export const chapterTitles = [
  'The call you almost ignored', 'The second key', 'Your name in the credits',
  'The offer on the napkin', 'The empty chair', 'What you leave behind',
];
export type FounderEntry = { choice: string; label: string; day: number; outcome: string };
export type Founder = FounderProfile & { journal: FounderEntry[]; workspace?:Workspace };

export function founderFrom(profile?: Partial<FounderProfile> | null): FounderProfile {
  const origin = profile?.origin && Object.hasOwn(backgrounds, profile.origin) ? profile.origin : defaultFounder.origin;
  const contacts = backgrounds[origin].contacts;
  return {
    origin, network: profile?.network && contacts.includes(profile.network) ? profile.network : contacts[0],
    name: companyNameFrom(profile?.name) || defaultFounder.name,
    portrait: profile?.portrait && staffPortraitIds.includes(profile.portrait) ? profile.portrait : defaultFounder.portrait,
    mission: typeof profile?.mission === 'string' ? profile.mission.replace(/\s+/gu, ' ').trim().slice(0, missionLimit) : '',
  };
}

export function restoreFounder(saved?: Founder | null): Founder | null {
  if (!saved || typeof saved !== 'object') return null;
  const journal: FounderEntry[] = [];
  if (Array.isArray(saved.journal)) {
    for (const entry of saved.journal.slice(0, chapterTitles.length)) {
      if (!entry || typeof entry.label !== 'string' || typeof entry.choice !== 'string' ||
          typeof entry.outcome !== 'string' || !Number.isInteger(entry.day)) break;
      journal.push(entry);
    }
  }
  return { ...founderFrom(saved), journal, ...(saved.workspace ? {workspace:workspaceFor(journal.length,saved.workspace)} : {}) };
}

export type Experience = {
  school: string;
  field: string;
  community?: string;
  formerStartup?: string;
  previousWork?: string;
};

export function inNetwork(person: Employee, founder: Founder | null) {
  const experience = person.experience;
  return !!founder && !!experience && [experience.school, experience.community, experience.formerStartup].includes(founder.network);
}

export function networkDiscount(founder: Founder) {
  return founder.journal[1]?.choice === 'referrals' ? 30 : 15;
}

export function signingTerms(person: Employee, founder: Founder | null) {
  const discount = founder && inNetwork(person, founder) ? networkDiscount(founder) : 0;
  const morale = founder?.journal[1]?.choice === 'mentors' ? Math.min(5, 100 - person.morale) : 0;
  return { discount, morale, cost: Math.round(person.salary * (100 - discount) / 100) };
}

export function trainingCost(skill: keyof Employee['skills'], founder: Founder | null) {
  const price = { development: 5000, research: 5000, creativity: 3000, management: 4000 }[skill];
  return founder?.origin === 'maker' ? price * .9 : price;
}

export function pitchBonus(founder: Founder | null) {
  return (founder?.origin === 'operator' ? 10 : 0) + (founder?.journal[2]?.choice === 'press' ? 5 : 0);
}

type Company = Pick<GameState, 'founder' | 'employees' | 'companyName' | 'totalProjectsCompleted' | 'shippedProducts' | 'office' | 'funding'>;
export function chapterGoal(s: Company) {
  const chapter = s.founder?.journal.length ?? 0;
  if (chapter === 1 && !s.employees.length) return 'Hire your first teammate';
  if (chapter === 2 && !s.totalProjectsCompleted) return 'Ship your first product';
  if (chapter === 3 && !s.funding.deals.some(deal => deal.cash > 0) && s.totalProjectsCompleted < 3) return 'Sign a funding deal or ship three products';
  if (chapter === 4 && s.employees.length < 6 && s.office.level < 4) return 'Grow to six people or move to West Wing';
  if (chapter === 5 && s.office.level < 6 && s.totalProjectsCompleted < 10) return 'Move to Skyline Floors or ship ten products';
  if (chapter >= chapterTitles.length) return 'Story complete';
  return null;
}

type Reward = { money?: number; reputation?: number; researchPoints?: number; morale?: number };
function choice(id: string, label: string, reward: Reward, outcome: string, perk?: string) {
  return { id, label, reward, outcome, perk };
}

export function founderChapter(s: Company) {
  const f = s.founder;
  if (!f || chapterGoal(s)) return null;
  const b = backgrounds[f.origin];
  const [first, second, third, fourth, fifth] = f.journal;
  const product = s.shippedProducts[0]?.name ?? 'your first release';
  const teammate = s.employees[0];
  const name = f.name.split(' ')[0];
  const mission = f.mission.replace(/[.!?]+$/u, '') || 'make something worth keeping';
  switch (f.journal.length) {
    case 0: return {
      text: 'Before anyone knew ' + s.companyName + ', you knew ' + b.visitor + '. An old number flashes on your phone. “' + name + ', still trying to ' + mission + '?” ' + b.pitch,
      choices: [
        choice('past', b.choice, b.reward, b.outcome),
        choice('independent', 'Take a weekend consulting job instead', { money: 1800, researchPoints: 2 },
          'You spend Saturday making a spreadsheet load faster. It pays for the first month of coffee.'),
      ],
    };
    case 1: return {
      text: teammate.name + ' is making a copy of the office key. ' +
        (inNetwork(teammate, f) ? 'You both know people at ' + f.network + '. ' :
          teammate.experience ? 'They offer to reach out to friends from ' + (teammate.experience.formerStartup ?? teammate.experience.school) + '. ' :
            'You met through a cold introduction. ') +
        (first.choice === 'past' ? 'Your old contacts want to refer their friends.' : 'That weekend client wants to refer a cousin.') +
        ' “How are we picking the people who get the next key?”',
      choices: [
        choice('referrals', 'Start a referral circle', {}, teammate.name + ' sets up an introductions thread. Three people immediately ask about parking.', 'Network signing discount rises from 15% to 30%.'),
        choice('mentors', 'Pair each new hire with a mentor', { morale: 3 }, teammate.name + ' writes the first onboarding guide. Step one is where the bathroom is.', 'Future hires start with +5 morale, up to 100.'),
      ],
    };
    case 2: return {
      text: 'A reporter wants the origin story of ' + product + '. “Give me one face for the cover.” ' +
        (second.choice === 'mentors' ? 'Your mentors want the newest hire in the photo.' : 'The referral thread has already nominated eleven people.') +
        ' The photographer has booked exactly one chair.',
      choices: [
        choice('press', 'Sit for the cover', { reputation: 6 }, 'The magazine calls you an overnight success. You frame it next to the first unpaid invoice.', 'Investor reputation requirements drop by 5.'),
        choice('team', 'Put the whole team in the credits', { morale: 9, researchPoints: 4 }, 'Everyone signs the first release poster. Someone signs it twice to test for duplicates.'),
      ],
    };
    case 3: return {
      text: (s.funding.deals.some(deal => deal.cash > 0) ? 'After your funding round, ' : 'After three launches without a funding deal, ') +
        b.visitor + ' slides a napkin across the table. It says “exclusive rights” and has a number on the back. ' +
        (third.choice === 'press' ? 'They brought your magazine cover.' : 'They want every signature from the release poster.'),
      choices: [
        choice('license', 'Sell a limited license', { money: 12500, reputation: -3 }, 'You keep the core product. Legal keeps the napkin in a climate-controlled drawer.'),
        choice('share', 'Publish the underlying research', { researchPoints: 12, reputation: 8 }, 'An independent developer fixes a six-month bug before your post finishes uploading.'),
      ],
    };
    case 4: return {
      text: 'There is an empty chair at the leadership table. ' + (fourth.choice === 'license' ? 'Your licensee wants a seat.' : 'The developer who fixed the public release wants a voice.') +
        ' Someone has taped your original promise to the back of it. “' + mission + '.”',
      choices: [
        choice('staff', 'Reserve it for a rotating staff delegate', { morale: 10, reputation: 5 }, 'The first delegate cuts three meetings. The second proposes a fourth to discuss it.'),
        choice('customers', 'Invite a paying customer each month', { money: 8500, researchPoints: 6 }, 'The first guest cancels a feature and doubles their order in the same sentence.'),
      ],
    };
    default: return {
      text: 'A documentary crew arrives at ' + officeName(s.office.size, s.companyName) +
        (s.office.size === 'hacker_den' ? ' to film your original workbench. ' : ' with a replica of your first garage workbench. ') + (fifth.choice === 'staff' ? 'Your staff delegate' : 'Your first guest customer') +
        ' hands you the original key. “' + name + ', what do you want people to remember about ' + s.companyName + '?”',
      choices: [
        choice('school', 'Give the keys to the next generation', { reputation: 20, researchPoints: 15 }, 'Friends from ' + f.network + ' open a workshop in your name. On its first day a kid asks why the old server has a cup holder.'),
        choice('indie', 'Fund an independent team inside the company', { morale: 14, money: 18000 }, 'The new team lands a pilot for a project you once rejected. Their first office is the garage.'),
      ],
    };
  }
}
