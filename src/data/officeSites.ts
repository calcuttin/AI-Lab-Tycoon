import type { OfficeSizeId, UpgradeSlot, UpgradeSlotType } from "./officeLayouts";
import type { Employee, Office } from "../store/gameStore";
import { departmentFor, type Department } from "./departments";
import { founderId } from "./contributors";

// Older saves can still reserve a specific desk bank for a whole profession.
export const departments = {
  engineer: "Engineering", researcher: "Research", designer: "Design", manager: "Management", intern: "Interns",
};
export type Assignments = Partial<Record<Employee["role"], string>>;
export type Site = { id: number; wing: number; level: number; label: string; code: string };
export type Facility = {
  id: string;
  site: number;
  title: string;
  area: "compute" | "product" | "research" | "corporate" | "culture" | "clients" | "security" | "design";
  teams: Department[];
  fittings: Record<string,string>;
};

const loft: Facility[] = [
  { id:"loft-product", site:0, title:"Product studio", area:"product", teams:["engineering","design"],
    fittings:{dev_area:"dev_workstations",open_space:"standing_desks"} },
  { id:"loft-lab", site:0, title:"AI research lab", area:"research", teams:["research"],
    fittings:{research_area:"pod_workstations",conf_room:"conference_room"} },
  { id:"loft-it", site:0, title:"Server room", area:"compute", teams:["it"],
    fittings:{server:"server_room",closet:"it_closet"} },
  { id:"loft-people", site:0, title:"Kitchen & wellness", area:"culture", teams:["people"],
    fittings:{kitchen:"full_kitchen",lounge:"coffee_corner",wellness:"meditation_space"} },
  { id:"loft-sales", site:0, title:"Client reception", area:"clients", teams:["sales"],
    fittings:{reception:"reception_desk"} },
];

// Keys are also saved in floor plans, installed equipment, and desk assignments.
// A new lease changes a space's purpose without changing its physical identity.
type Bay = [string, UpgradeSlotType, string, string];
const baysByFloor: Bay[][] = [
  [["lobby_ground","executive","Welcome desk","lobby"],["mail","utility","Mail room","it_closet"]],
  [["canteen","amenity","Canteen","full_kitchen"],["training","infrastructure","Training suite","conference_room"]],
  [["studio_lab","infrastructure","Workshop","conference_room"],["recovery","wellness","Recovery","nap_corner"]],
  [["terrace","amenity","Terrace café","coffee_corner"],["forum","executive","Forum","exec_office"]],
  [["archives","utility","Archives","it_closet"],["auditorium","infrastructure","Auditorium","conference_room"]],
  [["recreation","amenity","Recreation","game_corner"],["meditation","wellness","Meditation","meditation_space"]],
  [["lobby","executive","Access control desk","reception_desk"],["cafeteria","amenity","Staff break area","coffee_corner"],["closet","utility","Network operations","it_closet"],["data_center","infrastructure","Data center","server_room"]],
  [["game_room","amenity","Lounge","game_corner"],["gym","wellness","Fitness center","gym_corner"],["board_room","infrastructure","Conference suite","conference_room"],["storage","utility","Storage","it_closet"]],
  [["quiet_room","wellness","Quiet room","meditation_space"],["exec_suite","executive","Executive suite","exec_office"],["lab","infrastructure","Lab","server_room"],["cafe","amenity","Café","coffee_corner"]],
  [["library","wellness","Library","nap_corner"],["main_data","infrastructure","Server hall","server_room"]],
  [["supply","utility","Supply room","it_closet"],["food_hall","amenity","Food hall","full_kitchen"]],
  [["hq","executive","Directors","exec_office"],["summit","infrastructure","Boardroom","conference_room"]],
];

function deskIds(id: number) {
  return id === 7 ? ["eng_floor","collab_space"] : id === 8 ? ["product_area","studio"] :
    id === 9 ? ["research_lab","innovation_lab"] : [`west-${id}`, `east-${id}`];
}

function floor(site: number, title: string, area: Facility["area"], ...teams: Department[]): Facility {
  const [west,east] = deskIds(site);
  const technical = area === "compute" || area === "product" || area === "research";
  const fittings = {
    [west]: technical ? "dev_workstations" : "standing_desks",
    [east]: area === "research" || area === "design" ? "pod_workstations" : technical ? "standing_desks" : "dev_workstations",
    ...Object.fromEntries(baysByFloor[site-1].map(([key,,,upgrade])=>[key,upgrade])),
  };
  // The old F7 equipment bay becomes a screening suite in the media wing.
  // A previously purchased secondary rack can still use the compatible bay.
  if (site===7 && area==="design") fittings.data_center="conference_room";
  return { id:"floor-"+site, site, title, area, teams, fittings };
}
const compute = floor(7,"IT & Infrastructure","compute","it");
const skyline = [
  compute,
  floor(8,"Engineering & Product","product","engineering","design","marketing","sales","success"),
  floor(9,"Research & Leadership","research","research","people","finance","strategy"),
];
const tower = [
  floor(1,"Reception & Security","security","security"),
  floor(2,"Dining & Fitness","culture"),
  floor(3,"People & Training","culture","people"),
  floor(4,"Marketing & Media","design","marketing"),
  floor(5,"Sales & Customer Success","clients","sales","success"),
  floor(6,"Product & Design","design","design"),
  compute,
  floor(8,"Product Engineering","product","engineering"),
  floor(9,"Machine Learning","research"),
  floor(10,"AI Research","research","research"),
  floor(11,"Finance & Legal","corporate","finance","legal"),
  floor(12,"Executive Suite","corporate","strategy"),
];
const campus = [
  floor(1,"Sales & Reception","clients","sales"),
  floor(2,"People & Culture","culture","people"),
  floor(3,"Finance & Legal","corporate","finance","legal"),
  floor(4,"Executive Suite","corporate","strategy"),
  floor(5,"Customer Success","clients","success"),
  floor(6,"Product & Design","design","design"),
  floor(7,"Media & Marketing","design","marketing"),
  floor(8,"Product Engineering","product","engineering"),
  floor(9,"AI Research","research","research"),
  floor(10,"IT & Infrastructure","compute","it"),
  floor(11,"Security & Compliance","security","security"),
  floor(12,"Research Council","research"),
];

export function facilitiesFor(size: OfficeSizeId): Facility[] {
  switch (size) {
    case "medium": return loft;
    case "large": return skyline;
    case "building": return tower;
    case "campus": return campus;
    default: return [];
  }
}

export function facilityFor(size: OfficeSizeId, site: number) {
  return site ? facilitiesFor(size).find(f=>f.site===site) : undefined;
}

export function departmentSite(size: OfficeSizeId, department: Department) {
  return facilitiesFor(size).find(f=>f.teams.includes(department))?.site ?? 0;
}

export const campusBuildings = ["Headquarters","Product & Engineering","AI Research & Compute"];

// Each block of four tower floors relocates together, including equipment,
// finishes and seating. Keep the lease number as a stable key.
export function officeSites(size: OfficeSizeId): Site[] {
  if (size === "medium") return [];
  return facilitiesFor(size).map(({site:id, title}, i) => {
    const wing = size === "campus" ? Math.floor(i / 4) : 0;
    const level = size === "campus" ? i % 4 : i;
    const code = size === "campus" ? "ABC"[wing] + (level+1) : "F" + id;
    return { id, wing, level, label: code+" · "+title, code };
  });
}

const mediaNames: Record<string,string> = {
  lobby:"Guest check-in", cafeteria:"Studio café", closet:"Media storage", data_center:"Screening suite",
};

export function siteSlots(size: OfficeSizeId): UpgradeSlot[] {
  return officeSites(size).flatMap(({ id }) => [
    ...deskIds(id).map((key, i): UpgradeSlot => ({ id: key, site: id, type: "workstation",
      name: i ? "East studio" : "West studio", x: 6 + i * 47, y: 13, width: 41, height: 39 })),
    ...baysByFloor[id - 1].map(([key, type, name], i, bays): UpgradeSlot => ({ id: key, site: id, type, name: size==="campus" && id===7 ? mediaNames[key] : name,
      x: 5 + i * 90 / bays.length, y: 58, width: 90 / bays.length - 2, height: 27 })),
  ]);
}

type Resident = Partial<Pick<Employee,"id"|"role">>;
type Lease = Pick<Office,"size"|"organization"|"floorPlans">;

function homeDesk(person: Resident, desks: UpgradeSlot[], office: Lease) {
  const department = person.id === founderId ? "strategy" : departmentFor(person,office);
  if (office.size==="medium") {
    const desk = department==="engineering" || department==="design" ? "dev_area" :
      department==="research" || department==="it" ? "research_area" : "open_space";
    return desks.findIndex(slot=>slot.id===desk);
  }
  const site = departmentSite(office.size, department);
  return site ? desks.findIndex(slot=>slot.site===site) : -1;
}

// Reserve manual assignments first, then department homes. Seat overflow
// after everyone has had a turn so a large group cannot displace a small one.
export function seatPlan<T extends Resident>(staff: T[], desks: UpgradeSlot[], assignments: Assignments = {}, office?: Lease) {
  const zones = desks.map(() => [] as T[]);
  if (!desks.length) return zones;
  const managed = office && facilitiesFor(office.size).length;
  // Carried furniture can be sold and inspected, but has no physical seats.
  const order = desks.flatMap((slot,i)=>slot.id.startsWith("carried-") || (desks[0].site && !slot.site) ? [] : [i]);
  if (!order.length) return zones;
  if (desks[0].site) order.sort((a,b) => a%2 - b%2);
  const limit = desks[0].site || managed ? Math.max(12, Math.ceil(staff.length/order.length)) : Infinity;
  // Legacy private offices retain their occupant on the same floor, unless
  // the player explicitly transfers that employee or reserves another bank.
  const privateDesks = new Map<string,number>();
  if (managed && office.floorPlans) {
    for (const pieces of Object.values(office.floorPlans)) {
      for (const room of pieces) {
        if (room.kind!=="private" || !room.ownerId || office.organization?.members[room.ownerId]) continue;
        const desk = pieces.find(p=>p.kind==="desk" && p.occupantId===room.ownerId);
        const index = desk && order.find(i=>desk.id.startsWith(desks[i].id+"/"));
        if (index!==undefined) privateDesks.set(room.ownerId,index);
      }
    }
  }
  const overflow: { person:T; preferred:number }[] = [];
  const automatic: T[] = [];
  const reserve = (person:T, preferred:number) => {
    if (zones[preferred].length < limit) zones[preferred].push(person);
    else overflow.push({person, preferred});
  };
  for (const person of staff) {
    const id = person.role && assignments[person.role];
    const index = (id ? order.find(i=>desks[i].id===id) : undefined) ?? privateDesks.get(person.id ?? "");
    if (index===undefined) automatic.push(person);
    else reserve(person,index);
  }
  for (const person of automatic) {
    const preferred = managed ? homeDesk(person, desks, office) : -1;
    if (preferred >= 0) reserve(person,preferred);
    else zones[order.reduce((a,b) => zones[b].length < zones[a].length ? b : a)].push(person);
  }
  for (const {person, preferred} of overflow) {
    const home = desks[preferred].site;
    let nearby=preferred, best=Infinity;
    for (const i of order) {
      if (zones[i].length>=limit) continue;
      const site = desks[i].site;
      const across = office?.size==="campus" && site && home && Math.ceil(site/4)!==Math.ceil(home/4);
      const distance = site && home ? Math.abs(site-home) + (across ? 12 : 0) : zones[i].length;
      if (distance<best) { best=distance; nearby=i; }
      if (!best) break;
    }
    zones[nearby].push(person);
  }
  return zones;
}
