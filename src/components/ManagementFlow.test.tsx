import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import IntroScreen from "./IntroScreen";
import GameScreen from "./GameScreen";
import OneOnOne from "./OneOnOne";
import InvestorMeeting from "./InvestorMeeting";
import MarketView from "./MarketView";
import StoryNotification from "./StoryNotification";
import ProjectsPanel from "./ProjectsPanel";
import ResearchTree from "./ResearchTree";
import EmployeesPanel from "./EmployeesPanel";
import KeyboardShortcuts from "./KeyboardShortcuts";
import { useGameStore, type Employee } from "../store/gameStore";
import { contributors, founderId } from "../data/contributors";
import { officeMoments } from "../store/teamStories";
import { livePlans } from "../data/walkGrid";
import { defaultFounder, startups } from "../data/founder";

vi.mock("./OfficeView", () => ({ default: () => <div>Office</div> }));

function typeField(selector: string, value: string) {
  const input = container.querySelector<HTMLInputElement>(selector)!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value")!.set!.call(input,value);
    input.dispatchEvent(new Event("input",{bubbles:true}));
  });
}
function typeCompanyName(value: string) {
  typeField("#company-name", value);
}
function selectOption(select: HTMLSelectElement, value: string) {
  act(() => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

const employee: Employee = {
  id: "engineer-1",
  name: "Alex Chen",
  role: "engineer",
  salary: 3000,
  morale: 80,
  traits: [],
  skills: { research: 3, development: 5, creativity: 2, management: 1 },
};
let container: HTMLDivElement;
let root: Root;
function button(text: string) {
  const element = [...document.querySelectorAll("button")].find((b) =>
    (b.getAttribute("aria-label") ?? b.textContent)?.includes(text),
  );
  if (!element) throw new Error(`Button not found: ${text}`);
  return element;
}
function click(text: string) {
  act(() => button(text).click());
}
beforeEach(() => {
  localStorage.clear();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  useGameStore.getState().initializeGame();
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value() {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value() {
      this.removeAttribute("open");
    },
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("management workflows", () => {
  it("previews a name before founding and lets players cancel replacing their save", () => {
    localStorage.setItem("aiLabTycoon_settings", JSON.stringify({skipIntro:true}));
    const start = vi.fn();
    act(()=>root.render(<IntroScreen onNewGame={start} onContinue={vi.fn()} />));
    click("Found a startup");
    typeCompanyName("   ");
    expect(button("Start company").disabled).toBe(true);
    typeCompanyName("  Echo  Works ");
    expect(container.querySelector(".company-sign")?.textContent).toBe("Echo Works");
    click("Start company");
    expect(start).toHaveBeenCalledWith("Echo Works", expect.objectContaining({ origin: "maker", name: "Alex Rivera" }));

    useGameStore.getState().saveGame();
    const original = localStorage.getItem("aiLabTycoonSave");
    act(()=>root.render(<IntroScreen key="existing" onNewGame={start} onContinue={vi.fn()} />));
    click("Found a startup");
    typeCompanyName("New venture");
    expect(button("Replace save").disabled).toBe(false);
    click("Cancel");
    expect(start).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("aiLabTycoonSave")).toBe(original);
  });

  it("starts a new company with a chosen portrait, university and mission", () => {
    localStorage.setItem("aiLabTycoon_settings", JSON.stringify({ skipIntro: true }));
    const start = vi.fn();
    act(() => root.render(<IntroScreen onNewGame={start} onContinue={vi.fn()} />));
    click("Found a startup");
    typeCompanyName("Paper Plane");
    typeField("#founder-name", "  ");
    expect(button("Start company").disabled).toBe(true);
    typeField("#founder-name", " Rae Lin ");
    typeField("#founder-mission", "make school supplies affordable");
    click("Next portraits");
    click("Portrait 22");
    click("Lab researcher");
    selectOption(container.querySelector("#founder-network")!, "Stanford University");
    click("Start company");
    expect(start).toHaveBeenCalledWith("Paper Plane", {
      name: "Rae Lin", portrait: "staff-22", mission: "make school supplies affordable",
      origin: "academic", network: "Stanford University",
    });
  });

  it("enrolls an existing company in the story and keeps the decision when editing the founder", async () => {
    useGameStore.setState({ employees: [employee], daysPlayed: 20 });
    await act(async () => root.render(<GameScreen />));
    click("Founder story");
    click("Lab researcher");
    click("Begin my story");
    click("Revive your thesis project");
    expect(useGameStore.getState().researchPoints).toBe(8);
    click("Next chapter");
    expect(container.querySelector(".founder-story")?.textContent).toContain(employee.name);
    click("Start a referral circle");
    click("Back to the company");
    click("Founder story");
    expect(container.querySelector(".founder-story")?.textContent).toContain("30%");
    click("Edit");
    expect(container.querySelector<HTMLSelectElement>("#founder-network")!.disabled).toBe(true);
    typeField("#founder-name", "Lee");
    click("Save founder");
    const { founder, daysPlayed } = useGameStore.getState();
    expect(founder?.name).toBe("Lee");
    expect(founder?.journal.map(entry => entry.choice)).toEqual(["past", "referrals"]);
    expect(daysPlayed).toBe(20);
  });

  it("unlocks former coworkers at two launches and keeps their work history in check-ins", () => {
    useGameStore.getState().initializeGame("NewCo", { ...defaultFounder, origin: "operator", network: startups[1] });
    act(() => root.render(<><EmployeesPanel /><OneOnOne /></>));
    click("Find talent");
    const [role, pool] = container.querySelectorAll<HTMLSelectElement>(".recruit-search select");
    expect(pool.querySelector<HTMLOptionElement>('[value="network"]')!.disabled).toBe(true);
    expect(pool.querySelector<HTMLOptionElement>('[value="startup"]')!.disabled).toBe(true);
    act(() => { useGameStore.setState({ totalProjectsCompleted: 2 }); });
    expect(pool.querySelector<HTMLOptionElement>('[value="network"]')!.disabled).toBe(false);
    selectOption(role, "designer");
    selectOption(pool, "network");
    expect(container.querySelector(".recruit-profile")?.textContent).toContain("15% off signing");
    click("Hire ");
    const person = useGameStore.getState().employees[0];
    expect(person.role).toBe("designer");
    expect(person.experience?.formerStartup).toBe(startups[1]);
    click("Check in with");
    expect(container.querySelector(".conversation")?.textContent).toContain(person.experience?.previousWork);
  });

  it("renames the active company from the game menu and sidebar", async () => {
    await act(async()=>root.render(<GameScreen />));
    click("Open game menu");
    act(()=>container.querySelector<HTMLButtonElement>(".game-menu button")!.click());
    typeCompanyName("Redwood");
    click("Save name");
    expect(container.querySelector(".brand bdi")?.textContent).toBe("Redwood");
    expect(document.title).toContain("Redwood");
    click("Rename company, Redwood");
    typeCompanyName("Abandoned draft");
    click("Cancel");
    expect(useGameStore.getState().companyName).toBe("Redwood");
  });

  it("opens a resignation notice, asks twice before departure, and leaves a record", () => {
    useGameStore.setState({ employees: [{ ...employee, portrait: 4, career: { strain: 100, grievance: "raise" } }], isPaused: false });
    useGameStore.getState().advanceDay();
    act(() => root.render(<><EmployeesPanel /><OneOnOne /></>));
    click("Talk now");
    expect(button("Offer a 12% raise").textContent).toContain("+$360/month");
    click("Accept resignation");
    expect(useGameStore.getState().employees).toHaveLength(1);
    click("Confirm departure");
    expect(useGameStore.getState().employees).toHaveLength(0);
    expect(container.textContent).toContain("Alex Chen left on day 2");
    expect(container.querySelector("dialog")).toBeNull();
  });

  it("gives a founder a day-one garage desk and lets them ship a solo project across a save", () => {
    const game = useGameStore.getState;
    game().initializeGame("Switchyard", defaultFounder);
    const garage = livePlans(game().office, contributors(game()))[0];
    expect(garage.filter(p => p.kind === "desk")).toHaveLength(4);
    expect(garage.find(p => p.occupantId === founderId)?.name).toBe(defaultFounder.name);
    expect(officeMoments(game())[0]).toMatchObject({ kind: "desk", ids: [founderId] });
    vi.spyOn(Math, "random").mockReturnValue(.99);
    act(() => root.render(<ProjectsPanel />));
    click("New project");
    click("Basic Chatbot");
    click(defaultFounder.name);
    click("Quick demo");
    const forecast = Number(container.textContent?.match(/(\d+) days · [\d.]+\/10 quality/)?.[1]);
    expect(forecast).toBeGreaterThan(0);
    click("Start project");
    act(() => { game().saveGame(); game().loadGame(); });
    expect(game().projects[0].team).toEqual([founderId]);
    expect(officeMoments(game())[0].title).toContain("Basic Chatbot");
    act(() => {
      if (game().isPaused) game().togglePause();
      for (let day = 1; day < forecast; day++) game().advanceDay();
    });
    expect(game().projects).toHaveLength(1);
    act(() => game().advanceDay());
    expect(game().shippedProducts).toHaveLength(1);
    expect(game().employees).toHaveLength(0);
  });

  it("pairs the founder with a hire and keeps the bond without duplicating the founder", () => {
    const game = useGameStore.getState;
    game().initializeGame("Switchyard", defaultFounder);
    useGameStore.setState({employees: [employee], conversationId: employee.id});
    act(() => root.render(<OneOnOne />));
    expect(container.textContent).toContain(defaultFounder.name + " · Founder");
    click("Pair up for a week");
    act(() => { game().loadGame(); });
    expect(game().employees).toHaveLength(1);
    expect(game().employees[0].life?.bonds[founderId]).toBe(4);
    expect(game().employees[0].life?.memories[0].text).toContain(defaultFounder.name);
    expect(officeMoments(game())[0]).toMatchObject({kind:"pair", ids:[employee.id, founderId]});
    expect(game().checkIn(founderId, "credit")).toBe(false);
  });

  it("keeps a founder's private office assigned after reloading the house", () => {
    const game = useGameStore.getState;
    game().initializeGame("Switchyard", defaultFounder);
    useGameStore.setState({office:{...game().office, size:"house", installedUpgrades:[]}});
    const plan = () => livePlans(game().office, contributors(game()))[0];
    const edited = plan().map(p => p.kind === "private" ? {...p, ownerId:founderId} : p);
    expect(game().saveFloor(0, edited)).toBe(true);
    game().loadGame();
    expect(plan().find(p => p.kind === "private")?.ownerId).toBe(founderId);
  });

  it("takes a new hire directly into planning and commits the chosen scope", () => {
    const navigate = vi.fn();
    useGameStore.setState({ employees: [employee] });
    act(() => root.render(<EmployeesPanel navigate={navigate} />));
    click("Plan a project");
    click("Basic Chatbot");
    click("Alex Chen");
    click("Polished");
    click("Start project");
    expect(useGameStore.getState().projects[0]).toMatchObject({
      quality: 3, maxProgress: 42, team: [employee.id],
    });
    expect(navigate).toHaveBeenCalledWith("projects");
  });

  it("keeps a launch and its reputation milestone together across a reload and one dismissal", () => {
    const game = useGameStore.getState;
    useGameStore.setState({ totalProjectsCompleted: 1, reputation: 20,
      shippedProducts: [{ id: "first", name: "Sundial", type: "chatbot-basic",
        launchCustomers: 100, customers: 100, dailyRevenue: 100, launchDay: 12, unlockedAt: "2024-01-12" }] });
    act(() => root.render(<StoryNotification />));
    expect(container.textContent).toContain("Sundial is live!");
    expect(container.querySelector("summary")?.textContent).toBe("Rising Star");
    expect(game().reputation).toBe(25);
    game().saveGame();
    act(() => { expect(game().loadGame()).toBe(true); });
    expect(container.querySelectorAll("dialog")).toHaveLength(1);
    expect(container.querySelector("summary")?.textContent).toBe("Rising Star");
    expect(game().reputation).toBe(25);
    click("Back to building");
    expect(container.querySelector("dialog")).toBeNull();
    act(() => { expect(game().loadGame()).toBe(true); });
    expect(game().activeStoryMilestone).toBeNull();
    expect(game().reputation).toBe(25);
  });

  it("ships even with low skills and persists the launch figures and reward once", () => {
    const junior = {
      ...employee, skills: { research: 4, development: 1, creativity: 3, management: 2 },
    };
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    useGameStore.setState({ employees: [junior] });
    act(() => root.render(<><ProjectsPanel /><StoryNotification /></>));
    click("New project");
    click("Basic Chatbot");
    click("Alex Chen");
    click("Quick demo");
    const forecast = container.querySelector(".forecast")?.textContent ?? "";
    const terms = forecast.match(/(\d+) days · ([\d.]+)\/10 quality · \$(\d+) revenue/);
    const audience = forecast.match(/(\d+) subscribers · \$(\d+)\/day/);
    expect(terms).toBeTruthy();
    expect(audience).toBeTruthy();
    const days = Number(terms![1]);
    const launchRevenue = Number(terms![3]);
    const dailyRevenue = Number(audience![2]);
    expect(days).toBeGreaterThan(1);
    expect(launchRevenue).toBeGreaterThan(0);
    expect(dailyRevenue).toBeGreaterThan(0);
    click("Start project");
    const state = useGameStore.getState();
    expect(state.projects[0].maxProgress).toBe(18);
    act(() => {
      state.togglePause();
      for (let i = 1; i < days; i++) state.advanceDay();
    });
    expect(useGameStore.getState().shippedProducts).toHaveLength(0);
    act(() => state.advanceDay());
    expect(container.textContent).toContain("Basic Chatbot is live!");
    const shipped = useGameStore.getState();
    expect(shipped.shippedProducts[0]).toMatchObject({ launchRevenue, dailyRevenue, customers: Number(audience![1]) });
    expect(shipped.shippedProducts[0].quality?.toFixed(1)).toBe(terms![2]);
    expect(shipped.projects).toHaveLength(0);
    click("Back to building");
    act(() => { state.loadGame(); });
    expect(useGameStore.getState().reputation).toBe(shipped.reputation);
    expect(useGameStore.getState().activeStoryMilestone).toBeNull();
    expect(container.textContent).toContain(`$${launchRevenue} at launch`);
    expect(container.textContent).toContain("Target missed");
    click("Host a user Q&A");
    expect(container.textContent).toContain(`+$${dailyRevenue + 10}/day`);
    expect(container.textContent).not.toContain("Ship a patch");
    act(() => root.render(<MarketView navigate={vi.fn()} />));
    click("Cortex Systems");
    expect(container.textContent).toContain("0W / 1L");
    click("Nexus Intelligence");
    expect(container.textContent).toContain("0W / 0L");
  });

  it("explains the real audience wait and suggests an affordable new line or rollout", () => {
    const game = useGameStore.getState;
    game().initializeGame("Baylight", defaultFounder);
    const product = {
      id: "first", name: "CounterTalk", type: "chatbot-basic", launchDay: 11,
      launchCustomers: 146, dailyRevenue: 146, unlockedAt: "2024-01-12",
    };
    useGameStore.setState({ daysPlayed: 18, employees: [employee], shippedProducts: [product] });
    act(() => root.render(<ProjectsPanel />));
    click("New project");
    click("Basic Chatbot");
    click(defaultFounder.name);
    const tip = () => container.querySelector(".forecast")?.textContent;
    expect(tip()).toContain("CounterTalk needs 83 more days");
    expect(tip()).toContain("Transformer Basics");
    expect(tip()).not.toContain("Expand ");
    act(() => useGameStore.setState({ unlockedProjectTypes: ["chatbot-basic", "voice-ai"] }));
    expect(tip()).toContain("Voice Assistant reaches a different audience");
    act(() => useGameStore.setState({ money: 5_000 }));
    expect(tip()).not.toContain("Voice Assistant");
    act(() => useGameStore.setState({ daysPlayed: 101, shippedProducts: [
      { ...product, id: "second", name: "CounterTalk Plus", launchDay: 95 }, product,
    ] }));
    expect(tip()).toContain("Expand CounterTalk under Live products");
    expect(tip()).toContain("Regional launch costs $1,300");
    act(() => useGameStore.setState({ debt: 1 }));
    expect(tip()).toContain("Settle outstanding bills");
    expect(tip()).not.toContain("Expand ");
    act(() => useGameStore.setState({ debt: 0, money: 1_200 }));
    expect(tip()).toContain("$100 more for CounterTalk");
    act(() => useGameStore.setState({ money: 2_000, currentDate: new Date(2024, 0, 31) }));
    expect(tip()).toContain("rollout would put payroll at risk");
    expect(tip()).not.toContain("Expand ");
  });

  it("keeps live rollout timing, minimum sales and exhausted markets out of expansion recommendations", () => {
    const first = {
      id: "first", name: "CounterTalk", type: "chatbot-basic", launchDay: 11,
      launchCustomers: 146, dailyRevenue: 146, unlockedAt: "2024-01-12",
      rollout: { level: 1, day: 105, duration: 30 },
    };
    useGameStore.setState({ daysPlayed: 134, employees: [employee], shippedProducts: [first] });
    act(() => root.render(<ProjectsPanel />));
    click("New project");
    click("Basic Chatbot");
    click(employee.name);
    const tip = () => container.querySelector(".forecast")?.textContent;
    expect(tip()).toContain("1 more day in its current rollout");
    act(() => useGameStore.setState({ daysPlayed: 135, totalRevenueEver: 1_200_000 }));
    expect(tip()).toContain("National rollout requires $50,000 more");
    expect(tip()).not.toContain("Expand ");
    act(() => useGameStore.setState({ shippedProducts: [{ ...first, rollout: { ...first.rollout, level: 5 } }] }));
    expect(tip()).toContain("Previous releases reduce demand");
    expect(tip()).not.toContain("Expand ");
  });

  it("shows a shared lab schedule and pauses a build until the missing teammate is replaced", () => {
    const game = useGameStore.getState;
    game().initializeGame("Quartermaster", defaultFounder);
    const lab = { ...employee, role: "researcher" as const };
    useGameStore.setState({ employees: [lab], unlockedProjectTypes: ["chatbot-basic", "chatbot-advanced"] });
    act(() => root.render(<ResearchTree navigate={vi.fn()} />));
    click("Start research");
    expect(container.textContent).toContain("1 / 1 researchers assigned");
    act(() => root.render(<ProjectsPanel />));
    click("New project");
    click("ChatGPT Clone");
    click(defaultFounder.name);
    click(lab.name);
    expect(container.textContent).toContain("50% available");
    click("Start project");
    expect(container.textContent).toContain("50% assigned");
    act(() => root.render(<ResearchTree navigate={vi.fn()} />));
    expect(container.textContent).toContain("Alex Chen · 50% of their time");
    act(() => root.render(<ProjectsPanel />));
    click("Remove Alex Chen from project");
    expect(container.textContent).toContain("needs 2 active people");
    act(() => {
      game().setGameSpeed(1);
      game().advanceDay();
    });
    expect(game().projects[0].progress).toBe(0);
    expect(game().researchNodes[0].progress).toBeCloseTo(1.9);
    click("Assign team");
    click(lab.name);
    act(() => game().advanceDay());
    expect(game().projects[0].progress).toBeGreaterThan(0);
    expect(game().researchNodes[0].progress).toBeCloseTo(2.35);
  });

  it("requires a funded, available team and charges once when creating a project", () => {
    useGameStore.setState({ employees: [employee], money: 2000 });
    act(() => root.render(<ProjectsPanel />));
    click("New project");
    click("Basic Chatbot");
    expect(button("Start project").disabled).toBe(true);
    click("Alex Chen");
    expect(button("Start project").disabled).toBe(false);
    click("Start project");
    const state = useGameStore.getState();
    expect(state.money).toBe(0);
    expect(state.projects).toHaveLength(1);
    expect(state.projects[0].team).toEqual([employee.id]);
    expect(document.querySelector("dialog")).toBeNull();
    click("New project");
    click("Basic Chatbot");
    expect(document.querySelector("dialog")?.textContent).toContain(
      "No one available",
    );
    expect(button("Start project").disabled).toBe(true);
  });
  it("reacts to lost funding while the project dialog is open", () => {
    useGameStore.setState({ employees: [employee] });
    act(() => root.render(<ProjectsPanel />));
    click("New project");
    click("Basic Chatbot");
    click("Alex Chen");
    act(() => useGameStore.setState({ money: 100 }));
    expect(button("Start project").disabled).toBe(true);
    click("Start project");
    expect(useGameStore.getState().projects).toHaveLength(0);
  });
  it("removes departed staff from project assignments as well as payroll", () => {
    useGameStore.setState({
      employees: [employee],
      projects: [
        {
          id: "p1",
          name: "AI Test",
          type: "chatbot-basic",
          complexity: "simple",
          progress: 0,
          maxProgress: 30,
          quality: 2,
          marketAppeal: 3,
          team: [employee.id],
        },
      ],
    });
    act(() => root.render(<EmployeesPanel />));
    click("Let go");
    click("Confirm departure");
    expect(useGameStore.getState().employees).toHaveLength(0);
    expect(useGameStore.getState().projects[0].team).toEqual([]);
  });
  it("opens a teammate check-in, pairs colleagues and enforces the cooldown", () => {
    useGameStore.setState({ employees: [employee, { ...employee, id: "t2", name: "Drew Smith" }] });
    act(() => root.render(<><EmployeesPanel /><OneOnOne /></>));
    click("Check in with Alex Chen");
    expect(document.querySelector("dialog")?.textContent).toContain("Personal goal");
    click("Pair up for a week");
    const dialog = document.querySelector("dialog")!;
    expect(dialog.textContent).toContain("Next check-in on day 15");
    expect(dialog.textContent).toContain("Paired up with Drew Smith");
    expect(dialog.textContent).not.toContain("Give public credit");
    click("View Drew Smith’s profile");
    expect(dialog.textContent).toContain("Paired up with Alex Chen");
    click("Close dialog");
    expect(useGameStore.getState().conversationId).toBeNull();
  });

  it("prevents hiring past the office capacity", () => {
    useGameStore.setState({
      employees: Array.from({ length: 8 }, (_, i) => ({
        ...employee,
        id: `e${i}`,
      })),
    });
    act(() => root.render(<EmployeesPanel />));
    click("Find talent");
    expect(button("Hire ").disabled).toBe(true);
    expect(document.querySelector("dialog")?.textContent).toContain(
      "Your office is full",
    );
  });
  it("finds a specialist without cycling through unrelated roles and saves the hire immediately", () => {
    act(() => root.render(<EmployeesPanel />));
    expect(container.querySelector(".shortlist")?.textContent).toContain("researcher");
    click("Find talent");
    const filter = document.querySelector<HTMLSelectElement>("dialog select")!;
    act(() => {
      filter.value = 'researcher';
      filter.dispatchEvent(new Event('change', { bubbles: true }));
    });
    click("Next candidate");
    click("Hire ");
    const state = useGameStore.getState();
    expect(state.employees[0].role).toBe("researcher");
    expect(state.employees[0].skills.research).toBeGreaterThanOrEqual(3);
    act(() => { state.initializeGame(); state.loadGame(); });
    expect(useGameStore.getState().employees[0].id).toBe(state.employees[0].id);
  });
  it("charges the displayed signing cost and adds the hired candidate", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.3);
    act(() => root.render(<EmployeesPanel />));
    click("Find talent");
    const money = useGameStore.getState().money;
    click("Hire ");
    const state = useGameStore.getState();
    expect(state.employees).toHaveLength(1);
    expect(state.money).toBe(money - state.employees[0].salary);
  });
  it("lets dialogs and focused controls own keyboard input", () => {
    const navigate = vi.fn();
    act(() =>
      root.render(
        <>
          <KeyboardShortcuts setCurrentView={navigate} />
          <button>Native action</button>
        </>,
      ),
    );
    const control = button("Native action");
    act(() =>
      control.dispatchEvent(
        new KeyboardEvent("keydown", { key: " ", bubbles: true }),
      ),
    );
    expect(useGameStore.getState().isPaused).toBe(true);
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    container.appendChild(dialog);
    act(() =>
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key: "p", bubbles: true }),
      ),
    );
    expect(navigate).not.toHaveBeenCalled();
    dialog.remove();
    act(() =>
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key: "p", bubbles: true }),
      ),
    );
    expect(navigate).toHaveBeenCalledWith("projects");
  });
});

it("shows final dilution after a counteroffer and retains it in The Valley", () => {
  useGameStore.setState({
    funding: { ...useGameStore.getState().funding,
      offer: { round: "seed", investor: 1, cash: 50000, equity: 10 } },
    meetingOpen: true, reputation: 30,
  });
  act(() => root.render(<InvestorMeeting />));
  expect(container.textContent).toContain("81.0%");
  click("Keep 3 more points");
  expect(container.textContent).toContain("83.7%");
  expect(container.textContent).not.toContain("Ask for 25%");
  click("Decide later");
  expect(useGameStore.getState().meetingOpen).toBe(false);
  act(() => root.render(<MarketView navigate={vi.fn()} />));
  click("Review $50,000 offer");
  expect(useGameStore.getState().meetingOpen).toBe(true);
  act(() => root.render(<InvestorMeeting />));
  click("Sign deal");
  act(() => root.render(<MarketView navigate={vi.fn()} />));
  expect(container.textContent).toContain("83.7% founder stake");
  expect(container.textContent).toContain("$50,000 for 7%");
});

it("offers a unique name for a repeat product and prevents a manual collision before charging", () => {
  const game = useGameStore.getState;
  useGameStore.setState({ employees: [employee], money: 5000,
    shippedProducts: [{ id: "first", name: "Basic Chatbot", type: "chatbot-basic", dailyRevenue: 90, unlockedAt: "2024-01-10" }] });
  act(() => root.render(<ProjectsPanel />));
  click("New project");
  click("Basic Chatbot");
  click("Alex Chen");
  expect(container.querySelector<HTMLInputElement>("#project-name")?.placeholder).toBe("Basic Chatbot 2");
  expect(button("Start project").disabled).toBe(false);
  typeField("#project-name", " basic   CHATBOT ");
  expect(button("Start project").disabled).toBe(true);
  click("Start project");
  expect(game().money).toBe(5000);
  expect(game().projects).toHaveLength(0);
  click("Use basic CHATBOT 2");
  click("Start project");
  expect(game().money).toBe(3000);
  expect(game().projects[0].name).toBe("basic CHATBOT 2");
});

it("uses the current office for both a hiring story and grouped recaps after reloading", () => {
  const game = useGameStore.getState;
  useGameStore.setState({ office: { ...game().office, size: "half", level: 4 },
    employees: Array.from({ length: 10 }, (_, index) => ({ ...employee, id: String(index) })) });
  act(() => root.render(<StoryNotification />));
  expect(container.textContent).toContain("fourth hire has arrived at West Wing");
  game().saveGame();
  act(() => { expect(game().loadGame()).toBe(true); });
  expect(container.textContent).toContain("Ten employees at West Wing");
  expect(container.textContent).toContain("other half of the floor");
  expect(container.textContent).not.toContain("need a real office");
});
