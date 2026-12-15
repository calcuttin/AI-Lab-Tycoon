import { calculateUpgradeBonuses, researchBoost, researcherAvailable, useGameStore } from '../store/gameStore';
import { projectTypes } from '../data/projectTypes';
import type { View } from './GameScreen';
import { Badge, Button, PageHeader } from './ui/Primitives';

export default function ResearchTree({ navigate }: { navigate: (view: View) => void }) {
  const nodes = useGameStore(s => s.researchNodes);
  const staffed = useGameStore(s => researcherAvailable(s.employees));
  const money = useGameStore(s => s.money);
  const points = useGameStore(s => s.researchPoints);
  const bonus = useGameStore(s => calculateUpgradeBonuses(s.office.installedUpgrades ?? []).research);
  const paused = useGameStore(s => s.isPaused);
  const running = nodes.filter(n => !n.completed && n.progress > 0);
  const complete = nodes.filter(n => n.completed);
  const nameOf = (id: string) => nodes.find(n => n.id === id)?.name ?? id;
  const priority = (node: typeof nodes[number]) =>
    node.completed ? 3 : !node.unlocked ? 2 : node.progress ? 0 : 1;

  return (
    <>
      <PageHeader eyebrow="Research lab" title="What can we build next?"
        description="Each research point buys one day of work on a study. Your researchers handle the final day."
        action={<Button icon="projects" onClick={() => navigate('projects')}>Projects</Button>} />
      <div className="summary-strip">
        <span><strong>{points}</strong> research points</span>
        <span><strong>{running.length}</strong> in progress</span>
        <span><strong>{complete.length} / {nodes.length}</strong> complete</span>
        <span><strong>+{Math.round(bonus * 100)}%</strong> lab speed</span>
      </div>
      {!staffed && complete.length < nodes.length ? (
        <div className="next-move">
          <div><span className="eyebrow">Lab on standby</span>
            <h2>Hire a researcher or wait for one to return from leave.</h2></div>
          <Button variant="primary" icon="team" onClick={() => navigate('employees')}>Go to team</Button>
        </div>
      ) : paused && running.length > 0 && (
        <div className="next-move">
          <div><span className="eyebrow">Simulation paused</span><h2>The lab is ready.</h2></div>
          <Button variant="primary" icon="play" onClick={() => useGameStore.getState().togglePause()}>Play simulation</Button>
        </div>
      )}
      <div className="lab-grid">
        {[...nodes].sort((a, b) => priority(a) - priority(b)).map(node => {
          const active = running.includes(node);
          const status = node.completed ? 'Complete' : !node.unlocked ? 'Locked' :
            active ? staffed ? 'In progress' : 'Waiting for researcher' : 'Available';
          const boost = researchBoost(node, points);
          const days = Math.ceil((node.timeRequired - (node.progress || 1)) / (1 + bonus));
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
                {!node.completed && <p>{!active && '$' + node.cost.toLocaleString() + ' · '}
                  {days} {days === 1 ? 'day' : 'days'} {active ? 'left' : 'after funding'}</p>}
                {!node.unlocked ? <p>Requires {node.prerequisites.map(nameOf).join(', ')}</p> :
                  active ? boost > 0 && staffed && (
                    <Button onClick={() => useGameStore.getState().boostResearch(node.id)}>
                      Apply {boost} research {boost === 1 ? 'point' : 'points'}
                    </Button>
                  ) : !node.completed && (
                    <Button variant="primary" icon="research" disabled={!staffed || money < node.cost}
                      onClick={() => useGameStore.getState().startResearch(node.id)}>
                      {!staffed ? 'Researcher needed' : money < node.cost ? 'Insufficient cash' : 'Start research'}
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
