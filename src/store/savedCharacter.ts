import type { Employee } from './gameStore';

// Only persist the simulation's scalar fields. A legacy save or an extension
// can attach extra properties even to a nested object such as a request.
type ScalarKey<T> = { [K in keyof T]-?: T[K] extends string | number | undefined ? K : never }[keyof T];
function fields<T extends object, K extends ScalarKey<T>>(source: T, ...keys: K[]): Pick<T, K> {
  const record = {} as Pick<T, K>;
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' || typeof value === 'number') record[key] = value;
  }
  return record;
}

export function savedCharacter(person: Employee): Employee {
  const { life, career, experience } = person;
  return {
    ...fields(person, 'id', 'name', 'role', 'salary', 'morale', 'portrait', 'portraitId'),
    skills: fields(person.skills, 'development', 'research', 'creativity', 'management'),
    traits: person.traits.filter(trait => typeof trait === 'string'),
    experience: experience && fields(experience, 'school', 'field', 'community', 'formerStartup', 'previousWork'),
    life: life && {
      ...fields(life, 'joined', 'energy', 'launches'),
      bonds: Object.fromEntries(Object.entries(life.bonds).filter(([, score]) => Number.isFinite(score))),
      memories: life.memories.map(memory => fields(memory, 'day', 'text', 'friendId')),
      checkIn: life.checkIn && fields(life.checkIn, 'day', 'reply', 'choice', 'peerId'),
    },
    career: career && {
      ...fields(career, 'dispute', 'leaveUntil', 'level', 'promotedAt', 'reviewed', 'rested',
        'lastConflict', 'lastAsk', 'strain', 'grievance'),
      request: career.request && fields(career.request, 'kind', 'opened', 'due', 'line', 'peerId', 'answer', 'reason'),
      response: career.response && fields(career.response, 'day', 'text'),
    },
  };
}
