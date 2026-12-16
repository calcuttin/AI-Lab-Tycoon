import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '../store/gameStore';

// Keep the planning screens subscribed to the same staffing inputs as a day tick.
export function useWorkload() {
  return useGameStore(useShallow(s => ({
    employees: s.employees, founder: s.founder, projects: s.projects, contracts: s.contracts,
    applied: s.applied, researchNodes: s.researchNodes, unlockedTechnologies: s.unlockedTechnologies,
  })));
}
