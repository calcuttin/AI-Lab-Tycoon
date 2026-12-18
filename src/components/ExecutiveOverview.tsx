import { useState } from 'react';
import { departmentFor, departmentIds, departmentNames, departmentUnlocked, type Department } from '../data/departments';
import { officeName, officeOrder } from '../data/officeLayouts';
import { departmentSite, officeSites } from '../data/officeSites';
import { operatingBonuses, useGameStore, type GameState } from '../store/gameStore';
import { canDirect, leadershipRaise, manageOrganization as previewAction, organizationReport, type OrgAction } from '../store/organization';
import { effectiveBonus } from '../store/labSchedule';
import { financeForecast, recurringIncome } from '../store/operations';
import { jobTitle } from '../store/employeeCare';
import EmployeePortrait from './EmployeePortrait';
import { PayrollWarning } from './CompanyOperations';
import { Badge, Button, Modal } from './ui/Primitives';
import './executive.css';

const money = (n: number) => '$' + n.toLocaleString('en-US');
type Report = ReturnType<typeof organizationReport>;
type Row = Report['rows'][number];

function FundingPreview({ state, row, report }: { state: GameState; row: Row; report: Report }) {
  const change = previewAction(state, { type:'fund', department:row.id });
  if (!change) return null;
  const funded = { ...state, ...change };
  const { shortfall, days } = financeForecast(funded);
  function effect() {
    if (row.metric === 'compute') return '+' + (organizationReport(funded).computeCapacity - report.computeCapacity) + ' compute units';
    if (row.metric === 'income') return '+' + money(recurringIncome(funded) - recurringIncome(state)) + ' per day from current subscriptions';
    const before = operatingBonuses(state);
    const after = operatingBonuses(funded);
    if (row.metric === 'morale') return '+' + (after.moraleBonus - before.moraleBonus).toFixed(2) + ' morale per day';
    const build = row.metric === 'build';
    const bonus = (b:typeof before) => effectiveBonus(build ? state.office.upgrades.computers * .1 + b.productivityBonus : b.researchBonus);
    const points = 100 * (bonus(after) - bonus(before));
    return '+' + (points > 0 && points < .01 ? '<0.01' : Number(points.toFixed(2))) + ' points to the ' + (build ? 'project' : 'lab') + ' speed bonus';
  }
  return <>
    <small className="org-quote">If funded today · {effect()} · {money(funded.money)} cash left</small>
    {!!shortfall && <small className="org-alert">Projected payroll gap of {money(shortfall)} in {days} {days === 1 ? 'day' : 'days'}.</small>}
  </>;
}

function DepartmentPanel({ row, report, visit }: {
  row: Row; report: Report; visit: (site: number) => void;
}) {
  const state = useGameStore();
  const { office, employees, manageOrganization, money: cash, debt } = state;
  const [candidate, setCandidate] = useState('');
  const [transfer, setTransfer] = useState('');
  const [notice, setNotice] = useState('');
  const site = departmentSite(office.size, row.id);
  const location = officeSites(office.size).find(s => s.id === site);
  const renewing = office.organization?.renewals?.includes(row.id) ?? false;
  const incoming = employees.find(e => e.id === transfer);
  const other = report.rows.find(r => r.leader?.id === transfer);
  const leads = row.members.filter(e => e.id !== row.leader?.id && canDirect(e));
  const lead = leads.find(e=>e.id===candidate);
  const appointment = lead ? leadershipRaise(office,lead.id) : 10;
  const promotion = row.leader && leadershipRaise(office,row.leader.id,true);
  const act = (action: OrgAction, message: string) => {
    if (!manageOrganization(action)) return setNotice('The team or budget changed. Check the current terms.');
    setNotice(message);
    setCandidate('');
    setTransfer('');
  };
  return <article className="org-detail">
    <header>
      <div><span className="eyebrow">{row.status}</span><h3>{row.name}</h3></div>
      {location && <Button icon="office" onClick={()=>visit(site)}>Visit {location.code}</Button>}
    </header>
    <div className="org-stats">
      <div>On duty<strong>{row.staffed} / {row.members.length}</strong></div>
      <div>Monthly payroll<strong>{money(row.salary)}</strong></div>
      <div>Growth budget<strong>{row.fundedDays ? row.fundedDays+' days left' : 'Unfunded'}</strong></div>
    </div>
    <p>{row.benefit}</p>
    {row.dependency && <small>Staff {row.dependency} to restore this team’s full bonus.</small>}
    {(row.id==='it' || row.status==='Compute limited') && <small>Compute demand · {report.computeUsed} of {report.computeCapacity} units. {report.computeUsed > report.computeCapacity ? 'Expand IT or upgrade servers to restore the full research bonus.' : 'Capacity covers current work.'}</small>}
    {row.canFund && <FundingPreview state={state} row={row} report={report}/>}
    <div className="org-actions">
      <Button variant="primary" disabled={!row.canFund} onClick={()=>act({type:'fund',department:row.id},'Budget paid for the next 30 days.')}>
        {row.fundedDays ? 'Budget active' : 'Fund 30 days · '+money(row.budget)}
      </Button>
      <Button aria-pressed={row.priority} disabled={!row.staffed && !row.priority}
        onClick={()=>act({type:'prioritize',department:row.id},row.priority ? 'Priority cleared.' : row.name+' is now the company priority.')}>
        {row.priority ? 'Clear priority' : 'Make priority'}
      </Button>
    </div>
    {!!row.fundedDays && <label className="org-renew">
      <input type="checkbox" checked={renewing} onChange={()=>act({type:'renew',department:row.id},
        renewing ? 'Renewal canceled. The paid period stays active.' : 'Automatic renewal on for this office.')}/>
      <span>Renew for {money(row.budget)} every 30 days
        <small>Stops when you move, the team is away or cash can’t cover payroll and rent.</small></span>
    </label>}
    {!row.staffed ? <small>Transfer an available teammate here to start operations.</small>
      : !row.fundedDays && (debt || cash < row.budget) ? <small>Clear debt and keep {money(row.budget)} available to fund this team.</small>
      : <small>One team can have priority. A leader or an active budget puts it to work.</small>}
    <div role="status" className="org-notice">{notice}</div>
    <section>
      <h4>Leadership</h4>
      {office.level < 5 ? <p>At Garden Loft you can appoint directors and delegate routine requests.</p> : <>
        {row.leader && <>
          <div className="org-leader">
            <EmployeePortrait employee={row.leader}/>
            <div><strong>{row.leader.name}</strong><small>{row.title}{row.leader.career?.leaveUntil ? ' · On leave' : ''}</small></div>
            <Button aria-pressed={row.delegated} disabled={!row.canDelegate && !row.delegated}
              onClick={()=>act({type:'delegate',department:row.id},row.delegated ? 'Requests return to your inbox.' : 'Routine requests delegated.')}>
              {row.delegated ? 'Take back requests' : 'Delegate requests'}
            </Button>
          </div>
          <small>Leads handle routine leave and in-house learning. You handle pay, promotions, disputes and resignations.</small>
          {row.canPromote && !!promotion && <PayrollWarning spend={0} salary={Math.round(row.leader.salary*promotion/100)}/>}
          {!row.executive && (row.canPromote ?
            <Button onClick={()=>act({type:'promote',department:row.id},row.leader?.name+' joined the executive team.')}>
              Promote to {row.executiveTitle} · {promotion ? "+"+promotion+"% salary" : "Retain salary"}
            </Button> : <small>{office.level < 6 ? 'Executive roles open at Skyline Floors.' : row.daysToPromotion ?
              'Executive review in '+row.daysToPromotion+' days.' : 'Executive promotion currently unavailable.'}</small>)}
        </>}
        <div className="org-actions">
          <select aria-label="Director candidate" value={candidate} onChange={e=>setCandidate(e.target.value)}>
            <option value="">{leads.length ? row.leader ? 'Replace director…' : 'Choose a director…' : 'No eligible candidates'}</option>
            {leads.map(e=><option value={e.id} key={e.id}>{e.name} · {jobTitle(e)} · Management {e.skills.management}</option>)}
          </select>
          <Button disabled={!row.canLead || !lead} onClick={()=>lead && act({type:'lead',department:row.id,employeeId:lead.id},lead.name+' now leads '+row.name+'.')}>
            Appoint · {appointment ? "+"+appointment+"% salary" : "Retain salary"}
          </Button>
        </div>
        {lead && <small>{lead.name} earns {money(lead.salary)}/month today. {row.leader ? row.leader.name+' will step down and keep their salary.' : 'Leadership raises are permanent.'}</small>}
        {lead && !!appointment && <PayrollWarning spend={0} salary={Math.round(lead.salary*appointment/100)}/>}
      </>}
    </section>
    <section>
      <h4>Team · {row.members.length}</h4>
      <div className="org-actions">
        <select aria-label="Transfer employee" value={transfer} onChange={e=>setTransfer(e.target.value)}>
          <option value="">Bring in a teammate…</option>
          {employees.filter(e=>departmentFor(e,office)!==row.id).map(e=>
            <option key={e.id} value={e.id}>{e.name} · {departmentNames[departmentFor(e,office)]} · {jobTitle(e)}</option>)}
        </select>
        <Button disabled={!incoming} onClick={()=>incoming && act({type:'assign',department:row.id,employeeId:incoming.id},incoming.name+' joined '+row.name+'.')}>
          Transfer
        </Button>
      </div>
      {other && <small className="org-alert">{incoming?.name} will leave the leadership post in {other.name} and retain their pay.</small>}
      {row.members.map(e=><div className="org-person" key={e.id}>
        <EmployeePortrait employee={e}/><span>{e.name}<small>{jobTitle(e)}{e.career?.leaveUntil ? ' · On leave' : ''}</small></span>
        <span>{e.id===row.leader?.id ? row.title : money(e.salary)+'/mo'}</span>
      </div>)}
    </section>
  </article>;
}

export function ExecutiveOverview({ open, toggle, visit }: {
  open: boolean; toggle: (open: boolean) => void; visit: (id: number) => void;
}) {
  const s = useGameStore();
  const report = organizationReport(s);
  const {rows, computeUsed, computeCapacity, priority} = report;
  const [selected, select] = useState<Department>();
  const row = rows.find(r=>r.id===selected) ?? rows.find(r=>r.id===priority) ?? rows[0];
  if (!row) return null;
  const title = s.office.level >= 6 ? 'Executive overview' : 'Departments';
  const summary = rows.filter(r=>r.members.length).length+' of '+rows.length+' teams staffed';
  const recurring = rows.filter(r=>s.office.organization?.renewals?.includes(r.id)).reduce((n,r)=>n+r.budget,0);
  const compute = rows.some(r=>r.id==='it');
  const next = officeOrder[s.office.level];
  const upcoming = next && departmentIds.filter(id=>departmentUnlocked(id,next) && !departmentUnlocked(id,s.office.size));
  return <section className="org-overview" aria-label="Company organization">
    <div><strong>{summary}</strong>
      {compute && <span className={computeUsed > computeCapacity ? 'org-alert' : ''}>Compute · {computeUsed}/{computeCapacity}</span>}
      {!!recurring && <span>Renewals · {money(recurring)} / 30 days</span>}
      <span>{priority ? 'Priority · '+departmentNames[priority] : 'Choose a company priority'}</span>
      {!!upcoming?.length && <span>At {officeName(next,s.companyName)} · {upcoming.map(id=>departmentNames[id]).join(', ')}</span>}
    </div>
    <Button icon="team" onClick={()=>toggle(true)}>{title}</Button>
    {open && <Modal title={title} onClose={()=>toggle(false)}>
      <div className="org-board">
        <nav aria-label="Department directory">
          <header><span className="eyebrow">Founder & CEO</span><strong>{s.founder?.name ?? s.companyName}</strong>
            <small>{s.employees.length} employees · {money(s.money)} cash</small></header>
          {rows.map(r=><button key={r.id} aria-pressed={row.id===r.id} onClick={()=>select(r.id)}>
            <div>{r.name} {r.priority && <Badge tone="green">Priority</Badge>}
              <small>{r.leader ? r.leader.name+' · '+(r.onDuty ? r.executive ? 'Executive' : 'Director' : 'Away') : r.status}</small></div><strong>{r.members.length}</strong>
          </button>)}
        </nav>
        <select className="org-switch" aria-label="Department" value={row.id} onChange={e=>select(e.target.value as Department)}>
          {rows.map(r=><option key={r.id} value={r.id}>{r.name} · {r.members.length}</option>)}
        </select>
        <DepartmentPanel key={row.id} row={row} report={report} visit={visit}/>
      </div>
    </Modal>}
  </section>;
}
