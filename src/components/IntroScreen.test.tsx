import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IntroScreen from "./IntroScreen";
import { loadIntroSettings } from "../intro/settings";
import { chapterProgress, chapters, openingDuration } from "../intro/opening";

const play = vi.fn<() => Promise<void>>();
const pause = vi.fn();
const movie = () => host.querySelector("video")!;
let host: HTMLDivElement, root: Root;
const complete = vi.fn();
const button = (label: string) =>
  Array.from(host.querySelectorAll("button")).find(
    (item) =>
      item.getAttribute("aria-label") === label ||
      item.textContent?.trim() === label,
  )!;
async function render(forcePlay = false) {
  await act(async () => {
    root.render(
      <IntroScreen
        onNewGame={vi.fn()}
        onContinue={vi.fn()}
        onIntroFinished={complete}
        forcePlay={forcePlay}
      />,
    );
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  play.mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause);
  localStorage.clear();
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false })),
  );
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("cinematic intro controls", () => {
  it("honors reduced motion without downloading the video", async () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
    await render();
    expect(play).not.toHaveBeenCalled();
    expect(movie()).toBeNull();
    expect(complete).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("Found a startup");
    act(() => button("Replay film").click());
    expect(movie().getAttribute("src")).toBe("/intro/opening-portrait.mp4");
    act(() => root.render(null));
    expect(pause).toHaveBeenCalled();
  });

  it("explicit replay overrides skip and preserves pause during chapter jumps", async () => {
    localStorage.setItem("aiLabTycoon_settings", JSON.stringify({ skipIntro: true }));
    await render(true);
    expect(play).toHaveBeenCalledTimes(1);
    expect(movie().getAttribute("src")).toBe("/intro/opening.mp4");
    act(() => movie().dispatchEvent(new Event("loadedmetadata")));
    act(() => button("Pause intro").click());
    for (const { name, start } of chapters) {
      act(() => button("Jump to " + name).click());
      expect(movie().currentTime).toBe(start);
    }
    expect(play).toHaveBeenCalledTimes(1);
    act(() => button("Play intro").click());
    expect(play).toHaveBeenCalledTimes(2);
    act(() => button("Skip intro ↗").click());
    expect(complete).toHaveBeenCalledTimes(1);
    expect(movie()).toBeNull();
    expect(loadIntroSettings().skipIntro).toBe(true);
  });

  it("starts quietly if autoplay is restricted, and persists only deliberate changes", async () => {
    play.mockRejectedValueOnce(new DOMException("Gesture required", "NotAllowedError"));
    await render();
    expect(play).toHaveBeenCalledTimes(2);
    expect(movie().muted).toBe(true);
    expect(loadIntroSettings().introMuted).toBe(false);
    act(() => button("Unmute intro").click());
    expect(movie().muted).toBe(false);
    act(() => button("Mute intro").click());
    expect(loadIntroSettings().introMuted).toBe(true);
    act(() => movie().dispatchEvent(new Event("ended")));
    expect(complete).toHaveBeenCalledTimes(1);
    act(() => button("Replay film").click());
    expect(movie().muted).toBe(true);
    expect(movie().currentTime).toBe(0);
  });

  it("resumes visible tabs only when the viewer has not paused", async () => {
    const hidden = vi.spyOn(document, "hidden", "get");
    await render();
    function visible(value: boolean) {
      hidden.mockReturnValue(!value);
      act(() => document.dispatchEvent(new Event("visibilitychange")));
    }
    visible(false);
    expect(pause).toHaveBeenCalled();
    visible(true);
    expect(play).toHaveBeenCalledTimes(2);
    act(() => button("Pause intro").click());
    visible(false);
    visible(true);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("keeps progress on the encoded clock and clamps chapter boundaries", () => {
    expect(openingDuration).toBe(576/24);
    expect(chapters.slice(0, 3).map(c => c.start)).toEqual([0, 93 / 24, 156 / 24]);
    expect(chapters.at(-1)?.start).toBe(480/24);
    chapters.forEach(({start}, i) => {
      expect(chapterProgress(i, start)).toBe(0);
      expect(chapterProgress(i, openingDuration)).toBe(1);
      expect(chapterProgress(i, start-1)).toBe(0);
    });
  });
  it("keeps focused controls in charge of keyboard input", async () => {
    await render();
    const pauseButton = button("Pause intro");
    act(() => {
      pauseButton.focus();
      pauseButton.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: " ",
          code: "Space",
          bubbles: true,
        }),
      );
    });
    expect(pause).not.toHaveBeenCalled();
    act(() =>
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: " ", code: "Space" }),
      ),
    );
    expect(pause).toHaveBeenCalled();
    expect(button("Play intro")).toBeDefined();
    act(() =>
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
    );
    expect(complete).toHaveBeenCalledTimes(1);
  });
  it("stops the buffering timeout while hidden and returns to the menu on a persistent stall", async () => {
    vi.useFakeTimers();
    const hidden = vi.spyOn(document, "hidden", "get");
    try {
      await render();
      hidden.mockReturnValue(true);
      act(() => document.dispatchEvent(new Event("visibilitychange")));
      act(() => vi.advanceTimersByTime(18000));
      expect(complete).not.toHaveBeenCalled();
      hidden.mockReturnValue(false);
      act(() => document.dispatchEvent(new Event("visibilitychange")));
      act(() => vi.advanceTimersByTime(12000));
      expect(complete).toHaveBeenCalledTimes(1);
      expect(movie()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the menu playable if decoding fails", async () => {
    await render();
    act(() => movie().dispatchEvent(new Event("error")));
    expect(host.querySelector('[role="status"]')?.textContent).toContain("couldn’t load");
    expect(host.textContent).toContain("Found a startup");
    expect(movie()).toBeNull();
  });
});
