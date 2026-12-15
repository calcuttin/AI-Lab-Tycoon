import { useEffect, useRef, useState } from "react";
import type { OfficeSizeId } from "../data/officeLayouts";
import { Button } from "./ui/Primitives";
import Icon from "./ui/Icon";
import "./ValleyRadio.css";

const tracks = [
  { title: "Borrowed Desks", file: "borrowed-desks", time: "2:05" },
  { title: "Cold Brew", file: "cold-brew", time: "1:51" },
  { title: "Glass Elevators", file: "glass-elevators", time: "1:42" },
  { title: "Last Train Home", file: "last-train-home", time: "2:30" },
];

const key = "aiLabTycoon_music";
function preferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
    return {
      enabled: saved.enabled !== false,
      volume: Number.isFinite(saved.volume) ? Math.min(100, Math.max(0, saved.volume)) : 38,
    };
  } catch {
    return { enabled: true, volume: 38 };
  }
}

function openingTrack(size: OfficeSizeId, night: boolean) {
  if (night) return 3;
  if (size === "hacker_den" || size === "house") return 0;
  if (size === "small" || size === "half" || size === "medium") return 1;
  return 2;
}

type Props = { size: OfficeSizeId; night: boolean; muted: boolean; screening: boolean };

export default function ValleyRadio({ size, night, muted, screening }: Props) {
  const player = useRef<HTMLAudioElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState(preferences);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const cue = openingTrack(size, night);
  const [index, setIndex] = useState(cue);
  const track = tracks[index];
  const active = prefs.enabled && !screening && !muted && prefs.volume > 0;

  function change(next: Partial<typeof prefs>) {
    const value = { ...prefs, ...next };
    setPrefs(value);
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Session-only preferences. */ }
  }

  // A new setting gets its own opening cue. Normal view changes and
  // simulation speed never interrupt or accelerate the music.
  useEffect(() => { setIndex(cue); }, [cue]);
  useEffect(() => {
    const audio = player.current!;
    audio.volume = (prefs.volume / 100) ** 2;
  }, [prefs.volume]);

  useEffect(() => {
    const audio = player.current!;
    if (!active) return;
    let disposed = false;
    function removeUnlock() {
      document.removeEventListener("click", start);
      document.removeEventListener("keydown", start);
    }
    function start() {
      removeUnlock();
      if (disposed || document.hidden) return;
      // A restored game can mount before the browser allows audio.
      void audio.play()?.catch((error: DOMException) => {
        if (disposed || document.hidden || error.name === "AbortError") return;
        if (error.name === "NotAllowedError") {
          document.addEventListener("click", start);
          document.addEventListener("keydown", start);
        } else setFailed(true);
      });
    }
    function visibility() {
      if (document.hidden) audio.pause();
      else start();
    }
    setFailed(false);
    if (audio.error) audio.load();
    document.addEventListener("visibilitychange", visibility);
    start();
    return () => {
      disposed = true;
      removeUnlock();
      document.removeEventListener("visibilitychange", visibility);
      audio.pause();
    };
  }, [active, index, retry]);

  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (!panel.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function tune(i: number) {
    if (failed && i === index) setRetry(value => value + 1);
    setIndex((i + tracks.length) % tracks.length);
    if (!prefs.enabled || !prefs.volume) change({enabled:true, volume:prefs.volume || 38});
  }
  const audible = active && playing;
  const canPause = prefs.enabled && prefs.volume > 0 && !failed;
  const status = muted ? "Game muted" : !prefs.enabled || !prefs.volume ? "Music paused"
    : failed ? "Track unavailable" : audible ? "On air" : "Ready";

  return (
    <div className="valley-radio topbar-menu" ref={panel}>
      <audio ref={player} src={`/music/${track.file}.m4a`} preload="none"
        onPlaying={() => { setPlaying(true); setFailed(false); }}
        onPause={() => setPlaying(false)}
        onEmptied={() => setPlaying(false)}
        onError={() => { setFailed(true); setPlaying(false); }}
        onEnded={() => setIndex(i => (i + 1) % tracks.length)} />
      <button className="ui-button ui-button--ghost radio-toggle" ref={trigger}
        type="button" aria-label="Valley Radio" aria-expanded={open}
        title={`Valley Radio · ${track.title}`} data-playing={audible}
        onClick={() => setOpen(!open)}>
        <Icon name="music" size={16} />
      </button>
      {open && <section className="radio-panel" aria-label="Soundtrack">
        <div className="radio-heading"><strong>Valley Radio</strong><span>{status}</span></div>
        <div className="radio-player">
          <div className="radio-art" data-track={index} aria-hidden="true"><i /></div>
          <div>
            <strong aria-live="polite">{track.title}</strong>
            <div className="radio-transport">
              <Button variant="ghost" icon="previous" aria-label="Previous track" onClick={() => tune(index - 1)} />
              <Button variant="primary" icon={canPause ? "pause" : "play"}
                aria-label={canPause ? "Pause music" : failed ? "Retry track" : "Play music"}
                onClick={() => canPause ? change({enabled:false}) : tune(index)} />
              <Button variant="ghost" icon="next" aria-label="Next track" onClick={() => tune(index + 1)} />
            </div>
          </div>
        </div>
        <label className="radio-level">
          <Icon name={prefs.volume ? "volume" : "muted"} size={15} />
          <input type="range" min="0" max="100" aria-label="Music volume" value={prefs.volume}
            onChange={e => change({volume:e.target.valueAsNumber})} />
          <span>{prefs.volume}%</span>
        </label>
        <ol>{tracks.map((item,i)=><li key={item.file}>
          <button type="button" aria-current={i===index ? "true" : undefined} onClick={() => tune(i)}>
            <span>0{i+1}</span>{item.title}<span>{item.time}</span>
          </button>
        </li>)}</ol>
      </section>}
    </div>
  );
}
