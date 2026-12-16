import FounderStory from "./FounderStory";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useGameStore } from "../store/gameStore";
import { getTimeSystem } from "../systems/time";
import MoveFilm, { type Screening } from "./MoveFilm";
import { TeamInbox } from "./TeamInbox";
import OneOnOne from "./OneOnOne";
import InvestorMeeting from "./InvestorMeeting";
import TopBar from "./TopBar";
import Sidebar from "./Sidebar";
import CompanyNameDialog from "./CompanyNameDialog";
import EventModal from "./EventModal";
import StoryNotification from "./StoryNotification";
import NotificationToast from "./NotificationToast";
import ParticleEffects from "./ParticleEffects";
import DailyReport from "./DailyReport";
import KeyboardShortcuts from "./KeyboardShortcuts";
import AchievementTracker from "./AchievementTracker";

const ProjectsPanel = lazy(() => import("./ProjectsPanel"));
const ResearchTree = lazy(() => import("./ResearchTree"));
const EmployeesPanel = lazy(() => import("./EmployeesPanel"));
const OfficeView = lazy(() => import("./OfficeView"));
const MarketView = lazy(() => import("./MarketView"));
const MilestonesPanel = lazy(() => import("./MilestonesPanel"));
const StatisticsPanel = lazy(() => import("./StatisticsPanel"));
const EmployeeTraining = lazy(() => import("./EmployeeTraining"));
const PoliciesPanel = lazy(() => import("./PoliciesPanel"));
const ContractsPanel = lazy(() => import("./ContractsPanel"));
const AchievementsPanel = lazy(() => import("./AchievementsPanel"));

export type View =
  | "projects"
  | "research"
  | "employees"
  | "office"
  | "market"
  | "milestones"
  | "statistics"
  | "training"
  | "policies"
  | "contracts"
  | "achievements";

interface GameScreenProps {
  isNewGame?: boolean;
  onReplayIntro?: () => void;
}

function PanelFallback() {
  return (
    <div
      className="flex items-center justify-center h-full text-slate-400"
      style={{ fontFamily: "var(--font-ui)" }}
    >
      Loading...
    </div>
  );
}

export default function GameScreen({
  onReplayIntro,
}: GameScreenProps) {
  const [currentView, setCurrentView] = useState<View>("office");
  const [screening, setScreening] = useState<Screening | null>(null);
  const finishMove = useCallback(() => setScreening(null), []);
  const hasEvent = useGameStore((s) => !!s.activeEvent);
  const hasStory = useGameStore((s) => !!s.activeStoryMilestone);
  const hasReport = useGameStore((s) => !!s.monthlyReport);
  const meetingOpen = useGameStore((s) => s.meetingOpen);
  const talking = useGameStore(s => !!s.conversationId);
  const [showFounder, setShowFounder] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const companyName = useGameStore(s => s.companyName);
  useEffect(() => {
    const gameTitle = document.title;
    document.title = companyName + " · " + gameTitle;
    return () => { document.title = gameTitle; };
  }, [companyName]);
  const reading = showFounder || renaming || !!screening || talking || hasEvent || hasStory || hasReport || meetingOpen;
  const daySeconds = useGameStore(s => s.daySeconds);
  const gameSpeed = useGameStore((state) => state.gameSpeed);
  const isPaused = useGameStore((state) => state.isPaused);

  const handleViewChange = useCallback((view: View) => {
    setCurrentView(view);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const timeSystem = getTimeSystem();
    if (!reading) timeSystem.start();
    return () => timeSystem.stop();
  }, [gameSpeed, isPaused, reading, daySeconds]);

  const renderView = () => {
    const panel = (() => {
      switch (currentView) {
        case "projects":
          return <ProjectsPanel navigate={handleViewChange} />;
        case "research":
          return <ResearchTree navigate={handleViewChange} />;
        case "employees":
          return <EmployeesPanel navigate={handleViewChange} />;
        case "office":
          return <OfficeView onFounder={() => setShowFounder(true)} navigate={handleViewChange} onScreen={setScreening} screening={!!screening} />;
        case "market":
          return <MarketView navigate={handleViewChange} />;
        case "milestones":
          return <MilestonesPanel />;
        case "statistics":
          return <StatisticsPanel />;
        case "training":
          return <EmployeeTraining />;
        case "policies":
          return <PoliciesPanel />;
        case "contracts":
          return <ContractsPanel onFounder={() => setShowFounder(true)} />;
        case "achievements":
          return <AchievementsPanel />;
        default:
          return <ProjectsPanel navigate={handleViewChange} />;
      }
    })();

    return <Suspense fallback={<PanelFallback />}>{panel}</Suspense>;
  };

  return (
    <div className="app-shell">
      <Sidebar onFounder={() => setShowFounder(true)} onRename={() => setRenaming(true)} currentView={currentView} setCurrentView={handleViewChange} />
      <div className="app-workspace">
        <TopBar screening={!!screening} onRename={() => setRenaming(true)} onReplayIntro={onReplayIntro} />
        <main className="app-main" id="main-content">
          <div
            key={currentView}
            className={
              currentView === "office"
                ? "view-content"
                : "view-content management-panel"
            }
          >
            {currentView !== "employees" && <TeamInbox compact />}
            {renderView()}
          </div>
        </main>
      </div>
      {showFounder && <FounderStory onClose={() => setShowFounder(false)} />}
      {renaming && <CompanyNameDialog current={companyName} onClose={() => setRenaming(false)}
        onConfirm={name => {
          useGameStore.getState().renameCompany(name);
          setRenaming(false);
        }} />}
      {screening && <MoveFilm {...screening} onFinish={finishMove} />}
      <EventModal />
      {talking && <OneOnOne />}
      {!showFounder && !hasEvent && <StoryNotification />}
      {!hasEvent && !hasStory && !hasReport && meetingOpen && <InvestorMeeting />}
      <AchievementTracker />
      <NotificationToast />
      <ParticleEffects />
      {!hasEvent && !hasStory && <DailyReport />}
      <KeyboardShortcuts setCurrentView={handleViewChange} />
    </div>
  );
}
