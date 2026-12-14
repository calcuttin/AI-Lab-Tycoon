import { useCallback, useEffect, useRef, useState } from "react";
import OpeningFilm from "./OpeningFilm";
import {
  hasSavedGame,
  loadIntroSettings,
  saveIntroSettings,
} from "../intro/settings";
import Icon from "./ui/Icon";
import { Button, Modal } from "./ui/Primitives";

interface IntroScreenProps {
  onNewGame: () => void;
  onContinue: () => void;
  forcePlay?: boolean;
  onIntroFinished?: () => void;
}

export default function IntroScreen({
  onNewGame,
  onContinue,
  forcePlay = false,
  onIntroFinished,
}: IntroScreenProps) {
  const [playing, setPlaying] = useState(() =>
    forcePlay || (!loadIntroSettings().skipIntro &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches),
  );
  const [failed, setFailed] = useState(false);
  const finished = useRef(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [savedGameExists] = useState(hasSavedGame);
  const [skipIntroNextTime, setSkipIntroNextTime] = useState(
    () => loadIntroSettings().skipIntro,
  );
  const [muted, setMuted] = useState(() => loadIntroSettings().introMuted);
  const enterMenu = useCallback((error = false) => {
    if (finished.current) return;
    finished.current = true;
    setPlaying(false);
    setFailed(error);
    onIntroFinished?.();
  }, [onIntroFinished]);

  useEffect(() => {
    if (!playing && !finished.current) enterMenu();
  }, [playing, enterMenu]);

  const changeSound = (next: boolean) => {
    setMuted(next);
    saveIntroSettings({ introMuted: next });
  };
  const startGame = (action: () => void) => {
    saveIntroSettings({ skipIntro: skipIntroNextTime, introMuted: muted });
    action();
  };
  const replay = () => {
    finished.current = false;
    setPlaying(true);
  };

  if (playing) {
    return (
      <div className="valley-film valley-film--playing">
        <OpeningFilm muted={muted} onMute={changeSound} onFinish={enterMenu} />
      </div>
    );
  }

  return (
    <div className="valley-film valley-film--menu">
      <picture>
        <source media="(max-aspect-ratio: 1/1)" srcSet="/intro/day-one-portrait.jpg" />
        <img className="valley-film__garage" src="/intro/day-one.jpg" alt="" />
      </picture>
      <div className="valley-film__grade" />
      <header className="valley-film__header">
        <div className="valley-film__brand">
          <span className="valley-film__brand-mark"><Icon name="chip" size={25} /></span>
          <span>
            AI LAB TYCOON<small>A SILICON VALLEY SATIRE</small>
          </span>
        </div>
        <button
          className="film-control"
          onClick={() => changeSound(!muted)}
          aria-label={muted ? "Unmute intro" : "Mute intro"}
        >
          {muted ? "Sound off" : "Sound on"}
          <Icon name={muted ? "muted" : "volume"} size={16} />
        </button>
      </header>
      <div className="valley-film__menu">
        <span className="valley-film__eyebrow">
          SILICON VALLEY  /  DAY ONE
        </span>
        <h1>
          AI LAB
          <br />
          <em>TYCOON.</em>
        </h1>
        <p>
          Build an AI empire from a rented garage.
          <br />
          Or at least make next month’s rent.
        </p>
        {failed && (
          <p className="valley-film__fallback" role="status">
            The opening film couldn’t load on this device. Your company is ready to
            play.
          </p>
        )}
        <div className="valley-film__actions">
          {savedGameExists && (
            <button
              className="film-start"
              onClick={() => startGame(onContinue)}
            >
              Continue <Icon name="arrow" />
            </button>
          )}
          <button
            className={savedGameExists ? "film-control" : "film-start"}
            onClick={() => savedGameExists ? setConfirmNew(true) : startGame(onNewGame)}
          >
            Found a startup <Icon name="arrow" />
          </button>
          {!failed && (
            <button className="film-control" onClick={replay}>
              <Icon name="play" size={15} /> Replay film
            </button>
          )}
        </div>
        <label className="valley-film__preference">
          <input
            type="checkbox"
            checked={skipIntroNextTime}
            onChange={(event) => {
              setSkipIntroNextTime(event.target.checked);
              saveIntroSettings({ skipIntro: event.target.checked });
            }}
          />
          Skip intro next time
        </label>
      </div>
      {confirmNew && (
        <Modal title="Start a new company?" onClose={() => setConfirmNew(false)}>
          <div className="modal-body">
            <p>Starting over replaces your saved company. This can’t be undone.</p>
            <div className="modal-actions">
              <Button onClick={() => setConfirmNew(false)}>Cancel</Button>
              <Button variant="danger" onClick={() => startGame(onNewGame)}>Replace save</Button>
            </div>
          </div>
        </Modal>
      )}
      <div className="valley-film__edge-label" aria-hidden="true">
        CALIFORNIA DREAMING. QUARTERLY REPORTING.
      </div>
    </div>
  );
}
