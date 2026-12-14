import { appearance } from "../data/employeeIdentity";

// Use the saved ID so a teammate looks the same after every reload.
export default function EmployeePortrait({ employee }: { employee: { id: string; portrait?: number } }) {
  const tile = employee.portrait;
  if (tile !== undefined && tile >= 0 && tile < 50) {
    return <span className="employee-avatar staff-portrait" aria-hidden="true" style={{
      backgroundImage: "url(/team/portraits-" + (tile < 25 ? "a" : "b") + ".jpg)",
      backgroundSize: "500% 500%",
      backgroundPosition: (tile % 5 * 25) + "% " + (Math.floor(tile / 5) % 5 * 25) + "%",
    }} />;
  }
  const { skin, hair, shirt, cut, glasses } = appearance(employee.id);
  return (
    <svg className="employee-avatar" viewBox="0 0 64 64" aria-hidden="true">
      {cut === 0 && <path d="M11 43V25a21 21 0 0 1 42 0v18Q31 53 11 43" fill={hair} />}
      <path d="M5 65Q6 46 32 46T59 65" fill={shirt} />
      <path d="M25 42v7q7 10 14 0v-7" fill={skin} />
      <path d="M25 43v5q7 6 14-2v-3" fill="#332021" opacity=".23" />
      <g fill={skin}>
        <circle cx="16" cy="31" r="5" /><circle cx="48" cy="31" r="5" />
        <rect x="16" y="10" width="32" height="37" rx="15" />
      </g>
      <g fill={hair}>
        {cut === 0 && <path d="M13 28Q12 4 33 6T51 28Q38 21 35 15Q30 24 13 28" />}
        {cut === 1 && <path d="M15 29Q9 17 16 12L13 6Q24 9 35 5Q55 4 49 29L42 17Q30 23 19 19Z" />}
        {cut === 2 && <path d="M14 27Q7 21 13 15Q12 8 20 8Q25 0 31 6Q40 0 44 9Q56 10 51 20Q54 26 47 28L44 19Q39 23 35 18Q30 23 24 18Q17 19 17 27Z" />}
        {cut === 3 && <path d="M14 29Q11 6 33 6T50 28L44 19H20L17 29" />}
      </g>
      {cut === 3 && <path d="M11 21Q10 4 32 4T53 21H11" fill={shirt} />}
      {cut === 3 && <rect x="10" y="16" width="44" height="7" rx="3" fill="#faf0ce" />}
      <g fill="#241e24">
        <ellipse cx="25" cy="30" rx="1.8" ry="2.3" /><ellipse cx="39" cy="30" rx="1.8" ry="2.3" />
      </g>
      <g stroke="#32262b" strokeWidth="1.8" strokeLinecap="round" fill="none">
        <path d="M28 38q4 4 8 0" />
        {glasses && <><circle cx="24" cy="30" r="6" /><circle cx="40" cy="30" r="6" /><path d="M30 29h4m-19-1 3 1m28 0 3-1" /></>}
      </g>
    </svg>
  );
}
