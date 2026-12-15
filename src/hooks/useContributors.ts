import { useMemo } from "react";
import { contributors } from "../data/contributors";
import { useGameStore } from "../store/gameStore";

export function useContributors() {
  const employees = useGameStore(s => s.employees);
  const founder = useGameStore(s => s.founder);
  return useMemo(() => contributors({ employees, founder }), [employees, founder]);
}
