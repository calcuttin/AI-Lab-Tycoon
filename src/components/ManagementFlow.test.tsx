import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import OneOnOne from "./OneOnOne";
import InvestorMeeting from "./InvestorMeeting";
import MarketView from "./MarketView";
import StoryNotification from "./StoryNotification";
import ProjectsPanel from "./ProjectsPanel";
import EmployeesPanel from "./EmployeesPanel";
import KeyboardShortcuts from "./KeyboardShortcuts";
import { useGameStore, type Employee } from "../store/gameStore";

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
    expect(container.textContent).toContain("18 days · 1.8/10 quality · $570 revenue");
    click("Start project");
    const state = useGameStore.getState();
    expect(state.projects[0].maxProgress).toBe(18);
    act(() => {
      state.togglePause();
      for (let i = 0; i < 18; i++) state.advanceDay();
    });
    expect(container.textContent).toContain("Basic Chatbot is live!");
    const shipped = useGameStore.getState();
    expect(shipped.shippedProducts[0]).toMatchObject({ launchRevenue: 570, dailyRevenue: 25 });
    expect(shipped.projects).toHaveLength(0);
    click("Back to building");
    act(() => { state.loadGame(); });
    expect(useGameStore.getState().reputation).toBe(shipped.reputation);
    expect(useGameStore.getState().activeStoryMilestone).toBeNull();
    expect(container.textContent).toContain("$570 at launch");
    expect(container.textContent).toContain("Target missed");
    click("Host a user Q&A");
    expect(container.textContent).toContain("+$35/day");
    expect(container.textContent).not.toContain("Ship a patch");
    act(() => root.render(<MarketView navigate={vi.fn()} />));
    click("Cortex Systems");
    expect(container.textContent).toContain("0W / 1L");
    click("Nexus Intelligence");
    expect(container.textContent).toContain("0W / 0L");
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
      employees: Array.from({ length: 6 }, (_, i) => ({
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
