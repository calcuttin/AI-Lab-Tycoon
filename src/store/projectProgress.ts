import type { CombinedBonuses } from './bonuses';
import type { Employee, Project } from './gameStore';
import type { RoomEffects } from '../data/roomTypes';
import { effectiveBonus, minimumStaff } from './labSchedule';
import { projectTypes } from '../data/projectTypes';

export interface ProjectProgressPreview {
  dailyProgress: number;
  qualityPerDay: number;
  etaDays: number | null;
  expectedQuality: number;
}

type Workload = { projectShares: ReadonlyMap<string, number>; architecture: boolean };

const difficulty = { simple: 1, medium: 1.55, complex: 1.65, revolutionary: 1.9 };

export function computeProjectDailyProgress(
  project: Project,
  team: Employee[],
  policy: 'balanced' | 'crunch' | 'wellness',
  computerBonusLevel: number,
  combinedBonuses: CombinedBonuses,
  roomBonuses: RoomEffects,
  workload?: Workload,
): ProjectProgressPreview {
  const active = team.filter(e => !e.career?.leaveUntil);
  if (active.length < minimumStaff(project)) {
    return {
      dailyProgress: 0,
      qualityPerDay: 0,
      etaDays: null,
      expectedQuality: project.quality,
    };
  }

  const advanced = project.complexity === 'complex' || project.complexity === 'revolutionary';
  const output = active.map(e => {
    const { development, research, management, creativity } = e.skills;
    const ability = advanced
      ? development * .33 + research * .29 + management * .18 + creativity * .05
      : development * .45 + research * .1 + management * .2 + creativity * .1;
    const morale = (.6 + e.morale * .004) * (e.morale < 40 ? .85 : 1);
    return Math.max(.5, ability) * morale * (workload?.projectShares.get(e.id) ?? 1);
  }).sort((a, b) => b - a);

  // The strongest contributor sets the pace. A second pair of hands adds
  // half its output, the third a third, etc. A junior never dilutes a lead.
  const effort = output.reduce((sum, value, i) => sum + value / (i + 1), 0);
  const complementaryRoles = new Set(active.map(e => e.role)).size - 1;
  const synergy = 1 + .04 * complementaryRoles + (active.length > 1 ? roomBonuses.teamworkBonus ?? 0 : 0);
  const equipment = 1 + effectiveBonus(computerBonusLevel * .1 + combinedBonuses.productivityBonus);
  const research = advanced && workload?.architecture ? 1.15 : 1;
  const pace = policy === 'crunch' ? 1.2 : policy === 'wellness' ? .9 : 1;
  const dailyProgress = Number((effort * synergy * equipment * research * pace / difficulty[project.complexity]).toFixed(5));

  // Earn quality for real work completed, not elapsed days. Speed upgrades
  // and additional hires can no longer cost a project review stars.
  const best = (skill: keyof Employee['skills']) => Math.max(...active.map(e => e.skills[skill]));
  const craft = best('creativity') * .06 + best('research') * .045 + best('management') * .015 + .06 * complementaryRoles;
  const baseTime = projectTypes.find(t => t.id === project.type)?.baseTime ?? project.maxProgress;
  const qualityBudget = craft * Math.min(1.8, Math.sqrt(baseTime / 30)) *
    (policy === 'crunch' ? .9 : policy === 'wellness' ? 1.08 : 1);
  const qualityPerUnit = qualityBudget / Math.max(1, baseTime);
  const remaining = Math.max(0, project.maxProgress - project.progress);
  return {
    dailyProgress,
    qualityPerDay: qualityPerUnit * Math.min(dailyProgress, remaining),
    etaDays: dailyProgress > 0 ? Math.ceil(Number((remaining / dailyProgress).toFixed(8))) : null,
    expectedQuality: Math.min(10, project.quality + qualityPerUnit * remaining),
  };
}
