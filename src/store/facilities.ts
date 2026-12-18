import type { GameState, Office } from "./gameStore";
import { facilitiesFor, facilityFor, type Facility } from "../data/officeSites";
import { getUpgradeById, type InstalledUpgrade, type OfficeSizeId } from "../data/officeLayouts";

type Lease = Pick<Office,"size"|"installedUpgrades">;
const computeStages = ["Server racks", "Network operations", "Enterprise data center", "AI compute center", "Advanced AI infrastructure"];
const stages = ["Furnish", "Upgrade", "Specialize"];
const isServer = (id: string) => id === "server_closet" || id === "server_room";
const serverTier = (item: InstalledUpgrade) =>
  item.upgradeId === "server_room" ? item.level + 2 : item.upgradeId === "server_closet" ? Math.min(2,item.level) : 0;

// Physical fittings are the source of truth. A manual placement counts toward
// its zone, and moving it never leaves a second bonus or invisible equipment.
export function facilityLevel(size: OfficeSizeId, site: number, upgrades: InstalledUpgrade[]) {
  const facility = facilityFor(size,site);
  if (!facility) return 0;
  const local = upgrades.filter(item=>Object.hasOwn(facility.fittings,item.slotId));
  if (facility.area === "compute") {
    const rack = local.find(item=>isServer(item.upgradeId));
    return rack ? serverTier(rack) : 0;
  }
  return Math.max(0,...local.map(item=>item.level));
}

function price(id: string, current: number, goal: number) {
  const {cost} = getUpgradeById(id)!;
  let total = 0;
  for (let level=current; level<goal; level++) total += level ? Math.floor(cost*level*.6) : cost;
  return total;
}

// Only replace a closet with a dedicated server room after crediting its
// normal resale value. Everything else chosen in Architect mode stays put.
function plan(facility: Facility, installed: InstalledUpgrade[], tier: number) {
  const changes: InstalledUpgrade[] = [];
  let cost = 0, tradeIn = 0;
  for (const [slotId, suggested] of Object.entries(facility.fittings)) {
    const actual = installed.find(u=>u.slotId===slotId);
    let upgradeId = actual?.upgradeId ?? suggested;
    let level = tier;
    if (facility.area==="compute") {
      if (suggested==="server_room") {
        if (actual && !isServer(actual.upgradeId)) return {
          cost:0,tradeIn:0,changes:[],blocked:"Move "+getUpgradeById(actual.upgradeId)?.name+" out of the server bay in Architect mode to expand IT.",
        };
        if (actual && serverTier(actual)>=tier) continue;
        upgradeId = tier<3 ? "server_closet" : "server_room";
        level = tier<3 ? tier : tier-2;
      } else {
        // Fit the network first, then staff its monitoring stations.
        level = tier<3 ? (suggested==="it_closet" ? tier-1 : 0) : tier-2;
      }
    }
    const option = getUpgradeById(upgradeId)!;
    level = Math.min(option.maxLevel,level);
    const replace = actual && actual.upgradeId!==upgradeId;
    const current = replace ? 0 : actual?.level ?? 0;
    if (current>=level) continue;
    if (replace) tradeIn += Math.floor(getUpgradeById(actual.upgradeId)!.cost*.5);
    cost += price(upgradeId,current,level);
    changes.push({slotId,upgradeId,level});
  }
  return {cost:cost-tradeIn, tradeIn, changes, blocked:""};
}

export function zoneOffer(office: Lease, facility: Facility) {
  const {installedUpgrades: installed} = office;
  const names = facility.area==="compute" ? computeStages : stages;
  const limit = facility.area==="compute" ? 5 : Math.max(...Object.entries(facility.fittings)
    .map(([slot,id])=>getUpgradeById(installed.find(u=>u.slotId===slot)?.upgradeId ?? id)!.maxLevel));
  // A transferred rack carries its compute tier with it, even if the
  // larger lease has different support desks. Catch up on new fittings
  // when the player orders the next hardware tier.
  const rack = facility.area==="compute" && installed.find(item=>facility.fittings[item.slotId]==="server_room");
  const start = rack ? serverTier(rack)+1 : 1;
  for (let tier=start;tier<=limit;tier++) {
    const proposal = plan(facility,installed,tier);
    if (!proposal.changes.length && !proposal.blocked) continue;
    const fitted = new Set(proposal.changes.map(u=>u.slotId));
    return {
      ...proposal, tier:tier-1, limit, next:names[tier-1],
      installedUpgrades:[...installed.filter(item=>!fitted.has(item.slotId)), ...proposal.changes],
    };
  }
  return {cost:0, tradeIn:0, changes:[], blocked:"", tier:limit, limit, next:"", installedUpgrades:installed};
}

export function upgradeZoneState({office,money}: Pick<GameState,"office"|"money">, id: string) {
  const facility = facilitiesFor(office.size).find(f=>f.id===id);
  if (!facility) return;
  const offer = zoneOffer(office,facility);
  if (!offer.changes.length || offer.cost>money || offer.blocked) return;
  return {money:money-offer.cost, office:{...office,installedUpgrades:offer.installedUpgrades}};
}
