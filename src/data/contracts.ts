import type { GameState } from '../store/gameStore';
import { labSchedule } from '../store/labSchedule';
import { contributors } from './contributors';
import { clientSkills, contractCrew, eligibleForClient } from './contractCrew';

export interface Contract {
  id: string;
  client: string;
  title: string;
  description: string;
  reward: number;
  deadline: number;
  workRequired: number;
  requiredSkills: {
    development: number;
    research: number;
    creativity: number;
  };
  status: 'available' | 'active' | 'completed' | 'failed';
  progress: number;
  acceptedOnDay?: number;
  // Saves before recurring briefs used only the three original contract IDs.
  stream?: number;
  issue?: number;
  closedOnDay?: number;
  lastWorkedOnDay?: number;
}

const contractDefinitions = [
  {
    id: 'contract-1',
    client: 'TechCorp',
    title: 'Build Enterprise Chatbot',
    description: 'A corporate client needs a custom chatbot for customer service.',
    reward: 25_000,
    deadline: 60,
    workRequired: 12,
    requiredSkills: { development: 5, research: 2, creativity: 3 },
  },
  {
    id: 'contract-2',
    client: 'StartupXYZ',
    title: 'AI-Powered Analytics Dashboard',
    description: 'Help a startup build an AI analytics tool.',
    reward: 15_000,
    deadline: 45,
    workRequired: 8,
    requiredSkills: { development: 4, research: 3, creativity: 4 },
  },
  {
    id: 'contract-3',
    client: 'Research Institute',
    title: 'ML Model for Data Analysis',
    description: 'Academic research project requiring advanced ML capabilities.',
    reward: 35_000,
    deadline: 90,
    workRequired: 18,
    requiredSkills: { development: 3, research: 7, creativity: 2 },
  },
  {
    id: 'contract-4',
    client: 'Mission Roasters',
    title: 'Clean up the order queue',
    description: 'The espresso bar got featured in a newsletter. Help the baristas find the missing orders.',
    reward: 6_000,
    deadline: 18,
    workRequired: 4,
    requiredSkills: { development: 1, research: 1, creativity: 1 },
  },
];

export const getInitialContracts = (): Contract[] =>
  contractDefinitions.map((contract, stream) => ({
    ...contract,
    stream,
    status: 'available',
    progress: 0,
  }));

const clients = [
  [
    ['ParcelPilot', 'Route delayed shipments', 'Send the warehouse team a shortlist of parcels that need a new route.'],
    ['Fog City Books', 'Build a bookseller assistant', 'Turn the staff picks shelf into personalized reading lists.'],
    ['Lakeview Transit', 'Explain service disruptions', 'Translate dispatch logs into brief updates for commuters.'],
  ],
  [
    ['Crown Cinema', 'Forecast ticket sales', 'Help ushers schedule extra screenings before the opening weekend rush.'],
    ['Juniper Market', 'Predict grocery demand', 'Estimate produce sales so the night shift orders fewer surplus avocados.'],
    ['Switchback', 'Track churn', 'Find where new subscribers leave the onboarding flow.'],
  ],
  [
    ['Bay Observatory', 'Classify night sky images', 'Help astronomers separate unusual light sources from passing satellites.'],
    ['Tidal Survey', 'Map kelp forests', 'Match underwater photos to the same stretches of coastline year over year.'],
    ['Redwood Archive', 'Search oral histories', 'Identify speakers and topics across decades of taped interviews.'],
  ],
  [
    ['Moss & Co.', 'Sort the garden catalog', 'Tag the new stock by season and sunlight so gardeners can search it.'],
    ['The Uptown', 'Repair the guest list', 'Reconcile the door list with ticket transfers before the next gig.'],
    ['Sunset Cyclery', 'Organize workshop bookings', 'Match each repair to a mechanic with the right tools.'],
  ],
];

// Each closed job brings in one new brief. Keep a short history in the save,
// not an ever-growing list. Rebuild an exhausted board from older saves too.
export function refreshContracts(contracts: Contract[], day: number, completed: number): Contract[] {
  const open = contracts.filter(c => c.status === 'active' || c.status === 'available');
  const recent = contracts.filter(c => c.status === 'completed' || c.status === 'failed').slice(-4);
  const streamOf = (c: Contract) => c.stream ?? contractDefinitions.findIndex(d => d.id === c.id);
  for (const [stream, template] of contractDefinitions.entries()) {
    if (open.some(c => streamOf(c) === stream)) continue;
    const options = clients[stream];
    const previous = [...recent].reverse().find(c => streamOf(c) === stream);
    const issue = (previous?.issue ?? 0) + 1;
    const index = options.findIndex(([name]) => previous?.client === name);
    const [client, title, description] = options[(index + 1) % options.length];
    // Always retain an entry-level job for a business rebuilding its team.
    const tier = stream === 3 ? 0 : Number(completed >= 3) + Number(completed >= 8) + Number(completed >= 16);
    const requiredSkills = { ...template.requiredSkills };
    for (const skill of clientSkills) requiredSkills[skill] += tier * (stream + 1);
    const workRequired = template.workRequired + tier * 2;
    open.push({
      ...template, id: `brief-${day}-${stream}-${issue}`, stream, issue, client, title, description, requiredSkills,
      workRequired, deadline: workRequired * 4 + 2,
      reward: Math.round(template.reward * (1 + tier * .65) / 500) * 500,
      status: 'available', progress: 0,
    });
  }
  return [...recent, ...open];
}

type Team = Pick<GameState, 'employees' | 'projects' | 'researchNodes' | 'founder'>;

// Use the same schedule for the bid, the deadline estimate and the daily tick.
export function contractStaffing(contract: Contract, team: Team, contractShares = labSchedule(team).contractShares) {
  const available = contributors(team).filter(e => eligibleForClient(contract, e));
  const crew = contractCrew(contract, available, contractShares);
  const assigned = available.filter(e => crew.has(e.id));
  const gaps: string[] = [];
  let rate = 1;
  for (const skill of clientSkills) {
    const required = contract.requiredSkills[skill];
    if (!required) continue;
    const shortfall = required - available.reduce((sum, e) => sum + e.skills[skill], 0);
    if (shortfall > 0) gaps.push(`${shortfall} ${skill}`);
    const capacity = assigned.reduce((sum, e) => sum + e.skills[skill] * contractShares.get(e.id)!, 0);
    rate = Math.min(rate, capacity / required);
  }
  if (!assigned.length) rate = 0;
  const days = rate ? Math.ceil((contract.workRequired - contract.progress) / rate - 1e-8) : Infinity;
  return { rate, days, gaps, assigned };
}
