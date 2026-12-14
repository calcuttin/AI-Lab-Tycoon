import { buildGarage, garageDesks } from "./garage";
import { officeWidths } from "./architecture";
import { Box3, CanvasTexture, Group } from "three";
import { expect, it, vi } from "vitest";
import { officeLayouts } from "../data/officeLayouts";
import { buildOfficeDetails, stageVacantArea } from "./officeEvolution";
import { OfficeObjects } from "./officeObjects";

it.each(officeLayouts)("builds the trophy display and usable floor decor in $name", layout => {
  const assets = new OfficeObjects();
  // Test the actual meshes without requiring WebGL or a canvas text implementation.
  vi.spyOn(assets, "texture").mockImplementation(() => new CanvasTexture(document.createElement("canvas")));
  const signs = vi.spyOn(assets, "sign");
  const room = new Group();
  const width = officeWidths[layout.id];
  const depth = width * 0.72;
  buildOfficeDetails(assets, room, width, depth, {
    size: layout.id, upgrades: [], employees: [], night: true, launches: 8, wins: 5, rounds: 3, stake: 61,
  });
  expect(signs.mock.calls.map(call => call.slice(1,3))).toEqual(expect.arrayContaining([
    ["8", "SHIPPED"], ["5", "WINS"], ["3", "DEALS"],
  ]));
  if (layout.id !== "hacker_den") {
    for (const slot of layout.slots) {
      if (slot.type === "workstation") continue;
      const zone = new Group();
      stageVacantArea(assets, zone, slot, width, depth);
      const bounds = new Box3().setFromObject(zone);
      expect(bounds.isEmpty()).toBe(false);
      expect(bounds.max.x - bounds.min.x).toBeLessThanOrEqual(width * slot.width / 100);
      expect(bounds.max.z - bounds.min.z).toBeLessThanOrEqual(depth * slot.height / 100);
      room.add(zone);
    }
  }
  const bounds = new Box3().setFromObject(room);
  if (layout.id === "campus") expect(bounds.max.x).toBeGreaterThan(width / 2);
  assets.dispose(room);
});

it("equips the garage with two tables, adding a desk per hire without cutting capacity", () => {
  const layout = officeLayouts.find(l => l.id === "hacker_den")!;
  expect(layout.baseCapacity).toBe(4);
  expect(layout.baseRent).toBe(500);
  expect([0, 1, 2, 3, 4, 5, 6, 7].map(n => garageDesks(n).count)).toEqual([2, 2, 2, 3, 4, 5, 6, 7]);
  expect(garageDesks(6).columns).toBe(3);
});

it.each([false, true])("raises the connected garage panels above head height and closes them again (night = %s)", night => {
  const assets = new OfficeObjects();
  vi.spyOn(assets, "texture").mockImplementation(() => new CanvasTexture(document.createElement("canvas")));
  const room = new Group();
  const { door, setLift } = buildGarage(assets, room, {
    size: "hacker_den", upgrades: [], employees: [], launches: 0, rounds: 0, wins: 0, stake: 90, night,
  });
  setLift(0);
  const closed = new Box3().setFromObject(door);
  expect(closed.min.y).toBeLessThan(0.1);
  expect(door.children).toHaveLength(4);
  for (let i = 1; i <= 20; i++) {
    setLift(i / 20);
    const panels = door.children.map(panel => new Box3().setFromObject(panel));
    for (let j = 1; j < panels.length; j++) {
      const a = panels[j - 1];
      const b = panels[j];
      expect(b.min.z - a.max.z).toBeLessThan(0.03);
      expect(b.min.y - a.max.y).toBeLessThan(0.03);
    }
  }
  const raised = new Box3().setFromObject(door);
  expect(raised.min.y).toBeGreaterThan(2.1);
  expect(raised.max.y).toBeLessThan(3.1);
  expect(raised.max.z).toBeGreaterThan(closed.max.z + 1.6);
  setLift(0);
  expect(new Box3().setFromObject(door).equals(closed)).toBe(true);
  assets.dispose(room);
});
