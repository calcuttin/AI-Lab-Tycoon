import { BulkRollout } from './ExpansionOptions';
import { founderId } from "../data/contributors";
import { useContributors } from "../hooks/useContributors";
import { launchIncome } from "../store/valley";
import { OfferNotice, Reviews, RivalChallenge } from "./ValleyNews";
import { useState } from "react";
import type { View } from "./GameScreen";
import { useGameStore, type Project } from "../store/gameStore";
import ProjectPlanner from "./ProjectPlanner";
import ProductGrowth from "./ProductGrowth";
import { useTeamAssignment } from "../hooks/useTeamAssignment";
import { Button, Badge, PageHeader } from "./ui/Primitives";
import Icon from "./ui/Icon";
import { minimumStaff, staffedProjects } from "../store/labSchedule";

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
        <Badge tone={!impact.missing ? "green" : "amber"}>
          {onLeave ? "ON LEAVE" : impact.missing ? "NEEDS STAFF" : "IN DEVELOPMENT"}
        </Badge>
      </div>
      <h3>{project.name}</h3>
      <p>{type?.description}</p>
      {impact.missing > 0 ? (
        <p role="status">Work is on hold. This project needs {minimumStaff(project)} active {minimumStaff(project) === 1 ? 'person' : 'people'}.
          {teamMembers.some(e => e.career?.leaveUntil)
            ? ' Wait for a return or assign cover.' : ` Assign ${impact.missing} more to resume.`}</p>
      ) : <p>{impact.dailyProgress.toFixed(2)} work units/day · {impact.expectedQuality.toFixed(1)} estimated quality at launch</p>}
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
            {impact.etaDays === null ? "On hold" : `${impact.etaDays} ${impact.etaDays === 1 ? "day" : "days"}`}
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
            {(impact.allocation.get(e.id) ?? 1) < 1 && ` · ${Math.round(100 * (impact.allocation.get(e.id) ?? 1))}% assigned`}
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
  const active = staffedProjects(projects, employees);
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
          <strong>{active.length}</strong> in development
        </span>
        {active.length < projects.length && <span><strong>{projects.length - active.length}</strong> on hold</span>}
        <span>
          <strong>{available.length}</strong> can join a project
        </span>
        <span>
          <strong>{shipped}</strong> {shipped === 1 ? "product" : "products"} shipped
        </span>
      </div>
      {paused && active.length > 0 && (
        <div className="next-move">
          <div><span className="eyebrow">SIMULATION PAUSED</span><h2>Your team is ready to build.</h2></div>
          <Button variant="primary" icon="play" onClick={() => useGameStore.getState().togglePause()}>Play simulation</Button>
        </div>
      )}
      <BulkRollout />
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
                  {!!product.refinements && ` · ${product.refinements} lab improvement${product.refinements === 1 ? "" : "s"}`}
                  {product.customers != null && ` · ${product.customers.toLocaleString()} subscribers`}
                </small>
              </div>
              <strong>+${launchIncome(product).toLocaleString()}/day <small>base revenue</small></strong>
            </article>
            <ProductGrowth product={product} />
            <Reviews product={product} latest={product === products[products.length - 1]} />
            </div>
          ))}
        </section>
      )}
      {open && <ProjectPlanner onClose={() => setOpen(false)} />}
    </>
  );
}
