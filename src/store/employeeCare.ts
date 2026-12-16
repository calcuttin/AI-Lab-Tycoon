import type { Employee, GameState, Project } from "./gameStore";
import { clamp, firstName, lifeOf, remember, withoutTeammate } from "./teamStories";
import { identitySeed } from "../data/employeeIdentity";

export const topics = {
  workshop: "Skills workshop", talk: "Conference talk",
  raise: "Pay review", promotion: "Promotion", leave: "Paid time off",
  conflict: "Team conflict", notice: "Considering leaving",
};
export type Topic = keyof typeof topics;
const reasons = {
  promotion: "Career growth", raise: "Pay concerns", leave: "Time off",
  conflict: "Team conflict", morale: "Low morale", burnout: "Burnout",
};
type Reason = keyof typeof reasons;
const partingWords: Record<Reason, string> = {
  promotion: "I keep doing the work, but my title hasn’t changed. If there’s no path forward here, I need to move on.",
  raise: "I’ve asked about my pay and nothing has changed. I can’t keep turning down interviews.",
  leave: "I can’t remember my last real break. If we can’t arrange cover, I’m going to have to leave.",
  conflict: "I dread our project meetings now. I need someone from outside the team to help us sort this out if I’m going to stay.",
  morale: "I used to look forward to Mondays. I’d like to stay, but I need a break and a sign that you value my work.",
  burnout: "I’m waking up exhausted. I can’t keep pushing through another release. I need time away or I’ll have to quit.",
};
export type Request = {
  kind: Topic; opened: number; due: number; line: string;
  peerId?: string; answer?: string; reason?: Reason;
};
export type Career = {
  request?: Request;
  missed?: Request;
  lastPayAsk?: number;
  dispute?: string;
  leaveUntil?: number;
  level?: number;
  promotedAt?: number;
  reviewed?: number;
  rested?: number;
  lastOpportunity?: number;
  lastConflict?: number;
  lastAsk?: number;
  lastTopic?: Topic;
  mediated?: Record<string, number>;
  strain?: number;
  grievance?: Reason;
  response?: { day: number; text: string };
};
export type Departure = Pick<Employee, "id" | "name" | "portrait"> & { day: number; reason: string };
export type Decision = "accept" | "compromise" | "decline";
type Option = { choice: Decision; label: string; detail: string; cost?: number };
type StaffState = Pick<GameState,"employees" | "projects" | "daysPlayed" | "departures">;
const dollars = (n: number) => "$" + n.toLocaleString("en-US");
const raise = (e: Employee, percent: number) => Math.round(e.salary * percent / 100);
const skill = { engineer: "development", manager: "management", designer: "creativity", researcher: "research", intern: "development" } as const;
const roles = { development: "engineer", management: "manager", creativity: "designer", research: "researcher" } as const;
export const jobTitle = (e: Employee) => (["", "Senior ", "Lead "][e.career?.level ?? 0]) + e.role;
function promoted(e: Employee) {
  const role = e.role === "intern" ? roles[(Object.keys(roles) as Array<keyof typeof roles>)
    .sort((a,b) => e.skills[b] - e.skills[a])[0]] : e.role;
  const key = skill[role];
  return { ...e, role, skills: { ...e.skills, [key]: Math.min(10, e.skills[key] + 1) },
    career: { ...e.career, level: e.role === "intern" ? 0 : (e.career?.level ?? 0) + 1, promotedAt: lifeOf(e).launches } };
}

function retention(e: Employee, reason?: Reason) {
  switch (reason) {
    case "promotion": return { percent: 18, days: 0, cost: 0, label: "Promote to " + jobTitle(promoted(e)) };
    case "conflict": return { percent: 0, days: 3, cost: 750, label: "Arrange mediation" };
    case "leave": case "burnout": return { percent: 0, days: 14, cost: 0, label: "Arrange two weeks of cover" };
    case "raise": return { percent: 12, days: 0, cost: 0, label: "Offer a 12% raise" };
    default: return { percent: 12, days: 7, cost: 0, label: "Make a retention offer" };
  }
}

const sessions = {
  engineer: "debugging distributed systems", designer: "accessible interfaces", researcher: "model evaluation",
  manager: "running a launch", intern: "building a first prototype",
};
const opportunities = {
  workshop: { cost: 900, days: 3 },
  talk: { cost: 600, days: 2 },
};

export function optionsFor(e: Employee, req: Request): Option[] {
  const salary = (percent: number) => "+" + dollars(raise(e, percent)) + "/month";
  const decline: Option = { choice: "decline", label: "Decline", detail: "−8 morale · adds strain" };
  switch (req.kind) {
    case "workshop": case "talk": {
      const { cost, days } = opportunities[req.kind];
      const training = req.kind === "workshop";
      const key = skill[e.role];
      const reward = training ? (e.skills[key] < 10 ? "+1 " + key : "skill already at 10") : "+3 reputation";
      return [
        { choice: "accept", label: training ? "Book the workshop" : "Sponsor the talk", cost,
          detail: dollars(cost) + " · " + days + " paid days away · " + reward + " · +8 morale" },
        { choice: "compromise", label: training ? "Study the recordings" : "Present at lunch", detail: "No cost or time away · +2 morale" },
        decline];
    }
    case "raise": return [
      { choice: "accept", label: "Approve 10%", detail: salary(10) + " · +8 morale" },
      { choice: "compromise", label: "Offer 5%", detail: salary(5) + " · +2 morale" }, decline];
    case "promotion": {
      const next = promoted(e);
      const key = skill[next.role];
      return [
        { choice: "accept", label: "Promote to " + jobTitle(next), detail: salary(18) + (e.skills[key] < 10 ? " · +1 " + key : "") },
        { choice: "compromise", label: "Give a raise instead", detail: salary(6) + " · title unchanged" }, decline];
    }
    case "leave": return [
      { choice: "accept", label: "Approve 7 days", detail: "Paid leave · up to +70 energy" },
      { choice: "compromise", label: "Offer 3 days", detail: "Paid leave · up to +30 energy" }, decline];
    case "conflict": return [
      { choice: "accept", label: "Bring in a mediator", cost: 750, detail: "$750 · +8 bond and morale each · 240 days of conflict protection" },
      { choice: "compromise", label: "Agree on handoffs", detail: "No cost · +2 bond and morale each" },
      { ...decline, label: "Leave it to them", detail: "−8 morale each · −6 bond" }];
    case "notice": {
      const { percent, days, cost, label } = retention(e, req.reason);
      const detail = [percent && salary(percent), cost && dollars(cost), days && days + " paid days off", "stays"].filter(Boolean).join(" · ");
      return [
      { choice: "accept", label, cost, detail },
      { choice: "decline", label: "Accept resignation", detail: "Leaves today · frees their seat" }];
    }
  }
}

const concerns = { workshop: "the workshop", talk: "the conference", raise: "my pay", promotion: "my career here", conflict: "the tension on our team", leave: "getting time off", notice: "my workload" };
const missedReply = (kind: Topic) => "I never heard back about " + concerns[kind] + ".";

function settle(person: Employee, req: Request, decision: Decision | "missed", day: number, peer?: Employee): Employee {
  const full = decision === "accept";
  const refused = decision === "decline" || decision === "missed";
  const { kind } = req;
  const offer = kind === "notice" ? retention(person, req.reason) : undefined;
  const e = full && (kind === "promotion" || offer && req.reason === "promotion") ? promoted(person) : person;
  const c: Career = { ...e.career, request: undefined, dispute: undefined, lastAsk: day, lastTopic: kind };
  // Only the person who raised a conflict owns the follow-up.
  c.missed = decision === "missed" && req.peerId !== e.id ? req : undefined;
  const life = lifeOf(e);
  const delta = decision === "missed" ? -14 : refused ? -8 : full ? 8 : 2;
  c.strain = clamp((c.strain ?? 0) + (decision === "missed" ? 52 : refused ? 32 : full ? -60 : -20));
  if (kind === "notice") c.strain = 0;
  const opportunity = kind === "workshop" || kind === "talk" ? opportunities[kind] : undefined;
  if (opportunity) {
    c.lastOpportunity = day;
    if (full) c.leaveUntil = day + opportunity.days;
  }
  c.grievance = refused && kind !== "notice" ? (kind === "workshop" || kind === "talk" ? "morale" : kind) : undefined;
  const bonds = { ...life.bonds };
  if (peer) {
    bonds[peer.id] = clamp((bonds[peer.id] ?? 0) + (refused ? -6 : delta));
    c.lastConflict = day;
    if (full) c.mediated = { ...c.mediated, [peer.id]: day };
  }
  const percent = refused ? 0 : offer ? offer.percent : kind === "promotion" ? (full ? 18 : 6) : kind === "raise" ? (full ? 10 : 5) : 0;
  if (percent) c.reviewed = day;
  if (!refused && (kind === "leave" || offer?.days)) {
    c.leaveUntil = day + (offer?.days ?? (full ? 7 : 3));
    c.rested = day;
  }
  const salary = e.salary + raise(e, percent);
  const text = decision === "missed" ? missedReply(kind)
    : refused ? "We talked about " + concerns[kind] + ", but nothing changed."
    : offer ? "I’m staying. " + (offer.cost ? "I’m glad we’re getting outside help." : offer.days ? "I’ll be back on day " + (day + offer.days + 1) + "." : "Thanks for recognizing my work. I’m now on " + dollars(salary) + " a month.")
    : peer ? (full ? "The mediator helped me see " + firstName(peer) + "’s side." : firstName(peer) + " and I agreed to review changes together.")
    : kind === "workshop" ? (full ? "I’m off to practice " + sessions[e.role] + ". I’ll share my notes when I get back." : "I’ll work through the recordings at my desk.")
    : kind === "talk" ? (full ? "The organizers put our company on the program! I’ll be back on day " + (c.leaveUntil! + 1) + "." : "I’ll give the talk over lunch here instead.")
    : c.leaveUntil ? "I’ve put my out-of-office up. I’ll be back on day " + (c.leaveUntil + 1) + "."
    : kind === "promotion" && full ? "I got the " + jobTitle(e) + " role! My pay is now " + dollars(salary) + " a month."
    : "My pay went up to " + dollars(salary) + " a month." + (full ? " Thanks for recognizing my work." : " That’s a start.");
  c.response = { day, text };
  const key = skill[e.role];
  const skills = kind === "workshop" && full ? { ...e.skills, [key]: Math.min(10, e.skills[key] + 1) } : e.skills;
  return { ...e, skills, salary, morale: kind === "notice" ? Math.max(60, clamp(e.morale + delta)) : clamp(e.morale + delta),
    life: remember({ ...life, bonds }, day, text), career: c };
}

function depart(state: StaffState, e: Employee, reason: string) {
  const record = { id: e.id, name: e.name, portrait: e.portrait, day: state.daysPlayed, reason };
  return {
    employees: withoutTeammate(state.employees, e.id).map(p => {
      if ((lifeOf(e).bonds[p.id] ?? 0) < 20) return p;
      return { ...p, morale: clamp(p.morale - 4),
        life: remember(lifeOf(p), state.daysPlayed, firstName(e) + " resigned. I’ll miss working together.") };
    }),
    projects: state.projects.map(p => ({ ...p, team: p.team.filter(id => id !== e.id) })),
    departures: [record, ...state.departures].slice(0, 8),
  };
}

function resolve(state: StaffState, e: Employee, req: Request, decision: Decision | "missed") {
  if (req.kind === "notice" && decision !== "accept") return depart(state, e, req.reason ? reasons[req.reason] : "Unresolved concerns");
  const peer = state.employees.find(p => p.id === req.peerId);
  return { projects: state.projects, departures: state.departures, employees: state.employees.map(p =>
    p === e ? settle(e, req, decision, state.daysPlayed, peer) :
    p === peer ? settle(peer, req, decision, state.daysPlayed, e) : p) };
}

export const followUpDays = 120;
export function missedRequest(e: Employee, staff: Employee[], day: number): Request | undefined {
  const c = e.career;
  const available = (career?: Career) => !career?.request && !career?.dispute && !career?.leaveUntil;
  if (!c?.response || !available(c)) return;
  const { day: due, text } = c.response;
  const kind = c.lastTopic;
  if (!kind || kind === "notice" || !Object.hasOwn(topics, kind) || day < due || day >= due + followUpDays) return;
  // Older saves recorded only the reply. Never infer a conflict partner.
  if (!c.missed) {
    if (kind === "conflict" || text !== missedReply(kind) || c.lastAsk !== due) return;
    return { kind, line: text, opened: due - 21, due };
  }
  const req = c.missed;
  if (req.kind !== kind || req.due !== due || req.opened >= due) return;
  if (kind === "conflict") {
    const peer = staff.find(p => p.id === req.peerId && p !== e);
    if (!peer || !available(peer.career) || peer.career?.lastConflict !== due || peer.career.lastAsk !== due) return;
  } else if (req.peerId !== undefined) return;
  return req;
}

export function decide(state: StaffState & { money: number; reputation: number }, id: string, opened: number, choice: Decision, late = false) {
  const e = state.employees.find(p => p.id === id);
  if (!e) return;
  const req = late ? missedRequest(e, state.employees, state.daysPlayed) : e.career?.request;
  if (!req || req.opened !== opened || (late ? choice === "decline" : state.daysPlayed >= req.due)) return;
  const option = optionsFor(e, req).find(o => o.choice === choice);
  if (!option || (option.cost ?? 0) > state.money) return;
  return { ...resolve(state, e, req, choice),
    reputation: state.reputation + (req.kind === "talk" && choice === "accept" ? 3 : 0),
    money: state.money - (option.cost ?? 0) };
}

function proposal(e: Employee, state: StaffState, crunch: boolean, payWindow: boolean, recentLeave: boolean): Request | undefined {
  const c = e.career ?? {};
  if (c.request || c.dispute || c.leaveUntil) return;
  const day = state.daysPlayed;
  const life = lifeOf(e);
  const joined = life.joined ?? 0;
  const tenure = day - joined;
  const offset = identitySeed(e.id) % 12;
  const ask = (kind: Topic, line: string): Request => ({ kind, line, opened: day, due: day + (kind === "notice" ? 14 : 21) });
  if ((c.strain ?? 0) >= 100) {
    const reason = c.grievance ?? (life.energy < 25 ? "burnout" : "morale");
    return { ...ask("notice", partingWords[reason]), reason };
  }
  if (day - (c.lastAsk ?? -100) < 14) return;
  if (life.energy < 35 && day - (c.rested ?? -100) > 14)
    return ask("leave", "I’ve started making mistakes I’d usually catch. Could I take a week off to recover?");
  const job = state.projects.find(p => p.team.includes(e.id));
  if (job && tenure >= 9 && day - (c.lastConflict ?? -100) >= 60) {
    const peer = state.employees.find(p => p !== e && job.team.includes(p.id) && !p.career?.request && !p.career?.dispute &&
      !p.career?.leaveUntil && day - (p.career?.lastConflict ?? -100) >= 60 && (life.bonds[p.id] ?? 0) >= 2 &&
      day - (c.mediated?.[p.id] ?? -240) >= 240 &&
      (crunch || e.morale < 50 || life.energy < 53 || (c.mediated?.[p.id] === undefined && e.traits.includes("Overpromiser") && p.traits.includes("Burnout Risk"))));
    if (peer && (life.bonds[peer.id] ?? 0) >= 20) return {
      ...ask("conflict", firstName(peer) + " and I used to share the late fixes on " + job.name + ". Lately I’m doing them alone."),
      peerId: peer.id, answer: "I thought you wanted to own that part. I didn’t realize you were still online after dinner." };
    if (peer && e.traits.includes("Overpromiser")) return {
      ...ask("conflict", "I agreed to a demo of " + job.name + " and " + firstName(peer) + " won’t give me a build."),
      peerId: peer.id, answer: "I found a bug that wipes the demo data. Can we agree on what’s safe to show?" };
    if (peer) return { ...ask("conflict", firstName(peer) + " keeps changing the scope of " + job.name + " after I’ve signed off. I’m redoing work every night."),
      peerId: peer.id, answer: "I’m fixing things that came up in testing. We never agreed on a cutoff." };
  }
  if (tenure >= 26 + offset && (c.level ?? 0) < 2 && life.launches - (c.promotedAt ?? 0) >= (c.level ? 3 : 1)
    && day - (c.reviewed ?? -100) >= 30)
    return ask("promotion", c.level ? "I’ve shipped " + (life.launches - (c.promotedAt ?? 0)) + " products since my last promotion. Could I step up to " + jobTitle(promoted(e)) + "?"
      : "I’ve helped ship " + life.launches + (life.launches === 1 ? " product" : " products") + ". I’d like to take on more responsibility as " + jobTitle(promoted(e)) + ".");
  // When both are due, rotate the topic so a large team still gets pay reviews.
  const payDue = payWindow && day - (c.reviewed ?? joined) >= (c.reviewed === undefined ? 42 : e.morale >= 70 ? 180 : 110) + offset;
  const largeTeam = state.employees.length >= 8;
  const developmentDue = tenure >= 60 + offset && (c.reviewed !== undefined || (largeTeam && tenure >= 120)) &&
    day - (c.lastOpportunity ?? -200) >= 150 + offset && (life.launches > 0 || e.skills[skill[e.role]] < 10);
  // In a mature roster nearly everyone qualifies for leave. Rotate topics
  // for the next person in line, without taking urgent recovery out of turn.
  const rotate = largeTeam && ((recentLeave && (developmentDue || payDue)) ||
    (developmentDue && c.lastTopic === "leave"));
  if (day - (c.rested ?? joined) >= 82 + offset && !(payDue && c.lastTopic === "leave") && !rotate) return ask("leave", [
    "I’d like to spend a week with my family. Can we arrange cover for me?",
    "My friends are planning a hiking trip. Can I take next week off to join them?",
    "I’m moving apartments. Could I take a week off to get settled?",
    "My sister is getting married out of town. Can I use a week of leave for the trip?",
    "I booked a campsite with no signal. Could we plan a week without me on call?",
    "I promised to help my parents move. Could I take a week away from the office?",
  ][(offset + Math.floor(day / 80)) % 6]);
  if (payDue)
    return ask("raise", c.reviewed !== undefined && job
      ? "I’ve taken on more work on " + job.name + ". Could we revisit my " + dollars(e.salary) + " monthly salary and discuss a 10% raise?"
      : "Could we review my pay? I’m on " + dollars(e.salary) + " a month. A 10% raise would make a real difference.");
  // Keep development opportunities behind time off, compensation and urgent needs.
  if (!developmentDue) return;
  const subject = sessions[e.role];
  const canSpeak = life.launches > 0;
  const canTrain = e.skills[skill[e.role]] < 10;
  if (canSpeak && (!canTrain || (offset + Math.floor(tenure / 150)) % 2 === 0))
    return ask("talk", "A local conference wants me to speak about " + subject + " after our last launch. Can the company cover travel?");
  if (canTrain)
    return ask("workshop", "There’s a hands-on workshop on " + subject + ". Could I go for three days and bring the exercises back to the team?");
}

// Routine requests slow down with scale. Exhaustion keeps the early cadence
// and resignations always pause the clock before their grace period.
export function advanceCare(staff: Employee[], projects: Project[], departures: Departure[], day: number, crunch: boolean) {
  const events: string[] = [];
  const employees = staff.map(e => {
    const c = { ...e.career };
    if (c.missed && day >= c.missed.due + followUpDays) c.missed = undefined;
    if (c.leaveUntil && day >= c.leaveUntil) {
      c.leaveUntil = undefined;
      events.push(e.name + " returned from leave.");
      return { ...e, career: c, life: remember(lifeOf(e), day, "Back from paid leave.") };
    }
    const exhausted = lifeOf(e).energy < 20 || e.morale < 35;
    c.strain = clamp((c.strain ?? 0) + (c.leaveUntil ? -4 : exhausted ? 3 : c.dispute ? 0.6 : 0));
    return { ...e, career: c };
  });
  let state: StaffState = { employees, projects, departures, daysPlayed: day };
  for (const person of employees) {
    const req = person.career.request;
    if (!req || day < req.due) continue;
    const current = state.employees.find(p => p.id === person.id);
    if (!current) continue;
    state = { ...state, ...resolve(state, current, req, "missed") };
    events.push(person.name + (req.kind === "notice" ? " resigned." : " didn’t hear back about " + topics[req.kind].toLowerCase() + "."));
  }
  const size = state.employees.length;
  const interval = size >= 25 ? 14 : size >= 15 ? 12 : size >= 8 ? 8 : 5;
  const last = state.employees.reduce<Career>((recent, e) =>
    (e.career?.lastAsk ?? -100) > (recent.lastAsk ?? -100) ? e.career! : recent, {});
  const elapsed = day - (last.lastAsk ?? -100);
  // Reserve intervening slots for other topics. Track opening day even
  // if the employee has since raised a different concern.
  const payWindow = size < 8 || state.employees.every(({ career: c }) =>
    day - (c?.lastPayAsk ?? (c?.lastTopic === "raise" ? c.lastAsk : undefined) ?? -Infinity) >= interval * 3);
  const recentLeave = state.employees.some(({career: c}) =>
    c?.lastTopic === "leave" && day - (c.lastAsk ?? -Infinity) < interval * 3);
  const queue = state.employees.map(e => {
    const req = proposal(e, state, crunch, payWindow, recentLeave);
    const urgent = req?.kind === "leave" && lifeOf(e).energy < 35;
    const wait = req?.kind === "notice" ? 0 : urgent ? 5 : interval;
    // Give variety a small weight without starving an older request.
    const priority = (e.career?.lastAsk ?? lifeOf(e).joined ?? 0) + (req?.kind === last.lastTopic ? interval * 2 : 0);
    return { e, req, wait, priority };
  }).filter(item => item.req && elapsed >= item.wait)
    .sort((a,b) => Number(b.req?.kind === "notice") - Number(a.req?.kind === "notice") ||
      a.wait - b.wait || a.priority - b.priority || lifeOf(a.e).energy - lifeOf(b.e).energy);
  const { e, req } = queue[0] ?? {};
  if (req) {
    events.push(e.name + " · " + topics[req.kind] + " · See Team");
    state.employees = state.employees.map(p => p === e
      ? { ...p, career: { ...p.career, missed: undefined, request: req, dispute: req.peerId, lastAsk: day,
          lastPayAsk: req.kind === "raise" ? day : p.career?.lastPayAsk, lastTopic: req.kind } }
      : p.id === req.peerId ? { ...p, career: { ...p.career, missed: undefined, dispute: e.id, lastAsk: day, lastTopic: req.kind } } : p);
  }
  return { ...state, events, pause: req?.kind === "notice" };
}
