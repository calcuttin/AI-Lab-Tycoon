import "./founder.css";
import { useState } from "react";
import { backgrounds, missionLimit, type FounderProfile, type Origin } from "../data/founder";
import { staffPortraitIds } from "../data/staffPortraits";
import { companyNameLimit } from "../data/company";
import Icon from "./ui/Icon";

export function FounderPortrait({ profile }: { profile: FounderProfile }) {
  return <img className="founder-photo" src={"/images/staff/" + profile.portrait + ".jpg"} alt="" width="96" height="96" />;
}

const icons = { academic: "research", maker: "chip", operator: "valley", designer: "learn" } as const;
const pageSize = 10;

export default function FounderFields({ profile, onChange, locked, children }: {
  profile: FounderProfile;
  onChange: (value: FounderProfile) => void;
  locked?: boolean;
  children?: React.ReactNode;
}) {
  const [page, setPage] = useState(() => Math.floor(staffPortraitIds.indexOf(profile.portrait) / pageSize));
  const pages = Math.ceil(staffPortraitIds.length / pageSize);
  const background = backgrounds[profile.origin];
  return (
    <div className="founder-fields">
      <div>
        {children}
        <div className="founder-id">
          <FounderPortrait profile={profile} />
          <div>
            <label htmlFor="founder-name">Founder name</label>
            <input id="founder-name" dir="auto" required maxLength={companyNameLimit} autoComplete="off"
              value={profile.name} onChange={e => onChange({ ...profile, name: e.target.value })} />
          </div>
        </div>
        <div className="face-pages">
          <strong>Portrait</strong>
          <button type="button" aria-label="Previous portraits" onClick={() => setPage((page + pages - 1) % pages)}>‹</button>
          <span aria-live="polite">{page + 1} / {pages}</span>
          <button type="button" aria-label="Next portraits" onClick={() => setPage((page + 1) % pages)}>›</button>
        </div>
        <div className="face-grid">
          {staffPortraitIds.slice(page * pageSize, (page + 1) * pageSize).map((id, index) =>
            <button key={id} type="button" aria-label={"Portrait " + (page * pageSize + index + 1)}
              aria-pressed={profile.portrait === id} onClick={() => onChange({ ...profile, portrait: id })}>
              <img src={"/images/staff/" + id + ".jpg"} alt="" width="60" height="60" />
            </button>)}
        </div>
      </div>
      <div className="origin-fields">
        <span className="eyebrow">{locked ? "Your background" : "Choose your background"}</span>
        <div className="origin-options">
          {(Object.keys(backgrounds) as Origin[]).filter(id => !locked || id === profile.origin).map(id => (
            <button type="button" key={id} disabled={locked} aria-pressed={profile.origin === id}
              onClick={() => onChange({ ...profile, origin: id, network: backgrounds[id].contacts[0] })}>
              <Icon name={icons[id]} size={18} />
              <strong>{backgrounds[id].title}</strong>
              <small>{backgrounds[id].perk}</small>
            </button>
          ))}
        </div>
        <p>{background.bio}</p>
        <label htmlFor="founder-network">{background.label}</label>
        <select id="founder-network" disabled={locked} value={profile.network} onChange={e => onChange({ ...profile, network: e.target.value })}>
          {background.contacts.map(name => <option key={name}>{name}</option>)}
        </select>
        {!locked && <p>Save 15% on signing costs for people from your network.{profile.origin === 'operator' && ' Former coworkers become available as you grow.'}</p>}
        <label htmlFor="founder-mission">I started this company to… <span>Optional</span></label>
        <input id="founder-mission" placeholder="make something worth keeping" maxLength={missionLimit} value={profile.mission}
          onChange={e => onChange({ ...profile, mission: e.target.value })} />
        <small>{locked ? "Your background and network stay with you." : "Your background shapes your story and stays with you for this run."}</small>
      </div>
    </div>
  );
}
