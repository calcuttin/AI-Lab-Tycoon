import { getUpgradeById, type InstalledUpgrade } from "../data/officeLayouts";
import UpgradeArtwork from "./UpgradeArtwork";

export default function UpgradeInspection({ installed, areaName, onClose, onExpand }: {
  installed: InstalledUpgrade; areaName: string; onClose: () => void; onExpand: () => void;
}) {
  const upgrade = getUpgradeById(installed.upgradeId);
  return <section aria-label={`${areaName} inspection`}
    onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}>
    <button type="button" className="upgrade-photo-button" aria-label={`Inspect ${upgrade?.name}`} onClick={onExpand}>
      <UpgradeArtwork upgradeId={installed.upgradeId} thumbnail />
      <span>Inspect furnishing ↗</span>
    </button>
    <button type="button" className="ui-button" onClick={onClose}>← Back to layout</button>
  </section>;
}
