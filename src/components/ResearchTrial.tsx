import { useGameStore, type ResearchNode } from '../store/gameStore';
import { trialBonus, trialOffer, trialTerms, trials, type TrialKind } from '../store/researchTrials';
import { Button } from './ui/Primitives';

type Props = { node: ResearchNode; rate: number; money: number; hasContract: boolean; contracts: () => void };

export default function ResearchTrial({ node, rate, money, hasContract, contracts }: Props) {
  const running = node.trial?.remaining ? node.trial : undefined;
  const at = running?.at ?? trialOffer(node);
  if (!at) return null;
  const pilot = trialTerms(node, 'client', rate);
  const compute = trialTerms(node, 'compute', rate);
  if (!running && !pilot && !compute) return null;
  const start = (kind: TrialKind) => useGameStore.getState().startTrial(node.id, kind);
  const waiting = running?.kind === 'client' && !hasContract;
  return (
    <section className="lab-trial" aria-label="Research trial">
      <strong>{at}% milestone · {running ? trials[running.kind].name : 'Optional trial'}</strong>
      {running ? <>
        <p>{running.remaining} {running.kind === 'client' ? 'client' : 'lab'} workdays left · +{trialBonus(node, running.kind)} study units on completion</p>
        {!rate && <p>Waiting for a researcher.</p>}
        {waiting && <Button onClick={contracts}>Resume with a contract →</Button>}
      </> : <p>Earn extra study progress while the lab works. A pilot also needs days worked on a client contract.</p>}
      {pilot && <Button onClick={() => start('client')}>
        Client pilot · {trials.client.days} days · Free · +{trialBonus(node, 'client')}
      </Button>}
      {compute && <>
        {running && <p>Switching to compute replaces the pilot and restarts the trial.</p>}
        <Button disabled={money < compute.cost} onClick={() => start('compute')}>
          {running ? 'Switch to compute' : 'Compute run'} · {trials.compute.days} days · ${compute.cost.toLocaleString('en-US')} · +{trialBonus(node, 'compute')}
        </Button>
      </>}
    </section>
  );
}
