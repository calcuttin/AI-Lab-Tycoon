import { moveEstablishedCompany } from '../testing/lease';
import { describe, expect, it } from "vitest";
import {
  officeLayouts,
  officeOrder,
  calculateTotalEffects,
  getUpgradeById,
  getUpgradesForSlot,
  type InstalledUpgrade,
} from "./officeLayouts";
import { getFurnishingAreas, relocateOfficeUpgrades } from "./officeRelocation";
import { useGameStore } from "../store/gameStore";

describe("moving office equipment", () => {
  it("grows rent, capacity and relocation cost with eight non-overlapping plans", () => {
    expect(officeLayouts.map(l => l.id)).toEqual(officeOrder);
    expect(officeOrder).toHaveLength(8);
    officeLayouts.forEach((layout, index) => {
      if (index) {
        const prior = officeLayouts[index-1];
        expect(layout.baseRent).toBeGreaterThan(prior.baseRent);
        expect(layout.upgradeCost).toBeGreaterThan(prior.upgradeCost);
        expect(layout.baseCapacity).toBeGreaterThan(prior.baseCapacity);
      }
      for (const a of layout.slots) {
        expect(a.width+a.x).toBeLessThanOrEqual(100);
        expect(a.height+a.y).toBeLessThanOrEqual(100);
        for (const b of layout.slots) {
          if (a === b || a.site !== b.site) continue;
          expect(a.x+a.width <= b.x || b.x+b.width <= a.x ||
            a.y+a.height <= b.y || b.y+b.height <= a.y, layout.id+" "+a.id+" / "+b.id).toBe(true);
        }
      }
    });
  });

  it("retains the garage workshop, moves and swaps items without charging twice", () => {
    const game = useGameStore.getState;
    game().initializeGame();
    useGameStore.setState({ money: 2000000 });
    game().styleOffice({ accent: "Lagoon", greenery: true, night: true, floor: "Slate" });
    moveEstablishedCompany();
    expect(game().installUpgrade("workshop","server_closet")).toBe(true);
    expect(game().upgradeSlot("workshop")).toBe(true);
    for (let i=0;i<3;i++) moveEstablishedCompany();
    expect(game().office.size).toBe("medium");
    expect(game().moveEquipment("server","kitchen")).toBe(false);
    expect(game().moveEquipment("server","conf_room")).toBe(true);
    expect(game().installUpgrade("server","meeting_booth")).toBe(true);
    const cash = game().money;
    expect(game().moveEquipment("conf_room","server")).toBe(true);
    expect(game().loadGame()).toBe(true);
    expect(game().money).toBe(cash);
    expect(game().office.installedUpgrades).toEqual(expect.arrayContaining([
      {slotId:"server",upgradeId:"server_closet",level:2},
      {slotId:"conf_room",upgradeId:"meeting_booth",level:1},
    ]));
    expect(game().office.design).toEqual({ accent: "Lagoon", greenery: true, night: true, floor: "Slate" });
    game().initializeGame();
    expect(game().office.design?.night).toBeFalsy();
  });

  it("maps an existing lease to its new level and unpacks old utility equipment", () => {
    const game = useGameStore.getState;
    game().initializeGame();
    localStorage.setItem("aiLabTycoonSave", JSON.stringify({
      currentDate: "2025-01-02", money: 100000, reputation: 0, researchPoints: 0,
      office: {
        level: 2, size: "small", rent: 1500,
        installedUpgrades: [
          { slotId: "main_work", upgradeId: "basic_desks", level: 1 },
          { slotId: "carried-closet", upgradeId: "it_closet", level: 2 },
        ],
      },
    }));
    expect(game().loadGame()).toBe(true);
    expect(game().office).toMatchObject({ level: 3, size: "small", rent: 1500 });
    expect(game().office.installedUpgrades).toContainEqual({ slotId: "closet", upgradeId: "it_closet", level: 2 });
  });
  it("relocates purchased amenities and keeps a physical utility bay", () => {
    const owned: InstalledUpgrade[] = [
      { slotId: "main_work", upgradeId: "basic_desks", level: 1 },
      { slotId: "corner_1", upgradeId: "coffee_corner", level: 2 },
      { slotId: "closet", upgradeId: "storage_closet", level: 1 },
    ];
    const moved = relocateOfficeUpgrades(owned, "small");
    expect(moved.map((item) => item.slotId)).toEqual([
      "main_work",
      "break_area",
      "closet",
    ]);
    expect(calculateTotalEffects(moved)).toEqual(calculateTotalEffects(owned));
    const areas = getFurnishingAreas("small", moved);
    expect(
      moved.every((item) => areas.some((area) => area.id === item.slotId)),
    ).toBe(true);
    expect(owned[1].slotId).toBe("corner_1");
  });
  it("preserves every upgrade and uses unique, compatible areas through every expansion", () => {
    let owned: InstalledUpgrade[] = [];
    for (const layout of officeLayouts) {
      owned = relocateOfficeUpgrades(owned, layout.id);
      for (const slot of layout.slots) {
        if (owned.some((item) => item.slotId === slot.id)) continue;
        const upgrade = getUpgradesForSlot(slot.type, layout.id)[0];
        if (upgrade)
          owned.push({ slotId: slot.id, upgradeId: upgrade.id, level: 1 });
      }
      const areas = getFurnishingAreas(layout.id, owned);
      expect(areas).toHaveLength(layout.slots.length);
      expect(new Set(owned.map((item) => item.slotId)).size).toBe(owned.length);
      for (const item of owned)
        expect(areas.find((area) => area.id === item.slotId)?.type).toBe(
          getUpgradeById(item.upgradeId)?.slotType,
        );
    }
  });
  it("charges relocation and keeps upgrades accessible in the actual store", () => {
    useGameStore.getState().initializeGame();
    useGameStore.getState().installUpgrade("corner_1", "coffee_corner");
    moveEstablishedCompany();
    const state = useGameStore.getState();
    expect(state.money).toBe(94000);
    expect(state.office.size).toBe("house");
    expect(state.office.installedUpgrades).toContainEqual({
      slotId: "corner_1",
      upgradeId: "coffee_corner",
      level: 1,
    });
  });
});
