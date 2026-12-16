import { defaultCompanyName } from "../data/company";
import { companyLayouts, type OfficeLayout, type OfficeSizeId } from "../data/officeLayouts";
import { officeStyles } from "../data/officeStyles";
import { Button } from "./ui/Primitives";
import { LeaseChecklist } from "./CompanyOperations";

function Building({ level }: {level: number}) {
  const rows = [1, 2, 2, 3, 3, 5, 6, 4][level];
  const y = 32 - rows * 5;
  return <svg viewBox="0 0 56 36" width="56" height="36" aria-hidden="true">
    <path d="M1 33H55" stroke="currentColor" strokeWidth="2"/>
    {level < 2 && <path fill="currentColor" d="M9 23L28 13L47 23V25H9Z"/>}
    {level > 1 && <rect x="6" y="20" width="44" height="12" fill="currentColor" opacity=".45"/>}
    {level === 7 && [2, 38].map(x => <g key={x}>
      <rect x={x} y="5" width="16" height="27" rx="2" fill="currentColor"/>
      {[9,15,21,27].map(row => <rect key={row} x={x+3} y={row} width="10" height="2" fill="#24352e"/>)}
    </g>)}
    <rect x="13" y={y} width="30" height={32-y} fill="currentColor" rx="1"/>
    {Array.from({length: rows}, (_, row) => [16,23,30,37].map(x =>
      <rect key={row*50+x} x={x} y={y+row*5+1.5} width="3.5" height="2.5" fill={(level === 3 && row === 0 && x < 30) || (level === 4 && row === 0) ||
          (level === 5 && row < 3) || level === 6 ? "#ecc073" : "#24352e"}/>))}
  </svg>;
}

export default function OfficeJourney({ready, size, companyName, launches, wins, deals, onExplore, onReplay}: {
  ready?: boolean;
  companyName?: string;
  onReplay: (office: OfficeLayout) => void;
  size: OfficeSizeId; launches: number; wins: number; deals: number; onExplore: () => void;
}) {
  const officeLayouts = companyLayouts(companyName ?? defaultCompanyName);
  const index = officeLayouts.findIndex(l => l.id === size);
  const next = officeLayouts[index + 1];
  return (
    <section className="journey">
      <div className="journey-caption"><span className="eyebrow">FROM GARAGE TO CAMPUS</span><span>Replay unlocked arrivals</span></div>
      <ol aria-label="Office progression">
        {officeLayouts.map((layout,i) => <li key={layout.id} aria-current={i === index ? "step" : undefined}
            className={i < index ? "visited" : ""}>
          <button disabled={i > index} title={i > index ? layout.description : "Replay " + layout.name}
            aria-label={i > index ? layout.name + " locked" : "Replay " + layout.name} onClick={() => onReplay(layout)}>
            <Building level={i}/>
            <span>{["Garage","House","Coworking","Half floor","Full floor","3 floors","Tower","Campus"][i]}</span>
          </button>
        </li>)}
      </ol>
      {launches > 0 && <p className="shelf">Trophy shelf · {launches} shipped · {wins} rival {wins === 1 ? "win" : "wins"} · {deals} {deals === 1 ? "deal" : "deals"}</p>}
      {next ? <>
        <div className="journey-next">
          <span>{next.name} · {ready ? "Ready to move" : next.baseCapacity + " base seats"}</span>
          <Button icon="arrow" onClick={onExplore}>Explore expansion · ${next.upgradeCost.toLocaleString()}</Button>
        </div>
        <LeaseChecklist inline />
      </> : <p>{officeStyles.campus.detail}</p>}
    </section>
  );
}
