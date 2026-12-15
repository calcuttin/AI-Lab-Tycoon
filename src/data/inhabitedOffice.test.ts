import { expect, it } from "vitest";
import { defaultFounder } from "./founder";
import { founderMember } from "./contributors";
import { staffPortraitIds } from "./staffPortraits";
import { founderLook } from "./founderLooks";
import { calculateTotalEffects, getUpgradesForSlot, officeLayouts } from "./officeLayouts";
import { bounds, hallwaySpans, localPoint, obstacles, overlaps } from "./floorPlan";
import { furnishedFloor, inspectPlan, leasePlans } from "./walkGrid";

it("has a complete 3D character design for every founder portrait", () => {
  const looks = staffPortraitIds.map(founderLook);
  for (const look of looks) {
    expect(look.face).toBeGreaterThanOrEqual(0);
    expect(look.face).toBeLessThan(50);
    expect(look.shirt).toMatch(/^#[a-f0-9]{6}$/i);
    expect(look.hair).toMatch(/^#[a-f0-9]{6}$/i);
    expect(look.style).toBeTruthy();
  }
});

it.each(officeLayouts)("seats a full team plus the founder at $name with clear paths to every room", layout => {
  const size = layout.id;
  const upgrades = layout.slots.map(slot => {
    const options = getUpgradesForSlot(slot.type, size);
    const upgrade = options.reduce((a,b) => (a.effects.capacity ?? 0) > (b.effects.capacity ?? 0) ? a : b);
    return {slotId:slot.id, upgradeId:upgrade.id, level:upgrade.maxLevel};
  });
  for (const installedUpgrades of [[], upgrades]) {
    const hires = layout.baseCapacity + calculateTotalEffects(installedUpgrades).capacity;
    const team = [founderMember(defaultFounder), ...Array.from({length:hires}, (_,i) =>
      ({id:"hire-"+i, name:"Hire "+i, role:"engineer" as const}))];
    const floors = Object.values(leasePlans({size, installedUpgrades}, team));
    const seated = floors.flat().flatMap(p => p.occupantId ? [p.occupantId] : []);
    expect(seated.sort()).toEqual(team.map(p => p.id).sort());
    for (const pieces of floors) {
      const {error,id} = inspectPlan(size, pieces);
      expect(error, size+" "+id+" "+(installedUpgrades.length ? "upgraded" : "base")).toBe("");
      if (size === "hacker_den" || size === "house") continue;
      expect(pieces.some(p => p.cubicle)).toBe(true);
      expect(pieces.some(p => p.kind === "private")).toBe(true);
    }
  }
});


it("keeps a large department together where possible without shrinking people into a single cubicle bank", () => {
  const staff = [founderMember(defaultFounder), ...Array.from({length:96}, (_,i) =>
    ({id:"hire-"+i, role:"engineer" as const}))];
  const floors = leasePlans({ size:"campus", installedUpgrades:[], assignments:{engineer:"west-1"} }, staff);
  expect(floors[1].filter(p => p.occupantId)).toHaveLength(24);
  expect(floors[1].find(p => p.occupantId === "founder")?.id).toBe("west-1/0");
  for (const pieces of Object.values(floors)) {
    expect(inspectPlan("campus", pieces).error).toBe("");
    for (const desk of pieces.filter(p => p.kind === "desk")) expect(desk.scale).toBeGreaterThan(.8);
  }
});

it("upgrades a moved pantry in place, preserving its walls and door orientation", () => {
  const team = [founderMember(defaultFounder)];
  const plan = furnishedFloor({size:"house", installedUpgrades:[]},team,0).map(p =>
    p.kind === "kitchen" ? {...p,x:-6,z:3,turn:2} : p);
  expect(inspectPlan("house", plan).error).toBe("");
  const furnished = furnishedFloor({
    size:"house", floorPlans:{0:plan},
    installedUpgrades:[{slotId:"corner_1",upgradeId:"coffee_corner",level:1}],
  },team,0);
  expect(furnished.find(p => p.id === "corner_1")).toMatchObject({suite:true,x:-6,z:3,turn:2});
  expect(furnished.some(p => p.kind === "kitchen")).toBe(false);
  expect(inspectPlan("house", furnished).error).toBe("");
});

it("joins the Garden Loft rooms wall to wall along a clear double-sided hall",()=>{
  const installedUpgrades=[
    ["conf_room","conference_room"], ["kitchen","full_kitchen"], ["lounge","game_corner"],
    ["wellness","nap_corner"], ["server","server_room"], ["closet","storage_closet"],
  ].map(([slotId,upgradeId])=>({slotId,upgradeId,level:1}));
  const items=furnishedFloor({size:"medium",installedUpgrades},[founderMember(defaultFounder)],0);
  const [x,,width]=hallwaySpans("medium")[1];
  const east=items.filter(p=>p.turn===1).sort((a,b)=>a.z-b.z);
  const west=items.filter(p=>p.turn===3).sort((a,b)=>a.z-b.z);
  expect(east.length).toBe(4);
  expect(west.length).toBe(3);
  for(const [i,p] of east.entries()){
    if(i)expect(p.z-bounds(p).d/2).toBeCloseTo(east[i-1].z+bounds(east[i-1]).d/2);
    expect(localPoint(p,0,p.d/2).x).toBeCloseTo(x+width/2);
  }
  for (const p of west) expect(localPoint(p,0,p.d/2).x).toBeCloseTo(x-width/2);
  const corridor={x,z:.3,w:width-.25,d:14.2};
  expect(obstacles("medium",items).filter(r=>overlaps(corridor,r))).toEqual([]);
});
