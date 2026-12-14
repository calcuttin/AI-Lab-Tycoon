import { beforeEach, expect, it } from "vitest";
import { type Employee, type Project, useGameStore } from "./gameStore";
import { upgradeOptions } from "../data/officeLayouts";
import { developTeam, lifeOf, officeMoments, onboard, supportTeam, thought, withoutTeammate } from "./teamStories";

const state = useGameStore.getState;
const people: Employee[] = ["Sam Lee", "Pat Chen", "Dee Smith"].map((name, i) => ({
  id: "staff" + i, name, role: "engineer", morale: 66, salary: 4000, traits: i === 1 ? ["Burnout Risk"] : [],
  skills: { development: 4, management: 2, creativity: 5, research: 3 },
}));
const project: Project = {
  id: "p", name: "Pocket Planet", type: "chatbot-basic", team: ["staff0","staff1"],
  complexity: "simple", progress: 0, maxProgress: 40, quality: 3, marketAppeal: 2,
};
beforeEach(() => {
  localStorage.clear();
  state().initializeGame();
});

it.each(upgradeOptions.filter(u => u.slotType !== "workstation"))("assigns real people to $name", item => {
  const scene = { ...state(), employees: people, projects: [project], office: {
    ...state().office, installedUpgrades: [{ slotId: "sample", upgradeId: item.id, level: 1 }],
  } };
  const moments = officeMoments(scene);
  expect(moments.some(m => m.slotId === "sample")).toBe(true);
  expect(moments.flatMap(m => m.ids).length).toBe(new Set(moments.flatMap(m => m.ids)).size);
  expect(officeMoments({ ...scene, office: state().office }).some(m => m.slotId === "sample")).toBe(false);
});

it("rotates the cast and never invents a second person to play a match", () => {
  const office = { ...state().office, installedUpgrades: [{ slotId: "a", upgradeId: "game_corner", level: 1 }] };
  const alone = { ...state(), office, employees: people.slice(0,1) };
  expect(officeMoments(alone)[0].kind).toBe("desk");
  const sets = new Set<string>();
  for (let day=0;day<120;day+=12) {
    const cast = officeMoments({ ...alone, employees: people, daysPlayed: day })[0];
    expect(cast.ids).toHaveLength(2);
    sets.add(cast.ids.join());
  }
  expect(sets.size).toBeGreaterThan(1);
});

it("remembers actual launches and grows symmetric bonds without mutating the previous roster", () => {
  const initial = people.map(e => onboard(e,0));
  let employees = initial;
  for(let daysPlayed=0;daysPlayed<40;daysPlayed++) {
    employees = developTeam({ ...state(), employees, projects: [project], daysPlayed }, employees,
      daysPlayed === 39 ? [project] : []);
  }
  const sam = lifeOf(employees[0]);
  expect(sam.launches).toBe(1);
  expect(sam.memories[0].text).toContain("Pocket Planet with Pat Chen");
  expect(lifeOf(employees[2]).launches).toBe(0);
  expect(sam.bonds.staff1).toBe(lifeOf(employees[1]).bonds.staff0);
  expect(sam.bonds.staff1).toBeGreaterThanOrEqual(20);
  expect(lifeOf(initial[0]).bonds).toEqual({});
  expect(lifeOf(withoutTeammate(employees,"staff1")[0]).bonds.staff1).toBeUndefined();
});

it("gives a tired teammate a week of recovery and a personal follow-up", () => {
  const initial = { ...people[1], life: { ...lifeOf(people[1]), energy: 32 } };
  const care = supportTeam([initial], initial.id, "rest", 0)!;
  expect(care[0].morale).toBe(70);
  function simulate(employees: Employee[], policy: "crunch" | "wellness") {
    for(let daysPlayed=0;daysPlayed<7;daysPlayed++)
      employees = developTeam({ ...state(), policy, employees, projects: [project], daysPlayed }, employees, []);
    return employees[0];
  }
  const alone = simulate([initial],"crunch");
  const supported = simulate(care,"crunch");
  expect(lifeOf(supported).energy - lifeOf(alone).energy).toBeCloseTo(14);
  expect(thought(supported,7,[project])).toContain("made space");
  expect(lifeOf(simulate([initial],"wellness")).energy).toBeGreaterThan(lifeOf(alone).energy);
  expect(alone.morale).toBeLessThan(initial.morale);
});

it("persists a directed pairing, blocks overlapping pairs, and resumes without an open dialog", () => {
  people.forEach(e => state().addEmployee(e));
  state().togglePause();
  state().talkTo("staff0");
  state().advanceDay();
  expect(state().daysPlayed).toBe(0);
  expect(state().checkIn("staff0","introduce","staff0")).toBe(false);
  expect(state().checkIn("staff0","introduce","staff2")).toBe(true);
  expect(state().checkIn("staff1","introduce","staff2")).toBe(false);
  expect(state().checkIn("staff0","credit")).toBe(false);
  state().initializeGame();
  expect(state().loadGame()).toBe(true);
  expect(state().conversationId).toBeNull();
  expect(officeMoments(state())[0].ids).toEqual(["staff0","staff2"]);
  expect(lifeOf(state().employees[2]).bonds.staff0).toBe(4);
  expect(state().checkIn("staff0","credit")).toBe(false);
  useGameStore.setState({daysPlayed:14});
  expect(state().checkIn("staff0","credit")).toBe(true);
});

it("lets an older company build memories without inventing hiring dates", () => {
  useGameStore.setState({ employees: people, daysPlayed: 80 });
  state().saveGame();
  expect(state().loadGame()).toBe(true);
  const roster = developTeam(state(),state().employees,[]);
  expect(lifeOf(roster[0]).joined).toBeUndefined();
  expect(lifeOf(roster[0]).energy).toBeGreaterThan(0);
});
