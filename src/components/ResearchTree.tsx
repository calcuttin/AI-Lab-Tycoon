import { AppliedLab } from './ExpansionOptions';
import ResearchTrial from './ResearchTrial';
import { calculateUpgradeBonuses, researchBoost, useGameStore } from '../store/gameStore';
import { labSchedule, researchCount } from '../store/labSchedule';
import { useWorkload } from '../hooks/useWorkload';
import { projectTypes } from '../data/projectTypes';
import type { View } from './GameScreen';
import { Badge, Button, PageHeader } from './ui/Primitives';

export default function ResearchTree({ navigate }: { navigate: (view: View) => void }) {
  const workload = useWorkload();
  const nodes = workload.researchNodes;
  const capacity = researchCount(workload);
  const money = useGameStore(s => s.money);
  const points = useGameStore(s => s.researchPoints);
  const bonus = useGameStore(s => calculateUpgradeBonuses(s.office.installedUpgrades ?? []).research);
  const paused = useGameStore(s => s.isPaused);
  const { assignments, labBonus } = labSchedule(workload, bonus);
  const lead = assignments.get('applied') ?? (workload.applied ? undefined :
    labSchedule(workload, bonus, 'applied').assignments.get('applied'));
  const funded = nodes.filter(n => !n.completed && n.progress > 0);
  const canStaff = funded.length < capacity;
  const complete = nodes.filter(n => n.completed);
  const nameOf = (id: string) => nodes.find(n => n.id === id)?.name ?? id;
  const priority = (node: typeof nodes[number]) =>
    node.completed ? 3 : !node.unlocked ? 2 : node.progress ? 0 : 1;

  return (
    <>
      <PageHeader eyebrow="Research lab" title="What can we build next?"
        description="Each researcher leads one study. Projects and client work split their time. Spend research points for extra progress, then let the team finish the study."
        action={<Button icon="projects" onClick={() => navigate('projects')}>Projects</Button>} />
      <div className="summary-strip">
        <span><strong>{points}</strong> research points</span>
        <span><strong>{assignments.size} / {capacity}</strong> researchers assigned</span>
        <span><strong>{complete.length} / {nodes.length}</strong> studies complete</span>
        <span><strong>+{Math.round(labBonus * 100)}%</strong> lab speed</span>
      </div>
      {capacity === 0 && complete.length < nodes.length ? (
        <div className="next-move">
          <div><span className="eyebrow">Lab on standby</span>
            <h2>Hire a researcher or wait for one to return from leave.</h2></div>
          <Button variant="primary" icon="team" onClick={() => navigate('employees')}>Go to team</Button>
        </div>
      ) : paused && assignments.size > 0 && (
        <div className="next-move">
          <div><span className="eyebrow">Simulation paused</span><h2>The lab is ready.</h2></div>
          <Button variant="primary" icon="play" onClick={() => useGameStore.getState().togglePause()}>Play simulation</Button>
        </div>
      )}
      {complete.length === nodes.length && <AppliedLab lead={lead?.person.name} rate={lead?.rate ?? 0} />}
      <div className="lab-grid">
        {[...nodes].sort((a, b) => priority(a) - priority(b)).map(node => {
          const active = funded.includes(node);
          const assignment = active ? assignments.get(node.id)
            : canStaff && node.unlocked && !node.completed
              ? labSchedule(workload, bonus, node.id).assignments.get(node.id) : undefined;
          const status = node.completed ? 'Complete' : !node.unlocked ? 'Locked' :
            active ? assignment ? 'In progress' : 'Waiting for researcher' : 'Available';
          const boost = researchBoost(node, points);
          const remaining = node.timeRequired - (node.progress || 1);
          const days = assignment ? Math.ceil(remaining / assignment.rate) : null;
          const next = nodes.filter(n => n.prerequisites.includes(node.id)).map(n => n.name);
          const products = projectTypes.filter(p => p.requiredTech.includes(node.id)).map(p => p.name);
          return (
            <article className="valley-card lab-study" key={node.id} aria-label={node.name}>
              <div><Badge tone={node.completed ? 'green' : active ? 'amber' : 'neutral'}>{status}</Badge></div>
              <h2>{node.name}</h2>
              <p>{node.description}</p>
              {next.length > 0 && <p><strong>Next studies</strong> · {next.join(', ')}</p>}
              {products.length > 0 && <p><strong>Used in</strong> · {products.join(', ')}</p>}
              <footer>
                {active && <progress aria-label={node.name} max={node.timeRequired} value={node.progress} />}
                {assignment && <p><strong>{assignment.person.name}</strong> · {Math.round(assignment.share * 100)}% of their time</p>}
                {!node.completed && <p>{!active && '$' + node.cost.toLocaleString() + ' · '}
                  {days !== null ? `~${days} ${days === 1 ? 'day' : 'days'} ${active ? node.trial?.remaining ? 'before trial bonus' : 'left' : 'after funding'}` :
                    active ? 'Progress saved. Work resumes automatically.' : node.timeRequired + ' work units'}</p>}
                {active && <ResearchTrial node={node} rate={assignment?.rate ?? 0} money={money}
                  hasContract={workload.contracts.some(c => c.status === 'active')} contracts={() => navigate('contracts')} />}
                {!node.unlocked ? <p>Requires {node.prerequisites.map(nameOf).join(', ')}</p> :
                  active ? boost > 0 && assignment && (
                    <Button onClick={() => useGameStore.getState().boostResearch(node.id)}>
                      Apply {boost} research {boost === 1 ? 'point' : 'points'}
                    </Button>
                  ) : !node.completed && (
                    <Button variant="primary" icon="research" disabled={!canStaff || money < node.cost}
                      onClick={() => useGameStore.getState().startResearch(node.id)}>
                      {!capacity ? 'Researcher needed' : !canStaff ? 'All researchers busy' :
                        money < node.cost ? 'Insufficient cash' : 'Start research'}
                    </Button>
                  )}
              </footer>
            </article>
          );
        })}
      </div>
    </>
  );
}
