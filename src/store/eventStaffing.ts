import type { EventChoice } from '../data/events';
import { getLayoutById } from '../data/officeLayouts';
import { generateRandomEmployee } from '../data/recruiting';
import { calculateUpgradeBonuses } from './bonuses';
import type { Employee, GameState } from './gameStore';
import { lifeOf, onboard, remember } from './teamStories';

type Staff = Pick<GameState, 'office' | 'employees'>;

export function hasSeat({ office, employees }: Staff) {
  return employees.length < getLayoutById(office.size)!.baseCapacity + calculateUpgradeBonuses(office.installedUpgrades).capacity;
}

export function staffingPlan({ hire, paidLeave }: EventChoice['effects'], state: Staff) {
  if (hire) return {
    issue: hasSeat(state) ? null : 'Needs an open desk',
    detail: 'One engineer · $' + hire.toLocaleString('en-US') + '/month · one desk',
  };
  if (paidLeave) {
    const people = state.employees.filter(p => !p.career?.leaveUntil && !p.career?.request && !p.career?.dispute)
      .sort((a,b) => lifeOf(a).energy - lifeOf(b).energy).slice(0, 2);
    return {
      people, days: paidLeave,
      issue: people.length ? null : 'Nobody is available for leave',
      detail: people.length ? people.map(p => p.name).join(' and ') + ' · ' + paidLeave + ' paid days away from work' : '',
    };
  }
  return {};
}

export function eventHire(state: GameState, salary: number, poached: boolean) {
  const person = generateRandomEmployee(state.employees, 'engineer', { founder: state.founder, experienced: true, source: 'startup' });
  person.salary = salary;
  person.skills.development = Math.max(person.skills.development, poached ? 7 : 5);
  if (poached && person.experience) person.experience.formerStartup = 'Hooli';
  return person;
}

export function withHire(state: GameState, employee: Employee) {
  const count = (progress: GameState['dailyChallengeProgress']) =>
    ({ ...progress, hire_employees: (progress.hire_employees ?? 0) + 1 });
  return {
    employees: [...state.employees, onboard(employee, state.daysPlayed)],
    dailyChallengeProgress: count(state.dailyChallengeProgress),
    weeklyChallengeProgress: count(state.weeklyChallengeProgress),
  };
}

export function onBreak(employee: Employee, day: number, days: number) {
  return { ...employee, career: { ...employee.career, rested: day, leaveUntil: day + days },
    life: remember(lifeOf(employee), day, 'The team covered my work so I could take a break.') };
}
