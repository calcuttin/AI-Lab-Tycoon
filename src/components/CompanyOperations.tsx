import { CompanyObjective } from './ExpansionOptions';
import { useState } from 'react';
import { useGameStore, calculateUpgradeBonuses, researcherAvailable, type GameState } from '../store/gameStore';
import { companyLayouts } from '../data/officeLayouts';
import { contributors } from '../data/contributors';
import { staffedProjects } from '../store/labSchedule';
import { rolloutTerms } from '../store/demand';
import { salesGoal, bridgeTerms, financeForecast, garageSubscriptions, leaseTerms } from '../store/operations';
import { Button, Modal } from './ui/Primitives';
import './operations.css';

const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

function garageAdvice(state: GameState, daily: number) {
  if (daily >= garageSubscriptions.daily) return null;
  const launched = new Set(state.shippedProducts.map(p => p.type));
  const newLines = state.projects.filter(p => !launched.has(p.type));
  if (newLines.length) {
    const active = staffedProjects(newLines, contributors(state))[0];
    const project = active ?? newLines[0];
    const percent = Math.floor(100 * project.progress / project.maxProgress);
    return active
      ? `${project.name} is ${percent}% complete. Finish it to start earning subscriptions from this line.`
      : `${project.name} is on hold at ${percent}%. Check staffing in Projects to resume work.`;
  }
  if (!launched.size) return 'Ship your first product to start earning subscriptions.';
  if (state.unlockedProjectTypes.some(type => !launched.has(type))) return 'Launch a different product line to reach more subscribers.';
  if (state.unlockedProjectTypes.length > 1) return 'Grow your existing subscriptions in Projects or unlock another product line in Research.';
  if (!researcherAvailable(state.employees, state.founder)) {
    return state.employees.some(e => e.role === 'researcher')
      ? 'Your researcher can work on Transformer Basics when they return from leave.'
      : 'Hire a researcher in Team to lead Transformer Basics.';
  }
  const study = state.researchNodes.find(n => n.id === 'transformer-basics');
  if (study?.progress) return 'Finish Transformer Basics to unlock new product lines.';
  if (study && state.money < study.cost) return `Take a client contract to cover the ${money(study.cost)} cost of Transformer Basics.`;
  return 'Start Transformer Basics in the Research lab to unlock new product lines.';
}

export function LeaseChecklist({ inline = false }: { inline?: boolean }) {
  const state = useGameStore();
  const terms = leaseTerms(state);
  if (!terms) return null;
  const { subscriptions, daily } = terms;
  const target = garageSubscriptions;
  return <section aria-label="Lease requirements" id={inline ? 'lease-progress' : undefined}
    className={inline ? 'lease-checks lease-checks--hq' : 'lease-checks'}>
    <h3>{inline ? 'Move requirements' : 'Ready to move?'}</h3>
    {terms.checks.map(c => {
      const met = c.actual >= c.target;
      const print = (n: number) => c.cash ? money(n) : n.toLocaleString();
      return <div key={c.label} className={met ? 'met' : ''}>
        <span>{met ? '✓' : '○'} {c.label}</span>
        <strong>{print(c.actual)} / {print(c.target)}</strong>
        {inline && <progress aria-label={c.label} max={c.target} value={Math.min(c.target, c.actual)} />}
      </div>;
    })}
    {!!state.debt && <p>Pay off {money(state.debt)} in outstanding bills before signing.</p>}
    {subscriptions && <p>
      <strong>{money(daily)}/day</strong> in subscriptions. Earn at least {money(target.daily)} on {target.days} of the last {target.window} days. {garageAdvice(state, daily)}
    </p>}
    {!inline && <p>Client work counts toward lifetime sales. {subscriptions && 'Only recurring payments count toward subscription days. '}Investor checks don’t count as sales.</p>}
  </section>;
}

function SalesGoal({ state, contracts, projects }: { state: GameState; contracts: () => void; projects: () => void }) {
  const sales = state.totalRevenueEver;
  const goal = salesGoal(state.office.size, sales);
  if (!goal) return null;
  const { target, from, market, step, count } = goal;
  const client = state.contracts.find(c => c.status === 'active');
  const expansion = !state.debt && state.shippedProducts.find(product => {
    const terms = rolloutTerms(product, state.daysPlayed, sales);
    return terms?.ready && terms.cost <= state.money && !financeForecast(state, terms.cost).shortfall;
  });
  return <div className="sales-goal">
    <span><strong>Sales goal {step}/{count} · {money(target)}</strong> · {money(target - sales)} left{market && ' to unlock ' + market}</span>
    <progress aria-label="Sales since last milestone" max={target - from} value={Math.max(0, sales - from)} />
    {expansion ? <button onClick={projects}>Expand {expansion.name} →</button>
      : <button onClick={contracts}>{client ? client.client + ' · ' + money(client.reward) + ' on delivery' : 'Find client work'} →</button>}
  </div>;
}

export function CashFlow({ contracts, projects, moved }: { contracts: () => void; projects?: () => void; moved: () => void }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState<'move'|'pay'|'borrow'>();
  const s = useGameStore();
  const { debt, money: cash, lastReport } = s;
  const f = financeForecast(s);
  const bridge = bridgeTerms(s);
  const lease = leaseTerms(s);
  const previous = companyLayouts(s.companyName)[s.office.level - 2];
  const capacity = previous && previous.baseCapacity + calculateUpgradeBonuses(s.office.installedUpgrades).capacity;
  function close() { setConfirm(undefined); setOpen(false); }
  return <>
    <div className={'cash-strip' + (debt || f.shortfall ? ' at-risk' : '')}>
      <span><strong>{money(f.daily)}/day</strong> in subscriptions</span>
      <span>{debt ? money(debt) + ' outstanding' : f.shortfall ? money(f.shortfall) + ' projected shortfall' : 'Next payroll'} · {f.days}d</span>
      {lease && <a href="#lease-progress" className="lease-link">
        Next office · {lease.eligible ? 'Ready to move' : `${lease.met}/${lease.checks.length} goals`} ↓
      </a>}
      <Button icon="chart" onClick={() => setOpen(true)}>Cash flow</Button>
      {projects && <SalesGoal state={s} contracts={contracts} projects={projects} />}
    </div>
    <CompanyObjective state={s} />
    {open && <Modal title="Cash flow" onClose={close}>
      <div className="modal-body cash-flow">
        <span className="eyebrow">30-DAY OUTLOOK</span>
        <h2>{money(f.net)} {f.net < 0 ? 'net burn' : 'operating surplus'}</h2>
        <p>Assumes today’s subscriptions, staffing and rent. Future launches and client payments are excluded.</p>
        <div className="bonus-list">
          <div><span>Recurring revenue</span><strong>{money(f.subscriptions)}</strong></div>
          <div><span>Monthly salaries</span><strong>{money(f.payroll)}</strong></div>
          <div><span>Rent</span><strong>{money(s.office.rent)}</strong></div>
          {!!f.renewals && <div><span>Scheduled budget renewals</span><strong>{money(f.renewals)}</strong></div>}
          <div><span>Cash in the bank</span><strong>{money(cash)}</strong></div>
          <div><span>Outstanding balance</span><strong>{money(debt)}</strong></div>
        </div>
        <p>Payroll and rent come due in {f.days} days. {f.shortfall ? money(f.shortfall) + ' still needed.' : 'Covered at the current rate.'} Missed bills reduce team morale by 12 and stay on the books. Half of daily trading receipts and challenge rewards pay down debt automatically.</p>
        {debt > 0 && <Button disabled={!cash} onClick={()=>{
          if(confirm!=='pay') return setConfirm('pay');
          s.repayDebt(); setConfirm(undefined);
        }}>{confirm==='pay'?'Confirm payment':'Pay down debt'} · {money(Math.min(debt,cash))}</Button>}
        <Button onClick={() => { close(); contracts(); }}>Find a client contract</Button>
        {bridge.available && <div>
          <h3>Emergency bridge</h3>
          <p>Available once per company. Receive {money(bridge.amount)} now and repay {money(bridge.due)}, including an 8% fee. No equity changes hands.</p>
          <Button onClick={()=>{
            if(confirm!=='borrow') return setConfirm('borrow');
            s.takeBridge(); setConfirm(undefined);
          }}>{confirm==='borrow'?'Confirm loan':'Borrow'} · {money(bridge.amount)}</Button>
        </div>}
        {previous && <div>
          <h3>Move back to {previous.name}</h3>
          <p>Save {money(s.office.rent-previous.baseRent)} per month. Keep your equipment. Moving back clears floor plans, finishes and desk reservations. Budget renewals stop. Department records stay on file. Your lease term restarts. No refund.</p>
          <Button disabled={s.employees.length>capacity} onClick={()=>{
            if(confirm!=='move') return setConfirm('move');
            if(s.downsize()){close();moved();}
          }}>{s.employees.length>capacity ? 'Limited to '+capacity+' staff' : confirm==='move'?'Confirm move and clear layouts':'Downsize office'}</Button>
        </div>}
        {lastReport && <details>
          <summary>Previous month · {money(lastReport.revenue-lastReport.expenses-(lastReport.departmentSpend ?? 0))} net</summary>
          <p>{lastReport.projectsCompleted} shipped · {money(lastReport.revenue)} earned · {money(lastReport.expenses)} payroll and rent{!!lastReport.departmentSpend && " · "+money(lastReport.departmentSpend)+" department budgets"}</p>
          {lastReport.events.map((event,index)=><p key={index}>{event}</p>)}
        </details>}
        <label><input type="checkbox" checked={s.quietReports} onChange={e=>s.setQuietReports(e.target.checked)}/> Only pause for monthly reports when a bill is missed</label>
      </div>
    </Modal>}
  </>;
}

export function PayrollWarning({ spend, salary = 0 }: { spend: number; salary?: number }) {
  const state = useGameStore();
  const { days, shortfall } = financeForecast(state, spend, salary);
  if (!shortfall || state.money < spend) return null;
  return <p className="payroll-warning" role="status">
    <strong>Payroll risk</strong> · This commitment leaves a projected {money(shortfall)} gap in {days} {days === 1 ? 'day' : 'days'}.
    Only current subscriptions count toward this estimate. Check Cash flow at HQ for options.
  </p>;
}
