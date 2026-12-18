import { beforeEach, expect, it } from "vitest";
import { calculateTotalEffects, getLayoutById, getUpgradesForSlot } from "../data/officeLayouts";
import { departmentSite, facilitiesFor, facilityFor, officeSites, seatPlan } from "../data/officeSites";
import { departmentIds, departmentUnlocked } from "../data/departments";
import { founderId } from "../data/contributors";
import { relocateOfficeUpgrades } from "../data/officeRelocation";
import { inspectPlan, leasePlans } from "../data/walkGrid";
import { moveEstablishedCompany } from "../testing/lease";
import { useGameStore as store, type Office } from "./gameStore";
import { hardwareCapacity } from "./organization";
import { facilityLevel, upgradeZoneState, zoneOffer } from "./facilities";

const game = store.getState;
beforeEach(()=>{
  localStorage.clear();
  game().initializeGame("Orbit");
  store.setState({money:10_000_000});
});

it("keeps the early offices hands-on, with no charge for an invalid zone or insufficient funds",()=>{
  for (let i=0;i<4;i++) {
    expect(facilitiesFor(game().office.size)).toEqual([]);
    expect(game().upgradeZone("loft-it")).toBe(false);
    moveEstablishedCompany();
  }
  const office = game().office;
  store.setState({money:4999});
  expect(game().upgradeZone("floor-7")).toBe(false);
  expect(game().upgradeZone("loft-it")).toBe(false);
  expect(game().office).toBe(office);
  expect(game().money).toBe(4999);
});

it.each(["medium","large","building","campus"] as const)("covers every %s bay exactly once and keeps fully furnished floors accessible",size=>{
  const layout = getLayoutById(size)!;
  const facilities = facilitiesFor(size);
  const keys = facilities.flatMap(f=>Object.keys(f.fittings));
  expect(keys.sort()).toEqual(layout.slots.map(s=>s.id).sort());
  const departments=facilities.flatMap(f=>f.teams);
  for (const d of departmentIds.filter(d=>departmentUnlocked(d,size))) {
    expect(departments.filter(id=>id===d)).toHaveLength(1);
  }
  let state:{money:number; office:Office}={money:game().money, office:{...game().office, size, installedUpgrades:[]}};
  for(const f of facilities) {
    const limit=zoneOffer(state.office,f).limit;
    expect(limit).toBeGreaterThan(1);
    for(let i=0;i<limit;i++){
      const offer=zoneOffer(state.office,f);
      expect(offer.tier).toBe(i);
      expect(offer.cost).toBeGreaterThan(0);
      const effects=calculateTotalEffects(state.office.installedUpgrades);
      const result = upgradeZoneState(state,f.id)!;
      expect(result.money).toBe(state.money-offer.cost);
      expect(calculateTotalEffects(result.office.installedUpgrades)).not.toEqual(effects);
      for(const item of offer.changes){
        const slot=layout.slots.find(s=>s.id===item.slotId)!;
        const option=getUpgradesForSlot(slot.type,size).find(u=>u.id===item.upgradeId)!;
        expect(item.level).toBeLessThanOrEqual(option.maxLevel);
      }
      state=result;
    }
    expect(upgradeZoneState(state,f.id)).toBeUndefined();
  }
  const staff=Array.from({length:layout.baseCapacity},(_,i)=>({id:"person-"+i, role:"engineer" as const}));
  const plans=Object.values(leasePlans(state.office,staff));
  expect(plans.flat().filter(item=>item.occupantId)).toHaveLength(staff.length);
  for(const plan of plans)expect(inspectPlan(size,plan).error).toBe("");
});

it("persists five IT stages, credits the old closet once and leaves the server floor fully operational on reload",()=>{
  for (let i=0;i<5;i++) moveEstablishedCompany();
  const it=facilityFor("large",7)!;
  for (const [i,capacity] of [3,6,10,20,30].entries()){
    const {office,money}=game();
    const offer=zoneOffer(office,it);
    expect(offer.tradeIn).toBe(i===2 ? 2500 : 0);
    expect(game().upgradeZone(it.id)).toBe(true);
    expect(game().loadGame()).toBe(true);
    expect(game().money).toBe(money-offer.cost);
    const upgrades=game().office.installedUpgrades;
    expect(hardwareCapacity(upgrades)).toBe(capacity);
    expect(facilityLevel("large",7,upgrades)).toBe(i+1);
    expect(upgrades.filter(u=>u.slotId==="data_center")).toHaveLength(1);
  }
  expect(game().upgradeZone(it.id)).toBe(false);
  const cash=game().money;
  game().removeSlotUpgrade("data_center");
  for(let i=0;i<5;i++) expect(game().upgradeZone(it.id)).toBe(true);
  expect(game().money).toBeLessThan(cash);
});

it("keeps custom gear and levels, routes conference rooms away from the new server bay, and protects manual exceptions",()=>{
  const manual=[
    {slotId:"meeting",upgradeId:"conference_room",level:1},
    {slotId:"old-rack",upgradeId:"server_closet",level:3},
  ];
  const moved=relocateOfficeUpgrades(manual,"large");
  expect(moved.map(u=>u.slotId)).toEqual(["board_room","data_center"]);
  for(let i=0;i<5;i++)moveEstablishedCompany();
  expect(game().installUpgrade("data_center","meeting_booth")).toBe(true);
  expect(game().upgradeZone("floor-7")).toBe(false);
  expect(game().moveEquipment("data_center","board_room")).toBe(true);
  expect(game().installUpgrade("game_room","coffee_corner")).toBe(true);
  expect(game().upgradeSlot("game_room")).toBe(true);
  expect(game().upgradeZone("floor-8")).toBe(true);
  expect(game().office.installedUpgrades).toEqual(expect.arrayContaining([
    {slotId:"game_room",upgradeId:"coffee_corner",level:2},
    {slotId:"board_room",upgradeId:"meeting_booth",level:1},
  ]));
});

it.each(["large","building","campus"] as const)("seats each %s team at its home, including transfers, and honors desk overrides",size=>{
  const sites=officeSites(size);
  const desks=getLayoutById(size)!.slots.filter(s=>s.type==="workstation");
  const teams=departmentIds.filter(id=>departmentUnlocked(id,size));
  const members=Object.fromEntries(teams.map(id=>[id,id]));
  const roster=[founderId,...teams].map(id=>({id,role:"engineer" as const}));
  const zones=seatPlan(roster,desks,{}, {size,organization:{members}});
  const getSite=(person:string)=>desks[zones.findIndex(z=>z.some(p=>p.id===person))].site;
  for(const team of teams) expect(getSite(team)).toBe(departmentSite(size,team));
  expect(getSite(founderId)).toBe(departmentSite(size,"strategy"));
  expect(sites.find(s=>s.id===getSite("it"))?.code).toBe(size==="campus" ? "C2" : "F7");
  expect(sites.find(s=>s.id===getSite("engineering"))?.code).toBe(size==="campus" ? "B4" : "F8");
  const reserved=seatPlan(roster,desks,{engineer:desks[1].id},{size,organization:{members}});
  expect(reserved[1]).toEqual(roster.slice(0,12));
});

it("keeps a legacy private office occupied until its owner is transferred",()=>{
  const staff=[{id:"builder",role:"engineer" as const}];
  const size="large";
  const legacy=leasePlans({size,installedUpgrades:[],assignments:{engineer:"eng_floor"}},staff);
  const saved=legacy[7].map(p=>p.kind==="private"?{...p,ownerId:"builder"}:p);
  const restored=leasePlans({size,installedUpgrades:[]},staff,{7:saved});
  expect(Object.values(restored).flat().filter(p=>p.occupantId==="builder")).toHaveLength(1);
  const desks=getLayoutById(size)!.slots.filter(s=>s.type==="workstation");
  const reassigned=seatPlan(staff,desks,{},{
    size, floorPlans:{7:saved},organization:{members:{builder:"engineering"}},
  });
  expect(reassigned[desks.findIndex(s=>s.site===8)]).toEqual(staff);
});

it("never allocates overflow to an unpacked desk from another lease",()=>{
  const staff=Array.from({length:60},(_,i)=>({id:"engineer-"+i,role:"engineer" as const}));
  const plans=leasePlans({size:"large",installedUpgrades:[
    {slotId:"carried-old_desk",upgradeId:"dev_workstations",level:1},
  ]},staff);
  expect(Object.values(plans).flat().filter(p=>p.occupantId)).toHaveLength(staff.length);
});

it("moves the primary IT rack from Garden Loft to F7 to C2 without duplicating paid secondary equipment",()=>{
  for(let i=0;i<4;i++) moveEstablishedCompany();
  expect(game().installUpgrade("conf_room","conference_room")).toBe(true);
  for(let i=0;i<5;i++) expect(game().upgradeZone("loft-it")).toBe(true);
  moveEstablishedCompany();
  expect(facilityLevel("large",7,game().office.installedUpgrades)).toBe(5);
  expect(game().office.installedUpgrades).toContainEqual({slotId:"board_room",upgradeId:"conference_room",level:1});
  moveEstablishedCompany();
  expect(game().upgradeZone("floor-10")).toBe(true);
  const before=game().office.installedUpgrades;
  const rack=(id:string)=>game().office.installedUpgrades.find(u=>u.slotId===id);
  expect(rack("main_data")?.level).toBe(1);
  expect(rack("data_center")?.level).toBe(3);
  moveEstablishedCompany();
  const after=game().office.installedUpgrades;
  expect(after).toHaveLength(before.length);
  expect(new Set(after.map(u=>u.slotId)).size).toBe(after.length);
  expect(calculateTotalEffects(after)).toEqual(calculateTotalEffects(before));
  expect(rack("main_data")?.level).toBe(3);
  expect(rack("data_center")?.level).toBe(1);
  expect(facilityLevel("campus",10,after)).toBe(5);
  expect(zoneOffer(game().office,facilityFor("campus",10)!).tier).toBe(5);
  expect(game().upgradeZone("floor-10")).toBe(false);
  expect(game().loadGame()).toBe(true);
  expect(game().office.installedUpgrades).toEqual(after);
  expect(game().downsize()).toBe(true);
  expect(game().office.installedUpgrades).toEqual(before);
});

it("equips the new Campus media zone with a screening suite, leaving computing to IT",()=>{
  const office={...game().office,size:"campus" as const,installedUpgrades:[]};
  const offer=zoneOffer(office,facilityFor("campus",7)!);
  expect(offer.changes).toContainEqual({slotId:"data_center",upgradeId:"conference_room",level:1});
  expect(hardwareCapacity(offer.changes)).toBe(0);
  const installedUpgrades=relocateOfficeUpgrades(offer.installedUpgrades,"building","campus");
  expect(installedUpgrades).toContainEqual({slotId:"main_data",upgradeId:"conference_room",level:1});
  const tower={...office,size:"building" as const,installedUpgrades};
  expect(zoneOffer(tower,facilityFor("building",7)!).blocked).toBe("");
});
