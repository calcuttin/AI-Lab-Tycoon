import { employeePortraitKey } from "../data/staffPortraits";
import CharacterPortrait from "./CharacterPortrait";
import type { Employee } from "../store/gameStore";

// Keep existing employees on their saved portraits and new hires on their 3D tile.
export default function EmployeePortrait({ employee, className = "employee-avatar" }: {
  employee: Pick<Employee, "id" | "portraitId" | "portrait"> & { name?: string }; className?: string;
}) {
  const tile = employeePortraitKey(employee);
  if (typeof tile === "number") {
    return <span className="employee-avatar staff-portrait" aria-hidden="true" style={{
      backgroundImage: "url(/team/portraits-" + (tile < 25 ? "a" : "b") + ".jpg)",
      backgroundSize: "500% 500%",
      backgroundPosition: (tile % 5 * 25) + "% " + (Math.floor(tile / 5) % 5 * 25) + "%",
    }} />;
  }
  return <CharacterPortrait id={employee.id} name={employee.name ?? employee.id} portraitId={employee.portraitId} staff className={className} />;
}
