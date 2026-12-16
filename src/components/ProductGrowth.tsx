import { useGameStore, type ShippedProduct } from '../store/gameStore';
import { markets, rolloutTerms } from '../store/demand';
import { Button } from './ui/Primitives';
import './operations.css';

const daysLeft = (days: number) => days + (days === 1 ? ' day left' : ' days left');

export default function ProductGrowth({ product }: { product: ShippedProduct }) {
  const day = useGameStore(s => s.daysPlayed);
  const cash = useGameStore(s => s.money);
  const debt = useGameStore(s => s.debt);
  const earned = useGameStore(s => s.totalRevenueEver);
  const terms = rolloutTerms(product, day, earned);
  const active = product.rollout;
  if (active && active.day + active.duration > day) {
    return <div className="rollout">
      <strong>{markets[active.level - 1]?.name} in progress</strong>
      <progress aria-label="Market rollout" value={day - active.day} max={active.duration} />
      <span>{daysLeft(active.day + active.duration - day)}</span>
    </div>;
  }
  if (!terms) return null;
  return <div className="rollout">
    <div>
      <strong>{terms.name}</strong>
      <p>{terms.additional.toLocaleString()} new subscribers · +${terms.income.toLocaleString()}/day at completion</p>
    </div>
    {terms.daysLeft ? <span>Building an audience · {daysLeft(terms.daysLeft)}</span>
      : terms.salesLeft ? <span>Earn ${terms.salesLeft.toLocaleString()} more in company sales and contracts</span>
      : debt ? <span>Settle outstanding bills first</span>
      : <div className="rollout-options">
          <Button disabled={cash < terms.cost} onClick={() => useGameStore.getState().rollOutProduct(product.id)}>
            {terms.duration} days · ${terms.cost.toLocaleString()}
          </Button>
          <Button disabled={cash < terms.expressCost} onClick={() => useGameStore.getState().rollOutProduct(product.id, true)}>
            Fast track · {terms.expressDays} days · ${terms.expressCost.toLocaleString()}
          </Button>
        </div>}
  </div>;
}
