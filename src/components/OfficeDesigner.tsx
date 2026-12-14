import { accents, defaultDesign, floors } from "../data/officeStyles";
import { useGameStore } from "../store/gameStore";

import type { Site } from "../data/officeSites";
export default function OfficeDesigner({ site }: { site?: Site }) {
  const office = useGameStore(s => s.office);
  const design = { ...defaultDesign, ...office.design, ...(site && office.finishes?.[site.id]) };
  const update = (change: Partial<typeof design>) => useGameStore.getState().styleOffice(change, site?.id);
  return (
    <details className="office-designer">
      <summary>
        <span>Customize {site?.label ?? "office"}</span>
        <small>{design.surfaces?.floor?.material ?? (design.floor === "Original" ? "Original floor" : design.floor)} · {design.surfaces?.trim?.material ?? (design.accent === "Original" ? "House colors" : design.accent)}</small>
      </summary>
      <div>
        <fieldset>
          <legend>Flooring</legend>
          {Object.entries(floors).map(([name, color]) => (
            <button key={name} aria-pressed={!design.surfaces?.floor && design.floor === name} onClick={() => update({ surfaces:{...design.surfaces,floor:undefined}, floor: name as keyof typeof floors })}>
              <i style={{ backgroundColor: color }} />{name}
            </button>
          ))}
        </fieldset>
        <fieldset>
          <legend>Trim &amp; rugs</legend>
          {Object.entries(accents).map(([name, color]) => (
            <button key={name} aria-pressed={!design.surfaces?.trim && design.accent === name} onClick={() => update({ surfaces:{...design.surfaces,trim:undefined}, accent: name as keyof typeof accents })}>
              <i style={{ backgroundColor: color }} />{name}
            </button>
          ))}
        </fieldset>
        <div className="design-options">
          <label><input type="checkbox" checked={design.greenery} onChange={e => update({ greenery: e.target.checked })} /> Planter boxes</label>
          <label><input type="checkbox" checked={design.night} onChange={e => update({ night: e.target.checked })} /> Evening light{site && " · all floors"}</label>
          <button onClick={() => update({ ...defaultDesign, surfaces:{}, night: site ? design.night : false })}>Reset finishes</button>
        </div>
        <small>Free to change. Your choices follow you to the next office.</small>
      </div>
    </details>
  );
}
