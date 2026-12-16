import { useContributors } from "../hooks/useContributors";
import { useState, useCallback, useMemo } from 'react';
import {
  calculateRoomBonuses,
  calculateUpgradeBonuses,
  computeCombinedBonuses,
  useGameStore,
} from '../store/gameStore';
import type { Project } from '../store/gameStore';
import { projectTypes } from '../data/projectTypes';
import { computeProjectDailyProgress } from '../store/projectProgress';
import { labSchedule, minimumStaff } from '../store/labSchedule';
import { useWorkload } from './useWorkload';

export interface TeamImpact {
  dailyProgress: number;
  qualityPerDay: number;
  morale: number;
  etaDays: number | null;
  expectedQuality: number;
  missing: number;
  allocation: ReadonlyMap<string, number>;
}

export function useTeamAssignment(project: Project | null) {
  const employees = useContributors();
  const workload = useWorkload();
  const { projects } = workload;
  const policy = useGameStore((state) => state.policy);
  const office = useGameStore((state) => state.office);
  const updateProject = useGameStore((state) => state.updateProject);

  const [isExpanded, setIsExpanded] = useState(false);

  const type = project ? projectTypes.find((t) => t.id === project.type) : null;
  const teamMembers = project
    ? employees.filter((e) => project.team.includes(e.id))
    : [];
  const availableEmployees = useMemo(() => project
    ? employees.filter(
        (e) =>
          !e.career?.leaveUntil && !project.team.includes(e.id) &&
          !projects.some((p) => p.id !== project.id && p.team.includes(e.id))
      )
    : [], [employees, project, projects]);

  const toggleExpand = useCallback(() => {
    setIsExpanded((prev) => !prev);
  }, []);

  const addToTeam = useCallback(
    (employeeId: string) => {
      if (!project || !type || !availableEmployees.some(e => e.id === employeeId) || teamMembers.length >= type.maxTeamSize) return;
      updateProject(project.id, { team: [...project.team, employeeId] });
    },
    [project, type, teamMembers.length, updateProject, availableEmployees]
  );

  const removeFromTeam = useCallback(
    (employeeId: string) => {
      if (!project) return;
      updateProject(project.id, {
        team: project.team.filter((id) => id !== employeeId),
      });
    },
    [project, updateProject]
  );

  const getTeamImpact = useCallback(
    (proj: Project): TeamImpact => {
      const team = employees.filter((e) => !e.career?.leaveUntil && proj.team.includes(e.id));
      const missing = Math.max(0, minimumStaff(proj) - team.length);
      const roomBonuses = calculateRoomBonuses(office.rooms);
      const slotBonuses = calculateUpgradeBonuses(office.installedUpgrades || []);
      const combinedBonuses = computeCombinedBonuses(roomBonuses, slotBonuses);
      const schedule = labSchedule({
        ...workload, projects: [...workload.projects.filter(p => p.id !== proj.id), proj],
      }, combinedBonuses.researchBonus);
      const progress = computeProjectDailyProgress(
        proj,
        team,
        policy,
        office.upgrades.computers,
        combinedBonuses,
        roomBonuses,
        schedule,
      );
      return {
        ...progress,
        missing,
        morale: team.reduce((sum, employee) => sum + employee.morale, 0) / Math.max(1, team.length),
        allocation: schedule.projectShares,
      };
    },
    [employees, office, policy, workload],
  );

  return {
    type,
    teamMembers,
    availableEmployees,
    isExpanded,
    toggleExpand,
    addToTeam,
    removeFromTeam,
    getTeamImpact,
  };
}
