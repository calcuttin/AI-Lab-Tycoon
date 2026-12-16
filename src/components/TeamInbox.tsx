import { useState } from "react";
import { useGameStore, type Employee } from "../store/gameStore";
import { followUpDays, missedRequest, optionsFor, topics } from "../store/employeeCare";
import EmployeePortrait from "./EmployeePortrait";
import "./people.css";

export function TeamInbox({ compact = false }: { compact?: boolean }) {
  const staff = useGameStore(s => s.employees);
  const day = useGameStore(s => s.daysPlayed);
  const departed = useGameStore(s => s.departures);
  const talk = useGameStore(s => s.talkTo);
  const requests = staff.flatMap(e => e.career?.request ? [{e, req: e.career.request}] : [])
    .sort((a,b) => Number(b.req.kind === "notice") - Number(a.req.kind === "notice") || a.req.due - b.req.due);
  const missed = compact ? [] : staff.flatMap(e => {
    const req = missedRequest(e, staff, day);
    return req ? [{e, req}] : [];
  }).sort((a,b) => a.req.due - b.req.due);
  if (!requests.length && !missed.length && (compact || !departed.length)) return null;
  return <section className="team-inbox" aria-label="Team inbox">
    {requests.slice(0, compact ? 1 : requests.length).map(({e, req}) => {
      const peer = staff.find(p => p.id === req.peerId);
      const urgent = req.kind === "notice";
      return <button className="team-letter" data-urgent={urgent} key={e.id} onClick={() => talk(e.id)}>
        <EmployeePortrait employee={e} />
        {peer && <EmployeePortrait employee={peer} />}
        <span><strong>{topics[req.kind]} · {e.name}{peer && " & " + peer.name}</strong>
          <small>{urgent ? "Resigns" : "Reply"} in {req.due - day} {req.due - day === 1 ? "day" : "days"}
            {compact && requests.length > 1 && " · " + (requests.length - 1) + " more in Team"}</small>
        </span>
        <b>{urgent ? "Talk now" : "Review"} →</b>
      </button>;
    })}
    {missed.map(({e, req}) => <button className="team-letter" key={e.id} onClick={() => talk(e.id)}>
      <EmployeePortrait employee={e} />
      <span><strong>{topics[req.kind]} · {e.name}</strong>
        <small>Missed on day {req.due + 1} · Follow up by day {req.due + followUpDays}</small>
      </span>
      <b>Follow up →</b>
    </button>)}
    {!compact && !!departed.length && <details className="past-staff">
      <summary>Recent resignations · {departed.length} · {departed[0].name} left on day {departed[0].day + 1}</summary>
      {departed.map(d => <div key={d.id}><EmployeePortrait employee={d} />Day {d.day + 1} · {d.name} · {d.reason}</div>)}
    </details>}
  </section>;
}

export function RequestConversation({ person }: { person: Employee }) {
  const staff = useGameStore(s => s.employees);
  const respond = useGameStore(s => s.respond);
  const money = useGameStore(s => s.money);
  const [confirm, setConfirm] = useState(false);
  const day = useGameStore(s => s.daysPlayed);
  const e = staff.find(p => p.career?.request?.peerId === person.id) ?? person;
  const late = !e.career?.request;
  const req = e.career?.request ?? missedRequest(e, staff, day);
  if (!req) return null;
  const peer = staff.find(p => p.id === req.peerId);
  const urgent = req.kind === "notice";
  const options = optionsFor(e, req).filter(o => !late || o.choice !== "decline");
  const includesLeave = req.kind === "workshop" || req.kind === "talk" || req.kind === "leave" || (urgent && req.reason !== "raise" && req.reason !== "promotion");
  return <section className="request-conversation" data-urgent={urgent}>
    <div className="people-heading">{topics[req.kind]} <small>{late ? "Follow up by day " : urgent ? "Resigns on day " : "Reply by day "}{req.due + (late ? followUpDays : urgent ? 1 : 0)}</small></div>
    {late && <small>You missed this on day {req.due + 1}. You can still help. There’s no additional penalty for waiting.</small>}
    <p>{peer && <b>{e.name} </b>}“{req.line}”</p>
    {peer && <p><b>{peer.name} </b>“{req.answer}”</p>}
    {includesLeave && <small>While away, {e.name} stays on payroll and contributes no project work.</small>}
    <div className="decision-list">
      {options.map(o => {
        const blocked = money < (o.cost ?? 0);
        const resign = urgent && o.choice === "decline";
        return <button key={o.choice} disabled={blocked} onClick={() => {
          if (resign && !confirm) return setConfirm(true);
          respond(e.id, req.opened, o.choice, late);
        }}><strong>{resign && confirm ? "Confirm departure" : o.label}</strong>
          <small>{o.detail}{blocked && " · insufficient cash"}</small></button>;
      })}
    </div>
    {!urgent && !late && <small>Ignoring this costs 14 morale and increases the risk of resignation.</small>}
  </section>;
}
