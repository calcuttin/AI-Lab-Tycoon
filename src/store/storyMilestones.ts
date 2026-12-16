import { storyMilestones, type StoryMilestone } from '../data/characters';
import type { GameState } from './gameStore';

export function evaluateStoryTrigger(milestone: StoryMilestone, state: GameState): boolean {
  const { type, value } = milestone.triggerCondition;

  switch (type) {
    case 'money':
      return state.money >= value;
    case 'revenue':
      return state.totalRevenueEver >= value;
    case 'reputation':
      return state.reputation >= value;
    case 'employees':
      return state.employees.length >= value;
    case 'projects':
      return state.totalProjectsCompleted >= value;
    case 'research':
      return state.researchNodes.filter((node) => node.completed).length >= value;
    default:
      return false;
  }
}

export function findNextStoryMilestone(state: GameState): StoryMilestone | null {
  for (const milestone of storyMilestones) {
    if (state.triggeredStoryMilestones.includes(milestone.id)) continue;
    if (evaluateStoryTrigger(milestone, state)) return milestone;
  }
  return null;
}

export function restoreStory(id: unknown, additionalIds: unknown) {
  const primary = storyMilestones.find(m => m.id === id);
  if (!primary) return null;
  const additional = storyMilestones.filter(m =>
    m !== primary && Array.isArray(additionalIds) && additionalIds.includes(m.id));
  return { ...primary, additional };
}

// Resolve reward-triggered milestones before publishing a single store update.
// Older saves can have a launch open with its reputation milestone still pending.
export function collectStoryMilestones(state: GameState) {
  const next = { ...state, triggeredStoryMilestones: [...state.triggeredStoryMilestones] };
  const pending: StoryMilestone[] = [];
  let story = findNextStoryMilestone(next);
  if (!story) return null;
  while (story) {
    pending.push(story);
    next.triggeredStoryMilestones.push(story.id);
    next.money += story.reward?.money ?? 0;
    next.reputation += story.reward?.reputation ?? 0;
    story = findNextStoryMilestone(next);
  }
  const active = state.activeStoryMilestone;
  if (active) pending.unshift(active, ...active.additional ?? []);
  // Keep the launch review, sales and product stats at the top of the recap.
  const primary = pending.find(m => m.id === 'first-ship') ?? pending[0];
  return {
    money: next.money,
    reputation: next.reputation,
    triggeredStoryMilestones: next.triggeredStoryMilestones,
    activeStoryMilestone: { ...primary, additional: pending.filter(m => m.id !== primary.id) },
  };
}
