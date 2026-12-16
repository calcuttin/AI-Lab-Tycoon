import type { ResearchNode } from './gameStore';

export const trials = {
  client: { name: 'Client pilot', days: 7, cost: 0 },
  compute: { name: 'Compute run', days: 10, cost: 24000 },
};
export type TrialKind = keyof typeof trials;
export type Trial = { at: number; kind: TrialKind; remaining: number };

function checkpoints(time: number) {
  return time >= 360 ? [10, 30, 50, 70, 90] : time >= 135 ? [20, 60] : [];
}

export function restoreTrial(node: ResearchNode, saved?: Trial) {
  if (!saved || node.completed || !checkpoints(node.timeRequired).includes(saved.at) ||
      node.progress * 100 < saved.at * node.timeRequired ||
      (saved.kind !== 'client' && saved.kind !== 'compute') ||
      !Number.isInteger(saved.remaining) || saved.remaining < 0 || saved.remaining > trials[saved.kind].days) return;
  return { at: saved.at, kind: saved.kind, remaining: saved.remaining };
}

export function trialBonus(node: ResearchNode, kind: TrialKind) {
  const scale = node.timeRequired >= 360 ? 2 : 1;
  return scale * (kind === 'client' ? 14 : 10);
}

// Offer only the latest checkpoint. A running pilot stays attached to its
// original checkpoint even when the player spends research points.
export function trialOffer(node: ResearchNode) {
  if (!node.unlocked || node.completed || node.trial?.remaining) return;
  return checkpoints(node.timeRequired).reverse().find(at =>
    at > (node.trial?.at ?? 0) && node.progress * 100 >= at * node.timeRequired);
}

export function trialTerms(node: ResearchNode, kind: TrialKind, rate: number) {
  if (!rate || node.completed || (kind !== 'client' && kind !== 'compute')) return;
  const at = kind === 'compute' && node.trial?.kind === 'client' && node.trial.remaining
    ? node.trial.at : trialOffer(node);
  const { cost, days } = trials[kind];
  if (!at || node.progress + rate * days >= node.timeRequired) return;
  return { cost, trial: { at, kind, remaining: days } };
}

export function studyDay(node: ResearchNode, rate: number, clientWorked: boolean) {
  let trial = node.trial;
  let progress = node.progress + rate;
  if (trial?.remaining && (trial.kind === 'compute' || clientWorked)) {
    trial = { ...trial, remaining: trial.remaining - 1 };
    if (!trial.remaining) progress += trialBonus(node, trial.kind);
  }
  progress = Math.min(node.timeRequired, Number(progress.toFixed(5)));
  const completed = progress >= node.timeRequired;
  return { ...node, progress, completed, trial: completed && trial?.remaining ? undefined : trial };
}
