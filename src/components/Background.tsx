import type { Employee } from "../store/gameStore";

export default function Background({ person, details }: { person: Employee; details?: boolean }) {
  const history = person.experience;
  if (!history) return null;
  return (
    <div className="candidate-background">
      <strong>{history.school}</strong> · {history.field}
      {history.formerStartup && <div>Formerly at <strong>{history.formerStartup}</strong>
        {details && history.previousWork && <span> · {history.previousWork}</span>}
      </div>}
      {history.community && <div>{history.community}</div>}
    </div>
  );
}
