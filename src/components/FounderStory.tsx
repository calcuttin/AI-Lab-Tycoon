import { standardWorkspace, workspaceOptions, type Workspace } from "../data/workspace";
import { useState } from "react";
import { companyNameFrom } from "../data/company";
import { backgrounds, chapterGoal, chapterTitles, defaultFounder, founderChapter, networkDiscount, type FounderProfile } from "../data/founder";
import { useGameStore } from "../store/gameStore";
import FounderFields, { FounderPortrait } from "./FounderFields";
import { Button, Modal } from "./ui/Primitives";
import Icon from "./ui/Icon";

export function FounderNotice({ open }: { open: () => void }) {
  const founder = useGameStore(s => s.founder);
  const goal = useGameStore(chapterGoal);
  if (goal) return null;
  const index = founder?.journal.length ?? 0;
  return (
    <button className="founder-notice" onClick={open}>
      {founder ? <FounderPortrait profile={founder} /> : <Icon name="learn" />}
      <span>
        <small>{founder ? "Founder story · Chapter " + (index + 1) : "Founder story"}</small>
        <strong>{founder ? chapterTitles[index] : "Create your founder for this company"}</strong>
      </span>
      <Icon name="arrow" />
    </button>
  );
}

export default function FounderStory({ onClose }: { onClose: () => void }) {
  const founder = useGameStore(s => s.founder);
  const company = useGameStore(s => s.companyName);
  const [draft, setDraft] = useState<FounderProfile>(founder ?? defaultFounder);
  const [editing, setEditing] = useState(!founder);
  const [recap, setRecap] = useState(false);
  // The game clock is suspended while the player is reading this dialog.
  const state = useGameStore.getState();
  if (editing || !founder) return (
    <Modal title={founder ? "Edit your founder" : "Create your founder"} onClose={onClose}>
      <form className="modal-body company-form" onSubmit={e => {
        e.preventDefault();
        if (!companyNameFrom(draft.name)) return;
        state.saveFounder(draft);
        setEditing(false);
      }}>
        <FounderFields locked={!!founder} profile={draft} onChange={setDraft} />
        <div className="modal-actions">
          <Button onClick={() => founder ? setEditing(false) : onClose()}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!companyNameFrom(draft.name)}>
            {founder ? "Save founder" : "Begin my story"}
          </Button>
        </div>
      </form>
    </Modal>
  );

  const { journal } = founder;
  const index = journal.length;
  const latest = journal[index - 1];
  const background = backgrounds[founder.origin];
  const goal = chapterGoal(state);
  const chapter = founderChapter(state);
  const completed = index === chapterTitles.length;
  return (
    <Modal title="Founder story" onClose={onClose}>
      <div className="modal-body founder-story">
        <header className="founder-id">
          <FounderPortrait profile={founder} />
          <div><small>{company}</small><h3>{founder.name}</h3>
            <p>{background.title} · {founder.network}</p>
          </div>
          <Button onClick={() => { setDraft(founder); setEditing(true); }}>Edit</Button>
        </header>
        {founder.mission && <blockquote>“{founder.mission}”</blockquote>}
        <div className="founder-benefit">
          <div>{background.perk}</div>
          <div>Network signing discount · {networkDiscount(founder)}%</div>
          {journal[1]?.choice === 'mentors' && <div>Mentor program · +5 starting morale</div>}
          {journal[2]?.choice === 'press' && <div>Press coverage · investor reputation requirement reduced by 5</div>}
        </div>
        <div className="story-steps" aria-label={index + " of " + chapterTitles.length + " chapters completed"}>
          {chapterTitles.map((title, i) => <span key={title} title={title} className={i < index ? "done" : i === index ? "current" : ""} />)}
        </div>
        {latest && (recap || !chapter) && <section aria-live="polite">
          <span className="eyebrow">{completed ? "STORY COMPLETE" : "CHAPTER " + index} · DAY {latest.day + 1}</span>
          <h3>{latest.label}</h3>
          <p>{latest.outcome}</p>
        </section>}
        {chapter && !recap && <section>
          <span className="eyebrow">CHAPTER {index + 1} OF {chapterTitles.length}</span>
          <h3>{chapterTitles[index]}</h3>
          <p>{chapter.text}</p>
          <div className="choice-grid">
            {chapter.choices.map(c => <button type="button" key={c.id} className="choice-card" onClick={() => {
              state.decideChapter(index, c.id);
              setRecap(true);
            }}>
              <strong>{c.label}</strong>
              {c.perk && <small>{c.perk}</small>}
              <span>{Object.entries(c.reward).map(([key, value]) =>
                <span key={key} className={value < 0 ? "loss" : "gain"}>
                  {value < 0 ? "−" : "+"}{key === "money" ? "$" : ""}{Math.abs(value).toLocaleString()} {
                    ({ money: "cash", reputation: "rep", researchPoints: "research", morale: "team morale" } as Record<string, string>)[key]}
                </span>)}</span>
            </button>)}
          </div>
        </section>}
        {goal && !completed && <div className="story-goal"><small>Next chapter · {chapterTitles[index]}</small><strong>{goal}</strong></div>}
        <details className="workspace-options">
          <summary>Desk &amp; office · {founder.workspace?.desk??"Original"} desk</summary>
          <p>Choose a finish and a keepsake. Assign yourself a private office in the floor editor to carry the colors into the room.</p>
          {(["desk","keepsake","office"] as (keyof Workspace)[]).map(key=>
            <fieldset key={key}>
              <legend>{{desk:"Desktop",keepsake:"On the desk",office:"Rug & office accents"}[key]}</legend>
              <div>{workspaceOptions[key].map(({name,chapter,...option})=>
                <button type="button" key={name} disabled={chapter>index}
                  aria-pressed={(founder.workspace??standardWorkspace)[key]===name}
                  onClick={()=>state.styleFounder({[key]:name})}>
                  {"color" in option && <i style={{background:option.color}} />}
                  {name}{chapter>index && <small>Chapter {chapter}</small>}
                </button>)}</div>
            </fieldset>)}
        </details>
        {index > 0 && <details>
          <summary>Founder journal ({index})</summary>
          {journal.map((entry, i) => <article key={i}>
            <small>Day {entry.day + 1} · {chapterTitles[i]}</small>
            <strong>{entry.label}</strong><p>{entry.outcome}</p>
          </article>)}
        </details>}
        {recap && chapter ? <Button variant="primary" icon="arrow" onClick={() => setRecap(false)}>Next chapter</Button>
          : <Button onClick={onClose}>Back to the company</Button>}
      </div>
    </Modal>
  );
}
