import { pitchBonus } from "../data/founder";
import { useGameStore } from "../store/gameStore";
import { leverage, ownership, partners, roundNames, nextRound, roundNeeds } from "../store/investors";
import EmployeePortrait from "./EmployeePortrait";
import { Button, Modal } from "./ui/Primitives";

export default function InvestorMeeting() {
  const { offer, deals } = useGameStore(s => s.funding);
  const bonus = useGameStore(s => pitchBonus(s.founder));
  const rep = useGameStore(s => s.reputation);
  const products = useGameStore(s => s.shippedProducts);
  const employees = useGameStore(s => s.employees);
  const launches = useGameStore(s => s.totalProjectsCompleted);
  const counter = useGameStore(s => s.counterOffer);
  const resolve = useGameStore(s => s.resolveOffer);
  const setMeeting = useGameStore(s => s.setMeetingOpen);
  if (!offer) return null;
  const partner = partners[offer.investor];
  const { strong, target } = leverage(offer, rep, products, bonus);
  const later = () => setMeeting(false);
  const next = nextRound(offer.round);
  const needs = next && roundNeeds(next, { employees, shippedProducts: products, totalProjectsCompleted: launches });
  return (
    <Modal title={roundNames[offer.round] + " investment"} onClose={later}>
      <div className="modal-body term-sheet">
        <div className="speaker">
          <EmployeePortrait employee={{id: partner.name}} />
          <div><strong>{partner.name}</strong><small>{partner.firm}</small></div>
          <span className="eyebrow">{offer.counter ? "FINAL TERMS" : "OPENING OFFER"}</span>
        </div>
        <blockquote>“{offer.reply ?? partner.pitch}”</blockquote>
        <div className="terms" aria-live="polite">
          <div><small>New capital</small><strong>${offer.cash.toLocaleString()}</strong></div>
          <div><small>Investor stake</small><strong>{offer.equity}%</strong></div>
          <div><small>Your ownership</small><strong>{ownership([...deals, offer]).toFixed(1)}%</strong></div>
        </div>
        <p>You hold {ownership(deals).toFixed(1)}% today. New shares dilute all existing owners. Your stake determines your share of a sale and your Legacy bonus.</p>
        {next && needs?.length ? <p>For {roundNames[next.round]}, {needs.join(" · ")}.</p> : null}
        {!offer.counter && (
          <>
            <span className="eyebrow">ONE COUNTEROFFER</span>
            {bonus > 0 && <p>Founder experience lowers the reputation target by {bonus} to {target}.</p>}
            <p>{strong ? "Your traction gives you leverage. Pick one improvement." :
              `Reach ${target} reputation or earn 4 stars on one of your last three launches for better terms. You can come back later.`}</p>
            <div className="deal-counters">
              <button onClick={() => counter("equity")}>
                Keep 3 more points
                <small>{strong ? "Same investment" : "20% less cash"}</small>
              </button>
              <button onClick={() => counter("cash")}>
                Ask for 25% more cash
                <small>{strong ? "Same equity" : "Give up 4 more points"}</small>
              </button>
            </div>
          </>
        )}
        <div className="round-row">
          <small>Hold these terms and pause pitches until you resume in The Valley.</small>
          <Button variant="ghost" onClick={() => resolve("suspend")}>Pause offers</Button>
        </div>
        <div className="modal-actions">
          <Button variant="ghost" onClick={() => resolve(false)}>Pass for 14 days</Button>
          <Button onClick={later}>Decide later</Button>
          <Button variant="primary" icon="check" onClick={() => resolve(true)}>Sign deal</Button>
        </div>
      </div>
    </Modal>
  );
}
