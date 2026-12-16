import type { Employee } from './gameStore';
import { roles } from '../data/recruiting';
import { staffPortraitIds } from '../data/staffPortraits';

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
  const { life, career, experience, portrait } = person;
  // Legacy records may predate the typed catalog. Only accept game currency
  // as a number and portrait references that resolve to a built-in asset.
  return {
    id: typeof person.id === 'string' ? person.id : String(person.id),
    name: typeof person.name === 'string' ? person.name : 'Teammate',
    role: roles.includes(person.role) ? person.role : 'intern',
    salary: Number.isFinite(person.salary) ? Math.max(0, Math.round(person.salary)) : 0,
    morale: Number.isFinite(person.morale) ? person.morale : 70,
    portrait: portrait !== undefined && Number.isInteger(portrait) && portrait >= 0 && portrait < 50 ? portrait : undefined,
    portraitId: person.portraitId && staffPortraitIds.find(id => id === person.portraitId),
    skills: fields(person.skills, 'development', 'research', 'creativity', 'management'),
    traits: (person.traits ?? []).filter(trait => typeof trait === 'string'),
    experience: experience && fields(experience, 'school', 'field', 'community', 'formerStartup', 'previousWork'),
    life: life && {
      ...fields(life, 'joined', 'lastClientDay', 'energy', 'launches'),
      bonds: Object.fromEntries(Object.entries(life.bonds).filter(([, score]) => Number.isFinite(score))),
      memories: life.memories.map(memory => fields(memory, 'day', 'text', 'friendId')),
      checkIn: life.checkIn && fields(life.checkIn, 'day', 'reply', 'choice', 'peerId'),
    },
    career: career && {
      ...fields(career, 'dispute', 'leaveUntil', 'level', 'promotedAt', 'reviewed', 'rested',
        'lastOpportunity', 'lastConflict', 'lastAsk', 'lastPayAsk', 'lastTopic', 'strain', 'grievance'),
      mediated: career.mediated && Object.fromEntries(Object.entries(career.mediated).filter(([, day]) => Number.isFinite(day))),
      request: career.request && fields(career.request, 'kind', 'opened', 'due', 'line', 'peerId', 'answer', 'reason'),
      missed: career.missed && fields(career.missed, 'kind', 'opened', 'due', 'line', 'peerId', 'answer'),
      response: career.response && fields(career.response, 'day', 'text'),
    },
  };
}
