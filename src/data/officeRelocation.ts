import {
  getLayoutById,
  getUpgradeById,
  type InstalledUpgrade,
  type OfficeSizeId,
  type UpgradeSlot,
} from "./officeLayouts";

// Only a move changes the main IT bay. Other equipment and custom room
// coordinates stay attached to their existing physical slot.
const serverBay: Partial<Record<OfficeSizeId,string>> = {
  medium:"server", large:"data_center", building:"data_center", campus:"main_data",
};
const isServer = (item: InstalledUpgrade) => item.upgradeId==="server_closet" || item.upgradeId==="server_room";

/** Keep owned equipment when a new floor plan uses different slot identifiers. */
export function relocateOfficeUpgrades(
  upgrades: InstalledUpgrade[],
  nextSize: OfficeSizeId,
  previousSize?: OfficeSizeId,
): InstalledUpgrade[] {
  const from = previousSize && serverBay[previousSize];
  const to = serverBay[nextSize];
  // Campus C2 shares the old F10 server bay. Move F7's paid rack there
  // and send any existing F10 item to the newly vacant B3 bay. Loading a
  // save has no previous lease, so a reload can never reverse this exchange.
  const slots = getLayoutById(nextSize)?.slots ?? [];
  if (from && to && from!==to) {
    const primary = upgrades.find(item=>item.slotId===from);
    const destination = upgrades.find(item=>item.slotId===to);
    // Returning from Campus without a rack must not block F7 with a
    // screening room. Keep it in the spare infrastructure bay instead.
    const clearBay = !primary && destination && !isServer(destination) && slots.some(slot=>slot.id===from);
    if ((primary && isServer(primary)) || clearBay) {
      upgrades = upgrades.map(item=>item.slotId===from ? {...item,slotId:to}
        : item.slotId===to ? {...item,slotId:from} : item);
    }
  }
  const matching = (item: InstalledUpgrade) =>
    slots.find(
      (slot) =>
        slot.id === item.slotId &&
        slot.type === getUpgradeById(item.upgradeId)?.slotType,
    );
  const occupied = new Set(
    upgrades.filter((item) => matching(item)).map((item) => item.slotId),
  );
  return upgrades.map((item) => {
    if (matching(item)) return { ...item };
    const type = getUpgradeById(item.upgradeId)?.slotType;
    const available = slots.filter(slot => !occupied.has(slot.id) && slot.type === type);
    // A boardroom from an earlier lease should never take the new server
    // bay if a meeting suite is free. Preserve explicit moves on reload.
    const preferred = isServer(item) ? [to, "data_center", "main_data"] : ["board_room", "conf_room"];
    const replacement = type === "infrastructure"
      ? preferred.map(id => available.find(slot => slot.id === id)).find(Boolean) ?? available[0]
      : available[0];
    if (replacement) {
      occupied.add(replacement.id);
      return { ...item, slotId: replacement.id };
    }
    // Some offices have no utility area. Keep this equipment accessible as a carried item.
    return {
      ...item,
      slotId: item.slotId.startsWith("carried-")
        ? item.slotId
        : `carried-${item.slotId}`,
    };
  });
}

/** Include equipment carried by older saves, so every paid upgrade can be inspected or sold. */
export function getFurnishingAreas(
  size: OfficeSizeId,
  upgrades: InstalledUpgrade[],
): UpgradeSlot[] {
  const slots = getLayoutById(size)?.slots ?? [];
  const carried = upgrades.filter(
    (item) => !slots.some((slot) => slot.id === item.slotId),
  );
  return [
    ...slots,
    ...carried.flatMap((item, index) => {
      const upgrade = getUpgradeById(item.upgradeId);
      return upgrade
        ? [
            {
              id: item.slotId,
              name: `Carried: ${upgrade.name}`,
              type: upgrade.slotType,
              x: 8 + (index % 5) * 16,
              y: 4 + Math.floor(index / 5) * 14,
              width: 14,
              height: 12,
            },
          ]
        : [];
    }),
  ];
}
