import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ValleyRadio from "./ValleyRadio";

let host: HTMLDivElement, root: Root;
const play = vi.fn<() => Promise<void>>();
const pause = vi.fn();
const audio = () => host.querySelector("audio")!;
const click = (label: string) => act(() => host.querySelector<HTMLButtonElement>(
  'button[aria-label="' + label + '"]',
)!.click());

async function render(props: Partial<ComponentProps<typeof ValleyRadio>> = {}) {
  await act(async () => root.render(
    <ValleyRadio size="hacker_den" night={false} muted={false} screening={false} {...props} />,
  ));
}

beforeEach(() => {
  localStorage.clear();
  play.mockReset().mockResolvedValue(undefined);
  pause.mockClear();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  localStorage.clear();
});

it("cues the office and night themes, then loops without resetting on ordinary renders", async () => {
  await render();
  expect(audio().src).toMatch(/borrowed-desks.m4a$/);
  await render({ size: "small" });
  expect(audio().src).toMatch(/cold-brew.m4a$/);
  await render({ size: "building" });
  expect(audio().src).toMatch(/glass-elevators.m4a$/);
  await render({ size: "building", night: true });
  expect(audio().src).toMatch(/last-train-home.m4a$/);
  act(() => { audio().dispatchEvent(new Event("ended")); });
  await render({ size: "building", night: true });
  expect(audio().src).toMatch(/borrowed-desks.m4a$/);
  expect(play).toHaveBeenCalledTimes(5);
  click("Valley Radio");
  click("Previous track");
  expect(audio().src).toMatch(/last-train-home.m4a$/);
  click("Next track");
  expect(audio().src).toMatch(/borrowed-desks.m4a$/);
});

it("suspends playback for films, master mute and hidden tabs, then resumes", async () => {
  await render({ screening: true });
  expect(play).not.toHaveBeenCalled();
  await render();
  await render({ screening: true });
  expect(pause).toHaveBeenCalledTimes(1);
  await render({ muted: true });
  expect(play).toHaveBeenCalledTimes(1);
  await render();
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => { document.dispatchEvent(new Event("visibilitychange")); });
  expect(pause).toHaveBeenCalledTimes(2);
  hidden.mockReturnValue(false);
  act(() => { document.dispatchEvent(new Event("visibilitychange")); });
  expect(play).toHaveBeenCalledTimes(3);
});

it("remembers music volume and pause across sessions independently of master mute", async () => {
  await render();
  click("Valley Radio");
  const range = host.querySelector("input")!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(range, "50");
    range.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(audio().volume).toBe(0.25);
  click("Pause music");
  act(() => root.render(null));
  await render({ muted: true });
  await render();
  expect(play).toHaveBeenCalledTimes(1);
  expect(audio().volume).toBe(0.25);
  click("Valley Radio");
  click("Play music");
  expect(play).toHaveBeenCalledTimes(2);
});

it("can reload a track after a media error", async () => {
  await render();
  click("Valley Radio");
  const load = vi.spyOn(audio(), "load").mockImplementation(() => {});
  Object.defineProperty(audio(), "error", { value: { code: 2 } });
  act(() => { audio().dispatchEvent(new Event("error")); });
  expect(host.textContent).toContain("Track unavailable");
  click("Retry track");
  expect(load).toHaveBeenCalledOnce();
  expect(play).toHaveBeenCalledTimes(2);
});

it("retries blocked autoplay on interaction and removes unlock handlers on exit", async () => {
  const blocked = new DOMException("Interaction required", "NotAllowedError");
  play.mockRejectedValueOnce(blocked);
  await render();
  act(() => document.body.click());
  act(() => document.body.click());
  expect(play).toHaveBeenCalledTimes(2);
  play.mockRejectedValueOnce(blocked);
  await render({ night: true });
  act(() => root.render(null));
  act(() => document.body.click());
  expect(play).toHaveBeenCalledTimes(3);
});
