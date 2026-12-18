import type { Employee, Office } from '../store/gameStore';
import type { OfficeSizeId } from './officeLayouts';
import { identitySeed } from './employeeIdentity';

export const departmentNames = {
  engineering: 'Engineering',
  research: 'AI Research',
  design: 'Product & Design',
  sales: 'Sales',
  it: 'IT & Infrastructure',
  people: 'People & Culture',
  marketing: 'Marketing',
  success: 'Customer Success',
  finance: 'Finance',
  security: 'Security & Compliance',
  legal: 'Legal',
  strategy: 'Corporate Strategy',
};
export type Department = keyof typeof departmentNames;
export const departmentIds = Object.keys(departmentNames) as Department[];
export const isDepartment = (id: unknown): id is Department =>
  typeof id === 'string' && Object.hasOwn(departmentNames, id);

const sizeLevels: Record<OfficeSizeId, number> = {
  hacker_den: 1, house: 2, small: 3, half: 4, medium: 5, large: 6, building: 7, campus: 8,
};
const unlockedAt: Record<Department, number> = {
  engineering: 1, research: 2, design: 3, sales: 4, it: 5, people: 5, marketing: 6,
  success: 6, finance: 6, security: 7, legal: 7, strategy: 8,
};

export const departmentUnlocked = (id: Department, size: OfficeSizeId) =>
  sizeLevels[size] >= unlockedAt[id];

// A profession still determines project skills. Use a stable home team for
// seating, unaffected by roster order, and let explicit transfers override it.
const homeTeams: Record<Employee['role'], Department[]> = {
  engineer: ['engineering', 'engineering', 'engineering', 'engineering', 'it', 'security'],
  researcher: ['research'],
  designer: ['design', 'design', 'design', 'marketing'],
  manager: ['sales', 'sales', 'people', 'finance', 'legal', 'strategy'],
  intern: ['engineering', 'success', 'people', 'design'],
};

export function departmentFor(
  person: Partial<Pick<Employee,'id'|'role'>>,
  office: Pick<Office, 'size'|'organization'>,
): Department {
  const selected = person.id && office.organization?.members?.[person.id];
  if (isDepartment(selected) && departmentUnlocked(selected, office.size)) return selected;
  // A legacy save may contain a role outside the current recruiting pool.
  const role = person.role ?? 'engineer';
  if (!Object.hasOwn(homeTeams, role)) return 'engineering';
  const homes = homeTeams[role];
  const preferred = homes[person.id ? identitySeed(person.id) % homes.length : 0];
  if (departmentUnlocked(preferred, office.size)) return preferred;
  return departmentUnlocked(homes[0], office.size) ? homes[0] : 'engineering';
}
