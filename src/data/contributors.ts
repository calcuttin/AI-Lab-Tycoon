import type { Employee, GameState } from "../store/gameStore";
import type { FounderProfile, Origin } from "./founder";

// A stable project and desk identity that survives edits to the founder profile.
// Keep this projection out of payroll, employee requests and hiring milestones.
export const founderId = "founder";
const specialties: Record<Origin, Pick<Employee, "role" | "skills">> = {
  maker: { role: "engineer", skills: { development: 6, research: 3, creativity: 4, management: 2 } },
  academic: { role: "researcher", skills: { development: 4, research: 7, creativity: 3, management: 2 } },
  designer: { role: "designer", skills: { development: 4, research: 3, creativity: 7, management: 2 } },
  operator: { role: "manager", skills: { development: 3, research: 2, creativity: 4, management: 7 } },
};

export function founderMember(profile: FounderProfile): Employee {
  return {
    id: founderId, name: profile.name, portraitId: profile.portrait,
    ...specialties[profile.origin], salary: 0, morale: 100, traits: [],
  };
}

export function contributors({ employees, founder }: Pick<GameState, "employees"> & Partial<Pick<GameState, "founder">>) {
  return founder ? [founderMember(founder), ...employees] : employees;
}
