import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import GameScreen from "./GameScreen";
import { useGameStore } from "../store/gameStore";
import { storyMilestones } from "../data/characters";

vi.mock("./OfficeView", () => ({ default: () => <div>Garage</div> }));

it("waits for the player to finish reading before resuming a running company", async () => {
  localStorage.clear();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0.99);
  const root = createRoot(document.createElement("div"));
  const state = useGameStore.getState();
  state.initializeGame();
  useGameStore.setState({
    activeStoryMilestone: storyMilestones.find(m => m.id === "first-ship"),
    isPaused: false,
    gameSpeed: 4, daySeconds: 1,
  });
  const methods = Object.getOwnPropertyDescriptors(HTMLDialogElement.prototype);
  Object.assign(HTMLDialogElement.prototype, { showModal() {}, close() {} });
  try {
    await act(async () => root.render(<GameScreen />));
    act(() => vi.advanceTimersByTime(3000));
    expect(useGameStore.getState().daysPlayed).toBe(0);
    act(() => state.dismissStoryMilestone());
    act(() => vi.advanceTimersByTime(300));
    expect(useGameStore.getState().daysPlayed).toBe(1);
    const planner = document.createElement('dialog');
    planner.setAttribute('open', '');
    document.body.appendChild(planner);
    try {
      act(() => vi.advanceTimersByTime(2000));
      expect(useGameStore.getState().daysPlayed).toBe(1);
    } finally {
      planner.remove();
    }
    act(() => vi.advanceTimersByTime(250));
    expect(useGameStore.getState().daysPlayed).toBe(2);
    act(() => state.togglePause());
    act(() => vi.advanceTimersByTime(3000));
    expect(useGameStore.getState().daysPlayed).toBe(2);
  } finally {
    act(() => root.unmount());
    for (const name of ["showModal", "close"]) {
      if (methods[name]) Object.defineProperty(HTMLDialogElement.prototype, name, methods[name]);
      else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
    }
    vi.useRealTimers();
    vi.restoreAllMocks();
  }
});
