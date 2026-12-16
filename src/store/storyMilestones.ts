import { officeName, type OfficeSizeId } from '../data/officeLayouts';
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

// Resolve the setting at display time, including recaps restored from an older save.
const teamDialogue: Record<OfficeSizeId, string> = {
  hacker_den: "I put the one-on-one schedule on the garage door. Please tell me nobody needs to open it.",
  house: "I booked the kitchen for reviews. We have until the kettle boils.",
  small: "I reserved ten slots in the coworking phone booth. Apparently the other startups use it too.",
  half: "I sent the seating chart to the other half of the floor. Their CEO would like a window seat.",
  medium: "We have a whole floor and everyone still wants to meet in the kitchen.",
  large: "Three floors, ten calendars. I’ve started doing one-on-ones in the elevator.",
  building: "I gave everyone a floor number. We still have two floors left for plants.",
  campus: "I put the one-on-ones on the shuttle route. Nobody has to find a meeting room.",
};

export function officeStory(story: StoryMilestone, size: OfficeSizeId, company: string): StoryMilestone {
  const place = officeName(size, company);
  switch (story.id) {
    case 'first-hire': return { ...story, description: `Your fourth hire has arrived at ${place}. Jared has a welcome committee of one.` };
    case 'five-employees': return { ...story, description: `Five employees at ${place}. Someone just scheduled your first all-hands.` };
    case 'first-research': return { ...story, description: `Your first research breakthrough at ${place}. The team saved the results in a folder called “final_for_real”.` };
    case 'ten-employees': return {
      ...story, description: `Ten employees at ${place}. Jared is booking a check-in with everyone.`,
      characterDialogue: { characterId: 'jared', text: teamDialogue[size] },
    };
    default: return story;
  }
}
