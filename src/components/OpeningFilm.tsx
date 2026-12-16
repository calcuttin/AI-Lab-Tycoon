import { useCallback, useEffect, useRef, useState } from "react";
import { chapterProgress, chapters as openingChapters, openingDuration, foundingChapters, foundingDuration } from "../intro/opening";
import Icon from "./ui/Icon";
import ArrivalSign from "./ArrivalSign";
import type { OfficeLayout } from "../data/officeLayouts";

const moveChapters = [
  { name: "the approach", start: 0 },
  { name: "the expansion", start: 1.5 },
  { name: "the unveiling", start: 3.25 },
];

type Props = {
  variant?: "opening" | "founding";
  move?: OfficeLayout;
  replay?: boolean;
  muted: boolean;
  onMute: (muted: boolean) => void;
  onFinish: (failed?: boolean) => void;
};

export default function OpeningFilm({ variant = "opening", move, replay, muted, onMute, onFinish }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  // Select a camera once per playback. Rotating the device should never
  // download a second movie or restart an in-progress screening.
  const [portrait] = useState(() => window.matchMedia("(max-aspect-ratio: 1/1)").matches);
  const path = move ? "/intro/moves/" + move.id : "/intro/" + variant + (portrait ? "-portrait" : "");
  const founding = variant === "founding";
  const title = move ? "move" : founding ? "trip" : "intro";
  const duration = move ? 6 : founding ? foundingDuration : openingDuration;
  const chapters = move ? moveChapters : founding ? foundingChapters : openingChapters;
  const [paused, setPaused] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [buffering, setBuffering] = useState(true);
  const [ready, setReady] = useState(false);
  const silent = muted || quiet;

  // The video is the only clock. Pause, seek and tab visibility always move
  // the original score and the picture together, even over a slow connection.
  useEffect(() => {
    const video = ref.current!;
    let active = true;
    async function play() {
      if (document.hidden || !active || paused) return;
      try {
        await video.play();
      } catch (error) {
        if (!active || document.hidden || (error as Error).name === "AbortError") return;
        if ((error as Error).name !== "NotAllowedError") return onFinish(true);
        // A browser can block sound on first visit. Keep the user's saved
        // preference intact and expose an explicit unmute gesture.
        if (!video.muted) {
          video.muted = true;
          setQuiet(true);
          try {
            await video.play();
            return;
          } catch {
            if (!active || document.hidden) return;
          }
        }
        setPaused(true);
      }
    }
    function sync() {
      if (document.hidden) video.pause();
      else if (!paused) void play();
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", sync);
      video.pause();
    };
  }, [paused, onFinish]);

  useEffect(() => {
    if (paused || !buffering) return;
    let timeout: number | undefined;
    function watch() {
      window.clearTimeout(timeout);
      if (!document.hidden) timeout = window.setTimeout(() => onFinish(true), 12000);
    }
    watch();
    document.addEventListener("visibilitychange", watch);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", watch);
    };
  }, [buffering, paused, onFinish]);

  const togglePause = useCallback(() => setPaused(value => !value), []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.repeat || event.defaultPrevented) return;
      if (event.target instanceof HTMLElement && event.target.closest("button,input,a")) return;
      if (event.key === "Escape" || event.key === "Enter") {
        event.preventDefault();
        onFinish();
      } else if (event.code === "Space") {
        event.preventDefault();
        togglePause();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [togglePause, onFinish]);

  function audio() {
    if (ref.current) ref.current.muted = !silent;
    setQuiet(false);
    onMute(!silent);
  }

  return (
    <>
      {!founding && !move && <link rel="preload" href={portrait ? "/intro/day-one-portrait.jpg" : "/intro/day-one.jpg"} as="image" fetchPriority="low" />}
      <div
        className={`valley-film__movie${portrait && !move ? " valley-film__movie--portrait" : ""}`}
        data-arrived={(founding || !!move) && !paused && elapsed >= duration - 0.48}
      >
        <video ref={ref}
          playsInline
          muted={silent}
          poster={path + ".jpg"}
          src={path + ".mp4"}
          aria-label={move ? move.name + ". " + move.description : founding
            ? "Leaving downtown, we follow the train to a pin over garage 404. The door rolls up and the lights reveal two desks under a Day One sign."
            : "We zoom from Earth into the San Francisco Bay Area and sweep through a miniature Silicon Valley as it races from its first funding round to an IPO. A For Lease sign flips into view, the AI Lab Tycoon title rises and the door of Garage 404 rolls up to reveal two desks under a Day One sign."}
          onLoadedMetadata={() => setReady(true)}
          onTimeUpdate={event => setElapsed(event.currentTarget.currentTime)}
          onWaiting={() => setBuffering(true)}
          onPlaying={() => setBuffering(false)}
          onEnded={() => onFinish()}
          onError={() => onFinish(true)}
        />
        <ArrivalSign video={ref} move={move?.id} opening={!founding && !move} portrait={portrait} />
      </div>
      <footer className="valley-film__transport">
        <div className="valley-film__transport-row">
          <div className="valley-film__playback">
            <button className="film-control" onClick={togglePause}
              aria-label={(paused ? "Play " : "Pause ") + title}>
              <Icon name={paused ? "play" : "pause"} size={15} />
            </button>
            <button className="film-control" onClick={audio}
              aria-label={(silent ? "Unmute " : "Mute ") + title}>
              <Icon name={silent ? "muted" : "volume"} size={16} />
              {quiet && "Enable sound"}
            </button>
            <span className="valley-film__time">
              {buffering && !paused ? "Loading…" :
                `00:${String(Math.floor(elapsed)).padStart(2, "0")} / 00:${String(duration).padStart(2, "0")}`}
            </span>
          </div>
          <button className="film-control film-control--skip" onClick={() => onFinish()}>
            {replay ? "Back to office" : move ? "Enter office" : founding ? "Enter garage" : "Skip intro"} <span aria-hidden="true">↗</span>
          </button>
        </div>
        <div className="valley-film__timeline">
          {chapters.map(({ start, name }, index) => (
            <button key={name} disabled={!ready} aria-label={`Jump to ${name}`}
              style={{ flexGrow: (chapters[index+1]?.start ?? duration) - start }}
              title={`Jump to ${name}`}
              aria-current={elapsed >= start && elapsed < (chapters[index + 1]?.start ?? duration) ? "step" : undefined}
              onClick={() => {
                if (ref.current) ref.current.currentTime = start;
                setElapsed(start);
              }}>
              <span style={{ transform: `scaleX(${chapterProgress(index, elapsed, chapters, duration)})` }} />
            </button>
          ))}
        </div>
      </footer>
    </>
  );
}
