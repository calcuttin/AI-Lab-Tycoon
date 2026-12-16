import { founderId } from './contributors';
import type { Employee } from '../store/gameStore';
import type { Contract } from './contracts';

export function eligibleForClient(contract: Contract, person: Employee) {
  return !person.career?.leaveUntil && (person.id !== founderId || contract.stream === 3);
}

export const shiftLength = 7;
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
  // Keep a crew together for a week of actual work. An exhausted teammate
  // can hand off earlier. Always fill remaining skill gaps, even on small teams.
  const current = new Set(contract.crewIds);
  const energy = (e: Employee) => e.life?.energy ?? 85;
  present.sort((a, b) => available.get(b.id)! - available.get(a.id)! ||
    Number(a.id === founderId) - Number(b.id === founderId) ||
    Number(energy(a) < 40) - Number(energy(b) < 40) ||
    Number(current.has(b.id)) - Number(current.has(a.id)) ||
    (a.life?.lastClientDay ?? -1) - (b.life?.lastClientDay ?? -1) ||
    energy(b) - energy(a));
  for (const person of present) {
    crew.add(person.id);
    for (const skill of clientSkills) remaining[skill] -= person.skills[skill] * available.get(person.id)!;
    if (clientSkills.every(skill => remaining[skill] <= 1e-8)) break;
  }
  return crew;
}
