import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { exitTerms, type Funding } from '../store/investors';
import { auditFee, floats, goals, listingRevenue, milestones } from '../store/listing';
import { Button } from './ui/Primitives';
import './operations.css';
import './listing.css';

const dollars = (n: number) => n.toLocaleString('en-US', {style:'currency',currency:'USD',maximumFractionDigits:0});
// Never show a rounded 40.0% as a missed 40% promise.
const marginLabel = (margin: number) => (Math.floor(margin * 10) / 10).toFixed(1);
type Terms = ReturnType<typeof exitTerms>;

export function ListingPlan({ openMarket }: { openMarket?: () => void }) {
  const s = useGameStore();
  if (s.office.size !== 'campus' || s.funding.exit) return null;
  const t = exitTerms(s);
  if (!t.isPrivate) return null;
  const sales = s.totalRevenueEver;
  const target = t.next?.sales ?? listingRevenue;
  const touring = !!s.funding.roadshowEnds;
  const heading = touring ? t.remaining ? 'Roadshow · ' + t.remaining + ' days left' : 'Tour complete'
    : t.next ? t.next.title + ' at $' + target / 1e6 + 'M' : 'IPO roadshow';
  const { audit, analyst, pitch } = s.funding.brief ?? {};
  const choose = s.prepareIPO;
  return <section className="expansion-box listing-plan" aria-label="IPO preparation">
    <div className="expansion-row">
      <div><span className="eyebrow">Road to the opening bell</span><h2>{heading}</h2></div>
      {openMarket && <Button onClick={openMarket} variant={t.canList ? 'primary' : 'secondary'}>
        {touring ? t.remaining ? 'Review public float' : 'Review listing' : t.canList ? 'Review roadshow' : 'View IPO price'} →
      </Button>}
    </div>
    {!touring && <>
      <div className="expansion-row"><span>{dollars(sales)} in sales and contracts</span>
        <strong>{t.next ? dollars(target-sales) + ' to go' : 'Sales target met'}</strong></div>
      <progress aria-label="Lifetime sales toward IPO" max={listingRevenue} value={Math.min(sales,listingRevenue)}/>
      <div className="ipo-stages">{milestones.map(m=><span key={m.title} data-earned={sales>=m.sales}>
        {sales>=m.sales ? '✓ ' : ''}${m.sales/1e6}M · {m.title}
      </span>)}</div>
    </>}
    {t.needs.length > 0 && (!t.next || touring) && <p>Still needed · {t.needs.join(' · ')}</p>}
    {sales >= milestones[0].sales && <>
      <p>Current IPO premium · <strong>+{t.premium}% on operations</strong> · {dollars(t.premiumValue)}
        {!touring && ' · Decisions are optional and final. You can list without them.'}</p>
      {audit ? <p>{audit.kind==='external'?'Independent':'Internal'} audit · {t.auditLeft ? t.auditLeft+' days left' : 'Books verified · +2%'}</p>
        : !touring && <div className="ipo-question">
          <b>“Can we reconcile every sale before the bell?”</b>
          <p>Your controller can check the books in 60 days. Outside auditors can sign today. Either earns 2% when complete.</p>
          <div className="expansion-row">
            <Button onClick={()=>choose('internal')}>Use our finance team · Free</Button>
            <Button disabled={s.money<auditFee || !!s.debt} onClick={()=>choose('external')}>Hire auditors · {dollars(auditFee)}</Button>
          </div>
        </div>}
      {analyst ? <p>Analyst target · {Math.min(t.progress,t.target)}/{t.target} {analyst.kind==='clients'?'new contracts delivered':'new refinements'} {t.progress>=t.target && '· +3%'}</p>
        : !touring && sales>=milestones[1].sales && <div className="ipo-question">
          <b>“What keeps your customers coming back?”</b>
          <p>Analysts want evidence of repeat business or a stronger product. Show them new work before listing for 3%.</p>
          <div className="expansion-row">
            <Button onClick={()=>choose('clients')}>Deliver {goals.clients} contracts</Button>
            <Button onClick={()=>choose('research')}>Finish {goals.research} refinements</Button>
          </div>
        </div>}
      {pitch ? <p>Investor pitch · {pitch.kind==='margin'? marginLabel(t.margin)+'% operating margin / '+goals.margin+'%' : dollars(t.growth)+'/day growth / '+dollars(goals.growth)} {t.delivered && '· +3%'}</p>
        : !touring && sales>=milestones[2].sales && <div className="ipo-question">
          <b>“Will you protect margins or grow subscriptions?”</b>
          <p>Meet your promise on listing day for 3%. Your operating margin is {marginLabel(t.margin)}% today. For growth, ship a product or refine a newer release.</p>
          <div className="expansion-row">
            <Button onClick={()=>choose('margin')}>Hold a {goals.margin}% margin · +3%</Button>
            <Button onClick={()=>choose('growth')}>Add {dollars(goals.growth)}/day in base sales · +3%</Button>
          </div>
        </div>}
    </>}
  </section>;
}

export function OfferPrice({ terms: t, funding, debt }: { terms: Terms; funding: Funding; debt: number }) {
  const setFloat = useGameStore(s=>s.setFloat);
  const [expanded, setExpanded] = useState(false);
  return <div className="ipo-price">
    <button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>How the price is set <span>{expanded?'−':'+'}</span></button>
    {expanded && <>
      <p>Two years of base subscriptions plus 1.5 years of operating profit after salaries and rent. Operating value has a $500,000 floor.</p>
      {[
        ['Annual base subscriptions', t.annualSales], ['Annual operating profit', t.annualProfit],
        ['Operating value', t.operations], ['Preparation bonus', t.premiumValue], ['Cash less debt', t.reserves-debt],
        ['Before the offer', t.preMoney], ['New capital', t.cash], ['At listing', t.value],
      ].map(([label,n])=><div key={label} className="round-row"><span>{label}</span><b>{dollars(Number(n))}</b></div>)}
    </>}
    {funding.roadshowEnds && <>
      <p>Investors want more shares. A larger float raises more cash and reduces your ownership. You can revise it until listing.</p>
      <div role="group" aria-label="Public float" className="ipo-float">
        {floats.map(n=><Button key={n} aria-pressed={t.equity===n} onClick={()=>setFloat(n)}>{n}%</Button>)}
      </div>
      <p><strong>{dollars(t.cash)}</strong> new capital · {t.retained.toFixed(1)}% retained</p>
    </>}
  </div>;
}
