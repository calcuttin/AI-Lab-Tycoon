import { moveEstablishedCompany } from '../testing/lease';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyEmployeeMoraleForDay,
  calculateDailyFinance,
  computeCombinedBonuses,
  computePhaseTransition,
  getChallengeNotifications,
  getPhaseNotification,
  getProjectCompletionNotifications,
  isAchievementUnlocked,
  evolveCompetitors,
  pickRandomEvent,
  updateContractsForDay,
  updateChallengesForDay,
  useGameStore,
  type Employee,
  type Project,
  type ResearchNode,
} from './gameStore';
import { getInitialContracts } from '../data/contracts';

describe('gameStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useGameStore.getState().initializeGame();
  });

  it('leaves opening play uninterrupted and separates seed cash from revenue', () => {
    const state = useGameStore.getState();
    state.syncStoryMilestones();
    expect(useGameStore.getState().activeStoryMilestone).toBeNull();
    expect(isAchievementUnlocked('100k', state)).toBe(false);
    useGameStore.setState({ money: 30, totalRevenueEver: 100_000 });
    state.syncStoryMilestones();
    expect(useGameStore.getState().activeStoryMilestone?.id).toBe('first-100k');
    expect(isAchievementUnlocked('100k', useGameStore.getState())).toBe(true);
  });

  it('settles cash and reputation chains once, even when a milestone was already open', () => {
    const game = useGameStore.getState;
    useGameStore.setState({ money: 495_000, reputation: 20, totalProjectsCompleted: 3 });
    game().syncStoryMilestones();
    expect(game().money).toBe(500_000);
    expect(game().reputation).toBe(25);
    expect(game().activeStoryMilestone?.id).toBe('first-ship');
    expect(game().activeStoryMilestone?.additional?.map(m => m.title))
      .toEqual(expect.arrayContaining(['Rising Star', 'Going Viral', 'Serious Money']));
    useGameStore.setState({ reputation: 50 });
    game().syncStoryMilestones();
    game().saveGame();
    expect(game().loadGame()).toBe(true);
    expect(game().money).toBe(510_000);
    expect(game().activeStoryMilestone?.additional?.map(m => m.title)).toContain('Industry Player');
    game().dismissStoryMilestone();
    game().syncStoryMilestones();
    expect(game().activeStoryMilestone).toBeNull();
    expect(game().money).toBe(510_000);
  });

  it('keeps the player’s company name through moves, renames, saves and prestige', () => {
    const game = useGameStore.getState;
    game().initializeGame('  Lime   Street  ');
    moveEstablishedCompany();
    expect(game().companyName).toBe('Lime Street');
    const money = game().money;
    game().renameCompany('Echo & Co.');
    game().renameCompany('   ');
    game().renameCompany('x'.repeat(33));
    expect(game().companyName).toBe('Echo & Co.');
    game().initializeGame();
    expect(game().loadGame()).toBe(true);
    expect(game()).toMatchObject({ companyName: 'Echo & Co.', money, office: { size: 'house' } });
    useGameStore.setState({ companyPhase: 'scale' });
    expect(game().prestigeReset()).toBe(true);
    expect(game().companyName).toBe('Echo & Co.');
  });

  it('opens legacy saves without carrying over a different company’s name', () => {
    const game = useGameStore.getState;
    localStorage.setItem('aiLabTycoonSave', JSON.stringify({
      currentDate: '2025-01-02', money: 75000, reputation: 0, researchPoints: 0,
    }));
    game().initializeGame('Another startup');
    expect(game().loadGame()).toBe(true);
    expect(game().companyName).toBe('AI Lab');
    expect(game().money).toBe(75000);
  });

  it('saves and loads core state', () => {
    useGameStore.setState({ money: 12345, reputation: 42 });
    useGameStore.getState().saveGame();

    useGameStore.setState({ money: 0, reputation: 0 });
    const loaded = useGameStore.getState().loadGame();

    expect(loaded).toBe(true);
    const state = useGameStore.getState();
    expect(state.money).toBe(12345);
    expect(state.reputation).toBe(42);
  });

  it('autosaves with schema version 1.2', () => {
    useGameStore.getState().saveGame();
    const saved = JSON.parse(localStorage.getItem('aiLabTycoonSave')!);
    expect(saved.version).toBe('1.2');
    expect(saved.savedAt).toBeTruthy();
  });

  it('advanceDay updates employees immutably', () => {
    const employee: Employee = {
      id: 'emp-1',
      name: 'Test Employee',
      role: 'engineer',
      skills: { research: 1, development: 5, creativity: 2, management: 0 },
      salary: 1000,
      morale: 50,
      traits: [],
    };

    const project: Project = {
      id: 'proj-1',
      name: 'Test Project',
      type: 'chatbot-basic',
      complexity: 'simple',
      progress: 0,
      maxProgress: 10,
      team: [employee.id],
      quality: 1,
      marketAppeal: 5,
    };

    const office = useGameStore.getState().office;
    useGameStore.setState({
      isPaused: false,
      employees: [employee],
      projects: [project],
      office: {
        ...office,
        rooms: [],
        installedUpgrades: [],
        upgrades: { computers: 0, coffeeMachines: 0, serverRacks: 0, meetingRooms: 0, napPods: 0 },
      },
    });

    const prevEmployee = useGameStore.getState().employees[0];
    const prevMorale = prevEmployee.morale;

    useGameStore.getState().advanceDay();

    const nextEmployee = useGameStore.getState().employees[0];
    expect(nextEmployee).not.toBe(prevEmployee);
    expect(prevEmployee.morale).toBe(prevMorale);
  });

  it('unlocks research nodes immutably on completed research', () => {
    const nodes: ResearchNode[] = [
      {
        id: 'r1',
        name: 'R1',
        description: 'Root',
        cost: 0,
        timeRequired: 1,
        progress: 1,
        unlocked: true,
        completed: true,
        prerequisites: [],
        unlocks: ['r2'],
      },
      {
        id: 'r2',
        name: 'R2',
        description: 'Child',
        cost: 0,
        timeRequired: 1,
        progress: 0,
        unlocked: false,
        completed: false,
        prerequisites: ['r1'],
        unlocks: [],
      },
    ];

    useGameStore.setState({
      isPaused: false,
      researchNodes: nodes,
      unlockedTechnologies: [],
      employees: [
        {
          id: 'res-1',
          name: 'Researcher',
          role: 'researcher',
          skills: { research: 5, development: 1, creativity: 1, management: 0 },
          salary: 1000,
          morale: 80,
          traits: [],
        },
      ],
      projects: [],
    });

    const prevNodes = useGameStore.getState().researchNodes;
    useGameStore.getState().advanceDay();
    const nextNodes = useGameStore.getState().researchNodes;

    expect(nextNodes).not.toBe(prevNodes);
    const unlocked = nextNodes.find((n) => n.id === 'r2');
    expect(unlocked?.unlocked).toBe(true);
  });

  it('computes combined bonuses from room and slot effects', () => {
    const combined = computeCombinedBonuses(
      {
        productivityBonus: 0.1,
        moraleBonus: 0.2,
        researchBonus: 0.05,
        reputationBonus: 0.1,
        capacityBonus: 0,
        burnoutReduction: 0.2,
        teamworkBonus: 0,
        eventBonus: 0,
      },
      {
        productivity: 0.1,
        morale: 0.1,
        research: 0,
        reputation: 0.05,
        capacity: 0,
        burnoutReduction: 0.1,
      }
    );

    expect(combined.productivityBonus).toBeCloseTo(0.1);
    expect(combined.moraleBonus).toBeCloseTo(0.1);
    expect(combined.reputationBonus).toBeCloseTo(0.05);
    expect(combined.burnoutReduction).toBeCloseTo(0.1);
  });

  it('applies employee morale deltas and office bonuses', () => {
    const employees: Employee[] = [
      {
        id: 'emp-1',
        name: 'Test',
        role: 'engineer',
        skills: { research: 1, development: 1, creativity: 1, management: 1 },
        salary: 1000,
        morale: 60,
        traits: [],
      },
    ];
    const deltas = new Map<string, number>([['emp-1', -5]]);
    const office = useGameStore.getState().office;
    const updated = applyEmployeeMoraleForDay(
      employees,
      deltas,
      {
        ...office,
        upgrades: { ...office.upgrades, coffeeMachines: 2, napPods: 0 },
      },
      {
        productivityBonus: 0,
        moraleBonus: 2,
        researchBonus: 0,
        reputationBonus: 0,
        burnoutReduction: 0,
      },
    );

    expect(updated[0].morale).toBe(60 - 5 + 1 + 2);
  });

  it('calculates daily finances with salaries on first of month', () => {
    const state = useGameStore.getState();
    const newDate = new Date(state.currentDate);
    newDate.setDate(1);
    const result = calculateDailyFinance(state, newDate, 1000);

    const expectedSalaries = state.employees.reduce((sum, e) => sum + e.salary, 0);
    expect(result.isFirstOfMonth).toBe(true);
    expect(result.dailyExpenses).toBe(expectedSalaries + state.office.rent);
    expect(result.totalRevenue).toBeGreaterThanOrEqual(1000);
  });

  it('computes phase transition when requirements are met', () => {
    const result = computePhaseTransition(
      'startup',
      1000000,
      1000,
      20,
      50,
      5,
      10
    );
    expect(result.nextPhase).not.toBe('startup');
  });

  it('updates daily challenge and rewards when completed', () => {
    const input = {
      dailyChallenge: {
        id: 'daily-1',
        type: 'daily' as const,
        title: 'Daily',
        description: 'Test daily challenge',
        icon: '💰',
        goalType: 'earn_money' as const,
        target: 100,
        rewardMoney: 50,
        rewardReputation: 5,
      },
      weeklyChallenge: null,
      dailyChallengeProgress: {},
      weeklyChallengeProgress: {},
      daysPlayed: 0,
      completedProjects: 0,
      totalRevenue: 120,
      avgMorale: 50,
      completedResearch: 0,
    };
    const result = updateChallengesForDay(input);
    expect(result.challengeMoney).toBe(50);
    expect(result.challengeRep).toBe(5);
    expect(result.dailyCompleted).toBe(true);
    expect(result.dailyChallengeProgress).toEqual({});
  });

  it('picks a random event when eligible', () => {
    const result = pickRandomEvent(
      null,
      [],
      [
        {
          id: 'event-1',
          title: 'Event',
          description: 'Test',
          probability: 1,
          choices: [],
        },
      ],
      useGameStore.getState(),
      () => 0
    );
    expect(result.eventTriggered).toBe(true);
    expect(result.event?.id).toBe('event-1');
  });

  it('handles weekly rollover and seed updates', () => {
    const result = updateChallengesForDay({
      dailyChallenge: null,
      weeklyChallenge: {
        id: 'weekly-1',
        type: 'weekly' as const,
        title: 'Weekly',
        description: 'Test weekly challenge',
        icon: '📋',
        goalType: 'complete_projects' as const,
        target: 10,
        rewardMoney: 100,
        rewardReputation: 10,
        rewardLegacy: 1,
      },
      dailyChallengeProgress: {},
      weeklyChallengeProgress: { complete_projects: 0 },
      daysPlayed: 6,
      completedProjects: 0,
      totalRevenue: 0,
      avgMorale: 0,
      completedResearch: 0,
    });

    expect(result.weeklyChallenge).not.toBeNull();
    expect(result.weeklyChallengeWeekSeed).toBe(1);
    expect(result.weeklyChallengeProgress).toEqual({});
  });

  it('builds notification payloads for challenges and phase', () => {
    const challengeNotifications = getChallengeNotifications(
      true,
      true,
      {
        id: 'daily-1',
        type: 'daily' as const,
        title: 'Daily',
        description: 'Test daily',
        icon: '💰',
        goalType: 'earn_money' as const,
        target: 100,
        rewardMoney: 50,
        rewardReputation: 5,
      },
      {
        id: 'weekly-1',
        type: 'weekly' as const,
        title: 'Weekly',
        description: 'Test weekly',
        icon: '📋',
        goalType: 'complete_projects' as const,
        target: 5,
        rewardMoney: 200,
        rewardReputation: 20,
        rewardLegacy: 2,
      }
    );
    expect(challengeNotifications.length).toBe(2);

    const phaseNotification = getPhaseNotification('Growth Stage');
    expect(phaseNotification?.message).toContain('Growth Stage');
  });

  it('builds project completion notifications', () => {
    const notifications = getProjectCompletionNotifications([
      {
        id: 'p1',
        name: 'Ship It',
        type: 'chatbot-basic',
        complexity: 'simple',
        progress: 10,
        maxProgress: 10,
        team: [],
        quality: 10,
        marketAppeal: 5,
      },
    ]);
    expect(notifications[0].message).toContain('Ship It');
  });

  it('evolves competitors deterministically with RNG', () => {
    const competitors = [
      {
        id: 'c1',
        name: 'Comp',
        tagline: 'Test',
        marketShare: 10,
        reputation: 50,
        recentActivity: [],
      },
    ];
    const result = evolveCompetitors(competitors, 1, () => 1);
    expect(result.competitors[0].marketShare).toBeGreaterThan(competitors[0].marketShare);
  });

  it('evaluates event conditions against live state', () => {
    useGameStore.setState({ money: 250_000 });
    const result = pickRandomEvent(
      null,
      [],
      [{
        id: 'live-state-event',
        title: 'Live state',
        description: 'Uses the current store state',
        probability: 1,
        triggerCondition: (state) => state.money >= 200_000,
        choices: [],
      }],
      useGameStore.getState(),
      () => 0,
    );

    expect(result.event?.id).toBe('live-state-event');
  });

  it('applies combined event effects atomically', () => {
    const employee: Employee = {
      id: 'event-employee',
      name: 'Event Employee',
      role: 'engineer',
      skills: { research: 1, development: 1, creativity: 1, management: 1 },
      salary: 1000,
      morale: 50,
      traits: [],
    };
    useGameStore.setState({
      money: 100,
      employees: [employee],
      activeEvent: {
        id: 'combined-effects',
        title: 'Combined effects',
        description: 'Fires and boosts in one choice',
        probability: 1,
        choices: [{
          id: 'choose',
          label: 'Choose',
          effects: {
            money: 50,
            fireEmployee: true,
            boostMorale: 10,
            unlockTech: ['tech-a'],
            unlockProject: ['project-a'],
          },
        }],
      },
    });

    useGameStore.getState().handleEventChoice('combined-effects', 'choose');
    const state = useGameStore.getState();

    expect(state.money).toBe(150);
    expect(state.employees).toEqual([]);
    expect(state.unlockedTechnologies).toContain('tech-a');
    expect(state.unlockedProjectTypes).toContain('project-a');
    expect(state.eventHistory).toContain('combined-effects');
    expect(state.activeEvent).toBeNull();
  });

  it('persists achievement and story milestone progress', () => {
    useGameStore.setState({
      money: 50_000,
      unlockedAchievements: ['100k'],
      triggeredStoryMilestones: ['first-steps'],
    });
    useGameStore.getState().saveGame();
    useGameStore.setState({
      unlockedAchievements: [],
      triggeredStoryMilestones: [],
    });

    useGameStore.getState().loadGame();

    expect(useGameStore.getState().unlockedAchievements).toEqual(['100k']);
    expect(useGameStore.getState().triggeredStoryMilestones).toEqual(['first-steps']);
  });

  it('silently backfills progress when loading a legacy save', () => {
    localStorage.setItem('aiLabTycoonSave', JSON.stringify({
      version: '1.0', currentDate: '2025-01-02', money: 500_000, reputation: 50, researchPoints: 0,
    }));
    expect(useGameStore.getState().loadGame()).toBe(true);
    const state = useGameStore.getState();

    expect(state.money).toBe(500_000);
    expect(state.unlockedAchievements).toContain('500k');
    expect(state.triggeredStoryMilestones).toContain('half-million');
    expect(state.triggeredStoryMilestones).toContain('reputation-50');
  });

  it('preserves achievement progress across prestige resets', () => {
    useGameStore.setState({
      unlockedAchievements: ['100k'],
      totalProjectsCompleted: 10,
      daysPlayed: 30,
      totalRevenueEver: 100_000,
    });

    useGameStore.setState({ companyPhase: 'scale' });
    expect(useGameStore.getState().prestigeReset()).toBe(true);

    expect(useGameStore.getState().unlockedAchievements).toContain('100k');
  });

  it('closes each month with its own bill while keeping new-day income on the new month', () => {
    const game = useGameStore.getState;
    const february = new Date(2024, 1, 1).toISOString();
    useGameStore.setState({
      currentDate: new Date(2024, 0, 31),
      isPaused: false,
      dailyChallenge: null,
      weeklyChallenge: null,
      shippedProducts: [{ id: 'app', name: 'Test', dailyRevenue: 110, unlockedAt: '2024-01-25' }],
      dailyLogs: [{
        date: new Date(2024, 0, 31).toISOString(),
        revenue: 400,
        expenses: 0,
        projectsCompleted: 2,
        events: ['event-a'],
      }],
    });

    const cash = game().money;
    game().advanceDay();
    expect(game().money).toBe(cash - 500 + 110);
    expect(game().monthlyReport).toMatchObject({
      billedOn: february,
      revenue: 400,
      expenses: 500,
      projectsCompleted: 2,
      events: ['event-a'],
    });
    expect(game().dailyLogs).toMatchObject([{ date: february, revenue: 110, expenses: 500 }]);
    game().dismissMonthlyReport();
    expect(game().loadGame()).toBe(true);
    expect(game().lastReport).toMatchObject({ revenue: 400, expenses: 500 });

    useGameStore.setState({
      currentDate: new Date(2024, 1, 29),
      office: { ...game().office, rent: 950 },
      employees: [{
        id: 'staff', name: 'Jordan', role: 'researcher', salary: 6000, morale: 100, traits: [],
        skills: { research: 5, development: 3, creativity: 1, management: 3 },
      }],
      quietReports: true, isPaused: false, dailyChallenge: null, weeklyChallenge: null,
    });
    game().advanceDay();
    expect(game().monthlyReport).toBeNull();
    expect(game().lastReport).toMatchObject({
      billedOn: new Date(2024, 2, 1).toISOString(),
      revenue: 110,
      expenses: 6950,
      projectsCompleted: 0,
      events: [],
    });
    expect(game().money).toBe(cash - 500 - 6950 + 220);
  });

  it('only awards interior design after furnishing beyond the starter desks', () => {
    expect(isAchievementUnlocked('first-room', useGameStore.getState())).toBe(false);
    expect(useGameStore.getState().installUpgrade('corner_1', 'coffee_corner')).toBe(true);
    expect(isAchievementUnlocked('first-room', useGameStore.getState())).toBe(true);
  });

  it('requires contract work before awarding its payout', () => {
    const [contract] = getInitialContracts();
    const activeContract = {
      ...contract,
      status: 'active' as const,
      acceptedOnDay: 0,
    };

    const state = useGameStore.getState();
    const qualified = {
      ...state,
      employees: [{
        id: 'a', name: 'Ari', role: 'engineer' as const, salary: 6000, morale: 100, traits: [],
        skills: { ...contract.requiredSkills, management: 2 },
      }],
    };
    const firstDay = updateContractsForDay([activeContract], 1, qualified);
    expect(firstDay.contracts[0].status).toBe('active');
    expect(firstDay.revenue).toBe(0);

    const finalDay = updateContractsForDay(
      [{ ...activeContract, progress: contract.workRequired - 1 }],
      contract.workRequired,
      qualified,
    );
    expect(finalDay.contracts[0].status).toBe('completed');
    expect(finalDay.revenue).toBe(contract.reward);
    expect(finalDay.completedCount).toBe(1);
  });
});
