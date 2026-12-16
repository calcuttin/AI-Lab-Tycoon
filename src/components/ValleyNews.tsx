import { useState } from "react";
import { useGameStore, type ShippedProduct } from "../store/gameStore";
import { nextRival, responseTerms, rivals, type Reception } from "../store/valley";
import EmployeePortrait from "./EmployeePortrait";
import { Button } from "./ui/Primitives";

export function RivalChallenge({ brief = false }: { brief?: boolean }) {
  const index = useGameStore((s) => s.totalProjectsCompleted);
  const id = nextRival(index);
  const company = useGameStore((s) => s.competitors.find(c => c.id === id));
  const rival = rivals[id];
  return (
    <section className={`rival-challenge ${brief ? "brief" : ""}`}>
      <div className="speaker">
        <EmployeePortrait employee={{id: rival.founder}} />
        <div>
          <span className="eyebrow">NEXT LAUNCH · VS {company?.name.toUpperCase()}</span>
          <h2>{rival.goal}</h2>
        </div>
      </div>
      {!brief && <blockquote>“{rival.boast}” <small>— {rival.founder}</small></blockquote>}
      <small>Win up to 1.5 extra points of market share.</small>
    </section>
  );
}

export function Stars({ score }: {score: number}) {
  return <span className="stars" role="img" aria-label={`${score} out of 5 stars`}>
    {"★".repeat(score)}<span>{"★".repeat(5 - score)}</span>
  </span>;
}

export function RivalReply({ review }: { review: Reception }) {
  const rival = rivals[review.rival];
  return (
    <div className="speaker rival-reply">
      <EmployeePortrait employee={{id: rival.founder}} />
      <div>
        <strong>{rival.founder} · {review.won ? "Rival beaten" : "Target missed"}</strong>
        <small>{rival.goal} · {review.result}</small>
        <small>“{review.won ? rival.win : rival.loss}”</small>
      </div>
    </div>
  );
}

export function Reviews({ product, latest }: {product: ShippedProduct; latest: boolean}) {
  const [open, setOpen] = useState(latest);
  const respond = useGameStore(s => s.respondToReviews);
  const money = useGameStore(s => s.money);
  const review = product.reception;
  if (!review) return null;
  const patch = responseTerms(product, 'patch');
  const community = responseTerms(product, 'community');
  const answered = review.response && responseTerms(product, review.response);
  return (
    <div className="reviews">
      <button className="reviews-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Stars score={review.stars} />
        <span>+{review.shareGain.toFixed(2)} pts share</span>
        <strong>{open ? "Hide reviews −" : "Read reviews +"}</strong>
      </button>
      {open && (
        <>
          <div className="review-grid">
            {review.reviews.map(r => (
              <figure key={r.by}>
                <Stars score={r.stars} />
                <blockquote>“{r.text}”</blockquote>
                <figcaption>{r.by}</figcaption>
              </figure>
            ))}
          </div>
          <RivalReply review={review} />
          {answered ? (
            <p className="response-result">✓ {answered.label} · +${answered.income}/day{answered.rep ? ` · +${answered.rep} rep` : ""}</p>
          ) : !patch.income ? (
            <p className="response-result">This market is saturated. Expand your original product or try another category.</p>
          ) : (
            <>
              <h4>Choose one follow-up</h4>
              <div className="deal-counters">
                <button disabled={money < patch.cost} onClick={() => respond(product.id, "patch")}>
                  Ship a patch · $1,200<small>Recover lost users · +${patch.income}/day</small>
                </button>
                <button disabled={!community.income} onClick={() => respond(product.id, "community")}>
                  Host a user Q&amp;A · Free<small>{community.income ? `Build trust · +$${community.income}/day${community.rep ? " and +" + community.rep + " rep" : ""}` : "Audience exhausted"}</small>
                </button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export function OfferNotice() {
  const offer = useGameStore(s => s.funding.offer);
  const open = useGameStore(s => s.setMeetingOpen);
  if (!offer) return null;
  return (
    <Button className="offer-notice" icon="contract" onClick={() => open(true)}>
      Review ${offer.cash.toLocaleString()} offer
    </Button>
  );
}
