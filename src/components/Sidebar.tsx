import { chapterGoal } from "../data/founder";
import { FounderPortrait } from "./FounderFields";
import { companyLayouts } from "../data/officeLayouts";
import { roundNames } from "../store/investors";
import type { View } from "./GameScreen";
import Icon, { type IconName } from "./ui/Icon";
import { useGameStore } from "../store/gameStore";

const groups: {
  label: string;
  items: { id: View; label: string; icon: IconName; key?: string }[];
}[] = [
  {
    label: "YOUR STARTUP",
    items: [
      { id: "office", label: "Headquarters", icon: "office", key: "O" },
      { id: "projects", label: "Projects", icon: "projects", key: "P" },
      { id: "employees", label: "Team", icon: "team", key: "E" },
      { id: "research", label: "Research lab", icon: "research", key: "R" },
      { id: "contracts", label: "Contracts", icon: "contract" },
    ],
  },
  {
    label: "THE BIG PICTURE",
    items: [
      { id: "market", label: "The Valley", icon: "valley", key: "M" },
      { id: "statistics", label: "Company metrics", icon: "chart", key: "I" },
      { id: "milestones", label: "Milestones", icon: "flag" },
      { id: "achievements", label: "Achievements", icon: "trophy" },
    ],
  },
  {
    label: "PEOPLE OPERATIONS",
    items: [
      { id: "training", label: "Training", icon: "learn", key: "T" },
      { id: "policies", label: "Culture & policies", icon: "settings" },
    ],
  },
];
export default function Sidebar({
  currentView,
  setCurrentView,
  onRename,
  onFounder,
}: {
  onFounder: () => void;
  onRename: () => void;
  currentView: View;
  setCurrentView: (view: View) => void;
}) {
  const founder = useGameStore(s => s.founder);
  const chapterReady = useGameStore(s => !chapterGoal(s));
  const companyName = useGameStore(s => s.companyName);
  const size = useGameStore(s => s.office.size);
  const location = companyLayouts(companyName).find(l => l.id === size)?.name;
  const hasRequests = useGameStore(s => s.employees.some(e => !!e.career?.request));
  const hasOffer = useGameStore((s) => !!s.funding.offer || (s.funding.roadshowEnds ?? Infinity) <= s.daysPlayed);
  const funding = useGameStore((s) => s.fundingRound);
  return (
    <aside className="app-sidebar">
      <button type="button" className="brand" onClick={onRename} aria-label={`Rename company, ${companyName}`} title="Rename company">
        <span className="brand-mark">
          <Icon name="chip" size={24} />
        </span>
        <div>
          <bdi>{companyName}</bdi><span>FOUNDER</span>
        </div>
      </button>
      <div className="workspace-label">
        <span className="workspace-avatar">{Array.from(companyName)[0]?.toUpperCase()}</span>
        <div>
          {location}
          <small>
            {roundNames[funding]} · {funding === 'ipo' ? 'Listed company' : funding === 'acquired' ? 'OmniCorp studio' : 'Private workspace'}
          </small>
        </div>
      </div>
      <nav aria-label="Main navigation">
        <button className="nav-item founder-link" title="Founder story" aria-label="Founder story"
          data-offer={chapterReady || undefined} onClick={onFounder}>
          {founder ? <FounderPortrait profile={founder} /> : <Icon name="learn" />}
          <span>Founder story{founder && <small>{founder.name}</small>}</span>
        </button>
        {groups.map((group) => (
          <div className="nav-group" key={group.label}>
            <p>{group.label}</p>
            {group.items.map((item) => (
              <button
                key={item.id}
                className={`nav-item ${currentView === item.id ? "is-active" : ""}`}
                aria-current={currentView === item.id ? "page" : undefined}
                onClick={() => setCurrentView(item.id)}
                title={item.label}
                aria-label={item.label}
                data-offer={item.id === "market" && hasOffer || item.id === "employees" && hasRequests || undefined}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
                {item.key && <kbd>{item.key}</kbd>}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <span className="status-dot" />
        <span>
          Making the world a better place.
          <small>Terms and conditions apply.</small>
        </span>
      </div>
    </aside>
  );
}
