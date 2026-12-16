import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { backgrounds, chapterGoal, defaultFounder, founderChapter, founderFrom, inNetwork,
  pitchBonus, signingTerms, type FounderProfile, type Origin } from '../data/founder';
import { generateRandomEmployee } from '../data/recruiting';
import { gameEvents } from '../data/events';
import { leverage } from './investors';
import { useGameStore as store } from './gameStore';

const game = store.getState;
function profile(origin: Origin): FounderProfile {
  return { ...defaultFounder, name: 'Rae Campos', origin, network: backgrounds[origin].contacts[1],
    portrait: 'staff-100', mission: 'give teachers back their weekends' };
}
beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockReturnValue(.8);
  game().initializeGame('Pocket Hours', profile('maker'));
});
afterEach(() => vi.restoreAllMocks());

it.each(Object.keys(backgrounds) as Origin[])('connects the %s origin to a distinct opening, a network and live event responses', origin => {
  game().initializeGame('Pocket Hours', profile(origin));
  const founder = game().founder!;
  const chapter = founderChapter(game())!;
  expect(chapter.text).toContain(founder.mission);
  expect(chapter.choices[0].label).toBe(backgrounds[origin].choice);
  const person = generateRandomEmployee([], 'engineer', { source: 'network', experienced: true, founder });
  expect(inNetwork(person, founder)).toBe(true);
  const event = gameEvents.find(e => e.choices.some(c => c.origin === origin))!;
  const special = event.choices.find(c => c.origin === origin)!;
  store.setState({ activeEvent: event });
  game().handleEventChoice(event.id, special.id);
  expect(game().activeEvent).toBeNull();
  expect(game().loadGame()).toBe(true);
  expect(game().eventLog[0].choiceId).toBe(special.id);
  game().initializeGame('Other', profile(origin === 'maker' ? 'academic' : 'maker'));
  store.setState({ activeEvent: event });
  game().handleEventChoice(event.id, special.id);
  expect(game().activeEvent?.id).toBe(event.id);
});

it('keeps identity, relationships and the chosen branch through all six chapters and a reload', () => {
  game().decideChapter(0, 'past');
  const cash = game().money;
  game().decideChapter(0, 'past');
  expect(game().money).toBe(cash);
  expect(chapterGoal(game())).toContain('Hire');
  game().decideChapter(1, 'referrals');
  expect(game().founder!.journal).toHaveLength(1);
  const hire = generateRandomEmployee([], 'researcher', { founder: game().founder, source: 'network' });
  expect(game().hireCandidate(hire)).toBe(true);
  expect(game().money).toBe(cash - hire.salary * .85);
  expect(game().hireCandidate(hire)).toBe(false);
  expect(founderChapter(game())!.text).toContain(hire.name);
  game().decideChapter(1, 'referrals');
  expect(signingTerms(hire, game().founder).discount).toBe(30);
  store.setState({ totalProjectsCompleted: 1, shippedProducts: [{ id: 'one', name: 'Chalk', dailyRevenue: 42, unlockedAt: '2024-01-07' }] });
  expect(founderChapter(game())!.text).toContain('Chalk');
  expect(founderChapter(game())!.text).toContain('referral');
  game().decideChapter(2, 'press');
  expect(pitchBonus(game().founder)).toBe(5);
  expect(founderChapter(game())).toBeNull();
  store.setState({ totalProjectsCompleted: 3 });
  game().decideChapter(3, 'share');
  expect(chapterGoal(game())).toContain('West Wing');
  store.setState({ office: { ...game().office, level: 4, size: 'half' } });
  expect(founderChapter(game())!.text).toContain('public release');
  game().decideChapter(4, 'staff');
  store.setState({ totalProjectsCompleted: 10 });
  expect(founderChapter(game())!.text).toContain('staff delegate');
  game().decideChapter(5, 'school');
  game().initializeGame();
  expect(game().loadGame()).toBe(true);
  expect(chapterGoal(game())).toBe('Story complete');
  expect(game().founder!.journal.at(-1)?.outcome).toContain(profile('maker').network);
  expect(game().employees[0].experience).toEqual(hire.experience);
  expect(game().employees[0].life?.memories.some(m => m.text.includes('Met Rae'))).toBe(true);
  store.setState({ companyPhase: 'scale' });
  expect(game().prestigeReset()).toBe(true);
  expect(game().founder).toEqual({ ...profile('maker'), journal: [] });
});

it('uses school credentials early and records startup work and the extra point in its specialty later', () => {
  const junior = generateRandomEmployee([], 'designer', { source: 'startup', experienced: false });
  const senior = generateRandomEmployee([], 'designer', { source: 'startup', experienced: true });
  expect(junior.experience!.school).toBeTruthy();
  expect(junior.experience?.formerStartup).toBeUndefined();
  expect(senior.experience?.formerStartup).toBeTruthy();
  expect(senior.experience?.previousWork).toBeTruthy();
  expect(senior.skills.creativity).toBe(junior.skills.creativity + 1);
  expect(senior.salary).toBe(junior.salary + 500);
  game().decideChapter(0, 'independent');
  game().hireCandidate(junior);
  game().decideChapter(1, 'mentors');
  game().hireCandidate(senior);
  expect(game().employees[1].morale).toBe(senior.morale + 5);
});

it('keeps the founder optional on old saves, safely accepts edits and locks the original background', () => {
  localStorage.setItem('aiLabTycoonSave', JSON.stringify({
    currentDate: '2025-01-02', companyName: 'Pocket Hours', money: 100000, reputation: 0, researchPoints: 0,
  }));
  expect(game().loadGame()).toBe(true);
  expect(game().founder).toBeNull();
  game().saveFounder(profile('academic'));
  game().saveFounder({ ...profile('operator'), name: 'Lee', portrait: 'staff-17' });
  expect(game().loadGame()).toBe(true);
  expect(game().founder).toEqual({ ...profile('academic'), name: 'Lee', portrait: 'staff-17', journal: [] });
  expect(founderFrom({ name: ' ', network: 'missing', origin: 'unknown' as Origin })).toEqual(defaultFounder);
});

it('applies the builder discount, academic points and designer reputation to real game actions', () => {
  const researcher = generateRandomEmployee([], 'researcher');
  game().addEmployee(researcher);
  game().trainEmployee(researcher.id, 'development');
  expect(game().money).toBe(95500);
  game().initializeGame('Study', profile('academic'));
  game().addEmployee(researcher);
  game().startResearch('transformer-basics');
  game().updateResearch('transformer-basics', 29);
  game().setGameSpeed(1);
  game().advanceDay();
  expect(game().researchPoints).toBe(3);
  const ship = (origin: Origin) => {
    game().initializeGame('Demo', profile(origin));
    game().addEmployee(researcher);
    game().addProject({ id: 'demo', name: 'Chalk', type: 'chatbot-basic', progress: 0, maxProgress: 1,
      team: [researcher.id], quality: 1, complexity: 'simple', marketAppeal: 2 });
    game().setGameSpeed(1);
    game().advanceDay();
    return game().reputation;
  };
  expect(ship('designer')).toBe(ship('maker') + 3);
});

it('uses the same lower counteroffer threshold in the meeting and the accepted terms', () => {
  game().initializeGame('Deal', profile('operator'));
  const offer = { cash: 50000, round: 'seed' as const, equity: 10, investor: 0 };
  store.setState({ reputation: 10, funding: { ...game().funding, offer } });
  expect(leverage(offer, 10, [], pitchBonus(game().founder))).toMatchObject({ target: 10, strong: true });
  game().counterOffer('equity');
  expect(game().funding.offer).toMatchObject({ cash: 50000, equity: 7 });
});

it("unlocks desk keepsakes by chapter and saves them across profile edits",()=>{
  game().styleFounder({desk:"Walnut",keepsake:"Launch trophy",office:"Midnight"});
  expect(game().founder?.workspace).toEqual({desk:"Original",keepsake:"Journal",office:"Original"});
  game().decideChapter(0,founderChapter(game())!.choices[0].id);
  game().styleFounder({desk:"Walnut",keepsake:"Succulent"});
  game().saveFounder({...profile("maker"),name:"Lia"});
  expect(game().loadGame()).toBe(true);
  expect(game().founder?.workspace).toEqual({desk:"Walnut",keepsake:"Succulent",office:"Original"});
});
