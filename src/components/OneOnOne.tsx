import { useContributors } from "../hooks/useContributors";
import { founderId } from "../data/contributors";
import Background from "./Background";
import { useState } from "react";
import { useGameStore } from "../store/gameStore";
import { checkInWait, firstName, lifeOf, pairingAvailable, personalGoal, personality, thought } from "../store/teamStories";
import { jobTitle } from "../store/employeeCare";
import { RequestConversation } from "./TeamInbox";
import ConversationPortrait from "./ConversationPortrait";
import EmployeePortrait from "./EmployeePortrait";
import { Modal } from "./ui/Primitives";
import "./people.css";

export default function OneOnOne() {
  const staff = useGameStore(s => s.employees);
  const team = useContributors();
  const founder = team.find(p => p.id === founderId);
  const day = useGameStore(s => s.daysPlayed);
  const jobs = useGameStore(s => s.projects);
  const id = useGameStore(s => s.conversationId);
  const talk = useGameStore(s => s.talkTo);
  const check = useGameStore(s => s.checkIn);
  const [peerId, setPeer] = useState("");
  const e = staff.find(person => person.id === id);
  if (!e) return null;
  const life = lifeOf(e);
  const profile = personality(e);
  const next = (life.checkIn?.day ?? -Infinity) + checkInWait;
  const peers = staff.filter(p => p !== e).sort((a, b) => (life.bonds[b.id] ?? 0) - (life.bonds[a.id] ?? 0));
  const free = pairingAvailable(team, day);
  const options = free.includes(e) ? [...peers, ...(founder ? [founder] : [])].filter(p => free.includes(p)) : [];
  const peer = options.find(p => p.id === peerId) ?? options[0];
  const job = jobs.find(p => p.team.includes(e.id));
  const friends = peers.filter(p => life.bonds[p.id] >= 6);
  const reply = life.checkIn?.day === day;
  const strain = Math.round(e.career?.strain ?? 0);
  const notice = e.career?.request?.kind === "notice";
  return (
    <Modal title={`One-on-one with ${e.name}`} onClose={() => talk(null)}>
      <div className="modal-body conversation">
        <header>
          <ConversationPortrait key={e.id} person={e} day={day} />
          <div>
            <strong>{profile.name} · {jobTitle(e)}</strong>
            <p>{profile.bio}</p>
            <Background person={e} details />
            <small>{[...(e.traits ?? []), job?.name, life.joined !== undefined ? "Joined day " + (life.joined + 1) : null].filter(Boolean).join(" · ")}</small>
          </div>
        </header>
        <div className="vitals">
          <span className={life.energy < 35 ? "low" : ""}>Energy <b>{Math.round(life.energy)}%</b></span>
          <span className={e.morale < 45 ? "low" : ""}>Morale <b>{Math.round(e.morale)}%</b></span>
          <span>Launches <b>{life.launches}</b></span>
        </div>
        <RequestConversation key={e.id} person={e} />
        {!notice && strain >= 30 && <div className="staff-stress">Under strain · {strain}/100 · At 100, they’ll consider leaving.</div>}
        {!e.career?.request && !e.career?.dispute && <>
          <div className="people-goal"><strong>Personal goal</strong> {personalGoal(e, staff)}</div>
          <blockquote role="status">“{thought(e, day, jobs)}”</blockquote>
        </>}
        {notice ? null : e.career?.leaveUntil ? <div className="checkin-note">Paid leave · Returns day {e.career.leaveUntil + 1}</div> : day >= next ? <section>
          <div className="people-heading">How can you help? <small>One choice every {checkInWait} days</small></div>
          <div className="support-options">
            <button onClick={() => check(e.id, "rest")}>
              <strong>Protect evenings</strong><small>+2 energy per day for a week · +{life.energy < 45 ? 4 : 1} morale</small>
            </button>
            <button onClick={() => check(e.id, "credit")}>
              <strong>Give public credit</strong><small>+5 morale</small>
            </button>
          </div>
          {peer && <div className="pair-choice">
            <select aria-label="Choose a teammate" value={peer.id} onChange={event => setPeer(event.target.value)}>
              {options.map(p => <option key={p.id} value={p.id}>{p.name} · {p.id === founderId ? "Founder" : p.role}</option>)}
            </select>
            <button onClick={() => check(e.id, "introduce", peer.id)}>
              <strong>Pair up for a week</strong><small>+4 bond · +2 morale{peer.id !== founderId && " each"}</small>
            </button>
          </div>}
        </section> : <div className="checkin-note">
          {reply && <strong>{life.memories[0]?.text} </strong>}
          Next check-in on day {next + 1}.
        </div>}
        <section>
          <div className="people-heading">Working relationships</div>
          {founder && <p>{founder.name} · Founder · {Math.floor(life.bonds[founderId] ?? 0)}/100 bond</p>}
          {peers.length ? <div className="ties">
            {peers.slice(0, Math.max(2, Math.min(4, friends.length))).map(p => {
              const strength = life.bonds[p.id] ?? 0;
              return <button key={p.id} aria-label={`View ${p.name}’s profile`} onClick={() => { setPeer(e.id); talk(p.id); }}>
                <EmployeePortrait employee={p} />
                <span>{p.name}<small>{e.career?.dispute === p.id ? "In conflict" : strength >= 20 ? "Friend" : strength >= 6 ? "Trusted collaborator" : "Getting acquainted"} · {Math.floor(strength)}/100</small></span>
              </button>;
            })}
          </div> : !founder && <p>{firstName(e)} is your first hire. A second teammate opens up pair work.</p>}
        </section>
        {!!life.memories.length && <section>
          <div className="people-heading">Team memories</div>
          <ol>{life.memories.map((memory, i) => <li key={i}><small>Day {memory.day + 1}</small>{memory.text}</li>)}</ol>
        </section>}
      </div>
    </Modal>
  );
}
