import { staffingPlan } from '../store/eventStaffing';
import { premiumCoffee } from "../data/officeLayouts";
import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { eventCapital, exitTerms, ownership } from "../store/investors";
import { backgrounds } from "../data/founder";
import CharacterPortrait from "./CharacterPortrait";
import EventArtwork from "./EventArtwork";
import LocationArtwork from "./LocationArtwork";
import { useGameStore } from "../store/gameStore";
import { eventArtwork } from "../data/eventArtwork";
import { availableToFounder, choiceIssue, type EventChoice, type GameEvent } from "../data/events";
import { eastTenant } from "../data/fifthFloor";
import { companyLayouts } from "../data/officeLayouts";
import { getCharacter } from "../data/characters";
import { Modal } from "./ui/Primitives";

function Change({ amount, label }: { amount?: number; label: string }) {
  if (!amount) return null;
  return <span className={amount > 0 ? "gain" : "loss"}>
    {amount > 0 ? "+" : "−"}{label === "cash" ? "$" : ""}{Math.abs(amount).toLocaleString()} {label}
  </span>;
}

function Consequences({ effects, teamSize }: { effects: EventChoice["effects"]; teamSize: number }) {
  return (
    <span className="incident-effects">
      <Change amount={effects.money} label="cash" />
      <Change amount={effects.reputation} label="rep" />
      <Change amount={effects.researchPoints} label="research" />
      {!!teamSize && <Change amount={effects.boostMorale} label="team morale" />}
      {effects.fireEmployee && <span className="loss">Lose one random employee</span>}
      {effects.unlockTech?.map(id => <span key={id}>Unlock {id}</span>)}
      {effects.unlockProject?.map(id => <span key={id}>Unlock {id}</span>)}
    </span>
  );
}

export default function EventModal() {
  const event = useGameStore(s => s.activeEvent);
  return event && <Incident key={event.id} event={event} />;
}

function Incident({ event }: { event: GameEvent }) {
  const origin = useGameStore(s => s.founder?.origin);
  const cash = useGameStore(s => s.money);
  const points = useGameStore(s => s.researchPoints);
  const employees = useGameStore(s => s.employees);
  const teamSize = employees.length;
  const day = useGameStore(s => s.daysPlayed);
  const company = useGameStore(s => s.companyName);
  const office = useGameStore(s => s.office);
  const size = office.size;
  const coffee = event.id === "coffee-crisis" ? premiumCoffee(office) : undefined;
  const capital = useGameStore(useShallow(s => event.choices.map(c => {
    if (!c.effects.capital) return undefined;
    const result = eventCapital(s, c.effects);
    if (!result) return null;
    if (c.effects.capital === "sell") {
      const { bid, proceeds } = exitTerms(s);
      return `$${bid.toLocaleString()} bid · $${s.debt.toLocaleString()} debt paid · $${proceeds.toLocaleString()} to you · +${result.funding!.exit!.bonus.toLocaleString()} Legacy`;
    }
    if (c.effects.capital === "counter") return undefined;
    return `${ownership(result.funding!.deals).toFixed(1)}% founder ownership after signing`;
  })));
  const [confirmSale, setConfirmSale] = useState(false);

  const characterId = [
    ["Russ", "russ"], ["Gilfoyle", "gilfoyle"], ["Dinesh", "dinesh"], ["Jared", "jared"],
    ["Erik", "erlich"], ["Monica", "monica"], ["Gavin", "gavin"], ["Hooli", "gavin"],
  ].find(([name]) => event.title.includes(name))?.[1];
  const character = characterId ? getCharacter(characterId) : null;
  const location = companyLayouts(company).find(layout => layout.id === size)?.name;
  return (
    <Modal title={event.title} onClose={() => undefined} dismissible={false}>
      <div className="incident">
        <div className="incident-location">
          {eventArtwork[event.id] ? <EventArtwork eventId={event.id} /> : <LocationArtwork size={size} />}
          <div>
            <span className="eyebrow">{event.follows ? "FOLLOW-UP" : "VALLEY DISPATCH"} · DAY {day + 1}</span>
            <strong>{location}</strong>
          </div>
        </div>
        <div className="modal-body">
          {character && (
            <div className="mentor-heading">
              <CharacterPortrait id={character.id} name={character.name} className="character-portrait--story" />
              <div>{character.name}<small>{character.role}</small></div>
            </div>
          )}
          <p>{event.description.replaceAll("{neighbor}", eastTenant(company))}</p>
          <div className="incident-balance">
            <span>${cash.toLocaleString()} cash</span><span>{points} research points</span>
          </div>
          <div className="choice-grid">
            {confirmSale && (
              <button className="choice-card" onClick={() => setConfirmSale(false)}>
                <strong>Go back</strong>
                <small>Keep your stake and review the other options.</small>
              </button>
            )}
            {event.choices.map((choice, i) => {
              const sale = choice.effects.capital === "sell";
              if (!availableToFounder(choice, origin) || (confirmSale && !sale)) return null;
              if (capital[i] === null && !sale) return null;
              const premium = choice.id === "premium" && coffee !== undefined;
              const plan = staffingPlan(choice.effects, { employees, office });
              const issue = premium && !coffee ? "Needs an empty amenity slot." : plan.issue ?? choiceIssue(choice.effects, cash, points, teamSize);
              return (
                <button className="choice-card" key={choice.id} disabled={!!issue || capital[i] === null}
                  onClick={() => {
                    if (sale && !confirmSale) setConfirmSale(true);
                    else useGameStore.getState().handleEventChoice(event.id, choice.id);
                  }}>
                  {choice.origin && <small className="specialty-label">{backgrounds[choice.origin].title} option</small>}
                  <strong>{confirmSale ? "Confirm sale of all shares" : choice.label}</strong>
                  {confirmSale ? <small>Ownership goes to 0%. You give up the IPO and future rounds for this run.</small>
                    : premium && coffee ? <small>{coffee.detail}</small> : choice.description && <small>{choice.description}</small>}
                  {capital[i] && <small>{capital[i]}</small>}
                  {sale && capital[i] === null && <small className="loss">The bid must cover outstanding debt.</small>}
                  {plan.detail && <small>{plan.detail}</small>}
                  <Consequences effects={choice.effects} teamSize={teamSize} />
                  {issue && <small className="loss">{issue}</small>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}
