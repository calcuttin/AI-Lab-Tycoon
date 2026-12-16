import { employeePortraitKey } from "../data/staffPortraits";
import { useEffect, useRef, useState } from "react";
import type { Employee } from "../store/gameStore";
import type { conversationView } from "../scene/conversationView";
import EmployeePortrait from "./EmployeePortrait";

export default function ConversationPortrait({ person, day }: { person: Employee; day: number }) {
  const [show, setShow] = useState(false);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<ReturnType<typeof conversationView> | null>(null);
  const { id } = person;
  const portrait = employeePortraitKey(person);
  const latest = useRef({ person, day });
  useEffect(() => {
    latest.current = { person, day };
    view.current?.update(person, day);
  }, [person, day]);
  useEffect(() => {
    const target = canvas.current;
    if (!show || !target) return;
    let active = true;
    function fallback() {
      if (!active) return;
      setFailed(true);
      setShow(false);
    }
    target.addEventListener("webglcontextlost", fallback);
    import("../scene/conversationView").then(({ conversationView }) => {
      if (!active) return;
      view.current = conversationView(target, id, portrait);
      view.current.update(latest.current.person, latest.current.day);
    }).catch(fallback);
    return () => {
      active = false;
      target.removeEventListener("webglcontextlost", fallback);
      view.current?.dispose();
      view.current = null;
    };
  }, [show, id, portrait]);

  if (failed) return <EmployeePortrait employee={person} />;
  return (
    <button className="conversation-portrait" aria-pressed={show}
      aria-label={`3D view of ${person.name}`} onClick={() => setShow(!show)}>
      {show && <canvas ref={canvas} aria-hidden="true" />}
      <EmployeePortrait employee={person} />
      <span>{show ? "Portrait" : "View 3D"}</span>
    </button>
  );
}
