import { useGameStore } from "../store/gameStore";
import { useContributors } from "../hooks/useContributors";
import { useTeamAssignment } from "../hooks/useTeamAssignment";
import { staffedProjects } from "../store/labSchedule";
import Icon from "./ui/Icon";
import LaunchArt from "./LaunchArt";

export default function LaunchChecklist() {
  const roster = useContributors();
  const founder = useGameStore(s => s.founder);
  const projects = useGameStore(s => s.projects);
  const project = staffedProjects(projects, roster)[0] ?? projects[0];
  const paused = useGameStore((s) => s.isPaused);
  const { getTeamImpact } = useTeamAssignment(project ?? null);
  const days = project && getTeamImpact(project).etaDays;
  const step = !roster.length ? 0 : !days ? 1 : 2;
  return (
    <section className="inspector-card launch-checklist">
      <LaunchArt />
      <div>
        <span className="eyebrow">FIRST LAUNCH</span>
        <h2>From garage to market</h2>
        <ol>
          {[founder ? "Founder ready" : "Hire a teammate", "Staff a project", "Ship your product"].map((label, i) => (
            <li key={label} aria-current={i === step ? "step" : undefined}>
              <span>{i < step ? <><Icon name="check" size={14} /><span className="sr-only">Complete</span></> : i+1}</span>
              {label}
            </li>
          ))}
        </ol>
        {project && !days && <p>On hold until enough teammates are available.</p>}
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
