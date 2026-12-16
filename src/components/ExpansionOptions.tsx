import { useState } from 'react';
import { useGameStore, type GameState } from '../store/gameStore';
import { readyRollouts, rolloutQuote } from '../store/demand';
import { financeForecast } from '../store/operations';
import { nextIncome, objectiveFor, rewards, strategyProgress, studyCost, studyWork, type Route } from '../store/strategy';
import { showNotification } from '../systems/feedback';
import { Button } from './ui/Primitives';
import './operations.css';

const cash = (n: number) => '$' + n.toLocaleString('en-US');

export function BulkRollout() {
  const state = useGameStore();
  const [excluded, setExcluded] = useState<string[]>([]);
  const ready = readyRollouts(state.shippedProducts, state.daysPlayed, state.totalRevenueEver);
  if (ready.length < 2) return null;
  const items = ready.filter(({ product }) => !excluded.includes(product.id));
  const standard = rolloutQuote(items, false);
  const fast = rolloutQuote(items, true);
  function launch(express: boolean) {
    if (!state.rollOutProducts(items.map(i => i.product.id), express)) {
      showNotification('The selection changed. Review the current rollout costs.', 'warning');
      return;
    }
    setExcluded([]);
    showNotification(items.length + ' rollouts started · +' + cash(standard.income) + '/day at completion', 'success');
  }
  return <section className="expansion-box" aria-label="Batch rollouts">
    <div className="expansion-row">
      <div><span className="eyebrow">Market expansion</span>
        <h2>{items.length} of {ready.length} ready products selected</h2></div>
      <strong>+{cash(standard.income)}/day at completion</strong>
    </div>
    <details>
      <summary>Choose products and review markets</summary>
      <Button variant="ghost" onClick={() => setExcluded(items.length ? ready.map(i => i.product.id) : [])}>
        {items.length ? 'Clear selection' : 'Select all'}
      </Button>
      {ready.map(({ product, terms }) => <label key={product.id}>
        <input type="checkbox" checked={!excluded.includes(product.id)} onChange={e => setExcluded(e.target.checked
          ? excluded.filter(id => id !== product.id) : [...excluded, product.id])} />
        {product.name} · {terms.name} · {cash(terms.cost)} standard · {cash(terms.expressCost)} fast
      </label>)}
    </details>
    {state.debt ? <p>Settle outstanding bills before expanding.</p> : items.length > 0 && <div className="expansion-row">
      {[standard, fast].map((quote, i) => {
        const risk = financeForecast(state, quote.cost).shortfall;
        return <div key={i}>
          <Button disabled={state.money < quote.cost} onClick={() => launch(!!i)}>
            {i ? 'Fast track selected' : 'Expand selected'} · up to {quote.days} days · {cash(quote.cost)}
          </Button>
          {risk > 0 && <p className="loss">Projected payroll shortfall · {cash(risk)}</p>}
        </div>;
      })}
    </div>}
  </section>;
}

export function CompanyObjective({ state }: { state: GameState }) {
  const offer = objectiveFor(state);
  if (!offer) return null;
  const progress = strategyProgress(state);
  const payout = (route: Route) => {
    const reward = rewards[route];
    return (reward.points ? '+' + reward.points + ' research' : '+' + cash(reward.money)) + ' · +' + reward.rep + ' rep';
  };
  const option = (route: Route) => {
    return <Button onClick={() => state.setStrategy(offer.threshold, route)} key={route}>
      {offer[route].label} · {payout(route)}
    </Button>;
  };
  return <section className="expansion-box" aria-label="Company objective">
    <div className="expansion-row">
      <h2>{offer.name}</h2><span className="eyebrow">${offer.threshold}M · Optional objective</span>
    </div>
    {progress ? <>
      <div className="expansion-row"><strong>{progress.target.label} · {Math.min(progress.done, progress.target.amount)} / {progress.target.amount}</strong>
        <span>{payout(progress.route)} on daily settlement</span></div>
      <progress aria-label={progress.target.label} value={progress.done} max={progress.target.amount}/>
      <details><summary>Switch objective and reset progress</summary>
        {option(progress.route === 'lab' ? 'growth' : 'lab')}
      </details>
    </> : <>
      <p>Pick one path. Only new work counts. Rewards do not count toward sales.</p>
      <div className="expansion-row">{option('growth')}{option('lab')}</div>
    </>}
  </section>;
}

export function AppliedLab({ lead, rate }: { lead?: string; rate: number }) {
  const { shippedProducts, applied, researchPoints, startRefinement } = useGameStore();
  const [choice, setChoice] = useState('');
  const products = shippedProducts.slice().reverse();
  const product = products.find(p => p.id === (applied?.productId ?? choice)) ?? products[0];
  if (!product) return null;
  const days = applied && rate ? Math.ceil((studyWork - applied.progress) / rate) : 0;
  return <section className="expansion-box" aria-label="Applied research">
    <div className="expansion-row">
      <div><span className="eyebrow">Applied research</span><h2>{applied ? 'Refining ' + product.name : 'Improve a live product'}</h2></div>
      <strong>+{cash(nextIncome(product))}/day in base subscriptions</strong>
    </div>
    {applied ? <>
      <progress aria-label="Refinement progress" value={applied.progress} max={studyWork} />
      <p>{lead && rate ? lead + ' · ~' + days + (days === 1 ? ' day left' : ' days left') : 'Paused until a researcher returns.'}</p>
    </> : <>
      <p>Each refinement takes {studyWork} lab units. Improvements last permanently, with smaller gains on repeat work.</p>
      <div className="expansion-row">
        <select aria-label="Product to refine" value={product.id} onChange={e => setChoice(e.target.value)}>
          {products.map(p => <option key={p.id} value={p.id}>{p.name} · +{cash(nextIncome(p))}/day</option>)}
        </select>
        <Button variant="primary" disabled={!lead || researchPoints < studyCost} onClick={() => startRefinement(product.id)}>
          {!lead ? 'Researcher needed' : 'Start refinement · ' + studyCost + ' points'}
        </Button>
      </div>
    </>}
  </section>;
}
