import { useEffect, useRef, useState } from "react";
import { officeLayouts, type OfficeLayout } from "../data/officeLayouts";
import { officeStyles } from "../data/officeStyles";
import { loadIntroSettings, saveIntroSettings } from "../intro/settings";
import { getAudioManager } from "../systems/audio";
import OpeningFilm from "./OpeningFilm";

export type Screening = { layout: OfficeLayout; replay: boolean };

export default function MoveFilm({ layout, replay, onFinish }: Screening & { onFinish: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [muted, setMuted] = useState(() => loadIntroSettings().introMuted || getAudioManager().isMuted());
  const index = officeLayouts.findIndex(item => item.id === layout.id);
  const garage = layout.id === "hacker_den";
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.focus();
    return () => el.close();
  }, []);
  return (
    <dialog className="move-film" aria-label={layout.name + " arrival"} ref={dialog}
      onCancel={event => { event.preventDefault(); onFinish(); }}>
      <div className="valley-film valley-film--playing">
        <OpeningFilm variant="founding" move={garage ? undefined : layout} replay={replay}
          muted={muted} onFinish={onFinish} onMute={next => {
            setMuted(next);
            saveIntroSettings({ introMuted: next });
          }} />
        <div className="move-film__ribbon">
          <strong>{replay ? "OFFICE ARCHIVE" : "NEW HEADQUARTERS"} &nbsp; / &nbsp; 0{index + 1}</strong>
          <span>{layout.name} · {layout.baseCapacity} base seats</span>
        </div>
        <p className="move-film__story">{officeStyles[layout.id].detail}</p>
      </div>
    </dialog>
  );
}
