import { useGameStore } from "../store/gameStore";
import { useTeamAssignment } from "../hooks/useTeamAssignment";
import Icon from "./ui/Icon";
import LaunchArt from "./LaunchArt";

export default function LaunchChecklist() {
  const hasTeam = useGameStore((s) => s.employees.length > 0);
  const project = useGameStore((s) => s.projects.find((p) => p.team.length) ?? s.projects[0]);
  const paused = useGameStore((s) => s.isPaused);
  const { getTeamImpact } = useTeamAssignment(project ?? null);
  const days = project && getTeamImpact(project).etaDays;
  const step = !hasTeam ? 0 : !days ? 1 : 2;
  return (
    <section className="inspector-card launch-checklist">
      <LaunchArt />
      <div>
        <span className="eyebrow">FIRST LAUNCH · +5 REP</span>
        <h2>From garage to market</h2>
        <ol>
          {["Hire a teammate", "Staff a project", "Ship your product"].map((label, i) => (
            <li key={label} aria-current={i === step ? "step" : undefined}>
              <span>{i < step ? <><Icon name="check" size={14} /><span className="sr-only">Complete</span></> : i+1}</span>
              {label}
            </li>
          ))}
        </ol>
        {project && days && (
          <>
            <div className="ui-progress"><div style={{width: `${100 * project.progress / project.maxProgress}%`}} /></div>
            <p>{paused ? "Paused · " : ""}{days} {days === 1 ? "day" : "days"} to launch at current pace</p>
          </>
        )}
      </div>
    </section>
  );
}
