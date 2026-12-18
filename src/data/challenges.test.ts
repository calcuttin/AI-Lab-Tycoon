import { expect, it } from 'vitest';
import { generateWeeklyChallenge } from './challenges';

// Day 13 has one workday left in the week. Without a grant the engineer
// produces 4.25 units that day and the researcher produces 1 unit.
function lastDay(department: 'engineering' | 'research', expires: number) {
  const building = department === 'engineering';
  return generateWeeklyChallenge(1, {
    founder: null, money: 0, contracts: [], unlockedTechnologies: [], policy: 'balanced',
    employees: [{
      id: 'alex', name: 'Alex', role: building ? 'engineer' : 'researcher',
      skills: { research: 5, development: 5, creativity: 5, management: 5 },
      morale: 100, salary: 5000, traits: [],
    }],
    office: {
      size: 'medium', level: 5, rent: 0, rooms: [], installedUpgrades: [], gridWidth: 10, gridHeight: 10,
      upgrades: { computers: 0, coffeeMachines: 0, serverRacks: 0, meetingRooms: 0, napPods: 0 },
      organization: { members: { alex: department }, grants: { [department]: expires } },
    },
    projects: building ? [{
      id: 'chat', name: 'Chatbot', type: 'chatbot-basic', complexity: 'simple',
      progress: 25.73, maxProgress: 30, team: ['alex'], quality: 2, marketAppeal: 3,
    }] : [],
    researchNodes: building ? [] : [{
      id: 'study', name: 'Study', description: '', cost: 0, timeRequired: 10, progress: 8.99,
      unlocked: true, completed: false, prerequisites: [], unlocks: [],
    }],
  }, 13);
}

it.each([
  ['engineering', 'complete_projects'],
  ['research', 'complete_research'],
] as const)('offers a last-day finish only while the %s grant makes it achievable', (department, goal) => {
  expect(lastDay(department, 14)?.goalType).toBe(goal);
  expect(lastDay(department, 13)).toBeNull();
});
