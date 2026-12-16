export type CompanyPhaseId =
  | 'startup'
  | 'growth'
  | 'scale'
  | 'unicorn'
  | 'empire'
  | 'legend';

export interface CompanyPhase {
  id: CompanyPhaseId;
  name: string;
  description: string;
  icon: string;
  requirement: {
    revenue?: number;
    reputation?: number;
    employees?: number;
    projectsCompleted?: number;
    researchCompleted?: number;
  };
  rewards: {
    passiveIncomeBonus?: number; // multiplier e.g. 1.1 = +10%
    reputationGain?: number;
  };
}

export const companyPhases: CompanyPhase[] = [
  {
    id: 'startup',
    name: 'Startup',
    description: 'Just getting started. Every empire begins here.',
    icon: '🌱',
    requirement: {},
    rewards: {},
  },
  {
    id: 'growth',
    name: 'Growth Stage',
    description: 'You have traction. Investors are starting to notice.',
    icon: '📈',
    requirement: { revenue: 125_000, reputation: 25, employees: 3, projectsCompleted: 3, researchCompleted: 1 },
    rewards: { passiveIncomeBonus: 1.05, reputationGain: 10 },
  },
  {
    id: 'scale',
    name: 'Scale-Up',
    description: 'Scaling the team and the vision. The market is listening.',
    icon: '🚀',
    requirement: { revenue: 1_500_000, reputation: 75, employees: 10, projectsCompleted: 8, researchCompleted: 3 },
    rewards: { passiveIncomeBonus: 1.1, reputationGain: 15 },
  },
  {
    id: 'unicorn',
    name: 'Unicorn',
    description: '$1B+ valuation energy. You are the disruptor.',
    icon: '🦄',
    requirement: { revenue: 9_000_000, reputation: 150, employees: 25, projectsCompleted: 12, researchCompleted: 6 },
    rewards: { passiveIncomeBonus: 1.25, reputationGain: 25 },
  },
  {
    id: 'empire',
    name: 'Empire',
    description: 'Industry-defining. Your lab is the standard.',
    icon: '🏛️',
    requirement: { revenue: 48_000_000, reputation: 300, employees: 50, projectsCompleted: 15, researchCompleted: 9 },
    rewards: { passiveIncomeBonus: 1.5, reputationGain: 50 },
  },
  {
    id: 'legend',
    name: 'Legend',
    description: 'The endless frontier. There is no ceiling.',
    icon: '♾️',
    requirement: { revenue: 100_000_000, reputation: 500, employees: 100, projectsCompleted: 17, researchCompleted: 12 },
    rewards: { passiveIncomeBonus: 2, reputationGain: 100 },
  },
];
