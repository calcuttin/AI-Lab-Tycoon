import OpeningBell from './OpeningBell';
import { ListingPlan, OfferPrice } from './ListingPlan';
import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { gameEvents, openToAcquisition } from "../data/events";
import { useGameStore } from "../store/gameStore";
import { labShare, nextRival, profileFor, rivalRecord } from "../store/valley";
import { exitTerms, founderLegacy, incubatorOwnership, nextRound, ownership, partners, roundNames, roundNeeds } from "../store/investors";
import { Button, Modal, PageHeader } from "./ui/Primitives";
import { OfferNotice, RivalChallenge } from "./ValleyNews";
import EmployeePortrait from "./EmployeePortrait";
import type { View } from "./GameScreen";

function DecisionLog() {
  const log = useGameStore(s => s.eventLog);
  const permanent = useGameStore(s => s.companyHistory);
  if (!log.length) return null;
  return (
    <section className="valley-card industry decision-log">
      <h2>Founder decisions</h2>
      {!!permanent.length && <details>
        <summary>Company history · {permanent.length} lasting decisions</summary>
        {permanent.map(entry=>{
          const story = gameEvents.find(item=>item.id===entry.eventId);
          const choice = story?.choices.find(c=>c.id===entry.choiceId);
          return <p key={entry.eventId}>Day {entry.day+1} · {story?.title} · {choice?.label}</p>;
        })}
      </details>}
      {log.map(({ eventId, choiceId, day }) => {
        const event = gameEvents.find(item => item.id === eventId);
        const choice = event?.choices.find(item => item.id === choiceId);
        if (!choice || !event) return null;
        return (
          <div key={day + eventId}>
            <small>Day {day + 1}</small>
            <div>
              <strong>{event.title}</strong> · {choice.label}
              {choice.outcome && <p>{choice.outcome}</p>}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function FundingDesk() {
  const stage = useGameStore(s => s.fundingRound);
  const { deals, nextDay, offer, roadshowEnds, suspended, heldOffer } = useGameStore(s => s.funding);
  const resolve = useGameStore(s => s.resolveOffer);
  const employees = useGameStore(s => s.employees);
  const products = useGameStore(s => s.shippedProducts);
  const revenue = useGameStore(s => s.totalRevenueEver);
  const day = useGameStore(s => s.daysPlayed);
  const launches = useGameStore(s => s.totalProjectsCompleted);
  const next = nextRound(stage);
  const stake = ownership(deals);
  const incubator = incubatorOwnership(deals);
  const needs = next && roundNeeds(next, { employees, shippedProducts: products, totalProjectsCompleted: launches });
  return (
    <section className="valley-card funding-desk">
      <span className="eyebrow">CAP TABLE · {roundNames[stage].toUpperCase()}</span>
      <h2>{stake.toFixed(1)}% founder stake</h2>
      <div className="cap-track"><div style={{width: stake + "%"}} /></div>
      {stage === "acquired" ? <p>OmniCorp owns the studio. You manage its people and products.</p> : (
        <>
          <small>Incubator {incubator.toFixed(1)}% · Other shareholders {Math.max(0, 100 - stake - incubator).toFixed(1)}%</small>
          <p>At prestige, earn one Legacy point per $10,000 of lifetime revenue attributable to your stake.</p>
          <strong>Founder bonus today · +{founderLegacy(revenue, deals).toLocaleString()} Legacy</strong>
        </>
      )}
      {!!deals.length && <p>Ownership changes at signing</p>}
      {deals.map(deal => (
        <div className="round-row" key={deal.round}>
          <span>{roundNames[deal.round]} · {typeof deal.investor === "string" ? deal.investor : partners[deal.investor].firm}</span>
          <strong>{deal.cash ? `$${deal.cash.toLocaleString()} for ` : ""}{deal.equity}%</strong>
        </div>
      ))}
      {roadshowEnds ? <p>Private rounds on hold during the IPO roadshow.</p> : next ? (
        <>
          {offer && <OfferNotice />}
          {!offer && <p className="round-next">{roundNames[next.round]} · {suspended
            ? heldOffer ? "Your terms are on hold." : "Investment offers are paused."
            : needs?.length ? `To qualify, ${needs.join(" · ")}.`
            : `Expect a call in ${Math.max(1, nextDay - day)} game day${nextDay - day > 1 ? "s" : ""}.`}</p>}
          <div className="round-row">
            <small>{suspended ? "Your team can keep growing independently." : "Prefer to grow without investor calls?"}</small>
            <Button onClick={() => resolve(suspended ? "resume" : "suspend")}>
              {suspended ? "Resume offers" : "Pause offers"}
            </Button>
          </div>
        </>
      ) : <p>All private rounds complete.</p>}
    </section>
  );
}

const acquisition = gameEvents.find(event => event.id === "acquisition-offer")!;

function ExitDesk() {
  const company = useGameStore(useShallow(s => ({
    money: s.money, totalContractsCompleted: s.totalContractsCompleted,
    funding: s.funding, fundingRound: s.fundingRound, totalRevenueEver: s.totalRevenueEver,
    shippedProducts: s.shippedProducts, employees: s.employees, office: s.office, daysPlayed: s.daysPlayed, debt: s.debt,
  })));
  const canSell = useGameStore(openToAcquisition);
  const [confirm, setConfirm] = useState(false);
  const [celebration, celebrate] = useState<'first'|'replay'|'resume'>();
  const { exit, roadshowEnds, counterBidDay } = company.funding;
  const terms = exitTerms(company);
  const close = () => setConfirm(false);
  const action = roadshowEnds ? "List shares" : "Start roadshow";

  if (exit) {
    const sold = exit.kind === "acquired";
    return (
      <section className="valley-card funding-desk">
        <span className="eyebrow">DAY {exit.day + 1} · {sold ? "ACQUISITION" : "OPENING BELL"}</span>
        <h2>{sold ? "OmniCorp acquired the studio" : "Your company went public"}</h2>
        <p>{sold ? "Sale price" : "Opening valuation"} · ${exit.value.toLocaleString()}</p>
        {exit.debtPaid > 0 && <p>Debt cleared · ${exit.debtPaid.toLocaleString()}</p>}
        <strong>{sold ? "Your proceeds" : "Your shares at listing"} · ${exit.founderValue.toLocaleString()} · +{exit.bonus.toLocaleString()} Legacy</strong>
        <p>Keep running the team, or start New Game+ from Milestones.</p>
        {!sold && <Button variant="primary" onClick={()=>{
          const s=useGameStore.getState();
          if(!s.isPaused)s.togglePause();
          celebrate(s.isPaused ? 'replay' : 'resume');
        }}>Replay opening bell</Button>}
        {!sold && celebration && <OpeningBell replay={celebration!=='first'} onClose={()=>{
          const s=useGameStore.getState();
          if(celebration==='resume' && s.isPaused) s.togglePause();
          celebrate(undefined);
        }}/>}
      </section>
    );
  }
  if (!terms.isPrivate) return null;
  return (
    <section className="valley-card funding-desk">
      <span className="eyebrow">THE NEXT CHAPTER</span>
      <h2>{roadshowEnds ? "IPO roadshow" : "Go public"}</h2>
      <p>Any private company can list, including a bootstrapped one. Your price reflects sales, profit, cash and IPO preparation. Allow {terms.tourLength} days for the roadshow.</p>
      <strong>${terms.recurring.toLocaleString()}/day in base sales · ${terms.value.toLocaleString()} estimated value</strong>
      <OfferPrice terms={terms} funding={company.funding} debt={company.debt} />
      {terms.needs.length > 0 && <p>Still needed · {terms.needs.join(" · ")}</p>}
      {roadshowEnds && (
        <div className="round-row">
          <strong>{terms.remaining ? `${terms.remaining} days left` : "Tour complete"}</strong>
          <Button variant="ghost" onClick={() => useGameStore.getState().cancelRoadshow()}>Cancel listing</Button>
        </div>
      )}
      {terms.canList && <Button className="offer-notice" variant="primary" onClick={() => setConfirm(true)}>{action}</Button>}
      {!roadshowEnds && (
        <>
          <div className="round-row"><h2>Sell to OmniCorp</h2></div>
          {canSell ? <>
            <p>${terms.bid.toLocaleString()} bid · ${terms.proceeds.toLocaleString()} to you after debt and dilution.</p>
            <Button onClick={() => useGameStore.getState().triggerEvent(acquisition)}>Review acquisition</Button>
          </> : <p>{counterBidDay && counterBidDay > company.daysPlayed
            ? `Updated bid in ${counterBidDay - company.daysPlayed} days.`
            : "Own the tower or campus and earn $8M in lifetime sales and contracts."}</p>}
        </>
      )}
      {confirm && (
        <Modal title={action} onClose={close}>
          <div className="modal-body term-sheet">
            <p>{roadshowEnds
              ? "This closes private rounds and acquisition offers. You keep running the company and earn 100 Legacy."
              : `Spend ${terms.tourLength} game days pitching investors. The tour locks your preparation choices and withdraws pending offers. Adjust your float on tour. You must still qualify on listing day.`}</p>
            <div className="terms">
              <div><small>New capital</small><strong>${terms.cash.toLocaleString()}</strong></div>
              <div><small>Public float</small><strong>{terms.equity}%</strong></div>
              <div><small>Your stake</small><strong>{terms.retained.toFixed(1)}%</strong></div>
            </div>
            <div className="modal-actions">
              <Button onClick={close}>Keep private</Button>
              <Button variant="primary" disabled={!terms.canList}
                onClick={() => {
                  if (useGameStore.getState().takeCompanyPublic() && roadshowEnds) celebrate('first');
                  close();
                }}>Confirm {roadshowEnds ? "listing" : "roadshow"}</Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

export default function MarketView({ navigate }: {navigate: (view: View) => void}) {
  const competitors = useGameStore(s => s.competitors);
  const campus = useGameStore(s => s.office.size === "campus");
  const news = useGameStore(s => s.competitorNews);
  const products = useGameStore(s => s.shippedProducts);
  const launches = useGameStore(s => s.totalProjectsCompleted);
  const rep = useGameStore(s => s.reputation);
  const day = useGameStore(s => s.daysPlayed);
  const [selected, select] = useState<string | null>(null);
  const opponent = competitors.find(c => c.id === (selected ?? nextRival(launches)));
  const profile = opponent && profileFor(opponent.id);
  const share = labShare(competitors);
  const sorted = [...competitors].sort((a, b) => b.marketShare - a.marketShare);
  const rank = sorted.filter(c => c.marketShare > share).length + 1;
  const { beaten, total, record, champion } = rivalRecord(products);
  const selectedRecord = opponent && record.get(opponent.id);
  const victories = products.filter(p => p.reception?.won).length;
  return (
    <div className="valley">
      <PageHeader eyebrow={`THE VALLEY  /  DAY ${day + 1}`} title="Everyone’s watching."
        description="Launch to win customers. A rival’s big break can pull them back."
        action={<Button icon="projects" variant="primary" onClick={() => navigate("projects")}>Go to projects</Button>}
      />
      {campus && <ListingPlan />}
      <div className="valley-grid">
        <section className="valley-card leaderboard">
          <div className="rank-heading">
            <div><span className="eyebrow">YOUR MARKET SHARE</span><h2>{share.toFixed(2)}%</h2></div>
            <div>#{rank} of {competitors.length+1}<small>{victories} rival {victories === 1 ? "win" : "wins"} · {Math.round(rep)} rep</small></div>
          </div>
          <div className="share-bar" aria-hidden="true">
            <div style={{width: share+"%", background: "var(--accent)"}} />
            {sorted.map(c => <div key={c.id} style={{width: c.marketShare+"%", background: profileFor(c.id)?.color}} />)}
          </div>
          <div className="champion-goal">
            <strong>{champion ? "★ Valley Champion" : "Valley Champion"} · {beaten.size}/{total}</strong>
            <p>Beat every founder in one run. Select a rival to scout their challenge.</p>
          </div>
          {sorted.map(c => {
            const info = profileFor(c.id);
            if (!info) return null;
            return (
              <button className="rival-row" key={c.id} aria-pressed={opponent?.id === c.id} onClick={() => select(c.id)}>
                <EmployeePortrait employee={{id: info.founder}} />
                <span><strong>{c.name}{record.get(c.id)?.wins ? <span className="beaten" aria-label="Defeated"> ✓</span> : null}</strong><small>{info.founder} · {info.style}</small></span>
                <strong style={{color: info.color}}>{c.marketShare.toFixed(2)}%</strong>
              </button>
            );
          })}
          {opponent && profile && (
            <div className="scout" aria-live="polite">
              <span className="eyebrow">{profile.style.toUpperCase()} · {opponent.reputation} REP</span>
              <p>Your record against {profile.founder} · {selectedRecord?.wins ?? 0}W / {selectedRecord?.losses ?? 0}L</p>
              <blockquote>“{opponent.tagline}”</blockquote>
              <strong>{profile.goal}</strong>
              <p>{opponent.recentActivity[0] ?? profile.boast}</p>
            </div>
          )}
        </section>
        <aside>
          {campus && <ExitDesk />}
          <RivalChallenge />
          <FundingDesk />
          {!campus && <ExitDesk />}
        </aside>
      </div>
      <DecisionLog />
      <section className="valley-card industry">
        <h2>Valley wire</h2>
        {news.length ? news.map((item, i) => (
          <div key={`${item.day}-${i}`}>
            <small>Day {item.day + 1}</small>
            <span>{item.headline}</span>
          </div>
        )) : <p>Start the clock to follow rival launches, setbacks and reactions to your work.</p>}
      </section>
    </div>
  );
}
