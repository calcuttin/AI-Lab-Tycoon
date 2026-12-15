import { choosePortrait } from "./employeeIdentity";
import { communities, designSchools, startups, universities, type Experience, type Founder } from './founder';
import type { Employee } from "../store/gameStore";

let employeeCounter = 0;

const generateRandomName = (staff: Employee[], founder?: Founder | null) => {
  const firstNames = [
    "Alex",
    "Jordan",
    "Sam",
    "Taylor",
    "Casey",
    "Morgan",
    "Riley",
    "Quinn",
    "Drew",
    "Jamie",
  ];
  const lastNames = [
    "Chen",
    "Patel",
    "Kim",
    "Rodriguez",
    "Singh",
    "Martinez",
    "Nguyen",
    "Brown",
    "Lee",
    "Wang",
  ];
  const names = new Set(staff.map(person => person.name));
  if (founder) names.add(founder.name);
  const combinations = firstNames.length * lastNames.length;
  const start = Math.floor(Math.random() * combinations);
  for (let offset = 0; offset < combinations; offset++) {
    const index = (start + offset) % combinations;
    const name = firstNames[Math.floor(index / lastNames.length)] + " " + lastNames[index % lastNames.length];
    if (!names.has(name)) return name;
  }
  return firstNames[start % firstNames.length] + " " + lastNames[start % lastNames.length];
};

export const roles = ['researcher', 'engineer', 'designer', 'manager', 'intern'] as const;

export type CandidateSource = 'all' | 'campus' | 'startup' | 'network';
type Search = { founder?: Founder | null; experienced?: boolean; source?: CandidateSource };
const specialties = { researcher: 'research', engineer: 'development', designer: 'creativity', manager: 'management', intern: 'development' } as const;
const fields = {
  engineer: 'Computer science', researcher: 'Applied mathematics', manager: 'Business administration',
  designer: 'Interaction design', intern: 'Information systems',
};
const studioFields = {
  engineer: 'Creative coding', researcher: 'Design research', manager: 'Design management',
  designer: 'Interaction design', intern: 'Digital media',
};
const work = {
  engineer: ['rebuilt billing during a live migration', 'kept checkout online through a surprise TV appearance', 'replaced a daily four-hour import with a two-minute sync'],
  researcher: ['halved training time on a shoestring budget', 'caught a benchmark bug the night before demo day', 'built a speech dataset with local librarians'],
  manager: ['kept two teams shipping through a merger', 'opened the first overseas support desk', 'took a pilot from three stores to a national rollout'],
  designer: ['redesigned onboarding after sitting in on support calls', 'tested a voice interface on a crowded bus', 'made checkout work with a screen reader'],
  intern: ['automated the weekly customer feedback report', 'found the bug behind a year of duplicate emails', 'ran usability sessions at the farmers market'],
};
function sample(items: string[]) {
  return items[Math.floor(Math.random() * items.length)];
}

function education(role: Employee['role'], { founder, experienced, source }: Search): Experience {
  const referral = founder && source === 'network' ? founder : null;
  const veteran = experienced && source !== 'campus' &&
    (source === 'startup' || referral?.origin === 'operator' || Math.random() < .6);
  const school = referral?.origin === 'academic' || referral?.origin === 'designer'
    ? referral.network : sample(role === 'designer' ? designSchools : universities);
  return {
    school, field: designSchools.includes(school) ? studioFields[role] : fields[role],
    community: referral?.origin === 'maker' ? referral.network : Math.random() < .35 ? sample(communities) : undefined,
    formerStartup: veteran ? referral?.origin === 'operator' ? referral.network : sample(startups) : undefined,
    previousWork: veteran ? sample(work[role]) : undefined,
  };
}

export const generateRandomEmployee = (staff: Employee[] = [], requestedRole?: Employee['role'], search: Search = {}): Employee => {
  const role = requestedRole ?? roles[Math.floor(Math.random() * roles.length)];

  const baseSkills = {
    research: Math.floor(Math.random() * 5) + 1,
    development: Math.floor(Math.random() * 5) + 1,
    creativity: Math.floor(Math.random() * 5) + 1,
    management: Math.floor(Math.random() * 5) + 1,
  };

  const experience = education(role, search);
  const skill = specialties[role];
  if (role !== 'intern') baseSkills[skill] = Math.max(3, baseSkills[skill]);
  // Experience raises the specialty and therefore the normal salary calculation.
  if (experience.formerStartup) baseSkills[skill]++;
  const totalSkill = Object.values(baseSkills).reduce((a, b) => a + b, 0);
  const salary = Math.floor(totalSkill * 500);

  const traits = [
    "Coffee Addict",
    "Burnout Risk",
    "Genius",
    "Overpromiser",
  ].filter(() => Math.random() > 0.7);

  employeeCounter++;

  const id = `emp-${Date.now()}-${employeeCounter}-${Math.random().toString(36).substr(2, 9)}`;
  return {
    id, experience, portrait: choosePortrait(id, staff),
    name: generateRandomName(staff, search.founder),
    role,
    skills: baseSkills,
    salary,
    morale: 70 + Math.floor(Math.random() * 30),
    traits,
  };
};
