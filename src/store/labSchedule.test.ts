import { beforeEach, describe, expect, it } from 'vitest';
import { defaultFounder } from '../data/founder';
import { founderMember } from '../data/contributors';
import { projectTypes } from '../data/projectTypes';
import { labSchedule } from './labSchedule';
import { updateProjectsForDay, updateResearchForDay, useGameStore, type Employee, type Project } from './gameStore';
import { computeProjectDailyProgress } from './projectProgress';
import { launchOutlook } from './valley';
import { developTeam, lifeOf } from './teamStories';

const game = useGameStore.getState;
const maker = founderMember(defaultFounder);
const lab: Employee = {
  ...maker, id: 'lab', name: 'Lin', role: 'researcher',
  skills: { development: 5, research: 5, management: 2, creativity: 4 },
};
const bonuses = { productivityBonus: .05, moraleBonus: 0, researchBonus: 0, reputationBonus: 0, burnoutReduction: 0 };
const build = (type: string, team: Employee[]): Project => {
  const definition = projectTypes.find(t => t.id === type)!;
  return {
    id: 'project', name: definition.name, type, team: team.map(person => person.id),
    progress: 0, maxProgress: definition.baseTime, quality: definition.baseQuality,
    complexity: definition.complexity, marketAppeal: definition.marketAppeal,
  };
};
const forecast = (p: Project, employees: Employee[], productivityBonus = .05) =>
  computeProjectDailyProgress(p, employees, 'balanced', 0, { ...bonuses, productivityBonus }, {});
const basics = 'transformer-basics';

beforeEach(() => {
  localStorage.clear();
  game().initializeGame('Desk Lab', defaultFounder);
});

describe('staffing and delivery', () => {
  it('makes desks useful even on day one, and protects review quality from speed upgrades', () => {
    const project = build('chatbot-basic', [maker]);
    const basic = forecast(project, [maker]);
    const equipped = forecast(project, [maker], .15);
    expect(basic.etaDays).toBeGreaterThanOrEqual(8);
    expect(basic.etaDays).toBeLessThanOrEqual(12);
    expect(equipped.dailyProgress).toBeGreaterThan(basic.dailyProgress);
    expect(equipped.etaDays).toBeLessThan(basic.etaDays!);
    expect(equipped.expectedQuality).toBeCloseTo(basic.expectedQuality);

    let active = { ...game(), projects: [project] };
    for (let day = 1; day < basic.etaDays!; day++) {
      active = { ...active, projects: updateProjectsForDay(active, bonuses, {}).updatedProjects };
      expect(active.projects[0].progress).toBeCloseTo(day * basic.dailyProgress);
    }
    const release = updateProjectsForDay(active, bonuses, {}).completedProjects[0];
    expect(release.workdays).toBe(basic.etaDays);
    expect(release.quality).toBeCloseTo(basic.expectedQuality);
  });

  it('rewards complementary skills and gives each additional hire diminishing returns', () => {
    const project = build('chatbot-basic', [maker]);
    const teammate = { ...maker, id: 'other' };
    const trio = { ...teammate, id: 'third' };
    const solo = forecast(project, [maker]).dailyProgress;
    const pair = forecast(project, [maker, teammate]).dailyProgress;
    const third = forecast(project, [maker, teammate, trio]).dailyProgress;
    expect(pair).toBeGreaterThan(solo);
    expect(third).toBeGreaterThan(pair);
    expect(third - pair).toBeLessThan(pair - solo);
    expect(forecast(project, [maker, { ...teammate, role: 'designer' }]).dailyProgress).toBeGreaterThan(pair);
    const novice = { ...teammate, morale: 10, skills: { research: 1, development: 1, management: 1, creativity: 1 } };
    expect(forecast(project, [maker, novice]).dailyProgress).toBeGreaterThan(solo);
    expect(forecast(project, [maker, novice]).expectedQuality).toBeGreaterThanOrEqual(forecast(project, [maker]).expectedQuality);
  });

  it('freezes an understaffed project with all earlier work intact, including leave', () => {
    const project = { ...build('chatbot-advanced', [maker, lab]), workdays: 8, progress: 22.3 };
    const projected = forecast(project, [maker]);
    expect(projected.etaDays).toBeNull();
    expect(projected.dailyProgress).toBe(0);
    const next = (employees: Employee[]) => updateProjectsForDay({ ...game(), employees, projects: [project] }, bonuses, {});
    expect(next([]).updatedProjects[0]).toEqual(project);
    expect(next([{ ...lab, career: { leaveUntil: 10 } }]).updatedProjects[0]).toEqual(project);
    expect(next([lab]).updatedProjects[0].workdays).toBe(9);
  });

  it('uses research prerequisites for AGI and accelerates advanced projects after architecture research', () => {
    const employees = Array.from({ length: 4 }, (_, i) => ({ ...lab, id: 'researcher-' + i }));
    const project = build('agent-system', [maker, ...employees]);
    const state = { ...game(), employees, projects: [project] };
    const progress = updateProjectsForDay(state, bonuses, {}).updatedProjects[0].progress;
    const improved = updateProjectsForDay({ ...state, unlockedTechnologies: ['neural-architecture'] }, bonuses, {});
    expect(improved.updatedProjects[0].progress).toBeCloseTo(progress * 1.15, 4);
    useGameStore.setState({ employees, isPaused: false, projects: [{ ...project, progress: project.maxProgress - 1 }] });
    game().advanceDay();
    expect(game().shippedProducts[0].type).toBe('agent-system');
    expect(game().unlockedProjectTypes).not.toContain('agi');
    const agiStudy = state.researchNodes.find(n => n.id === 'agi-research')!;
    expect(agiStudy.prerequisites).toContain('neural-architecture');
    const agi = build('agi', Array.from({ length: 10 }, (_, i) => ({ ...lab, id: 'specialist-' + i })));
    expect([.6, 1, 1.4].map(scope =>
      launchOutlook({ ...agi, maxProgress: Math.round(agi.maxProgress * scope) }, 10, 100000, 0).stars)
    ).toEqual([3, 4, 5]);
  });
});

describe('lab and client workload', () => {
  it('repairs outdated research links without erasing a funded study or a shipped release', () => {
    game().saveGame();
    const key = 'aiLabTycoonSave';
    const saved = JSON.parse(localStorage.getItem(key)!);
    const oldAgi = { ...game().researchNodes.find(n => n.id === 'agi-research'), unlocked: true, timeRequired: 365,
      prerequisites: ['agent-systems'] };
    const legacy = { ...oldAgi, id: 'legacy-study', name: 'Historic study', completed: true };
    const restore = (progress: number, completed = false) => {
      localStorage.setItem(key, JSON.stringify({
        ...saved, unlockedTechnologies: ['agent-systems'], unlockedProjectTypes: ['chatbot-basic', 'agi'],
        researchNodes: [legacy, { ...oldAgi, progress, completed }],
        shippedProducts: [{ id: 'old', name: 'Original AGI', type: 'agi', dailyRevenue: 10, unlockedAt: '2025-05-10' }],
      }));
      expect(game().loadGame()).toBe(true);
      return game().researchNodes.find(n => n.id === 'agi-research');
    };
    expect(restore(0)).toMatchObject({ unlocked: false, timeRequired: 540, prerequisites: ['agent-systems', 'neural-architecture'] });
    expect(game().unlockedProjectTypes).not.toContain('agi');
    expect(game().researchNodes).toContainEqual(legacy);
    expect(game().shippedProducts[0].name).toBe('Original AGI');
    game().completeResearch('agi-research');
    expect(game().unlockedTechnologies).not.toContain('agi-research');
    expect(restore(42.5)).toMatchObject({ unlocked: true, completed: false, progress: 42.5, timeRequired: 365 });
    expect(restore(365, true)).toMatchObject({ completed: true });
    expect(game().unlockedProjectTypes).toContain('agi');
  });

  it('counts a split workday once for energy and morale, and lets paused teams recover', () => {
    const tired = { ...lab, life: { ...lifeOf(lab), energy: 10 } };
    game().addEmployee(tired);
    const endOfDay = () => developTeam(game(), game().employees, [])[0];
    const idle = endOfDay();
    game().addProject(build('chatbot-advanced', [tired]));
    expect(lifeOf(endOfDay()).energy).toBe(lifeOf(idle).energy);
    game().startResearch(basics);
    const study = endOfDay();
    expect(study.morale).toBeLessThan(idle.morale);
    expect(lifeOf(study).energy).toBeLessThan(lifeOf(idle).energy);
    expect(game().acceptContract('contract-1')).toBe(true);
    const split = endOfDay();
    expect(lifeOf(split).energy).toBe(lifeOf(study).energy);
    expect(split.morale).toBe(study.morale);
    useGameStore.setState({ researchNodes: [] });
    expect(lifeOf(endOfDay()).energy).toBe(lifeOf(study).energy);
  });

  it('allows an academic founder to run a study and blocks funding another until a slot opens', () => {
    game().initializeGame('Faculty', { ...defaultFounder, origin: 'academic' });
    game().startResearch(basics);
    expect(game().researchNodes[0].progress).toBe(1);
    game().updateResearch(basics, 29);
    game().setGameSpeed(1);
    game().advanceDay();
    game().startResearch('transformer-advanced');
    const cash = game().money;
    game().startResearch('multimodal-basics');
    expect(game().money).toBe(cash);
    expect(labSchedule(game()).assignments.size).toBe(1);
    game().addEmployee(lab);
    game().startResearch('multimodal-basics');
    expect(labSchedule(game()).assignments.size).toBe(2);
    game().removeEmployee(lab.id);
    expect(game().loadGame()).toBe(true);
    const day = updateResearchForDay(game(), bonuses);
    expect(day.researchNodes.find(n => n.id === 'multimodal-basics')?.progress).toBe(1);
    game().addEmployee(lab);
    expect(updateResearchForDay(game(), bonuses).researchNodes.find(n => n.id === 'multimodal-basics')!.progress).toBeGreaterThan(1);
  });

  it('splits one workday across a study, product and client and prioritizes idle colleagues', () => {
    game().addEmployee(lab);
    game().startResearch(basics);
    game().addProject(build('chatbot-basic', [lab]));
    expect(labSchedule(game()).assignments.get(basics)?.rate).toBe(.5);
    expect(game().acceptContract('contract-1')).toBe(true);
    const plan = labSchedule(game());
    expect(plan.contractShares.get(lab.id)).toBe(.25);
    expect(plan.projectShares.get(lab.id)).toBe(.375);
    expect(plan.assignments.get(basics)?.share).toBe(.375);
    expect(updateResearchForDay(game(), bonuses).researchNodes[0].progress).toBe(1.375);
    game().addEmployee({ ...lab, id: 'client', role: 'engineer' });
    expect(labSchedule(game()).projectShares.get(lab.id)).toBe(.5);
    game().addEmployee({ ...lab, id: 'lab-2' });
    const reassigned = labSchedule(game());
    expect(reassigned.projectShares.get(lab.id)).toBe(1);
    expect(reassigned.assignments.get(basics)?.person.id).toBe('lab-2');
    expect(reassigned.assignments.get(basics)?.rate).toBe(1);
    expect(labSchedule({ ...game(), unlockedTechnologies: ['neural-architecture'] }).assignments.get(basics)?.rate).toBe(1.2);
  });
});
