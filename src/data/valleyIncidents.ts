import type { Origin } from './founder';
import type { EventChoice, GameEvent } from './events';
import type { OfficeSizeId } from './officeLayouts';

function option(id: string, label: string, effects: EventChoice['effects'], outcome: string): EventChoice {
  return { id, label, effects, outcome };
}

function specialty(origin: Origin, label: string, effects: EventChoice['effects'], outcome: string): EventChoice {
  return { ...option('founder-' + origin, label, effects, outcome), origin };
}

// These decisions change the workplace permanently. Preserve them outside
// the rolling news feed and never offer to build the same thing twice.
export const landmarks = new Set([
  'garage-heater', 'dryer-cycle', 'porch-robot', 'bathroom-booth', 'lobby-gong', 'floor-wifi',
  'marquee', 'lobby-piano', 'building-names', 'campus-museum', 'campus-goose', 'campus-loop',
  'founder-desk', 'lost-subsidiary', 'corner-offices',
  'campus-launch', 'campus-traffic', 'campus-bell', 'ticker-poll', 'practice-tour',
]);
const beforeListing = new Set(['campus-bell', 'ticker-poll', 'practice-tour']);

function incident(
  site: OfficeSizeId | 'any',
  id: string,
  title: string,
  description: string,
  choices: EventChoice[],
  needsTeam = false,
): GameEvent {
  return {
    id, title, description, choices, repeatable: !landmarks.has(id),
    probability: site === 'any' ? 0.065 : 0.24,
    triggerCondition: s => (site === 'any' || s.office.size === site) && (!needsTeam || s.employees.length > 0)
      && (!beforeListing.has(id) || (!s.funding?.exit && s.fundingRound !== 'ipo' && s.fundingRound !== 'acquired')),
  };
}

// Callbacks travel with the company, even if the player moves in the meantime.
function sequel(
  eventId: string, choiceId: string, id: string, title: string, description: string, choices: EventChoice[],
): GameEvent {
  return { id, title, description, choices, probability: 1, follows: { eventId, choiceId } };
}

export const valleyIncidents: GameEvent[] = [
  incident('hacker_den', 'garage-sale', 'The $12 Seed Round',
    'A neighbor saw the garage door up and put your desk in the block sale. A retired chip designer has offered twelve dollars and forty minutes of extremely specific advice.', [
      option('mentor', 'Take the advice', { researchPoints: 3 }, 'She fixed a bottleneck on the back of a dryer manual.'),
      option('sell', 'Sell her the spare parts', { money: 650, reputation: -1 }, 'You have a paying customer. He would like his extension cord back.'),
      option('show', 'Run a driveway demo', { money: -300, reputation: 4 }, 'You pulled a bigger crowd than the trampoline.'),
      specialty('maker', 'Trade repairs for a month of mentoring', { researchPoints: 5, reputation: 1 }, 'After two soldering lessons, she introduces you as her business partner.'),
    ]),
  incident('hacker_den', 'dryer-cycle', 'Permanent Press to Deploy',
    'Every time the dryer starts, the demo freezes for eleven seconds. An investor watching the spinning wheel just whispered “deliberate friction.”', [
      option('fix', 'Get the garage rewired', { money: -900, researchPoints: 4 }, 'The lights stay on. The benchmark drops by eleven seconds.'),
      option('pitch', 'Call it thinking time', { money: 1100, reputation: -3 }, 'A customer paid extra for the contemplative model.'),
      specialty('academic', 'Run a controlled test with the dryer off', { researchPoints: 5 }, 'Your first published paper involves a fitted sheet.'),
    ]),
  incident('hacker_den', 'curbside-beta', 'Curbside Beta',
    'Your QR code is still on the recycling bin. Half the street has signed up for a service called “Remind Me Which Bin.” It has better retention than the demo.', [
      option('bins', 'Build the bin reminder', { money: -240, reputation: 4 }, 'Your first power user is the guy who runs the neighborhood group.'),
      option('data', 'Interview the neighbors', { researchPoints: 2 }, 'The number one pain point is Thursday.'),
      specialty('designer', 'Color-code pickup days on the bin lids', { reputation: 4, researchPoints: 1 }, 'The entire block gets recycling right. Thursday finally makes sense.'),
    ]),
  incident('hacker_den', 'garage-heater', 'A Very Local Cloud',
    'It’s cold in the garage. Everyone has rolled their chair over to the tower PC. The only thing keeping the room warm is a test that never finishes.', [
      option('warm', 'Buy a heater and fix the test', { money: -460, boostMorale: 6 }, 'The team has rediscovered the far side of the desk.'),
      option('profile', 'Profile the hot loop', { researchPoints: 4, boostMorale: -3 }, 'The code runs cooler. So does everyone else.'),
    ], true),

  incident('house', 'house-viewing', 'Three Beds, Two Baths, One API',
    'The landlord forgot to cancel an open house. A couple has spent twenty minutes asking about the kitchen island and forty asking about your pricing tiers.', [
      option('pilot', 'Offer a family plan', { money: 950, reputation: -1 }, 'They signed a year up front, subject to inspection.'),
      option('host', 'Turn it into a demo day', { money: -750, reputation: 5 }, 'The real estate agent is taking a cut of the applause.'),
      specialty('operator', 'Pitch a pilot to the listing agent', { money: 1500, reputation: 1 }, 'You leave the showing with a contract for six other houses.'),
    ]),
  incident('house', 'sourdough', 'The Other Starter',
    'The kitchen whiteboard tracks both model training and a sourdough starter. The starter is growing 18% week over week. A partner wants to meet the founder.', [
      option('feed', 'Bake for the whole house', { money: -180, boostMorale: 5 }, 'For the first time in months, something shipped before breakfast.'),
      option('deck', 'Put the curve in the deck', { money: 1400, reputation: -4 }, 'Diligence has requested a slice of the business.'),
      option('test', 'Run a blind taste test', { researchPoints: 3 }, 'Control toast wins by a crumb.'),
    ], true),
  incident('house', 'porch-robot', 'Please Leave It With the Robot',
    'A delivery robot is stuck on the porch at House 404. Support says the address is returning an error. Its little flag is getting wet.', [
      option('ramp', 'Build a tiny ramp', { money: -340, reputation: 4 }, 'Your porch is now a preferred freight corridor.'),
      option('debug', 'Send a reproducible bug report', { researchPoints: 3 }, 'The engineer replies with a photo of herself crying with relief.'),
      specialty('maker', 'Make a lift from a drawer slide', { researchPoints: 3, reputation: 2 }, 'The robot delivers the package. Your kitchen drawer is now a shelf.'),
    ]),
  incident('house', 'bathroom-booth', 'The Porcelain Conference Room',
    'The upstairs bathroom is the only room with a lock. Someone has booked it for back-to-back investor calls until Friday. The rest of the house has questions.', [
      option('booth', 'Soundproof the pantry', { money: -1250, boostMorale: 8 }, 'The acoustics are excellent between the cereal boxes.'),
      option('walk', 'Make every call a walking meeting', { reputation: 3, boostMorale: -2 }, 'The partner likes your energy. You were running from a sprinkler.'),
    ], true),

  incident('small', 'booth-echo', 'Founder Echo',
    'The two phone booths at Sunset Works share a ventilation duct. You just heard the founder next door pitch your idea to the same fund. Six seconds behind you.', [
      option('duet', 'Pitch a merger through the vent', { reputation: 4 }, 'The partner calls it the best use of spatial audio this quarter.'),
      option('rent', 'Rent a quiet room and finish the demo', { money: -650, researchPoints: 5 }, 'A whole hour passes without hearing the phrase “category king.”'),
      specialty('operator', 'Bring both pitches to a former investor', { money: 950, reputation: 2 }, 'The investor pays you to settle who gets the duct.'),
    ]),
  incident('small', 'lanyard', 'The Lanyard Economy',
    'A conference downstairs has run out of badges. Your coworking pass gets you backstage, a salad and, apparently, a seat on a panel about trust.', [
      option('panel', 'Open with a confession', { reputation: 4 }, 'The moderator asks you to come back next year, legitimately.'),
      option('audit', 'Help the organizers fix check-in', { money: 750, researchPoints: 1 }, 'The new system is a woman named Sue with a pen.'),
    ]),
  incident('small', 'desk-plant', 'Hot Desk, Cold War',
    'A rival has left a tiny succulent on the best hot desk to establish residency. Your team has responded with a fiddle-leaf fig in a rolling chair.', [
      option('share', 'Negotiate a window rotation', { boostMorale: 4 }, 'The plants will exchange custody every Wednesday.'),
      option('jungle', 'Fund a full indoor forest', { money: -1300, boostMorale: 7, reputation: 2 }, 'Sunset Works now advertises a biophilic innovation suite.'),
      specialty('designer', 'Prototype a shared window desk', { boostMorale: 6, researchPoints: 2 }, 'The fig gets a permanent seat on the design council.'),
    ], true),
  incident('small', 'mail-slot', 'Suite 200, All of Us',
    'Twenty startups use the same mailing address. A box of engraved awards just arrived for “The Fastest Growing Company in Suite 200.”', [
      option('relay', 'Share it on a weekly rota', { reputation: 3 }, 'The trophy has its own booking calendar.'),
      option('service', 'Start a paid mail sorting service', { money: 1200, reputation: -2 }, 'Your first profitable business has a rubber stamp.'),
    ]),

  incident('half', 'lobby-gong', 'Mutually Assured Gong',
    'Across the fifth-floor lobby, {neighbor} rings a brass gong for every sale. Your team has priced out a much larger gong. Someone has drawn a blast radius.', [
      option('gong', 'Authorize the big gong', { money: -1800, boostMorale: 8 }, 'The first sale knocks a framed mission statement off the wall.'),
      option('truce', 'Propose a quiet sales league', { reputation: 4, boostMorale: 2 }, 'Both companies switch to competitive nodding.'),
    ], true),
  incident('half', 'wrong-pizza', 'The East Wing Has Your Pizza',
    'The courier took your hackathon order to {neighbor}. They sent back two slices and a term sheet for the garlic knots.', [
      option('trade', 'Trade for a code review', { researchPoints: 5, boostMorale: -2 }, 'They find a race condition before the cheese sets.'),
      option('invite', 'Order more and open both doors', { money: -850, boostMorale: 6, reputation: 2 }, 'The lobby smells like oregano and mutual respect.'),
      specialty('operator', 'Negotiate a standing catering deal', { money: 650, boostMorale: 4 }, 'You win the garlic knots and a volume rebate.'),
    ], true),
  incident('half', 'demo-glass', 'Through the Looking Glass',
    'From the West Wing you can read the roadmap at {neighbor} reflected in the lobby glass. The top item says “buy blinds.”', [
      option('tip', 'Text them a photo of the reflection', { reputation: 4 }, 'They wave. You discover your own board is visible too.'),
      option('film', 'Split the cost of privacy film', { money: -900, researchPoints: 4 }, 'Both teams can finally write down their real launch dates.'),
      specialty('academic', 'Jointly test a polarized coating', { researchPoints: 5, reputation: 2 }, 'Your first joint experiment is a blind study, technically.'),
    ]),
  incident('half', 'wrong-floor', 'Two Pitches, One Elevator',
    'An angel walks out of the lift asking for the AI company on floor five. You and the founder of {neighbor} both say “That’s us” in perfect unison.', [
      option('split', 'Give each pitch thirty seconds', { reputation: 4 }, 'The angel funds the elevator pitch workshop.'),
      option('host', 'Host a joint product clinic', { money: -1600, researchPoints: 7 }, 'The angel turns out to be an excellent beta tester.'),
    ]),

  incident('medium', 'meeting-audit', 'The Meeting About Meetings',
    'Operations booked a weekly hour to cut meeting time. The first agenda item is choosing a better weekly hour.', [
      option('cancel', 'Return the hour to the team', { boostMorale: 4 }, 'The cancellation gets more reactions than the product launch.'),
      option('sample', 'Run a two-week experiment', { researchPoints: 4 }, 'The team discovers that every meeting has a natural end when the room is booked by someone else.'),
    ], true),
  incident('large', 'gpu-invite', 'An Extremely Happy Birthday',
    'IT traces a full rack of busy GPUs to one birthday invitation. Each guest gets a personalized video of a cake learning their name.', [
      option('quota', 'Have IT set limits for personal projects', { researchPoints: 5 }, 'The next cake runs on a laptop. It still sings in four languages.'),
      option('show', 'Sponsor a demo at the team lunch', { money: -2600, boostMorale: 6 }, 'The cake gets a standing ovation and a surprisingly good performance review.'),
    ], true),
  incident('large', 'corner-offices', 'Two Directors, One View',
    'Two department heads have claimed the same corner office. One brought a lease plan. The other brought a sofa.', [
      option('share', 'Turn it into a shared project room', { boostMorale: 5 }, 'The sofa stays. So does a remarkably productive prototype team.'),
      option('rent', 'Let clients book the view', { money: 3400, boostMorale: -2 }, 'The sofa is now the first piece of furniture to meet its quarterly target.'),
    ], true),
  incident('building', 'attendance', 'Eleven Lunches',
    'The cafeteria served eleven lunches all week. People Operations wants everyone back at their desks. The chef would like someone to try the soup first.', [
      option('survey', 'Ask the team what would bring them in', { researchPoints: 4 }, 'The answers include mentoring, whiteboards and a soup that casts a shadow.'),
      option('lunch', 'Fund a weekly team lunch', { money: -4500, boostMorale: 6 }, 'The team turns up early. Three remote workers want the recipe.'),
    ], true),
  incident('building', 'founder-desk', 'The First Desk',
    'Facilities marked the original garage desk for disposal. Your earliest hire peeled off the sticker and left a note about the first product you shipped.', [
      option('save', 'Keep it in the lobby', { reputation: 5, boostMorale: 3 }, 'New hires start taking their first team photo beside the coffee stain.'),
      option('reuse', 'Give it to a local student startup', { reputation: 8 }, 'They send back a photo of their first prototype on the same scratched surface.'),
    ], true),
  incident('campus', 'lost-subsidiary', 'A Small Accounting Discovery',
    'Finance found a tiny subsidiary in an old asset purchase. Its only product is a browser extension that closes tabs when your boss walks by.', [
      option('open', 'Publish the code and wind it down', { researchPoints: 6 }, 'The first patch adds support for people who work from home with cats.'),
      option('sell', 'Sell the extension to a productivity startup', { money: 14500, reputation: -2 }, 'The buyer immediately rebrands it as Focus Enterprise.'),
    ]),
  incident('campus', 'reorg', 'All New Department Names',
    'A consultant wants to rename every department. Engineering will become the Office of Making Things Work. Legal has requested a narrower definition of work.', [
      option('decline', 'Keep the names and give everyone Friday afternoon off', { boostMorale: 4 }, 'The consultant invoices you for organizational stability.'),
      option('test', 'Test the names on new hires', { researchPoints: 5 }, 'Four of five new hires think the Office of Growth is in charge of the plants.'),
    ], true),
  incident('medium', 'office-bees', 'The Garden Loft Has a Queen',
    'A swarm has settled outside the loft windows. A regional beekeeper wants access. A visiting investor wants to know how you got so many active users.', [
      option('hive', 'Sponsor a rooftop hive', { money: -2800, reputation: 7 }, 'The first jar of honey is labeled Small Batch Inference.'),
      option('save', 'Help the beekeeper relocate them', { researchPoints: 3 }, 'One waggle dance explains distributed systems better than your deck.'),
    ]),
  incident('medium', 'focus-bell', 'Quiet, Please',
    'Every desk on your new floor can hear the bell that signals the start of quiet hours. It rings again every time someone asks what the bell means.', [
      option('cut', 'Retire the bell', { boostMorale: 5 }, 'A beautiful silence falls over the loft. Then a bag of chips opens.'),
      option('sell', 'License it to a meditation app', { money: 2400, boostMorale: -4 }, 'Recording takes eighty-six takes.'),
    ], true),
  incident('medium', 'loft-tour', 'An Extremely Open Plan',
    'A design blogger has mistaken the Garden Loft for a showroom. Twelve architects are taking measurements around a half-eaten burrito.', [
      option('tour', 'Give a paid tour', { money: 1800, reputation: -1 }, 'The burrito is featured in a spread about honest materials.'),
      option('crit', 'Ask for a layout critique', { researchPoints: 4 }, 'They all agree the beanbag is a single point of failure.'),
      specialty('designer', 'Run a paid critique with the architects', { money: 1900, researchPoints: 3 }, 'They leave with a brief for an ergonomic tortilla.'),
    ]),
  incident('medium', 'chair-race', 'The Grand Prix of Carpet',
    'With a whole floor to yourselves, a clear route now runs from reception to the kitchen. Qualifying laps have started. A sponsor wants naming rights to Turn Four.', [
      option('pit', 'Buy helmets and run a charity race', { money: -2300, boostMorale: 9, reputation: 3 }, 'A designer wins on a chair with one wheel missing.'),
      option('lab', 'Turn it into a friction study', { researchPoints: 5, boostMorale: -2 }, 'The data confirms that the expensive chairs are slower.'),
    ], true),

  incident('large', 'lift-deck', 'An Actual Elevator Pitch',
    'A sales lead has timed a pitch to the ride between your floors. The lift is getting faster after maintenance. The demo now ends on “and that’s why we’re losing…”', [
      option('edit', 'Cut the first 26 slides', { reputation: 5 }, 'The pitch fits. Nobody misses the history of electricity.'),
      option('record', 'Build a demo for the lobby', { money: -4200, researchPoints: 7 }, 'People miss their floor on purpose.'),
    ]),
  incident('large', 'floor-fork', 'The Great Fork',
    'Upstairs and downstairs have each written a tool to coordinate with the other floor. Neither tool can talk to the other. Both have a dark mode.', [
      option('bridge', 'Pay for an integration sprint', { money: -4800, researchPoints: 8, boostMorale: 3 }, 'You now have three tools and a functioning company.'),
      option('stairs', 'Move the teams together for a week', { boostMorale: 5, reputation: -1 }, 'A six-month dispute is resolved over a packet of mustard.'),
    ], true),
  incident('large', 'floor-wifi', 'One Bar of Separation',
    'A laptop in the stairwell has been quietly handling all traffic between your floors. The owner would very much like to go home.', [
      option('network', 'Bring in a network crew', { money: -3600, boostMorale: 7 }, 'The laptop leaves to a standing ovation.'),
      option('study', 'Document the accidental architecture', { researchPoints: 6, boostMorale: -3 }, 'The diagram is a stick figure holding everything up.'),
      specialty('maker', 'Set up a spare router from your repair kit', { boostMorale: 5, researchPoints: 2 }, 'The repair kit is elected employee of the month.'),
    ], true),
  incident('large', 'snack-index', 'The Pistachio Arbitrage',
    'One floor has premium pistachios. Another has unlimited sparkling water. A surprisingly liquid exchange has formed in the elevator.', [
      option('equal', 'Give every floor the good stuff', { money: -3000, boostMorale: 7 }, 'The snack market crashes. Lunch is great.'),
      option('paper', 'Publish the exchange rates', { reputation: 3, researchPoints: 3 }, 'An economist cites your cashew futures data.'),
    ], true),

  incident('building', 'marquee', 'A Sign of the Times',
    'The new tower sign has a loose letter. From the freeway it looks like the company is hiring a very tall apostrophe.', [
      option('fix', 'Send up a sign crew', { money: -6500, reputation: 7 }, 'The name is legible from three exits away.'),
      option('viral', 'Let the internet name the apostrophe', { reputation: 3 }, 'The winner, by a landslide, is Kevin.'),
    ]),
  incident('building', 'lobby-piano', 'The Piano Has a Login',
    'A self-playing piano arrived in the tower lobby. It plays seven notes of a jazz standard, then asks visitors to upgrade to Enterprise.', [
      option('buy', 'Pay a local trio to play instead', { money: -5400, reputation: 6 }, 'The bassist is now your most requested meeting.'),
      option('return', 'Return it and keep the bench', { money: 1900, reputation: -1 }, 'Visitors have somewhere to sit through the sales pitch.'),
    ]),
  incident('building', 'tower-badge', 'A Visitor With Root Access',
    'The tower turnstile lets the office dog through every time. The CFO has to wait for the dog. Facilities would like a decision before the board arrives.', [
      option('study', 'Run a badge reader audit', { money: -4500, researchPoints: 8 }, 'The CFO and the dog have been issued different badges.'),
      option('desk', 'Give the dog a reception desk', { reputation: 4, boostMorale: 3 }, 'Check-in now takes longer because nobody wants to leave.'),
    ], true),
  incident('building', 'skyline-chart', 'Candlesticks After Dark',
    'A finance account thinks the pattern of lit windows on your tower predicts quarterly revenue. Tonight the cleaning crew is about to signal a very strong buy.', [
      option('explain', 'Publish the cleaning schedule', { reputation: 5 }, 'The account pivots to tracking mop deliveries.'),
      option('study', 'Fund a study of spurious signals', { money: -7500, researchPoints: 10 }, 'You find a perfect correlation between PR spend and press releases.'),
      specialty('academic', 'Run a double-blind experiment with the blinds', { reputation: 5, researchPoints: 4 }, 'The preprint is titled Shady Conclusions.'),
    ]),

  incident('campus', 'campus-goose', 'The Goose Has Tenure',
    'One goose has claimed the footbridge between buildings. It only lets people through if they walk backward. Campus operations is calling this a legacy process.', [
      option('detour', 'Build a second path', { money: -12000, boostMorale: 10 }, 'The goose attends the ribbon cutting. From a distance.'),
      option('film', 'Stream the morning commute', { reputation: 6, boostMorale: -3 }, 'The goose gets a better agent than your CEO.'),
    ], true),
  incident('campus', 'campus-loop', 'The Shuttle to Itself',
    'The autonomous campus shuttle has optimized for punctuality by skipping every stop. It is on its fourteenth perfect lap.', [
      option('route', 'Pay drivers to retrain the fleet', { money: -15000, researchPoints: 12 }, 'A driver introduces the model to a concept called passengers.'),
      option('paper', 'Release the failed benchmark', { reputation: 5 }, 'Six labs admit their shuttles do the same thing.'),
      specialty('operator', 'Bring back your old operations lead for a day', { money: -3000, researchPoints: 9 }, 'She gets the fleet moving with two radios and a clipboard.'),
    ]),
  incident('campus', 'building-names', 'Meet Me in Building Building',
    'Every building is named after a different cloud. Fog has rolled in. The keynote speaker texted “I’m inside Stratus” and sent a picture of the sky.', [
      option('signs', 'Commission a campus wayfinding system', { money: -9000, reputation: 8 }, 'The keynote starts on time in a building now called Two.'),
      option('map', 'Run a navigation experiment', { researchPoints: 6, reputation: -2 }, 'The shortest path goes straight through the keynote.'),
    ]),
  incident('campus', 'campus-museum', 'Back to the Garage',
    'A curator is building a replica of your first garage in the campus atrium. The quote for “authentic clutter” is higher than your original payroll.', [
      option('donate', 'Let early employees curate it', { boostMorale: 7 }, 'The lead exhibit is a receipt for one very long Ethernet cable.'),
      option('open', 'Open it as a public museum', { money: -18000, reputation: 12 }, 'A school group asks whether the folding chair was the original cloud.'),
      specialty('designer', 'Build a working replica from the original sketches', { reputation: 7, boostMorale: 4 }, 'Someone fixes a bug at the exhibit and asks for their old chair back.'),
    ], true),

  incident('building', 'lift-pitch', 'The Elevator Pitch Finals',
    'A founder has booked the express lift for pitch practice. Everyone on twelve has now heard the same seventeen seconds about disrupting stairs.', [
      option('coach', 'Bring in a pitch coach', { money: -3500, reputation: 6 }, 'On the next ride she lands a pilot by floor nine.'),
      option('stairs', 'Run a stairwell focus group', { researchPoints: 4 }, 'The first six participants would pay for an elevator.'),
    ]),
  incident('building', 'sky-farm', 'Cloud Agriculture',
    'The roof garden has started growing tomatoes in the warm air from your servers. Facilities wants a cost center for salsa.', [
      option('share', 'Open a lobby farm stand', { reputation: 4, boostMorale: 2 }, 'The best seller is the beefsteak running on legacy hardware.'),
      option('measure', 'Meter the waste heat', { money: -4800, researchPoints: 7 }, 'You can now quote the cost of training in heirloom tomatoes.'),
    ], true),
  incident('building', 'desk-floor', 'Our First Floor Split',
    'A subtenant wants half a floor for a company that predicts when offices will run out of chairs. They brought standing desks.', [
      option('trial', 'Swap occupancy data for a trial', { researchPoints: 4 }, 'Their model discovers Mondays.'),
      option('sell', 'Rent them the showroom for a week', { money: 15600, reputation: -1 }, 'Their launch sells out. There is nowhere to sit.'),
    ]),
  incident('building', 'office-hours', 'Office Hours at Altitude',
    'The café downstairs has put your engineering office hours on its menu. A line of students winds past the mail room.', [
      option('teach', 'Host a debugging clinic', { reputation: 5 }, 'A sophomore finds the bug you have been calling a platform limitation.'),
      option('grant', 'Fund a student research night', { money: -9000, researchPoints: 8 }, 'The winning project predicts which vending machine eats quarters.'),
    ]),
  incident('campus', 'ticker-poll', 'Four Letters, No Vowels',
    'The naming committee has spent six weeks picking a ticker. Their favorite is already taken by a very profitable onion cooperative.', [
      option('farm', 'Invite the farmers to demo day', { reputation: 5 }, 'They explain how to grow without raising another round.'),
      option('tool', 'Build a symbol search tool', { money: -8500, researchPoints: 7 }, 'The next suggestion is available in every market except competitive bowling.'),
    ]),
  incident('campus', 'campus-bell', 'A Very Small Opening Bell',
    'Someone ordered a ceremonial bell for a future listing. The photo included no scale reference. It fits on a bicycle.', [
      option('bike', 'Give it to the campus courier', { boostMorale: 4 }, 'Each sandwich delivery now opens trading in the courtyard.'),
      option('record', 'Record it with a symphony', { money: -12000, reputation: 7 }, 'The conductor gives the bell its own dressing room.'),
    ], true),
  incident('campus', 'earnings-duck', 'The Toughest Analyst in the Room',
    'Your finance team rehearses quarterly questions with a rubber duck. Nobody has a good answer to its third consecutive silence.', [
      option('publish', 'Publish a plain-English cost breakdown', { reputation: 5 }, 'The most shared chart explains where a dollar of subscription revenue goes.'),
      option('model', 'Model a year of rising compute costs', { researchPoints: 5 }, 'The duck is promoted to chair of the stress test committee.'),
    ]),
  incident('campus', 'bike-swarm', 'The Great Bicycle Migration',
    'Every shared bike on campus is parked downhill outside the same café. The routing team calls this an interesting equilibrium.', [
      option('ride', 'Offer free breakfast for uphill rides', { money: -5800, boostMorale: 6 }, 'By ten the bikes are all at the top.'),
      option('map', 'Test a new routing model', { researchPoints: 4 }, 'The shortest path to work turns out to depend on pastry inventory.'),
    ], true),
  incident('campus', 'latency-lunch', 'Lunch at the Speed of Light',
    'The cafeteria streams its queue length to every desk. Six hundred people just got the same notification that there is no line.', [
      option('stagger', 'Test staggered alerts', { researchPoints: 5 }, 'Your most accurate demand forecast to date is for burritos.'),
      option('carts', 'Order satellite taco carts', { money: -10500, boostMorale: 8 }, 'The patio becomes a distributed lunch system.'),
    ], true),
  incident('campus', 'campus-archive', 'A Museum of Bad Ideas',
    'The interns have curated a gallery of abandoned prototypes. A visiting buyer wants the one labeled “Please never ship this.”', [
      option('tour', 'Run a public failure tour', { reputation: 5 }, 'Three other labs send exhibits in unmarked boxes.'),
      option('license', 'License the prop for a trade show', { money: 22500 }, 'The contract specifies that it must remain unplugged.'),
    ]),
  incident('campus', 'campus-bird', 'A Different Kind of Seed Funding',
    'A wildlife lab wants to borrow idle compute to identify birds by song. The pilot has already found a rare warbler and seventeen reversing shuttles.', [
      option('dataset', 'Share the recordings with students', { reputation: 4 }, 'The first field guide includes a page on electric vehicles.'),
      option('fund', 'Sponsor a field study', { money: -14500, researchPoints: 9 }, 'Your audio team finally learns to filter out the leaf blowers.'),
    ]),
  incident('campus', 'practice-tour', 'The Roadshow Dress Rehearsal',
    'The AV crew is testing the auditorium with a slide deck from the garage days. Slide two promises profitability by Thursday.', [
      option('history', 'Keep the slide in the company history', { boostMorale: 4 }, 'The original team agrees it was a perfectly reasonable Thursday.'),
      option('rebuild', 'Recreate the old forecast with real data', { researchPoints: 5 }, 'The confidence interval now includes several Thursdays.'),
    ], true),
  incident('campus', 'delivery-robots', 'Right of Way',
    'Two lunch robots have spent forty minutes insisting the other go first. The soup is getting cold.', [
      option('traffic', 'Give them a coin to flip', { researchPoints: 4 }, 'They both call heads. The team adds a second line of code.'),
      option('relay', 'Host a lunchtime relay', { boostMorale: 4 }, 'The last runner crosses the line with the croutons.'),
    ], true),
  incident('campus', 'coffee-futures', 'An Unusual Hedge',
    'Procurement wants to lock in next quarter’s coffee order. The forecast includes every cup mentioned in a meeting transcript.', [
      option('check', 'Compare forecasts with cup counts', { researchPoints: 5 }, '“Let’s grab coffee” converts at about two percent.'),
      option('order', 'Take a chance on the local roaster', { money: -7200, boostMorale: 6 }, 'The tasting notes say hints of plum and a short commute.'),
    ], true),
  incident('campus', 'alumni-pitch', 'The Other Side of the Table',
    'A former intern has returned to pitch a tool that predicts which meetings will run over. The demo is already ten minutes late.', [
      option('trial', 'Try it on the next all-hands', { researchPoints: 5 }, 'The forecast arrives before the agenda.'),
      option('sponsor', 'Sponsor the alumni demo night', { money: -8400, reputation: 7 }, 'The best pitch wins a meeting with a strict end time.'),
    ]),
  incident('campus', 'lost-badges', 'A Conference of Twins',
    'The annual engineering summit printed every badge with the name of the first attendee. One person is having a spectacular networking day.', [
      option('fix', 'Set up a badge repair desk', { reputation: 4 }, 'The attendee leaves with a stack of unexpected job offers.'),
      option('debug', 'Invite the students to debug it', { researchPoints: 5 }, 'Everyone gets a different name on the second try. Most are correct.'),
    ]),
  incident('campus', 'garden-hack', 'A Productive Offsite',
    'The weekend hackathon is taking place on the lawn. The winning team may be the one that brought a very long extension cord.', [
      option('battery', 'Supply portable batteries', { money: -6500, researchPoints: 7 }, 'A prototype lasts until sunset. So does the demo.'),
      option('paper', 'Run a paper prototype round', { boostMorale: 5 }, 'The sticky notes ship on time.'),
    ], true),
  incident('campus', 'translation-booth', 'Simultaneous Interpretation',
    'The live captioner at a visiting delegation’s demo keeps translating “monthly recurring revenue” into “money that comes back.”', [
      option('keep', 'Use the simple version', { reputation: 4 }, 'A customer finally understands the pricing page.'),
      option('tune', 'Compare notes with the interpreters', { researchPoints: 5 }, 'The model also learns when a pause means the joke missed.'),
    ]),
  sequel('campus-museum', 'open', 'museum-class', 'The Garage Field Trip',
    'The public garage exhibit has its first class of visitors. One student has found a way to run the original demo twice as fast.', [
      option('credit', 'Credit the student in the exhibit', { reputation: 6 }, 'Her family arrives before the new plaque does.'),
      option('learn', 'Invite the class to a code review', { researchPoints: 6 }, 'The team goes home with homework.'),
    ]),
  sequel('campus-bird', 'fund', 'warbler-paper', 'Peer Review at Dawn',
    'The wildlife lab has named your loading dock as a coauthor. It supplied most of the training data.', [
      option('release', 'Open the cleaned audio library', { researchPoints: 4, reputation: 3 }, 'A dozen schools build listening stations.'),
      option('visit', 'Host a campus bird count', { reputation: 6 }, 'The shuttle drivers agree to reverse quietly until noon.'),
    ]),

  incident('any', 'domain-dash', 'The Other Dot AI',
    'Someone owns the version of your domain with a hyphen. They want $80,000 or a sincere compliment about their photography.', [
      option('praise', 'Write a very specific compliment', { reputation: 2 }, 'The domain transfers. A calendar of pelicans arrives separately.'),
      option('redirect', 'Offer to build their portfolio site', { money: -600, researchPoints: 4 }, 'Your image compressor now excels at pelicans.'),
      specialty('designer', 'Curate a show of the best photos', { reputation: 3, researchPoints: 2 }, 'The pelican series sells out before you finish printing labels.'),
    ]),
  incident('any', 'podcast-speed', '1.75× Founder Mode',
    'A host wants you on a podcast about slowing down. Every guest gets nine minutes. The sponsor gets eleven.', [
      option('rant', 'Read your rejection emails aloud', { reputation: 4 }, 'The investor who wrote “too niche” would love to reconnect.'),
      option('ad', 'Record the ad instead', { money: 1600, reputation: -2 }, 'You are now the voice of a mattress for people who never sleep.'),
    ]),
  incident('any', 'calendar-bot', 'A Meeting of the Bots',
    'Two scheduling assistants are the only attendees on a call. Each has thanked the other for making time. The transcript is now 161 pages long.', [
      option('train', 'Keep the transcript for testing', { researchPoints: 3 }, 'Your model learns fourteen ways to leave a call without leaving.'),
      option('stop', 'Cancel every recurring meeting', { boostMorale: 5, reputation: -1 }, 'Someone schedules a celebration. It repeats weekly.'),
      specialty('maker', 'Write a bot that ends empty calls', { researchPoints: 4, boostMorale: 2 }, 'Its launch meeting lasts four seconds.'),
    ], true),
  incident('any', 'stealth-demo', 'The Stealthiest Startup',
    'An invite-only pitch night has sent you a blank invitation. The dress code is undisclosed. The venue will be revealed to attendees at the venue.', [
      option('blank', 'Send back an empty deck', { reputation: 3 }, 'A partner asks to lead the round on slide zero.'),
      option('counter', 'Host a public demo across town', { money: -1200, researchPoints: 5 }, 'You get eight useful questions from a bus driver.'),
      specialty('operator', 'Call an old colleague for the actual address', { reputation: 3, money: 800 }, 'The venue was a laundromat. You land a pilot during the spin cycle.'),
    ]),
  incident('any', 'mascot-404', 'A Raccoon in Production',
    'The tiny raccoon on your error page has a fan club. Someone is deliberately breaking the demo to see him. They have found six real bugs.', [
      option('plush', 'Take preorders for stuffed raccoons', { money: 1750, reputation: -2 }, 'Merchandise now has a longer roadmap than engineering.'),
      option('bounty', 'Pay a bug bounty', { money: -850, researchPoints: 5 }, 'The fan club delivers an excellent test suite.'),
    ]),
  incident('any', 'sand-hill-walk', 'A Walk on Sand Hill',
    'A VC wants to do a walking meeting. His assistant just sent the route, elevation profile and a waiver for the last half mile.', [
      option('walk', 'Go the distance', { reputation: 4 }, 'He calls your pitch breathtaking. You are both wheezing.'),
      option('coffee', 'Buy coffee and talk to his analysts', { money: -250, researchPoints: 3 }, 'The analysts explain which slides he actually reads. Both of them.'),
    ]),
  incident('any', 'swag-forecast', 'A Vesting Schedule',
    'The embroidered vest supplier heard “four-year vesting” and offered a quarter of a vest each year. The first shipment is mostly pockets.', [
      option('quilt', 'Have the pieces sewn into a quilt', { money: -450, boostMorale: 5 }, 'The team finally has a blanket policy everyone likes.'),
      option('auction', 'Auction off the limited edition', { money: 1200, reputation: -2 }, 'An associate on Sand Hill Road buys both armholes.'),
    ], true),
  incident('any', 'tiny-model', 'The World’s Smallest Model',
    'A benchmark organizer is offering a prize for running inference on the cheapest device. A calculator in the junk drawer still has half a battery.', [
      option('enter', 'Enter the calculator', { researchPoints: 3 }, 'It predicts that the next number after seven is probably eight.'),
      option('sponsor', 'Sponsor the student division', { money: -1100, reputation: 5 }, 'A ninth grader wins with a singing birthday card.'),
      specialty('academic', 'Ask the lab to verify the results', { researchPoints: 5, reputation: 1 }, 'The calculator passes peer review on a technicality.'),
    ]),

  sequel('curbside-beta', 'bins', 'county-pilot', 'The County Has Entered the Chat',
    'Your bin reminder made it to city hall. They want a pilot covering twelve districts, three holidays and one street that operates on a lunar calendar.', [
      option('contract', 'Take the municipal pilot', { money: 4500, reputation: 2 }, 'You have achieved product–market fit on alternate Thursdays.'),
      option('open', 'Release the calendar for free', { researchPoints: 5, reputation: 6 }, 'Four cities contribute patches. Nobody agrees on compost.'),
    ]),
  sequel('porch-robot', 'ramp', 'robot-fleet', 'A Five-Star Porch',
    'That little delivery ramp is all over the robot route planner. A neat line of machines stretches down the sidewalk. The neighbors have brought lawn chairs.', [
      option('map', 'Help fix the route planner', { researchPoints: 6 }, 'The last robot leaves a five-star rating for accessibility.'),
      option('rent', 'License the ramp design', { money: 3100 }, 'Your first hardware royalty is paid per incline.'),
    ]),
  sequel('lobby-gong', 'gong', 'gong-reverb', 'The Gong Show',
    'Remember the big gong? The building manager has sent over a recording of the first sale. A record producer would like to sample it.', [
      option('license', 'License the sound', { money: 4200 }, 'For once, the neighbors are happy to hear about royalties.'),
      option('donate', 'Retire it to the school orchestra', { reputation: 7 }, 'The building manager signs the thank-you card twice.'),
    ]),
  sequel('mascot-404', 'plush', 'plush-recall', 'Raccoon Fulfillment Crisis',
    'The plush raccoons have arrived. Every single one has a tiny tag that says “Sample. Do not ship.” The collectors are losing their minds.', [
      option('honor', 'Honor every original preorder', { reputation: 5 }, 'The fan club installs you as honorary treasurer.'),
      option('print', 'Add a numbered second edition', { money: 3200, reputation: -3 }, 'There is now a gray market in gray mammals.'),
    ]),
];
