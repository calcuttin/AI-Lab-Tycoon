import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { officeLayouts } from "../data/officeLayouts";
import { useGameStore } from "../store/gameStore";
import MoveFilm from "./MoveFilm";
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
  act(() => video.dispatchEvent(new Event("error")));
  expect(finish).toHaveBeenCalledWith(true);
  expect(useGameStore.getState().office).toBe(state.office);
  expect(useGameStore.getState().money).toBe(state.money);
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
