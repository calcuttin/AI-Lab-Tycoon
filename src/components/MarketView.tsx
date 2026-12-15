import { useState } from "react";
import { gameEvents } from "../data/events";
import { useGameStore } from "../store/gameStore";
import { labShare, nextRival, profileFor, rivalRecord } from "../store/valley";
import { founderLegacy, nextRound, ownership, partners, roundNames } from "../store/investors";
import { Button, PageHeader } from "./ui/Primitives";
import { OfferNotice, RivalChallenge } from "./ValleyNews";
import EmployeePortrait from "./EmployeePortrait";
import type { View } from "./GameScreen";

function DecisionLog() {
  const log = useGameStore(s => s.eventLog);
  if (!log.length) return null;
  return (
    <section className="valley-card industry decision-log">
      <h2>Founder decisions</h2>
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
  const { deals, nextDay, offer } = useGameStore(s => s.funding);
  const revenue = useGameStore(s => s.totalRevenueEver);
  const day = useGameStore(s => s.daysPlayed);
  const launches = useGameStore(s => s.totalProjectsCompleted);
  const next = nextRound(stage);
  const stake = ownership(deals);
  return (
    <section className="valley-card funding-desk">
      <span className="eyebrow">CAP TABLE · {roundNames[stage].toUpperCase()}</span>
      <h2>{stake.toFixed(1)}% founder stake</h2>
      <div className="cap-track"><div style={{width: stake + "%"}} /></div>
      <p>You started with 90%. Each $10,000 of lifetime revenue attributable to your stake adds one Legacy point at prestige.</p>
      <strong>Founder bonus today · +{founderLegacy(revenue, deals)} Legacy</strong>
      {deals.map(deal => (
        <div className="round-row" key={deal.round}>
          <span>{roundNames[deal.round]} · {partners[deal.investor].firm}</span>
          <strong>${deal.cash.toLocaleString()} for {deal.equity}%</strong>
        </div>
      ))}
      {offer ? <OfferNotice /> : next ? (
        <p className="round-next">{roundNames[next.round]} · {launches < next.products
          ? `Ship ${next.products - launches} more product${next.products - launches === 1 ? "" : "s"} to attract an offer.`
          : `Expect a call in ${Math.max(1, nextDay - day)} game day${nextDay - day > 1 ? "s" : ""}.`}</p>
      ) : <p>All private rounds complete.</p>}
    </section>
  );
}

export default function MarketView({ navigate }: {navigate: (view: View) => void}) {
  const competitors = useGameStore(s => s.competitors);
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
          <RivalChallenge />
          <FundingDesk />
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
