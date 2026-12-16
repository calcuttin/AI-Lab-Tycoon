// Keep the two original storage keys. Before the first switch, existing saves
// and New Game+ checkpoints already have the correct roles.
const selection = 'aiLabTycoonActiveSlot';
export type SaveSlot = 'primary' | 'secondary';

export function activeSlot(): SaveSlot {
  return localStorage.getItem(selection) === 'secondary' ? 'secondary' : 'primary';
}

export function alternateSlot(): SaveSlot {
  return activeSlot() === 'primary' ? 'secondary' : 'primary';
}

export function saveKey(slot: SaveSlot = activeSlot()) {
  return slot === 'primary' ? 'aiLabTycoonSave' : 'aiLabTycoonPreviousRun';
}

// Commit a switch only after the destination has been saved or loaded.
// Restoring a run never has to copy either serialized roster between slots.
export function activateSlot(slot: SaveSlot) {
  localStorage.setItem(selection, slot);
}
