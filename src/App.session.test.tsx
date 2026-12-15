import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "./store/gameStore";
import App from "./App";

vi.mock("./components/GameScreen", () => ({
  default: ({
    isNewGame,
    onReplayIntro,
  }: {
    isNewGame: boolean;
    onReplayIntro: () => void;
  }) => (
    <div data-session={isNewGame ? "new" : "continue"}>
      <button onClick={onReplayIntro}>Replay intro</button>
    </div>
  ),
}));
vi.mock("./components/IntroScreen", () => ({
  default: ({
    forcePlay,
    onNewGame,
    onContinue,
    onIntroFinished,
  }: {
    forcePlay: boolean;
    onNewGame: (name: string) => void;
    onContinue: () => void;
    onIntroFinished: () => void;
  }) => (
    <>
      <button onClick={forcePlay ? onIntroFinished : () => onNewGame("Lime Street")}>
        {forcePlay ? "Finish replay" : "Start company"}
      </button>
      {!forcePlay && <button data-continue onClick={onContinue}>Continue</button>}
    </>
  ),
}));

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
});

describe("founding a startup", () => {
  const host = document.createElement("div");
  let root: ReturnType<typeof createRoot>;
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    root = createRoot(host);
  });
  afterEach(() => act(() => root.unmount()));

  it.each(["ended", "error", "skip", "timeout"])("hands off to the garage on %s", (reason) => {
    localStorage.setItem("aiLabTycoon_settings", JSON.stringify({ introMuted: true }));
    act(() => root.render(<App />));
    act(() => host.querySelector("button")!.click());
    const video = host.querySelector("video")!;
    expect(video.src).toMatch(/\/intro\/founding\.mp4$/);
    expect(video.muted).toBe(true);
    expect(JSON.parse(localStorage.getItem("aiLabTycoonSave")!).companyName).toBe("Lime Street");
    act(() => vi.advanceTimersByTime(4000));
    expect(host.querySelector("[data-session]")).toBeNull();
    expect(useGameStore.getState().daysPlayed).toBe(0);
    act(() => {
      if (reason === "skip") host.querySelector<HTMLButtonElement>(".film-control--skip")!.click();
      else if (reason === "timeout") vi.advanceTimersByTime(8000);
      else video.dispatchEvent(new Event(reason));
    });
    expect(host.querySelector('[data-session="new"]')).not.toBeNull();
    expect(host.querySelector("video")).toBeNull();
  });

  it("bypasses the trip for reduced motion", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    act(() => root.render(<App />));
    act(() => host.querySelector("button")!.click());
    expect(host.querySelector("video")).toBeNull();
    act(() => vi.advanceTimersByTime(450));
    expect(host.querySelector('[data-session="new"]')).not.toBeNull();
  });

  it("continues a save without playing the arrival", () => {
    useGameStore.getState().saveGame();
    act(() => root.render(<App />));
    act(() => host.querySelector<HTMLButtonElement>("[data-continue]")!.click());
    expect(host.querySelector("video")).toBeNull();
    act(() => vi.advanceTimersByTime(450));
    expect(host.querySelector('[data-session="continue"]')).not.toBeNull();
  });
});

describe("intro replay", () => {
  it("keeps the existing save intact when leaving the title screen", () => {
    localStorage.clear();
    const existing = JSON.stringify({ money: 1234 });
    localStorage.setItem("aiLabTycoonSave", existing);
    const root = createRoot(document.createElement("div"));
    try {
      act(() => root.render(<App />));
      window.dispatchEvent(new Event("beforeunload"));
      expect(localStorage.getItem("aiLabTycoonSave")).toBe(existing);
    } finally {
      act(() => root.unmount());
      localStorage.clear();
    }
  });

  it("returns to the current company without restarting onboarding or losing progress", () => {
    vi.useFakeTimers();
    localStorage.clear();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    try {
      act(() => root.render(<App />));
      act(() => host.querySelector("button")!.click());
      act(() => host.querySelector("video")!.dispatchEvent(new Event("ended")));
      act(() => useGameStore.setState({ money: 42420 }));
      act(() => host.querySelector("button")!.click());
      expect(host.textContent).toBe("Finish replay");
      act(() => host.querySelector("button")!.click());
      expect(host.querySelector('[data-session="continue"]')).not.toBeNull();
      expect(useGameStore.getState().money).toBe(42420);
    } finally {
      act(() => root.unmount());
      host.remove();
      vi.useRealTimers();
    }
  });
});
