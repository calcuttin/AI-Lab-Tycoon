import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { officeLayouts } from "../data/officeLayouts";
import { useGameStore } from "../store/gameStore";
import MoveFilm from "./MoveFilm";
import OpeningFilm from "./OpeningFilm";
import OfficeJourney from "./OfficeJourney";

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  Object.assign(HTMLDialogElement.prototype, { showModal() {}, close() {} });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

it.each(officeLayouts.slice(1))("opens the $name film and can exit on a media error", layout => {
  const finish = vi.fn();
  const state = useGameStore.getState();
  act(() => root.render(<MoveFilm layout={layout} replay={false} onFinish={finish} />));
  const video = host.querySelector("video")!;
  expect(video.getAttribute("src")).toBe("/intro/moves/" + layout.id + ".mp4");
  expect(video.getAttribute("poster")).toBe("/intro/moves/" + layout.id + ".jpg");
  const plaque = host.querySelector(".arrival-sign__face");
  expect(!!plaque).toBe(["house", "building", "campus"].includes(layout.id));
  act(() => video.dispatchEvent(new Event("error")));
  expect(finish).toHaveBeenCalledWith(true);
  expect(useGameStore.getState().office).toBe(state.office);
  expect(useGameStore.getState().money).toBe(state.money);
});

function seek(seconds: number) {
  const video = host.querySelector("video")!;
  act(() => {
    video.currentTime = seconds;
    video.dispatchEvent(new Event("seeked"));
  });
}

it.each(["house", "building", "campus"])("tracks the current brand on the %s sign during replay", id => {
  const layout = officeLayouts.find(item => item.id === id)!;
  useGameStore.getState().initializeGame("Baylight Labs");
  act(() => root.render(<MoveFilm layout={layout} replay onFinish={vi.fn()} />));
  const sign = host.querySelector<HTMLElement>(".arrival-sign__face")!;
  expect(sign.textContent).toBe("Baylight Labs");
  expect(sign.style.visibility).toBe(id === "house" ? "visible" : "hidden");
  seek(4);
  const position = sign.style.transform;
  expect(position).toMatch(/^matrix3d/);
  expect(sign.style.visibility).toBe("visible");
  seek(5);
  expect(sign.style.transform).not.toBe(position);
  seek(4);
  expect(sign.style.transform).toBe(position);
});

it.each([false, true])("clips the garage sign under the roof and clears the doorway (portrait %s)", portrait => {
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: portrait } as MediaQueryList);
  useGameStore.getState().initializeGame("Oak & Clay");
  act(() => root.render(<OpeningFilm variant="founding" muted onMute={vi.fn()} onFinish={vi.fn()} />));
  const sign = host.querySelector<HTMLElement>(".arrival-sign__face")!;
  expect(sign.textContent).toBe("Oak & Clay");
  expect(sign.parentElement?.style.width).toBe(portrait ? "720px" : "1920px");
  expect(sign.style.visibility).toBe("hidden");
  seek(3.5);
  expect(sign.style.clipPath).toContain("polygon");
  seek(5);
  expect(sign.style.visibility).toBe("visible");
  expect(sign.style.clipPath).toBe("");
  seek(7);
  expect(sign.style.visibility).toBe("hidden");
});

it("keeps the brand on the paused garage door when a late video frame arrives after seeking", () => {
  let present: VideoFrameRequestCallback;
  const prototype = HTMLVideoElement.prototype;
  const original = Object.getOwnPropertyDescriptors(prototype);
  Object.assign(prototype, {
    requestVideoFrameCallback(fn: VideoFrameRequestCallback) { present = fn; return 1; },
    cancelVideoFrameCallback() {},
  });
  try {
    act(() => root.render(<OpeningFilm variant="founding" muted onMute={vi.fn()} onFinish={vi.fn()} />));
    const sign = host.querySelector<HTMLElement>(".arrival-sign__face")!;
    seek(5);
    const door = sign.style.transform;
    expect(door).toMatch(/^matrix3d/);
    present!(0, { mediaTime: 4.25 } as VideoFrameCallbackMetadata);
    expect(sign.style.transform).toBe(door);
    seek(6.75);
    present!(0, { mediaTime: 5 } as VideoFrameCallbackMetadata);
    expect(sign.style.visibility).toBe("hidden");
  } finally {
    act(() => root.render(null));
    for (const key of ["requestVideoFrameCallback", "cancelVideoFrameCallback"] as const) {
      if (original[key]) Object.defineProperty(prototype, key, original[key]);
      else Reflect.deleteProperty(prototype, key);
    }
  }
});

it("only offers arrival replays up to the current lease", () => {
  const replay = vi.fn();
  act(() => root.render(<OfficeJourney size="half" launches={0} deals={0} wins={0}
    onReplay={replay} onExplore={vi.fn()} />));
  const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>("li button"));
  expect(buttons.map(b => b.disabled)).toEqual([false,false,false,false,true,true,true,true]);
  act(() => buttons.forEach(b => b.click()));
  expect(replay.mock.calls.map(([item]) => item.id)).toEqual(["hacker_den","house","small","half"]);
});
