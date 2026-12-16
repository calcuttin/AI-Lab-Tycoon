import { shiftLength } from '../data/contractCrew';
import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { contractStaffing, type Contract } from '../data/contracts';
import { Badge, Button, PageHeader } from './ui/Primitives';

function days(count: number) {
  return `${count} ${count === 1 ? 'day' : 'days'}`;
}

function Brief({ contract, busy }: { contract: Contract; busy: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const employees = useGameStore(s => s.employees);
  const projects = useGameStore(s => s.projects);
  const researchNodes = useGameStore(s => s.researchNodes);
  const applied = useGameStore(s => s.applied);
  const founder = useGameStore(s => s.founder);
  const day = useGameStore(s => s.daysPlayed);
  const shiftLeft = shiftLength - (contract.shiftDays ?? 0);
  const active = contract.status === 'active';
  const { requiredSkills: skills, reward, deadline, workRequired, progress, acceptedOnDay } = contract;
  const { days: estimate, gaps, assigned } = contractStaffing(contract, { employees, projects, researchNodes, founder, applied });
  const remaining = deadline - (day - (acceptedOnDay ?? day));
  const atRisk = estimate > remaining;
  const ready = !busy && !atRisk;
  const status = active ? atRisk ? 'At risk' : 'In progress' : contract.stream === 3 ? 'Freelance' : 'Team brief';
  return (
    <article className="valley-card lab-study" aria-label={contract.title}>
      <div className="flex justify-between items-center gap-2 flex-wrap">
        <Badge tone={active && atRisk ? 'amber' : active || ready ? 'green' : 'neutral'}>{status}</Badge>
        <strong>${reward.toLocaleString()}</strong>
      </div>
      <span className="eyebrow">{contract.client}</span>
      <h2>{contract.title}</h2>
      <p>{contract.description}</p>
      <p>{contract.stream === 3 ? 'A founder or one employee can take this job.' :
        `Staff skills · Dev ${skills.development} · Research ${skills.research} · Creativity ${skills.creativity}`}</p>
      <footer>
        {active && <>
          <p>Automatic rotation · {shiftLeft} {shiftLeft === 1 ? 'workday' : 'workdays'} until crew review</p>
          <progress aria-label="Work delivered" max={workRequired} value={progress} />
          <p>{Math.floor(progress * 100 / workRequired)}% delivered · {days(remaining)} left</p>
        </>}
        {!active && <p>Due in {days(deadline)} after signing.</p>}
        {gaps.length > 0 ? <p>{contract.stream === 3 ? 'Waiting for someone to be available.' :
          `You need ${gaps.join(' and ')} more from staff on duty.`}</p> :
          <>
            <p><strong>{days(estimate)}</strong> at the current pace · {assigned.slice(0, 3).map(e => e.name).join(', ')}{assigned.length > 3 && ` and ${assigned.length - 3} more`}</p>
            {atRisk && <p>Free up a teammate to finish on time.</p>}
          </>}
        {active ? atRisk && (
          <div className="flex flex-wrap gap-2">
            {confirm ? <>
              <Button variant="danger" onClick={() => useGameStore.getState().withdrawContract(contract.id)}>Withdraw without payment</Button>
              <Button onClick={() => setConfirm(false)}>Keep job</Button>
            </> : <Button onClick={() => setConfirm(true)}>Withdraw from job</Button>}
          </div>
        ) : (
          <Button icon="contract" variant={ready ? 'primary' : 'secondary'} disabled={!ready}
            onClick={() => useGameStore.getState().acceptContract(contract.id)}>
            {busy ? 'Finish current job first' : atRisk ? 'Needs staff' : 'Accept contract'}
          </Button>
        )}
      </footer>
    </article>
  );
}

export default function ContractsPanel({ onFounder }: { onFounder?: () => void }) {
  const unstaffed = useGameStore(s => !s.founder && !s.employees.length);
  const contracts = useGameStore(s => s.contracts);
  const completed = useGameStore(s => s.totalContractsCompleted);
  const paused = useGameStore(s => s.isPaused);
  const active = contracts.find(c => c.status === 'active');
  const offered = contracts.filter(c => c.status === 'available');
  const recent = contracts.filter(c => c.status === 'completed' || c.status === 'failed').reverse();

  return (
    <>
      <PageHeader eyebrow="Client work" title="Contracts"
        description="Sign one job at a time. Free teammates take the lead. If they split time with other work, delivery slows down. Each delivery brings a new brief. Unsigned offers rotate after three deliveries."
        action={paused && active && <Button icon="play" variant="primary" onClick={() => useGameStore.getState().togglePause()}>Play simulation</Button>} />
      <div className="summary-strip">
        <span><strong>{completed}</strong> delivered</span>
        <span><strong>{offered.length}</strong> available</span>
        {completed < 16 && <span>Larger contracts after <strong>{completed < 3 ? 3 : completed < 8 ? 8 : 16}</strong> deliveries</span>}
      </div>
      {unstaffed && (
        <div className="next-move">
          <div>
            <span className="eyebrow">No staff yet</span>
            <h2>Create a founder for free in Founder story to take freelance work.</h2>
          </div>
          {onFounder && <Button variant="primary" icon="team" onClick={onFounder}>Create founder</Button>}
        </div>
      )}
      {active && <Brief key={active.id} contract={active} busy />}
      <div className="lab-grid">
        {offered.map(contract => <Brief key={contract.id} contract={contract} busy={!!active} />)}
      </div>
      {recent.length > 0 && (
        <section className="valley-card mt-4">
          <h2>Recent work</h2>
          {recent.map(c => <p className="flex flex-wrap justify-between gap-2" key={c.id}>
            <span>{c.client}{c.closedOnDay !== undefined && ` · Day ${c.closedOnDay}`}</span>
            <span>{c.status === 'completed' ? `Paid $${c.reward.toLocaleString()}` : 'Closed without payment'}</span>
          </p>)}
        </section>
      )}
    </>
  );
}
