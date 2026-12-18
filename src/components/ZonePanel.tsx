import { useState } from "react";
import { campusBuildings, facilitiesFor, officeSites, type Facility } from "../data/officeSites";
import { calculateTotalEffects, getLayoutById, getUpgradeById } from "../data/officeLayouts";
import { operatingBonuses, useGameStore } from "../store/gameStore";
import { zoneOffer } from "../store/facilities";
import { hardwareCapacity } from "../store/organization";
import { effectiveBonus } from "../store/labSchedule";
import { Button, Modal } from "./ui/Primitives";
import Icon, { type IconName } from "./ui/Icon";
import "./zonePanel.css";

const money = (n: number) => "$"+n.toLocaleString("en-US");
const icons: Record<Facility["area"], IconName> = {
  compute:"chip", research:"research", security:"settings", design:"projects",
  product:"box", culture:"team", clients:"contract", corporate:"office",
};

function ZoneQuote({ facility, close, finish }: {
  facility: Facility; close: () => void; finish: (level: number) => void;
}) {
  const state = useGameStore();
  const { office } = state;
  const quote = zoneOffer(office,facility);
  const next = {...state, office:{...office, installedUpgrades:quote.installedUpgrades}};
  const current = operatingBonuses(state);
  const future = operatingBonuses(next);
  const computers = office.upgrades.computers*.1;
  const effects: [string,number,string][] = [
    ["Compute capacity", hardwareCapacity(quote.installedUpgrades)-hardwareCapacity(office.installedUpgrades), ""],
    ["Project speed bonus", 100*(effectiveBonus(computers+future.productivityBonus)-effectiveBonus(computers+current.productivityBonus)), " pts"],
    ["Research speed bonus", 100*(effectiveBonus(future.researchBonus)-effectiveBonus(current.researchBonus)), " pts"],
    ["Additional seats", calculateTotalEffects(quote.installedUpgrades).capacity-calculateTotalEffects(office.installedUpgrades).capacity, ""],
    ["Daily morale", future.moraleBonus-current.moraleBonus, ""],
    ["Daily reputation", future.reputationBonus-current.reputationBonus, ""],
    ["Burnout reduction", (future.burnoutReduction-current.burnoutReduction)*100, " pts"],
  ];
  const slots = getLayoutById(office.size)!.slots;
  return <Modal title={facility.title} onClose={close}>
    <div className="modal-body zone-quote">
      <span className="eyebrow">Tier {quote.tier+1} of {quote.limit} · {quote.next}</span>
      <dl>{quote.changes.map(item=><div key={item.slotId}>
        <dt>{slots.find(slot=>slot.id===item.slotId)?.name}</dt>
        <dd>{getUpgradeById(item.upgradeId)?.name} · Lv {item.level}</dd>
      </div>)}</dl>
      {!!quote.tradeIn && <p className="zone-warning">This replaces the Server Closet with a Server Room. The price includes a {money(quote.tradeIn)} trade-in credit.</p>}
      <dl className="zone-benefits">{effects.filter(([,n])=>n>0).map(([label,n,unit])=>
        <div key={label}><dt>{label}</dt><dd>+{n<.01 ? "<0.01" : Number(n.toFixed(2))}{unit}</dd></div>)}</dl>
      <p>{state.money>=quote.cost ? money(state.money-quote.cost)+" cash after installation" : money(quote.cost-state.money)+" more cash needed"}</p>
      <div className="modal-actions">
        <Button onClick={close}>Cancel</Button>
        <Button variant="primary" disabled={!quote.changes.length || state.money<quote.cost} onClick={()=>{
          if (state.upgradeZone(facility.id)) finish(quote.tier+1);
        }}>{quote.tradeIn ? "Trade in & upgrade" : "Install"} · {money(quote.cost)}</Button>
      </div>
    </div>
  </Modal>;
}

export function ZonePanel({ site, choose }: { site?: number; choose: (site: number) => void }) {
  const office = useGameStore(s=>s.office);
  const [loftZone, setLoftZone] = useState("");
  const [review, setReview] = useState(false);
  const [receipt, setReceipt] = useState<{ title:string; level:number }>();
  const facilities = facilitiesFor(office.size);
  if (!facilities.length) return null;
  const loft = office.size==="medium";
  const sites = officeSites(office.size);
  const active = loft ? facilities.find(f=>f.id===loftZone) ?? facilities[0] : facilities.find(f=>f.site===site);
  const quote = active && zoneOffer(office,active);
  const campus = office.size==="campus";
  return <section className="zone-panel" aria-label="Office zones">
    <div className="zone-select">
      <span className="eyebrow">{loft ? "Garden Loft zones" : "Department floors"}</span>
      <select aria-label="Select a zone" value={active?.id ?? ""} onChange={e=>{
        const selected=facilities.find(f=>f.id===e.target.value);
        if (!selected) return;
        setReceipt(undefined);
        if (loft) setLoftZone(selected.id);
        else choose(selected.site);
      }}>
        {!active && <option value="">Choose a floor</option>}
        {facilities.map((f,i)=><option key={f.id} value={f.id}>{sites[i]?.label ?? f.title}</option>)}
      </select>
    </div>
    {active && quote && <div className="zone-summary">
      <Icon name={icons[active.area]} size={23}/>
      <div>
        <b>{quote.blocked ? "Server bay occupied" : quote.next ? quote.next : "Fully upgraded"}</b>
        <div className="zone-level" aria-label={`Tier ${quote.tier} of ${quote.limit}`}>
          {Array.from({length:quote.limit},(_,i)=><i key={i} data-filled={i<quote.tier}/>)}
          Tier {quote.tier}/{quote.limit}
        </div>
      </div>
      {quote.blocked ? <span>{quote.blocked}</span> :
        quote.next && <Button variant="primary" onClick={()=>setReview(true)}>Review upgrade · {money(quote.cost)}</Button>}
      {review && <ZoneQuote facility={active} close={()=>setReview(false)} finish={level=>{
        setReview(false);
        setReceipt({title:active.title,level});
      }}/>}
    </div>}
    <small aria-live="polite">{receipt && receipt.title===active?.title && receipt.level===quote?.tier ? receipt.title+" · Tier "+receipt.level+" installed" : (campus && active ? campusBuildings[Math.floor((active.site-1)/4)]+" · " : "")+
      "Desks follow departments. Each upgrade furnishes the zone automatically."}</small>
  </section>;
}
