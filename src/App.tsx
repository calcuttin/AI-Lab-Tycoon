import type { FounderProfile } from './data/founder';
import { useCallback, useEffect, useState } from 'react';
import GameScreen from './components/GameScreen';
import IntroScreen from './components/IntroScreen';
import OpeningFilm from './components/OpeningFilm';
import { loadIntroSettings, saveIntroSettings, shouldAutoResumeGame } from './intro/settings';
import { useGameStore } from './store/gameStore';

type SessionKind = 'new' | 'continue';

function App() {
  const [gameStarted, setGameStarted] = useState(() => shouldAutoResumeGame() && useGameStore.getState().loadGame());
  const [sessionKind, setSessionKind] = useState<SessionKind>(() => (shouldAutoResumeGame() ? 'continue' : 'new'));
  const [arriving, setArriving] = useState(false);
  const [muted, setMuted] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [replayIntro, setReplayIntro] = useState(false);
  const loadGame = useGameStore((state) => state.loadGame);
  const saveGame = useGameStore((state) => state.saveGame);

  useEffect(() => {
    if (!gameStarted) return;
    const handleBeforeUnload = () => saveGame();
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [gameStarted, saveGame]);

  const startSession = (kind: SessionKind) => {
    setSessionKind(kind);
    setTransitioning(true);
    window.setTimeout(() => {
      setGameStarted(true);
      setTransitioning(false);
    }, 450);
  };

  const handleNewGame = (name: string, profile?: FounderProfile) => {
    useGameStore.getState().initializeGame(name, profile);
    saveGame();
    const settings = loadIntroSettings();
    if (settings.skipIntro || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      startSession('new');
      return;
    }
    setSessionKind('new');
    setMuted(settings.introMuted);
    setArriving(true);
    // Warm the office while the camera travels. Mounting GameScreen would
    // start the simulation and enable gameplay shortcuts during the film.
    void import('./components/OfficeView').catch(() => {});
    void import('./components/OfficeScene').catch(() => {});
  };

  const enterGarage = useCallback(() => {
    setArriving(false);
    setGameStarted(true);
  }, []);

  const changeSound = (introMuted: boolean) => {
    setMuted(introMuted);
    saveIntroSettings({ introMuted });
  };

  const handleContinue = () => {
    if (loadGame()) {
      startSession('continue');
    }
  };

  const handleReplayIntro = () => {
    saveGame();
    setSessionKind('continue');
    setReplayIntro(true);
    setGameStarted(false);
    setTransitioning(false);
  };

  const handleIntroFinished = useCallback(() => {
    if (replayIntro) {
      setReplayIntro(false);
      setGameStarted(true);
    }
  }, [replayIntro]);

  if (arriving) {
    return (
      <div className="valley-film valley-film--playing">
        <OpeningFilm variant="founding" muted={muted} onMute={changeSound} onFinish={enterGarage} />
      </div>
    );
  }

  if (!gameStarted) {
    return (
      <div style={{ opacity: transitioning ? 0 : 1, transition: 'opacity 0.45s ease' }}>
        <IntroScreen
          key={replayIntro ? 'replay' : 'title'}
          forcePlay={replayIntro}
          onNewGame={handleNewGame}
          onContinue={handleContinue}
          onIntroFinished={handleIntroFinished}
        />
      </div>
    );
  }

  return (
    <div className={sessionKind === 'new' ? 'garage-arrival' : undefined}>
      <GameScreen isNewGame={sessionKind === 'new'} onReplayIntro={handleReplayIntro} />
    </div>
  );
}

export default App;
