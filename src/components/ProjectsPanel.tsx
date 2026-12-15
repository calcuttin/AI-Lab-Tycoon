import { founderId } from "../data/contributors";
import { useContributors } from "../hooks/useContributors";
import { launchIncome } from "../store/valley";
import { OfferNotice, Reviews, RivalChallenge } from "./ValleyNews";
import { useState } from "react";
import type { View } from "./GameScreen";
import { useGameStore, type Project } from "../store/gameStore";
import ProjectPlanner from "./ProjectPlanner";
import { useTeamAssignment } from "../hooks/useTeamAssignment";
import { Button, Badge, PageHeader } from "./ui/Primitives";
import Icon from "./ui/Icon";

function ProjectCard({ project }: { project: Project }) {
  const {
    type,
    teamMembers,
    availableEmployees,
    isExpanded,
    toggleExpand,
    addToTeam,
    removeFromTeam,
    getTeamImpact,
  } = useTeamAssignment(project);
  const progress = Math.min(
    100,
    Math.max(0, Math.floor((project.progress / project.maxProgress) * 100)),
  );
  const impact = getTeamImpact(project);
  const onLeave = teamMembers.length > 0 && teamMembers.every(e => e.career?.leaveUntil);
  return (
    <article className="project-card">
      <div className="project-card-heading">
        <span className="object-icon">
          <Icon name="chip" size={24} />
        </span>
        <Badge tone={teamMembers.length ? "green" : "amber"}>
          {onLeave ? "ON LEAVE" : teamMembers.length ? "IN DEVELOPMENT" : "NEEDS A TEAM"}
        </Badge>
      </div>
      <h3>{project.name}</h3>
      <p>{type?.description}</p>
      <div className="project-progress-label">
        <span>Development progress</span>
        <strong>{progress}%</strong>
      </div>
      <div
        className="ui-progress"
        role="progressbar"
        aria-label={`${project.name} progress`}
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div style={{ width: `${progress}%` }} />
      </div>
      <div className="project-stats">
        <div>
          <small>TIME TO LAUNCH</small>
          <strong>
            {onLeave ? "On hold" : impact.etaDays === null ? "Unassigned" : `${impact.etaDays} ${impact.etaDays === 1 ? "day" : "days"}`}
          </strong>
        </div>
        <div>
          <small>QUALITY</small>
          <strong>{project.quality.toFixed(1)} / 10</strong>
        </div>
        <div>
          <small>TEAM MORALE</small>
          <strong>{onLeave ? "—" : Math.round(impact.morale) + "%"}</strong>
        </div>
      </div>
      <div className="section-title">
        <span className="eyebrow">THE PEOPLE DOING THE WORK</span>
        <Badge>
          {teamMembers.length} / {type?.maxTeamSize ?? 3}
        </Badge>
      </div>
      <div className="team-chips">
        {teamMembers.map((e) => (
          <button
            className="team-chip"
            key={e.id}
            title={`Remove ${e.name} from project`}
            aria-label={`Remove ${e.name} from project`}
            onClick={() => removeFromTeam(e.id)}
          >
            {e.name}{e.id === founderId && " · Founder"}{e.career?.leaveUntil && " · Back day " + (e.career.leaveUntil + 1)}
            <Icon name="close" size={11} />
          </button>
        ))}
        {!teamMembers.length && (
          <span className="muted">
            The pitch deck cannot code. Assign someone.
          </span>
        )}
      </div>
      <Button icon="team" onClick={toggleExpand} aria-expanded={isExpanded}>
        {isExpanded ? "Done assigning" : "Assign team"}
      </Button>
      {isExpanded && (
        <div className="team-chips">
          {availableEmployees.map((e) => (
            <button
              className="team-chip"
              key={e.id}
              disabled={teamMembers.length >= (type?.maxTeamSize ?? 3)}
              onClick={() => addToTeam(e.id)}
            >
              <Icon name="plus" size={12} />
              {e.name}{e.id === founderId && " · Founder"}
            </button>
          ))}
          {!availableEmployees.length && (
            <p className="muted">
              No one is available. Hire someone or move a teammate from another
              project.
            </p>
          )}
        </div>
      )}
    </article>
  );
}
export default function ProjectsPanel({ navigate }: { navigate?: (view: View) => void }) {
  const projects = useGameStore((s) => s.projects);
  const employees = useContributors();
  const shipped = useGameStore((s) => s.totalProjectsCompleted);
  const products = useGameStore((s) => s.shippedProducts);
  const paused = useGameStore((s) => s.isPaused);
  const [open, setOpen] = useState(false);
  const available = employees.filter(
    (e) => !e.career?.leaveUntil && !projects.some((p) => p.team.includes(e.id)),
  );
  return (
    <>
      <PageHeader
        eyebrow="THE PRODUCT, ALLEGEDLY"
        title="Less pitching. More shipping."
        description="Turn your world-changing vision into something with a release date."
        action={
          <Button variant="primary" icon="plus" onClick={() => setOpen(true)}>
            New project
          </Button>
        }
      />
      <div className="summary-strip">
        <span>
          <strong>{projects.length}</strong> in development
        </span>
        <span>
          <strong>{available.length}</strong> {available.length === 1 ? "person" : "people"} available
        </span>
        <span>
          <strong>{shipped}</strong> {shipped === 1 ? "product" : "products"} shipped
        </span>
      </div>
      {paused && projects.some((p) => p.team.length > 0) && (
        <div className="next-move">
          <div><span className="eyebrow">SIMULATION PAUSED</span><h2>Your team is ready to build.</h2></div>
          <Button variant="primary" icon="play" onClick={() => useGameStore.getState().togglePause()}>Play simulation</Button>
        </div>
      )}
      <div className="project-rival">
        <RivalChallenge brief />
        <OfferNotice />
      </div>
      {projects.length ? (
        <div className="project-grid">
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      ) : products.length ? null : (
        <div className="empty-state">
          <span className="object-icon">
            <Icon name="projects" size={26} />
          </span>
          <h2>Your next unicorn starts here.</h2>
          <p>
            {employees.length
              ? "The team is ready. Pick a product, assign the people, and see if the world actually needs another chatbot."
              : "First, hire your founding team from the Team tab. Then pick a product and put those equity promises to work."}
          </p>
          {employees.length ? (
            <Button icon="plus" variant="primary" onClick={() => setOpen(true)}>
              {shipped ? "Plan another project" : "Plan your first project"}
            </Button>
          ) : (
            <Button icon="team" variant="primary" onClick={() => navigate?.("employees")}>Hire a teammate</Button>
          )}
        </div>
      )}
      {products.length > 0 && (
        <section className="product-shelf">
          <h2>Live products</h2>
          {products.slice().reverse().map((product) => (
            <div className="release-card" key={product.id}>
            <article>
              <Icon name="chip" size={24} />
              <div><h3>{product.name}</h3>
                <small>Launched {new Date(product.unlockedAt).toLocaleDateString("en-US")}
                  {product.quality != null && ` · ${product.quality.toFixed(1)}/10 quality`}
                  {product.launchRevenue != null && ` · $${product.launchRevenue.toLocaleString()} at launch`}
                </small>
              </div>
              <strong>+${launchIncome(product).toLocaleString()}/day <small>base revenue</small></strong>
            </article>
            <Reviews product={product} latest={product === products[products.length - 1]} />
            </div>
          ))}
        </section>
      )}
      {open && <ProjectPlanner onClose={() => setOpen(false)} />}
    </>
  );
}
