import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useGameStore as game, type Employee, type Project } from "./gameStore";
import { advanceCare, jobTitle, missedRequest } from "./employeeCare";
import { lifeOf, officeMoments, onboard } from "./teamStories";
import { generateRandomEmployee } from "../data/recruiting";
import { savedCharacter } from "./savedCharacter";

const state = game.getState;
const employee: Employee = { id: "a", name: "Casey Lee", role: "engineer", traits: [],
  salary: 4000, morale: 77, skills: { development: 6, management: 2, creativity: 3, research: 2 } };
const peer = { ...employee, id: "b", name: "Jamie Chen" };
const project: Project = { id: "p", name: "Atlas", type: "chatbot-basic", complexity: "simple",
  team: ["a","b"], progress: 0, maxProgress: 1500, quality: 1, marketAppeal: 0 };
function tick(days: number) {
  for (let i=0; i<days; i++) {
    // Acknowledge blocking news as a player would, leaving employee requests alone.
    while (state().activeStoryMilestone) state().dismissStoryMilestone();
    if (state().monthlyReport) state().dismissMonthlyReport();
    const event = state().activeEvent;
    if (event) {
      const choice = event.choices.find(c => !c.effects.fireEmployee && !c.effects.boostMorale
        && (c.effects.researchPoints ?? 0) >= 0) ?? event.choices[0];
      state().handleEventChoice(event.id, choice.id);
    }
    state().advanceDay();
  }
}
beforeEach(() => {
  localStorage.clear();
  state().initializeGame();
  vi.spyOn(Math, "random").mockReturnValue(0.99);
  game.setState({ money: 500000, isPaused: false });
});
afterEach(() => vi.restoreAllMocks());

it("only saves gameplay fields for each generated character, including nested memories and requests", () => {
  const person: Employee = {
    ...employee, portraitId: "staff-01",
    life: { ...lifeOf(employee), bonds: { b: 2 }, memories: [{ day: 2, text: "Coffee", friendId: "b" }] },
    career: { request: { kind: "raise", opened: 2, due: 10, line: "Pay review" } },
    experience: { school: "MIT", field: "Computer science" },
  };
  const extra = { unrelated: "discard-on-save" };
  const extended = {
    ...person, ...extra, skills: { ...person.skills, ...extra },
    experience: { ...person.experience!, ...extra },
    life: { ...person.life!, memories: [{ ...person.life!.memories[0], ...extra }] },
    career: { request: { ...person.career!.request!, ...extra } },
  };
  game.setState({ employees: [extended] });
  state().saveGame();
  expect(localStorage.getItem("aiLabTycoonSave")).not.toContain("discard-on-save");
  expect(state().loadGame()).toBe(true);
  expect(state().employees).toEqual([person]);
});

it("rejects malformed payroll and external portrait references in legacy character data", () => {
  const invalid = { ...employee, salary: "invalid", portrait: 51, portraitId: "other.png" };
  const restored = savedCharacter(invalid as unknown as Employee);
  expect(restored.salary).toBe(0);
  expect(restored.portrait).toBeUndefined();
  expect(restored.portraitId).toBeUndefined();
  expect(restored.role).toBe(employee.role);
});

it("honors a pay review once, including after reloading a pending request", () => {
  state().addEmployee(employee);
  tick(55);
  const req = state().employees[0].career!.request!;
  expect(req.kind).toBe("raise");
  state().initializeGame();
  expect(state().loadGame()).toBe(true);
  expect(state().respond("a", req.opened - 1, "accept")).toBe(false);
  expect(state().respond("a", req.opened, "accept")).toBe(true);
  expect(state().respond("a", req.opened, "accept")).toBe(false);
  expect(state().employees[0].salary).toBe(4400);
  expect(state().loadGame()).toBe(true);
  expect(state().employees[0].salary).toBe(4400);
});

it("ties promotions to releases, role and skill and converts interns to their strongest discipline", () => {
  for (const role of ["intern","engineer"] as const) {
    const e = { ...employee, role, life: { ...lifeOf(employee), launches: 1, joined: 0 } };
    game.setState(advanceCare([e], [], [], 39, false));
    expect(state().employees[0].career?.request?.kind).toBe("promotion");
    expect(state().respond("a",39,"accept")).toBe(true);
    const promoted = state().employees[0];
    expect(jobTitle(promoted)).toBe(role === "intern" ? "engineer" : "Senior engineer");
    expect(promoted.skills.development).toBe(7);
    expect(promoted.salary).toBe(4720);
  }
});

it("keeps a seat and salary during paid leave but pauses work and training until return", () => {
  const tired = { ...employee, life: { ...lifeOf(employee), energy: 20 } };
  game.setState({ employees: [tired], projects: [{ ...project, team: ["a"] }] });
  tick(1);
  expect(state().employees[0].career?.request?.kind).toBe("leave");
  state().respond("a",1,"accept");
  const start = state().projects[0].progress;
  expect(officeMoments(state())).toEqual([]);
  state().trainEmployee("a","development");
  expect(state().employees[0].salary).toBe(4000);
  tick(6);
  expect(state().employees[0].career?.leaveUntil).toBe(8);
  tick(1);
  expect(state().projects[0].progress).toBe(start);
  expect(state().employees[0].career?.leaveUntil).toBeUndefined();
  expect(lifeOf(state().employees[0]).energy).toBeGreaterThan(85);
  tick(1);
  expect(state().projects[0].progress).toBeGreaterThan(start);
});

it("creates a real dispute under crunch, freezes bonding, and charges for mediation just once", () => {
  game.setState({ employees: [employee,peer], projects: [project], policy: "crunch" });
  tick(10);
  const req = state().employees[0].career!.request!;
  expect(req).toMatchObject({kind:"conflict",peerId:"b"});
  expect(officeMoments(state())[0].answer).toBe(req.answer);
  const strength = lifeOf(state().employees[0]).bonds.b;
  tick(2);
  expect(lifeOf(state().employees[1]).bonds.a).toBe(strength);
  game.setState({money: 500});
  expect(state().respond("a",req.opened,"accept")).toBe(false);
  game.setState({money: 1000});
  expect(state().respond("a",req.opened,"accept")).toBe(true);
  expect(state().money).toBe(250);
  expect(lifeOf(state().employees[1]).bonds.a).toBe(strength + 8);
  expect(lifeOf(state().employees[0]).bonds.b).toBe(strength + 8);
  expect(state().employees.some(e => e.career?.dispute)).toBe(false);
});

it("clears a shared conflict when a participant leaves", () => {
  game.setState({ employees: [employee,peer], projects: [project], policy: "crunch" });
  tick(10);
  state().removeEmployee("b");
  expect(state().employees[0].career?.request).toBeUndefined();
  expect(state().employees[0].career?.dispute).toBeUndefined();
});

it("pauses after repeated neglect and actually removes the employee when the warning expires", () => {
  let roster = [onboard(employee,0)];
  let day = 0;
  for (; day < 140 && !roster[0].career?.request?.reason; ) {
    roster = advanceCare(roster, [], [], ++day, false).employees;
  }
  expect(roster[0].career?.request?.kind).toBe("notice");
  expect(lifeOf(roster[0]).memories.filter(m => m.text.includes("never heard"))).toHaveLength(2);
  game.setState({ daysPlayed: day, employees: [...roster, peer], projects: [project] });
  tick(13);
  expect(state().employees).toHaveLength(2);
  tick(1);
  expect(state().employees.map(e => e.id)).toEqual(["b"]);
  expect(state().projects[0].team).toEqual(["b"]);
  expect(lifeOf(state().employees[0]).bonds.a).toBeUndefined();
  expect(state().departures[0].id).toBe("a");
  expect(state().loadGame()).toBe(true);
  expect(state().departures[0].name).toBe(employee.name);
});

it("stops the clock at breaking point and allows a retention deal", () => {
  game.setState({ employees: [{ ...employee, morale: 20, career: { strain: 99 } }] });
  tick(30);
  expect(state().daysPlayed).toBe(1);
  expect(state().isPaused).toBe(true);
  expect(state().respond("a",1,"compromise")).toBe(false);
  expect(state().respond("a",1,"accept")).toBe(true);
  expect(state().employees[0].career).toMatchObject({ strain: 0, leaveUntil: 8 });
  expect(state().employees[0].salary).toBe(4480);
  expect(state().departures).toHaveLength(0);
});

it("remembers a close friend leaving and loses the bond", () => {
  const friend = { ...peer, life: { ...lifeOf(peer), bonds: {a: 30} } };
  const leaving = { ...employee, career: { strain: 100 }, life: { ...lifeOf(employee), bonds: {b: 30} } };
  game.setState({employees: [leaving, friend]});
  tick(1);
  const before = state().employees[1].morale;
  expect(state().respond("a",1,"decline")).toBe(true);
  expect(state().employees[0].morale).toBe(before - 4);
  expect(lifeOf(state().employees[0]).bonds.a).toBeUndefined();
  expect(lifeOf(state().employees[0]).memories[0].text).toContain("Casey resigned");
});

it.each(["promotion", "raise", "leave", "conflict", "burnout"] as const)("tailors retention to %s", grievance => {
  const e = { ...employee, career: { strain: 100, grievance } };
  const { employees } = advanceCare([e], [], [], 10, false);
  game.setState({ employees, daysPlayed: 10 });
  expect(state().respond("a",10,"accept")).toBe(true);
  const kept = state().employees[0];
  expect(kept.career?.strain).toBe(0);
  expect(kept.career?.request).toBeUndefined();
  expect(kept.salary).toBe(grievance === "promotion" ? 4720 : grievance === "raise" ? 4480 : 4000);
  expect(kept.career?.leaveUntil).toBe(grievance === "conflict" ? 13 : ["burnout","leave"].includes(grievance) ? 24 : undefined);
  expect(state().money).toBe(grievance === "conflict" ? 499250 : 500000);
  if (grievance === "promotion") expect(jobTitle(kept)).toBe("Senior engineer");
});

it("keeps old identities intact and assigns distinct portraits to the first 50 new hires", () => {
  const roster: Employee[] = [employee];
  while (roster.length <= 50) roster.push(generateRandomEmployee(roster));
  expect(new Set(roster.map(e => e.portrait)).size).toBe(51);
  game.setState({ employees: roster });
  state().saveGame();
  expect(state().loadGame()).toBe(true);
  expect(state().employees.map(e => e.portrait)).toEqual(roster.map(e => e.portrait));
});

it.each(["workshop", "talk"] as const)("resolves a %s once, persists the cooldown and returns staff to work", kind => {
  const talk = kind === "talk";
  const person = { ...employee, career: { reviewed: 45, level: 1, promotedAt: 1 },
    skills: { ...employee.skills, development: talk ? 10 : 6 },
    life: { ...lifeOf(employee), joined: 0, launches: talk ? 1 : 0 } };
  const { employees } = advanceCare([person], [], [], 75, false);
  expect(employees[0].career?.request?.kind).toBe(kind);
  game.setState({ employees, daysPlayed: 75, money: 0 });
  expect(state().respond("a",75,"accept")).toBe(false);
  game.setState({ money: 10000 });
  state().saveGame();
  expect(state().loadGame()).toBe(true);
  expect(state().respond("a",75,"accept")).toBe(true);
  expect(state().respond("a",75,"accept")).toBe(false);
  expect(state().loadGame()).toBe(true);
  const result = state().employees[0];
  expect(result.skills.development).toBe(talk ? 10 : 7);
  expect(state().reputation).toBe(talk ? 3 : 0);
  expect(state().money).toBe(talk ? 9400 : 9100);
  const back = talk ? 77 : 78;
  expect(result.career).toMatchObject({ lastOpportunity: 75, leaveUntil: back });
  expect(advanceCare([result], [], [], back, false).employees[0].career?.leaveUntil).toBeUndefined();
});

it("keeps workshop compromises free and leaves exhausted employees first in line for recovery", () => {
  const person = { ...employee, career: { reviewed: 45 }, life: { ...lifeOf(employee), energy: 22 } };
  expect(advanceCare([person], [], [], 75, false).employees[0].career?.request?.kind).toBe("leave");
  person.life.energy = 90;
  game.setState({ employees: advanceCare([person], [], [], 75, false).employees, daysPlayed: 75 });
  expect(state().respond("a",75,"compromise")).toBe(true);
  expect(state().money).toBe(500000);
  expect(state().employees[0].skills).toEqual(employee.skills);
  expect(state().employees[0].career?.leaveUntil).toBeUndefined();
});

it("spaces routine requests out at scale without delaying urgent concerns", () => {
  const staff = Array.from({ length: 25 }, (_, i) => ({ ...employee, id: String(i),
    career: i ? {} : { lastAsk: 50 } }));
  expect(advanceCare(staff, [], [], 63, false).events).toEqual([]);
  expect(advanceCare(staff, [], [], 64, false).events).toHaveLength(1);
  const tired = { ...peer, life: { ...lifeOf(peer), energy: 19 } };
  const urgent = advanceCare([...staff, tired], [], [], 55, false);
  expect(urgent.employees.at(-1)?.career?.request?.kind).toBe("leave");
  const notice = advanceCare([...staff, { ...peer, career: { strain: 100 } }], [], [], 51, false);
  expect(notice.pause).toBe(true);
  expect(notice.employees.at(-1)?.career?.request?.kind).toBe("notice");
});

it("remembers both sides of a mediated conflict through a reload", () => {
  game.setState({ employees: [employee, peer], projects: [project], policy: "crunch" });
  tick(10);
  const req = state().employees[0].career!.request!;
  expect(state().respond("a", req.opened, "accept")).toBe(true);
  expect(state().loadGame()).toBe(true);
  const pair = state().employees.map(p => ({ ...p, career: { ...p.career, rested: 245, reviewed: 245, lastOpportunity: 245 } }));
  expect(pair[1].career.mediated?.a).toBe(10);
  expect(advanceCare(pair, [project], [], 249, true).events).toEqual([]);
  expect(advanceCare(pair, [project], [], 250, false).events).toEqual([]);
  expect(advanceCare(pair, [project], [], 250, true).employees[0].career?.request?.kind).toBe("conflict");
});

it("keeps a missed review actionable once without undoing the original morale cost", () => {
  const request = { kind: "raise" as const, opened: 40, due: 61, line: "Could we review pay?" };
  const {employees} = advanceCare([{...employee, career:{ request }}], [], [], 61, false);
  game.setState({daysPlayed:61, employees});
  state().saveGame();
  expect(state().loadGame()).toBe(true);
  expect(missedRequest(state().employees[0], state().employees, 61)).toEqual(request);
  expect(state().respond("a",40,"accept")).toBe(false);
  expect(state().respond("a",40,"decline",true)).toBe(false);
  expect(state().respond("a",40,"accept",true)).toBe(true);
  expect(state().loadGame()).toBe(true);
  expect(state().employees[0]).toMatchObject({ salary:4400, morale:71, career: {strain:0} });
  expect(state().respond("a",40,"accept",true)).toBe(false);
});

it("recovers a legacy unanswered pay review after credit, but never a refusal or a superseded request", () => {
  const career = {lastAsk:1763, lastTopic:"raise" as const, strain:36,
    response:{ day:1763, text:"I never heard back about my pay." }};
  const person = {...employee,career};
  expect(missedRequest(person, [person],1883)).toBeUndefined();
  expect(missedRequest({...person,career:{...career,response:{day:1763,text:"We talked about my pay, but nothing changed."}}}, [],1850)).toBeUndefined();
  expect(missedRequest({...person,career:{...career,request:{kind:"notice",opened:1850,due:1864,line:"I may leave."}}}, [],1850)).toBeUndefined();
  game.setState({daysPlayed:1850, employees:[person]});
  expect(state().respond("a",1742,"compromise",true)).toBe(true);
  expect(state().employees[0].salary).toBe(4200);
});

it("reopens a missed conflict only while both participants are still available", () => {
  const request = { kind:"conflict" as const, peerId:"b", opened:70, due:91, line:"Help?" };
  const {employees} = advanceCare([{...employee, career:{request}}, peer], [], [], 91, false);
  expect(missedRequest(employees[1],employees,92)).toBeUndefined();
  expect(missedRequest(employees[0],[employees[0]],92)).toBeUndefined();
  game.setState({employees,daysPlayed:92,money:749});
  expect(state().respond("a",70,"accept",true)).toBe(false);
  game.setState({money:750});
  expect(state().respond("a",70,"accept",true)).toBe(true);
  expect(state().money).toBe(0);
  expect(state().employees.every(e=>e.career?.lastConflict===92)).toBe(true);
});

it("leaves room for professional development between large-team pay reviews", () => {
  const roster: Employee[] = Array.from({length:42}, (_,i)=>({...employee,id:String(i),
    career:{reviewed:1,lastTopic:"leave",lastAsk:100}}));
  roster[0].career = {lastAsk:300,lastPayAsk:300,lastTopic:"raise"};
  const next = (day:number) => advanceCare(roster,[],[],day,false).employees.find(e=>e.career?.request)?.career?.request;
  expect(next(314)?.kind).toBe("workshop");
  expect(next(341)?.kind).toBe("workshop");
  expect(next(342)?.kind).toBe("raise");
});

it("offers training to longtime hires without a review between leave requests, while protecting urgent time off", () => {
  const roster: Employee[] = Array.from({length:42}, (_,i)=>({...employee,id:String(i)}));
  roster[0].career = {lastAsk:300,lastTopic:"leave"};
  roster[1].career = {lastAsk:286,lastPayAsk:286,lastTopic:"raise"};
  const next = () => advanceCare(roster,[],[],314,false).employees.find(e=>e.career?.request);
  expect(next()?.career?.request?.kind).toBe("workshop");
  roster[2].life = {...lifeOf(roster[2]),energy:18};
  expect(next()?.id).toBe("2");
  expect(next()?.career?.request?.kind).toBe("leave");
});
