import { founderId } from './contributors';
import type { Employee } from '../store/gameStore';
import type { Contract } from './contracts';

export function eligibleForClient(contract: Contract, person: Employee) {
  return !person.career?.leaveUntil && (person.id !== founderId || contract.stream === 3);
}

export const clientSkills = ['development', 'research', 'creativity'] as const;

// Qualification uses the skills of employees actually at work. Capacity then
// depends on how much time each can give the client alongside other duties.
export function contractCrew(contract: Contract, employees: Employee[], available: Map<string, number>) {
  const present = employees.filter(e => eligibleForClient(contract, e) && available.has(e.id));
  const needs = contract.requiredSkills;
  const crew = new Set<string>();
  if (clientSkills.some(skill => present.reduce((sum, e) => sum + e.skills[skill], 0) < needs[skill])) return crew;

  // Fill the brief with free employees first. A small account should not
  // interrupt unrelated projects just because the company has grown.
  const remaining = { ...needs };
  present.sort((a, b) => available.get(b.id)! - available.get(a.id)! || Number(a.id === founderId) - Number(b.id === founderId));
  for (const person of present) {
    crew.add(person.id);
    for (const skill of clientSkills) remaining[skill] -= person.skills[skill] * available.get(person.id)!;
    if (clientSkills.every(skill => remaining[skill] <= 1e-8)) break;
  }
  return crew;
}
