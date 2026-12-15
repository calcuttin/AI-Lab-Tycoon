import type { OfficeSizeId, UpgradeSlot, UpgradeSlotType } from "./officeLayouts";
import type { Employee } from "../store/gameStore";

export const departments = {
  engineer: "Engineering", researcher: "Research", designer: "Design", manager: "Management", intern: "Interns",
};
export type Assignments = Partial<Record<Employee["role"], string>>;
export type Site = { id: number; wing: number; level: number; label: string; code: string };

// Keep the lease number as a stable key. Each block of four tower floors
// relocates together, including equipment, finishes and seating.
export function officeSites(size: OfficeSizeId): Site[] {
  const campus = size === "campus";
  const count = campus || size === "building" ? 12 : size === "large" ? 3 : 0;
  return Array.from({ length: count }, (_, i) => {
    const id = size === "large" ? i + 7 : i + 1;
    const wing = campus ? Math.floor(i / 4) : 0;
    const level = campus ? i % 4 : i;
    const letter = "ABC"[wing];
    return { id, wing, level, label: campus ? `Building ${letter} · Floor ${level + 1}` : `Floor ${id}`,
      code: campus ? letter + (level + 1) : "F" + id };
  });
}

type Bay = [string, UpgradeSlotType, string];
const facilities: Bay[][] = [
  [["lobby_ground","executive","Welcome desk"],["mail","utility","Mail room"]],
  [["canteen","amenity","Canteen"],["training","infrastructure","Training suite"]],
  [["studio_lab","infrastructure","Prototyping"],["recovery","wellness","Recovery"]],
  [["terrace","amenity","Terrace café"],["forum","executive","Forum"]],
  [["archives","utility","Archives"],["auditorium","infrastructure","Auditorium"]],
  [["recreation","amenity","Recreation"],["meditation","wellness","Meditation"]],
  [["lobby","executive","Reception"],["cafeteria","amenity","Cafeteria"],["closet","utility","Service core"],["data_center","infrastructure","Data center"]],
  [["game_room","amenity","Lounge"],["gym","wellness","Fitness center"],["board_room","infrastructure","Conference suite"],["storage","utility","Storage"]],
  [["quiet_room","wellness","Quiet room"],["exec_suite","executive","Executive suite"],["lab","infrastructure","Lab"],["cafe","amenity","Café"]],
  [["library","wellness","Library"],["main_data","infrastructure","Server hall"]],
  [["supply","utility","Supply room"],["food_hall","amenity","Food hall"]],
  [["hq","executive","Directors"],["summit","infrastructure","Boardroom"]],
];

export function siteSlots(size: OfficeSizeId): UpgradeSlot[] {
  return officeSites(size).flatMap(({ id }) => {
    const bays = facilities[id - 1];
    const names = id === 7 ? ["eng_floor","collab_space"] : id === 8 ? ["product_area","studio"] :
      id === 9 ? ["research_lab","innovation_lab"] : [`west-${id}`, `east-${id}`];
    return [
      ...names.map((key, i): UpgradeSlot => ({ id: key, site: id, type: "workstation",
        name: i ? "East studio" : "West studio", x: 6 + i * 47, y: 13, width: 41, height: 39 })),
      ...bays.map(([key, type, name], i): UpgradeSlot => ({ id: key, site: id, type, name,
        x: 5 + i * 90 / bays.length, y: 58, width: 90 / bays.length - 2, height: 27 })),
    ];
  });
}

// Everyone keeps a desk during leave. Auto seating fills the least crowded
// studios after reserved departments, alternating sites before east/west.
export function seatPlan<T extends { role?: Employee["role"] }>(staff: T[], desks: UpgradeSlot[], assignments: Assignments = {}) {
  const zones = desks.map(() => [] as T[]);
  if (!desks.length) return zones;
  // At most four columns by three rows fit comfortably in a tower studio.
  // Seat assigned departments first, then use the closest bank with space.
  const limit = desks[0].site ? Math.max(12, Math.ceil(staff.length/desks.length)) : Infinity;
  const overflow: { person:T; preferred:number }[] = [];
  const automatic: T[] = [];
  for (const person of staff) {
    const id = person.role && assignments[person.role];
    const index = desks.findIndex(slot => slot.id === id);
    if (index < 0) automatic.push(person);
    else if (zones[index].length < limit) zones[index].push(person);
    else overflow.push({person, preferred:index});
  }
  const order = desks.map((_, i) => i);
  if (desks[0]?.site) order.sort((a,b) => a%2 - b%2);
  for (const {person, preferred} of overflow) {
    const distance = (i:number) => Math.abs(desks[i].site! - desks[preferred].site!);
    const nearby = order.filter(i => zones[i].length < limit)
      .reduce((a,b) => distance(a) <= distance(b) ? a : b);
    zones[nearby].push(person);
  }
  for (const person of automatic) {
    const index = order.reduce((a,b) => zones[b].length < zones[a].length ? b : a);
    zones[index].push(person);
  }
  return zones;
}
