import { founderId } from "../data/contributors";
import { departmentFor, departmentNames } from "../data/departments";
import { departments, type Site } from "../data/officeSites";
import type { UpgradeSlot } from "../data/officeLayouts";
import { useGameStore, type Employee } from "../store/gameStore";

export function FloorDirectory({ sites, current, choose, desks, seats }: {
  sites: Site[]; current?: Site; choose: (id:number) => void; desks: UpgradeSlot[]; seats: Employee[][];
}) {
  const office = useGameStore(s=>s.office);
  const assignments = office.assignments;
  const staff = seats.flat();
  const assign = useGameStore(s=>s.assignDepartment);
  const here = seats.flatMap((team,i) => desks[i].site === current?.id ? team : []);
  const roles = Object.keys(departments) as Employee["role"][];
  const residents = [...new Set(here.map(person=>person.id===founderId
    ? "Founder" : departmentNames[departmentFor(person,office)]))]
    .filter(name=>!current?.label.includes(name));
  return <div className="floor-directory">
    <nav aria-label="Office floors">
      <button aria-pressed={!current} onClick={()=>choose(0)}>Overview</button>
      {sites.map(site=>{
        const count=seats.reduce((n,team,i)=>n+(desks[i].site===site.id ? team.length : 0),0);
        return <button key={site.id} aria-label={site.label} title={site.label+" · "+count+" assigned"}
          aria-pressed={current===site} onClick={()=>choose(site.id)}>
          {site.code}{count>0 && <i/>}
        </button>;
      })}
    </nav>
    <details>
      <summary>
        <span><b>{current?.label ?? "All floors"}</b> · {current ? here.length : staff.length} assigned
        {residents.length>0 && " · "+residents.join(", ")}</span>
        <strong>Desk overrides</strong>
      </summary>
      <div className="department-list">
        {roles.map(role=><label key={role}>{departments[role]} · {staff.filter(e=>e.role===role).length}
          <select value={assignments?.[role] ?? ""} aria-label={departments[role]+" desks"}
            onChange={e=>{
              const slot=desks.find(d=>d.id===e.target.value);
              assign(role,slot?.id);
              if (slot?.site) choose(slot.site);
            }}>
            <option value="">Auto · department</option>
            {desks.map(d=><option key={d.id} value={d.id}>{sites.find(s=>s.id===d.site)?.code} · {d.name}</option>)}
          </select>
        </label>)}
        <small>Staff sit with their department unless you reserve desks for their role. Larger teams use nearby desks. A dot marks an occupied floor.</small>
      </div>
    </details>
  </div>;
}
