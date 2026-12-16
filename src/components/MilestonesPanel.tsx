import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { prestigePreview, previousRunLabel } from '../store/investors';
import { Button, Modal } from './ui/Primitives';
import { launchIncome } from '../store/valley';
import { recurringIncome } from '../store/operations';
import { useGameStore } from '../store/gameStore';
import { companyPhases } from '../data/milestones';
import type { Challenge, ChallengeGoalType } from '../data/challenges';

function formatProgress(goalType: ChallengeGoalType | undefined, value: number): string {
  if (goalType === 'earn_money') return `$${Number(value).toLocaleString()}`;
  if (goalType === 'reach_morale') return `${Math.floor(Number(value))}%`;
  return String(Math.floor(Number(value)));
}

function ChallengeCard({ challenge, progress, daysLeft }: {
  challenge: Challenge;
  progress: Partial<Record<ChallengeGoalType, number>>;
  daysLeft: number;
}) {
  const { title, icon, goalType, target, description, rewardMoney, rewardReputation, rewardLegacy } = challenge;
  const value = progress[goalType] ?? 0;
  const ready = value >= target;
  const weekly = challenge.type === 'weekly';
  const payout = daysLeft === 1 ? 'at the end of the day' : `in ${daysLeft} days`;
  return (
    <article className="valley-card lab-study" aria-label={title}>
      <span className="eyebrow">{weekly ? 'Weekly' : 'Daily'} challenge · {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left</span>
      <h2>{icon} {title}</h2>
      <p>{description}</p>
      <footer>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p>{formatProgress(goalType, value)} / {formatProgress(goalType, target)}</p>
          <p><strong>+${rewardMoney.toLocaleString()}</strong>
            {rewardReputation > 0 && ` · +${rewardReputation} rep`}
            {rewardLegacy != null && ` · +${rewardLegacy} Legacy`}</p>
        </div>
        <progress aria-label={title} max={target} value={Math.min(value, target)} />
        <p>{ready ? 'Goal reached. ' : ''}Earn your reward {payout}.</p>
      </footer>
    </article>
  );
}

export default function MilestonesPanel() {
  const revenue = useGameStore((state) => state.totalRevenueEver);
  const reputation = useGameStore((state) => state.reputation);
  const employees = useGameStore((state) => state.employees);
  const totalProjectsCompleted = useGameStore((state) => state.totalProjectsCompleted);
  const researchNodes = useGameStore((state) => state.researchNodes);
  const companyPhase = useGameStore((state) => state.companyPhase);
  const dailyChallenge = useGameStore((state) => state.dailyChallenge);
  const weeklyChallenge = useGameStore((state) => state.weeklyChallenge);
  const dailyChallengeProgress = useGameStore((state) => state.dailyChallengeProgress);
  const weeklyChallengeProgress = useGameStore((state) => state.weeklyChallengeProgress);
  const shippedProducts = useGameStore((state) => state.shippedProducts);
  const dailyIncome = useGameStore(recurringIncome);
  const prestigeLevel = useGameStore((state) => state.prestigeLevel);
  const legacyPoints = useGameStore((state) => state.legacyPoints);
  const nextRun = useGameStore(useShallow(prestigePreview));
  const [backup, setBackup] = useState(previousRunLabel);
  const [dialog, setDialog] = useState<'prestige' | 'restore' | null>(null);
  const close = () => setDialog(null);
  const confirm = () => {
    const state = useGameStore.getState();
    const done = dialog === 'restore' ? state.restorePreviousRun() : state.prestigeReset();
    if (done) setBackup(previousRunLabel());
    close();
  };

  const safePhaseId = companyPhase && companyPhases.some((p) => p.id === companyPhase) ? companyPhase : 'startup';
  const phaseIndex = Math.max(0, companyPhases.findIndex((p) => p.id === safePhaseId));
  const currentPhase = companyPhases[phaseIndex] ?? companyPhases[0];
  const nextPhase = phaseIndex >= 0 && phaseIndex < companyPhases.length - 1 ? companyPhases[phaseIndex + 1] : null;
  const completedResearch = Array.isArray(researchNodes) ? researchNodes.filter((n) => n?.completed).length : 0;
  const req = nextPhase?.requirement ?? {};

  const goals = [
    { label: 'Lifetime sales & contracts', now: revenue, target: req.revenue, prefix: '$' },
    { label: 'Reputation', now: reputation, target: req.reputation },
    { label: 'Employees', now: employees.length, target: req.employees },
    { label: 'Launches', now: totalProjectsCompleted, target: req.projectsCompleted },
    { label: 'Studies', now: completedResearch, target: req.researchCompleted },
  ];

  const weekRemaining = useGameStore(s => 7 - s.daysPlayed % 7);

  return (
    <div className="space-y-4">
      <section className="valley-card">
        <span className="eyebrow">MILESTONES · COMPANY PHASE</span>
        <h2>{currentPhase.icon} {currentPhase.name}</h2>
        <p>{currentPhase.description}</p>
        {nextPhase && (
          <div style={{ fontSize: 13 }}>
            <strong style={{ color: '#b2a2cf' }}>Next · {nextPhase.name}</strong>
            <dl className="space-y-1 mt-2">
              {goals.map(({ label, now, target, prefix = '' }) => target != null && (
                <div key={label} className="flex justify-between gap-2 flex-wrap"
                  style={{ color: now >= target ? '#a5c992' : '#d3dacf' }}>
                  <dt>{label}</dt>
                  <dd>{now >= target && '✓ '}{prefix}{now.toLocaleString()} / {prefix}{target.toLocaleString()}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </section>

      <section className="lab-grid" aria-label="Challenges">
        {dailyChallenge && <ChallengeCard challenge={dailyChallenge} progress={dailyChallengeProgress} daysLeft={1} />}
        {weeklyChallenge && <ChallengeCard challenge={weeklyChallenge} progress={weeklyChallengeProgress} daysLeft={weekRemaining} />}
        {!dailyChallenge && !weeklyChallenge && <p>Start a project or sign a contract to get new challenges.</p>}
      </section>

      <section className="valley-card">
        <span className="eyebrow">SUBSCRIPTIONS</span>
        <h2>${dailyIncome.toLocaleString()}/day</h2>
        {shippedProducts.length ? (
          <details>
            <summary className="cursor-pointer text-sm">View {shippedProducts.length} {shippedProducts.length === 1 ? 'release' : 'releases'}</summary>
            <p>Product amounts show base revenue. The daily total includes your company phase bonus.</p>
            <ul className="space-y-2 text-sm">
              {shippedProducts.map(p => (
                <li key={p.id} className="flex flex-wrap justify-between gap-2">
                  <span>{p.name}</span>
                  <strong style={{ color: 'var(--accent)' }}>${launchIncome(p).toLocaleString()}/day</strong>
                </li>
              ))}
            </ul>
          </details>
        ) : <p>Ship your first product to start earning subscription revenue.</p>}
      </section>

      <section className="valley-card funding-desk">
        <span className="eyebrow">PRESTIGE &amp; LEGACY</span>
        <h2>Level {prestigeLevel} · {legacyPoints.toLocaleString()} Legacy</h2>
        <p>Next run · +{nextRun.gain.toLocaleString()} Legacy, including {nextRun.stakeBonus.toLocaleString()} from your ownership.
          Each Legacy point adds $20 in starting cash up to $25,000. Each Prestige level adds $10,000 up to $50,000.</p>
        <strong>New Game+ starts with ${nextRun.cash.toLocaleString()}</strong>
        {nextRun.reason && <p>{nextRun.reason}</p>}
        <div className="flex gap-2 flex-wrap mt-3">
          <Button variant="primary" disabled={!!nextRun.reason} onClick={() => setDialog('prestige')}>Start New Game+</Button>
          {backup && <Button onClick={() => setDialog('restore')}>Restore previous run</Button>}
        </div>
        {dialog && (
          <Modal title={dialog === 'restore' ? 'Switch runs?' : 'Start New Game+?'} onClose={close}>
            <div className="modal-body">
              {dialog === 'restore' ? (
                <p>Restore {backup}. Your current company goes into the recovery slot so you can switch back.</p>
              ) : (
                <>
                  <p>Return to the garage with ${nextRun.cash.toLocaleString()}. Keep your founder profile, company name, achievements
                    and {nextRun.legacy.toLocaleString()} Legacy. Your team, story, funding, products and research start over.</p>
                  <p>This company goes into the recovery slot.
                    {backup && ` It will replace ${backup}.`}</p>
                </>
              )}
              <div className="modal-actions">
                <Button onClick={close}>Keep playing</Button>
                <Button variant="primary" onClick={confirm}>{dialog === 'restore' ? 'Switch runs' : 'Confirm New Game+'}</Button>
              </div>
            </div>
          </Modal>
        )}
      </section>
    </div>
  );
}
